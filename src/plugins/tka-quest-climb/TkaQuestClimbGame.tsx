import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {Bot, Mountain, Trophy, Users} from 'lucide-react';
import {
  BOT_PROFILES,
  GameConfettiCanvas,
  GameResultPodium,
  gameMotion,
  gameSfx,
  generateBotDecision,
  generateGenericBotDecision,
  getQuestionItemsByPack,
  hybridAudioPlayer,
  saveSessionScore,
  scheduleBotDecision,
  type BotDecision,
  type GameStagePluginProps,
  type UniversalQuestionItem,
} from '../../sdk';
import {
  DEFAULT_TKA_CONFIG,
  advanceExpeditionQuestion,
  applyBotTurnResult,
  applyTactic5050,
  applyTacticSorotMetode,
  buildTkaSessionScorePayload,
  classifyTkaDevice,
  computeTkaElapsedSeconds,
  computeTkaSummary,
  createTkaGameState,
  extractTkaQuestions,
  getActiveTkaQuestion,
  jumpToTryoutQuestion,
  lockExpeditionAnswer,
  parkBackupPost,
  resolveActivePlayMode,
  submitTryoutExam,
  tickTkaTimer,
  togglePauseTka,
  toggleTryoutRagu,
  updateBotStatusMessage,
  updateTkaDraft,
  type TkaBotTurnEval,
  type TkaConfig,
  type TkaDraftAnswer,
  type TkaGameState,
  type TkaQuestion,
} from './engine';
import {TkaArena} from './TkaArena';
import {TkaLobby} from './TkaLobby';
import {TkaOpponentHud} from './TkaOpponentHud';
import {TkaReviewPanel} from './TkaReviewModal';
import {TkaScratchpad, type ScratchpadStroke} from './TkaScratchpad';
import {TkaTacticsBar} from './TkaTacticsBar';

function getViewportWidthSafe(): number {
  return typeof window !== 'undefined' ? window.innerWidth : 1280;
}

function toUniversalQuestionForBot(q: TkaQuestion): UniversalQuestionItem {
  const base = {
    id: q.id,
    pertanyaan: q.pertanyaan,
    visual_type: q.visualType,
    visual_content: q.visualContent,
    audio_type: q.audioType,
    audio_content: q.audioContent,
    enable_tts: q.enableTts,
    pembahasan: q.pembahasan,
  };

  switch (q.adapterKind) {
    case 'pg_single':
      return {...base, tipe: 'pilihan_ganda', opsi: q.opsi, kunci: q.kunci};
    case 'pg_complex':
      return {
        ...base,
        tipe: 'pilihan_ganda',
        opsi: q.opsi,
        kunci: q.kunciGanda[0] ?? q.opsi[0] ?? '',
        kunci_ganda: q.kunciGanda,
      };
    case 'boolean':
      return {
        ...base,
        tipe: 'boolean',
        label_benar: q.labelBenar,
        label_salah: q.labelSalah,
        kunci: q.kunci,
      };
    case 'group':
      return {
        ...base,
        tipe: 'group',
        kategori: q.kategori,
        item_kategori: q.statements.map((st) => ({
          teks: st.teks,
          kategori: st.kategori,
        })),
      };
    case 'pair':
      return {
        ...base,
        tipe: 'pair',
        pasangan: q.pasangan,
      };
    case 'sequence':
      return {
        ...base,
        tipe: 'sequence',
        urutan: q.urutan,
      };
  }
}

function computeBotEvalFromDecision(
  questionId: string,
  decision: BotDecision,
): TkaBotTurnEval {
  return {
    questionId,
    isCorrect: decision.isCorrect,
    points: decision.isCorrect ? 100 : 0,
    statusLabel: decision.statusMessage,
  };
}

