import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  gameMotion,
  gameSfx,
  getQuestionItemsByPack,
  hybridAudioPlayer,
  saveSessionScore,
  type GameStagePluginProps,
  type QuestionItemRecord,
} from '../../sdk';
import {
  DEFAULT_MILLIONAIRE_CONFIG,
  adjustAskClassVote,
  advanceToNextPos,
  applyFiftyFifty,
  applyHintOrSwap,
  buildMillionaireSessionScorePayload,
  closeAskClass,
  countSkippedMultiSelectMountainQuestions,
  createInitialMillionaireState,
  detectDeviceClass,
  extractPlayableMountainQuestions,
  lockSelectedAnswer,
  openAskClass,
  resolveAnswerReveal,
  resolveMillionaireKeyboardAction,
  resolveRevealDelayMs,
  selectOption,
  simulateAskClassPoll,
  tickQuestionTimer,
  togglePauseMillionaire,
  walkAwaySafe,
  type MillionaireConfig,
  type MillionaireGameState,
} from './engine';
import {MillionaireArena} from './MillionaireArena';
import {MillionaireCertificate} from './MillionaireCertificate';
import {MillionaireLobby} from './MillionaireLobby';

/**
 * Game 03: Puncak Juara Ilmu (`millionaire_quiz`) — Tahap 6B V1.1 Lengkap.
 * Built strictly on the official SapaDidik Game SDK (`../../sdk`).
 * Non-money Mountain Climbing theme (MDPL elevation points) supporting `pilihan_ganda` & `boolean`.
 */
