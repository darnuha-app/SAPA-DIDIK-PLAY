import {
  isMultiSelectMcq,
  recordToUniversalItem,
  type AudioType,
  type EducationPhase,
  type QuestionItemRecord,
  type QuestionPackRecord,
  type SessionScoreRecord,
  type SessionWinnerSide,
  type VisualType,
} from '../../sdk';

export const TUG_GAME_ID = 'tug_of_war' as const;
export const WRONG_LOCK_DURATION_MS = 2000;
export const CORRECT_ADVANCE_DELAY_MS = 1100;
export const TIMEOUT_ADVANCE_DELAY_MS = 1500;
export const EXTEND_TIMER_STEP_MS = 10_000;
export const MAX_TIMER_MS = 99_000;
export const MAX_TEAM_NAME_LENGTH = 16;

export type TeamSide = 'left' | 'right';
export type TeamSize = 3 | 4 | 5 | 6 | 7;
export type TargetSteps = 3 | 5 | 7;
export type DifficultyFilter = 'pack' | 'mudah' | 'sedang' | 'menantang';
export type TurnMode = 'alternating' | 'buzz' | 'teacher_select';
export type TimerSeconds = 0 | 10 | 15 | 20;

export type TugPhase =
  | 'lobby'
  | 'awaiting_teacher_pick'
  | 'playing'
  | 'feedback_lock'
  | 'review_explanation'
  | 'paused'
  | 'pack_exhausted'
  | 'finished';

export type ResumableTugPhase =
  | 'awaiting_teacher_pick'
  | 'playing'
  | 'feedback_lock'
  | 'review_explanation';

export interface TugQuestionOption {
  letter: string;
  label: string;
  value: string;
}

export interface TugQuestion {
  id: string;
  tipe: 'pilihan_ganda' | 'boolean';
  pertanyaan: string;
  options: TugQuestionOption[];
  correctValue: string;
  visualType: VisualType;
  visualContent: string;
  audioType: AudioType;
  audioContent: string;
  enableTts: boolean;
  pembahasan: string;
  difficulty?: string;
}

export interface TugConfig {
  teamSize: TeamSize;
  leftTeamName: string;
  rightTeamName: string;
  targetSteps: TargetSteps;
  difficulty: DifficultyFilter;
  turnMode: TurnMode;
  /** 0 = Nonaktif, otherwise 10 | 15 | 20 seconds per question */
  timerSeconds: TimerSeconds;
  /** Show neutral corrective feedback + KaTeX explanation after wrong answer or timeout */
  showExplanation: boolean;
}

export interface TugAnswerOutcome {
  isCorrect: boolean;
  isTimeout?: boolean;
  team: TeamSide;
  selectedValue: string;
  correctValue: string;
  feedbackText: string;
}

export interface TugStats {
  correctCount: number;
  incorrectCount: number;
  timeoutCount: number;
  leftCorrect: number;
  rightCorrect: number;
  questionsAnswered: number;
}

export interface TugGameState {
  phase: TugPhase;
  phaseBeforePause: ResumableTugPhase | null;
  config: TugConfig;
  /** Tug rope position: negative favors Left Team (-T), positive favors Right Team (+T), 0 is center */
  position: number;
  activeTeam: TeamSide;
  /** Current spotlighted participant slot number (1..teamSize) per team */
  activePlayerByTeam: {
    left: number;
    right: number;
  };
  /** Remaining question timer in milliseconds (null when timer is Nonaktif) */
  timerRemainingMs: number | null;
  questions: TugQuestion[];
  currentQuestionIndex: number;
  questionLocked: boolean;
  lastOutcome: TugAnswerOutcome | null;
  stats: TugStats;
  winner: SessionWinnerSide | null;
  startedAtMs: number;
  pausedAtMs: number | null;
  accumulatedPauseMs: number;
  elapsedMs: number;
}

export interface SubmitAnswerResult {
  nextState: TugGameState;
  accepted: boolean;
  isCorrect: boolean;
  reachedTarget: boolean;
}

export const DEFAULT_TUG_CONFIG: TugConfig = {
  teamSize: 4,
  leftTeamName: 'Tim Merah',
  rightTeamName: 'Tim Biru',
  targetSteps: 5,
  difficulty: 'pack',
  turnMode: 'alternating',
  timerSeconds: 0,
  showExplanation: false,
};

