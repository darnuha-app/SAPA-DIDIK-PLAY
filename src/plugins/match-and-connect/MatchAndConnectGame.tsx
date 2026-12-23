import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {Link2, Sparkles, Star, Trophy} from 'lucide-react';
import {
  GameConfettiCanvas,
  GameResultPodium,
  gameMotion,
  gameSfx,
  getQuestionItemsByPack,
  hybridAudioPlayer,
  saveSessionScore,
  stripLatexForSpeech,
  type GameStagePluginProps,
  type QuestionItemRecord,
} from '../../sdk';
import {
  DEFAULT_MATCH_CONFIG,
  MISMATCH_FEEDBACK_MS,
  ROUND_CELEBRATION_MS,
  advanceToNextMatchRound,
  buildMatchSessionScorePayload,
  canTriggerTeacherHint,
  computeAccuracyPercent,
  clearMismatchFlash,
  connectDraggedPair,
  createInitialMatchState,
  detectDeviceClass,
  extractPlayablePairEntries,
  finishMatchEarly,
  resolveDefaultAutoAudioForPhase,
  resolveDefaultTimerSecondsForPhase,
  tapMatchCard,
  tickRoundTimer,
  togglePauseMatch,
  triggerTeacherHint,
  type MatchConnectConfig,
  type MatchGameState,
  type MatchPairNode,
  type SelectedCardRef,
} from './engine';
import {MatchConnectArena} from './MatchConnectArena';
import {MatchConnectLobby} from './MatchConnectLobby';

/**
 * Game 02: Tarik Garis / Jodohkan (`match_and_connect`).
 * Built exclusively on the official SapaDidik Game SDK (`../../sdk`).
 * Supports Tahap 5A + 5B V1.1: Keyboard Nav, Petunjuk Guru (2x wrong trigger),
 * Hybrid Audio Pelafalan, Deterministic Timer + Neutral Discussion, Kurangi Animasi, and Estafet Tim.
 */
