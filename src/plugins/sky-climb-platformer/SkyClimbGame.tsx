import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Bot,
  Globe,
  Mountain,
  Pause,
  Play,
  Rocket,
  RotateCcw,
  Star,
  Trophy,
  Users,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import {
  CHILD_SAFE_REACTIONS,
  GameConfettiCanvas,
  GameResultPodium,
  REACTION_COOLDOWN_MS,
  createOnlineMatchSession,
  formatDurationMmSs,
  gameMotion,
  gameSfx,
  generateGenericBotDecision,
  getChildSafeReaction,
  getQuestionItemsByPack,
  resolveOnlineMatchWinner,
  saveSessionScore,
  scheduleBotDecision,
  type ChildSafeReactionId,
  type GameStagePluginProps,
  type OnlineMatchSessionController,
  type OnlineMatchState,
} from '../../sdk';
import {
  DEFAULT_SKY_CONFIG,
  ONLINE_TURN_TIMEOUT_SEC,
  SCORE_QUESTION_FIRST_TRY_BASE,
  STAMINA_LOW_THRESHOLD,
  SUMMIT_INTERVAL_M,
  acknowledgeTeamHandover,
  altitudeFromWorldY,
  applySkyBotQuestionOutcome,
  buildSkySessionScorePayload,
  classifySkyDevice,
  computeSkyResultSummary,
  computeSkyTotalScore,
  createSkyClimbState,
  defaultControlStyleForPhase,
  evaluateSkyQuestionAnswer,
  extractSkyQuestions,
  getActiveSkyQuestion,
  resumeClimbAfterQuestion,
  startSkyClimbFromLobby,
  stepSkySimulationInPlace,
  syncOnlineOpponentSnapshot,
  toggleSkyPause,
  type SkyAnswerOutcome,
  type SkyAnswerSubmission,
  type SkyClimbInput,
  type SkyClimbState,
  type SkyQuestion,
  type SkyQuizConfig,
  type SkyTeamRelayEntry,
} from './engine';
import {SKY_BIOMES, SKY_MASCOTS, getBiomeForAltitude} from './skyBiomes';
import {SkyEffectsController, renderSkyClimbFrame} from './skyCanvasRenderer';
import {SkyLobby} from './SkyLobby';
import {SkyQuestionModal} from './SkyQuestionModal';
import {skySfx} from './skySfx';

interface SkyHudSnapshot {
  phase: SkyClimbState['phase'];
  isPaused: boolean;
  altitudeM: number;
  maxAltitudeM: number;
  targetAltitudeM: number;
  stamina: number;
  jetpackCharges: number;
  jetpackActive: boolean;
  score: number;
  starsCollected: number;
  relicsUnlocked: number;
  biomeName: string;
  bannerText: string | null;
  pendingCheckpointSummit: number | null;
  checkpointGateTotal: number;
  checkpointGateRemaining: number;
  pendingFinalSummitCompletion: boolean;
  unlockedSummitIndex: number;
  summitCount: number;
  nextPosTargetM: number | null;
  questionsCycled: number;
  rivalActive: boolean;
  rivalName: string;
  rivalEmoji: string;
  rivalKind: 'bot' | 'online';
  rivalAltitudeM: number;
  rivalScore: number;
  activeTeam: SkyTeamRelayEntry | null;
  pendingTeamHandover: boolean;
}

function buildHudSnapshot(state: SkyClimbState): SkyHudSnapshot {
  const altM = Math.round(altitudeFromWorldY(state.player.y));
  const biome = getBiomeForAltitude(altM);
  const activeTeam =
    state.config.playMode === 'local_teams'
      ? (state.relayTeams[state.activeTeamIndex] ?? null)
      : null;
  const nextPosTargetM =
    state.unlockedSummitIndex < state.summitCount
      ? (state.unlockedSummitIndex + 1) * SUMMIT_INTERVAL_M
      : null;

  return {
    phase: state.phase,
    isPaused: state.isPaused,
    altitudeM: altM,
    maxAltitudeM: Math.round(state.maxAltitudeM),
    targetAltitudeM: state.targetAltitudeM,
    stamina: Math.round(state.player.stamina),
    jetpackCharges: state.player.jetpackCharges,
    jetpackActive: state.player.jetpackRemainingSec > 0,
    score: computeSkyTotalScore(state),
    starsCollected: state.starsCollected,
    relicsUnlocked: state.relicsUnlocked,
    biomeName: biome.name,
    bannerText: state.bannerText,
    pendingCheckpointSummit: state.player.pendingCheckpointSummit,
    checkpointGateTotal: state.checkpointGateTotal,
    checkpointGateRemaining: state.checkpointGateRemaining,
    pendingFinalSummitCompletion: state.pendingFinalSummitCompletion,
    unlockedSummitIndex: state.unlockedSummitIndex,
    summitCount: state.summitCount,
    nextPosTargetM,
    questionsCycled: state.questionsCycled,
    rivalActive: Boolean(state.rival?.active),
    rivalName: state.rival?.displayName ?? '',
    rivalEmoji: state.rival?.avatarEmoji ?? '🤖',
    rivalKind: state.rival?.kind ?? 'bot',
    rivalAltitudeM: Math.round(state.rival?.altitudeM ?? 0),
    rivalScore: Math.round(state.rival?.score ?? 0),
    activeTeam,
    pendingTeamHandover: state.pendingTeamHandover,
  };
}

function hasAutostartParam(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return new URLSearchParams(window.location.search).get('autostart') === '1';
  } catch {
    return false;
  }
}

