import React, {useCallback, useEffect, useRef, useState} from 'react';
import {
  DEFAULT_QUICK_MATCH_TIMEOUT_MS,
  REACTION_COOLDOWN_MS,
  canSendReaction,
  createOnlineMatchSession,
  gameMotion,
  generateGenericBotDecision,
  getQuestionItemsByPack,
  hybridAudioPlayer,
  saveSessionScore,
  scheduleBotDecision,
  type BotDecision,
  type BotDifficulty,
  type ChildSafeReactionId,
  type GameStagePluginProps,
  type OnlineMatchSessionController,
  type OnlineMatchState,
} from '../../sdk';
import {grandPrixAssetStore} from './assetLoader';
import {GrandPrixAudioEngine} from './audio';
import {
  createDefaultGrandPrixConfig,
  FALLBACK_GRAND_PRIX_QUESTIONS,
  getRecommendedTempoForPhase,
  ONLINE_SECTOR_TIMEOUT_MS,
  QUIZ_KART_GAME_ID,
  VIRTUAL_CANVAS_HEIGHT,
  VIRTUAL_CANVAS_WIDTH,
} from './constants';
import {
  advanceOnlineSectorIdempotent,
  applyOpponentSectorResult,
  applyRacerReaction,
  buildGrandPrixSessionScorePayload,
  createInitialRaceState,
  extractGrandPrixQuestions,
  getActingRacer,
  pruneExpiredReactions,
  resolveTotalSectorCount,
  steerPlayerLane,
  submitSectorAnswer,
  tickCountdown,
  tickQuestionTimer,
  tickSprintPhase,
  togglePauseRace,
  type OnlineRacerSeed,
} from './engine';
import {FloatingQuizPanel} from './FloatingQuizPanel';
import {GrandPrixPodium} from './GrandPrixPodium';
import {
  createKartRendererVisualState,
  renderGrandPrixCanvasFrame,
  spawnCanvasBurst,
  stepKartRendererVisuals,
  triggerRendererCallout,
  type KartRendererVisualState,
} from './kartCanvasRenderer';
import {LobbyGarasi} from './LobbyGarasi';
import {OnlineRoomLobby} from './OnlineRoomLobby';
import {
  extractNewOnlineOpponentMoves,
  extractNewOnlineReactions,
  haveAllOnlinePlayersAnsweredRound,
  mapOnlineParticipantsToSeeds,
  orderQuestionsByOnlineIds,
  type OnlinePlayerStatSnapshot,
} from './onlineSync';
import {OrientationGuard} from './OrientationGuard';
import {RaceHUD} from './RaceHUD';
import {QuickGuideModal} from './TouchTooltip';
import type {
  AssetLoadProgress,
  GrandPrixConfig,
  GrandPrixQuestion,
  GrandPrixRaceState,
} from './types';
import {useGameLoop} from './useGameLoop';

type ScreenView = 'lobby' | 'online_room' | 'race';

interface PendingBotTask {
  readonly botId: string;
  readonly decision: BotDecision;
  cancel: () => void;
  resolved: boolean;
}

