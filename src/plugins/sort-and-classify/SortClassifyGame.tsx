import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Flame,
  Layers,
  Star,
  Trophy,
  Users,
} from 'lucide-react';
import {
  GameConfettiCanvas,
  GameResultPodium,
  MathTextRenderer,
  gameMotion,
  gameSfx,
  getQuestionItemsByPack,
  hybridAudioPlayer,
  saveSessionScore,
  type GameStagePluginProps,
  type QuestionItemRecord,
} from '../../sdk';
import {
  BASKET_VISUAL_PROFILES,
  DEFAULT_SORT_CONFIG,
  advanceToNextSortRound,
  buildSortSessionScorePayload,
  calculateStarRating,
  computeFirstTryAccuracyPercent,
  createInitialSortState,
  detectDeviceClass,
  extractAndBatchSortRounds,
  finishSortEarly,
  getActiveSortItem,
  getFeedbackLockDurationMs,
  handleCancelledDrag,
  handleConveyorItemMissed,
  resolveDefaultAutoAudio,
  resolveFeedbackLock,
  resolveRelayWinner,
  resolveSortKeyboardAction,
  sanitizeTextForIndonesianTts,
  selectConveyorTargetItem,
  submitSortAttempt,
  tickSortTimer,
  togglePauseSort,
  triggerSortHint,
  type SortClassifyConfig,
  type SortGameState,
} from './engine';
import {SortClassifyArena} from './SortClassifyArena';
import {SortClassifyLobby} from './SortClassifyLobby';

/**
 * Rising streak shimmer tone (0 KB offline Web Audio) layered cleanly with `gameSfx.playCorrect()`
 * whenever a positive streak >= 3 lands, strictly respecting `gameSfx.isMuted()`.
 */
function playRisingStreakAccent(streakCount: number): void {
  if (streakCount < 3 || gameSfx.isMuted()) return;
  if (typeof window === 'undefined') return;
  try {
    const win = window as Window & {webkitAudioContext?: typeof AudioContext};
    const Ctor = window.AudioContext ?? win.webkitAudioContext;
    if (!Ctor) return;
    const ctx = new Ctor();
    const step = Math.min(streakCount - 3, 5);
    const freq = 659.25 * Math.pow(1.08, step);
    const now = ctx.currentTime + 0.14;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.09, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.24);
    window.setTimeout(() => {
      void ctx.close().catch(() => {});
    }, 500);
  } catch {
    // Graceful no-op on restricted audio environments
  }
}

/**
 * Game 04: Pilah Cepat! (`sort_and_classify`) — V1.2 Complete.
 * Built strictly on top of the official SapaDidik Game SDK (`../../sdk`).
 * Supports Relaxed (Group Sort), Conveyor Arcade 60fps, Estafet Tim (Relay 2 Teams),
 * Teacher Hint (>=3 categories), Round Timer, Keyboard Shortcuts (`1–4`, `P`/`Space`, `Esc`),
 * TTS LaTeX Sanitizer + Debounced Auto-Audio, and `Kurangi Animasi` (Reduced Motion).
 */
