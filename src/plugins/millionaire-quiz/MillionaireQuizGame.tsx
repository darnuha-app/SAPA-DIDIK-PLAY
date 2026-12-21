import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  gameSfx,
  getQuestionItemsByPack,
  hybridAudioPlayer,
  saveSessionScore,
  type GameStagePluginProps,
  type QuestionItemRecord,
} from '../../sdk';
import {
  DEFAULT_MILLIONAIRE_CONFIG,
  REVEAL_DELAY_MS,
  advanceToNextPos,
  applyFiftyFifty,
  buildMillionaireSessionScorePayload,
  createInitialMillionaireState,
  detectDeviceClass,
  extractPlayableMountainQuestions,
  lockSelectedAnswer,
  resolveAnswerReveal,
  selectOption,
  walkAwaySafe,
  type MillionaireConfig,
  type MillionaireGameState,
} from './engine';
import {MillionaireArena} from './MillionaireArena';
import {MillionaireCertificate} from './MillionaireCertificate';
import {MillionaireLobby} from './MillionaireLobby';

/**
 * Game 03: Puncak Juara Ilmu (`millionaire_quiz`) — Tahap 6A MVP.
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
}) => {
  const [rawRecords, setRawRecords] = useState<QuestionItemRecord[]>([]);
  const [loadingQuestions, setLoadingQuestions] = useState(true);
  const [config, setConfig] = useState<MillionaireConfig>(
    DEFAULT_MILLIONAIRE_CONFIG,
  );
  const [gameState, setGameState] = useState<MillionaireGameState | null>(null);
  const [savedLocally, setSavedLocally] = useState(false);

  const revealTimerRef = useRef<number | null>(null);
  const savedSessionRef = useRef(false);

  const clearRevealTimer = useCallback(() => {
    if (revealTimerRef.current !== null) {
      window.clearTimeout(revealTimerRef.current);
      revealTimerRef.current = null;
    }
  }, []);

  const activePackId = activePack?.id ?? null;

  useEffect(() => {
    let active = true;
    clearRevealTimer();
    hybridAudioPlayer.stop();
    setLoadingQuestions(true);
    setGameState(null);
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

  // Mirror state cleanly for browser automation & stage telemetry
  useEffect(() => {
    const mapped = !gameState
      ? 'title'
      : gameState.phase === 'finished'
        ? 'gameover'
        : 'playing';
    document.body.dataset.state = mapped;
    return () => {
      delete document.body.dataset.state;
    };
  }, [gameState?.phase]);

  // Dramatic ~1.2s lock-in reveal timer (locks all buttons against rapid taps)
  useEffect(() => {
    clearRevealTimer();
    if (gameState?.phase !== 'revealing') return;

    revealTimerRef.current = window.setTimeout(() => {
      revealTimerRef.current = null;
      setGameState((prev) => {
        if (!prev || prev.phase !== 'revealing') return prev;
        const result = resolveAnswerReveal(prev, Date.now());
        if (result.outcome === 'winner') {
          gameSfx.playPodiumFanfare();
        } else if (result.outcome === 'correct') {
          gameSfx.playCorrect();
        } else if (result.outcome === 'wrong') {
          gameSfx.playWrong();
        }
        return result.nextState;
      });
    }, REVEAL_DELAY_MS);

    return () => {
      clearRevealTimer();
    };
  }, [gameState?.phase, clearRevealTimer]);

  // Persist session_scores offline to IndexedDB once when expedition finishes
  useEffect(() => {
    if (!gameState || gameState.phase !== 'finished' || !activePack) {
      return;
    }
    if (savedSessionRef.current) return;
    savedSessionRef.current = true;
    hybridAudioPlayer.stop();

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
    gameSfx.playClick();
    savedSessionRef.current = false;
    setSavedLocally(false);
    setGameState(
      createInitialMillionaireState(config, playableQuestions, Date.now()),
    );
  }, [clearRevealTimer, config, playableQuestions]);

  const handleSelectOption = useCallback((optionIndex: number) => {
    setGameState((prev) => {
      if (!prev) return prev;
      const res = selectOption(prev, optionIndex);
      if (res.action === 'selected') {
        gameSfx.playClick();
      } else if (res.action === 'locked') {
        hybridAudioPlayer.stop();
        gameSfx.playPullStep();
      }
      return res.nextState;
    });
  }, []);

  const handleLockAnswer = useCallback(() => {
    setGameState((prev) => {
      if (!prev) return prev;
      const res = lockSelectedAnswer(prev);
      if (res.locked) {
        hybridAudioPlayer.stop();
        gameSfx.playPullStep();
      }
      return res.nextState;
    });
  }, []);

  const handleAdvanceNext = useCallback(() => {
    hybridAudioPlayer.stop();
    gameSfx.playClick();
    setGameState((prev) => (prev ? advanceToNextPos(prev) : prev));
  }, []);

  const handleUseFiftyFifty = useCallback(() => {
    setGameState((prev) => {
      if (!prev) return prev;
      const res = applyFiftyFifty(prev);
      if (res.applied) {
        gameSfx.playClick();
      }
      return res.nextState;
    });
  }, []);

  const handleConfirmWalkAway = useCallback(() => {
    clearRevealTimer();
    hybridAudioPlayer.stop();
    gameSfx.playClick();
    setGameState((prev) => {
      if (!prev) return prev;
      return walkAwaySafe(prev, Date.now()).nextState;
    });
  }, [clearRevealTimer]);

  // 1. LOBBY VIEW
  if (!gameState) {
    return (
      <MillionaireLobby
        activePack={activePack}
        availablePacks={availablePacks}
        onSelectPack={onSelectPack}
        onCreateNewPack={onCreateNewPack}
        playableQuestionCount={playableQuestions.length}
        loadingQuestions={loadingQuestions}
        config={config}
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
      isOnline={isOnline}
      childTouchZone={childTouchZone}
      companionSpeakerActive={companionSpeakerActive}
      onCompanionAudioDispatch={onCompanionAudioDispatch}
      onSelectOption={handleSelectOption}
      onLockAnswer={handleLockAnswer}
      onAdvanceNext={handleAdvanceNext}
      onUseFiftyFifty={handleUseFiftyFifty}
      onConfirmWalkAway={handleConfirmWalkAway}
    />
  );
};
