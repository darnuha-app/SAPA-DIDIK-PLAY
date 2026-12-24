import React, {useCallback, useEffect, useRef, useState} from 'react';
import {Award, CheckCircle2, Flame, Gift, Sparkles, Star, Trophy} from 'lucide-react';
import {
  GameConfettiCanvas,
  GameResultPodium,
  MathTextRenderer,
  VisualMediaRenderer,
  gameMotion,
  gameSfx,
  getQuestionItemsByPack,
  hybridAudioPlayer,
  saveSessionScore,
  type GameStagePluginProps,
} from '../../sdk';
import {
  DEFAULT_STAGE_8B_SLOTS,
  advanceToNextMystery,
  buildMysterySessionScorePayload,
  calculateMysteryStars,
  canRevealNextClue,
  classifyMysteryDevice,
  computeDeductionEfficiencyPercent,
  computeMysteryElapsedMs,
  createMysteryGameState,
  dismissMysteryLuckyBanner,
  extractMysteryQuestions,
  finishMysteryEarly,
  getActiveMysteryQuestion,
  holdMysteryTimer,
  isTimedDetectiveEnabled,
  passClassTeamTurn,
  resolveDefaultAutoReadForPhase,
  resolveMysteryKeyboardAction,
  resolveMysteryTeamRanking,
  resolveRecommendedMysteryMode,
  resolveRevealedMystery,
  resumeMysteryTimerFromHold,
  revealMysteryCurtain,
  revealNextMysteryClue,
  sanitizeMysteryTextForTts,
  selectMysteryBoardTile,
  submitSoloMcqAnswer,
  tickMysteryTimer,
  togglePauseMystery,
  type MysteryConfig,
  type MysteryGameState,
  type MysteryQuestion,
} from './engine';
import {MysteryArena} from './MysteryArena';
import {MysteryLobby} from './MysteryLobby';
import {MysteryNumberBoard} from './MysteryNumberBoard';

const TRANSITION_LOCK_MS = 350;
const TTS_DEBOUNCE_MS = 120;

function getViewportWidthSafe(): number {
  return typeof window !== 'undefined' ? window.innerWidth : 1280;
}