export const QuizKartGame: React.FC<GameStagePluginProps> = ({
  activePack,
  childTouchZone,
  isOnline,
  teacherProfile,
  onDataMutated,
  companionSpeakerActive,
  onCompanionAudioDispatch,
  availablePacks,
  onSelectPack,
  onCreateNewPack,
  onExitToHub,
  initialPlayMode,
  isLicensedOffline = true,
  onRequireUpgrade,
}) => {
  const initialPhase = activePack?.phase ?? 'B';

  const [config, setConfig] = useState<GrandPrixConfig>(() => {
    const base = createDefaultGrandPrixConfig(initialPhase);
    return {
      ...base,
      playMode: initialPlayMode ?? base.playMode,
    };
  });

  const [view, setView] = useState<ScreenView>('lobby');
  const [questions, setQuestions] = useState<readonly GrandPrixQuestion[]>(
    FALLBACK_GRAND_PRIX_QUESTIONS,
  );
  const [usedFallbackQuestions, setUsedFallbackQuestions] = useState<boolean>(true);
  const [raceState, setRaceState] = useState<GrandPrixRaceState | null>(null);
  const [muted, setMuted] = useState<boolean>(false);
  const [reducedMotion, setReducedMotion] = useState<boolean>(() =>
    gameMotion.isReduced(),
  );
  const [guideOpen, setGuideOpen] = useState<boolean>(false);
  const [isStarting, setIsStarting] = useState<boolean>(false);
  const [loadProgress, setLoadProgress] = useState<AssetLoadProgress | null>(null);
  const [botStatusText, setBotStatusText] = useState<string | null>(null);
  const [onlineState, setOnlineState] = useState<OnlineMatchState | null>(null);
  const [reactionOnCooldown, setReactionOnCooldown] = useState<boolean>(false);

  const stageRootRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const raceStateRef = useRef<GrandPrixRaceState | null>(null);
  raceStateRef.current = raceState;

  const configRef = useRef<GrandPrixConfig>(config);
  configRef.current = config;
  const questionsRef = useRef<readonly GrandPrixQuestion[]>(questions);
  questionsRef.current = questions;

  const visualRef = useRef<KartRendererVisualState>(createKartRendererVisualState());
  const audioRef = useRef<GrandPrixAudioEngine | null>(null);
  const botTasksRef = useRef<PendingBotTask[]>([]);
  const lastCountdownBeepRef = useRef<number>(-1);
  const savedScoreMatchKeyRef = useRef<string | null>(null);
  const podiumPreloadedRef = useRef<boolean>(false);
  const mountedRef = useRef<boolean>(true);

  // Online Match Realtime refs & idempotency guards
  const localPlayerIdRef = useRef<string>(
    `gp_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
  );
  const onlineSessionRef = useRef<OnlineMatchSessionController | null>(null);
  const onlineUnsubRef = useRef<(() => void) | null>(null);
  const onlineStateRef = useRef<OnlineMatchState | null>(null);
  onlineStateRef.current = onlineState;
  const startedOnlineSeedRef = useRef<string | null>(null);
  const appliedOnlineRoundKeysRef = useRef<Set<string>>(new Set());
  const onlinePlayerStatsRef = useRef<Map<string, OnlinePlayerStatSnapshot>>(new Map());
  const onlineReactionTimestampsRef = useRef<Map<string, number>>(new Map());
  const lastBroadcastAdvanceSectorRef = useRef<number>(-1);
  const waitingElapsedMsRef = useRef<number>(0);
  const lastReactionSentAtRef = useRef<number>(0);
  const reactionCooldownTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const getAudio = useCallback((): GrandPrixAudioEngine => {
    if (!audioRef.current) {
      audioRef.current = new GrandPrixAudioEngine();
    }
    return audioRef.current;
  }, []);

  const teardownOnlineSession = useCallback(() => {
    onlineUnsubRef.current?.();
    onlineUnsubRef.current = null;
    onlineSessionRef.current?.leave();
    onlineSessionRef.current = null;
    onlineStateRef.current = null;
    startedOnlineSeedRef.current = null;
    appliedOnlineRoundKeysRef.current = new Set();
    onlinePlayerStatsRef.current = new Map();
    onlineReactionTimestampsRef.current = new Map();
    lastBroadcastAdvanceSectorRef.current = -1;
    waitingElapsedMsRef.current = 0;
    if (reactionCooldownTimerRef.current) {
      clearTimeout(reactionCooldownTimerRef.current);
      reactionCooldownTimerRef.current = null;
    }
    setReactionOnCooldown(false);
    setOnlineState(null);
  }, []);

  // Preload lobby assets on mount & cleanup audio/bot timers/online session on unmount
  useEffect(() => {
    mountedRef.current = true;
    void grandPrixAssetStore.preloadLobby();

    const unsubMotion = gameMotion.subscribe(setReducedMotion);
    const unsubTts = hybridAudioPlayer.subscribe((speaking) => {
      const audio = getAudio();
      audio.setTtsActive(speaking);
      const current = raceStateRef.current;
      if (current) {
        audio.syncEngine(current.phase, getActingRacer(current).lastNitroTier);
      }
    });

    return () => {
      mountedRef.current = false;
      unsubMotion();
      unsubTts();
      for (const task of botTasksRef.current) {
        task.cancel();
      }
      botTasksRef.current = [];
      onlineUnsubRef.current?.();
      onlineUnsubRef.current = null;
      onlineSessionRef.current?.leave();
      onlineSessionRef.current = null;
      if (reactionCooldownTimerRef.current) {
        clearTimeout(reactionCooldownTimerRef.current);
        reactionCooldownTimerRef.current = null;
      }
      hybridAudioPlayer.stop();
      audioRef.current?.dispose();
      audioRef.current = null;
    };
  }, [getAudio]);

  // Sync recommended tempo when activePack phase changes
  useEffect(() => {
    if (!activePack?.phase) return;
    setConfig((prev) => ({
      ...prev,
      phase: activePack.phase,
      tempo: getRecommendedTempoForPhase(activePack.phase),
    }));
  }, [activePack?.phase]);

  // Load questions whenever activePack changes
  useEffect(() => {
    let cancelled = false;
    const loadPackQuestions = async () => {
      if (!activePack?.id) {
        if (!cancelled) {
          setQuestions(FALLBACK_GRAND_PRIX_QUESTIONS);
          setUsedFallbackQuestions(true);
        }
        return;
      }
      try {
        const records = await getQuestionItemsByPack(activePack.id);
        const extracted = extractGrandPrixQuestions(records);
        if (!cancelled) {
          setQuestions(extracted.questions);
          setUsedFallbackQuestions(extracted.usedFallbackQuestions);
        }
      } catch {
        if (!cancelled) {
          setQuestions(FALLBACK_GRAND_PRIX_QUESTIONS);
          setUsedFallbackQuestions(true);
        }
      }
    };
    void loadPackQuestions();
    return () => {
      cancelled = true;
    };
  }, [activePack?.id]);

  // Lazily warm selected biome assets when user switches biome in lobby
  useEffect(() => {
    if (view === 'lobby') {
      void grandPrixAssetStore.preloadBiome(config.biomeId);
    }
  }, [config.biomeId, view]);

  const clearBotTasks = useCallback(() => {
    for (const task of botTasksRef.current) {
      task.cancel();
    }
    botTasksRef.current = [];
    setBotStatusText(null);
  }, []);

  const commitPendingBotsImmediately = useCallback((state: GrandPrixRaceState): GrandPrixRaceState => {
    let working = state;
    for (const task of botTasksRef.current) {
      if (!task.resolved) {
        task.resolved = true;
        task.cancel();
        working = applyOpponentSectorResult(
          working,
          task.botId,
          task.decision.isCorrect,
          task.decision.thinkDurationMs,
        );
      }
    }
    botTasksRef.current = [];
    setBotStatusText(null);
    return working;
  }, []);

  // Safe mobile landscape + fullscreen helper (inside user gesture, never throws)
  const requestLandscapeFullscreen = useCallback(() => {
    if (typeof window === 'undefined') return;
    try {
      const target = stageRootRef.current ?? document.documentElement;
      if (target && typeof target.requestFullscreen === 'function' && !document.fullscreenElement) {
        void target.requestFullscreen().catch(() => {});
      }
      const orient = window.screen?.orientation as
        | (ScreenOrientation & {lock?: (orientation: string) => Promise<void>})
        | undefined;
      if (orient && typeof orient.lock === 'function') {
        void orient.lock('landscape').catch(() => {});
      }
    } catch {
      // Safe no-op on iOS Safari / embedded iframes
    }
  }, []);

  const handleToggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      const audio = getAudio();
      audio.setMuted(next);
      if (next) {
        hybridAudioPlayer.stop();
      }
      const current = raceStateRef.current;
      if (current) {
        audio.syncEngine(current.phase, getActingRacer(current).lastNitroTier);
      }
      return next;
    });
  }, [getAudio]);

  const handleToggleReducedMotion = useCallback(() => {
    const next = gameMotion.toggleReduced();
    setReducedMotion(next);
  }, []);

  const startRaceWithConfig = useCallback(
    async (
      targetConfig: GrandPrixConfig,
      onlineParticipants?: readonly OnlineRacerSeed[],
      overrideQuestions?: readonly GrandPrixQuestion[],
    ) => {
      const audio = getAudio();
      audio.unlock();
      audio.setMuted(muted);

      // On touch narrow screens, try landscape fullscreen smoothly inside the start tap gesture
      if (
        typeof window !== 'undefined' &&
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(pointer: coarse)').matches &&
        window.innerWidth < 900
      ) {
        requestLandscapeFullscreen();
      }

      setIsStarting(true);
      setLoadProgress({loaded: 0, total: 1, percent: 0, failedKeys: []});
      try {
        await grandPrixAssetStore.preloadRaceBundle(
          targetConfig.biomeId,
          (progress) => {
            if (mountedRef.current) {
              setLoadProgress(progress);
            }
          },
        );
      } finally {
        if (mountedRef.current) {
          setIsStarting(false);
        }
      }

      if (!mountedRef.current) return;

      clearBotTasks();
      hybridAudioPlayer.stop();
      visualRef.current = createKartRendererVisualState();
      lastCountdownBeepRef.current = -1;
      savedScoreMatchKeyRef.current = null;
      podiumPreloadedRef.current = false;
      waitingElapsedMsRef.current = 0;

      const rawProfileName =
        teacherProfile?.username?.trim() || teacherProfile?.teacherName?.trim() || '';
      const playerName =
        rawProfileName.length > 0 && rawProfileName !== 'Mode Tamu (Uji Coba)'
          ? rawProfileName
          : 'Pembalap Kamu';

      const fresh = createInitialRaceState({
        config: targetConfig,
        questions: overrideQuestions ?? questions,
        usedFallbackQuestions,
        playerDisplayName: playerName,
        onlineParticipants,
      });

      setRaceState(fresh);
      setView('race');
    },
    [
      clearBotTasks,
      getAudio,
      muted,
      questions,
      requestLandscapeFullscreen,
      teacherProfile?.teacherName,
      teacherProfile?.username,
      usedFallbackQuestions,
    ],
  );

  const ensureOnlineSession = useCallback((): OnlineMatchSessionController => {
    if (onlineSessionRef.current) {
      return onlineSessionRef.current;
    }

    const rawProfileName =
      teacherProfile?.username?.trim() || teacherProfile?.teacherName?.trim() || '';
    const displayName =
      rawProfileName.length > 0 && rawProfileName !== 'Mode Tamu (Uji Coba)'
        ? rawProfileName
        : 'Pembalap Kamu';

    const session = createOnlineMatchSession({
      gameId: QUIZ_KART_GAME_ID,
      localPlayerId: localPlayerIdRef.current,
      localDisplayName: displayName,
      localAvatarEmoji: '🏎️',
      packId: activePack?.id ?? 'builtin_grandprix_fallback',
      defaultBotDifficulty: configRef.current.botDifficulty,
      quickMatchBucket: configRef.current.phase,
    });

    onlineSessionRef.current = session;
    appliedOnlineRoundKeysRef.current = new Set();
    onlinePlayerStatsRef.current = new Map();
    onlineReactionTimestampsRef.current = new Map();
    startedOnlineSeedRef.current = null;
    lastBroadcastAdvanceSectorRef.current = -1;

    onlineUnsubRef.current = session.subscribe((nextOnline) => {
      if (!mountedRef.current) return;
      onlineStateRef.current = nextOnline;
      setOnlineState(nextOnline);

      // 1. Launch race automatically for both Host & Guest when match:start arrives
      if (
        nextOnline.status === 'playing' &&
        nextOnline.seed &&
        startedOnlineSeedRef.current !== nextOnline.seed
      ) {
        startedOnlineSeedRef.current = nextOnline.seed;
        appliedOnlineRoundKeysRef.current = new Set();
        onlinePlayerStatsRef.current = new Map();
        lastBroadcastAdvanceSectorRef.current = -1;

        const currentCfg: GrandPrixConfig = {
          ...configRef.current,
          playMode: 'online_match',
          sectorCount: nextOnline.totalRounds || configRef.current.sectorCount,
        };
        const orderedDeck = orderQuestionsByOnlineIds(
          questionsRef.current,
          nextOnline.questionIds,
          nextOnline.totalRounds,
        );
        const seeds = mapOnlineParticipantsToSeeds(nextOnline, currentCfg);
        void startRaceWithConfig(currentCfg, seeds, orderedDeck);
        return;
      }

      // 2. Sync opponent moves, reactions & idempotent round advancement during active online race
      const activeRace = raceStateRef.current;
      if (!activeRace || activeRace.config.playMode !== 'online_match') {
        return;
      }

      const moveDiff = extractNewOnlineOpponentMoves({
        onlineState: nextOnline,
        appliedRoundKeys: appliedOnlineRoundKeysRef.current,
        prevStats: onlinePlayerStatsRef.current,
      });
      appliedOnlineRoundKeysRef.current = moveDiff.nextAppliedKeys;
      onlinePlayerStatsRef.current = moveDiff.nextStats;

      const rxDiff = extractNewOnlineReactions({
        onlineState: nextOnline,
        prevReactionTimestamps: onlineReactionTimestampsRef.current,
      });
      onlineReactionTimestampsRef.current = rxDiff.nextTimestamps;

      const allAnsweredCurrent = haveAllOnlinePlayersAnsweredRound(
        nextOnline,
        activeRace.currentSectorIndex,
      );
      const remoteAdvancedCurrent =
        nextOnline.currentRound > activeRace.currentSectorIndex;

      if (
        moveDiff.moves.length > 0 ||
        rxDiff.reactions.length > 0 ||
        allAnsweredCurrent ||
        remoteAdvancedCurrent
      ) {
        setRaceState((prev) => {
          if (!prev || prev.config.playMode !== 'online_match') return prev;
          let updated = prev;

          for (const mv of moveDiff.moves) {
            updated = applyOpponentSectorResult(
              updated,
              mv.playerId,
              mv.isCorrect,
              mv.estimatedReactionMs,
            );
          }

          for (const rx of rxDiff.reactions) {
            updated = applyRacerReaction(updated, rx.playerId, rx.reactionId);
          }

          if (
            (allAnsweredCurrent || remoteAdvancedCurrent) &&
            (updated.phase === 'waiting_opponent' ||
              (updated.phase === 'question' && remoteAdvancedCurrent))
          ) {
            waitingElapsedMsRef.current = 0;
            updated = advanceOnlineSectorIdempotent(
              updated,
              updated.currentSectorIndex,
            );
          }

          return updated;
        });

        // Host broadcasts round advancement idempotently once all players answered
        if (
          allAnsweredCurrent &&
          nextOnline.hostPlayerId === nextOnline.localPlayerId &&
          lastBroadcastAdvanceSectorRef.current < activeRace.currentSectorIndex
        ) {
          lastBroadcastAdvanceSectorRef.current = activeRace.currentSectorIndex;
          void session.advanceRound(activeRace.currentSectorIndex + 1);
        }
      }
    });

    return session;
  }, [
    activePack?.id,
    startRaceWithConfig,
    teacherProfile?.teacherName,
    teacherProfile?.username,
  ]);

  const handleOpenOnlineRoom = useCallback(() => {
    const audio = getAudio();
    audio.unlock();
    const session = ensureOnlineSession();
    setOnlineState(session.getState());
    setView('online_room');
  }, [ensureOnlineSession, getAudio]);

  const handleStartOnlineMatch = useCallback(async () => {
    const session = onlineSessionRef.current;
    if (!session) return;
    const targetConfig: GrandPrixConfig = {...config, playMode: 'online_match'};
    const totalRounds = resolveTotalSectorCount(targetConfig, questions.length);
    const questionIds: string[] = [];
    for (let i = 0; i < totalRounds; i += 1) {
      questionIds.push(questions[i % questions.length].id);
    }
    await session.startMatch({
      packId: activePack?.id ?? 'builtin_grandprix_fallback',
      questionIds,
      totalRounds,
    });
  }, [activePack?.id, config, questions]);

  const handleSendOnlineReaction = useCallback(
    async (reactionId: ChildSafeReactionId) => {
      const session = onlineSessionRef.current;
      if (!session) return;
      const now = Date.now();
      if (!canSendReaction(lastReactionSentAtRef.current, now, REACTION_COOLDOWN_MS)) {
        return;
      }
      const sent = await session.sendReaction(reactionId);
      if (sent) {
        lastReactionSentAtRef.current = now;
        setReactionOnCooldown(true);
        if (reactionCooldownTimerRef.current) {
          clearTimeout(reactionCooldownTimerRef.current);
        }
        reactionCooldownTimerRef.current = setTimeout(() => {
          if (mountedRef.current) {
            setReactionOnCooldown(false);
          }
        }, REACTION_COOLDOWN_MS);
      }
    },
    [],
  );

  const handleStartRace = useCallback(() => {
    if (config.playMode === 'online_match') {
      handleOpenOnlineRoom();
      return;
    }
    teardownOnlineSession();
    void startRaceWithConfig(config);
  }, [config, handleOpenOnlineRoom, startRaceWithConfig, teardownOnlineSession]);

  const handleRestartRace = useCallback(() => {
    if (config.playMode === 'online_match') {
      const session = onlineSessionRef.current;
      const curOnline = onlineStateRef.current;
      if (
        session &&
        curOnline &&
        (curOnline.hostPlayerId === curOnline.localPlayerId ||
          curOnline.opponentKind === 'bot')
      ) {
        void handleStartOnlineMatch();
        return;
      }
      setRaceState(null);
      setView('online_room');
      return;
    }
    void startRaceWithConfig(config);
  }, [config, handleStartOnlineMatch, startRaceWithConfig]);

  const handleReturnToLobby = useCallback(() => {
    clearBotTasks();
    teardownOnlineSession();
    hybridAudioPlayer.stop();
    getAudio().syncEngine('lobby', null);
    setRaceState(null);
    setView('lobby');
  }, [clearBotTasks, getAudio, teardownOnlineSession]);

  const handleTogglePause = useCallback(() => {
    setRaceState((prev) => {
      if (!prev) return prev;
      const next = togglePauseRace(prev);
      if (next.phase === 'paused') {
        clearBotTasks();
        hybridAudioPlayer.stop();
      }
      return next;
    });
  }, [clearBotTasks]);

  const handleSelectAnswer = useCallback(
    (selectedValue: string) => {
      const audio = getAudio();
      audio.unlock();
      hybridAudioPlayer.stop();

      const prevSnapshot = raceStateRef.current;
      if (!prevSnapshot || prevSnapshot.phase !== 'question' || prevSnapshot.answerLocked) {
        return;
      }

      const isOnlineMatch = prevSnapshot.config.playMode === 'online_match';
      const curOnline = onlineStateRef.current;
      const opponentAlreadyAnswered =
        isOnlineMatch && curOnline
          ? curOnline.players
              .filter((p) => p.playerId !== curOnline.localPlayerId)
              .every((p) =>
                curOnline.answeredRoundKeys.includes(
                  `${prevSnapshot.currentSectorIndex}:${p.playerId}`,
                ),
              )
          : false;

      const res = submitSectorAnswer(prevSnapshot, selectedValue, undefined, {
        waitForOnlineOpponent: isOnlineMatch && !opponentAlreadyAnswered,
      });
      if (!res.accepted || !res.outcome) return;

      // Play immediate Nitro / Slip / Overtake SFX
      audio.playNitroBurst(res.outcome.nitroTier);
      if (res.outcome.didOvertake) {
        audio.playOvertake();
      }

      let finalNext = res.nextState;
      if (prevSnapshot.config.playMode === 'vs_bot') {
        finalNext = commitPendingBotsImmediately(finalNext);
      }

      raceStateRef.current = finalNext;
      setRaceState(finalNext);

      // Broadcast answer cleanly in online_match mode
      if (isOnlineMatch && onlineSessionRef.current) {
        const question = prevSnapshot.questions[prevSnapshot.currentSectorIndex];
        void onlineSessionRef.current.submitAnswer({
          roundIndex: prevSnapshot.currentSectorIndex,
          questionId: question?.id ?? `sector-${prevSnapshot.currentSectorIndex}`,
          isCorrect: res.outcome.isCorrect,
          pointsDelta: res.outcome.deltaPoints,
          elapsedMs: res.outcome.reactionMs,
        });
      }
    },
    [commitPendingBotsImmediately, getAudio],
  );

  const handleSteerLeft = useCallback(() => {
    setRaceState((prev) => (prev ? steerPlayerLane(prev, 'left') : prev));
  }, []);

  const handleSteerRight = useCallback(() => {
    setRaceState((prev) => (prev ? steerPlayerLane(prev, 'right') : prev));
  }, []);

  // Schedule Adaptive Bot AI decisions for `vs_bot` AND transparent Online Quick Match Bot fallback
  const botWindowActive =
    view === 'race' &&
    raceState !== null &&
    (raceState.phase === 'question' ||
      (raceState.config.playMode === 'online_match' &&
        onlineState?.opponentKind === 'bot' &&
        raceState.phase === 'waiting_opponent'));

  useEffect(() => {
    const activeRace = raceStateRef.current;
    if (!botWindowActive || !activeRace) {
      return;
    }

    const isOfflineBotMode = activeRace.config.playMode === 'vs_bot';
    const isOnlineBotFallback =
      activeRace.config.playMode === 'online_match' &&
      onlineStateRef.current?.opponentKind === 'bot';

    if (!isOfflineBotMode && !isOnlineBotFallback) {
      return;
    }

    clearBotTasks();

    const currentQuestion = activeRace.questions[activeRace.currentSectorIndex];
    if (!currentQuestion) return;

    const human = activeRace.racers.find((r) => r.isLocalPlayer);
    const bots = activeRace.racers.filter((r) => r.opponentKind === 'bot');
    const diffOrder: BotDifficulty[] =
      activeRace.config.botDifficulty === 'hard'
        ? ['hard', 'medium', 'easy']
        : activeRace.config.botDifficulty === 'easy'
          ? ['easy', 'medium', 'hard']
          : ['medium', 'easy', 'hard'];

    const sectorIdx = activeRace.currentSectorIndex;
    const tasks: PendingBotTask[] = bots.map((bot, idx) => {
      const difficulty = diffOrder[idx % diffOrder.length];
      const decision = generateGenericBotDecision(
        {
          prompt: currentQuestion.prompt,
          questionType: currentQuestion.questionType,
          options: currentQuestion.options.map((o) => o.value),
          correctAnswer: currentQuestion.correctValue,
        },
        {
          difficulty,
          phase: activeRace.config.phase,
          roundIndex: sectorIdx,
          humanScore: human?.score ?? 0,
          botScore: bot.score,
          humanStreak: human?.streak ?? 0,
          roundTimeLimitMs: activeRace.sectorTimeLimitMs,
        },
      );

      const task: PendingBotTask = {
        botId: bot.id,
        decision,
        cancel: () => {},
        resolved: false,
      };

      const cancel = scheduleBotDecision(decision, {
        onPhaseChange: (step) => {
          if (idx === 0) {
            setBotStatusText(`🤖 ${step.message}`);
          }
        },
        onAnswer: (resolvedDecision) => {
          if (task.resolved) return;
          task.resolved = true;

          if (isOnlineBotFallback && onlineSessionRef.current) {
            onlineSessionRef.current.recordBotTurnResult({
              roundIndex: sectorIdx,
              questionId: currentQuestion.id,
              isCorrect: resolvedDecision.isCorrect,
              pointsDelta: resolvedDecision.isCorrect ? 130 : 0,
              elapsedMs: resolvedDecision.thinkDurationMs,
            });
            return;
          }

          setRaceState((prev) => {
            if (!prev || prev.phase !== 'question') return prev;
            return applyOpponentSectorResult(
              prev,
              bot.id,
              resolvedDecision.isCorrect,
              resolvedDecision.thinkDurationMs,
            );
          });
        },
      });

      task.cancel = cancel;
      return task;
    });

    botTasksRef.current = tasks;

    return () => {
      clearBotTasks();
    };
  }, [
    botWindowActive,
    clearBotTasks,
    raceState?.config.botDifficulty,
    raceState?.config.phase,
    raceState?.config.playMode,
    raceState?.currentSectorIndex,
  ]);

  // Sync procedural engine audio & preload podium assets near race end
  useEffect(() => {
    const audio = getAudio();
    if (view !== 'race' || !raceState) {
      audio.syncEngine('lobby', null);
      return;
    }

    const acting = getActingRacer(raceState);
    audio.syncEngine(raceState.phase, acting.lastNitroTier);

    if (
      raceState.phase === 'countdown' &&
      lastCountdownBeepRef.current !== raceState.countdownStep
    ) {
      lastCountdownBeepRef.current = raceState.countdownStep;
      audio.playCountdownBeep(raceState.countdownStep === 0);
    }

    // Lazily preload Podium assets 2 sectors before finish
    if (
      !podiumPreloadedRef.current &&
      raceState.currentSectorIndex >= Math.max(0, raceState.totalSectors - 2)
    ) {
      podiumPreloadedRef.current = true;
      void grandPrixAssetStore.preloadPodium();
    }

    // Persist session score once when race finishes & notify online session
    if (raceState.phase === 'finished') {
      const matchKey = `${raceState.startedAtMs}-${raceState.finishedAtMs ?? 'done'}`;
      if (savedScoreMatchKeyRef.current !== matchKey) {
        savedScoreMatchKeyRef.current = matchKey;
        audio.playFinishFanfare();
        if (raceState.config.playMode === 'online_match' && onlineSessionRef.current) {
          void onlineSessionRef.current.finishMatch('completed');
        }
        const payload = buildGrandPrixSessionScorePayload({
          state: raceState,
          activePack,
        });
        void saveSessionScore(payload)
          .then(() => onDataMutated())
          .catch(() => {});
      }
    }
  }, [activePack, getAudio, onDataMutated, raceState, view]);

  // Auto-pause offline races when teacher/student switches browser tab
  useEffect(() => {
    if (view !== 'race') return;
    const handleVisibility = () => {
      if (document.hidden) {
        setRaceState((prev) => {
          if (!prev || prev.config.playMode === 'online_match') return prev;
          if (
            prev.phase === 'question' ||
            prev.phase === 'sprint' ||
            prev.phase === 'countdown'
          ) {
            clearBotTasks();
            hybridAudioPlayer.stop();
            return togglePauseRace(prev, true);
          }
          return prev;
        });
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, [clearBotTasks, view]);

  // Laptop Keyboard Shortcuts: 1-4 answer, ArrowLeft/ArrowRight steer, P/Escape pause
  useEffect(() => {
    if (view !== 'race' || guideOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT')
      ) {
        return;
      }

      const current = raceStateRef.current;
      if (!current) return;

      if (event.key === 'ArrowLeft' || event.key === 'a' || event.key === 'A') {
        if (current.phase === 'sprint') {
          event.preventDefault();
          handleSteerLeft();
        }
        return;
      }

      if (event.key === 'ArrowRight' || event.key === 'd' || event.key === 'D') {
        if (current.phase === 'sprint') {
          event.preventDefault();
          handleSteerRight();
        }
        return;
      }

      if (event.key === 'p' || event.key === 'P' || event.key === 'Escape') {
        if (
          current.config.playMode !== 'online_match' &&
          current.phase !== 'finished'
        ) {
          event.preventDefault();
          handleTogglePause();
        }
        return;
      }

      if (current.phase === 'question' && !current.answerLocked) {
        const digit = Number(event.key);
        if (digit >= 1 && digit <= 6) {
          const q = current.questions[current.currentSectorIndex];
          const option = q?.options[digit - 1];
          if (option) {
            event.preventDefault();
            handleSelectAnswer(option.value);
          }
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    guideOpen,
    handleSelectAnswer,
    handleSteerLeft,
    handleSteerRight,
    handleTogglePause,
    view,
  ]);

  // Main 60fps Game Loop (drives countdown, question timer, sprint collisions, & Pseudo-3D Canvas)
  const loopActive = view === 'race' && raceState !== null && raceState.phase !== 'finished';

  useGameLoop(loopActive, (dtSec) => {
    const current = raceStateRef.current;
    if (!current) return;

    const dtMs = dtSec * 1000;
    let next = pruneExpiredReactions(current);

    if (next.phase === 'countdown') {
      next = tickCountdown(next, dtMs);
    } else if (next.phase === 'question' && !next.answerLocked) {
      const isOnlineMode = next.config.playMode === 'online_match';
      const ticked = tickQuestionTimer(next, dtMs, {
        waitForOnlineOpponent: false,
      });
      next = ticked.nextState;
      if (ticked.timedOut) {
        getAudio().playSlip();
        if (next.config.playMode === 'vs_bot') {
          next = commitPendingBotsImmediately(next);
        } else if (isOnlineMode && onlineSessionRef.current) {
          const timedQuestion = next.questions[next.currentSectorIndex];
          void onlineSessionRef.current.submitAnswer({
            roundIndex: next.currentSectorIndex,
            questionId: timedQuestion?.id ?? `sector-${next.currentSectorIndex}`,
            isCorrect: false,
            pointsDelta: 0,
            elapsedMs: ONLINE_SECTOR_TIMEOUT_MS,
          });
          if (lastBroadcastAdvanceSectorRef.current < next.currentSectorIndex) {
            lastBroadcastAdvanceSectorRef.current = next.currentSectorIndex;
            void onlineSessionRef.current.advanceRound(next.currentSectorIndex + 1);
          }
          next = advanceOnlineSectorIdempotent(next, next.currentSectorIndex);
        }
      }
    } else if (next.phase === 'waiting_opponent') {
      waitingElapsedMsRef.current += dtMs;
      if (next.sectorElapsedMs + waitingElapsedMsRef.current >= ONLINE_SECTOR_TIMEOUT_MS) {
        waitingElapsedMsRef.current = 0;
        if (
          onlineSessionRef.current &&
          lastBroadcastAdvanceSectorRef.current < next.currentSectorIndex
        ) {
          lastBroadcastAdvanceSectorRef.current = next.currentSectorIndex;
          void onlineSessionRef.current.advanceRound(next.currentSectorIndex + 1);
        }
        next = advanceOnlineSectorIdempotent(next, next.currentSectorIndex);
      }
    } else if (next.phase === 'sprint') {
      const sprintResult = tickSprintPhase(next, dtMs);
      next = sprintResult.nextState;

      if (sprintResult.events.length > 0) {
        const audio = getAudio();
        const visual = visualRef.current;
        for (const ev of sprintResult.events) {
          if (ev.category === 'item') {
            if (ev.kind === 'star_coin') {
              audio.playCoinPickup();
              spawnCanvasBurst(
                visual,
                VIRTUAL_CANVAS_WIDTH * 0.5,
                VIRTUAL_CANVAS_HEIGHT * 0.78,
                ['#FACC15', '#FEF08A', '#FFFFFF'],
                10,
                reducedMotion,
              );
            } else {
              audio.playPowerUp();
              const label =
                ev.kind === 'nitro_boost'
                  ? 'TABUNG NITRO! +45m'
                  : ev.kind === 'shield'
                    ? 'PERISAI AKTIF!'
                    : 'MAGNET KOIN AKTIF!';
              triggerRendererCallout(visual, label, '#FFFFFF', '#0284C7');
            }
          } else if (ev.absorbedByShield) {
            audio.playShieldBlock();
            triggerRendererCallout(visual, 'PERISAI MENANGKIS!', '#ECFDF5', '#059669');
          } else {
            audio.playSlip();
            visual.cameraShake = reducedMotion ? 0 : 6;
          }
        }
      }
    }

    if (next !== current) {
      raceStateRef.current = next;
      setRaceState(next);
    }

    // Advance visuals and render Pseudo-3D canvas frame
    stepKartRendererVisuals(visualRef.current, next, dtSec, reducedMotion);
    if (canvasRef.current) {
      renderGrandPrixCanvasFrame({
        canvas: canvasRef.current,
        state: next,
        visual: visualRef.current,
        assets: grandPrixAssetStore,
        reducedMotion,
      });
    }
  });

  // Canvas left/right tap steering during Sprint phase
  const handleCanvasPointerDown = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const current = raceStateRef.current;
    if (!current || current.phase !== 'sprint') return;
    const rect = event.currentTarget.getBoundingClientRect();
    const relX = (event.clientX - rect.left) / Math.max(1, rect.width);
    if (relX < 0.45) {
      handleSteerLeft();
    } else if (relX > 0.55) {
      handleSteerRight();
    }
  };

  const activeQuestion =
    raceState && raceState.currentSectorIndex < raceState.questions.length
      ? raceState.questions[raceState.currentSectorIndex]
      : null;

  return (
    <div
      ref={stageRootRef}
      data-testid="quiz-kart-grandprix-root"
      className="relative flex h-full min-h-0 flex-1 flex-col overflow-hidden bg-slate-950 select-none"
    >
      {view === 'online_room' && onlineState ? (
        <OnlineRoomLobby
          config={config}
          onlineState={onlineState}
          isOnline={isOnline}
          isStarting={isStarting}
          onCreatePrivateRoom={async () => {
            const session = ensureOnlineSession();
            await session.createPrivateRoom();
          }}
          onJoinPrivateRoom={async (code) => {
            const session = ensureOnlineSession();
            return session.joinPrivateRoom(code);
          }}
          onStartQuickMatch={async () => {
            const session = ensureOnlineSession();
            await session.startQuickMatch({
              timeoutMs: DEFAULT_QUICK_MATCH_TIMEOUT_MS,
              fallbackBotDifficulty: config.botDifficulty,
              isOnline,
            });
          }}
          onToggleReady={async () => {
            const session = onlineSessionRef.current;
            const local = onlineState.players.find(
              (p) => p.playerId === onlineState.localPlayerId,
            );
            if (session && local) {
              await session.setReady(!local.ready);
            }
          }}
          onSendReaction={handleSendOnlineReaction}
          onStartOnlineMatch={handleStartOnlineMatch}
          onCancelToLobby={handleReturnToLobby}
        />
      ) : view === 'lobby' || !raceState ? (
        <LobbyGarasi
          config={config}
          onChangeConfig={setConfig}
          onStartRace={handleStartRace}
          onOpenOnlineRoom={handleOpenOnlineRoom}
          onOpenQuickGuide={() => setGuideOpen(true)}
          muted={muted}
          onToggleMute={handleToggleMute}
          reducedMotion={reducedMotion}
          activePack={activePack}
          availablePacks={availablePacks}
          onSelectPack={onSelectPack}
          onCreateNewPack={onCreateNewPack}
          questionCount={questions.length}
          usedFallbackQuestions={usedFallbackQuestions}
          isStarting={isStarting}
          loadProgress={loadProgress}
          isLicensedOffline={isLicensedOffline}
          onRequireUpgrade={onRequireUpgrade}
        />
      ) : raceState.phase === 'finished' ? (
        <GrandPrixPodium
          state={raceState}
          reducedMotion={reducedMotion}
          onRestartRace={handleRestartRace}
          onReturnToLobby={handleReturnToLobby}
          onExitToHub={onExitToHub}
        />
      ) : (
        <div className="relative flex h-full min-h-0 flex-1 flex-col overflow-hidden">
          <canvas
            ref={canvasRef}
            onPointerDown={handleCanvasPointerDown}
            aria-label="Arena Balap Pseudo-3D Quiz Kart Grand Prix"
            className="h-full w-full touch-manipulation object-cover"
          />

          <RaceHUD
            state={raceState}
            muted={muted}
            reducedMotion={reducedMotion}
            onToggleMute={handleToggleMute}
            onTogglePause={handleTogglePause}
            onToggleReducedMotion={handleToggleReducedMotion}
            onOpenQuickGuide={() => setGuideOpen(true)}
            onSteerLeft={handleSteerLeft}
            onSteerRight={handleSteerRight}
            onRestartRace={handleRestartRace}
            onReturnToLobby={handleReturnToLobby}
            onExitToHub={onExitToHub}
            onlineRoomCode={onlineState?.roomCode}
            onlineOpponentIsBot={onlineState?.opponentKind === 'bot'}
            onSendReaction={
              raceState.config.playMode === 'online_match'
                ? (rxId) => void handleSendOnlineReaction(rxId)
                : undefined
            }
            reactionOnCooldown={reactionOnCooldown}
          />

          <FloatingQuizPanel
            state={raceState}
            question={activeQuestion}
            isOnline={isOnline}
            muted={muted}
            childTouchZone={childTouchZone}
            botStatusText={
              raceState.config.playMode === 'vs_bot' ||
              (raceState.config.playMode === 'online_match' &&
                onlineState?.opponentKind === 'bot')
                ? botStatusText
                : null
            }
            companionSpeakerActive={companionSpeakerActive}
            onCompanionAudioDispatch={onCompanionAudioDispatch}
            onSelectAnswer={handleSelectAnswer}
          />

          <OrientationGuard
            active={
              raceState.phase === 'countdown' ||
              raceState.phase === 'question' ||
              raceState.phase === 'waiting_opponent' ||
              raceState.phase === 'sprint'
            }
            onRequestLandscapeFullscreen={requestLandscapeFullscreen}
          />
        </div>
      )}

      <QuickGuideModal open={guideOpen} onClose={() => setGuideOpen(false)} />
    </div>
  );
};
