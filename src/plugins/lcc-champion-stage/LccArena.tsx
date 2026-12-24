import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  ArrowRight,
  Bell,
  Bot,
  Clock,
  Lock,
  Pause,
  Play,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  AudioSpeakerButton,
  CHILD_SAFE_REACTIONS,
  MathTextRenderer,
  VisualMediaRenderer,
  isMultiSelectMcq,
  scheduleBotDecision,
  type ChildSafeReactionId,
  type CompanionAudioTriggerPayload,
} from '../../sdk';
import {
  ROUND_DISPLAY_META,
  advanceAfterFeedback,
  advanceFromRoundBumper,
  applyFastBotWajibOutcome,
  applyJuryScoreCorrection,
  autoAssignRemainingEnvelopes,
  evaluateLccScreenAnswer,
  openBuzzerByMc,
  resetTechnicalBuzzer,
  selectStageEnvelope,
  submitActiveAnswer,
  toggleQuestionKeyReveal,
  triggerTeamBuzz,
  type LccMatchState,
  type LccScreenAnswerSubmission,
} from './engine';
import {
  buildBotDecisionForLccQuestion,
  computeBotRebutanBuzzDelayMs,
  computeFastBotWajibCorrectCount,
} from './lccBotAndOnline';
import {STUDIO_THEME_PALETTES} from './lccStageMath';
import type {LccStageTeamSnapshot} from './lccStageScene';
import {lccStageSfx} from './lccStageSfx';
import {LccEnvelopePickerOverlay} from './LccEnvelopePickerOverlay';
import {LccJuryPauseModal} from './LccJuryPauseModal';
import {LccQuestionInteractiveDeck} from './LccQuestionInteractiveDeck';
import {LccStageViewport} from './LccStageViewport';

export interface LccArenaProps {
  state: LccMatchState;
  childTouchZone?: boolean;
  isOnline?: boolean;
  sfxMuted: boolean;
  reducedMotion: boolean;
  companionSpeakerActive?: boolean;
  onCompanionAudioDispatch?: (
    payload: CompanionAudioTriggerPayload,
  ) => Promise<boolean>;
  onlineMatchActive?: boolean;
  onlineReactionToast?: {
    emoji: string;
    label: string;
    senderName: string;
  } | null;
  onSendOnlineReaction?: (reactionId: ChildSafeReactionId) => void;
  onLocalOnlineAnswer?: (params: {
    questionId: string;
    isCorrect: boolean;
    pointsDelta: number;
    elapsedMs: number;
  }) => void;
  onStateChange: (updater: (prev: LccMatchState) => LccMatchState) => void;
  onToggleSfx: () => void;
  onToggleReducedMotion: () => void;
  onBackToLobby: () => void;
  onFinishEarly: () => void;
}

/**
 * 3-Orientation Broadcast Arena for Panggung Juara Cerdas Cermat 3D!
 * - HP Landscape (`640x360`–`844x390`): 2-Column Sequential Phase Split below 40% 3D Stage
 * - HP Portrait (`360x640`–`390x844`): Vertical Broadcast Stage + Question + Sequential Deck
 * - Laptop & IFP (`>= 1024px`, `childTouchZone`): Grand 42% 3D Stage + Ergonomic Lower Touch Zone
 * - Full USB Keyboard Support (`1–7`, `B`, `Y`/`Enter`, `N`/`Backspace`, `X`, `A/B/C/D`, `P`)
 */