/** Default Lobby configuration (Tahap 2C): Tampilkan Pembahasan ON by default */
export const DEFAULT_LOBBY_TUG_CONFIG: TugConfig = {
  ...DEFAULT_TUG_CONFIG,
  showExplanation: true,
};

const OPTION_LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];

/**
 * Blueprint 4.0 recommendation: Fase A defaults to Nonaktif (0s) so early-grade
 * students are never pressured by a clock; Fase B-F recommends 15s (optional).
 */
export function getRecommendedTimerForPhase(
  phase?: EducationPhase | null,
): TimerSeconds {
  if (!phase || phase === 'A') {
    return 0;
  }
  return 15;
}

export function sanitizeTeamName(raw: string, fallback: string): string {
  const cleaned = raw.replace(/\s+/g, ' ').trim();
  if (!cleaned) return fallback;
  return cleaned.slice(0, MAX_TEAM_NAME_LENGTH);
}

export function sanitizeTugConfig(raw: Partial<TugConfig>): TugConfig {
  const validSizes: readonly TeamSize[] = [3, 4, 5, 6, 7];
  const validTargets: readonly TargetSteps[] = [3, 5, 7];
  const validDiffs: readonly DifficultyFilter[] = [
    'pack',
    'mudah',
    'sedang',
    'menantang',
  ];
  const validModes: readonly TurnMode[] = [
    'alternating',
    'buzz',
    'teacher_select',
  ];
  const validTimers: readonly TimerSeconds[] = [0, 10, 15, 20];

  const teamSize = validSizes.includes(raw.teamSize as TeamSize)
    ? (raw.teamSize as TeamSize)
    : DEFAULT_TUG_CONFIG.teamSize;

  const targetSteps = validTargets.includes(raw.targetSteps as TargetSteps)
    ? (raw.targetSteps as TargetSteps)
    : DEFAULT_TUG_CONFIG.targetSteps;

  const difficulty = validDiffs.includes(raw.difficulty as DifficultyFilter)
    ? (raw.difficulty as DifficultyFilter)
    : DEFAULT_TUG_CONFIG.difficulty;

  const turnMode = validModes.includes(raw.turnMode as TurnMode)
    ? (raw.turnMode as TurnMode)
    : DEFAULT_TUG_CONFIG.turnMode;

  const timerSeconds = validTimers.includes(raw.timerSeconds as TimerSeconds)
    ? (raw.timerSeconds as TimerSeconds)
    : DEFAULT_TUG_CONFIG.timerSeconds;

  const showExplanation =
    typeof raw.showExplanation === 'boolean'
      ? raw.showExplanation
      : DEFAULT_TUG_CONFIG.showExplanation;

  return {
    teamSize,
    leftTeamName: sanitizeTeamName(
      raw.leftTeamName ?? '',
      DEFAULT_TUG_CONFIG.leftTeamName,
    ),
    rightTeamName: sanitizeTeamName(
      raw.rightTeamName ?? '',
      DEFAULT_TUG_CONFIG.rightTeamName,
    ),
    targetSteps,
    difficulty,
    turnMode,
    timerSeconds,
    showExplanation,
  };
}

function normalizeDifficultyTag(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const lower = raw.trim().toLowerCase();
  if (!lower) return undefined;
  if (lower.includes('mudah') || lower === 'easy') return 'mudah';
  if (lower.includes('sedang') || lower === 'medium') return 'sedang';
  if (
    lower.includes('sulit') ||
    lower.includes('menantang') ||
    lower === 'hard'
  ) {
    return 'menantang';
  }
  return undefined;
}

/**
 * Counts Pilihan Ganda Kompleks (multi-centang `kunci_ganda`) records that are safely skipped
 * by single-choice games like Tarik Tambang Edukasi.
 */
export function countSkippedMultiSelectQuestions(
  records: readonly QuestionItemRecord[],
): number {
  let skipped = 0;
  for (const record of records) {
    if (record.questionType !== 'pilihan_ganda') continue;
    const universal = recordToUniversalItem(record);
    if (isMultiSelectMcq(universal)) {
      skipped += 1;
    }
  }
  return skipped;
}