export const SortClassifyGame: React.FC<GameStagePluginProps> = ({
  activePack,
  initialPlayMode,
  childTouchZone,
  isOnline,
  onDataMutated,
  onCompanionAudioDispatch,
  availablePacks,
  onSelectPack,
  onCreateNewPack,
  onExitToHub,
}) => {
  const [rawRecords, setRawRecords] = useState<QuestionItemRecord[]>([]);
  const [loadingQuestions, setLoadingQuestions] = useState(true);
  const [reducedMotion, setReducedMotion] = useState<boolean>(() =>
    gameMotion.isReduced(),
  );
  const [config, setConfig] = useState<SortClassifyConfig>(() => {
    const startMode = initialPlayMode === 'local_teams' ? 'relay' : 'relaxed';
    return {
      ...DEFAULT_SORT_CONFIG,
      gameMode: startMode,
      reducedMotion: gameMotion.isReduced(),
      autoAudio: resolveDefaultAutoAudio(startMode, activePack?.phase),
    };
  });
  const [gameState, setGameState] = useState<SortGameState | null>(null);
  const [confirmEndOpen, setConfirmEndOpen] = useState(false);
  const [isAudioMuted, setIsAudioMuted] = useState<boolean>(false);
  const [savedLocally, setSavedLocally] = useState(false);

  const savedSessionRef = useRef(false);
  const feedbackTimerRef = useRef<number | null>(null);
  const autoAudioTimerRef = useRef<number | null>(null);
  const gameStateRef = useRef<SortGameState | null>(gameState);
  gameStateRef.current = gameState;
  const isAudioMutedRef = useRef<boolean>(isAudioMuted);
  isAudioMutedRef.current = isAudioMuted;
  const pendingSfxRef = useRef<{
    outcome: 'correct' | 'wrong';
    streak: number;
  } | null>(null);

  const clearFeedbackTimer = useCallback(() => {
    if (feedbackTimerRef.current !== null) {
      window.clearTimeout(feedbackTimerRef.current);
      feedbackTimerRef.current = null;
    }
  }, []);

  const clearAutoAudioTimer = useCallback(() => {
    if (autoAudioTimerRef.current !== null) {
      window.clearTimeout(autoAudioTimerRef.current);
      autoAudioTimerRef.current = null;
    }
  }, []);

  // Sync with SDK `gameMotion` (prefers-reduced-motion + teacher toggle)
  useEffect(() => {
    return gameMotion.subscribe((nextReduced) => {
      setReducedMotion(nextReduced);
      setConfig((prev) => ({...prev, reducedMotion: nextReduced}));
    });
  }, []);

  const handleToggleReducedMotion = useCallback(() => {
    gameSfx.playClick();
    const next = gameMotion.toggleReduced();
    setReducedMotion(next);
    setConfig((prev) => ({...prev, reducedMotion: next}));
  }, []);

  const activePackId = activePack?.id ?? null;
  const activePackPhase = activePack?.phase ?? null;

  // Update Lobby auto-audio default smoothly when active pack phase changes (only while in Lobby)
  useEffect(() => {
    if (gameState !== null) return;
    setConfig((prev) => ({
      ...prev,
      autoAudio: resolveDefaultAutoAudio(prev.gameMode, activePackPhase),
    }));
  }, [activePackPhase, gameState]);

  useEffect(() => {
    let active = true;
    clearFeedbackTimer();
    clearAutoAudioTimer();
    hybridAudioPlayer.stop();
    setLoadingQuestions(true);
    setGameState(null);
    setConfirmEndOpen(false);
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
  }, [activePackId, clearFeedbackTimer, clearAutoAudioTimer]);

  useEffect(() => {
    return () => {
      clearFeedbackTimer();
      clearAutoAudioTimer();
      hybridAudioPlayer.stop();
    };
  }, [clearFeedbackTimer, clearAutoAudioTimer]);

  // Sanitized rounds preview for Lobby (empty categories stripped + >4 auto-batched)
  const previewRounds = useMemo(
    () => extractAndBatchSortRounds(rawRecords),
    [rawRecords],
  );

  // Mirror high-level game phase to body dataset for stage inspection & testability
  useEffect(() => {
    const phase = gameState?.phase ?? 'lobby';
    const mapped =
      phase === 'lobby'
        ? 'title'
        : phase === 'paused'
          ? 'paused'
          : phase === 'finished'
            ? 'gameover'
            : 'playing';
    document.body.dataset.state = mapped;
    return () => {
      delete document.body.dataset.state;
    };
  }, [gameState?.phase]);

  // Auto-resolve feedback lock timers (400ms Relay grace lock; 240ms correct / 300ms wrong otherwise)
  useEffect(() => {
    clearFeedbackTimer();
    if (
      !gameState ||
      (gameState.phase !== 'correct_lock' && gameState.phase !== 'wrong_lock')
    ) {
      return;
    }

    const delayMs = getFeedbackLockDurationMs(gameState);

    feedbackTimerRef.current = window.setTimeout(() => {
      feedbackTimerRef.current = null;
      setGameState((prev) =>
        prev ? resolveFeedbackLock(prev, Date.now()) : prev,
      );
    }, delayMs);

    return clearFeedbackTimer;
  }, [
    gameState?.phase,
    gameState?.config.gameMode,
    gameState?.lastFeedback?.triggeredAtMs,
    clearFeedbackTimer,
  ]);

  // Deterministic Round Timer interval (freezes completely when paused or confirmEndOpen)
  const timerRunning =
    Boolean(gameState?.timerEnabled) &&
    gameState?.phase === 'playing' &&
    !confirmEndOpen;

  useEffect(() => {
    if (!timerRunning) return;
    let lastTick = Date.now();
    const intervalId = window.setInterval(() => {
      const now = Date.now();
      const delta = Math.max(0, Math.min(500, now - lastTick));
      lastTick = now;
      const current = gameStateRef.current;
      if (!current) return;
      const {nextState, timedOut} = tickSortTimer(current, delta, now);
      if (nextState !== current) {
        gameStateRef.current = nextState;
        setGameState(nextState);
      }
      if (timedOut) {
        hybridAudioPlayer.stop();
      }
    }, 200);

    return () => window.clearInterval(intervalId);
  }, [timerRunning]);

  // Debounced (160ms) non-overlapping Auto-TTS with Indonesian LaTeX Sanitizer
  const activeItemForTts = gameState ? getActiveSortItem(gameState) : null;
  const activeItemTtsId = activeItemForTts?.itemId ?? null;
  const activeItemTtsRaw = activeItemForTts?.text ?? '';
  const activeItemQuestionId = activeItemForTts?.sourceQuestionId ?? 'sort';

  useEffect(() => {
    clearAutoAudioTimer();
    hybridAudioPlayer.stop();

    if (
      !gameState ||
      gameState.phase !== 'playing' ||
      confirmEndOpen ||
      !gameState.config.autoAudio ||
      isAudioMuted ||
      !activeItemTtsId
    ) {
      return;
    }

    const cleanSpeech = sanitizeTextForIndonesianTts(activeItemTtsRaw);
    if (!cleanSpeech) {
      // Safe silent skip for complex formulas (never speak "backslash"!)
      return;
    }

    autoAudioTimerRef.current = window.setTimeout(() => {
      autoAudioTimerRef.current = null;
      void hybridAudioPlayer.play({
        questionId: activeItemQuestionId,
        audioType: 'tts',
        audioContent: '',
        enableTts: true,
        textToSpeak: cleanSpeech,
        isOnline,
        companionDispatch: onCompanionAudioDispatch,
      });
    }, 160);

    return () => {
      clearAutoAudioTimer();
      hybridAudioPlayer.stop();
    };
  }, [
    activeItemTtsId,
    activeItemTtsRaw,
    activeItemQuestionId,
    gameState?.phase,
    gameState?.config.autoAudio,
    confirmEndOpen,
    isAudioMuted,
    isOnline,
    onCompanionAudioDispatch,
    clearAutoAudioTimer,
  ]);

  // Flush SFX cleanly after state commit
  useEffect(() => {
    const pending = pendingSfxRef.current;
    if (!pending) return;
    pendingSfxRef.current = null;
    if (pending.outcome === 'correct') {
      gameSfx.playCorrect();
      if (pending.streak >= 3) {
        playRisingStreakAccent(pending.streak);
      }
    } else if (pending.outcome === 'wrong') {
      gameSfx.playWrong();
    }
  }, [gameState]);

  // Persist offline session_scores once when game finishes
  useEffect(() => {
    if (!gameState || gameState.phase !== 'finished' || !activePack) return;
    if (savedSessionRef.current) return;
    savedSessionRef.current = true;
    hybridAudioPlayer.stop();
    gameSfx.playPodiumFanfare();

    const viewportW =
      typeof window !== 'undefined' ? window.innerWidth : 1280;
    const deviceClass = detectDeviceClass(viewportW);
    const payload = buildSortSessionScorePayload(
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
    const freshRounds = extractAndBatchSortRounds(rawRecords);
    if (freshRounds.length === 0) return;
    clearFeedbackTimer();
    clearAutoAudioTimer();
    hybridAudioPlayer.stop();
    gameSfx.playClick();
    savedSessionRef.current = false;
    setSavedLocally(false);
    setConfirmEndOpen(false);
    setIsAudioMuted(!config.autoAudio);
    setGameState(
      createInitialSortState(
        {...config, reducedMotion},
        freshRounds,
        Date.now(),
      ),
    );
  }, [
    clearFeedbackTimer,
    clearAutoAudioTimer,
    config,
    rawRecords,
    reducedMotion,
  ]);

  const handleSubmitBasket = useCallback(
    (basketId: string, explicitItemId?: string) => {
      setGameState((prev) => {
        if (!prev) return prev;
        const res = submitSortAttempt(prev, basketId, Date.now(), explicitItemId);
        if (res.outcome === 'correct' || res.outcome === 'wrong') {
          pendingSfxRef.current = {
            outcome: res.outcome,
            streak: res.streakAfter,
          };
        }
        return res.nextState;
      });
    },
    [],
  );

  const handleSelectConveyorTarget = useCallback((itemId: string) => {
    gameSfx.playClick();
    setGameState((prev) => (prev ? selectConveyorTargetItem(prev, itemId) : prev));
  }, []);

  const handleConveyorMiss = useCallback((itemId: string) => {
    setGameState((prev) =>
      prev ? handleConveyorItemMissed(prev, itemId, Date.now()) : prev,
    );
  }, []);

  const handleTriggerHint = useCallback(() => {
    gameSfx.playClick();
    setGameState((prev) => {
      if (!prev) return prev;
      const res = triggerSortHint(prev);
      return res.nextState;
    });
  }, []);

  const handleToggleAudioMute = useCallback(() => {
    gameSfx.playClick();
    const next = !isAudioMutedRef.current;
    isAudioMutedRef.current = next;
    setIsAudioMuted(next);
    if (next) {
      hybridAudioPlayer.stop();
    }
  }, []);

  const handleCancelledDragEvent = useCallback(() => {
    setGameState((prev) => (prev ? handleCancelledDrag(prev) : prev));
  }, []);

  const handleTogglePause = useCallback(() => {
    gameSfx.playClick();
    hybridAudioPlayer.stop();
    setConfirmEndOpen(false);
    setGameState((prev) => (prev ? togglePauseSort(prev, Date.now()) : prev));
  }, []);

  const handleNextRound = useCallback(() => {
    gameSfx.playClick();
    hybridAudioPlayer.stop();
    setGameState((prev) =>
      prev ? advanceToNextSortRound(prev, Date.now()) : prev,
    );
  }, []);

  const handleConfirmFinishEarly = useCallback(() => {
    clearFeedbackTimer();
    clearAutoAudioTimer();
    hybridAudioPlayer.stop();
    setConfirmEndOpen(false);
    setGameState((prev) => (prev ? finishSortEarly(prev, Date.now()) : prev));
  }, [clearFeedbackTimer, clearAutoAudioTimer]);

  // Global Keyboard Shortcuts (`1–4`, `P`/`Space`, `Esc`) — blocked behind modals/overlays/locks!
  useEffect(() => {
    if (!gameState || gameState.phase === 'finished') return;

    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT')
      ) {
        return;
      }

      const action = resolveSortKeyboardAction(gameState, e.key, confirmEndOpen);
      if (action.type === 'none') return;

      e.preventDefault();
      if (action.type === 'close_overlay') {
        if (confirmEndOpen) {
          setConfirmEndOpen(false);
        } else if (gameState.phase === 'paused') {
          handleTogglePause();
        }
      } else if (action.type === 'toggle_pause') {
        handleTogglePause();
      } else if (action.type === 'select_basket') {
        handleSubmitBasket(action.basketId);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [gameState, confirmEndOpen, handleSubmitBasket, handleTogglePause]);

  // 1. LOBBY VIEW
  if (!gameState) {
    return (
      <SortClassifyLobby
        activePack={activePack}
        availablePacks={availablePacks}
        onSelectPack={onSelectPack}
        onCreateNewPack={onCreateNewPack}
        rounds={previewRounds}
        loadingQuestions={loadingQuestions}
        config={config}
        onChangeConfig={setConfig}
        childTouchZone={childTouchZone}
        onStartGame={handleStartGame}
        onExitToHub={onExitToHub}
      />
    );
  }

  // 2. FINAL PODIUM + RINGKASAN KELOMPOK VIEW
  if (gameState.phase === 'finished') {
    const isRelay = gameState.config.gameMode === 'relay';
    const stars = calculateStarRating(
      gameState.correctFirstTry,
      gameState.totalUniqueItems,
    );
    const firstTryPct = computeFirstTryAccuracyPercent(gameState);
    const durationSeconds = Math.max(
      1,
      Math.round(gameState.elapsedMs / 1000),
    );
    const starLabel = '★'.repeat(stars) + '☆'.repeat(3 - stars);

    const redName = gameState.config.teamNames[0] || 'Tim Merah';
    const blueName = gameState.config.teamNames[1] || 'Tim Biru';
    const relayWinner = resolveRelayWinner(gameState);

    const podiumWinner = isRelay
      ? relayWinner
      : gameState.sortedItemsCount > 0
        ? 'left'
        : 'draw';

    const winnerHeading = isRelay
      ? relayWinner === 'left'
        ? `◆ ${redName} Menang! (${starLabel})`
        : relayWinner === 'right'
          ? `★ ${blueName} Menang! (${starLabel})`
          : `Seri Hebat! (${starLabel})`
      : `${starLabel} ${
          stars === 3
            ? 'Luar Biasa! Meja Sortir Tuntas Sempurna!'
            : stars === 2
              ? 'Hebat! Semua Kelompok Berhasil Dipilah!'
              : 'Kerja Bagus! Terus Berlatih Memilah!'
        }`;

    const winnerSubtext = isRelay
      ? `Skor gabungan kelas ${gameState.score} Poin · Ketepatan percobaan pertama ${firstTryPct}% (${gameState.correctFirstTry}/${gameState.totalUniqueItems} kartu).`
      : `Ketepatan percobaan pertama ${firstTryPct}% (${gameState.correctFirstTry}/${gameState.totalUniqueItems} kartu) · Rekor beruntun ${gameState.bestStreak}×${
          gameState.hintsUsed > 0 ? ` · Petunjuk ${gameState.hintsUsed}×` : ''
        }${
          gameState.missedConveyor > 0
            ? ` · Terlewat ${gameState.missedConveyor}×`
            : ''
        }.`;

    return (
      <div className="relative flex min-h-0 flex-1 flex-col overflow-y-auto pb-6">
        <GameConfettiCanvas
          active={gameState.sortedItemsCount > 0}
          reducedMotion={reducedMotion}
        />

        {/* Official Shared GameResultPodium */}
        <div className="shrink-0">
          <GameResultPodium
            gameTitle="Pilah Cepat!"
            packTitle={activePack?.title ?? 'Paket Soal'}
            winner={podiumWinner}
            winnerHeading={winnerHeading}
            winnerSubtext={winnerSubtext}
            leftTeam={
              isRelay
                ? {
                    name: `◆ ${redName}`,
                    scoreLabel: `${gameState.teamScores.red} Poin`,
                    accentHex: '#DC2626',
                    badgeIcon: <Users className="h-6 w-6" aria-hidden="true" />,
                  }
                : {
                    name: 'Skor Total',
                    scoreLabel: `${gameState.score} Poin`,
                    accentHex: '#0F4C75',
                    badgeIcon: <Trophy className="h-6 w-6" aria-hidden="true" />,
                  }
            }
            rightTeam={
              isRelay
                ? {
                    name: `★ ${blueName}`,
                    scoreLabel: `${gameState.teamScores.blue} Poin`,
                    accentHex: '#1D4ED8',
                    badgeIcon: <Users className="h-6 w-6" aria-hidden="true" />,
                  }
                : {
                    name: `Bintang (${stars}/3)`,
                    scoreLabel:
                      gameState.bestStreak >= 3
                        ? `${gameState.bestStreak}× Beruntun`
                        : `${firstTryPct}% Tepat`,
                    accentHex: '#D97706',
                    badgeIcon:
                      gameState.bestStreak >= 3 ? (
                        <Flame className="h-6 w-6" aria-hidden="true" />
                      ) : (
                        <Star className="h-6 w-6" aria-hidden="true" />
                      ),
                  }
            }
            correctCount={gameState.correctFirstTry}
            incorrectCount={gameState.wrongAttempts}
            timeoutCount={gameState.timeoutCount}
            finalPositionLabel={`${stars}★ · ${firstTryPct}%`}
            durationSeconds={durationSeconds}
            savedLocally={savedLocally}
            childTouchZone={childTouchZone}
            onPlayAgain={handleStartGame}
            onChangePack={onExitToHub}
            onBackToLobby={() => {
              clearFeedbackTimer();
              clearAutoAudioTimer();
              hybridAudioPlayer.stop();
              setGameState(null);
            }}
          />
        </div>

        {/* Ringkasan Kelompok (Final Sorted Category Review for Classroom Reflection) */}
        <section
          data-testid="sort-grouped-summary"
          className="mx-auto mt-2 w-full max-w-4xl px-2 sm:px-4"
        >
          <div className="rounded-3xl border-2 border-[#D2DAE4] bg-white p-4 shadow-xs sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] pb-3">
              <div className="flex items-center gap-2">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#ECFAF8] text-[#0F766E]">
                  <Layers className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <h3 className="font-display text-base font-extrabold text-[#151B26] sm:text-lg">
                    Ringkasan Kelompok Akhir
                  </h3>
                  <p className="text-xs font-semibold text-[#5F6A7B]">
                    Daftar hasil pengelompokan tiap keranjang untuk ulasan bersama
                    kelas
                  </p>
                </div>
              </div>
              <span className="rounded-lg bg-[#F1F5F9] px-2.5 py-1 text-xs font-extrabold text-[#334155] tabular-nums">
                {gameState.sortedItemsCount}/{gameState.totalUniqueItems} kartu
                tersortir
              </span>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {gameState.groupedSummary.map((group) => {
                const profile =
                  BASKET_VISUAL_PROFILES[
                    group.slotIndex % BASKET_VISUAL_PROFILES.length
                  ];
                return (
                  <div
                    key={group.basketId}
                    className="rounded-2xl border-2 p-3.5"
                    style={{
                      borderColor: profile.borderHex,
                      backgroundColor: profile.bgTintHex,
                    }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2">
                        <span
                          className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-xs font-extrabold text-white tabular-nums"
                          style={{backgroundColor: profile.accentHex}}
                        >
                          {profile.slotNumber}
                        </span>
                        <h4
                          className="truncate text-sm font-extrabold"
                          style={{color: profile.textHex}}
                        >
                          <MathTextRenderer text={group.categoryLabel} />
                        </h4>
                      </div>
                      <span
                        className="shrink-0 text-xs font-extrabold tabular-nums"
                        style={{color: profile.textHex}}
                      >
                        {group.items.length} item
                      </span>
                    </div>

                    {group.items.length > 0 ? (
                      <ul className="mt-2.5 space-y-1.5">
                        {group.items.map((entry) => (
                          <li
                            key={entry.itemId}
                            className="flex items-start justify-between gap-2 rounded-xl bg-white/90 px-2.5 py-1.5 text-xs font-bold text-[#151B26] shadow-2xs"
                          >
                            <span className="flex min-w-0 items-start gap-1.5">
                              {entry.missedOnConveyor ? (
                                <AlertCircle
                                  className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#D97706]"
                                  aria-hidden="true"
                                />
                              ) : (
                                <CheckCircle2
                                  className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#059669]"
                                  aria-hidden="true"
                                />
                              )}
                              <span className="min-w-0 break-words">
                                <MathTextRenderer text={entry.text} />
                              </span>
                            </span>
                            {entry.missedOnConveyor && (
                              <span className="shrink-0 rounded bg-[#FEF3C7] px-1.5 py-0.5 text-[10px] font-extrabold text-[#92400E]">
                                Ulasan
                              </span>
                            )}
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="mt-2 text-xs font-semibold text-[#64748B]">
                        Belum ada kartu tersortir di keranjang ini.
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      </div>
    );
  }

  // 3. ACTIVE SORTING ARENA
  return (
    <SortClassifyArena
      gameState={gameState}
      isOnline={isOnline}
      isAudioMuted={isAudioMuted}
      reducedMotion={reducedMotion}
      onCompanionAudioDispatch={onCompanionAudioDispatch}
      onSubmitBasket={handleSubmitBasket}
      onSelectConveyorTarget={handleSelectConveyorTarget}
      onConveyorItemMissed={handleConveyorMiss}
      onTriggerHint={handleTriggerHint}
      onToggleAudioMute={handleToggleAudioMute}
      onToggleReducedMotion={handleToggleReducedMotion}
      onCancelledDrag={handleCancelledDragEvent}
      onTogglePause={handleTogglePause}
      onNextRound={handleNextRound}
      onRequestFinishEarly={() => {
        gameSfx.playClick();
        setConfirmEndOpen(true);
      }}
      confirmEndOpen={confirmEndOpen}
      onConfirmFinishEarly={handleConfirmFinishEarly}
      onCancelFinishEarly={() => setConfirmEndOpen(false)}
      onRestartGame={handleStartGame}
    />
  );
};