export const LccArena: React.FC<LccArenaProps> = ({
  state,
  childTouchZone = false,
  isOnline = true,
  sfxMuted,
  reducedMotion,
  companionSpeakerActive = false,
  onCompanionAudioDispatch,
  onlineMatchActive = false,
  onlineReactionToast = null,
  onSendOnlineReaction,
  onLocalOnlineAnswer,
  onStateChange,
  onToggleSfx,
  onToggleReducedMotion,
  onBackToLobby,
  onFinishEarly,
}) => {
  const [paused, setPaused] = useState<boolean>(false);
  const [timerPausedByHost, setTimerPausedByHost] = useState<boolean>(false);
  const [celebrationNonce, setCelebrationNonce] = useState<number>(0);
  const [remainingMs, setRemainingMs] = useState<number>(0);
  const [isCompactLandscape, setIsCompactLandscape] = useState<boolean>(false);
  const [botThinkingMessage, setBotThinkingMessage] = useState<string | null>(
    null,
  );
  const lastWholeSecRef = useRef<number>(-1);
  const armedTurnKeyRef = useRef<string | null>(null);
  const hasTickedPositiveRef = useRef<boolean>(false);
  const prevRoundRef = useRef<string>(state.round);
  const isTimerFrozen = paused || timerPausedByHost;

  // Detect HP Landscape short height (`height <= 500 && width > height`)
  useEffect(() => {
    const checkViewport = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      setIsCompactLandscape(w > h && h <= 520);
    };
    checkViewport();
    window.addEventListener('resize', checkViewport);
    return () => window.removeEventListener('resize', checkViewport);
  }, []);

  const theme = STUDIO_THEME_PALETTES[state.config.studioTheme];
  const aq = state.activeQuestion;

  // Unique key for current active question turn (for timer reset & interactive state reset)
  const questionTurnKey = useMemo(() => {
    if (!aq) return 'none';
    return `${aq.round}:${aq.questionNumberInRound}:${aq.question.id}:${aq.answeringTeamId ?? 'open'}:${aq.passCount}:${aq.technicalResetCount}`;
  }, [aq]);

  // Play Broadcast Round Bumper SFX on entering a new round bumper
  useEffect(() => {
    if (
      state.phase === 'round_bumper' ||
      state.phase === 'tiebreaker_intro'
    ) {
      if (prevRoundRef.current !== `${state.round}:${state.phase}`) {
        prevRoundRef.current = `${state.round}:${state.phase}`;
        lccStageSfx.playRoundBumper(state.round);
      }
      if (paused) return;
      const timer = window.setTimeout(() => {
        onStateChange((prev) => advanceFromRoundBumper(prev));
      }, 1750);
      return () => window.clearTimeout(timer);
    }
    return undefined;
  }, [state.phase, state.round, paused, onStateChange]);

  // Fast Bot Wajib Sweep resolver (calibrated to SDK BOT_PROFILES, smooth 1.1s per bot)
  useEffect(() => {
    if (state.phase !== 'fast_bot_wajib' || paused) return;
    const nextPending = state.fastBotWajibSteps.find((s) => !s.completed);
    if (!nextPending) return;

    const timer = window.setTimeout(() => {
      const targetTeam = state.teams.find((t) => t.id === nextPending.teamId);
      const correctCount = computeFastBotWajibCorrectCount({
        difficulty: targetTeam?.botDifficulty ?? state.config.botDifficulty,
        totalQuestions: nextPending.totalQuestions,
        seed: `${state.startedAtMs}-${nextPending.teamId}`,
      });
      lccStageSfx.playLemparanThrow();
      onStateChange((prev) =>
        applyFastBotWajibOutcome(prev, {
          teamId: nextPending.teamId,
          correctCount,
          totalQuestions: nextPending.totalQuestions,
        }),
      );
    }, 1100);

    return () => window.clearTimeout(timer);
  }, [
    state.phase,
    state.fastBotWajibSteps,
    state.teams,
    state.startedAtMs,
    state.config.botDifficulty,
    paused,
    onStateChange,
  ]);

  const activeAnsweringTeamId = aq?.answeringTeamId ?? null;
  const activeAnswerTimerSeconds = aq?.answerTimerSeconds ?? 0;

  // Arm & reset countdown timer strictly once per active answering turn (immune to unrelated aq identity updates)
  useEffect(() => {
    if (
      state.phase !== 'question_active' ||
      !activeAnsweringTeamId ||
      activeAnswerTimerSeconds <= 0
    ) {
      armedTurnKeyRef.current = null;
      hasTickedPositiveRef.current = false;
      lastWholeSecRef.current = -1;
      setRemainingMs(0);
      setTimerPausedByHost(false);
      return;
    }
    if (armedTurnKeyRef.current === questionTurnKey) {
      return;
    }
    armedTurnKeyRef.current = questionTurnKey;
    hasTickedPositiveRef.current = false;
    const totalMs = activeAnswerTimerSeconds * 1000;
    lastWholeSecRef.current = activeAnswerTimerSeconds;
    setRemainingMs(totalMs);
    setTimerPausedByHost(false);
  }, [
    state.phase,
    questionTurnKey,
    activeAnsweringTeamId,
    activeAnswerTimerSeconds,
  ]);

  // Deterministic 100ms countdown tick while a team is actively answering & timer is not frozen
  const timerShouldTick =
    !isTimerFrozen &&
    state.phase === 'question_active' &&
    Boolean(activeAnsweringTeamId) &&
    activeAnswerTimerSeconds > 0;

  useEffect(() => {
    if (!timerShouldTick) {
      return;
    }

    const interval = window.setInterval(() => {
      setRemainingMs((prev) => {
        if (prev <= 0) return 0;
        hasTickedPositiveRef.current = true;
        const next = Math.max(0, prev - 100);
        const wholeSec = Math.ceil(next / 1000);
        if (
          wholeSec !== lastWholeSecRef.current &&
          wholeSec > 0 &&
          wholeSec <= 5
        ) {
          lastWholeSecRef.current = wholeSec;
          lccStageSfx.playCountdownTick(wholeSec <= 3);
        }
        return next;
      });
    }, 100);

    return () => window.clearInterval(interval);
  }, [timerShouldTick]);

  // Auto-submit timeout ONLY after this armed turn has genuinely counted down to 0ms
  const handleTimeoutRef = useRef<() => void>(() => {});
  handleTimeoutRef.current = () => {
    if (!aq || !aq.answeringTeamId || state.phase !== 'question_active') return;
    lccStageSfx.playWrongGentle(
      aq.round === 'rebutan' && state.config.rebutanPenalty < 0,
    );
    onStateChange((prev) =>
      submitActiveAnswer(prev, {isCorrect: false, isTimeout: true}),
    );
  };

  useEffect(() => {
    if (
      !isTimerFrozen &&
      state.phase === 'question_active' &&
      activeAnsweringTeamId &&
      activeAnswerTimerSeconds > 0 &&
      armedTurnKeyRef.current === questionTurnKey &&
      hasTickedPositiveRef.current &&
      remainingMs === 0
    ) {
      hasTickedPositiveRef.current = false;
      armedTurnKeyRef.current = null;
      lastWholeSecRef.current = -1;
      handleTimeoutRef.current();
    }
  }, [
    isTimerFrozen,
    state.phase,
    activeAnsweringTeamId,
    activeAnswerTimerSeconds,
    questionTurnKey,
    remainingMs,
  ]);

  // Action Handlers with synchronized broadcast SFX & confetti
  const handleOpenBuzzer = useCallback(() => {
    lccStageSfx.playMcOpenBuzzer();
    onStateChange((prev) => openBuzzerByMc(prev));
  }, [onStateChange]);

  const handleBuzzTeam = useCallback(
    (teamId: string, timestampMs?: number) => {
      const teamIdx = state.teams.findIndex((t) => t.id === teamId);
      if (teamIdx < 0) return;
      if (
        !state.activeQuestion?.buzzerOpen ||
        state.activeQuestion.answeringTeamId !== null ||
        state.activeQuestion.lockedOutTeamIds.includes(teamId)
      ) {
        return;
      }
      lccStageSfx.playBuzzerPress(teamIdx);
      onStateChange((prev) =>
        triggerTeamBuzz(prev, teamId, timestampMs ?? Date.now()),
      );
    },
    [state.teams, state.activeQuestion, onStateChange],
  );

  const handleResetTechnical = useCallback(() => {
    lccStageSfx.playResetBuzzer();
    onStateChange((prev) => resetTechnicalBuzzer(prev));
  }, [onStateChange]);

  const handleSubmitOutcome = useCallback(
    (isCorrect: boolean) => {
      if (!aq) return;
      if (isCorrect) {
        lccStageSfx.playCorrectReveal();
        setCelebrationNonce((n) => n + 1);
      } else if (aq.round === 'lemparan') {
        lccStageSfx.playLemparanThrow();
      } else {
        lccStageSfx.playWrongGentle(
          aq.round === 'rebutan' && state.config.rebutanPenalty < 0,
        );
      }

      if (
        onlineMatchActive &&
        onLocalOnlineAnswer &&
        aq.answeringTeamId === state.teams[0]?.id
      ) {
        const pointsDelta = isCorrect
          ? aq.currentRewardPoints
          : aq.round === 'rebutan'
            ? state.config.rebutanPenalty
            : 0;
        const elapsedMs =
          aq.answerTimerSeconds > 0
            ? Math.max(250, aq.answerTimerSeconds * 1000 - remainingMs)
            : 1500;
        onLocalOnlineAnswer({
          questionId: aq.question.id,
          isCorrect,
          pointsDelta,
          elapsedMs,
        });
      }

      onStateChange((prev) => submitActiveAnswer(prev, {isCorrect}));
    },
    [
      aq,
      state.config.rebutanPenalty,
      state.teams,
      onlineMatchActive,
      onLocalOnlineAnswer,
      remainingMs,
      onStateChange,
    ],
  );

  const handleSubmitScreenAnswer = useCallback(
    (submission: LccScreenAnswerSubmission) => {
      if (!aq) return;
      const isCorrect = evaluateLccScreenAnswer(aq.question, submission);
      handleSubmitOutcome(isCorrect);
    },
    [aq, handleSubmitOutcome],
  );

  const handleAdvanceFeedback = useCallback(() => {
    onStateChange((prev) => advanceAfterFeedback(prev));
  }, [onStateChange]);

  const handleSelectEnvelope = useCallback(
    (teamId: string, envelopeId: string) => {
      lccStageSfx.playEnvelopeOpen();
      onStateChange((prev) => selectStageEnvelope(prev, teamId, envelopeId));
    },
    [onStateChange],
  );

  const handleAutoAssignEnvelopes = useCallback(() => {
    lccStageSfx.playMcOpenBuzzer();
    onStateChange((prev) => autoAssignRemainingEnvelopes(prev));
  }, [onStateChange]);

  // 1. Auto-Open Buzzer after 500ms when `buzzerOpenMode === 'auto_500ms'`
  useEffect(() => {
    if (
      paused ||
      state.phase !== 'question_active' ||
      !aq ||
      aq.answeringTeamId !== null ||
      aq.buzzerOpen ||
      state.config.buzzerOpenMode !== 'auto_500ms'
    ) {
      return;
    }
    const timer = window.setTimeout(() => {
      handleOpenBuzzer();
    }, 500);
    return () => window.clearTimeout(timer);
  }, [
    paused,
    state.phase,
    aq,
    state.config.buzzerOpenMode,
    handleOpenBuzzer,
  ]);

  // 2. Bot Auto-Pick Envelope during `envelope_select`
  useEffect(() => {
    if (paused || state.phase !== 'envelope_select') return;
    const picker = state.teams[state.envelopePickerTeamIndex];
    if (!picker || !picker.isBot) return;

    const pool =
      state.round === 'wajib'
        ? state.decks.wajibEnvelopes
        : state.decks.lemparanEnvelopes;
    const remaining = pool.filter(
      (e) => !state.claimedEnvelopeIds.includes(e.envelopeId),
    );
    const pick = remaining[0];
    if (!pick) return;

    const timer = window.setTimeout(() => {
      handleSelectEnvelope(picker.id, pick.envelopeId);
    }, 650);
    return () => window.clearTimeout(timer);
  }, [
    paused,
    state.phase,
    state.round,
    state.teams,
    state.envelopePickerTeamIndex,
    state.decks,
    state.claimedEnvelopeIds,
    handleSelectEnvelope,
  ]);

  // 3. Real-Time Bot Buzz Race in Rebutan / Open Lemparan / Tie-Breaker (cleaned up on pause/unmount)
  useEffect(() => {
    if (
      paused ||
      state.phase !== 'question_active' ||
      !aq ||
      !aq.buzzerOpen ||
      aq.answeringTeamId !== null
    ) {
      return;
    }

    const eligibleBots = state.teams.filter(
      (t) =>
        t.isBot &&
        aq.eligibleTeamIds.includes(t.id) &&
        !aq.lockedOutTeamIds.includes(t.id),
    );
    if (eligibleBots.length === 0) return;

    const timerIds: number[] = [];
    for (const bot of eligibleBots) {
      const delayMs = computeBotRebutanBuzzDelayMs({
        difficulty: bot.botDifficulty ?? state.config.botDifficulty,
        question: aq.question,
        seed: `${state.startedAtMs}-${questionTurnKey}-${bot.id}`,
      });
      const id = window.setTimeout(() => {
        handleBuzzTeam(bot.id, Date.now());
      }, delayMs);
      timerIds.push(id);
    }

    return () => {
      for (const id of timerIds) {
        window.clearTimeout(id);
      }
    };
  }, [
    paused,
    state.phase,
    state.teams,
    state.startedAtMs,
    state.config.botDifficulty,
    aq,
    questionTurnKey,
    handleBuzzTeam,
  ]);

  // 4. Real-Time Bot Answering via SDK `scheduleBotDecision` (with guaranteed cancel on pause/unmount!)
  useEffect(() => {
    if (
      isTimerFrozen ||
      state.phase !== 'question_active' ||
      !aq ||
      !aq.answeringTeamId
    ) {
      setBotThinkingMessage(null);
      return;
    }

    const activeTeam = state.teams.find((t) => t.id === aq.answeringTeamId);
    if (!activeTeam || !activeTeam.isBot) {
      setBotThinkingMessage(null);
      return;
    }

    const humanScore = state.teams.find((t) => !t.isBot)?.score ?? 0;
    const decision = buildBotDecisionForLccQuestion({
      question: aq.question,
      difficulty: activeTeam.botDifficulty ?? state.config.botDifficulty,
      roundIndex: aq.questionNumberInRound,
      humanScore,
      botScore: activeTeam.score,
      roundTimeLimitMs:
        aq.answerTimerSeconds > 0 ? aq.answerTimerSeconds * 1000 : 20000,
      seed: `${state.startedAtMs}-${questionTurnKey}-${activeTeam.id}`,
    });

    const cancel = scheduleBotDecision(
      decision,
      {
        onPhaseChange: (step) => {
          setBotThinkingMessage(`${activeTeam.name}: ${step.message}`);
        },
        onAnswer: (resolved) => {
          setBotThinkingMessage(null);
          handleSubmitOutcome(resolved.isCorrect);
        },
      },
      {displayName: activeTeam.name},
    );

    return () => {
      cancel();
      setBotThinkingMessage(null);
    };
  }, [
    isTimerFrozen,
    state.phase,
    state.teams,
    state.startedAtMs,
    state.config.botDifficulty,
    aq,
    questionTurnKey,
    handleSubmitOutcome,
  ]);

  // USB Keyboard / Stage Hotkeys (`1-7`, `B`, `Y`/`Enter`, `N`/`Backspace`, `X`, `A/B/C/D`, `P`)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT')
      ) {
        return;
      }

      const key = e.key.toLowerCase();
      if (key === 'p' || key === 'escape') {
        e.preventDefault();
        setPaused((prev) => !prev);
        return;
      }
      if (
        key === 't' &&
        !paused &&
        state.phase === 'question_active' &&
        aq?.answeringTeamId &&
        aq.answerTimerSeconds > 0
      ) {
        e.preventDefault();
        setTimerPausedByHost((prev) => !prev);
        return;
      }
      if (paused) return;

      if (state.phase === 'round_bumper' || state.phase === 'tiebreaker_intro') {
        if (key === 'enter' || key === ' ') {
          e.preventDefault();
          onStateChange((prev) => advanceFromRoundBumper(prev));
        }
        return;
      }

      if (state.phase === 'question_feedback') {
        if (key === 'enter' || key === ' ') {
          e.preventDefault();
          handleAdvanceFeedback();
        }
        return;
      }

      if (state.phase !== 'question_active' || !aq) return;

      // Buzzer open / Team Buzz 1..7
      if (aq.answeringTeamId === null) {
        if (key === 'b' && !aq.buzzerOpen) {
          e.preventDefault();
          handleOpenBuzzer();
          return;
        }
        if (/^[1-7]$/.test(key) && aq.buzzerOpen) {
          const idx = Number(key) - 1;
          const team = state.teams[idx];
          if (team && !team.isBot) {
            e.preventDefault();
            handleBuzzTeam(team.id, e.timeStamp);
          }
          return;
        }
        return;
      }

      // Block human keyboard answers while a Bot team is actively answering
      const currentAnswering = state.teams.find(
        (t) => t.id === aq.answeringTeamId,
      );
      if (currentAnswering?.isBot) return;

      // Technical Reset [X]
      const canReset =
        aq.round === 'rebutan' ||
        aq.round === 'tiebreaker' ||
        (aq.round === 'lemparan' &&
          aq.isPassedQuestion &&
          state.config.lemparanRule === 'open_rebutan');
      if (key === 'x' && canReset) {
        e.preventDefault();
        handleResetTechnical();
        return;
      }

      // Jury Oral Decisions [Y/Enter] & [N/Backspace]
      if (state.config.answerMethod === 'jury_oral') {
        if (key === 'y' || key === 'enter') {
          e.preventDefault();
          handleSubmitOutcome(true);
        } else if (key === 'n' || key === 'backspace') {
          e.preventDefault();
          handleSubmitOutcome(false);
        }
        return;
      }

      // Quick MCQ A/B/C/D for single-choice screen_click
      if (
        aq.question.tipe === 'pilihan_ganda' &&
        !isMultiSelectMcq(aq.question)
      ) {
        const letterIdx = ['a', 'b', 'c', 'd'].indexOf(key);
        if (letterIdx >= 0 && aq.question.opsi[letterIdx] !== undefined) {
          e.preventDefault();
          handleSubmitScreenAnswer({
            tipe: 'pilihan_ganda',
            selectedOption: aq.question.opsi[letterIdx],
          });
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    paused,
    state.phase,
    state.teams,
    state.config.answerMethod,
    state.config.lemparanRule,
    aq,
    onStateChange,
    handleAdvanceFeedback,
    handleOpenBuzzer,
    handleBuzzTeam,
    handleResetTechnical,
    handleSubmitOutcome,
    handleSubmitScreenAnswer,
  ]);

  // Build 3D Stage Snapshot from Live Match State
  const stageTeams: LccStageTeamSnapshot[] = useMemo(
    () =>
      state.teams.map((t) => ({
        id: t.id,
        slotNumber: t.slotIndex,
        name: t.name,
        score: t.score,
        colorHex: t.accentHex,
        status: t.status,
      })),
    [state.teams],
  );

  const activeTeamIndex = useMemo(() => {
    if (state.phase === 'envelope_select') {
      return state.envelopePickerTeamIndex;
    }
    if (!aq?.answeringTeamId) return null;
    const idx = state.teams.findIndex((t) => t.id === aq.answeringTeamId);
    return idx >= 0 ? idx : null;
  }, [state.phase, state.envelopePickerTeamIndex, aq?.answeringTeamId, state.teams]);

  const answeringTeam = useMemo(() => {
    if (!aq?.answeringTeamId) return null;
    return state.teams.find((t) => t.id === aq.answeringTeamId) ?? null;
  }, [aq?.answeringTeamId, state.teams]);

  const availableEnvelopeLetters = useMemo(() => {
    if (state.phase !== 'envelope_select') return undefined;
    const pool =
      state.round === 'wajib'
        ? state.decks.wajibEnvelopes
        : state.decks.lemparanEnvelopes;
    return pool
      .filter((e) => !state.claimedEnvelopeIds.includes(e.envelopeId))
      .map((e) => e.letter);
  }, [state.phase, state.round, state.decks, state.claimedEnvelopeIds]);

  const canTechnicalReset = Boolean(
    aq &&
      aq.answeringTeamId !== null &&
      (aq.round === 'rebutan' ||
        aq.round === 'tiebreaker' ||
        (aq.round === 'lemparan' &&
          aq.isPassedQuestion &&
          state.config.lemparanRule === 'open_rebutan')),
  );

  const roundMeta = ROUND_DISPLAY_META[state.round];
  const displayRemainingMs =
    state.phase === 'question_active' &&
    activeAnsweringTeamId &&
    activeAnswerTimerSeconds > 0 &&
    armedTurnKeyRef.current !== questionTurnKey
      ? activeAnswerTimerSeconds * 1000
      : remainingMs;
  const remainingSecDisplay = Math.ceil(displayRemainingMs / 1000);
  const timerUrgent =
    Boolean(aq?.answeringTeamId) && remainingSecDisplay > 0 && remainingSecDisplay <= 4;

  // Stage container height adapts cleanly across the 3 orientations
  const stageHeightClass = isCompactLandscape
    ? 'h-[36%] min-h-[124px] max-h-[164px]'
    : 'h-[clamp(146px,25dvh,196px)] lg:h-[34%] lg:min-h-[205px] lg:max-h-[285px]';

  return (
    <div
      data-testid="lcc-arena-root"
      className="relative flex min-h-0 flex-1 flex-col overflow-hidden text-white"
      style={{backgroundColor: theme.backgroundHex}}
    >
      {/* Top Broadcast HUD Bar (36px on HP Landscape, 44px on Portrait/Desktop) */}
      <div
        className={`z-20 flex shrink-0 items-center justify-between gap-2 border-b border-white/10 px-3 ${
          isCompactLandscape ? 'h-9' : 'h-11 sm:px-4'
        }`}
        style={{backgroundColor: 'rgba(6, 13, 28, 0.96)'}}
      >
        <div className="flex min-w-0 items-center gap-2 text-xs font-extrabold">
          <span
            className="truncate whitespace-nowrap"
            style={{color: theme.secondaryGoldHex}}
          >
            {roundMeta.badgeText}
          </span>
          {aq && (
            <>
              <span className="text-slate-500" aria-hidden="true">
                ·
              </span>
              <span className="font-mono whitespace-nowrap tabular-nums text-slate-200">
                Soal {aq.questionNumberInRound}/{aq.totalQuestionsInRound}
              </span>
            </>
          )}
        </div>

        {/* Center Live Countdown Clock + Quick Panitia Pause/Resume */}
        <div className="flex items-center gap-1.5">
          {aq && aq.answeringTeamId && (
            aq.answerTimerSeconds <= 0 ? (
              <div
                data-testid="lcc-timer-readout"
                className="flex items-center gap-1 rounded-lg border border-emerald-400/35 bg-emerald-500/15 px-2.5 py-0.5 text-xs font-extrabold text-emerald-100"
              >
                <Clock className="h-3.5 w-3.5" />
                <span>Santai (∞)</span>
              </div>
            ) : (
              <>
                <div
                  data-testid="lcc-timer-readout"
                  className={`flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border px-2 py-0.5 font-mono text-xs font-black tabular-nums sm:px-2.5 ${
                    timerPausedByHost
                      ? 'border-amber-400/70 bg-amber-500/20 text-[#FDE68A]'
                      : timerUrgent
                        ? 'border-rose-400 bg-rose-600/30 text-rose-100'
                        : 'border-white/15 bg-white/10 text-white'
                  }`}
                >
                  <Clock className="h-3.5 w-3.5 shrink-0" />
                  <span>{remainingSecDisplay} dtk</span>
                  {timerPausedByHost && (
                    <span className="ml-0.5 hidden text-[10px] font-extrabold uppercase sm:inline">
                      · JEDA
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  data-testid="lcc-panitia-timer-pause-btn"
                  onClick={() => setTimerPausedByHost((prev) => !prev)}
                  aria-label={
                    timerPausedByHost
                      ? 'Lanjutkan hitungan timer'
                      : 'Jeda hitungan timer panitia'
                  }
                  title={
                    timerPausedByHost
                      ? 'Lanjutkan Timer [T]'
                      : 'Jeda Timer Panitia [T]'
                  }
                  className={`flex h-7 items-center gap-1 rounded-lg border px-2 text-[11px] font-extrabold transition-colors ${
                    timerPausedByHost
                      ? 'border-emerald-400/60 bg-emerald-500/25 text-emerald-100 hover:bg-emerald-500/35'
                      : 'border-amber-400/45 bg-amber-500/15 text-[#FDE68A] hover:bg-amber-500/25'
                  }`}
                >
                  {timerPausedByHost ? (
                    <>
                      <Play className="h-3 w-3 fill-current" />
                      <span className="hidden sm:inline">Lanjut</span>
                    </>
                  ) : (
                    <>
                      <Pause className="h-3 w-3" />
                      <span className="hidden sm:inline">Jeda Timer</span>
                    </>
                  )}
                </button>
              </>
            )
          )}
        </div>

        {/* Right Utility Controls */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onToggleSfx}
            aria-label={sfxMuted ? 'Aktifkan suara studio' : 'Bisukan suara studio'}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-white/5 text-slate-100 hover:bg-white/15"
          >
            {sfxMuted ? (
              <VolumeX className="h-3.5 w-3.5" />
            ) : (
              <Volume2 className="h-3.5 w-3.5" />
            )}
          </button>
          <button
            type="button"
            onClick={() => setPaused(true)}
            className="flex h-8 items-center gap-1.5 rounded-lg border border-[#F59E0B]/40 bg-[#F59E0B]/15 px-2.5 text-xs font-extrabold text-[#FDE68A] hover:bg-[#F59E0B]/25"
          >
            <Pause className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Jeda / Juri</span>
          </button>
        </div>
      </div>

      {/* Top 3D Broadcast Studio Stage */}
      <div className={`relative w-full shrink-0 border-b border-white/10 ${stageHeightClass}`}>
        <LccStageViewport
          themeId={state.config.studioTheme}
          roundId={state.round}
          phase={state.phase}
          membersPerTeam={state.config.membersPerTeam}
          teams={stageTeams}
          activeTeamIndex={activeTeamIndex}
          winnerTeamIndex={null}
          buzzerOpen={Boolean(aq?.buzzerOpen)}
          reducedMotion={reducedMotion}
          celebrationNonce={celebrationNonce}
          availableEnvelopeLetters={availableEnvelopeLetters}
          wallSubtitle={
            aq
              ? `SOAL ${aq.questionNumberInRound} DARI ${aq.totalQuestionsInRound} · NILAI +${aq.currentRewardPoints}`
              : undefined
          }
          onAdvanceBumper={() =>
            onStateChange((prev) => advanceFromRoundBumper(prev))
          }
        />

        {/* Child-Safe Online Reaction Toast + Quick Reaction Bar (Zero Free-Text Chat) */}
        {onlineMatchActive && onlineReactionToast && (
          <div
            data-testid="lcc-online-reaction-toast"
            className="pointer-events-none absolute top-2 right-2 z-20 flex items-center gap-1.5 rounded-full border border-[#F59E0B]/60 bg-[#081329]/90 px-3 py-1 text-xs font-extrabold text-white shadow-lg"
          >
            <span className="text-base">{onlineReactionToast.emoji}</span>
            <span>
              {onlineReactionToast.senderName}: {onlineReactionToast.label}
            </span>
          </div>
        )}

        {onlineMatchActive && onSendOnlineReaction && (
          <div
            aria-label="Reaksi aman anak"
            className="absolute bottom-1.5 right-2 z-20 flex items-center gap-1 rounded-full border border-white/15 bg-[#060F24]/92 px-1.5 py-1"
          >
            {CHILD_SAFE_REACTIONS.slice(0, 4).map((r) => (
              <button
                key={r.id}
                type="button"
                title={r.label}
                aria-label={`Kirim reaksi ${r.label}`}
                onClick={() => onSendOnlineReaction(r.id)}
                className="flex h-7 w-7 items-center justify-center rounded-full bg-white/10 text-sm transition-transform hover:scale-110 hover:bg-white/20 active:scale-95"
              >
                {r.emoji}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Bottom Interactive Deck (Adapts to Phase & 3 Orientations) */}
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
        {/* ENVELOPE PICKER PHASE */}
        {state.phase === 'envelope_select' && (
          <LccEnvelopePickerOverlay
            state={state}
            onSelectEnvelope={handleSelectEnvelope}
            onAutoAssignAll={handleAutoAssignEnvelopes}
          />
        )}

        {/* FAST BOT WAJIB SWEEP PHASE */}
        {state.phase === 'fast_bot_wajib' && (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 p-4 text-center">
            <p className="text-xs font-extrabold tracking-widest text-[#22D3EE] uppercase">
              SAPUAN CEPAT BABAK WAJIB TIM BOT AI
            </p>
            <p className="text-sm font-bold text-white">
              {state.stageBanner ?? 'Tim Bot sedang menyelesaikan paket Wajib...'}
            </p>
            <div className="flex flex-wrap justify-center gap-2">
              {state.fastBotWajibSteps.map((step) => (
                <div
                  key={step.teamId}
                  className={`rounded-xl border px-3 py-2 text-xs font-bold ${
                    step.completed
                      ? 'border-emerald-400/40 bg-emerald-950/50 text-emerald-100'
                      : 'border-white/15 bg-white/5 text-slate-300'
                  }`}
                >
                  {step.teamName}:{' '}
                  {step.completed
                    ? `${step.correctCount}/${step.totalQuestions} (+${step.pointsEarned})`
                    : 'Menjawab...'}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* QUESTION ACTIVE PHASE — 2-Column Landscape Split vs Stacked Portrait/IFP */}
        {state.phase === 'question_active' && aq && (
          <div
            className={`flex min-h-0 flex-1 overflow-hidden ${
              isCompactLandscape
                ? 'flex-row gap-2.5 p-2.5'
                : 'flex-col gap-2.5 p-3 sm:px-5 sm:py-3.5'
            }`}
          >
            {/* Question Prompt Card (Protected from being crushed by tall decks!) */}
            <div
              data-testid="lcc-question-card"
              className={`flex min-h-0 flex-col overflow-y-auto rounded-2xl border border-white/12 bg-[#0B1730] p-3 sm:p-3.5 ${
                isCompactLandscape
                  ? 'w-[48%] shrink-0'
                  : 'shrink-0 max-h-[42%]'
              }`}
            >
              <div className="mb-1 flex items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2">
                  <span className="text-[11px] font-extrabold tracking-wider text-[#22D3EE] uppercase">
                    Nilai +{aq.currentRewardPoints}
                  </span>
                  {aq.isPassedQuestion && (
                    <span className="text-[11px] font-extrabold text-[#FBBF24]">
                      · Soal Lemparan
                    </span>
                  )}
                  {timerPausedByHost && (
                    <span className="text-[11px] font-extrabold text-amber-300">
                      · Timer Dijeda Panitia
                    </span>
                  )}
                </div>
                <AudioSpeakerButton
                  questionId={aq.question.id}
                  audioType={aq.question.audio_type}
                  audioContent={aq.question.audio_content}
                  enableTts={aq.question.enable_tts}
                  textToSpeak={aq.question.pertanyaan}
                  isOnline={isOnline}
                  muted={sfxMuted}
                  compact
                  companionModeActive={companionSpeakerActive}
                  onCompanionDispatch={onCompanionAudioDispatch}
                />
              </div>

              {state.stageBanner && (
                <p className="mb-1 text-xs font-bold text-[#FDE68A]">
                  {state.stageBanner}
                </p>
              )}

              <div
                className={`flex gap-2.5 ${
                  !isCompactLandscape &&
                  aq.question.visual_type !== 'none' &&
                  aq.question.visual_content
                    ? 'flex-col sm:flex-row sm:items-center sm:justify-between'
                    : 'flex-col'
                }`}
              >
                <div
                  className={`min-w-0 flex-1 font-bold leading-snug text-white ${
                    isCompactLandscape
                      ? 'text-sm'
                      : 'text-base sm:text-lg lg:text-xl'
                  }`}
                >
                  <MathTextRenderer text={aq.question.pertanyaan} />
                </div>

                {aq.question.visual_type !== 'none' &&
                  aq.question.visual_content && (
                    <div className="flex shrink-0 justify-center">
                      <VisualMediaRenderer
                        visualType={aq.question.visual_type}
                        visualContent={aq.question.visual_content}
                        isOnline={isOnline}
                        size="sm"
                      />
                    </div>
                  )}
              </div>
            </div>

            {/* Sequential Interaction Deck (Right 52% on HP Landscape, Flexible Scrollable Lower Zone on Portrait/IFP) */}
            <div
              data-testid="lcc-interaction-deck"
              className={`flex min-h-0 flex-1 flex-col overflow-y-auto ${
                isCompactLandscape
                  ? 'w-[52%]'
                  : 'mx-auto w-full max-w-4xl'
              }`}
            >
              <div className="my-auto flex w-full flex-col gap-2">
              {/* SEQUENTIAL PHASE A: WAITING FOR BUZZ (Rebutan / Open Lemparan / Tie-Breaker) */}
              {aq.answeringTeamId === null ? (
                <div className="flex flex-col gap-2.5">
                  {!aq.buzzerOpen ? (
                    <div className="flex flex-col items-center gap-2 rounded-2xl border border-[#F59E0B]/40 bg-[#1B160B] p-4 text-center">
                      <p className="text-xs font-bold text-[#FDE68A]">
                        MC sedang membacakan soal — bel masih terkunci.
                      </p>
                      <button
                        type="button"
                        onClick={handleOpenBuzzer}
                        className={`flex w-full max-w-sm items-center justify-center gap-2 rounded-2xl bg-[#F59E0B] px-5 font-black text-[#120B01] shadow-xl hover:bg-[#FBBF24] ${
                          childTouchZone ? 'min-h-[76px] text-lg' : 'min-h-[52px] text-sm'
                        }`}
                      >
                        <Bell className="h-5 w-5" />
                        <span>MC Buka Bel Sekarang [B]</span>
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <p className="text-center text-xs font-extrabold tracking-wide text-[#67E8F9] uppercase">
                        Bel Terbuka! Tekan Nomor Tim Tercepat (Keyboard 1–
                        {state.teams.length})
                      </p>
                      <div
                        className={`grid gap-2 ${
                          state.teams.length <= 2
                            ? 'grid-cols-2'
                            : state.teams.length <= 4
                              ? 'grid-cols-2 sm:grid-cols-4'
                              : 'grid-cols-3 sm:grid-cols-4'
                        }`}
                      >
                        {state.teams.map((team) => {
                          const isLocked = aq.lockedOutTeamIds.includes(team.id);
                          const isEligible = aq.eligibleTeamIds.includes(team.id);
                          const isRemoteOnline =
                            state.config.playMode === 'online_match' &&
                            !team.isLocalPlayer &&
                            !team.isBot;
                          const disabled =
                            isLocked || !isEligible || team.isBot || isRemoteOnline;
                          return (
                            <button
                              key={team.id}
                              type="button"
                              disabled={disabled}
                              onClick={(e) =>
                                handleBuzzTeam(team.id, e.timeStamp)
                              }
                              className={`flex flex-col items-center justify-center gap-0.5 rounded-2xl border-2 px-2.5 py-2 text-center font-extrabold shadow-lg transition-transform active:scale-[0.97] ${
                                childTouchZone
                                  ? 'min-h-[76px]'
                                  : isCompactLandscape
                                    ? 'min-h-[46px]'
                                    : 'min-h-[56px]'
                              } ${
                                disabled
                                  ? 'cursor-not-allowed border-white/10 bg-white/5 text-slate-400'
                                  : 'text-white hover:brightness-110'
                              }`}
                              style={
                                disabled
                                  ? undefined
                                  : {
                                      backgroundColor: `${team.accentHex}CC`,
                                      borderColor: team.glowHex,
                                    }
                              }
                            >
                              <span className="flex items-center gap-1 text-xs font-black sm:text-sm">
                                {isLocked && <Lock className="h-3.5 w-3.5" />}
                                {team.isBot && !isLocked && (
                                  <Bot className="h-3.5 w-3.5 text-[#38BDF8]" />
                                )}
                                <span>{team.symbol}</span>
                                <span className="truncate">{team.name}</span>
                              </span>
                              {isLocked ? (
                                <span className="text-[10px] font-semibold text-slate-400">
                                  Terkunci
                                </span>
                              ) : team.isBot ? (
                                <span className="text-[10px] font-semibold text-[#67E8F9]">
                                  Siap Rebut (Bot)
                                </span>
                              ) : isRemoteOnline ? (
                                <span className="text-[10px] font-semibold text-amber-200">
                                  Lawan Online
                                </span>
                              ) : null}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                /* SEQUENTIAL PHASE B: TEAM ANSWERING (Banner + 5-Type Answer Deck / Jury Oral / Bot AI Live Turn) */
                <div className="flex flex-col gap-2">
                  {answeringTeam && (
                    <div
                      className="flex items-center justify-between gap-2 rounded-xl border px-3 py-1.5"
                      style={{
                        backgroundColor: `${answeringTeam.accentHex}26`,
                        borderColor: `${answeringTeam.glowHex}88`,
                      }}
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <span
                          className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-xs font-black text-white"
                          style={{backgroundColor: answeringTeam.accentHex}}
                        >
                          {answeringTeam.slotIndex}
                        </span>
                        <span className="truncate text-xs font-black text-white sm:text-sm">
                          Giliran {answeringTeam.name}
                        </span>
                      </div>
                      <span className="shrink-0 font-mono text-xs font-extrabold tabular-nums text-[#FDE68A]">
                        +{aq.currentRewardPoints} poin
                      </span>
                    </div>
                  )}

                  {answeringTeam?.isBot ? (
                    <div
                      data-testid="lcc-bot-answering-card"
                      className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-[#38BDF8]/40 bg-[#0A1D3B] p-5 text-center"
                    >
                      <div className="flex items-center gap-2 text-sm font-black text-[#67E8F9]">
                        <Bot className="h-5 w-5 animate-pulse" />
                        <span>{answeringTeam.name} sedang menjawab di podium...</span>
                      </div>
                      <p className="text-xs font-semibold text-slate-300">
                        {botThinkingMessage ??
                          'Membaca soal dan menyiapkan jawaban terbaik...'}
                      </p>
                    </div>
                  ) : (
                    <LccQuestionInteractiveDeck
                      question={aq.question}
                      questionInstanceKey={questionTurnKey}
                      answerMethod={state.config.answerMethod}
                      keyRevealed={aq.keyRevealed}
                      canTechnicalReset={canTechnicalReset}
                      childTouchZone={childTouchZone}
                      compactLandscape={isCompactLandscape}
                      onSubmitScreenAnswer={handleSubmitScreenAnswer}
                      onJuryDecision={handleSubmitOutcome}
                      onToggleKeyReveal={() =>
                        onStateChange((prev) => toggleQuestionKeyReveal(prev))
                      }
                      onResetTechnicalBuzzer={handleResetTechnical}
                    />
                  )}
                </div>
              )}
              </div>
            </div>
          </div>
        )}

        {/* QUESTION FEEDBACK PHASE */}
        {state.phase === 'question_feedback' && state.lastFeedback && (
          <div className="flex min-h-0 flex-1 flex-col items-center justify-center overflow-y-auto p-3.5 sm:p-5">
            <div
              className={`w-full max-w-3xl space-y-3 rounded-2xl border-2 p-4 sm:p-5 ${
                state.lastFeedback.outcome === 'correct'
                  ? 'border-emerald-400/60 bg-emerald-950/65'
                  : 'border-[#F59E0B]/50 bg-[#121D35]'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-lg font-black text-white sm:text-xl">
                    {state.lastFeedback.headline}
                  </h2>
                  <p className="mt-0.5 text-xs font-medium text-slate-200 sm:text-sm">
                    {state.lastFeedback.subtext}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleAdvanceFeedback}
                  className="flex min-h-[46px] items-center gap-2 rounded-xl bg-[#22D3EE] px-5 text-sm font-black text-[#051020] hover:bg-[#67E8F9]"
                >
                  <span>Lanjut</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>

              <div className="rounded-xl border border-white/10 bg-[#071124]/80 p-3 text-xs sm:text-sm">
                <p className="font-extrabold text-[#67E8F9]">
                  Kunci Jawaban:{' '}
                  <span className="text-white">
                    <MathTextRenderer
                      text={state.lastFeedback.correctAnswerSummary}
                    />
                  </span>
                </p>
                <p className="mt-1.5 leading-relaxed text-slate-200">
                  <MathTextRenderer text={state.lastFeedback.explanation} />
                </p>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Pause & Official Jury Score Correction Modal */}
      {paused && (
        <LccJuryPauseModal
          state={state}
          sfxMuted={sfxMuted}
          reducedMotion={reducedMotion}
          onResume={() => setPaused(false)}
          onApplyJuryCorrection={(input) =>
            onStateChange((prev) => applyJuryScoreCorrection(prev, input))
          }
          onToggleSfx={onToggleSfx}
          onToggleReducedMotion={onToggleReducedMotion}
          onBackToLobby={() => {
            setPaused(false);
            onBackToLobby();
          }}
          onFinishEarly={() => {
            setPaused(false);
            onFinishEarly();
          }}
        />
      )}
    </div>
  );
};