/**
 * Extracts ONLY single-choice `pilihan_ganda` and `boolean` questions from Universal Question Schema records.
 * Safely skips PG Kompleks (`isMultiSelectMcq`) items so they are NEVER misread as single-choice MCQ.
 * Applies difficulty filtering when metadata exists, falling back gracefully to full pack order.
 */
export function extractPlayableQuestions(
  records: QuestionItemRecord[],
  difficulty: DifficultyFilter = 'pack',
): TugQuestion[] {
  const playable: TugQuestion[] = [];

  for (const record of records) {
    if (
      record.questionType !== 'pilihan_ganda' &&
      record.questionType !== 'boolean'
    ) {
      continue;
    }

    const universal = recordToUniversalItem(record);
    if (isMultiSelectMcq(universal)) {
      continue;
    }

    const diffTag = normalizeDifficultyTag(
      record.payload?.difficulty ?? record.payload?.tingkat_kesulitan,
    );

    if (universal.tipe === 'pilihan_ganda') {
      const cleanOpts = universal.opsi
        .map((opt) => opt.trim())
        .filter((opt) => opt.length > 0);
      if (cleanOpts.length < 2) continue;

      playable.push({
        id: universal.id,
        tipe: 'pilihan_ganda',
        pertanyaan: universal.pertanyaan,
        options: cleanOpts.map((opt, idx) => ({
          letter: OPTION_LETTERS[idx] ?? String(idx + 1),
          label: opt,
          value: opt,
        })),
        correctValue: universal.kunci.trim(),
        visualType: universal.visual_type,
        visualContent: universal.visual_content,
        audioType: universal.audio_type,
        audioContent: universal.audio_content,
        enableTts: universal.enable_tts,
        pembahasan: universal.pembahasan,
        difficulty: diffTag,
      });
    } else if (universal.tipe === 'boolean') {
      const trueLabel = universal.label_benar.trim() || 'Benar';
      const falseLabel = universal.label_salah.trim() || 'Salah';
      playable.push({
        id: universal.id,
        tipe: 'boolean',
        pertanyaan: universal.pertanyaan,
        options: [
          {letter: 'A', label: trueLabel, value: trueLabel},
          {letter: 'B', label: falseLabel, value: falseLabel},
        ],
        correctValue: universal.kunci.trim(),
        visualType: universal.visual_type,
        visualContent: universal.visual_content,
        audioType: universal.audio_type,
        audioContent: universal.audio_content,
        enableTts: universal.enable_tts,
        pembahasan: universal.pembahasan,
        difficulty: diffTag,
      });
    }
  }

  if (difficulty === 'pack' || playable.length === 0) {
    return playable;
  }

  const matched = playable.filter((q) => q.difficulty === difficulty);
  return matched.length > 0 ? matched : playable;
}

export function getOppositeTeam(team: TeamSide): TeamSide {
  return team === 'left' ? 'right' : 'left';
}

function getInitialTimerMs(config: TugConfig): number | null {
  return config.timerSeconds > 0 ? config.timerSeconds * 1000 : null;
}

function nextSlotNumber(current: number, teamSize: TeamSize): number {
  return (current % teamSize) + 1;
}

function rotateSpotlightAfterTurn(
  state: TugGameState,
  actedTeam: TeamSide | 'both',
): {left: number; right: number} {
  const {left, right} = state.activePlayerByTeam;
  const size = state.config.teamSize;
  if (actedTeam === 'both') {
    return {
      left: nextSlotNumber(left, size),
      right: nextSlotNumber(right, size),
    };
  }
  return {
    left: actedTeam === 'left' ? nextSlotNumber(left, size) : left,
    right: actedTeam === 'right' ? nextSlotNumber(right, size) : right,
  };
}

export function computeElapsedMs(state: TugGameState, nowMs: number): number {
  if (state.phase === 'finished') {
    return state.elapsedMs;
  }
  const effectiveNow =
    state.phase === 'paused' && state.pausedAtMs !== null
      ? state.pausedAtMs
      : nowMs;
  return Math.max(0, effectiveNow - state.startedAtMs - state.accumulatedPauseMs);
}

/**
 * Pure normalized rope ratio in [-1, +1] so Top HUD scale and Green Field ribbon
 * ALWAYS align mathematically 1-to-1 regardless of screen resolution.
 */