export const MillionaireQuizGame: React.FC<GameStagePluginProps> = ({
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
  const [rawRecords, setRawRecords] = useState<QuestionItemRecord[]>([]);
  const [loadingQuestions, setLoadingQuestions] = useState(true);
  const [config, setConfig] = useState<MillionaireConfig>(() => ({
    ...DEFAULT_MILLIONAIRE_CONFIG,
    playMode: initialPlayMode === 'local_teams' ? 'local_teams' : 'solo',
  }));
  const [gameState, setGameState] = useState<MillionaireGameState | null>(null);
  const [savedLocally, setSavedLocally] = useState(false);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [walkAwayDialogOpen, setWalkAwayDialogOpen] = useState(false);
  const [reducedMotion, setReducedMotion] = useState<boolean>(() =>
    gameMotion.isReduced(),
  );
  const [sfxMuted, setSfxMuted] = useState<boolean>(() => gameSfx.isMuted());

  const revealTimerRef = useRef<number | null>(null);
  const savedSessionRef = useRef(false);
  const gameStateRef = useRef<MillionaireGameState | null>(gameState);
  gameStateRef.current = gameState;
  const sfxEnabled = !sfxMuted;

  const playSfx = useCallback((fn: () => void) => {
    if (gameSfx.isMuted()) return;
    try {
      fn();
    } catch {
      // Safe silent fallback when Web Audio API is blocked
    }
  }, []);

  const clearRevealTimer = useCallback(() => {
    if (revealTimerRef.current !== null) {
      window.clearTimeout(revealTimerRef.current);
      revealTimerRef.current = null;
    }
  }, []);

  // Subscribe to shared SDK Reduced Motion & Global SFX Mute preferences
  useEffect(() => {
    const unsubMotion = gameMotion.subscribe((next) => setReducedMotion(next));
    const unsubSfx = gameSfx.subscribeMute((muted) => setSfxMuted(muted));
    return () => {
      unsubMotion();
      unsubSfx();
    };
  }, []);

  const handleToggleReducedMotion = useCallback(() => {
    gameMotion.toggleReduced();
  }, []);

  const handleToggleSfx = useCallback(() => {
    const muted = gameSfx.toggleMuted();
    setSfxMuted(muted);
    if (!muted) {
      try {
        gameSfx.playClick();
      } catch {
        // Safe silent fallback
      }
    }
  }, []);

  const activePackId = activePack?.id ?? null;

  useEffect(() => {
    let active = true;
    clearRevealTimer();
    hybridAudioPlayer.stop();
    setLoadingQuestions(true);
    setGameState(null);
    setDrawerOpen(false);
    setWalkAwayDialogOpen(false);
    savedSessionRef.current = false;
    setSavedLocally(false);

    if (!activePackId) {
      setRawRecords([]);
      setLoadingQuestions(false);
      return;
    }

    void getQuestionItemsByPack(activePackId)
      .then((records) => {
        if (active) setRawRecords(records);
      })
      .catch(() => {
        if (active) setRawRecords([]);
      })
      .finally(() => {
        if (active) setLoadingQuestions(false);
      });

    return () => {
      active = false;
    };
  }, [activePackId, clearRevealTimer]);

  useEffect(() => {
    return () => {
      clearRevealTimer();
      hybridAudioPlayer.stop();
    };
  }, [clearRevealTimer]);

  const playableQuestions = useMemo(
    () => extractPlayableMountainQuestions(rawRecords),
    [rawRecords],
  );
  const skippedMultiSelectCount = useMemo(
    () => countSkippedMultiSelectMountainQuestions(rawRecords),
    [rawRecords],
  );

  // Mirror state cleanly for browser automation & stage telemetry
  useEffect(() => {
    const mapped = !gameState
      ? 'title'
      : gameState.phase === 'finished'
        ? 'gameover'
        : gameState.phase === 'paused'
          ? 'paused'
          : 'playing';
    document.body.dataset.state = mapped;
    return () => {
      delete document.body.dataset.state;
    };
  }, [gameState?.phase]);

  // Dramatic lock-in reveal timer (~1200ms normal, ~350ms when Kurangi Animasi is active)
  useEffect(() => {
    clearRevealTimer();
    if (gameState?.phase !== 'revealing') return;

    const delayMs = resolveRevealDelayMs(reducedMotion);
    revealTimerRef.current = window.setTimeout(() => {
      revealTimerRef.current = null;
      const current = gameStateRef.current;
      if (!current || current.phase !== 'revealing') return;
      const result = resolveAnswerReveal(current, Date.now());
      gameStateRef.current = result.nextState;
      setGameState(result.nextState);
      if (result.outcome === 'winner') {
        playSfx(() => gameSfx.playPodiumFanfare());
      } else if (result.outcome === 'correct') {
        playSfx(() => gameSfx.playCorrect());
      } else if (result.outcome === 'wrong') {
        playSfx(() => gameSfx.playWrong());
      }
    }, delayMs);

    return () => {
      clearRevealTimer();
    };
  }, [gameState?.phase, reducedMotion, clearRevealTimer, playSfx]);

  // Deterministic per-question countdown timer (freezes strictly on Pause, Tanya Kelas, WalkAway dialog, or reveal)
  const shouldTickTimer =
    gameState?.phase === 'playing' &&
    !gameState.askClassOpen &&
    !walkAwayDialogOpen &&
    gameState.remainingTimerMs !== null;

  useEffect(() => {
    if (!shouldTickTimer) return;

    let lastTick = Date.now();
    const intervalId = window.setInterval(() => {
      const now = Date.now();
      const deltaMs = Math.min(Math.max(now - lastTick, 0), 1000);
      lastTick = now;

      const current = gameStateRef.current;
      if (
        !current ||
        current.phase !== 'playing' ||
        current.askClassOpen ||
        current.remainingTimerMs === null
      ) {
        return;
      }
      const res = tickQuestionTimer(current, deltaMs, now);
      if (res.nextState !== current) {
        gameStateRef.current = res.nextState;
        setGameState(res.nextState);
      }
      if (res.timedOut) {
        hybridAudioPlayer.stop();
        playSfx(() => gameSfx.playWrong());
      }
    }, 200);

    return () => {
      window.clearInterval(intervalId);
    };
  }, [shouldTickTimer, playSfx]);

  // Persist session_scores offline to IndexedDB once when expedition finishes
  useEffect(() => {
    if (!gameState || gameState.phase !== 'finished' || !activePack) {
      return;
    }
    if (savedSessionRef.current) return;
    savedSessionRef.current = true;
    hybridAudioPlayer.stop();
    setDrawerOpen(false);
    setWalkAwayDialogOpen(false);

    const viewportW =
      typeof window !== 'undefined' ? window.innerWidth : 1280;
    const deviceClass = detectDeviceClass(viewportW);
    const payload = buildMillionaireSessionScorePayload(
      gameState,
      activePack,
      deviceClass,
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
  }, [gameState, activePack, onDataMutated]);

  const handleStartGame = useCallback(() => {
    if (playableQuestions.length === 0) return;
    clearRevealTimer();
    hybridAudioPlayer.stop();
    playSfx(() => gameSfx.playClick());
    savedSessionRef.current = false;
    setSavedLocally(false);
    setDrawerOpen(false);
    setWalkAwayDialogOpen(false);
    setGameState(
      createInitialMillionaireState(
        {...config, sfxEnabled: !gameSfx.isMuted()},
        playableQuestions,
        Date.now(),
      ),
    );
  }, [clearRevealTimer, config, playableQuestions, playSfx]);

  const handleSelectOption = useCallback(
    (optionIndex: number) => {
      const current = gameStateRef.current;
      if (!current) return;
      const res = selectOption(current, optionIndex);
      if (res.nextState !== current) {
        gameStateRef.current = res.nextState;
        setGameState(res.nextState);
      }
      if (res.action === 'selected') {
        playSfx(() => gameSfx.playClick());
      } else if (res.action === 'locked') {
        hybridAudioPlayer.stop();
        playSfx(() => gameSfx.playPullStep());
      }
    },
    [playSfx],
  );

  const handleLockAnswer = useCallback(() => {
    const current = gameStateRef.current;
    if (!current) return;
    const res = lockSelectedAnswer(current);
    if (res.nextState !== current) {
      gameStateRef.current = res.nextState;
      setGameState(res.nextState);
    }
    if (res.locked) {
      hybridAudioPlayer.stop();
      playSfx(() => gameSfx.playPullStep());
    }
  }, [playSfx]);

  const handleAdvanceNext = useCallback(() => {
    hybridAudioPlayer.stop();
    playSfx(() => gameSfx.playClick());
    setGameState((prev) => (prev ? advanceToNextPos(prev) : prev));
  }, [playSfx]);

  const handleUseFiftyFifty = useCallback(() => {
    const current = gameStateRef.current;
    if (!current) return;
    const res = applyFiftyFifty(current);
    if (res.nextState !== current) {
      gameStateRef.current = res.nextState;
      setGameState(res.nextState);
    }
    if (res.applied) {
      playSfx(() => gameSfx.playClick());
    }
  }, [playSfx]);

  const handleOpenAskClass = useCallback(() => {
    const current = gameStateRef.current;
    if (!current) return;
    const res = openAskClass(current, Date.now());
    if (res.nextState !== current) {
      gameStateRef.current = res.nextState;
      setGameState(res.nextState);
    }
    if (res.opened) {
      hybridAudioPlayer.stop();
      playSfx(() => gameSfx.playClick());
    }
  }, [playSfx]);

  const handleAdjustAskClassVote = useCallback(
    (optionIndex: number, delta: number) => {
      setGameState((prev) =>
        prev ? adjustAskClassVote(prev, optionIndex, delta) : prev,
      );
    },
    [],
  );

  const handleSimulateAskClass = useCallback(() => {
    playSfx(() => gameSfx.playClick());
    setGameState((prev) => (prev ? simulateAskClassPoll(prev) : prev));
  }, [playSfx]);

  const handleCloseAskClass = useCallback(() => {
    playSfx(() => gameSfx.playClick());
    setGameState((prev) => (prev ? closeAskClass(prev, Date.now()) : prev));
  }, [playSfx]);

  const handleUseHintOrSwap = useCallback(() => {
    const current = gameStateRef.current;
    if (!current) return;
    const res = applyHintOrSwap(current);
    if (res.nextState !== current) {
      gameStateRef.current = res.nextState;
      setGameState(res.nextState);
    }
    if (res.applied) {
      if (res.mode === 'swap') {
        hybridAudioPlayer.stop();
      }
      playSfx(() => gameSfx.playClick());
    }
  }, [playSfx]);

  const handleTogglePause = useCallback(() => {
    const current = gameStateRef.current;
    if (!current) return;
    const next = togglePauseMillionaire(current, Date.now());
    if (next !== current) {
      gameStateRef.current = next;
      setGameState(next);
      playSfx(() => gameSfx.playClick());
    }
  }, [playSfx]);

  const handleConfirmWalkAway = useCallback(() => {
    clearRevealTimer();
    hybridAudioPlayer.stop();
    playSfx(() => gameSfx.playClick());
    setGameState((prev) => {
      if (!prev) return prev;
      return walkAwaySafe(prev, Date.now()).nextState;
    });
  }, [clearRevealTimer, playSfx]);

  // Global Laptop/Desktop Keyboard Navigation (A-D, Enter, 1-3, P/Space, Esc)
  useEffect(() => {
    if (!gameState || gameState.phase === 'finished') return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName ?? '';
      const isInteractiveTarget =
        tag === 'INPUT' ||
        tag === 'TEXTAREA' ||
        tag === 'SELECT' ||
        tag === 'BUTTON' ||
        tag === 'A' ||
        Boolean(target?.isContentEditable);

      const action = resolveMillionaireKeyboardAction({
        key: e.key,
        state: gameState,
        walkAwayDialogOpen,
        ladderDrawerOpen: drawerOpen,
        isInteractiveTarget,
      });

      if (action.type === 'none') return;
      e.preventDefault();

      switch (action.type) {
        case 'select_option':
          handleSelectOption(action.optionIndex);
          break;
        case 'lock_answer':
          handleLockAnswer();
          break;
        case 'advance_next':
          handleAdvanceNext();
          break;
        case 'use_fifty_fifty':
          handleUseFiftyFifty();
          break;
        case 'open_ask_class':
          handleOpenAskClass();
          break;
        case 'use_hint_or_swap':
          handleUseHintOrSwap();
          break;
        case 'toggle_pause':
          handleTogglePause();
          break;
        case 'close_ask_class':
          handleCloseAskClass();
          break;
        case 'close_walkaway':
          setWalkAwayDialogOpen(false);
          break;
        case 'close_drawer':
          setDrawerOpen(false);
          break;
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    gameState,
    walkAwayDialogOpen,
    drawerOpen,
    handleSelectOption,
    handleLockAnswer,
    handleAdvanceNext,
    handleUseFiftyFifty,
    handleOpenAskClass,
    handleUseHintOrSwap,
    handleTogglePause,
    handleCloseAskClass,
  ]);

  // 1. LOBBY VIEW
  if (!gameState) {
    return (
      <MillionaireLobby
        activePack={activePack}
        availablePacks={availablePacks}
        onSelectPack={onSelectPack}
        onCreateNewPack={onCreateNewPack}
        playableQuestionCount={playableQuestions.length}
        skippedMultiSelectCount={skippedMultiSelectCount}
        loadingQuestions={loadingQuestions}
        config={config}
        sfxEnabled={sfxEnabled}
        onToggleSfx={handleToggleSfx}
        onChangeConfig={setConfig}
        onStartGame={handleStartGame}
        onExitToHub={onExitToHub}
      />
    );
  }

  // 2. ACHIEVEMENT CERTIFICATE VIEW
  if (gameState.phase === 'finished') {
    return (
      <MillionaireCertificate
        gameState={gameState}
        packTitle={activePack?.title ?? 'Paket Soal'}
        savedLocally={savedLocally}
        reducedMotion={reducedMotion}
        onPlayAgain={handleStartGame}
        onChangePack={onExitToHub}
        onBackToLobby={() => {
          clearRevealTimer();
          hybridAudioPlayer.stop();
          setGameState(null);
        }}
      />
    );
  }

  // 3. ACTIVE MOUNTAIN CLIMBING ARENA
  return (
    <MillionaireArena
      gameState={gameState}
      packLanguage={activePack?.bahasa || 'id-ID'}
      isOnline={isOnline}
      childTouchZone={childTouchZone}
      sfxEnabled={sfxEnabled}
      reducedMotion={reducedMotion}
      drawerOpen={drawerOpen}
      walkAwayDialogOpen={walkAwayDialogOpen}
      companionSpeakerActive={companionSpeakerActive}
      onCompanionAudioDispatch={onCompanionAudioDispatch}
      onDrawerOpenChange={setDrawerOpen}
      onWalkAwayDialogOpenChange={setWalkAwayDialogOpen}
      onSelectOption={handleSelectOption}
      onLockAnswer={handleLockAnswer}
      onAdvanceNext={handleAdvanceNext}
      onUseFiftyFifty={handleUseFiftyFifty}
      onOpenAskClass={handleOpenAskClass}
      onAdjustAskClassVote={handleAdjustAskClassVote}
      onSimulateAskClass={handleSimulateAskClass}
      onCloseAskClass={handleCloseAskClass}
      onUseHintOrSwap={handleUseHintOrSwap}
      onTogglePause={handleTogglePause}
      onToggleSfx={handleToggleSfx}
      onToggleReducedMotion={handleToggleReducedMotion}
      onConfirmWalkAway={handleConfirmWalkAway}
    />
  );
};