export const MatchAndConnectGame: React.FC<GameStagePluginProps> = ({
  activePack,
  childTouchZone,
  isOnline,
  onDataMutated,
  onCompanionAudioDispatch,
  availablePacks,
  onSelectPack,
  onCreateNewPack,
  onExitToHub,
  initialPlayMode,
}) => {
  const [rawRecords, setRawRecords] = useState<QuestionItemRecord[]>([]);
  const [loadingQuestions, setLoadingQuestions] = useState(true);
  const [config, setConfig] = useState<MatchConnectConfig>(() => ({
    ...DEFAULT_MATCH_CONFIG,
    playMode: initialPlayMode === 'local_teams' ? 'estafet' : 'santai',
    timerSeconds: resolveDefaultTimerSecondsForPhase(activePack?.phase),
    autoAudio: resolveDefaultAutoAudioForPhase(activePack?.phase),
  }));
  const [gameState, setGameState] = useState<MatchGameState | null>(null);
  const [confirmEndOpen, setConfirmEndOpen] = useState(false);
  const [savedLocally, setSavedLocally] = useState(false);
  const [isMuted, setIsMuted] = useState<boolean>(
    () => !resolveDefaultAutoAudioForPhase(activePack?.phase),
  );
  const [reducedMotion, setReducedMotion] = useState<boolean>(() =>
    gameMotion.isReduced(),
  );

  const savedSessionRef = useRef(false);
  const mismatchTimerRef = useRef<number | null>(null);
  const roundClearTimerRef = useRef<number | null>(null);
  const speechDelayTimerRef = useRef<number | null>(null);
  const lastTickTimestampRef = useRef<number>(Date.now());
  const gameStateRef = useRef<MatchGameState | null>(gameState);
  gameStateRef.current = gameState;
  const isMutedRef = useRef<boolean>(isMuted);
  isMutedRef.current = isMuted;
  const pendingFeedbackRef = useRef<{
    outcome: string;
    matchedPair?: MatchPairNode;
  } | null>(null);

  const clearTimers = useCallback(() => {
    if (mismatchTimerRef.current !== null) {
      window.clearTimeout(mismatchTimerRef.current);
      mismatchTimerRef.current = null;
    }
    if (roundClearTimerRef.current !== null) {
      window.clearTimeout(roundClearTimerRef.current);
      roundClearTimerRef.current = null;
    }
    if (speechDelayTimerRef.current !== null) {
      window.clearTimeout(speechDelayTimerRef.current);
      speechDelayTimerRef.current = null;
    }
  }, []);

  // Subscribe to global SDK Kurangi Animasi preference
  useEffect(() => {
    return gameMotion.subscribe((next) => {
      setReducedMotion(next);
    });
  }, []);

  const handleToggleReducedMotion = useCallback(() => {
    gameSfx.playClick();
    const next = gameMotion.toggleReduced();
    setReducedMotion(next);
  }, []);

  const activePackId = activePack?.id ?? null;
  const activePackPhase = activePack?.phase ?? null;

  // Apply Fase A timer & audio recommendations cleanly when switching packs
  useEffect(() => {
    if (!activePackPhase) return;
    if (activePackPhase === 'A') {
      setConfig((prev) => ({
        ...prev,
        timerSeconds: 0,
        autoAudio: true,
      }));
    }
  }, [activePackId, activePackPhase]);

  useEffect(() => {
    let active = true;
    clearTimers();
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
  }, [activePackId, clearTimers]);

  useEffect(() => {
    return () => {
      clearTimers();
      hybridAudioPlayer.stop();
    };
  }, [clearTimers]);

  const playablePairEntries = useMemo(
    () => extractPlayablePairEntries(rawRecords),
    [rawRecords],
  );

  // Mirror state cleanly for browser automation & Stage inspection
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

  // Brief ~320ms mismatch shake before returning to playing
  useEffect(() => {
    if (mismatchTimerRef.current !== null) {
      window.clearTimeout(mismatchTimerRef.current);
      mismatchTimerRef.current = null;
    }
    if (gameState?.phase !== 'mismatch_lock') return;

    mismatchTimerRef.current = window.setTimeout(() => {
      mismatchTimerRef.current = null;
      setGameState((prev) => (prev ? clearMismatchFlash(prev) : prev));
    }, MISMATCH_FEEDBACK_MS);

    return () => {
      if (mismatchTimerRef.current !== null) {
        window.clearTimeout(mismatchTimerRef.current);
        mismatchTimerRef.current = null;
      }
    };
  }, [gameState?.phase]);

  // Brief ~1.5s celebration beat when last round completes automatically
  useEffect(() => {
    if (roundClearTimerRef.current !== null) {
      window.clearTimeout(roundClearTimerRef.current);
      roundClearTimerRef.current = null;
    }
    if (gameState?.phase !== 'round_clear') return;

    const isLast =
      gameState.currentRoundIndex + 1 >= gameState.rounds.length;
    if (!isLast) return;

    roundClearTimerRef.current = window.setTimeout(() => {
      roundClearTimerRef.current = null;
      setGameState((prev) =>
        prev ? advanceToNextMatchRound(prev, Date.now()) : prev,
      );
    }, reducedMotion ? 600 : ROUND_CELEBRATION_MS);

    return () => {
      if (roundClearTimerRef.current !== null) {
        window.clearTimeout(roundClearTimerRef.current);
        roundClearTimerRef.current = null;
      }
    };
  }, [
    gameState?.phase,
    gameState?.currentRoundIndex,
    gameState?.rounds.length,
    reducedMotion,
  ]);

  // Deterministic Round Timer loop (freezes immediately when Paused)
  useEffect(() => {
    if (
      !gameState ||
      !gameState.timerEnabled ||
      confirmEndOpen ||
      (gameState.phase !== 'playing' && gameState.phase !== 'mismatch_lock')
    ) {
      return;
    }

    lastTickTimestampRef.current = Date.now();
    const intervalId = window.setInterval(() => {
      const now = Date.now();
      const delta = Math.max(0, now - lastTickTimestampRef.current);
      lastTickTimestampRef.current = now;
      const current = gameStateRef.current;
      if (!current) return;
      const {nextState, timedOut} = tickRoundTimer(current, delta, now);
      if (nextState !== current) {
        gameStateRef.current = nextState;
        setGameState(nextState);
      }
      if (timedOut) {
        hybridAudioPlayer.stop();
      }
    }, 200);

    return () => window.clearInterval(intervalId);
  }, [
    gameState?.timerEnabled,
    gameState?.phase,
    gameState?.currentRoundIndex,
    confirmEndOpen,
  ]);

  // Persist session_scores offline to IndexedDB once when match finishes
  useEffect(() => {
    if (!gameState || gameState.phase !== 'finished' || !activePack) {
      return;
    }
    if (savedSessionRef.current) return;
    savedSessionRef.current = true;
    hybridAudioPlayer.stop();
    gameSfx.playPodiumFanfare();

    const viewportW =
      typeof window !== 'undefined' ? window.innerWidth : 1280;
    const deviceClass = detectDeviceClass(viewportW);
    const payload = buildMatchSessionScorePayload(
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

  const speakMatchedPair = useCallback(
    (pair: MatchPairNode | undefined) => {
      if (!pair) return;
      if (speechDelayTimerRef.current !== null) {
        window.clearTimeout(speechDelayTimerRef.current);
        speechDelayTimerRef.current = null;
      }
      hybridAudioPlayer.stop();
      if (isMuted) return;

      const leftClean = stripLatexForSpeech(pair.leftText);
      const rightClean = stripLatexForSpeech(pair.rightText);
      const spokenText = [leftClean, rightClean].filter(Boolean).join(', ');
      if (!spokenText) return;

      // Slight 180ms beat after appreciation chime so SFX and speech don't collide
      speechDelayTimerRef.current = window.setTimeout(() => {
        speechDelayTimerRef.current = null;
        void hybridAudioPlayer
          .play({
            questionId: pair.sourceQuestionId,
            audioType: pair.audioType,
            audioContent: pair.audioContent,
            enableTts: true,
            textToSpeak: spokenText,
            lang: 'id-ID',
            isOnline,
            muted: isMuted,
            companionDispatch: onCompanionAudioDispatch,
          })
          .catch(() => {
            // Safe silent fallback on restricted OS / browser speech engines
          });
      }, 180);
    },
    [isMuted, isOnline, onCompanionAudioDispatch],
  );

  const handleStartGame = useCallback(() => {
    if (playablePairEntries.length === 0) return;
    clearTimers();
    hybridAudioPlayer.stop();
    gameSfx.playClick();
    setIsMuted(!config.autoAudio);
    savedSessionRef.current = false;
    setSavedLocally(false);
    setConfirmEndOpen(false);
    setGameState(
      createInitialMatchState(config, playablePairEntries, Date.now()),
    );
  }, [clearTimers, config, playablePairEntries]);

  const handleOutcomeFeedback = useCallback(
    (outcome: string, matchedPair?: MatchPairNode) => {
      if (outcome === 'selected' || outcome === 'switched_selection') {
        gameSfx.playClick();
      } else if (outcome === 'matched' || outcome === 'round_cleared') {
        gameSfx.playCorrect();
        speakMatchedPair(matchedPair);
      } else if (outcome === 'mismatch') {
        gameSfx.playWrong();
      }
    },
    [speakMatchedPair],
  );

  // Flush SFX/TTS feedback cleanly after React commits state transitions
  useEffect(() => {
    const pending = pendingFeedbackRef.current;
    if (!pending) return;
    pendingFeedbackRef.current = null;
    handleOutcomeFeedback(pending.outcome, pending.matchedPair);
  }, [gameState, handleOutcomeFeedback]);

  const handleTapCard = useCallback((card: SelectedCardRef) => {
    setGameState((prev) => {
      if (!prev) return prev;
      const res = tapMatchCard(prev, card, Date.now());
      pendingFeedbackRef.current = {
        outcome: res.outcome,
        matchedPair: res.matchedPair,
      };
      return res.nextState;
    });
  }, []);

  const handleDragConnect = useCallback(
    (source: SelectedCardRef, target: SelectedCardRef | null) => {
      setGameState((prev) => {
        if (!prev) return prev;
        const res = connectDraggedPair(prev, source, target, Date.now());
        pendingFeedbackRef.current = {
          outcome: res.outcome,
          matchedPair: res.matchedPair,
        };
        return res.nextState;
      });
    },
    [],
  );

  const handleTriggerHint = useCallback(() => {
    gameSfx.playClick();
    setGameState((prev) => {
      if (!prev) return prev;
      const res = triggerTeacherHint(prev);
      return res.nextState;
    });
  }, []);

  const handleToggleMute = useCallback(() => {
    const nextMuted = !isMutedRef.current;
    isMutedRef.current = nextMuted;
    setIsMuted(nextMuted);
    if (nextMuted) {
      if (speechDelayTimerRef.current !== null) {
        window.clearTimeout(speechDelayTimerRef.current);
        speechDelayTimerRef.current = null;
      }
      hybridAudioPlayer.stop();
    } else {
      gameSfx.playClick();
    }
  }, []);

  const handleTogglePause = useCallback(() => {
    gameSfx.playClick();
    hybridAudioPlayer.stop();
    setConfirmEndOpen(false);
    setGameState((prev) => (prev ? togglePauseMatch(prev, Date.now()) : prev));
  }, []);

  const handleNextRound = useCallback(() => {
    gameSfx.playClick();
    hybridAudioPlayer.stop();
    setGameState((prev) =>
      prev ? advanceToNextMatchRound(prev, Date.now()) : prev,
    );
  }, []);

  const handleConfirmFinishEarly = useCallback(() => {
    clearTimers();
    hybridAudioPlayer.stop();
    setConfirmEndOpen(false);
    setGameState((prev) => (prev ? finishMatchEarly(prev, Date.now()) : prev));
  }, [clearTimers]);

  // 1. LOBBY VIEW
  if (!gameState) {
    return (
      <MatchConnectLobby
        activePack={activePack}
        availablePacks={availablePacks}
        onSelectPack={onSelectPack}
        onCreateNewPack={onCreateNewPack}
        playablePairCount={playablePairEntries.length}
        loadingQuestions={loadingQuestions}
        config={config}
        onChangeConfig={setConfig}
        childTouchZone={childTouchZone}
        onStartGame={handleStartGame}
        onExitToHub={onExitToHub}
      />
    );
  }

  // 2. RESULT PODIUM VIEW
  if (gameState.phase === 'finished') {
    const accuracy = computeAccuracyPercent(gameState);
    const durationSeconds = Math.max(
      1,
      Math.round(gameState.elapsedMs / 1000),
    );
    const isEstafet = gameState.config.playMode === 'estafet';

    const estafetWinner: 'left' | 'right' | 'draw' =
      gameState.teamLeftScore > gameState.teamRightScore
        ? 'left'
        : gameState.teamRightScore > gameState.teamLeftScore
          ? 'right'
          : 'draw';

    const estafetHeading =
      estafetWinner === 'left'
        ? `${gameState.config.teamLeftName} Memimpin Estafet!`
        : estafetWinner === 'right'
          ? `${gameState.config.teamRightName} Memimpin Estafet!`
          : 'Seri Sama Kuat — Estafet Hebat!';

    return (
      <div className="relative flex min-h-0 flex-1 flex-col">
        <GameConfettiCanvas
          active={gameState.totalMatchedCount > 0}
          reducedMotion={reducedMotion}
        />
        <GameResultPodium
          gameTitle="Tarik Garis: Match & Connect"
          packTitle={activePack?.title ?? 'Paket Soal'}
          winner={
            isEstafet
              ? estafetWinner
              : gameState.totalMatchedCount > 0
                ? 'left'
                : 'draw'
          }
          winnerHeading={
            isEstafet
              ? estafetHeading
              : gameState.totalMatchedCount >= gameState.totalPairsCount
                ? 'Hebat! Semua Pasangan Berhasil Dijodohkan!'
                : 'Sesi Selesai — Kerja Bagus!'
          }
          winnerSubtext={
            isEstafet
              ? `Total ${gameState.totalMatchedCount}/${gameState.totalPairsCount} pasangan terjodohkan dengan akurasi ${accuracy}%.`
              : 'Setiap pasangan yang dicocokkan memperkuat ketelitian dan pemahamanmu.'
          }
          leftTeam={
            isEstafet
              ? {
                  name: gameState.config.teamLeftName,
                  scoreLabel: `${gameState.teamLeftScore} pasang`,
                  accentHex: '#0284C7',
                  badgeIcon: <Trophy className="h-6 w-6" aria-hidden="true" />,
                }
              : {
                  name: 'Pasangan Cocok',
                  scoreLabel: `${gameState.totalMatchedCount} / ${gameState.totalPairsCount}`,
                  accentHex: '#15803D',
                  badgeIcon: <Link2 className="h-6 w-6" aria-hidden="true" />,
                }
          }
          rightTeam={
            isEstafet
              ? {
                  name: gameState.config.teamRightName,
                  scoreLabel: `${gameState.teamRightScore} pasang`,
                  accentHex: '#D97706',
                  badgeIcon: <Star className="h-6 w-6" aria-hidden="true" />,
                }
              : {
                  name: 'Akurasi',
                  scoreLabel: `${accuracy}%`,
                  accentHex: '#0F4C75',
                  badgeIcon: <Sparkles className="h-6 w-6" aria-hidden="true" />,
                }
          }
          correctCount={gameState.correctFirstTryCount}
          incorrectCount={gameState.wrongAttemptsCount}
          timeoutCount={gameState.timeoutCount}
          finalPositionLabel={
            gameState.hintsUsed > 0
              ? `${gameState.hintsUsed} petunjuk`
              : `${gameState.correctFirstTryCount}/${gameState.totalPairsCount} tepat`
          }
          durationSeconds={durationSeconds}
          savedLocally={savedLocally}
          childTouchZone={childTouchZone}
          onPlayAgain={handleStartGame}
          onChangePack={onExitToHub}
          onBackToLobby={() => {
            clearTimers();
            hybridAudioPlayer.stop();
            setGameState(null);
          }}
        />
      </div>
    );
  }

  // 3. ACTIVE MULTI-DEVICE ARENA
  return (
    <MatchConnectArena
      gameState={gameState}
      childTouchZone={childTouchZone}
      canTriggerHint={canTriggerTeacherHint(gameState)}
      isMuted={isMuted}
      reducedMotion={reducedMotion}
      onTapCard={handleTapCard}
      onDragConnect={handleDragConnect}
      onTriggerHint={handleTriggerHint}
      onToggleMute={handleToggleMute}
      onToggleReducedMotion={handleToggleReducedMotion}
      onTogglePause={handleTogglePause}
      onRequestFinishEarly={() => {
        gameSfx.playClick();
        setConfirmEndOpen(true);
      }}
      onConfirmFinishEarly={handleConfirmFinishEarly}
      onCancelFinishEarly={() => setConfirmEndOpen(false)}
      confirmEndOpen={confirmEndOpen}
      onNextRound={handleNextRound}
    />
  );
};