export function computeRopeNormalizedRatio(
  position: number,
  targetSteps: TargetSteps,
): number {
  if (targetSteps <= 0) return 0;
  const clamped = Math.max(-targetSteps, Math.min(targetSteps, position));
  return clamped / targetSteps;
}

export function determineWinnerFromPosition(position: number): SessionWinnerSide {
  if (position < 0) return 'left';
  if (position > 0) return 'right';
  return 'draw';
}

export function createInitialTugState(
  rawConfig: Partial<TugConfig>,
  questions: TugQuestion[],
  nowMs: number = Date.now(),
): TugGameState {
  const config = sanitizeTugConfig(rawConfig);
  const needsTeacherPick = config.turnMode === 'teacher_select';
  return {
    phase: needsTeacherPick ? 'awaiting_teacher_pick' : 'playing',
    phaseBeforePause: null,
    config,
    position: 0,
    activeTeam: 'left',
    activePlayerByTeam: {left: 1, right: 1},
    timerRemainingMs: getInitialTimerMs(config),
    questions: [...questions],
    currentQuestionIndex: 0,
    questionLocked: needsTeacherPick,
    lastOutcome: null,
    stats: {
      correctCount: 0,
      incorrectCount: 0,
      timeoutCount: 0,
      leftCorrect: 0,
      rightCorrect: 0,
      questionsAnswered: 0,
    },
    winner: null,
    startedAtMs: nowMs,
    pausedAtMs: null,
    accumulatedPauseMs: 0,
    elapsedMs: 0,
  };
}

/**
 * Mode Guru Memilih (`teacher_select`): teacher picks which team answers the current question.
 * Unlocks input and starts the question timer cleanly.
 */
export function selectTeacherTurnTeam(
  state: TugGameState,
  side: TeamSide,
): TugGameState {
  if (state.phase !== 'awaiting_teacher_pick') {
    return state;
  }
  return {
    ...state,
    phase: 'playing',
    activeTeam: side,
    questionLocked: false,
    timerRemainingMs: getInitialTimerMs(state.config),
    lastOutcome: null,
  };
}

/**
 * Manual teacher spotlight controls: skip or select participant slot 1..teamSize
 * without claiming attendance tracking.
 */
export function advanceTeamSpotlight(
  state: TugGameState,
  side: TeamSide,
): TugGameState {
  const current = state.activePlayerByTeam[side];
  return {
    ...state,
    activePlayerByTeam: {
      ...state.activePlayerByTeam,
      [side]: nextSlotNumber(current, state.config.teamSize),
    },
  };
}

export function selectTeamSpotlight(
  state: TugGameState,
  side: TeamSide,
  playerNumber: number,
): TugGameState {
  const clamped = Math.max(
    1,
    Math.min(state.config.teamSize, Math.round(playerNumber)),
  );
  return {
    ...state,
    activePlayerByTeam: {
      ...state.activePlayerByTeam,
      [side]: clamped,
    },
  };
}

/**
 * Deterministic answer submission with strict first-input lock & timer boundary guard:
 * - Rejects if locked, paused, awaiting teacher pick, or timer already <= 0.
 * - Supports `alternating`, `buzz` (explicit answeringTeam), and `teacher_select`.
 * - Correct: shifts rope 1 step toward answering team; ends immediately if |position| === targetSteps.
 * - Wrong: NEVER shifts rope, NEVER rewards opponent; locks input for 2s Stumble feedback.
 */