export const MysteryRevealGame: React.FC<GameStagePluginProps> = ({
  activePack,
  childTouchZone,
  isOnline,
  onDataMutated,
  companionSpeakerActive = false,
  onCompanionAudioDispatch,
  availablePacks,
  onSelectPack,
  onCreateNewPack,
  onExitToHub,
  initialPlayMode,
}) => {
  const [viewportWidth, setViewportWidth] = useState<number>(getViewportWidthSafe);
  const [questions, setQuestions] = useState<MysteryQuestion[]>([]);
  const [loadingQuestions, setLoadingQuestions] = useState<boolean>(true);
  const [sfxMuted, setSfxMuted] = useState<boolean>(() => gameSfx.isMuted());
  const [reducedMotion, setReducedMotion] = useState<boolean>(() =>
    gameMotion.isReduced(),
  );
  const [gameState, setGameState] = useState<MysteryGameState | null>(null);
  const [savedLocally, setSavedLocally] = useState<boolean>(false);
  const [isTransitionLocked, setIsTransitionLocked] = useState<boolean>(false);
  const [shakingOptionId, setShakingOptionId] = useState<string | null>(null);

  const userManuallyPickedModeRef = useRef<boolean>(false);
  const savedSessionRef = useRef<boolean>(false);
  const lockTimerRef = useRef<number | null>(null);
  const shakeTimerRef = useRef<number | null>(null);
  const ttsDebounceRef = useRef<number | null>(null);
  const lastSpokenKeyRef = useRef<string>('');

  const [config, setConfig] = useState<MysteryConfig>(() => ({
    gameMode:
      initialPlayMode === 'local_teams'
        ? 'class_stage'
        : getViewportWidthSafe() >= 1024
          ? 'class_stage'
          : 'solo_mcq',
    classVariant: initialPlayMode === 'local_teams' ? 'team_duel' : 'single_class',
    teamCount: 2,
    stage8bSlots: {
      ...DEFAULT_STAGE_8B_SLOTS,
      autoReadCluesEnabled: resolveDefaultAutoReadForPhase(activePack?.phase),
      keyboardShortcutsEnabled: true,
    },
  }));

  const gameStateRef = useRef<MysteryGameState | null>(gameState);
  gameStateRef.current = gameState;
  const configRef = useRef<MysteryConfig>(config);
  configRef.current = config;

  // Cleanup all timers & audio playback on unmount
  useEffect(() => {
    return () => {
      if (lockTimerRef.current !== null) window.clearTimeout(lockTimerRef.current);
      if (shakeTimerRef.current !== null) window.clearTimeout(shakeTimerRef.current);
      if (ttsDebounceRef.current !== null) window.clearTimeout(ttsDebounceRef.current);
      hybridAudioPlayer.stop();
    };
  }, []);

  // Subscribe to global 0 KB SFX mute state & SDK reduced-motion preference
  useEffect(() => {
    const unsubSfx = gameSfx.subscribeMute(setSfxMuted);
    const unsubMotion = gameMotion.subscribe(setReducedMotion);
    return () => {
      unsubSfx();
      unsubMotion();
    };
  }, []);

  // Track viewport width smoothly (NEVER resets active game!)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleResize = () => {
      setViewportWidth(window.innerWidth);
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Load media_clue items when activePack?.id changes (NEVER keyed on viewport/resize!)
  const activePackId = activePack?.id ?? null;
  const activePackPhase = activePack?.phase ?? null;
  useEffect(() => {
    let cancelled = false;

    async function loadPackItems() {
      hybridAudioPlayer.stop();
      if (!activePackId) {
        setQuestions([]);
        setLoadingQuestions(false);
        setGameState(null);
        return;
      }

      setLoadingQuestions(true);
      try {
        const records = await getQuestionItemsByPack(activePackId);
        if (cancelled) return;
        const extracted = extractMysteryQuestions(records);
        setQuestions(extracted);
        setGameState(null);
        savedSessionRef.current = false;
        setSavedLocally(false);
        userManuallyPickedModeRef.current = false;
        setConfig((prev) => ({
          ...prev,
          stage8bSlots: {
            ...prev.stage8bSlots,
            autoReadCluesEnabled: resolveDefaultAutoReadForPhase(activePackPhase),
          },
        }));
      } catch {
        if (!cancelled) {
          setQuestions([]);
        }
      } finally {
        if (!cancelled) {
          setLoadingQuestions(false);
        }
      }
    }

    void loadPackItems();
    return () => {
      cancelled = true;
    };
  }, [activePackId, activePackPhase]);

  // Smart default Lobby mode (updates only while in Lobby and before user manually selects a mode)
  useEffect(() => {
    if (gameState !== null || userManuallyPickedModeRef.current) return;
    if (initialPlayMode === 'local_teams') return;
    const rec = resolveRecommendedMysteryMode(viewportWidth, questions);
    setConfig((prev) =>
      prev.gameMode === rec.recommendedMode
        ? prev
        : {...prev, gameMode: rec.recommendedMode},
    );
  }, [viewportWidth, questions, gameState, initialPlayMode]);

  const engageTransitionLock = useCallback(() => {
    setIsTransitionLocked(true);
    if (lockTimerRef.current !== null) {
      window.clearTimeout(lockTimerRef.current);
    }
    lockTimerRef.current = window.setTimeout(() => {
      setIsTransitionLocked(false);
      lockTimerRef.current = null;
    }, TRANSITION_LOCK_MS);
  }, []);

  // TAHAP 8B: Timed Detective loop (`0-7-14-24s`), cleanly freezes on Pause / Hold / Board Pick / Lucky Banner
  const timerLoopActive = Boolean(
    gameState &&
      gameState.phase === 'playing' &&
      isTimedDetectiveEnabled(gameState.config) &&
      !gameState.awaitingBoardPick &&
      !gameState.activeLuckyBoxBanner &&
      !gameState.isCurtainRevealed &&
      !gameState.isCurrentResolved &&
      !gameState.timerFrozenByHold,
  );

  useEffect(() => {
    if (!timerLoopActive) return;

    let lastTick = performance.now();
    const intervalId = window.setInterval(() => {
      const nowPerf = performance.now();
      const deltaMs = Math.min(500, Math.max(0, nowPerf - lastTick));
      lastTick = nowPerf;
      setGameState((prev) => {
        if (!prev) return prev;
        return tickMysteryTimer(prev, deltaMs, Date.now());
      });
    }, 100);

    return () => {
      window.clearInterval(intervalId);
    };
  }, [timerLoopActive]);

  // TAHAP 8B: Auto-Read TTS (120ms debounce + LaTeX sanitizer + Companion Speaker dispatch)
  const autoReadActive = Boolean(
    gameState?.config.stage8bSlots.autoReadCluesEnabled,
  );
  const activeQuestionForTts = gameState ? getActiveMysteryQuestion(gameState) : null;
  const ttsPhase = gameState?.phase ?? null;
  const ttsAwaitingBoard = gameState?.awaitingBoardPick ?? false;
  const ttsHasLucky = Boolean(gameState?.activeLuckyBoxBanner);
  const ttsCurtainRevealed = gameState?.isCurtainRevealed ?? false;
  const ttsRevealedCount = gameState?.revealedClueCount ?? 0;

  useEffect(() => {
    if (ttsDebounceRef.current !== null) {
      window.clearTimeout(ttsDebounceRef.current);
      ttsDebounceRef.current = null;
    }

    if (
      !autoReadActive ||
      sfxMuted ||
      ttsPhase !== 'playing' ||
      ttsAwaitingBoard ||
      ttsHasLucky ||
      ttsCurtainRevealed ||
      !activeQuestionForTts
    ) {
      if (ttsPhase === 'paused' || ttsPhase === 'finished') {
        hybridAudioPlayer.stop();
      }
      return;
    }

    const speakKey = `${activeQuestionForTts.id}::clue-${ttsRevealedCount}`;
    if (lastSpokenKeyRef.current === speakKey) return;

    const latestClue =
      activeQuestionForTts.petunjuk[ttsRevealedCount - 1] ?? '';
    const rawSpeech =
      ttsRevealedCount === 1
        ? `${activeQuestionForTts.prompt}. Petunjuk 1: ${latestClue}`
        : `Petunjuk ${ttsRevealedCount}: ${latestClue}`;
    const sanitized = sanitizeMysteryTextForTts(rawSpeech);

    hybridAudioPlayer.stop();
    if (!sanitized) return;

    ttsDebounceRef.current = window.setTimeout(() => {
      ttsDebounceRef.current = null;
      lastSpokenKeyRef.current = speakKey;
      void hybridAudioPlayer.play({
        questionId: activeQuestionForTts.id,
        audioType:
          ttsRevealedCount === 1 ? activeQuestionForTts.audioType : 'tts',
        audioContent:
          ttsRevealedCount === 1 ? activeQuestionForTts.audioContent : '',
        enableTts: true,
        textToSpeak: sanitized,
        lang: 'id-ID',
        isOnline,
        muted: false,
        companionDispatch: companionSpeakerActive
          ? onCompanionAudioDispatch
          : undefined,
      });
    }, TTS_DEBOUNCE_MS);

    return () => {
      if (ttsDebounceRef.current !== null) {
        window.clearTimeout(ttsDebounceRef.current);
        ttsDebounceRef.current = null;
      }
    };
  }, [
    autoReadActive,
    sfxMuted,
    ttsPhase,
    ttsAwaitingBoard,
    ttsHasLucky,
    ttsCurtainRevealed,
    ttsRevealedCount,
    activeQuestionForTts,
    isOnline,
    companionSpeakerActive,
    onCompanionAudioDispatch,
  ]);

  // Persist finished session score to IndexedDB once
  useEffect(() => {
    if (!gameState || gameState.phase !== 'finished' || !activePack) return;
    if (savedSessionRef.current) return;
    savedSessionRef.current = true;

    const payload = buildMysterySessionScorePayload(
      gameState,
      activePack,
      classifyMysteryDevice(viewportWidth),
      Date.now(),
    );

    void saveSessionScore(payload)
      .then(async () => {
        setSavedLocally(true);
        await onDataMutated();
      })
      .catch(() => {
        setSavedLocally(false);
      });
  }, [gameState, activePack, viewportWidth, onDataMutated]);

  const handleConfigChange = useCallback((next: MysteryConfig) => {
    userManuallyPickedModeRef.current = true;
    setConfig(next);
  }, []);

  const handleToggleSfxMute = useCallback(() => {
    const nextMuted = gameSfx.toggleMuted();
    if (nextMuted) {
      hybridAudioPlayer.stop();
    }
  }, []);

  const handleToggleReducedMotion = useCallback(() => {
    gameMotion.toggleReduced();
  }, []);

  const handleToggleAutoReadInGame = useCallback(() => {
    const currentVal =
      gameStateRef.current?.config.stage8bSlots.autoReadCluesEnabled ??
      configRef.current.stage8bSlots.autoReadCluesEnabled;
    const nextVal = !currentVal;
    if (!nextVal) {
      hybridAudioPlayer.stop();
    }
    setConfig((prev) => ({
      ...prev,
      stage8bSlots: {
        ...prev.stage8bSlots,
        autoReadCluesEnabled: nextVal,
      },
    }));
    setGameState((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        config: {
          ...prev.config,
          stage8bSlots: {
            ...prev.config.stage8bSlots,
            autoReadCluesEnabled: nextVal,
          },
        },
      };
    });
  }, []);

  const handleStartGame = useCallback(() => {
    if (!activePack || questions.length === 0) return;
    gameSfx.playClick();
    hybridAudioPlayer.stop();
    lastSpokenKeyRef.current = '';
    savedSessionRef.current = false;
    setSavedLocally(false);
    setShakingOptionId(null);
    setIsTransitionLocked(false);

    const rec = resolveRecommendedMysteryMode(viewportWidth, questions);
    const effectiveConfig: MysteryConfig =
      config.gameMode === 'solo_mcq' && !rec.hasEnoughForMcq
        ? {...config, gameMode: 'solo_selfcheck'}
        : config;
    if (effectiveConfig !== config) {
      setConfig(effectiveConfig);
    }

    setGameState(createMysteryGameState(questions, effectiveConfig, Date.now()));
  }, [activePack, questions, config, viewportWidth]);

  const handleBackToLobby = useCallback(() => {
    gameSfx.playClick();
    hybridAudioPlayer.stop();
    setGameState(null);
  }, []);

  const handleSelectBoardTile = useCallback(
    (tileNumber: number) => {
      if (isTransitionLocked) return;
      gameSfx.playClick();
      hybridAudioPlayer.stop();
      lastSpokenKeyRef.current = '';
      engageTransitionLock();
      setGameState((prev) => (prev ? selectMysteryBoardTile(prev, tileNumber) : prev));
    },
    [isTransitionLocked, engageTransitionLock],
  );

  const handleDismissLuckyBanner = useCallback(() => {
    gameSfx.playClick();
    setGameState((prev) => (prev ? dismissMysteryLuckyBanner(prev) : prev));
  }, []);

  const handleUnlockNextClue = useCallback(() => {
    if (isTransitionLocked) return;
    gameSfx.playClick();
    setGameState((prev) => (prev ? revealNextMysteryClue(prev) : prev));
  }, [isTransitionLocked]);

  const handleHoldTimer = useCallback(() => {
    if (isTransitionLocked) return;
    gameSfx.playClick();
    setGameState((prev) => (prev ? holdMysteryTimer(prev) : prev));
  }, [isTransitionLocked]);

  const handleResumeTimerFromHold = useCallback(() => {
    if (isTransitionLocked) return;
    gameSfx.playClick();
    setGameState((prev) => (prev ? resumeMysteryTimerFromHold(prev) : prev));
  }, [isTransitionLocked]);

  const handlePassClassTeam = useCallback(() => {
    if (isTransitionLocked) return;
    gameSfx.playWrong();
    engageTransitionLock();
    setGameState((prev) => (prev ? passClassTeamTurn(prev) : prev));
  }, [isTransitionLocked, engageTransitionLock]);

  const handleRevealCurtain = useCallback(() => {
    if (isTransitionLocked) return;
    gameSfx.playClick();
    hybridAudioPlayer.stop();
    engageTransitionLock();
    setGameState((prev) => (prev ? revealMysteryCurtain(prev) : prev));
  }, [isTransitionLocked, engageTransitionLock]);

  const handleSubmitMcqOption = useCallback(
    (optionId: string) => {
      if (isTransitionLocked) return;
      const current = gameStateRef.current;
      if (!current) return;
      const {nextState, outcome} = submitSoloMcqAnswer(current, optionId, Date.now());
      if (nextState !== current) {
        gameStateRef.current = nextState;
        setGameState(nextState);
      }
      if (outcome === 'correct') {
        gameSfx.playCorrect();
        hybridAudioPlayer.stop();
        engageTransitionLock();
        setShakingOptionId(null);
      } else if (outcome === 'wrong') {
        gameSfx.playWrong();
        setShakingOptionId(optionId);
        if (shakeTimerRef.current !== null) {
          window.clearTimeout(shakeTimerRef.current);
        }
        shakeTimerRef.current = window.setTimeout(() => {
          setShakingOptionId(null);
          shakeTimerRef.current = null;
        }, 300);
      }
    },
    [isTransitionLocked, engageTransitionLock],
  );

  const handleJudgeRevealed = useCallback(
    (isCorrect: boolean) => {
      if (isTransitionLocked) return;
      engageTransitionLock();
      hybridAudioPlayer.stop();
      lastSpokenKeyRef.current = '';
      const current = gameStateRef.current;
      if (!current) return;
      const next = resolveRevealedMystery(current, isCorrect, Date.now());
      gameStateRef.current = next;
      setGameState(next);
      if (next.phase === 'finished') {
        gameSfx.playPodiumFanfare();
      } else if (isCorrect) {
        gameSfx.playCorrect();
      } else {
        gameSfx.playClick();
      }
    },
    [isTransitionLocked, engageTransitionLock],
  );

  const handleNextMystery = useCallback(() => {
    if (isTransitionLocked) return;
    engageTransitionLock();
    hybridAudioPlayer.stop();
    lastSpokenKeyRef.current = '';
    const current = gameStateRef.current;
    if (!current) return;
    const next = advanceToNextMystery(current, Date.now());
    gameStateRef.current = next;
    setGameState(next);
    if (next.phase === 'finished') {
      gameSfx.playPodiumFanfare();
    } else {
      gameSfx.playClick();
    }
  }, [isTransitionLocked, engageTransitionLock]);

  const handleTogglePause = useCallback(() => {
    gameSfx.playClick();
    hybridAudioPlayer.stop();
    setGameState((prev) => (prev ? togglePauseMystery(prev, Date.now()) : prev));
  }, []);

  const handleFinishEarly = useCallback(() => {
    gameSfx.playPodiumFanfare();
    hybridAudioPlayer.stop();
    setGameState((prev) => (prev ? finishMysteryEarly(prev, Date.now()) : prev));
  }, []);

  // TAHAP 8B: Full Keyboard Shortcut Handler (overlay-safe & transition-lock safe)
  useEffect(() => {
    if (!gameState || gameState.phase === 'finished') return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;

      const target = event.target as HTMLElement | null;
      const tagName = target?.tagName ?? '';
      const isTypingInInput =
        tagName === 'INPUT' ||
        tagName === 'TEXTAREA' ||
        tagName === 'SELECT' ||
        Boolean(target?.isContentEditable);

      const unopenedTileNumbers = gameState.boardTiles
        .filter((t) => !t.opened)
        .map((t) => t.tileNumber);

      const action = resolveMysteryKeyboardAction(event.key, {
        phase: gameState.phase,
        isTransitionLocked,
        isTypingInInput,
        hasLuckyBanner: Boolean(gameState.activeLuckyBoxBanner),
        awaitingBoardPick: gameState.awaitingBoardPick,
        isCurtainRevealed: gameState.isCurtainRevealed,
        isCurrentResolved: gameState.isCurrentResolved,
        gameMode: gameState.config.gameMode,
        classVariant: gameState.config.classVariant,
        isTimedDetective: isTimedDetectiveEnabled(gameState.config),
        timerFrozenByHold: gameState.timerFrozenByHold,
        canUnlockMoreClues: canRevealNextClue(gameState),
        optionCount: gameState.currentOptions.length,
        unopenedTileNumbers,
      });

      if (!action) return;
      event.preventDefault();

      switch (action.type) {
        case 'toggle_pause':
          handleTogglePause();
          break;
        case 'dismiss_lucky_banner':
          handleDismissLuckyBanner();
          break;
        case 'unlock_clue':
          handleUnlockNextClue();
          break;
        case 'hold_timer':
          handleHoldTimer();
          break;
        case 'resume_timer':
          handleResumeTimerFromHold();
          break;
        case 'reveal_curtain':
          handleRevealCurtain();
          break;
        case 'pass_team':
          handlePassClassTeam();
          break;
        case 'judge_correct':
          handleJudgeRevealed(true);
          break;
        case 'judge_wrong':
          handleJudgeRevealed(false);
          break;
        case 'next_mystery':
          handleNextMystery();
          break;
        case 'select_mcq_option': {
          const opt = gameState.currentOptions[action.optionIndex];
          if (opt) handleSubmitMcqOption(opt.id);
          break;
        }
        case 'pick_board_tile':
          handleSelectBoardTile(action.tileNumber);
          break;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    gameState,
    isTransitionLocked,
    handleTogglePause,
    handleDismissLuckyBanner,
    handleUnlockNextClue,
    handleHoldTimer,
    handleResumeTimerFromHold,
    handleRevealCurtain,
    handlePassClassTeam,
    handleJudgeRevealed,
    handleNextMystery,
    handleSubmitMcqOption,
    handleSelectBoardTile,
  ]);

  // PHASE 1: LOBBY
  if (!gameState) {
    return (
      <MysteryLobby
        activePack={activePack}
        availablePacks={availablePacks}
        onSelectPack={onSelectPack}
        onCreateNewPack={onCreateNewPack}
        onExitToHub={onExitToHub}
        questions={questions}
        loadingQuestions={loadingQuestions}
        viewportWidth={viewportWidth}
        config={config}
        onChangeConfig={handleConfigChange}
        onStartGame={handleStartGame}
        childTouchZone={childTouchZone}
        sfxMuted={sfxMuted}
        onToggleSfxMute={handleToggleSfxMute}
        reducedMotion={reducedMotion}
        onToggleReducedMotion={handleToggleReducedMotion}
      />
    );
  }

  // PHASE 2A: PAPAN KOTAK NOMOR (1..N) PICKING SCREEN
  if (gameState.phase !== 'finished' && gameState.awaitingBoardPick) {
    return (
      <MysteryNumberBoard
        state={gameState}
        sfxMuted={sfxMuted}
        childTouchZone={childTouchZone}
        reducedMotion={reducedMotion}
        isTransitionLocked={isTransitionLocked}
        onSelectTile={handleSelectBoardTile}
        onToggleSfxMute={handleToggleSfxMute}
        onTogglePause={handleTogglePause}
        onToggleReducedMotion={handleToggleReducedMotion}
        onFinishEarly={handleFinishEarly}
      />
    );
  }

  // PHASE 2B: ACTIVE / PAUSED ARENA
  if (gameState.phase !== 'finished') {
    return (
      <MysteryArena
        state={gameState}
        isOnline={isOnline}
        childTouchZone={childTouchZone}
        viewportWidth={viewportWidth}
        sfxMuted={sfxMuted}
        autoReadEnabled={gameState.config.stage8bSlots.autoReadCluesEnabled}
        reducedMotion={reducedMotion}
        isTransitionLocked={isTransitionLocked}
        shakingOptionId={shakingOptionId}
        companionSpeakerActive={companionSpeakerActive}
        onCompanionAudioDispatch={onCompanionAudioDispatch}
        onToggleSfxMute={handleToggleSfxMute}
        onToggleAutoRead={handleToggleAutoReadInGame}
        onToggleReducedMotion={handleToggleReducedMotion}
        onTogglePause={handleTogglePause}
        onFinishEarly={handleFinishEarly}
        onUnlockNextClue={handleUnlockNextClue}
        onHoldTimer={handleHoldTimer}
        onResumeTimerFromHold={handleResumeTimerFromHold}
        onPassClassTeam={handlePassClassTeam}
        onRevealCurtain={handleRevealCurtain}
        onSubmitMcqOption={handleSubmitMcqOption}
        onJudgeRevealed={handleJudgeRevealed}
        onNextMystery={handleNextMystery}
        onDismissLuckyBanner={handleDismissLuckyBanner}
      />
    );
  }

  // PHASE 3: FINISHED — PODIUM + ISOLATED STARS + GALERI MISTERI TERPECAHKAN
  const totalItems = gameState.questions.length;
  const solvedTotal =
    gameState.solvedClue1 + gameState.solvedClue2 + gameState.solvedClue3;
  const stars = calculateMysteryStars(gameState.baseScore, totalItems);
  const efficiencyPct = computeDeductionEfficiencyPercent(
    gameState.baseScore,
    totalItems,
  );
  const durationSeconds = Math.max(
    1,
    Math.round(computeMysteryElapsedMs(gameState) / 1000),
  );
  const isTeamDuel =
    gameState.config.gameMode === 'class_stage' &&
    gameState.config.classVariant === 'team_duel' &&
    gameState.teams.length >= 2;
  const teamRanking = resolveMysteryTeamRanking(gameState.teams);

  const podiumWinner = isTeamDuel
    ? teamRanking.isTieForFirst
      ? 'draw'
      : 'left'
    : solvedTotal > 0
      ? 'left'
      : 'draw';

  const winnerHeading = isTeamDuel
    ? teamRanking.isTieForFirst
      ? 'Seri Hebat di Panggung Kelas!'
      : `${teamRanking.leader?.symbol ?? ''} ${teamRanking.leader?.name ?? 'Juara'} Menang!`
    : stars === 3
      ? 'Detektif Cemerlang · 3 Bintang!'
      : stars === 2
        ? 'Deduksi Hebat · 2 Bintang!'
        : 'Sesi Misteri Tuntas!';

  const winnerSubtext = isTeamDuel
    ? `${solvedTotal} dari ${totalItems} kotak misteri terpecahkan bersama di kelas.`
    : `Efisiensi deduksi murni ${efficiencyPct}% (${gameState.baseScore}/${totalItems * 300} poin dasar).`;

  const leftTeamSummary =
    isTeamDuel && teamRanking.sorted[0]
      ? {
          name: `${teamRanking.sorted[0].symbol} ${teamRanking.sorted[0].name}`,
          scoreLabel: `${teamRanking.sorted[0].score} poin`,
          accentHex: teamRanking.sorted[0].accentHex,
          badgeIcon: <Trophy className="h-5 w-5" aria-hidden="true" />,
        }
      : {
          name:
            gameState.config.gameMode === 'class_stage'
              ? 'Skor Kelas'
              : 'Skor Detektif',
          scoreLabel: `${gameState.totalScore} poin`,
          accentHex: '#1B4FD8',
          badgeIcon: <Award className="h-5 w-5" aria-hidden="true" />,
        };

  const rightTeamSummary =
    isTeamDuel && teamRanking.sorted[1]
      ? {
          name: `${teamRanking.sorted[1].symbol} ${teamRanking.sorted[1].name}`,
          scoreLabel: `${teamRanking.sorted[1].score} poin`,
          accentHex: teamRanking.sorted[1].accentHex,
          badgeIcon: <Sparkles className="h-5 w-5" aria-hidden="true" />,
        }
      : {
          name: 'Deduksi Murni',
          scoreLabel: `${efficiencyPct}% · ${stars}★`,
          accentHex: '#047857',
          badgeIcon: <Star className="h-5 w-5" aria-hidden="true" />,
        };

  return (
    <div
      data-testid="mystery-results"
      className="flex min-h-0 flex-1 flex-col overflow-y-auto px-1 py-2 sm:px-2"
    >
      <GameConfettiCanvas
        active={!reducedMotion && (stars >= 2 || solvedTotal > 0)}
      />

      <div className="mx-auto flex w-full max-w-5xl flex-col gap-4 pb-6">
        <GameResultPodium
          gameTitle="Kotak Misteri!"
          packTitle={activePack?.title ?? 'Paket Media Clue'}
          winner={podiumWinner}
          winnerHeading={winnerHeading}
          winnerSubtext={winnerSubtext}
          leftTeam={leftTeamSummary}
          rightTeam={rightTeamSummary}
          correctCount={solvedTotal}
          incorrectCount={gameState.wrongAttempts}
          timeoutCount={gameState.timedOutCount}
          finalPositionLabel={`${stars}★ · ${gameState.totalScore} Poin`}
          durationSeconds={durationSeconds}
          savedLocally={savedLocally}
          childTouchZone={childTouchZone}
          onPlayAgain={handleStartGame}
          onChangePack={onExitToHub}
          onBackToLobby={handleBackToLobby}
        />

        {/* Isolated Deduction Star & Breakdown Card */}
        <section
          data-testid="mystery-stars-summary"
          className="rounded-2xl border-2 border-[#CBD5E1] bg-white p-4 shadow-sm sm:p-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              {[1, 2, 3].map((idx) => (
                <Star
                  key={idx}
                  className={`h-7 w-7 sm:h-8 sm:w-8 ${
                    idx <= stars
                      ? 'fill-amber-400 text-amber-500'
                      : 'text-slate-300'
                  }`}
                  aria-hidden="true"
                />
              ))}
              <div className="ml-1">
                <p className="text-sm font-black text-[#132342] sm:text-base">
                  Peringkat Deduksi: {stars} Bintang ({efficiencyPct}%)
                </p>
                <p className="text-xs text-[#475569]">
                  Skor Dasar: <strong className="tabular-nums">{gameState.baseScore}</strong>
                  {gameState.streakBonusTotal > 0 && (
                    <>
                      {' '}· Bonus Beruntun:{' '}
                      <strong className="tabular-nums text-[#D97706]">
                        +{gameState.streakBonusTotal}
                      </strong>
                    </>
                  )}
                  {gameState.luckBonusTotal > 0 && (
                    <>
                      {' '}·{' '}
                      <span className="inline-flex items-center gap-0.5 font-bold text-[#B45309]">
                        <Gift className="h-3.5 w-3.5" aria-hidden="true" />
                        Kotak Berkah +{gameState.luckBonusTotal}
                      </span>
                    </>
                  )}
                  {gameState.bestStreak >= 2 && (
                    <span className="ml-2 inline-flex items-center gap-0.5 font-bold text-[#D97706]">
                      <Flame className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                      Terbaik {gameState.bestStreak}×
                    </span>
                  )}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 text-center text-xs font-extrabold tabular-nums">
              <div className="rounded-xl bg-[#ECFDF5] px-3 py-2 text-[#065F46]">
                <div>Clue 1</div>
                <div className="text-base font-black">{gameState.solvedClue1}</div>
              </div>
              <div className="rounded-xl bg-[#EFF6FF] px-3 py-2 text-[#1E3A8A]">
                <div>Clue 2</div>
                <div className="text-base font-black">{gameState.solvedClue2}</div>
              </div>
              <div className="rounded-xl bg-[#FFFBEB] px-3 py-2 text-[#92400E]">
                <div>Clue 3+</div>
                <div className="text-base font-black">{gameState.solvedClue3}</div>
              </div>
            </div>
          </div>

          {isTeamDuel && teamRanking.sorted.length > 0 && (
            <div className="mt-4 border-t border-[#E2E8F0] pt-3">
              <p className="text-xs font-black tracking-wide text-[#132342] uppercase">
                Klasemen Regu Kelas
              </p>
              <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
                {teamRanking.sorted.map((team, rankIdx) => (
                  <div
                    key={team.id}
                    style={{
                      backgroundColor: team.bgTintHex,
                      borderColor: team.borderHex,
                      color: team.textHex,
                    }}
                    className="flex items-center justify-between rounded-xl border-2 px-3 py-2 text-xs font-black tabular-nums sm:text-sm"
                  >
                    <span className="truncate">
                      #{rankIdx + 1} {team.symbol} {team.shortName}
                    </span>
                    <span>{team.score}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* Galeri Misteri Terpecahkan */}
        <section
          data-testid="mystery-gallery"
          className="rounded-2xl border-2 border-[#CBD5E1] bg-white p-4 shadow-sm sm:p-5"
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-black text-[#132342] sm:text-lg">
                Galeri Misteri Terpecahkan
              </h2>
              <p className="text-xs text-[#475569]">
                Tinjau kembali seluruh jawaban, gambar, dan pembahasan dari sesi ini.
              </p>
            </div>
            <span className="rounded-lg bg-[#F1F5F9] px-2.5 py-1 text-xs font-black tabular-nums text-[#334155]">
              {gameState.gallery.length} Item
            </span>
          </div>

          {gameState.gallery.length === 0 ? (
            <p className="mt-3 text-xs text-[#64748B]">
              Belum ada kotak misteri yang diselesaikan pada sesi ini.
            </p>
          ) : (
            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {gameState.gallery.map((item, idx) => (
                <article
                  key={`${item.questionId}-${idx}`}
                  data-testid={`mystery-gallery-card-${idx}`}
                  className={`flex flex-col gap-2 rounded-xl border-2 p-3 ${
                    item.solved
                      ? 'border-[#A7F3D0] bg-[#F0FDF4]'
                      : 'border-[#CBD5E1] bg-[#F8FAFC]'
                  }`}
                >
                  <div className="flex items-start gap-2.5">
                    {item.hasVisual && (
                      <VisualMediaRenderer
                        visualType={item.visualType}
                        visualContent={item.visualContent}
                        isOnline={isOnline}
                        alt={item.jawaban}
                        size="sm"
                      />
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1 text-[11px] font-extrabold">
                        <span className="inline-flex items-center gap-1 text-[#065F46]">
                          <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          {item.solved
                            ? item.winnerTeamName
                              ? item.winnerTeamName
                              : `Petunjuk ${item.clueBucket ?? 1}`
                            : 'Ditinjau'}
                        </span>
                        <span className="tabular-nums text-[#1B4FD8]">
                          +{item.pointsEarned}
                        </span>
                      </div>
                      <h3 className="mt-0.5 break-words text-sm font-black text-[#132342]">
                        <MathTextRenderer text={item.jawaban} />
                      </h3>
                    </div>
                  </div>
                  {item.pembahasan && (
                    <p className="text-xs leading-snug text-[#475569]">
                      <MathTextRenderer text={item.pembahasan} />
                    </p>
                  )}
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