export const SkyClimbGame: React.FC<GameStagePluginProps> = ({
  activePack,
  availablePacks = [],
  childTouchZone = false,
  isOnline = true,
  onSelectPack,
  onCreateNewPack,
  onExitToHub,
  onDataMutated,
  companionSpeakerActive,
  onCompanionAudioDispatch,
}) => {
  const [questions, setQuestions] = useState<SkyQuestion[]>([]);
  const [loadingPack, setLoadingPack] = useState(true);
  const [soundMuted, setSoundMuted] = useState(() => gameSfx.isMuted());
  const [reducedMotion, setReducedMotion] = useState(() =>
    gameMotion.isReduced(),
  );
  const [savedLocally, setSavedLocally] = useState(false);

  const [config, setConfig] = useState<SkyQuizConfig>(() => ({
    ...DEFAULT_SKY_CONFIG,
    controlStyle: defaultControlStyleForPhase(activePack?.phase),
  }));
  const configRef = useRef<SkyQuizConfig>(config);
  configRef.current = config;

  // Online Match local state
  const localPlayerIdRef = useRef<string>(
    `sky_usr_${Math.random().toString(36).slice(2, 9)}`,
  );
  const [onlineDisplayName, setOnlineDisplayName] = useState('Pendaki 1');
  const [onlineState, setOnlineState] = useState<OnlineMatchState | null>(null);
  const [onlineBusy, setOnlineBusy] = useState(false);
  const [onlineError, setOnlineError] = useState<string | null>(null);
  const [reactionCooldownUntil, setReactionCooldownUntil] = useState(0);
  const [onlineSecondsLeft, setOnlineSecondsLeft] = useState<number | null>(
    null,
  );
  const [rivalQuizNotice, setRivalQuizNotice] = useState<string | null>(null);

  const onlineSessionRef = useRef<OnlineMatchSessionController | null>(null);
  const lastSeenReactionAtRef = useRef<Record<string, number>>({});
  const botCancelRef = useRef<(() => void) | null>(null);
  const questionOpenedAtRef = useRef<number>(Date.now());

  // Authoritative 60fps simulation ref
  const gameRef = useRef<SkyClimbState>(
    createSkyClimbState({questions: [], config, startInLobby: true}),
  );
  const effectsRef = useRef<SkyEffectsController>(new SkyEffectsController());
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const canvasWrapRef = useRef<HTMLDivElement | null>(null);

  // Isolated keyboard + multi-touch pointer refs (zero React churn!)
  const keysHeldRef = useRef<Set<string>>(new Set());
  const jumpJustPressedRef = useRef<boolean>(false);
  const jumpJustReleasedRef = useRef<boolean>(false);
  const jetpackJustPressedRef = useRef<boolean>(false);
  const touchLeftPointerRef = useRef<number | null>(null);
  const touchRightPointerRef = useRef<number | null>(null);
  const touchJumpPointerRef = useRef<number | null>(null);
  const savedSessionRef = useRef<boolean>(false);
  const autostartConsumedRef = useRef<boolean>(false);

  const [hud, setHud] = useState<SkyHudSnapshot>(() =>
    buildHudSnapshot(gameRef.current),
  );
  const [activeQuestion, setActiveQuestion] = useState<SkyQuestion | null>(
    null,
  );

  const syncUiFromEngine = useCallback(() => {
    const s = gameRef.current;
    setHud(buildHudSnapshot(s));
    setActiveQuestion(s.phase === 'question' ? getActiveSkyQuestion(s) : null);
  }, []);

  const cancelPendingBotTurn = useCallback(() => {
    if (botCancelRef.current) {
      botCancelRef.current();
      botCancelRef.current = null;
    }
    setRivalQuizNotice(null);
  }, []);

  // Mirror state machine to document.body.dataset.state for testability
  useEffect(() => {
    const bodyState =
      hud.phase === 'lobby'
        ? 'title'
        : hud.phase === 'finished'
          ? 'gameover'
          : hud.isPaused || hud.pendingTeamHandover
            ? 'paused'
            : 'playing';
    document.body.dataset.state = bodyState;
    return () => {
      delete document.body.dataset.state;
    };
  }, [hud.isPaused, hud.pendingTeamHandover, hud.phase]);

  const clearAllHeldInputs = useCallback(() => {
    keysHeldRef.current.clear();
    touchLeftPointerRef.current = null;
    touchRightPointerRef.current = null;
    touchJumpPointerRef.current = null;
    jumpJustPressedRef.current = false;
    jumpJustReleasedRef.current = false;
    jetpackJustPressedRef.current = false;
  }, []);

  // Ensure Online session & Bot timers are strictly cleaned up on unmount
  useEffect(() => {
    return () => {
      cancelPendingBotTurn();
      if (onlineSessionRef.current) {
        onlineSessionRef.current.leave();
        onlineSessionRef.current = null;
      }
    };
  }, [cancelPendingBotTurn]);

  const launchRunWithConfig = useCallback(
    (runConfig: SkyQuizConfig) => {
      if (questions.length === 0) return;
      cancelPendingBotTurn();
      savedSessionRef.current = false;
      setSavedLocally(false);
      clearAllHeldInputs();
      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }
      const fresh = createSkyClimbState({
        questions,
        config: runConfig,
        startInLobby: false,
      });
      gameRef.current = startSkyClimbFromLobby(fresh, Date.now());
      effectsRef.current.clear();
      syncUiFromEngine();
    },
    [cancelPendingBotTurn, clearAllHeldInputs, questions, syncUiFromEngine],
  );

  // Subscribe helper for online match controller
  const ensureOnlineSession = useCallback((): OnlineMatchSessionController => {
    if (onlineSessionRef.current) {
      onlineSessionRef.current.leave();
      onlineSessionRef.current = null;
    }
    lastSeenReactionAtRef.current = {};

    const mascotEmoji =
      SKY_MASCOTS.find((m) => m.id === configRef.current.mascotId)?.emoji ??
      '🦅';

    const session = createOnlineMatchSession({
      gameId: 'sky_climb_platformer',
      localPlayerId: localPlayerIdRef.current,
      localDisplayName: onlineDisplayName.trim() || 'Pendaki 1',
      localAvatarEmoji: mascotEmoji,
      packId: activePack?.id ?? null,
      defaultBotDifficulty: configRef.current.botDifficulty,
      quickMatchBucket: activePack?.phase ?? 'general',
    });

    session.subscribe((next) => {
      setOnlineState(next);

      // 1. Spawn incoming/outgoing child-safe reaction balloons on canvas
      for (const p of next.players) {
        if (
          p.lastReactionId &&
          p.lastReactionAt &&
          p.lastReactionAt > (lastSeenReactionAtRef.current[p.playerId] ?? 0)
        ) {
          lastSeenReactionAtRef.current[p.playerId] = p.lastReactionAt;
          const reaction = getChildSafeReaction(p.lastReactionId);
          effectsRef.current.spawnReactionBalloon(
            reaction.emoji,
            `${p.displayName}: ${reaction.label}`,
            p.playerId === localPlayerIdRef.current ? 0.24 : 0.78,
          );
        }
      }

      // 2. Auto-start climb when room transitions to playing (Host or Guest)
      if (
        next.status === 'playing' &&
        configRef.current.playMode === 'online_match' &&
        gameRef.current.phase === 'lobby'
      ) {
        const opp = next.players.find(
          (p) => p.playerId !== localPlayerIdRef.current,
        );
        const mergedCfg: SkyQuizConfig = {
          ...configRef.current,
          playMode: 'online_match',
          onlineSeedString: next.seed || next.roomCode,
          onlineOpponentName: opp?.displayName ?? 'Penantang Online',
          onlineOpponentEmoji: opp?.avatarEmoji ?? '🌟',
          onlineOpponentIsBot: next.opponentKind === 'bot',
        };
        setConfig(mergedCfg);
        configRef.current = mergedCfg;
        launchRunWithConfig(mergedCfg);
      }

      // 3. Sync real human online opponent snapshot into sky rival ghost
      if (
        next.status === 'playing' &&
        next.opponentKind === 'human' &&
        gameRef.current.phase !== 'lobby'
      ) {
        const opp = next.players.find(
          (p) => p.playerId !== localPlayerIdRef.current,
        );
        if (opp) {
          gameRef.current = syncOnlineOpponentSnapshot(gameRef.current, {
            displayName: opp.displayName,
            avatarEmoji: opp.avatarEmoji,
            isBot: false,
            score: opp.score,
            correctCount: opp.correctCount,
            wrongCount: opp.incorrectCount,
          });
          setHud(buildHudSnapshot(gameRef.current));
        }
      }
    });

    onlineSessionRef.current = session;
    return session;
  }, [activePack?.id, activePack?.phase, launchRunWithConfig, onlineDisplayName]);

  const handleLeaveOnlineRoom = useCallback(() => {
    cancelPendingBotTurn();
    if (onlineSessionRef.current) {
      onlineSessionRef.current.leave();
      onlineSessionRef.current = null;
    }
    setOnlineState(null);
    setOnlineError(null);
    setOnlineBusy(false);
  }, [cancelPendingBotTurn]);

  const handleCreateOnlineRoom = useCallback(async () => {
    if (!isOnline) {
      setOnlineError('Tidak terhubung ke internet.');
      return;
    }
    setOnlineBusy(true);
    setOnlineError(null);
    try {
      const session = ensureOnlineSession();
      const res = await session.createPrivateRoom();
      if (!res.ok) {
        setOnlineError(res.error ?? 'Gagal membuat ruang.');
      }
    } finally {
      setOnlineBusy(false);
    }
  }, [ensureOnlineSession, isOnline]);

  const handleJoinOnlineRoom = useCallback(
    async (rawCode: string) => {
      if (!isOnline) {
        setOnlineError('Tidak terhubung ke internet.');
        return;
      }
      setOnlineBusy(true);
      setOnlineError(null);
      try {
        const session = ensureOnlineSession();
        const res = await session.joinPrivateRoom(rawCode);
        if (!res.ok) {
          setOnlineError(res.error ?? 'Kode ruang tidak valid.');
        }
      } finally {
        setOnlineBusy(false);
      }
    },
    [ensureOnlineSession, isOnline],
  );

  const handleStartQuickMatch = useCallback(async () => {
    if (!isOnline) {
      setOnlineError('Mode Online membutuhkan koneksi internet.');
      return;
    }
    setOnlineBusy(true);
    setOnlineError(null);
    try {
      const session = ensureOnlineSession();
      await session.startQuickMatch({
        isOnline,
        fallbackBotDifficulty: configRef.current.botDifficulty,
      });
    } finally {
      setOnlineBusy(false);
    }
  }, [ensureOnlineSession, isOnline]);

  const handleLaunchOnlineMatch = useCallback(async () => {
    if (!activePack || questions.length === 0) return;
    const session = onlineSessionRef.current;
    if (!session) return;
    const snap = session.getState();
    const opp = snap.players.find(
      (p) => p.playerId !== localPlayerIdRef.current,
    );

    const started = await session.startMatch({
      packId: activePack.id,
      questionIds: questions.map((q) => q.id),
      totalRounds: Math.max(questions.length, 4),
    });

    if (started && gameRef.current.phase === 'lobby') {
      const latest = session.getState();
      const mergedCfg: SkyQuizConfig = {
        ...configRef.current,
        playMode: 'online_match',
        onlineSeedString: latest.seed || latest.roomCode,
        onlineOpponentName: opp?.displayName ?? 'Penantang Online',
        onlineOpponentEmoji: opp?.avatarEmoji ?? '🤖',
        onlineOpponentIsBot: latest.opponentKind === 'bot',
      };
      setConfig(mergedCfg);
      configRef.current = mergedCfg;
      launchRunWithConfig(mergedCfg);
    }
  }, [activePack, launchRunWithConfig, questions]);

  const handleSendReaction = useCallback(async (id: ChildSafeReactionId) => {
    const session = onlineSessionRef.current;
    if (!session) return;
    const now = Date.now();
    if (now < reactionCooldownUntil) return;
    const sent = await session.sendReaction(id);
    if (sent) {
      setReactionCooldownUntil(now + REACTION_COOLDOWN_MS);
    }
  }, [reactionCooldownUntil]);

  const activePackId = activePack?.id ?? null;

  // Load pack questions ONLY when activePackId changes
  useEffect(() => {
    let cancelled = false;
    setLoadingPack(true);
    setSavedLocally(false);
    savedSessionRef.current = false;

    if (!activePackId) {
      setQuestions([]);
      gameRef.current = createSkyClimbState({
        questions: [],
        config: configRef.current,
        startInLobby: true,
      });
      effectsRef.current.clear();
      syncUiFromEngine();
      setLoadingPack(false);
      return;
    }

    getQuestionItemsByPack(activePackId)
      .then((records) => {
        if (cancelled) return;
        const adapted = extractSkyQuestions(records);
        setQuestions(adapted);
        const startDirectly =
          !autostartConsumedRef.current &&
          hasAutostartParam() &&
          adapted.length > 0;
        if (startDirectly) {
          autostartConsumedRef.current = true;
        }
        const nextCfg: SkyQuizConfig = {
          ...configRef.current,
          controlStyle: defaultControlStyleForPhase(activePack?.phase),
          seed: (Date.now() % 900_000) + 19,
        };
        setConfig(nextCfg);
        gameRef.current = createSkyClimbState({
          questions: adapted,
          config: nextCfg,
          startInLobby: !startDirectly,
        });
        effectsRef.current.clear();
        syncUiFromEngine();
        setLoadingPack(false);
      })
      .catch(() => {
        if (cancelled) return;
        setQuestions([]);
        setLoadingPack(false);
      });

    return () => {
      cancelled = true;
    };
  }, [activePack?.phase, activePackId, syncUiFromEngine]);

  // Persist score once on summit victory & close online match state if active
  useEffect(() => {
    if (hud.phase !== 'finished' || savedSessionRef.current || !activePack) {
      return;
    }
    savedSessionRef.current = true;
    cancelPendingBotTurn();

    if (
      gameRef.current.config.playMode === 'online_match' &&
      onlineSessionRef.current
    ) {
      void onlineSessionRef.current.finishMatch('completed');
    }

    const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
    const vh = typeof window !== 'undefined' ? window.innerHeight : 720;
    const payload = buildSkySessionScorePayload({
      state: gameRef.current,
      pack: activePack,
      deviceClass: classifySkyDevice(vw, vh),
      screenOrientation: vw >= vh ? 'landscape' : 'portrait',
    });

    if (!soundMuted) {
      gameSfx.playPodiumFanfare();
    }

    saveSessionScore(payload)
      .then(() => {
        setSavedLocally(true);
        void onDataMutated?.();
      })
      .catch(() => {
        setSavedLocally(false);
      });
  }, [activePack, cancelPendingBotTurn, hud.phase, onDataMutated, soundMuted]);

  const handleChangeConfig = useCallback(
    (patch: Partial<SkyQuizConfig>) => {
      if (patch.playMode && patch.playMode !== 'online_match') {
        handleLeaveOnlineRoom();
      }
      setConfig((prev) => ({...prev, ...patch}));
    },
    [handleLeaveOnlineRoom],
  );

  const handleToggleSound = useCallback(() => {
    const next = !soundMuted;
    setSoundMuted(next);
    gameSfx.setMuted(next);
  }, [soundMuted]);

  const handleToggleReducedMotion = useCallback(() => {
    const next = !reducedMotion;
    setReducedMotion(next);
    gameMotion.setReduced(next);
  }, [reducedMotion]);

  const handleStartGame = useCallback(() => {
    if (questions.length === 0) return;
    launchRunWithConfig({
      ...configRef.current,
      seed: (Date.now() % 900_000) + 31,
    });
  }, [launchRunWithConfig, questions.length]);

  const handleBackToLobby = useCallback(() => {
    cancelPendingBotTurn();
    savedSessionRef.current = false;
    setSavedLocally(false);
    clearAllHeldInputs();
    gameRef.current = createSkyClimbState({
      questions,
      config: configRef.current,
      startInLobby: true,
    });
    effectsRef.current.clear();
    syncUiFromEngine();
  }, [cancelPendingBotTurn, clearAllHeldInputs, questions, syncUiFromEngine]);

  const handleTogglePause = useCallback(() => {
    clearAllHeldInputs();
    gameRef.current = toggleSkyPause(gameRef.current);
    syncUiFromEngine();
  }, [clearAllHeldInputs, syncUiFromEngine]);

  const handleAcknowledgeHandover = useCallback(() => {
    clearAllHeldInputs();
    gameRef.current = acknowledgeTeamHandover(gameRef.current);
    syncUiFromEngine();
  }, [clearAllHeldInputs, syncUiFromEngine]);

  const handleSubmitQuestionAnswer = useCallback(
    (submission: SkyAnswerSubmission): SkyAnswerOutcome => {
      const q = getActiveSkyQuestion(gameRef.current);
      const {nextState, outcome} = evaluateSkyQuestionAnswer(
        gameRef.current,
        submission,
      );
      gameRef.current = nextState;

      if (
        nextState.config.playMode === 'online_match' &&
        onlineSessionRef.current &&
        q
      ) {
        void onlineSessionRef.current.submitAnswer({
          roundIndex: nextState.questionsCycled,
          questionId: q.id,
          isCorrect: outcome.isCorrect,
          pointsDelta: outcome.pointsAwarded,
          elapsedMs: Math.max(200, Date.now() - questionOpenedAtRef.current),
        });
      }

      if (!soundMuted) {
        if (outcome.isCorrect) {
          gameSfx.playCorrect();
        } else {
          gameSfx.playWrong();
        }
      }
      syncUiFromEngine();
      return outcome;
    },
    [soundMuted, syncUiFromEngine],
  );

  const handleContinueClimb = useCallback(
    (options?: {fromTimeout?: boolean}) => {
      cancelPendingBotTurn();
      clearAllHeldInputs();
      gameRef.current = resumeClimbAfterQuestion(gameRef.current, options);
      if (
        gameRef.current.config.playMode === 'online_match' &&
        onlineSessionRef.current
      ) {
        void onlineSessionRef.current.advanceRound(gameRef.current.questionsCycled);
      }
      syncUiFromEngine();
    },
    [cancelPendingBotTurn, clearAllHeldInputs, syncUiFromEngine],
  );

  // Adaptive Bot Decision + 18s Online Anti-Hang Countdown during Question Phase
  useEffect(() => {
    if (hud.phase !== 'question' || !activeQuestion || hud.isPaused) {
      cancelPendingBotTurn();
      setOnlineSecondsLeft(null);
      return;
    }

    questionOpenedAtRef.current = Date.now();
    const st = gameRef.current;
    const isBotActive =
      st.config.playMode === 'vs_bot' ||
      (st.config.playMode === 'online_match' && st.rival?.kind === 'bot');

    if (isBotActive) {
      const decision = generateGenericBotDecision(
        {
          prompt: activeQuestion.prompt,
          questionType: activeQuestion.sourceType,
          options:
            activeQuestion.options.length > 0
              ? activeQuestion.options
              : ['Benar', 'Salah'],
          correctAnswer: activeQuestion.correctOptions[0] ?? 'Benar',
        },
        {
          difficulty: st.config.botDifficulty,
          phase: activePack?.phase,
          roundIndex: st.questionsCycled,
          humanScore: computeSkyTotalScore(st),
          botScore: st.rival?.score ?? 0,
          humanStreak: st.currentStreak,
          roundTimeLimitMs: 12_000,
        },
      );

      botCancelRef.current = scheduleBotDecision(decision, {
        onPhaseChange: (step) => {
          setRivalQuizNotice(step.message);
        },
        onAnswer: (res) => {
          gameRef.current = applySkyBotQuestionOutcome(
            gameRef.current,
            res.isCorrect,
            res.thinkDurationMs,
          );
          if (
            gameRef.current.config.playMode === 'online_match' &&
            onlineSessionRef.current
          ) {
            onlineSessionRef.current.recordBotTurnResult({
              roundIndex: gameRef.current.questionsCycled,
              questionId: activeQuestion.id,
              isCorrect: res.isCorrect,
              pointsDelta: res.isCorrect ? SCORE_QUESTION_FIRST_TRY_BASE : 0,
              elapsedMs: res.thinkDurationMs,
            });
          }
          setRivalQuizNotice(res.statusMessage);
          setHud(buildHudSnapshot(gameRef.current));
        },
      });
    }

    let timerId: ReturnType<typeof setInterval> | null = null;
    if (st.config.playMode === 'online_match') {
      let left = ONLINE_TURN_TIMEOUT_SEC;
      setOnlineSecondsLeft(left);
      timerId = setInterval(() => {
        left -= 1;
        setOnlineSecondsLeft(Math.max(0, left));
        if (left <= 0) {
          if (timerId) clearInterval(timerId);
          handleContinueClimb({fromTimeout: true});
        }
      }, 1000);
    } else {
      setOnlineSecondsLeft(null);
    }

    return () => {
      cancelPendingBotTurn();
      if (timerId) clearInterval(timerId);
    };
  }, [
    activePack?.phase,
    activeQuestion,
    cancelPendingBotTurn,
    handleContinueClimb,
    hud.isPaused,
    hud.phase,
  ]);

  // Keyboard Listeners (A/D, Arrows, Space/W, Shift/E, P/Esc + Handover Enter/Space)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const st = gameRef.current;
      if (st.phase === 'lobby' || st.phase === 'finished') return;

      if (st.pendingTeamHandover && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        handleAcknowledgeHandover();
        return;
      }

      const k = e.key.toLowerCase();
      if ((k === 'p' || e.key === 'Escape') && st.phase === 'climbing') {
        e.preventDefault();
        handleTogglePause();
        return;
      }

      if (st.phase !== 'climbing' || st.isPaused || st.pendingTeamHandover) {
        return;
      }

      if (
        k === 'a' ||
        k === 'd' ||
        k === 'w' ||
        e.key === 'ArrowLeft' ||
        e.key === 'ArrowRight' ||
        e.key === 'ArrowUp' ||
        e.key === ' '
      ) {
        e.preventDefault();
        if (k === 'w' || e.key === 'ArrowUp' || e.key === ' ') {
          if (!keysHeldRef.current.has('jump')) {
            jumpJustPressedRef.current = true;
          }
          keysHeldRef.current.add('jump');
        }
        if (k === 'a' || e.key === 'ArrowLeft') keysHeldRef.current.add('left');
        if (k === 'd' || e.key === 'ArrowRight') keysHeldRef.current.add('right');
      }

      if (e.key === 'Shift' || k === 'e') {
        e.preventDefault();
        jetpackJustPressedRef.current = true;
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === 'w' || e.key === 'ArrowUp' || e.key === ' ') {
        keysHeldRef.current.delete('jump');
        jumpJustReleasedRef.current = true;
      }
      if (k === 'a' || e.key === 'ArrowLeft') keysHeldRef.current.delete('left');
      if (k === 'd' || e.key === 'ArrowRight') keysHeldRef.current.delete('right');
    };

    const onVisibility = () => {
      if (document.visibilityState === 'hidden') clearAllHeldInputs();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', clearAllHeldInputs);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', clearAllHeldInputs);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [clearAllHeldInputs, handleAcknowledgeHandover, handleTogglePause]);

  // Main 60FPS Simulation, Canvas Render & Rolling Auto-FPS Fallback Loop
  useEffect(() => {
    if (hud.phase === 'lobby' || hud.phase === 'finished') return;

    const canvas = canvasRef.current;
    const wrap = canvasWrapRef.current;
    if (!canvas || !wrap) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let logicalW = Math.max(300, wrap.clientWidth);
    let logicalH = Math.max(220, wrap.clientHeight);
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const syncCanvasSize = () => {
      const rect = wrap.getBoundingClientRect();
      logicalW = Math.max(300, Math.round(rect.width));
      logicalH = Math.max(220, Math.round(rect.height));
      // Smart DPI cap on 4K screens so total pixel budget stays crisp & smooth
      const maxPixels = 2_400_000;
      const rawDpr = Math.min(window.devicePixelRatio || 1, 2);
      const scaleDpr =
        logicalW * logicalH * rawDpr * rawDpr > maxPixels
          ? Math.max(1, Math.sqrt(maxPixels / (logicalW * logicalH)))
          : rawDpr;
      dpr = Math.min(rawDpr, scaleDpr);
      canvas.width = Math.round(logicalW * dpr);
      canvas.height = Math.round(logicalH * dpr);
    };
    syncCanvasSize();

    const ro = new ResizeObserver(syncCanvasSize);
    ro.observe(wrap);

    let rafId = 0;
    let lastTs = performance.now();
    let hudTickAccum = 0;
    let fpsWarmupSec = 0;
    let lowFpsSustainedSec = 0;
    let autoDowngraded = false;
    let staticFrameRendered = false;
    let lastCanvasW = logicalW;
    let lastCanvasH = logicalH;

    const tick = (now: number) => {
      const rawDt = (now - lastTs) / 1000;
      lastTs = now;
      const dt = Math.min(Math.max(rawDt, 0), 0.05);

      const st = gameRef.current;

      // Build unified input frame from keyboard + isolated touch pointers
      const moveLeft =
        keysHeldRef.current.has('left') || touchLeftPointerRef.current !== null;
      const moveRight =
        keysHeldRef.current.has('right') || touchRightPointerRef.current !== null;
      const moveX: -1 | 0 | 1 =
        moveLeft && !moveRight ? -1 : moveRight && !moveLeft ? 1 : 0;

      const jumpHeld =
        keysHeldRef.current.has('jump') || touchJumpPointerRef.current !== null;
      const input: SkyClimbInput = {
        moveX,
        jumpHeld,
        jumpJustPressed: jumpJustPressedRef.current,
        jumpJustReleased: jumpJustReleasedRef.current,
        jetpackJustPressed: jetpackJustPressedRef.current,
      };
      jumpJustPressedRef.current = false;
      jumpJustReleasedRef.current = false;
      jetpackJustPressedRef.current = false;

      const isActiveClimb =
        st.phase === 'climbing' && !st.isPaused && !st.pendingTeamHandover;

      if (isActiveClimb) {
        staticFrameRendered = false;
        // Rolling Auto-FPS fallback (< 42 FPS sustained >= 2.0s in Ultra -> Hemat)
        if (
          !autoDowngraded &&
          st.config.graphicsQuality === 'ultra' &&
          rawDt > 0 &&
          rawDt < 0.25
        ) {
          fpsWarmupSec += rawDt;
          if (fpsWarmupSec >= 1.2) {
            const instFps = 1 / rawDt;
            if (instFps < 42) {
              lowFpsSustainedSec += rawDt;
              if (lowFpsSustainedSec >= 2.0) {
                autoDowngraded = true;
                st.config.graphicsQuality = 'hemat';
                st.bannerText = '⚡ Mode Hemat Daya aktif otomatis agar tetap mulus!';
                st.bannerTimerSec = 2.6;
                configRef.current = {
                  ...configRef.current,
                  graphicsQuality: 'hemat',
                };
                setConfig((prev) => ({...prev, graphicsQuality: 'hemat'}));
              }
            } else {
              lowFpsSustainedSec = Math.max(0, lowFpsSustainedSec - rawDt * 0.5);
            }
          }
        }

        const prevPhase = st.phase;
        const ev = stepSkySimulationInPlace(st, input, dt);

        if (st.player.jetpackRemainingSec > 0 && !reducedMotion) {
          effectsRef.current.spawnJetpackFlame(st.player.x, st.player.y);
        }
        if (ev.jumped || ev.doubleJumped) {
          effectsRef.current.spawnCloudPuff(st.player.x, st.player.y, 5, '#FFFFFF');
          if (!soundMuted) skySfx.playJump(ev.doubleJumped);
        }
        if (ev.cloudDipped) {
          effectsRef.current.spawnCloudPuff(st.player.x, st.player.y, 8, '#E0F2FE');
          if (!soundMuted) skySfx.playCloudBoing();
        }
        if (ev.springLaunched) {
          effectsRef.current.spawnSpringShockwave(st.player.x, st.player.y);
          if (!soundMuted) skySfx.playSpringBoost();
        }
        if (ev.enteredUpdraft) {
          effectsRef.current.spawnCloudPuff(
            st.player.x,
            st.player.y - 10,
            8,
            '#67E8F9',
          );
          if (!soundMuted) skySfx.playUpdraftWhoosh();
        }
        if (ev.jetpackActivated && !soundMuted) {
          skySfx.playJetpackIgnition();
        }
        if (ev.collectedCrystal) {
          effectsRef.current.spawnSparkBurst(st.player.x, st.player.y - 20, 7, '#38BDF8');
          if (!soundMuted) skySfx.playCrystalPickup();
        }
        if (ev.collectedStar) {
          effectsRef.current.spawnSparkBurst(st.player.x, st.player.y - 20, 9, '#FACC15');
          if (!soundMuted) skySfx.playStarPickup();
        }
        if (ev.safetyBounced) {
          effectsRef.current.spawnCloudPuff(st.player.x, st.player.y, 9, '#BAE6FD');
          if (!soundMuted) skySfx.playSafetyBounce();
        }
        if (ev.unlockedCheckpointSummit !== null && !soundMuted) {
          skySfx.playCheckpointRelic();
        }

        effectsRef.current.step(dt);

        // Immediately sync React when transitioning into question or finished
        if (
          st.phase !== prevPhase ||
          ev.enteredQuestion ||
          ev.reachedFinalSummit
        ) {
          syncUiFromEngine();
        } else {
          hudTickAccum += dt;
          if (hudTickAccum >= 0.12) {
            hudTickAccum = 0;
            setHud(buildHudSnapshot(st));
          }
        }
      } else {
        effectsRef.current.step(dt);
      }

      const sizeChanged = logicalW !== lastCanvasW || logicalH !== lastCanvasH;
      if (sizeChanged) {
        lastCanvasW = logicalW;
        lastCanvasH = logicalH;
        staticFrameRendered = false;
      }

      if (isActiveClimb || !staticFrameRendered) {
        const isPhoneLandscape = logicalH <= 520 && logicalW > logicalH;
        ctx.save();
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        renderSkyClimbFrame(ctx, logicalW, logicalH, st, effectsRef.current, {
          reducedMotion,
          isPhoneLandscape,
        });
        ctx.restore();
        if (!isActiveClimb) {
          staticFrameRendered = true;
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, [hud.phase, reducedMotion, soundMuted, syncUiFromEngine]);

  const summary = useMemo(
    () =>
      hud.phase === 'finished'
        ? computeSkyResultSummary(gameRef.current)
        : null,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [hud.phase, hud.score],
  );

  // Loading state
  if (loadingPack) {
    return (
      <div className="flex flex-1 items-center justify-center bg-[#EFF6FF] p-6">
        <div className="rounded-2xl border border-[#CBD5E1] bg-white px-5 py-4 text-sm font-bold text-[#334155] shadow-xs">
          Menyiapkan dunia langit 2.5D...
        </div>
      </div>
    );
  }

  // Lobby (Title screen)
  if (hud.phase === 'lobby') {
    return (
      <SkyLobby
        activePack={activePack}
        availablePacks={availablePacks}
        compatibleQuestionCount={questions.length}
        config={config}
        soundMuted={soundMuted}
        reducedMotion={reducedMotion}
        childTouchZone={childTouchZone}
        isOnline={isOnline}
        onlineDisplayName={onlineDisplayName}
        onlineState={onlineState}
        onlineBusy={onlineBusy}
        onlineError={onlineError}
        onChangeOnlineDisplayName={setOnlineDisplayName}
        onCreateOnlineRoom={() => void handleCreateOnlineRoom()}
        onJoinOnlineRoom={(code) => void handleJoinOnlineRoom(code)}
        onStartQuickMatch={() => void handleStartQuickMatch()}
        onLeaveOnlineRoom={handleLeaveOnlineRoom}
        onLaunchOnlineMatch={() => void handleLaunchOnlineMatch()}
        onSelectPack={onSelectPack}
        onCreateNewPack={onCreateNewPack}
        onChangeConfig={handleChangeConfig}
        onToggleSound={handleToggleSound}
        onToggleReducedMotion={handleToggleReducedMotion}
        onStartGame={handleStartGame}
      />
    );
  }

  // Victory / Result Podium
  if (hud.phase === 'finished' && summary) {
    const st = gameRef.current;
    const unlockedBiomes = SKY_BIOMES.slice(0, Math.max(1, st.relicsUnlocked));
    const durationSec = Math.max(1, Math.round(st.elapsedSec));
    const playMode = st.config.playMode;
    const sortedTeams =
      playMode === 'local_teams' && st.relayTeams.length > 0
        ? [...st.relayTeams].sort((a, b) => b.score - a.score)
        : [];

    let podiumWinner: 'left' | 'right' | 'draw' = 'left';
    let podiumHeading = summary.reachedSummit
      ? '👑 Puncak Singgasana Tercapai!'
      : 'Ekspedisi Langit Selesai!';
    let podiumSubtext = `Kamu mendaki ${hud.maxAltitudeM}m (${summary.uniqueFirstTryCorrect}/${Math.max(1, summary.attemptedUniqueQuestions)} soal tepat pertama kali) dan membuka ${unlockedBiomes.length} Relik Sayap.`;
    let leftTeamSummary = {
      name: 'Skor Ekspedisi',
      scoreLabel: `${summary.totalScore.toLocaleString('id-ID')} pts`,
      accentHex: '#0284C7',
      badgeIcon: <Trophy className="h-5 w-5" />,
    };
    let rightTeamSummary = {
      name: 'Ketinggian & Relik',
      scoreLabel: `${hud.maxAltitudeM}m · ${hud.starsCollected}⭐`,
      accentHex: '#D97706',
      badgeIcon: <Mountain className="h-5 w-5" />,
    };

    if ((playMode === 'vs_bot' || playMode === 'online_match') && st.rival) {
      const onlineOutcome =
        playMode === 'online_match' && onlineState
          ? resolveOnlineMatchWinner(onlineState)
          : null;
      const myScore = summary.totalScore;
      const rivalScore = Math.max(
        st.rival.score,
        onlineOutcome?.opponentPlayer?.score ?? 0,
      );
      podiumWinner =
        myScore > rivalScore ? 'left' : rivalScore > myScore ? 'right' : 'draw';
      podiumHeading =
        podiumWinner === 'left'
          ? `👑 Kamu Unggul di Puncak Langit!`
          : podiumWinner === 'right'
            ? `${st.rival.avatarEmoji} ${st.rival.displayName} Tiba Lebih Dulu — Hebat!`
            : 'Hasil Seri di Awan Puncak!';
      podiumSubtext = `Ketinggian kamu ${hud.maxAltitudeM}m (${myScore.toLocaleString('id-ID')} pts) vs ${st.rival.displayName} ${Math.round(st.rival.altitudeM)}m (${rivalScore.toLocaleString('id-ID')} pts).`;
      leftTeamSummary = {
        name: playMode === 'online_match' ? onlineDisplayName : 'Pendaki Utama',
        scoreLabel: `${myScore.toLocaleString('id-ID')} pts`,
        accentHex: '#0284C7',
        badgeIcon: <Trophy className="h-5 w-5" />,
      };
      rightTeamSummary = {
        name: `${st.rival.avatarEmoji} ${st.rival.displayName}`,
        scoreLabel: `${rivalScore.toLocaleString('id-ID')} pts`,
        accentHex: '#7C3AED',
        badgeIcon:
          st.rival.kind === 'bot' ? (
            <Bot className="h-5 w-5" />
          ) : (
            <Globe className="h-5 w-5" />
          ),
      };
    } else if (playMode === 'local_teams' && sortedTeams.length >= 2) {
      const first = sortedTeams[0];
      const second = sortedTeams[1];
      podiumWinner = first.score === second.score ? 'draw' : 'left';
      podiumHeading =
        first.score === second.score
          ? 'Estafet Regu Kelas Seri — Semua Juara!'
          : `👑 ${first.emoji} ${first.name} Memimpin Ekspedisi!`;
      podiumSubtext = `Seluruh regu bekerja sama mencapai ${hud.maxAltitudeM}m dengan ${summary.uniqueFirstTryCorrect} jawaban tepat pertama kali!`;
      leftTeamSummary = {
        name: `${first.emoji} ${first.name}`,
        scoreLabel: `${first.score.toLocaleString('id-ID')} pts`,
        accentHex: first.colorHex,
        badgeIcon: <Users className="h-5 w-5" />,
      };
      rightTeamSummary = {
        name: `${second.emoji} ${second.name}`,
        scoreLabel: `${second.score.toLocaleString('id-ID')} pts`,
        accentHex: second.colorHex,
        badgeIcon: <Users className="h-5 w-5" />,
      };
    }

    return (
      <div
        data-testid="sky-podium"
        className="relative flex min-h-0 flex-1 flex-col overflow-y-auto bg-gradient-to-b from-[#0284C7] via-[#38BDF8] to-[#E0F2FE]"
      >
        {!reducedMotion && <GameConfettiCanvas active={summary.stars >= 2} />}
        <div className="mx-auto flex w-full max-w-4xl flex-col gap-2.5 px-2.5 pt-3 sm:px-4 phone-landscape:gap-1.5! phone-landscape:pt-1.5!">
          <div className="grid grid-cols-2 gap-2 rounded-2xl border border-white/60 bg-white/95 p-3 shadow-sm sm:grid-cols-4 phone-landscape:grid-cols-4! phone-landscape:gap-1.5! phone-landscape:p-2!">
            <div className="flex flex-col items-center justify-center rounded-xl bg-[#FEF9C3] p-2 text-center">
              <div className="flex items-center gap-0.5 text-[#D97706]">
                {[1, 2, 3].map((s) => (
                  <Star
                    key={s}
                    className={`h-4 w-4 ${
                      s <= summary.stars
                        ? 'fill-[#F59E0B] text-[#D97706]'
                        : 'text-[#CBD5E1]'
                    }`}
                  />
                ))}
              </div>
              <div className="mt-0.5 text-xs font-black text-[#92400E] tabular-nums">
                {summary.stars} Bintang
              </div>
            </div>
            <div className="flex flex-col items-center justify-center rounded-xl bg-[#F0F9FF] p-2 text-center">
              <div className="text-base font-black text-[#0369A1] tabular-nums">
                {hud.maxAltitudeM}m
              </div>
              <div className="text-[11px] font-bold text-[#475569]">
                Ketinggian Max
              </div>
            </div>
            <div className="flex flex-col items-center justify-center rounded-xl bg-[#ECFDF5] p-2 text-center">
              <div className="text-base font-black text-[#047857] tabular-nums">
                {hud.starsCollected}
              </div>
              <div className="text-[11px] font-bold text-[#475569]">
                Bintang Langit
              </div>
            </div>
            <div className="flex flex-col items-center justify-center rounded-xl bg-[#EEF2FF] p-2 text-center">
              <div className="text-base font-black text-[#4338CA] tabular-nums">
                {unlockedBiomes.length} Relik
              </div>
              <div className="truncate text-[11px] font-bold text-[#475569]">
                {unlockedBiomes.map((b) => b.relicEmoji).join(' ')}
              </div>
            </div>
          </div>

          {sortedTeams.length > 0 && (
            <div className="grid grid-cols-2 gap-2 rounded-2xl border border-white/60 bg-white/95 p-2.5 shadow-sm sm:grid-cols-4">
              {sortedTeams.map((team, rank) => (
                <div
                  key={team.index}
                  className="flex items-center justify-between gap-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1.5"
                >
                  <div className="flex min-w-0 items-center gap-1.5">
                    <span
                      className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-black text-white"
                      style={{backgroundColor: team.colorHex}}
                    >
                      #{rank + 1}
                    </span>
                    <span className="truncate text-xs font-extrabold text-[#0F172A]">
                      {team.emoji} {team.name}
                    </span>
                  </div>
                  <span className="shrink-0 text-xs font-black text-[#0369A1] tabular-nums">
                    {team.score}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <GameResultPodium
          gameTitle="Lompat Awan Ke Puncak!"
          packTitle={activePack?.title ?? 'Paket Soal'}
          winner={podiumWinner}
          winnerHeading={podiumHeading}
          winnerSubtext={podiumSubtext}
          leftTeam={leftTeamSummary}
          rightTeam={rightTeamSummary}
          correctCount={summary.uniqueFirstTryCorrect}
          incorrectCount={st.wrongAttempts}
          timeoutCount={0}
          finalPositionLabel={`${hud.maxAltitudeM}m (${formatDurationMmSs(durationSec)})`}
          durationSeconds={durationSec}
          savedLocally={savedLocally}
          childTouchZone={childTouchZone}
          onPlayAgain={handleStartGame}
          onChangePack={onExitToHub}
          onBackToLobby={handleBackToLobby}
        />
      </div>
    );
  }

  const staminaLow = hud.stamina <= STAMINA_LOW_THRESHOLD;
  const altRatio = Math.min(
    1,
    Math.max(0, hud.altitudeM / Math.max(1, hud.targetAltitudeM)),
  );
  const rivalAltRatio = Math.min(
    1,
    Math.max(0, hud.rivalAltitudeM / Math.max(1, hud.targetAltitudeM)),
  );
  const isManual = config.controlStyle === 'manual';

  return (
    <div
      data-testid="sky-arena"
      className="relative flex min-h-0 flex-1 flex-col overflow-hidden bg-[#0284C7] select-none"
    >
      {/* Slim World-Matched Top HUD (32px on phone-landscape, 44px on desktop/portrait) */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-15 flex h-11 min-w-0 items-center justify-between gap-1.5 px-2 sm:gap-2 sm:px-4 phone-landscape:h-8! phone-landscape:px-2!">
        {/* Left HUD Cluster: Altitude & Stamina */}
        <div className="pointer-events-auto flex min-w-0 items-center gap-1.5 rounded-xl bg-[#0F172A]/80 px-2 py-1 text-white shadow-sm sm:gap-2 sm:px-2.5 phone-landscape:gap-1.5! phone-landscape:rounded-lg! phone-landscape:px-2! phone-landscape:py-0.5!">
          <div className="flex shrink-0 items-center gap-1 text-[11px] font-black tabular-nums sm:text-xs phone-landscape:text-[11px]!">
            <Mountain className="h-3.5 w-3.5 shrink-0 text-[#38BDF8]" />
            <span data-testid="sky-hud-altitude">{hud.altitudeM}m</span>
            <span className="hidden text-[10px] font-semibold text-[#94A3B8] sm:inline">
              {hud.nextPosTargetM !== null
                ? `/ Pos ${hud.nextPosTargetM}m`
                : `/${hud.targetAltitudeM}m`}
            </span>
          </div>

          <div className="h-3.5 w-px shrink-0 bg-white/20" />

          {/* Stamina Meter */}
          <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
            <Zap
              className={`h-3.5 w-3.5 shrink-0 ${
                staminaLow ? 'text-[#FB923C]' : 'text-[#FACC15]'
              }`}
            />
            <div className="h-2 w-10 overflow-hidden rounded-full bg-white/20 sm:w-24 phone-landscape:h-1.5! phone-landscape:w-14!">
              <div
                className={`h-full transition-all duration-150 ${
                  staminaLow ? 'bg-[#FB923C]' : 'bg-[#FACC15]'
                }`}
                style={{width: `${Math.max(4, hud.stamina)}%`}}
              />
            </div>
            <span
              data-testid="sky-hud-stamina"
              className="text-[11px] font-extrabold tabular-nums"
            >
              {hud.stamina}%
            </span>
          </div>
        </div>

        {/* Center Banner Notification (only when active) */}
        {hud.bannerText && (
          <div className="hidden rounded-xl bg-[#0F172A]/82 px-3 py-1 text-xs font-extrabold text-[#FEF08A] shadow-sm md:block">
            {hud.bannerText}
          </div>
        )}

        {/* Right HUD Cluster: Score, Stars, Audio & Pause */}
        <div className="pointer-events-auto flex shrink-0 items-center gap-1 sm:gap-1.5">
          <div className="flex items-center gap-1.5 rounded-xl bg-[#0F172A]/80 px-2 py-1 text-[11px] font-black text-white shadow-sm tabular-nums sm:gap-2 sm:px-2.5 sm:text-xs phone-landscape:rounded-lg! phone-landscape:px-2! phone-landscape:py-0.5! phone-landscape:text-[11px]!">
            <span className="inline-flex items-center gap-0.5 text-[#FACC15] sm:gap-1">
              <Star className="h-3.5 w-3.5 fill-current" />
              {hud.starsCollected}
            </span>
            <span className="inline-flex items-center gap-0.5 text-[#7DD3FC] sm:gap-1">
              <Trophy className="h-3.5 w-3.5" />
              {hud.score}
            </span>
          </div>

          <button
            type="button"
            tabIndex={-1}
            aria-label={soundMuted ? 'Aktifkan Suara' : 'Matikan Suara'}
            onClick={(e) => {
              e.currentTarget.blur();
              handleToggleSound();
            }}
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-[#0F172A]/80 text-white shadow-sm hover:bg-[#1E293B] sm:h-8 sm:w-8 phone-landscape:h-7! phone-landscape:w-7!"
          >
            {soundMuted ? (
              <VolumeX className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            ) : (
              <Volume2 className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            )}
          </button>

          <button
            type="button"
            tabIndex={-1}
            aria-label="Jeda Permainan"
            data-testid="sky-pause-button"
            onClick={(e) => {
              e.currentTarget.blur();
              handleTogglePause();
            }}
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-[#0F172A]/80 text-white shadow-sm hover:bg-[#1E293B] sm:h-8 sm:w-8 phone-landscape:h-7! phone-landscape:w-7!"
          >
            <Pause className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
          </button>
        </div>
      </div>

      {/* Sub-HUD Mode Chip (Active Regu or Bot/Online Rival tracker, safely below Top HUD) */}
      {(hud.activeTeam || hud.rivalActive) && (
        <div className="pointer-events-none absolute top-12 left-2 z-15 flex flex-wrap items-center gap-1.5 sm:left-4 phone-landscape:top-9!">
          {hud.activeTeam && (
            <div
              data-testid="sky-active-team-badge"
              className="flex items-center gap-1.5 rounded-xl bg-[#0F172A]/82 px-2.5 py-1 text-[11px] font-black text-white shadow-sm"
            >
              <span
                className="h-2.5 w-2.5 shrink-0 rounded-full border border-white"
                style={{backgroundColor: hud.activeTeam.colorHex}}
              />
              <span>
                {hud.activeTeam.emoji} {hud.activeTeam.name}
              </span>
              <span className="text-[#93C5FD] tabular-nums">
                {hud.activeTeam.score} pts
              </span>
            </div>
          )}

          {hud.rivalActive && (
            <div
              data-testid="sky-rival-badge"
              className="flex items-center gap-1.5 rounded-xl bg-[#0F172A]/82 px-2.5 py-1 text-[11px] font-black text-white shadow-sm"
            >
              <span>{hud.rivalEmoji}</span>
              <span className="max-w-[110px] truncate">{hud.rivalName}</span>
              {hud.rivalKind === 'bot' && config.playMode === 'online_match' && (
                <span className="rounded bg-[#FEF3C7] px-1 text-[9px] font-black text-[#92400E]">
                  Bot AI
                </span>
              )}
              <span className="text-[#FDE047] tabular-nums">
                {hud.rivalAltitudeM}m · {hud.rivalScore}
              </span>
            </div>
          )}
        </div>
      )}

      {/* Full-Bleed Live 60FPS Sky Canvas */}
      <div ref={canvasWrapRef} className="relative min-h-0 flex-1 overflow-hidden">
        <canvas
          ref={canvasRef}
          data-testid="sky-canvas"
          className="block h-full w-full touch-none"
        />

        {/* Slim 18px Right-Edge Altitude Ruler (inside canvasWrapRef, safely above thumb controls) */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-12 right-1.5 bottom-20 z-10 flex w-3.5 flex-col items-center justify-between rounded-full bg-[#0F172A]/45 py-1.5 phone-landscape:top-9! phone-landscape:bottom-15!"
        >
          <span className="text-[8px] font-black text-[#FEF08A]">▲</span>
          <div className="relative my-1 w-1 flex-1 rounded-full bg-white/25">
            <div
              className="absolute right-0 bottom-0 left-0 rounded-full bg-[#38BDF8]"
              style={{height: `${Math.round(altRatio * 100)}%`}}
            />
            {hud.rivalActive && (
              <div
                className="absolute left-1/2 h-2 w-2 -translate-x-1/2 rounded-full border border-white bg-[#EC4899] shadow-2xs"
                style={{bottom: `calc(${Math.round(rivalAltRatio * 100)}% - 4px)`}}
              />
            )}
            <div
              className="absolute left-1/2 h-2.5 w-2.5 -translate-x-1/2 rounded-full border border-white bg-[#FACC15] shadow-xs"
              style={{bottom: `calc(${Math.round(altRatio * 100)}% - 5px)`}}
            />
          </div>
          <span className="text-[8px] font-bold text-white/80">0</span>
        </div>

        {/* Child-Safe Preset Reactions Bar (Online Match Only, Zero Free-Text Chat) */}
        {config.playMode === 'online_match' && hud.phase === 'climbing' && (
          <div
            data-testid="sky-reactions-bar"
            className="pointer-events-auto absolute bottom-16 left-1/2 z-15 flex -translate-x-1/2 items-center gap-0.5 rounded-2xl border border-white/30 bg-[#0F172A]/82 px-1.5 py-1 shadow-md sm:top-12 sm:right-7 sm:bottom-auto sm:left-auto sm:translate-x-0 phone-landscape:top-9! phone-landscape:right-7! phone-landscape:bottom-auto! phone-landscape:left-auto! phone-landscape:translate-x-0!"
          >
            {CHILD_SAFE_REACTIONS.map((rx) => (
              <button
                key={rx.id}
                type="button"
                tabIndex={-1}
                title={rx.label}
                aria-label={rx.label}
                onClick={(e) => {
                  e.currentTarget.blur();
                  void handleSendReaction(rx.id);
                }}
                className="flex h-7 w-7 items-center justify-center rounded-xl text-sm transition hover:bg-white/15 active:scale-90"
              >
                {rx.emoji}
              </button>
            ))}
          </div>
        )}

        {/* Multi-Touch Corner Thumb Controls (Phone Landscape + Touch Overlay) */}
        <div className="pointer-events-none absolute inset-x-0 bottom-2 z-15 flex items-end justify-between px-3 phone-landscape:bottom-1.5! phone-landscape:px-2.5!">
          {/* Left Thumb Zone: Left / Right */}
          <div className="pointer-events-auto flex items-center gap-2">
            <button
              type="button"
              tabIndex={-1}
              aria-label="Gerak Kiri"
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                touchLeftPointerRef.current = e.pointerId;
              }}
              onPointerUp={() => {
                touchLeftPointerRef.current = null;
              }}
              onPointerCancel={() => {
                touchLeftPointerRef.current = null;
              }}
              className="flex h-13 w-13 items-center justify-center rounded-2xl border-2 border-white/55 bg-[#0F172A]/68 text-white shadow-md active:scale-95 active:bg-[#0284C7] phone-landscape:h-11! phone-landscape:w-11! touch-none"
            >
              <ArrowLeft className="h-6 w-6 phone-landscape:h-5! phone-landscape:w-5!" />
            </button>

            <button
              type="button"
              tabIndex={-1}
              aria-label="Gerak Kanan"
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                touchRightPointerRef.current = e.pointerId;
              }}
              onPointerUp={() => {
                touchRightPointerRef.current = null;
              }}
              onPointerCancel={() => {
                touchRightPointerRef.current = null;
              }}
              className="flex h-13 w-13 items-center justify-center rounded-2xl border-2 border-white/55 bg-[#0F172A]/68 text-white shadow-md active:scale-95 active:bg-[#0284C7] phone-landscape:h-11! phone-landscape:w-11! touch-none"
            >
              <ArrowRight className="h-6 w-6 phone-landscape:h-5! phone-landscape:w-5!" />
            </button>
          </div>

          {/* Right Thumb Zone: Rocket Jetpack + Jump (in Manual Mode) */}
          <div className="pointer-events-auto flex items-center gap-2">
            <button
              type="button"
              tabIndex={-1}
              disabled={hud.jetpackCharges <= 0 || hud.jetpackActive}
              aria-label="Aktifkan Sayap Roket"
              onClick={(e) => {
                e.currentTarget.blur();
                jetpackJustPressedRef.current = true;
              }}
              className={`relative flex h-13 items-center justify-center gap-1.5 rounded-2xl border-2 px-3 font-black shadow-md transition active:scale-95 phone-landscape:h-11! phone-landscape:px-2.5! ${
                hud.jetpackCharges > 0 && !hud.jetpackActive
                  ? 'border-[#FEF08A] bg-[#F59E0B] text-[#0F172A]'
                  : 'border-white/25 bg-[#0F172A]/45 text-white/50'
              }`}
            >
              <Rocket className="h-5 w-5 phone-landscape:h-4! phone-landscape:w-4!" />
              <span className="text-xs tabular-nums">
                {hud.jetpackCharges}
              </span>
            </button>

            {isManual && (
              <button
                type="button"
                tabIndex={-1}
                aria-label="Lompat"
                onPointerDown={(e) => {
                  e.currentTarget.setPointerCapture(e.pointerId);
                  touchJumpPointerRef.current = e.pointerId;
                  jumpJustPressedRef.current = true;
                }}
                onPointerUp={() => {
                  touchJumpPointerRef.current = null;
                  jumpJustReleasedRef.current = true;
                }}
                onPointerCancel={() => {
                  touchJumpPointerRef.current = null;
                  jumpJustReleasedRef.current = true;
                }}
                className="flex h-14 w-16 items-center justify-center rounded-2xl border-2 border-[#7DD3FC] bg-[#0284C7]/90 text-white shadow-md active:scale-95 active:bg-[#0369A1] phone-landscape:h-12! phone-landscape:w-14! touch-none"
              >
                <ArrowUp className="h-7 w-7 phone-landscape:h-5! phone-landscape:w-5!" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Dedicated Bottom Dock Strip for IFP childTouchZone on non-phone-landscape */}
      {childTouchZone && (
        <div className="flex shrink-0 items-center justify-center gap-4 border-t border-white/20 bg-[#0F172A] px-4 py-2 text-xs font-bold text-[#E2E8F0] phone-landscape:hidden!">
          <span>Sentuh tombol sudut atau gunakan keyboard: A/D Gerak · Space Lompat · Shift Roket</span>
        </div>
      )}

      {/* Question Phase Modal (2-Column Landscape, Stacked Portrait) */}
      {hud.phase === 'question' && activeQuestion && (
        <SkyQuestionModal
          question={activeQuestion}
          questionNumber={hud.questionsCycled + 1}
          biomeName={hud.biomeName}
          altitudeM={hud.altitudeM}
          stamina={hud.stamina}
          checkpointSummit={hud.pendingCheckpointSummit}
          checkpointGateTotal={hud.checkpointGateTotal}
          checkpointGateRemaining={hud.checkpointGateRemaining}
          isFinalSummitGate={hud.pendingFinalSummitCompletion}
          childTouchZone={childTouchZone}
          isOnline={isOnline}
          onlineSecondsLeft={onlineSecondsLeft}
          rivalStatusText={rivalQuizNotice}
          companionSpeakerActive={companionSpeakerActive}
          onCompanionAudioDispatch={onCompanionAudioDispatch}
          onSubmitAnswer={handleSubmitQuestionAnswer}
          onContinueClimb={() => handleContinueClimb()}
        />
      )}

      {/* Local Teams Estafet Handover Overlay */}
      {hud.pendingTeamHandover && hud.activeTeam && hud.phase === 'climbing' && (
        <div
          data-testid="sky-handover-modal"
          className="absolute inset-0 z-25 flex items-center justify-center bg-[#0F172A]/82 p-4"
        >
          <div className="w-full max-w-md space-y-3 rounded-3xl border-2 border-[#38BDF8] bg-white p-5 text-center shadow-2xl phone-landscape:p-3.5!">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl text-2xl text-white shadow-sm" style={{backgroundColor: hud.activeTeam.colorHex}}>
              {hud.activeTeam.emoji}
            </div>
            <h2 className="font-display text-xl font-black text-[#0F172A] phone-landscape:text-base!">
              Estafet Regu: {hud.activeTeam.name}!
            </h2>
            <p className="text-xs font-semibold text-[#475569]">
              Silakan bergantian memegang kendali! Ketinggian sekarang {hud.altitudeM}m · Skor Regu: {hud.activeTeam.score} pts.
            </p>
            <button
              type="button"
              data-testid="sky-handover-continue"
              onClick={handleAcknowledgeHandover}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#0284C7] py-3 text-sm font-black text-white shadow-sm hover:bg-[#0369A1] phone-landscape:py-2!"
            >
              <Play className="h-4 w-4 fill-current" />
              <span>Siap Mendaki!</span>
            </button>
          </div>
        </div>
      )}

      {/* Pause Overlay Modal */}
      {hud.isPaused && hud.phase === 'climbing' && (
        <div
          data-testid="sky-pause-modal"
          className="absolute inset-0 z-30 flex items-center justify-center bg-[#0F172A]/82 p-4"
        >
          <div className="w-full max-w-sm space-y-3 rounded-3xl border-2 border-[#38BDF8]/60 bg-white p-5 text-center shadow-2xl phone-landscape:max-w-md! phone-landscape:space-y-2! phone-landscape:p-3.5!">
            <h2 className="font-display text-xl font-black text-[#0F172A] phone-landscape:text-base!">
              Permainan Dijeda
            </h2>
            <p className="text-xs font-semibold text-[#475569] tabular-nums">
              Ketinggian: {hud.altitudeM}m · Skor: {hud.score}
            </p>
            <div className="space-y-2">
              <button
                type="button"
                onClick={handleTogglePause}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#0284C7] py-2.5 text-sm font-black text-white hover:bg-[#0369A1] phone-landscape:py-2!"
              >
                <Play className="h-4 w-4 fill-current" />
                <span>Lanjutkan Mendaki</span>
              </button>
              <button
                type="button"
                onClick={handleStartGame}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] py-2 text-sm font-bold text-[#0F172A] hover:bg-[#F1F5F9] phone-landscape:py-1.5!"
              >
                <RotateCcw className="h-4 w-4" />
                <span>Ulangi Ekspedisi</span>
              </button>
              <button
                type="button"
                onClick={handleBackToLobby}
                className="w-full rounded-xl py-1.5 text-xs font-bold text-[#64748B] hover:text-[#0F172A]"
              >
                Kembali ke Pengaturan
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