export function submitTugAnswer(
  state: TugGameState,
  selectedValue: string,
  nowMs: number = Date.now(),
  answeringTeam?: TeamSide,
): SubmitAnswerResult {
  if (state.phase !== 'playing' || state.questionLocked) {
    return {
      nextState: state,
      accepted: false,
      isCorrect: false,
      reachedTarget: false,
    };
  }

  // Deterministic timer boundary: answers are ONLY accepted strictly before timeout (remaining > 0)
  if (
    state.config.timerSeconds > 0 &&
    state.timerRemainingMs !== null &&
    state.timerRemainingMs <= 0
  ) {
    return {
      nextState: state,
      accepted: false,
      isCorrect: false,
      reachedTarget: false,
    };
  }

  const currentQuestion = state.questions[state.currentQuestionIndex];
  if (!currentQuestion) {
    return {
      nextState: {...state, phase: 'pack_exhausted', questionLocked: true},
      accepted: false,
      isCorrect: false,
      reachedTarget: false,
    };
  }

  const effectiveTeam: TeamSide =
    state.config.turnMode === 'buzz'
      ? (answeringTeam ?? state.activeTeam)
      : state.activeTeam;

  const isCorrect = selectedValue.trim() === currentQuestion.correctValue.trim();
  const teamName =
    effectiveTeam === 'left'
      ? state.config.leftTeamName
      : state.config.rightTeamName;

  if (isCorrect) {
    const delta = effectiveTeam === 'left' ? -1 : 1;
    const nextPosition = Math.max(
      -state.config.targetSteps,
      Math.min(state.config.targetSteps, state.position + delta),
    );
    const reachedTarget = Math.abs(nextPosition) >= state.config.targetSteps;

    const nextStats: TugStats = {
      ...state.stats,
      correctCount: state.stats.correctCount + 1,
      leftCorrect:
        effectiveTeam === 'left'
          ? state.stats.leftCorrect + 1
          : state.stats.leftCorrect,
      rightCorrect:
        effectiveTeam === 'right'
          ? state.stats.rightCorrect + 1
          : state.stats.rightCorrect,
      questionsAnswered: state.stats.questionsAnswered + 1,
    };

    const outcome: TugAnswerOutcome = {
      isCorrect: true,
      team: effectiveTeam,
      selectedValue,
      correctValue: currentQuestion.correctValue,
      feedbackText: `Hebat! ${teamName} menarik tali 1 langkah!`,
    };

    if (reachedTarget) {
      const winner: SessionWinnerSide =
        nextPosition <= -state.config.targetSteps ? 'left' : 'right';
      return {
        accepted: true,
        isCorrect: true,
        reachedTarget: true,
        nextState: {
          ...state,
          phase: 'finished',
          activeTeam: effectiveTeam,
          position: nextPosition,
          questionLocked: true,
          lastOutcome: outcome,
          stats: nextStats,
          winner,
          elapsedMs: computeElapsedMs(state, nowMs),
        },
      };
    }

    return {
      accepted: true,
      isCorrect: true,
      reachedTarget: false,
      nextState: {
        ...state,
        phase: 'feedback_lock',
        activeTeam: effectiveTeam,
        position: nextPosition,
        questionLocked: true,
        lastOutcome: outcome,
        stats: nextStats,
      },
    };
  }

  // WRONG ANSWER: Active/answering team loses grip — rope gets pulled 1 step toward opponent
  const pullDelta = effectiveTeam === 'left' ? 1 : -1;
  const nextPosition = Math.max(
    -state.config.targetSteps,
    Math.min(state.config.targetSteps, state.position + pullDelta),
  );
  const reachedTarget = Math.abs(nextPosition) >= state.config.targetSteps;
  const oppTeam = getOppositeTeam(effectiveTeam);
  const oppName =
    oppTeam === 'left'
      ? state.config.leftTeamName
      : state.config.rightTeamName;

  const nextStats: TugStats = {
    ...state.stats,
    incorrectCount: state.stats.incorrectCount + 1,
    questionsAnswered: state.stats.questionsAnswered + 1,
  };

  const outcome: TugAnswerOutcome = {
    isCorrect: false,
    team: effectiveTeam,
    selectedValue,
    correctValue: currentQuestion.correctValue,
    feedbackText: `Belum tepat untuk ${teamName}! ${oppName} menarik tali 1 langkah.`,
  };

  if (reachedTarget) {
    const winner: SessionWinnerSide =
      nextPosition <= -state.config.targetSteps ? 'left' : 'right';
    return {
      accepted: true,
      isCorrect: false,
      reachedTarget: true,
      nextState: {
        ...state,
        phase: 'finished',
        activeTeam: effectiveTeam,
        position: nextPosition,
        questionLocked: true,
        lastOutcome: outcome,
        stats: nextStats,
        winner,
        elapsedMs: computeElapsedMs(state, nowMs),
      },
    };
  }

  return {
    accepted: true,
    isCorrect: false,
    reachedTarget: false,
    nextState: {
      ...state,
      phase: 'feedback_lock',
      activeTeam: effectiveTeam,
      position: nextPosition,
      questionLocked: true,
      lastOutcome: outcome,
      stats: nextStats,
    },
  };
}