export const TkaQuestClimbGame: React.FC<GameStagePluginProps> = ({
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
  const [viewportWidth, setViewportWidth] = useState<number>(getViewportWidthSafe);
  const [questions, setQuestions] = useState<TkaQuestion[]>([]);
  const [loadingQuestions, setLoadingQuestions] = useState<boolean>(true);
  const [sfxMuted, setSfxMuted] = useState<boolean>(() => gameSfx.isMuted());
  const [reducedMotion, setReducedMotion] = useState<boolean>(() =>
    gameMotion.isReduced(),
  );
  const [config, setConfig] = useState<TkaConfig>(() => ({...DEFAULT_TKA_CONFIG}));
  const [gameState, setGameState] = useState<TkaGameState | null>(null);
  const [savedLocally, setSavedLocally] = useState<boolean>(false);

  // Stage 10B Scratchpad state (persisted per questionId in Tryout; cleared on advance in Ekspedisi)
  const [isScratchpadOpen, setIsScratchpadOpen] = useState<boolean>(false);
  const [strokesByQuestion, setStrokesByQuestion] = useState<
    Record<string, ScratchpadStroke[]>
  >({});

  const savedSessionRef = useRef<boolean>(false);
  const botCancelRef = useRef<(() => void) | null>(null);
  const pendingBotDecisionRef = useRef<{
    questionId: string;
    decision: BotDecision;
  } | null>(null);

  const cancelActiveBotTimers = useCallback(() => {
    if (botCancelRef.current) {
      botCancelRef.current();
      botCancelRef.current = null;
    }
  }, []);

  // Stop audio and any pending bot timers cleanly on unmount
  useEffect(() => {
    return () => {
      hybridAudioPlayer.stop();
      cancelActiveBotTimers();
    };
  }, [cancelActiveBotTimers]);

  // Subscribe to shared 0 KB SFX mute preference & Reduced-Motion preference
  useEffect(() => {
    const unsubMute = gameSfx.subscribeMute(setSfxMuted);
    const unsubMotion = gameMotion.subscribe(setReducedMotion);
    return () => {
      unsubMute();
      unsubMotion();
    };
  }, []);

  // Track viewport width smoothly (NEVER resets active game, drafts, or strokes!)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleResize = () => {
      setViewportWidth(window.innerWidth);
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Load pack questions whenever activePack?.id changes
  const activePackId = activePack?.id ?? null;
  useEffect(() => {
    let cancelled = false;

    async function loadPackQuestions() {
      hybridAudioPlayer.stop();
      cancelActiveBotTimers();
      if (!activePackId) {
        setQuestions([]);
        setLoadingQuestions(false);
        setGameState(null);
        setIsScratchpadOpen(false);
        setStrokesByQuestion({});
        return;
      }

      setLoadingQuestions(true);
      try {
        const records = await getQuestionItemsByPack(activePackId);
        if (cancelled) return;
        const extracted = extractTkaQuestions(records);
        setQuestions(extracted);
        setGameState(null);
        setIsScratchpadOpen(false);
        setStrokesByQuestion({});
        setSavedLocally(false);
        savedSessionRef.current = false;
      } catch {
        if (!cancelled) {
          setQuestions([]);
          setGameState(null);
        }
      } finally {
        if (!cancelled) {
          setLoadingQuestions(false);
        }
      }
    }

    void loadPackQuestions();
    return () => {
      cancelled = true;
    };
  }, [activePackId, cancelActiveBotTimers]);

  // Deterministic 1-second timer tick (freezes safely on pause or expedition feedback lock)
  const shouldTickTimer =
    gameState !== null &&
    gameState.phase === 'playing' &&
    !gameState.isPaused &&
    gameState.remainingSeconds !== null &&
    (gameState.config.gameMode === 'tryout_sim' || !gameState.isCurrentLocked);

  useEffect(() => {
    if (!shouldTickTimer) return;
    const intervalId = window.setInterval(() => {
      setGameState((prev) => {
        if (!prev) return prev;
        const next = tickTkaTimer(prev, 1, Date.now());
        // If expedition auto-locked on 00:00 during vs_bot, finalize bot turn & cancel timer
        if (
          !prev.isCurrentLocked &&
          next.isCurrentLocked &&
          next.botState &&
          pendingBotDecisionRef.current
        ) {
          const activeQ = getActiveTkaQuestion(prev);
          if (
            activeQ &&
            pendingBotDecisionRef.current.questionId === activeQ.id &&
            !next.botState.evaluations[activeQ.id]
          ) {
            cancelActiveBotTimers();
            const botEval = computeBotEvalFromDecision(
              activeQ.id,
              pendingBotDecisionRef.current.decision,
            );
            return applyBotTurnResult(
              next,
              activeQ.id,
              botEval,
              pendingBotDecisionRef.current.decision.statusMessage,
            );
          }
        }
        return next;
      });
    }, 1000);
    return () => window.clearInterval(intervalId);
  }, [shouldTickTimer, cancelActiveBotTimers]);

  // Stage 10B: Bot Rival scheduling via SDK `scheduleBotDecision` with strict `cancel()` cleanup
  const activeQuestion = gameState ? getActiveTkaQuestion(gameState) : null;
  const activeQuestionId = activeQuestion?.id ?? null;
  const activePlayMode = gameState ? resolveActivePlayMode(gameState.config) : 'solo';
  const botAlreadyLockedOnCurrent = Boolean(
    activeQuestionId && gameState?.botState?.evaluations[activeQuestionId],
  );
  const humanPoints = useMemo(() => {
    if (!gameState) return 0;
    return Object.values(gameState.evaluations).reduce(
      (sum, ev) => sum + ev.basePoints + ev.comboBonus,
      0,
    );
  }, [gameState]);

  useEffect(() => {
    if (
      !gameState ||
      gameState.phase !== 'playing' ||
      activePlayMode !== 'vs_bot' ||
      !gameState.botState ||
      gameState.isPaused ||
      gameState.isCurrentLocked ||
      !activeQuestion ||
      botAlreadyLockedOnCurrent
    ) {
      cancelActiveBotTimers();
      return;
    }

    const botDifficulty = gameState.botState.difficulty;
    const roundTimeLimitMs =
      gameState.config.expeditionTimerSec > 0
        ? gameState.config.expeditionTimerSec * 1000
        : undefined;

    const botCtx = {
      difficulty: botDifficulty,
      phase: activePack?.phase,
      roundIndex: gameState.currentIndex,
      humanScore: humanPoints,
      botScore: gameState.botState.totalPoints,
      humanStreak: gameState.currentStreak,
      roundTimeLimitMs,
    };

    const decision: BotDecision =
      activeQuestion.adapterKind === 'pg_complex'
        ? generateGenericBotDecision(
            {
              prompt: activeQuestion.pertanyaan,
              questionType: activeQuestion.sourceType,
              options: activeQuestion.opsi,
              correctAnswer: activeQuestion.kunciGanda[0] ?? activeQuestion.opsi[0],
            },
            botCtx,
          )
        : generateBotDecision(toUniversalQuestionForBot(activeQuestion), botCtx);

    pendingBotDecisionRef.current = {
      questionId: activeQuestion.id,
      decision,
    };

    const cancel = scheduleBotDecision(decision, {
      onPhaseChange: (step) => {
        setGameState((prev) =>
          prev ? updateBotStatusMessage(prev, step.message) : prev,
        );
      },
      onAnswer: (resolvedDecision) => {
        const botEval = computeBotEvalFromDecision(
          activeQuestion.id,
          resolvedDecision,
        );
        setGameState((prev) =>
          prev
            ? applyBotTurnResult(
                prev,
                activeQuestion.id,
                botEval,
                resolvedDecision.statusMessage,
              )
            : prev,
        );
      },
    });

    botCancelRef.current = cancel;

    return () => {
      cancel();
      if (botCancelRef.current === cancel) {
        botCancelRef.current = null;
      }
    };
    // Deliberately exclude humanPoints/botScore live churn while mid-question
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    gameState?.phase,
    gameState?.isPaused,
    gameState?.isCurrentLocked,
    gameState?.currentIndex,
    activePlayMode,
    activeQuestionId,
    botAlreadyLockedOnCurrent,
    activePack?.phase,
    cancelActiveBotTimers,
  ]);

  // Persist offline session_scores once upon session completion (zero student PII)
  const isFinished = gameState?.phase === 'finished';
  useEffect(() => {
    if (!isFinished || !gameState || !activePack || savedSessionRef.current) {
      return;
    }
    savedSessionRef.current = true;
    cancelActiveBotTimers();
    hybridAudioPlayer.stop();
    setIsScratchpadOpen(false);

    const summary = computeTkaSummary(gameState);
    if (summary.tkaScore >= 55) {
      gameSfx.playPodiumFanfare();
    } else {
      gameSfx.playCorrect();
    }

    const payload = buildTkaSessionScorePayload(
      gameState,
      activePack,
      classifyTkaDevice(viewportWidth),
      gameState.finishedAtMs ?? Date.now(),
    );

    void saveSessionScore(payload)
      .then(() => {
        setSavedLocally(true);
        onDataMutated?.();
      })
      .catch(() => {
        setSavedLocally(false);
      });
  }, [isFinished, gameState, activePack, viewportWidth, onDataMutated, cancelActiveBotTimers]);

  const handleToggleSfxMute = useCallback(() => {
    gameSfx.toggleMuted();
  }, []);

  const handleToggleReducedMotion = useCallback(() => {
    const next = gameMotion.toggleReduced();
    setReducedMotion(next);
  }, []);

  const handleStartGame = useCallback(() => {
    if (questions.length === 0) return;
    hybridAudioPlayer.stop();
    cancelActiveBotTimers();
    pendingBotDecisionRef.current = null;
    savedSessionRef.current = false;
    setSavedLocally(false);
    setIsScratchpadOpen(false);
    setStrokesByQuestion({});
    setGameState(createTkaGameState(questions, config, Date.now()));
  }, [questions, config, cancelActiveBotTimers]);

  const handleBackToLobby = useCallback(() => {
    hybridAudioPlayer.stop();
    cancelActiveBotTimers();
    pendingBotDecisionRef.current = null;
    savedSessionRef.current = false;
    setSavedLocally(false);
    setIsScratchpadOpen(false);
    setStrokesByQuestion({});
    setGameState(null);
  }, [cancelActiveBotTimers]);

  const handleChangeDraft = useCallback(
    (questionId: string, nextDraft: TkaDraftAnswer) => {
      setGameState((prev) =>
        prev ? updateTkaDraft(prev, questionId, nextDraft) : prev,
      );
    },
    [],
  );

  const handleLockExpedition = useCallback(() => {
    cancelActiveBotTimers();
    setGameState((prev) => {
      if (!prev) return prev;
      let next = lockExpeditionAnswer(prev, false);
      const q = getActiveTkaQuestion(next);
      if (
        q &&
        next.botState &&
        !next.botState.evaluations[q.id] &&
        pendingBotDecisionRef.current?.questionId === q.id
      ) {
        const botEval = computeBotEvalFromDecision(
          q.id,
          pendingBotDecisionRef.current.decision,
        );
        next = applyBotTurnResult(
          next,
          q.id,
          botEval,
          pendingBotDecisionRef.current.decision.statusMessage,
        );
      }

      const ev = q ? next.evaluations[q.id] : undefined;
      if (ev) {
        if (ev.isPerfect || ev.isPartial) {
          gameSfx.playCorrect();
        } else {
          gameSfx.playWrong();
        }
      }
      return next;
    });
  }, [cancelActiveBotTimers]);

  const handleAdvanceExpedition = useCallback(() => {
    hybridAudioPlayer.stop();
    cancelActiveBotTimers();
    pendingBotDecisionRef.current = null;
    // Auto-clear scratchpad strokes when advancing to next question in Ekspedisi
    setIsScratchpadOpen(false);
    setStrokesByQuestion({});
    setGameState((prev) =>
      prev ? advanceExpeditionQuestion(prev, Date.now()) : prev,
    );
  }, [cancelActiveBotTimers]);

  const handleJumpTryout = useCallback((index: number) => {
    hybridAudioPlayer.stop();
    // In tryout_sim, strokesByQuestion stays stored per questionId while jumping!
    setGameState((prev) => (prev ? jumpToTryoutQuestion(prev, index) : prev));
  }, []);

  const handleToggleRagu = useCallback(() => {
    setGameState((prev) => (prev ? toggleTryoutRagu(prev) : prev));
  }, []);

  const handleTogglePause = useCallback(() => {
    cancelActiveBotTimers();
    setGameState((prev) => (prev ? togglePauseTka(prev, Date.now()) : prev));
  }, [cancelActiveBotTimers]);

  const handleSubmitTryout = useCallback(() => {
    hybridAudioPlayer.stop();
    setIsScratchpadOpen(false);
    setGameState((prev) =>
      prev ? submitTryoutExam(prev, Date.now(), false) : prev,
    );
  }, []);

  // Stage 10B: Tactics handlers (Ekspedisi Solo)
  const handleUse5050 = useCallback(() => {
    setGameState((prev) => (prev ? applyTactic5050(prev) : prev));
  }, []);

  const handleUseSorotMetode = useCallback(() => {
    setGameState((prev) => (prev ? applyTacticSorotMetode(prev) : prev));
  }, []);

  const handleUsePosCadangan = useCallback(() => {
    hybridAudioPlayer.stop();
    setIsScratchpadOpen(false);
    setStrokesByQuestion({});
    setGameState((prev) => (prev ? parkBackupPost(prev) : prev));
  }, []);

  // Scratchpad stroke handlers
  const activeStrokes = activeQuestionId
    ? strokesByQuestion[activeQuestionId] ?? []
    : [];

  const handleAddScratchpadStroke = useCallback(
    (stroke: ScratchpadStroke) => {
      if (!activeQuestionId) return;
      setStrokesByQuestion((prev) => ({
        ...prev,
        [activeQuestionId]: [...(prev[activeQuestionId] ?? []), stroke],
      }));
    },
    [activeQuestionId],
  );

  const handleClearScratchpad = useCallback(() => {
    if (!activeQuestionId) return;
    setStrokesByQuestion((prev) => ({
      ...prev,
      [activeQuestionId]: [],
    }));
  }, [activeQuestionId]);

  const finishedSummary = useMemo(() => {
    if (!gameState || gameState.phase !== 'finished') return null;
    return computeTkaSummary(gameState);
  }, [gameState]);

  // 1) LOBBY PHASE
  if (!gameState) {
    return (
      <TkaLobby
        activePack={activePack}
        availablePacks={availablePacks}
        onSelectPack={onSelectPack}
        onCreateNewPack={onCreateNewPack}
        questions={questions}
        loadingQuestions={loadingQuestions}
        config={config}
        onChangeConfig={setConfig}
        sfxMuted={sfxMuted}
        onToggleSfxMute={handleToggleSfxMute}
        reducedMotion={reducedMotion}
        onToggleReducedMotion={handleToggleReducedMotion}
        childTouchZone={childTouchZone}
        onStartGame={handleStartGame}
      />
    );
  }

  // 2) PLAYING PHASE
  if (gameState.phase === 'playing') {
    const isDesktopLayout = viewportWidth >= 1024;
    const scratchpadDesktopEl =
      isScratchpadOpen && isDesktopLayout && activeQuestion ? (
        <TkaScratchpad
          variant="desktop-overlay"
          questionPrompt={activeQuestion.pertanyaan}
          strokes={activeStrokes}
          onAddStroke={handleAddScratchpadStroke}
          onClearAll={handleClearScratchpad}
          onClose={() => setIsScratchpadOpen(false)}
        />
      ) : null;

    const scratchpadMobileDrawerEl =
      isScratchpadOpen && !isDesktopLayout && activeQuestion ? (
        <TkaScratchpad
          variant="mobile-drawer"
          questionPrompt={activeQuestion.pertanyaan}
          strokes={activeStrokes}
          onAddStroke={handleAddScratchpadStroke}
          onClearAll={handleClearScratchpad}
          onClose={() => setIsScratchpadOpen(false)}
        />
      ) : null;

    const tacticsEl =
      gameState.config.gameMode === 'ekspedisi' && activePlayMode === 'solo' ? (
        <TkaTacticsBar
          state={gameState}
          onUse5050={handleUse5050}
          onUseSorotMetode={handleUseSorotMetode}
          onUsePosCadangan={handleUsePosCadangan}
        />
      ) : null;

    const opponentHudEl =
      activePlayMode !== 'solo' ? (
        <TkaOpponentHud state={gameState} humanPoints={humanPoints} />
      ) : null;

    return (
      <TkaArena
        state={gameState}
        isOnline={isOnline}
        childTouchZone={childTouchZone}
        reducedMotion={reducedMotion}
        companionSpeakerActive={companionSpeakerActive}
        onCompanionAudioDispatch={onCompanionAudioDispatch}
        isScratchpadOpen={isScratchpadOpen}
        onToggleScratchpad={() => setIsScratchpadOpen((prev) => !prev)}
        onCloseScratchpad={() => setIsScratchpadOpen(false)}
        mobileScratchpadDrawer={scratchpadMobileDrawerEl}
        onChangeDraft={handleChangeDraft}
        onLockExpedition={handleLockExpedition}
        onAdvanceExpedition={handleAdvanceExpedition}
        onJumpTryout={handleJumpTryout}
        onToggleRagu={handleToggleRagu}
        onUsePosCadangan={
          activePlayMode === 'solo' && gameState.config.gameMode === 'ekspedisi'
            ? handleUsePosCadangan
            : undefined
        }
        onTogglePause={handleTogglePause}
        onSubmitTryout={handleSubmitTryout}
        stage10bRenderSlots={{
          scratchpadSlot: scratchpadDesktopEl,
          tacticsSlot: tacticsEl,
          opponentHudSlot: opponentHudEl,
        }}
      />
    );
  }

  // 3) FINISHED PHASE (PODIUM + RAPOR 0-100 + BEDAH PEMBAHASAN)
  const summary = finishedSummary ?? computeTkaSummary(gameState);
  const durationSeconds = computeTkaElapsedSeconds(
    gameState,
    gameState.finishedAtMs ?? Date.now(),
  );
  const isTryout = gameState.config.gameMode === 'tryout_sim';
  const modeTitle = isTryout ? 'Tryout Resmi TKA' : 'Ekspedisi Puncak TKA';

  let podiumWinner: 'left' | 'right' | 'draw' =
    summary.tkaScore >= 55 ? 'left' : 'draw';
  let winnerHeading =
    summary.tkaScore >= 80
      ? 'Puncak TKA Berhasil Ditaklukkan!'
      : summary.tkaScore >= 55
        ? 'Pendakian Mantap — Siap Tembus Puncak!'
        : 'Langkah Awal Hebat — Mari Bedah Pembahasan!';
  let winnerSubtext = gameState.timedOut
    ? `Waktu ujian berakhir dan jawaban dikumpulkan otomatis. Skor TKA: ${summary.tkaScore}/100 (${summary.stars} Bintang).`
    : `${modeTitle} selesai dengan Skor TKA ${summary.tkaScore}/100 (${summary.stars} Bintang).`;

  let leftTeam = {
    name: modeTitle,
    scoreLabel: `Skor ${summary.tkaScore}/100`,
    accentHex: '#1D4ED8',
    badgeIcon: <Mountain className="h-5 w-5" aria-hidden="true" />,
  };
  let rightTeam = {
    name: 'Target Bintang 3',
    scoreLabel: 'Skor ≥ 80',
    accentHex: '#059669',
    badgeIcon: <Trophy className="h-5 w-5" aria-hidden="true" />,
  };

  if (activePlayMode === 'vs_bot' && gameState.botState) {
    const bot = gameState.botState;
    const profile = BOT_PROFILES[bot.difficulty] ?? BOT_PROFILES.medium;
    podiumWinner =
      summary.totalPoints > bot.totalPoints
        ? 'left'
        : bot.totalPoints > summary.totalPoints
          ? 'right'
          : 'draw';
    winnerHeading =
      podiumWinner === 'left'
        ? `Kamu Unggul atas ${bot.botName}!`
        : podiumWinner === 'right'
          ? `${bot.botName} Sedikit Lebih Cepat — Ayo Bedah Soal!`
          : `Skor Seimbang Melawan ${bot.botName}!`;
    winnerSubtext = `Skor TKA ${summary.tkaScore}/100 (${summary.stars} Bintang) · Kamu ${summary.totalPoints} poin vs ${bot.botName} ${bot.totalPoints} poin.`;
    leftTeam = {
      name: 'Kamu',
      scoreLabel: `${summary.totalPoints} poin`,
      accentHex: '#1D4ED8',
      badgeIcon: <Mountain className="h-5 w-5" aria-hidden="true" />,
    };
    rightTeam = {
      name: `${profile.avatarEmoji} ${bot.botName}`,
      scoreLabel: `${bot.totalPoints} poin`,
      accentHex: '#059669',
      badgeIcon: <Bot className="h-5 w-5" aria-hidden="true" />,
    };
  } else if (activePlayMode === 'local_teams' && gameState.localTeamsState) {
    const [teamA, teamB] = gameState.localTeamsState.teams;
    podiumWinner =
      teamA.totalPoints > teamB.totalPoints
        ? 'left'
        : teamB.totalPoints > teamA.totalPoints
          ? 'right'
          : 'draw';
    winnerHeading =
      podiumWinner === 'left'
        ? `${teamA.name} Memimpin Puncak TKA!`
        : podiumWinner === 'right'
          ? `${teamB.name} Memimpin Puncak TKA!`
          : 'Kedua Regu Sama Kuat & Kompak!';
    winnerSubtext = `Skor Kelas TKA ${summary.tkaScore}/100 (${summary.stars} Bintang) · ${teamA.name} (${teamA.totalPoints} poin) vs ${teamB.name} (${teamB.totalPoints} poin).`;
    leftTeam = {
      name: teamA.name,
      scoreLabel: `${teamA.totalPoints} poin`,
      accentHex: '#1D4ED8',
      badgeIcon: <Users className="h-5 w-5" aria-hidden="true" />,
    };
    rightTeam = {
      name: teamB.name,
      scoreLabel: `${teamB.totalPoints} poin`,
      accentHex: '#059669',
      badgeIcon: <Users className="h-5 w-5" aria-hidden="true" />,
    };
  }

  return (
    <div
      data-testid="tka-finished"
      className="relative flex min-h-0 flex-1 flex-col overflow-y-auto bg-[#F8FAFC] px-3 py-4 sm:px-6 sm:py-6"
    >
      <GameConfettiCanvas
        active={summary.tkaScore >= 55 || podiumWinner === 'left'}
        reducedMotion={reducedMotion}
      />

      <div className="mx-auto flex w-full max-w-5xl flex-col gap-4 pb-6">
        <GameResultPodium
          gameTitle="Misi Puncak TKA!"
          packTitle={activePack?.title ?? 'Paket Simulasi TKA'}
          winner={podiumWinner}
          winnerHeading={winnerHeading}
          winnerSubtext={winnerSubtext}
          leftTeam={leftTeam}
          rightTeam={rightTeam}
          correctCount={summary.perfectCount}
          incorrectCount={summary.wrongCount + summary.partialCount}
          timeoutCount={gameState.timedOut ? 1 : 0}
          finalPositionLabel={`${summary.stars}★ · ${summary.tkaScore}/100`}
          durationSeconds={durationSeconds}
          savedLocally={savedLocally}
          childTouchZone={childTouchZone}
          onPlayAgain={handleStartGame}
          onChangePack={onExitToHub}
          onBackToLobby={handleBackToLobby}
        />

        <TkaReviewPanel
          state={gameState}
          summary={summary}
          isOnline={isOnline}
        />
      </div>
    </div>
  );
};