/**
 * Deterministic timeout handler when question timer hits 0:
 * - Records timeout_count + 1.
 * - In alternating / teacher_select modes, active team loses grip so rope pulls 1 step toward opponent
 *   (triggering victory if ±targetSteps is reached).
 * - In buzz mode (shared question, nobody buzzed), rope stays neutral.
 * - Opens corrective explanation immediately if showExplanation is enabled,
 *   otherwise enters brief feedback_lock before advancing.
 */
export function handleQuestionTimeout(
  state: TugGameState,
  nowMs: number = Date.now(),
): TugGameState {
  if (state.phase !== 'playing' || state.questionLocked) {
    return state;
  }

  const currentQuestion = state.questions[state.currentQuestionIndex];
  if (!currentQuestion) {
    return {...state, phase: 'pack_exhausted', questionLocked: true};
  }

  const isBuzzTimeout = state.config.turnMode === 'buzz';
  const pullDelta = isBuzzTimeout ? 0 : state.activeTeam === 'left' ? 1 : -1;
  const nextPosition = Math.max(
    -state.config.targetSteps,
    Math.min(state.config.targetSteps, state.position + pullDelta),
  );
  const reachedTarget =
    !isBuzzTimeout && Math.abs(nextPosition) >= state.config.targetSteps;

  const activeTeamName =
    state.activeTeam === 'left'
      ? state.config.leftTeamName
      : state.config.rightTeamName;
  const oppTeam = getOppositeTeam(state.activeTeam);
  const oppTeamName =
    oppTeam === 'left'
      ? state.config.leftTeamName
      : state.config.rightTeamName;

  const nextStats: TugStats = {
    ...state.stats,
    timeoutCount: state.stats.timeoutCount + 1,
    questionsAnswered: state.stats.questionsAnswered + 1,
  };

  const outcome: TugAnswerOutcome = {
    isCorrect: false,
    isTimeout: true,
    team: state.activeTeam,
    selectedValue: '',
    correctValue: currentQuestion.correctValue,
    feedbackText: isBuzzTimeout
      ? 'Waktu habis! Belum ada regu yang menekan, tali tetap di posisi semula.'
      : `Waktu habis untuk ${activeTeamName}! ${oppTeamName} menarik tali 1 langkah.`,
  };

  if (reachedTarget) {
    const winner: SessionWinnerSide =
      nextPosition <= -state.config.targetSteps ? 'left' : 'right';
    return {
      ...state,
      phase: 'finished',
      position: nextPosition,
      timerRemainingMs: 0,
      questionLocked: true,
      lastOutcome: outcome,
      stats: nextStats,
      winner,
      elapsedMs: computeElapsedMs(state, nowMs),
    };
  }

  return {
    ...state,
    phase: state.config.showExplanation ? 'review_explanation' : 'feedback_lock',
    position: nextPosition,
    timerRemainingMs: 0,
    questionLocked: true,
    lastOutcome: outcome,
    stats: nextStats,
  };
}

/**
 * Pure deterministic timer tick. Only advances while `phase === 'playing'` and unlocked.
 */
export function tickTugTimer(
  state: TugGameState,
  deltaMs: number,
  nowMs: number = Date.now(),
): TugGameState {
  if (
    state.phase !== 'playing' ||
    state.questionLocked ||
    state.config.timerSeconds <= 0 ||
    state.timerRemainingMs === null ||
    deltaMs <= 0
  ) {
    return state;
  }

  const nextRemaining = Math.max(0, state.timerRemainingMs - deltaMs);
  if (nextRemaining <= 0) {
    return handleQuestionTimeout({...state, timerRemainingMs: 0}, nowMs);
  }

  return {
    ...state,
    timerRemainingMs: nextRemaining,
  };
}

/**
 * Teacher action: extends remaining timer by +10 seconds (capped safely at 99s).
 */
export function extendTugTimer(
  state: TugGameState,
  extraMs: number = EXTEND_TIMER_STEP_MS,
): TugGameState {
  if (state.config.timerSeconds <= 0 || state.timerRemainingMs === null) {
    return state;
  }
  if (
    state.phase !== 'playing' &&
    state.phase !== 'paused' &&
    state.phase !== 'awaiting_teacher_pick'
  ) {
    return state;
  }
  return {
    ...state,
    timerRemainingMs: Math.min(MAX_TIMER_MS, state.timerRemainingMs + extraMs),
  };
}

/**
 * Mid-match toggle for "Tampilkan Pembahasan" without resetting game state.
 */
export function toggleShowExplanation(state: TugGameState): TugGameState {
  return {
    ...state,
    config: {
      ...state.config,
      showExplanation: !state.config.showExplanation,
    },
  };
}

function advanceToNextQuestionCore(
  state: TugGameState,
  actedTeam: TeamSide | 'both',
): TugGameState {
  const nextPlayers = rotateSpotlightAfterTurn(state, actedTeam);
  const nextTeam =
    state.config.turnMode === 'alternating'
      ? getOppositeTeam(state.activeTeam)
      : state.activeTeam;
  const nextIndex = state.currentQuestionIndex + 1;
  const freshTimer = getInitialTimerMs(state.config);

  if (nextIndex >= state.questions.length) {
    return {
      ...state,
      phase: 'pack_exhausted',
      activeTeam: nextTeam,
      activePlayerByTeam: nextPlayers,
      timerRemainingMs: freshTimer,
      questionLocked: true,
      lastOutcome: null,
    };
  }

  const needsTeacherPick = state.config.turnMode === 'teacher_select';

  return {
    ...state,
    phase: needsTeacherPick ? 'awaiting_teacher_pick' : 'playing',
    activeTeam: nextTeam,
    activePlayerByTeam: nextPlayers,
    timerRemainingMs: freshTimer,
    currentQuestionIndex: nextIndex,
    questionLocked: needsTeacherPick,
    lastOutcome: null,
  };
}

/**
 * Advances after the feedback lock (Pulling / Stumble / Timeout):
 * - On wrong answer (or timeout) with `showExplanation === true`, enters `review_explanation`
 *   so teacher & class can read the neutral KaTeX explanation before moving on.
 * - Otherwise advances directly to the next question & rotates student spotlight.
 */
export function advanceAfterFeedback(state: TugGameState): TugGameState {
  if (state.phase !== 'feedback_lock') {
    return state;
  }

  if (
    state.config.showExplanation &&
    state.lastOutcome &&
    (!state.lastOutcome.isCorrect || state.lastOutcome.isTimeout)
  ) {
    return {
      ...state,
      phase: 'review_explanation',
      questionLocked: true,
    };
  }

  const actedTeam: TeamSide | 'both' =
    state.config.turnMode === 'buzz' && state.lastOutcome?.isTimeout
      ? 'both'
      : (state.lastOutcome?.team ?? state.activeTeam);

  return advanceToNextQuestionCore(state, actedTeam);
}

/**
 * Teacher clicks "Lanjut ke Soal Berikutnya" from the neutral corrective explanation card.
 */
export function advanceFromExplanation(state: TugGameState): TugGameState {
  if (state.phase !== 'review_explanation') {
    return state;
  }

  const actedTeam: TeamSide | 'both' =
    state.config.turnMode === 'buzz' && state.lastOutcome?.isTimeout
      ? 'both'
      : (state.lastOutcome?.team ?? state.activeTeam);

  return advanceToNextQuestionCore(state, actedTeam);
}

/**
 * Teacher action "Lanjut / Lewati":
 * - In `feedback_lock`: advances immediately (to explanation if wrong+enabled, else next question).
 * - In `review_explanation`: advances immediately to next question.
 * - In `playing` or `awaiting_teacher_pick`: marks skipped (`timeoutCount + 1`) and advances.
 */
export function skipOrAdvanceQuestion(state: TugGameState): TugGameState {
  if (state.phase === 'feedback_lock') {
    return advanceAfterFeedback(state);
  }
  if (state.phase === 'review_explanation') {
    return advanceFromExplanation(state);
  }
  if (state.phase !== 'playing' && state.phase !== 'awaiting_teacher_pick') {
    return state;
  }

  const nextStats: TugStats = {
    ...state.stats,
    timeoutCount: state.stats.timeoutCount + 1,
  };

  const actedTeam: TeamSide | 'both' =
    state.config.turnMode === 'buzz' ? 'both' : state.activeTeam;

  return advanceToNextQuestionCore({...state, stats: nextStats}, actedTeam);
}

export function togglePauseTug(
  state: TugGameState,
  nowMs: number = Date.now(),
): TugGameState {
  if (
    state.phase === 'playing' ||
    state.phase === 'feedback_lock' ||
    state.phase === 'awaiting_teacher_pick' ||
    state.phase === 'review_explanation'
  ) {
    return {
      ...state,
      phase: 'paused',
      phaseBeforePause: state.phase,
      pausedAtMs: nowMs,
    };
  }

  if (state.phase === 'paused') {
    const pausedDelta =
      state.pausedAtMs !== null ? Math.max(0, nowMs - state.pausedAtMs) : 0;
    return {
      ...state,
      phase: state.phaseBeforePause ?? 'playing',
      phaseBeforePause: null,
      pausedAtMs: null,
      accumulatedPauseMs: state.accumulatedPauseMs + pausedDelta,
    };
  }

  return state;
}

export function finishEarlyWithCurrentResult(
  state: TugGameState,
  nowMs: number = Date.now(),
): TugGameState {
  if (state.phase === 'finished') {
    return state;
  }
  return {
    ...state,
    phase: 'finished',
    questionLocked: true,
    winner: determineWinnerFromPosition(state.position),
    elapsedMs: computeElapsedMs(state, nowMs),
  };
}

export function shuffleArrayDeterministic<T>(
  items: readonly T[],
  rng: () => number = Math.random,
): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Explicit teacher resolution when question pack runs out before either team hits ±T.
 * In `teacher_select` mode, safely returns to `awaiting_teacher_pick` so teacher chooses next team.
 */
export function continueAfterPackExhausted(
  state: TugGameState,
  choice: 'end_now' | 'repeat_order' | 'shuffle_continue',
  nowMs: number = Date.now(),
  rng: () => number = Math.random,
): TugGameState {
  if (state.phase !== 'pack_exhausted') {
    return state;
  }

  if (choice === 'end_now') {
    return finishEarlyWithCurrentResult(state, nowMs);
  }

  const nextQuestions =
    choice === 'shuffle_continue'
      ? shuffleArrayDeterministic(state.questions, rng)
      : [...state.questions];

  const needsTeacherPick = state.config.turnMode === 'teacher_select';

  return {
    ...state,
    phase: needsTeacherPick ? 'awaiting_teacher_pick' : 'playing',
    questions: nextQuestions,
    currentQuestionIndex: 0,
    timerRemainingMs: getInitialTimerMs(state.config),
    questionLocked: needsTeacherPick,
    lastOutcome: null,
  };
}

/**
 * Builds the exact Blueprint 4.0 `session_scores` payload for offline IndexedDB persistence.
 */
export function buildSessionScorePayload(
  state: TugGameState,
  pack: Pick<QuestionPackRecord, 'id' | 'level' | 'kelas' | 'phase' | 'subject'>,
  completedAtMs: number = Date.now(),
): SessionScoreRecord {
  const winner = state.winner ?? determineWinnerFromPosition(state.position);
  const gradeLabel = pack.kelas
    ? `${pack.level} Kelas ${pack.kelas}`
    : `${pack.level} Fase ${pack.phase}`;

  return {
    id: `score-${TUG_GAME_ID}-${completedAtMs}-${Math.random().toString(36).slice(2, 6)}`,
    game_id: TUG_GAME_ID,
    package_id: pack.id,
    grade: gradeLabel,
    phase: pack.phase,
    subject: pack.subject,
    team_names: [state.config.leftTeamName, state.config.rightTeamName],
    team_size: state.config.teamSize,
    target_steps: state.config.targetSteps,
    turn_mode: state.config.turnMode,
    correct_count: state.stats.correctCount,
    incorrect_count: state.stats.incorrectCount,
    timeout_count: state.stats.timeoutCount,
    final_position: state.position,
    winner,
    duration: Math.max(1, Math.round(computeElapsedMs(state, completedAtMs) / 1000)),
    completed_at: completedAtMs,
    synced: false,
  };
}
