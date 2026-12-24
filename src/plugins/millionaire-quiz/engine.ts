import {
  isMultiSelectMcq,
  recordToUniversalItem,
  type AudioType,
  type EducationPhase,
  type QuestionItemRecord,
  type QuestionPackRecord,
  type SessionScoreRecord,
  type VisualType,
} from '../../sdk';

export const MILLIONAIRE_GAME_ID = 'millionaire_quiz' as const;

/** Dramatic lock-in reveal pause (~1.2 seconds) during which all inputs are locked against rapid taps */
export const REVEAL_DELAY_MS = 1200;

/** Lightweight reveal transition when Kurangi Animasi (reduced motion) is enabled */
export const REVEAL_DELAY_REDUCED_MS = 350;

export const LADDER_SIZE_OPTIONS = [10, 15] as const;
export type LadderSizePreset = (typeof LADDER_SIZE_OPTIONS)[number];

export const TIMER_SECONDS_OPTIONS = [0, 30, 45, 60] as const;
export type MillionaireTimerOption = (typeof TIMER_SECONDS_OPTIONS)[number];

export type ConfirmationMode = 'confirm' | 'direct';
export type MillionairePlayMode = 'solo' | 'local_teams';
export type DeviceClass = 'mobile' | 'tablet' | 'laptop' | 'ifp';
export type MillionaireEndStatus = 'WINNER' | 'WALK_AWAY' | 'WRONG' | 'TIMEOUT';
export type MillionaireLifelineId = 'fifty_fifty' | 'ask_class' | 'hint_or_swap';
export type MillionaireRoundOutcome = 'correct' | 'wrong' | 'timeout';
export type MillionairePhase =
  | 'playing'
  | 'paused'
  | 'revealing'
  | 'correct_wait'
  | 'finished';

export const DEFAULT_MILLIONAIRE_TEAM_NAMES: readonly [string, string] = [
  'Tim Merah',
  'Tim Biru',
];

/** Non-money elevation rungs (MDPL — inspired by Mt. Semeru Mahameru 3.676 MDPL) */
export const LADDER_ALTITUDES_10: readonly number[] = [
  300, 600, 900, 1200, 1500, 1850, 2250, 2700, 3200, 3676,
];

export const LADDER_ALTITUDES_15: readonly number[] = [
  250, 450, 700, 950, 1200, 1450, 1750, 2050, 2350, 2650, 2900, 3100, 3300,
  3500, 3676,
];

export const SUMMIT_ALTITUDE_MDPL = 3676;

const OPTION_LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'] as const;

export interface MillionaireOption {
  letter: string;
  label: string;
  value: string;
}

export type DifficultyRank = 0 | 1 | 2; // 0 = easy, 1 = medium, 2 = hard

export interface MillionaireQuestion {
  id: string;
  tipe: 'pilihan_ganda' | 'boolean';
  pertanyaan: string;
  options: MillionaireOption[];
  correctValue: string;
  visualType: VisualType;
  visualContent: string;
  audioType: AudioType;
  audioContent: string;
  enableTts: boolean;
  pembahasan: string;
  /** Optional short classroom hint (never reveals the answer key directly) */
  hint?: string;
  difficultyRank: DifficultyRank | null;
}

export interface MountainLadderRung {
  /** 1-based rung number (1 .. ladder.length) */
  level: number;
  /** Elevation points in MDPL (never currency) */
  altitude: number;
  /** Whether this rung is a Safe Haven (Titik Aman ★) */
  isSafeHaven: boolean;
  /** Whether this rung is the final Summit (Puncak) */
  isSummit: boolean;
  /** Short camp label */
  campName: string;
}

export interface MillionaireConfig {
  playMode?: MillionairePlayMode;
  teamNames?: [string, string];
  requestedLadderSize: LadderSizePreset;
  confirmationMode: ConfirmationMode;
  /** Optional per-question countdown timer (0 = Nonaktif, 30, 45, or 60 seconds) */
  timerSeconds?: MillionaireTimerOption;
  /** 0 KB Web Audio API studio SFX toggle (default true) */
  sfxEnabled?: boolean;
}

export const DEFAULT_MILLIONAIRE_CONFIG: MillionaireConfig = {
  playMode: 'solo',
  teamNames: ['Tim Merah', 'Tim Biru'],
  requestedLadderSize: 10,
  confirmationMode: 'confirm',
  timerSeconds: 0,
  sfxEnabled: true,
};

export interface MillionaireGameState {
  config: MillionaireConfig;
  playMode: MillionairePlayMode;
  teamNames: [string, string];
  /** 0 = Tim 1, 1 = Tim 2 (used in local_teams mode) */
  activeTeamIndex: 0 | 1;
  teamCorrectCounts: [number, number];
  teamIncorrectCounts: [number, number];
  teamPoints: [number, number];
  teamLifelinesUsed: [MillionaireLifelineId[], MillionaireLifelineId[]];
  lastRoundOutcome: MillionaireRoundOutcome | null;
  phase: MillionairePhase;
  ladder: MountainLadderRung[];
  questions: MillionaireQuestion[];
  /** Extra unused unique questions from the pack reserved for Lifeline 3 (Ganti Soal) */
  reserveQuestions: MillionaireQuestion[];
  /** 0-based index into `ladder` and `questions` */
  currentStepIndex: number;
  /** Highest 1-based rung successfully conquered (0 before Pos 1 is answered) */
  reachedLevel: number;
  /** Current secured altitude (MDPL) of the highest conquered rung */
  currentAltitude: number;
  /** Option index currently highlighted in Amber before locking */
  selectedOptionIndex: number | null;
  /** Option index locked in during the reveal pause and evaluation */
  lockedOptionIndex: number | null;
  /** Option indices removed by 50:50 on the current question only */
  eliminatedOptionIndices: number[];
  /** Lifelines consumed during this expedition */
  lifelinesUsed: MillionaireLifelineId[];
  /** Lifeline 2: Tanya Kelas overlay state */
  askClassOpen: boolean;
  askClassVotes: number[];
  askClassSimulated: boolean;
  /** Lifeline 3: Active hint banner text (when question has metadata `hint`) */
  activeHintText: string | null;
  /** Lifeline 3: Notice banner shown briefly when question was swapped cleanly */
  swappedQuestionNotice: boolean;
  /** Deterministic per-question countdown timer (null when Nonaktif) */
  timerDurationMs: number | null;
  remainingTimerMs: number | null;
  timeoutCount: number;
  /** Correct option index revealed on the current question */
  revealedCorrectIndex: number | null;
  correctCount: number;
  incorrectCount: number;
  /** Final earned MDPL points when finished */
  pointsEarned: number;
  endStatus: MillionaireEndStatus | null;
  startedAtMs: number;
  pausedAtMs: number | null;
  accumulatedPauseMs: number;
  completedAtMs: number | null;
}

export interface MillionaireSessionScorePayload extends SessionScoreRecord {
  device_class: DeviceClass;
  ladder_size: number;
  reached_level: number;
  points_earned: number;
  end_status: MillionaireEndStatus;
  lifelines_used: MillionaireLifelineId[];
}

export type MillionaireKeyboardAction =
  | {type: 'none'}
  | {type: 'select_option'; optionIndex: number}
  | {type: 'lock_answer'}
  | {type: 'advance_next'}
  | {type: 'use_fifty_fifty'}
  | {type: 'open_ask_class'}
  | {type: 'use_hint_or_swap'}
  | {type: 'toggle_pause'}
  | {type: 'close_ask_class'}
  | {type: 'close_walkaway'}
  | {type: 'close_drawer'};

export function detectDeviceClass(viewportWidth: number): DeviceClass {
  if (viewportWidth < 640) return 'mobile';
  if (viewportWidth < 1024) return 'tablet';
  if (viewportWidth < 1440) return 'laptop';
  return 'ifp';
}

export function formatAltitudeMdpl(altitude: number): string {
  const safe = Math.max(0, Math.round(altitude));
  return `${safe.toLocaleString('id-ID')} MDPL`;
}

export function resolveRevealDelayMs(reducedMotion: boolean): number {
  return reducedMotion ? REVEAL_DELAY_REDUCED_MS : REVEAL_DELAY_MS;
}

function normalizeDifficultyRank(raw: unknown): DifficultyRank | null {
  if (typeof raw !== 'string') return null;
  const lower = raw.trim().toLowerCase();
  if (!lower) return null;
  if (lower === 'easy' || lower.includes('mudah') || lower === '1') return 0;
  if (lower === 'medium' || lower.includes('sedang') || lower === '2') return 1;
  if (
    lower === 'hard' ||
    lower.includes('sulit') ||
    lower.includes('menantang') ||
    lower === '3'
  ) {
    return 2;
  }
  return null;
}

function extractOptionalHint(payload: Record<string, unknown> | undefined): string {
  if (!payload) return '';
  const raw = payload.hint ?? payload.petunjuk;
  if (typeof raw === 'string') return raw.trim();
  if (Array.isArray(raw)) {
    const first = raw.find((v) => typeof v === 'string' && v.trim().length > 0);
    return typeof first === 'string' ? first.trim() : '';
  }
  return '';
}

/**
 * Counts Pilihan Ganda Kompleks (multi-centang `kunci_ganda`) records that are safely skipped
 * by single-choice games like Puncak Juara Ilmu.
 */
export function countSkippedMultiSelectMountainQuestions(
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
 * - Safely skips PG Kompleks (`isMultiSelectMcq`) items so they are NEVER misread as single-choice MCQ.
 * - Adapts `boolean` automatically into 2 crisp options (`A: Benar`, `B: Salah` or custom pack labels).
 * - Preserves optional `hint` metadata for Lifeline 3 (`Petunjuk / Ganti Soal`).
 * - If optional `difficulty` metadata exists on any question, stably sorts easy -> medium -> hard.
 * - If no difficulty metadata exists, preserves original pack order untouched.
 */
export function extractPlayableMountainQuestions(
  records: readonly QuestionItemRecord[],
): MillionaireQuestion[] {
  const playable: Array<{item: MillionaireQuestion; originalIndex: number}> = [];

  for (let idx = 0; idx < records.length; idx++) {
    const record = records[idx];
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

    const difficultyRank = normalizeDifficultyRank(
      record.payload?.difficulty ?? record.payload?.tingkat_kesulitan,
    );
    const hintText = extractOptionalHint(record.payload);

    if (universal.tipe === 'pilihan_ganda') {
      const cleanOpts = universal.opsi
        .map((opt) => opt.trim())
        .filter((opt) => opt.length > 0);
      if (cleanOpts.length < 2) continue;

      playable.push({
        originalIndex: idx,
        item: {
          id: universal.id,
          tipe: 'pilihan_ganda',
          pertanyaan: universal.pertanyaan,
          options: cleanOpts.slice(0, OPTION_LETTERS.length).map((opt, i) => ({
            letter: OPTION_LETTERS[i] ?? String(i + 1),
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
          hint: hintText || undefined,
          difficultyRank,
        },
      });
    } else if (universal.tipe === 'boolean') {
      const trueLabel = universal.label_benar.trim() || 'Benar';
      const falseLabel = universal.label_salah.trim() || 'Salah';
      playable.push({
        originalIndex: idx,
        item: {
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
          hint: hintText || undefined,
          difficultyRank,
        },
      });
    }
  }

  const hasAnyDifficulty = playable.some((p) => p.item.difficultyRank !== null);
  if (!hasAnyDifficulty) {
    return playable.map((p) => p.item);
  }

  // Stable sort: easy (0) -> medium (1) -> hard (2); untagged default to medium (1)
  return [...playable]
    .sort((a, b) => {
      const rankA = a.item.difficultyRank ?? 1;
      const rankB = b.item.difficultyRank ?? 1;
      if (rankA !== rankB) return rankA - rankB;
      return a.originalIndex - b.originalIndex;
    })
    .map((p) => p.item);
}

/**
 * Computes proportional Safe Haven rung numbers (1-based) for any ladder size.
 * - 10 Pos -> [3, 6]
 * - 15 Pos -> [5, 10]
 * - Adapted short packs (1..9 or 11..14) -> proportional Safe Havens strictly below Summit.
 */
export function computeSafeHavenLevels(ladderSize: number): number[] {
  if (ladderSize <= 1) return [];
  if (ladderSize === 10) return [3, 6];
  if (ladderSize === 15) return [5, 10];
  if (ladderSize === 2) return [1];
  if (ladderSize <= 5) {
    return [Math.max(1, Math.floor(ladderSize / 2))];
  }
  const first = Math.max(2, Math.round(ladderSize * 0.3));
  const second = Math.min(
    ladderSize - 1,
    Math.max(first + 1, Math.round(ladderSize * 0.65)),
  );
  return first < second ? [first, second] : [first];
}

/**
 * Builds the Mountain Climbing Ladder (10 Pos, 15 Pos, or auto-adapted for short packs).
 * Always strictly ascending and reaches 3.676 MDPL at the Summit rung.
 */
export function buildMountainLadder(
  requestedSize: LadderSizePreset,
  availableQuestionCount: number,
): MountainLadderRung[] {
  const effectiveSize = Math.max(
    0,
    Math.min(requestedSize, Math.floor(availableQuestionCount)),
  );
  if (effectiveSize === 0) return [];

  let altitudes: number[];
  if (effectiveSize === 10 && requestedSize === 10) {
    altitudes = [...LADDER_ALTITUDES_10];
  } else if (effectiveSize === 15 && requestedSize === 15) {
    altitudes = [...LADDER_ALTITUDES_15];
  } else if (effectiveSize === 1) {
    altitudes = [SUMMIT_ALTITUDE_MDPL];
  } else {
    const baseTable =
      requestedSize === 15 ? LADDER_ALTITUDES_15 : LADDER_ALTITUDES_10;
    const minAlt = baseTable[0];
    const maxAlt = SUMMIT_ALTITUDE_MDPL;
    altitudes = [];
    for (let i = 0; i < effectiveSize; i++) {
      if (i === effectiveSize - 1) {
        altitudes.push(maxAlt);
      } else {
        const ratio = i / (effectiveSize - 1);
        const raw = minAlt + (maxAlt - minAlt) * ratio;
        const rounded = Math.round(raw / 50) * 50;
        const prev = altitudes[i - 1] ?? 0;
        altitudes.push(Math.max(prev + 50, Math.min(maxAlt - 50, rounded)));
      }
    }
  }

  const safeHavens = new Set(computeSafeHavenLevels(effectiveSize));

  return altitudes.map((altitude, idx) => {
    const level = idx + 1;
    const isSummit = level === effectiveSize;
    const isSafeHaven = safeHavens.has(level);
    const campName = isSummit
      ? 'Puncak Juara'
      : isSafeHaven
        ? `Titik Aman ${level}`
        : `Pos ${level}`;

    return {
      level,
      altitude,
      isSafeHaven,
      isSummit,
      campName,
    };
  });
}

/**
 * Finds the highest Safe Haven altitude (MDPL) already passed by the player (`level <= reachedLevel`).
 * Returns 0 if no Safe Haven has been passed yet.
 */
export function getSecuredSafeHavenAltitude(
  ladder: readonly MountainLadderRung[],
  reachedLevel: number,
): number {
  let secured = 0;
  for (const rung of ladder) {
    if (rung.isSafeHaven && rung.level <= reachedLevel) {
      secured = rung.altitude;
    }
  }
  return secured;
}

const BOOLEAN_TRUE_TOKENS = new Set([
  'true',
  'benar',
  'ya',
  'yes',
  'betul',
  't',
  '1',
]);

const BOOLEAN_FALSE_TOKENS = new Set([
  'false',
  'salah',
  'tidak',
  'no',
  'bukan',
  'f',
  '0',
]);

export function sanitizeTeamNames(
  names?: readonly [string, string],
): [string, string] {
  const left = (names?.[0] ?? '').trim().slice(0, 16) || DEFAULT_MILLIONAIRE_TEAM_NAMES[0];
  const right = (names?.[1] ?? '').trim().slice(0, 16) || DEFAULT_MILLIONAIRE_TEAM_NAMES[1];
  return [left, right];
}

export function getRungStepAltitudeGain(
  ladder: readonly MountainLadderRung[],
  stepIndex: number,
): number {
  const rung = ladder[stepIndex];
  if (!rung) return 0;
  const prevAlt = stepIndex > 0 ? (ladder[stepIndex - 1]?.altitude ?? 0) : 0;
  return Math.max(0, rung.altitude - prevAlt);
}

export function getActiveLifelinesUsed(
  state: MillionaireGameState,
): readonly MillionaireLifelineId[] {
  if (state.playMode === 'local_teams') {
    return state.teamLifelinesUsed[state.activeTeamIndex] ?? [];
  }
  return state.lifelinesUsed;
}

function appendActiveLifeline(
  state: MillionaireGameState,
  lifelineId: MillionaireLifelineId,
): {
  lifelinesUsed: MillionaireLifelineId[];
  teamLifelinesUsed: [MillionaireLifelineId[], MillionaireLifelineId[]];
} {
  const lifelinesUsed = state.lifelinesUsed.includes(lifelineId)
    ? state.lifelinesUsed
    : [...state.lifelinesUsed, lifelineId];
  const nextTeamLifelines: [MillionaireLifelineId[], MillionaireLifelineId[]] = [
    [...state.teamLifelinesUsed[0]],
    [...state.teamLifelinesUsed[1]],
  ];
  if (
    state.playMode === 'local_teams' &&
    !nextTeamLifelines[state.activeTeamIndex].includes(lifelineId)
  ) {
    nextTeamLifelines[state.activeTeamIndex].push(lifelineId);
  } else if (
    state.playMode === 'solo' &&
    !nextTeamLifelines[0].includes(lifelineId)
  ) {
    nextTeamLifelines[0].push(lifelineId);
  }
  return {lifelinesUsed, teamLifelinesUsed: nextTeamLifelines};
}

export function findCorrectOptionIndex(question: MillionaireQuestion): number {
  const exactIdx = question.options.findIndex(
    (opt) => opt.value.trim() === question.correctValue.trim(),
  );
  if (exactIdx >= 0) return exactIdx;

  const lowerKey = question.correctValue.trim().toLowerCase();
  const ciIdx = question.options.findIndex(
    (opt) =>
      opt.value.trim().toLowerCase() === lowerKey ||
      opt.label.trim().toLowerCase() === lowerKey ||
      opt.letter.toLowerCase() === lowerKey,
  );
  if (ciIdx >= 0) return ciIdx;

  if (question.tipe === 'boolean' && question.options.length >= 2) {
    if (BOOLEAN_TRUE_TOKENS.has(lowerKey)) return 0;
    if (BOOLEAN_FALSE_TOKENS.has(lowerKey)) return 1;
  }

  return 0;
}

export function createInitialMillionaireState(
  config: MillionaireConfig,
  playableQuestions: readonly MillionaireQuestion[],
  startedAtMs: number = Date.now(),
): MillionaireGameState {
  const playMode: MillionairePlayMode =
    config.playMode === 'local_teams' ? 'local_teams' : 'solo';
  const teamNames = sanitizeTeamNames(config.teamNames);
  const normalizedConfig: MillionaireConfig = {
    ...DEFAULT_MILLIONAIRE_CONFIG,
    ...config,
    playMode,
    teamNames,
    timerSeconds: config.timerSeconds ?? 0,
    sfxEnabled: config.sfxEnabled ?? true,
  };

  const ladder = buildMountainLadder(
    normalizedConfig.requestedLadderSize,
    playableQuestions.length,
  );
  const selectedQuestions = playableQuestions.slice(0, ladder.length);
  const reserveQuestions = playableQuestions.slice(ladder.length);
  const timerDurationMs =
    normalizedConfig.timerSeconds && normalizedConfig.timerSeconds > 0
      ? normalizedConfig.timerSeconds * 1000
      : null;

  return {
    config: normalizedConfig,
    playMode,
    teamNames,
    activeTeamIndex: 0,
    teamCorrectCounts: [0, 0],
    teamIncorrectCounts: [0, 0],
    teamPoints: [0, 0],
    teamLifelinesUsed: [[], []],
    lastRoundOutcome: null,
    phase: ladder.length > 0 ? 'playing' : 'finished',
    ladder,
    questions: selectedQuestions,
    reserveQuestions,
    currentStepIndex: 0,
    reachedLevel: 0,
    currentAltitude: 0,
    selectedOptionIndex: null,
    lockedOptionIndex: null,
    eliminatedOptionIndices: [],
    lifelinesUsed: [],
    askClassOpen: false,
    askClassVotes: [],
    askClassSimulated: false,
    activeHintText: null,
    swappedQuestionNotice: false,
    timerDurationMs,
    remainingTimerMs: timerDurationMs,
    timeoutCount: 0,
    revealedCorrectIndex: null,
    correctCount: 0,
    incorrectCount: 0,
    pointsEarned: 0,
    endStatus: ladder.length > 0 ? null : 'WALK_AWAY',
    startedAtMs,
    pausedAtMs: null,
    accumulatedPauseMs: 0,
    completedAtMs: ladder.length > 0 ? null : startedAtMs,
  };
}

export function getCurrentQuestion(
  state: MillionaireGameState,
): MillionaireQuestion | null {
  return state.questions[state.currentStepIndex] ?? null;
}

export function getCurrentRung(
  state: MillionaireGameState,
): MountainLadderRung | null {
  return state.ladder[state.currentStepIndex] ?? null;
}

/**
 * Evaluates whether 50:50 (Kompas 2 Jalur) can be activated on the current question.
 * Automatically disabled when already used, when input is locked, or when the question has < 4 options.
 */
export function getFiftyFiftyAvailability(state: MillionaireGameState): {
  available: boolean;
  used: boolean;
  reason: string | null;
} {
  const used = getActiveLifelinesUsed(state).includes('fifty_fifty');
  if (used) {
    return {available: false, used: true, reason: 'Sudah dipakai'};
  }
  if (state.phase !== 'playing' || state.askClassOpen) {
    return {available: false, used: false, reason: 'Sedang terkunci'};
  }
  const currentQ = getCurrentQuestion(state);
  if (!currentQ || currentQ.options.length < 4) {
    return {available: false, used: false, reason: 'Perlu 4 opsi'};
  }
  return {available: true, used: false, reason: null};
}

/**
 * Applies Lifeline 1: 50:50 (Kompas 2 Jalur).
 * Removes 2 random wrong options, keeping the correct answer + 1 distractor.
 * Safe no-op (does NOT consume lifeline) when question has < 4 options or state is locked.
 */
export function applyFiftyFifty(
  state: MillionaireGameState,
  rng: () => number = Math.random,
): {applied: boolean; nextState: MillionaireGameState} {
  const check = getFiftyFiftyAvailability(state);
  if (!check.available) {
    return {applied: false, nextState: state};
  }
  const question = getCurrentQuestion(state);
  if (!question) return {applied: false, nextState: state};

  const correctIdx = findCorrectOptionIndex(question);
  const wrongIndices = question.options
    .map((_, idx) => idx)
    .filter((idx) => idx !== correctIdx);

  if (wrongIndices.length < 3) {
    return {applied: false, nextState: state};
  }

  const shuffled = [...wrongIndices];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.max(0, Math.min(0.999999, rng())) * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }

  const eliminated = shuffled.slice(0, 2).sort((a, b) => a - b);
  const clearedSelection =
    state.selectedOptionIndex !== null &&
    eliminated.includes(state.selectedOptionIndex)
      ? null
      : state.selectedOptionIndex;

  const updatedLifelines = appendActiveLifeline(state, 'fifty_fifty');

  return {
    applied: true,
    nextState: {
      ...state,
      selectedOptionIndex: clearedSelection,
      eliminatedOptionIndices: eliminated,
      ...updatedLifelines,
    },
  };
}

/**
 * Lifeline 2: Tanya Kelas (Diskusi Regu, 1× Pakai).
 */
export function getAskClassAvailability(state: MillionaireGameState): {
  available: boolean;
  used: boolean;
  reason: string | null;
} {
  const used = getActiveLifelinesUsed(state).includes('ask_class');
  if (used) {
    return {available: false, used: true, reason: 'Sudah dipakai'};
  }
  if (state.phase !== 'playing' || state.askClassOpen) {
    return {available: false, used: false, reason: 'Sedang terkunci'};
  }
  const currentQ = getCurrentQuestion(state);
  if (!currentQ || currentQ.options.length < 2) {
    return {available: false, used: false, reason: 'Tidak tersedia'};
  }
  return {available: true, used: false, reason: null};
}

export function openAskClass(
  state: MillionaireGameState,
  nowMs: number = Date.now(),
): {opened: boolean; nextState: MillionaireGameState} {
  const check = getAskClassAvailability(state);
  if (!check.available) {
    return {opened: false, nextState: state};
  }
  const currentQ = getCurrentQuestion(state);
  if (!currentQ) return {opened: false, nextState: state};

  const updatedLifelines = appendActiveLifeline(state, 'ask_class');

  return {
    opened: true,
    nextState: {
      ...state,
      askClassOpen: true,
      askClassVotes: Array.from({length: currentQ.options.length}, () => 0),
      askClassSimulated: false,
      pausedAtMs: state.pausedAtMs ?? nowMs,
      ...updatedLifelines,
    },
  };
}

export function adjustAskClassVote(
  state: MillionaireGameState,
  optionIndex: number,
  delta: number,
): MillionaireGameState {
  if (!state.askClassOpen) return state;
  const currentQ = getCurrentQuestion(state);
  if (
    !currentQ ||
    optionIndex < 0 ||
    optionIndex >= currentQ.options.length ||
    state.eliminatedOptionIndices.includes(optionIndex)
  ) {
    return state;
  }

  const baseVotes =
    state.askClassSimulated || state.askClassVotes.length !== currentQ.options.length
      ? Array.from({length: currentQ.options.length}, () => 0)
      : [...state.askClassVotes];

  baseVotes[optionIndex] = Math.max(0, (baseVotes[optionIndex] ?? 0) + delta);

  return {
    ...state,
    askClassVotes: baseVotes,
    askClassSimulated: false,
  };
}

/**
 * Generates an honest illustrative classroom discussion poll strictly matching active options.
 * Never creates bars for non-existent options (e.g. C/D on `boolean`) and assigns 0 to 50:50 eliminated options.
 */
export function simulateAskClassPoll(
  state: MillionaireGameState,
  rng: () => number = Math.random,
): MillionaireGameState {
  if (!state.askClassOpen) return state;
  const currentQ = getCurrentQuestion(state);
  if (!currentQ) return state;

  const activeIndices = currentQ.options
    .map((_, idx) => idx)
    .filter((idx) => !state.eliminatedOptionIndices.includes(idx));
  if (activeIndices.length === 0) return state;

  const correctIdx = findCorrectOptionIndex(currentQ);
  const votes = Array.from({length: currentQ.options.length}, () => 0);

  // Distribute 20 illustrative discussion votes across active options
  const totalVirtual = 20;
  const correctShare =
    activeIndices.includes(correctIdx)
      ? Math.min(
          totalVirtual - (activeIndices.length - 1),
          Math.max(
            Math.ceil(totalVirtual * 0.45),
            Math.round(
              totalVirtual * (0.5 + Math.max(0, Math.min(0.99, rng())) * 0.2),
            ),
          ),
        )
      : 0;

  if (activeIndices.includes(correctIdx)) {
    votes[correctIdx] = correctShare;
  }

  const others = activeIndices.filter((idx) => idx !== correctIdx);
  let remaining = totalVirtual - correctShare;
  if (others.length > 0) {
    for (let i = 0; i < others.length; i++) {
      const idx = others[i];
      if (i === others.length - 1) {
        votes[idx] = Math.max(0, remaining);
      } else {
        const take = Math.max(
          1,
          Math.floor(
            Math.max(0, Math.min(0.99, rng())) *
              Math.max(1, remaining - (others.length - 1 - i)),
          ),
        );
        votes[idx] = take;
        remaining = Math.max(0, remaining - take);
      }
    }
  }

  return {
    ...state,
    askClassVotes: votes,
    askClassSimulated: true,
  };
}

export function closeAskClass(
  state: MillionaireGameState,
  nowMs: number = Date.now(),
): MillionaireGameState {
  if (!state.askClassOpen) return state;
  const extraPause =
    state.pausedAtMs !== null ? Math.max(0, nowMs - state.pausedAtMs) : 0;
  return {
    ...state,
    askClassOpen: false,
    pausedAtMs: state.phase === 'paused' ? state.pausedAtMs : null,
    accumulatedPauseMs:
      state.phase === 'paused'
        ? state.accumulatedPauseMs
        : state.accumulatedPauseMs + extraPause,
  };
}

export function computeAskClassPercentages(votes: readonly number[]): number[] {
  const total = votes.reduce((acc, v) => acc + Math.max(0, v), 0);
  if (total <= 0) {
    return votes.map(() => 0);
  }
  const exact = votes.map((v) => (Math.max(0, v) / total) * 100);
  const rounded = exact.map((p) => Math.floor(p));
  let remainder = 100 - rounded.reduce((acc, v) => acc + v, 0);
  const byFraction = exact
    .map((p, idx) => ({idx, frac: p - Math.floor(p)}))
    .sort((a, b) => b.frac - a.frac);
  for (let i = 0; i < byFraction.length && remainder > 0; i++) {
    rounded[byFraction[i].idx] += 1;
    remainder -= 1;
  }
  return rounded;
}

/**
 * Lifeline 3: Petunjuk / Ganti Soal (Jalur Cadangan, 1× Pakai).
 * Strict fallback order:
 * 1. Show `hint` metadata if present on current question (never leaks answer key).
 * 2. Else swap current question with next unused reserve question from pack (resets 50:50 mask on new question while keeping 50:50 lifeline locked!).
 * 3. Else disable cleanly with `(Habis)` BEFORE use without consuming `lifelinesUsed`.
 */
export function getHintOrSwapAvailability(state: MillionaireGameState): {
  available: boolean;
  used: boolean;
  mode: 'hint' | 'swap' | 'exhausted' | 'locked';
  reason: string | null;
} {
  const used = getActiveLifelinesUsed(state).includes('hint_or_swap');
  if (used) {
    return {
      available: false,
      used: true,
      mode: 'locked',
      reason: 'Sudah dipakai',
    };
  }
  if (state.phase !== 'playing' || state.askClassOpen) {
    return {
      available: false,
      used: false,
      mode: 'locked',
      reason: 'Sedang terkunci',
    };
  }
  const currentQ = getCurrentQuestion(state);
  if (currentQ?.hint && currentQ.hint.trim().length > 0) {
    return {available: true, used: false, mode: 'hint', reason: null};
  }
  if (state.reserveQuestions.length > 0) {
    return {available: true, used: false, mode: 'swap', reason: null};
  }
  return {
    available: false,
    used: false,
    mode: 'exhausted',
    reason: '(Habis)',
  };
}

export function applyHintOrSwap(state: MillionaireGameState): {
  applied: boolean;
  mode: 'hint' | 'swap' | 'none';
  nextState: MillionaireGameState;
} {
  const check = getHintOrSwapAvailability(state);
  if (!check.available) {
    return {applied: false, mode: 'none', nextState: state};
  }
  const currentQ = getCurrentQuestion(state);
  if (!currentQ) return {applied: false, mode: 'none', nextState: state};

  if (check.mode === 'hint' && currentQ.hint) {
    const updatedLifelines = appendActiveLifeline(state, 'hint_or_swap');
    return {
      applied: true,
      mode: 'hint',
      nextState: {
        ...state,
        activeHintText: currentQ.hint.trim(),
        ...updatedLifelines,
      },
    };
  }

  if (check.mode === 'swap' && state.reserveQuestions.length > 0) {
    const [replacement, ...restReserve] = state.reserveQuestions;
    const nextQuestions = [...state.questions];
    nextQuestions[state.currentStepIndex] = replacement;
    const updatedLifelines = appendActiveLifeline(state, 'hint_or_swap');

    return {
      applied: true,
      mode: 'swap',
      nextState: {
        ...state,
        questions: nextQuestions,
        reserveQuestions: restReserve,
        selectedOptionIndex: null,
        lockedOptionIndex: null,
        // Reset 50:50 mask for the fresh replacement question while keeping `fifty_fifty` locked!
        eliminatedOptionIndices: [],
        activeHintText: null,
        swappedQuestionNotice: true,
        remainingTimerMs: state.timerDurationMs,
        ...updatedLifelines,
      },
    };
  }

  return {applied: false, mode: 'none', nextState: state};
}

/**
 * Pause / Resume toggle. Freezes countdown timer cleanly at exact remaining ms
 * and tracks pause intervals so active duration excludes paused/discussion time.
 */
export function togglePauseMillionaire(
  state: MillionaireGameState,
  nowMs: number = Date.now(),
): MillionaireGameState {
  if (state.askClassOpen) return state;
  if (state.phase === 'playing') {
    return {
      ...state,
      phase: 'paused',
      pausedAtMs: state.pausedAtMs ?? nowMs,
    };
  }
  if (state.phase === 'paused') {
    const pauseDelta =
      state.pausedAtMs !== null ? Math.max(0, nowMs - state.pausedAtMs) : 0;
    return {
      ...state,
      phase: 'playing',
      pausedAtMs: null,
      accumulatedPauseMs: state.accumulatedPauseMs + pauseDelta,
    };
  }
  return state;
}

/**
 * Deterministic per-question countdown ticker.
 * - Freezes completely during 'paused', 'askClassOpen', 'revealing', 'correct_wait', or 'finished'.
 * - On reaching 0 ms:
 *   - Solo mode: locks session as `TIMEOUT` with highest passed Safe Haven MDPL.
 *   - Local Teams mode: reveals correct answer for review without awarding points to active team, then continues to next Pos/team (or finishes on final Pos).
 */
export function tickQuestionTimer(
  state: MillionaireGameState,
  deltaMs: number,
  nowMs: number = Date.now(),
): {timedOut: boolean; nextState: MillionaireGameState} {
  if (
    state.phase !== 'playing' ||
    state.askClassOpen ||
    state.remainingTimerMs === null
  ) {
    return {timedOut: false, nextState: state};
  }

  const nextRemaining = Math.max(0, state.remainingTimerMs - Math.max(0, deltaMs));
  if (nextRemaining > 0) {
    return {
      timedOut: false,
      nextState: {
        ...state,
        remainingTimerMs: nextRemaining,
      },
    };
  }

  const question = getCurrentQuestion(state);
  const rung = getCurrentRung(state);
  const correctIdx = question ? findCorrectOptionIndex(question) : null;

  if (state.playMode === 'local_teams' && rung) {
    const isFinalRung =
      rung.isSummit || state.currentStepIndex >= state.ladder.length - 1;
    const nextTeamIncorrect: [number, number] = [...state.teamIncorrectCounts];
    nextTeamIncorrect[state.activeTeamIndex] += 1;
    const nextReached = Math.max(state.reachedLevel, rung.level);
    const nextAltitude = Math.max(state.currentAltitude, rung.altitude);

    if (isFinalRung) {
      return {
        timedOut: true,
        nextState: {
          ...state,
          phase: 'finished',
          remainingTimerMs: 0,
          reachedLevel: nextReached,
          currentAltitude: nextAltitude,
          timeoutCount: state.timeoutCount + 1,
          teamIncorrectCounts: nextTeamIncorrect,
          lastRoundOutcome: 'timeout',
          revealedCorrectIndex: correctIdx,
          pointsEarned: Math.max(state.teamPoints[0], state.teamPoints[1]),
          endStatus: 'WINNER',
          completedAtMs: nowMs,
        },
      };
    }

    return {
      timedOut: true,
      nextState: {
        ...state,
        phase: 'correct_wait',
        remainingTimerMs: 0,
        reachedLevel: nextReached,
        currentAltitude: nextAltitude,
        timeoutCount: state.timeoutCount + 1,
        teamIncorrectCounts: nextTeamIncorrect,
        lastRoundOutcome: 'timeout',
        revealedCorrectIndex: correctIdx,
      },
    };
  }

  // Solo deterministic TIMEOUT at 0 ms: reveals correct answer and secures last passed Safe Haven
  const safeHavenPoints = getSecuredSafeHavenAltitude(
    state.ladder,
    state.reachedLevel,
  );

  return {
    timedOut: true,
    nextState: {
      ...state,
      phase: 'finished',
      remainingTimerMs: 0,
      timeoutCount: state.timeoutCount + 1,
      lastRoundOutcome: 'timeout',
      revealedCorrectIndex: correctIdx,
      pointsEarned: safeHavenPoints,
      endStatus: 'TIMEOUT',
      completedAtMs: nowMs,
    },
  };
}

/**
 * Handles tapping an option (A–D).
 * - Blocked completely during 'paused', 'revealing', 'correct_wait', 'finished', or when Tanya Kelas overlay is open.
 * - In 'direct' mode: immediately locks answer and enters 'revealing'.
 * - In 'confirm' mode: first tap highlights Amber; tapping the SAME option a second time locks it immediately.
 */
export function selectOption(
  state: MillionaireGameState,
  optionIndex: number,
): {
  action: 'ignored' | 'selected' | 'locked';
  nextState: MillionaireGameState;
} {
  if (state.phase !== 'playing' || state.askClassOpen) {
    return {action: 'ignored', nextState: state};
  }
  const question = getCurrentQuestion(state);
  if (
    !question ||
    optionIndex < 0 ||
    optionIndex >= question.options.length ||
    state.eliminatedOptionIndices.includes(optionIndex)
  ) {
    return {action: 'ignored', nextState: state};
  }

  if (state.config.confirmationMode === 'direct') {
    return {
      action: 'locked',
      nextState: {
        ...state,
        phase: 'revealing',
        selectedOptionIndex: optionIndex,
        lockedOptionIndex: optionIndex,
      },
    };
  }

  if (state.selectedOptionIndex === optionIndex) {
    return {
      action: 'locked',
      nextState: {
        ...state,
        phase: 'revealing',
        lockedOptionIndex: optionIndex,
      },
    };
  }

  return {
    action: 'selected',
    nextState: {
      ...state,
      selectedOptionIndex: optionIndex,
    },
  };
}

/**
 * Explicitly locks the currently highlighted option via the "Kunci Jawaban" button.
 */
export function lockSelectedAnswer(
  state: MillionaireGameState,
): {locked: boolean; nextState: MillionaireGameState} {
  if (
    state.phase !== 'playing' ||
    state.askClassOpen ||
    state.selectedOptionIndex === null
  ) {
    return {locked: false, nextState: state};
  }
  return {
    locked: true,
    nextState: {
      ...state,
      phase: 'revealing',
      lockedOptionIndex: state.selectedOptionIndex,
    },
  };
}

/**
 * Resolves the reveal beat:
 * - Correct -> rises 1 pos; if Summit reached, ends with WINNER + full summit MDPL; else enters 'correct_wait'.
 * - Wrong -> ends immediately with WRONG + highest passed Safe Haven MDPL (or 0).
 */
export function resolveAnswerReveal(
  state: MillionaireGameState,
  nowMs: number = Date.now(),
): {
  outcome: 'ignored' | 'correct' | 'winner' | 'wrong';
  nextState: MillionaireGameState;
} {
  if (state.phase !== 'revealing' || state.lockedOptionIndex === null) {
    return {outcome: 'ignored', nextState: state};
  }

  const question = getCurrentQuestion(state);
  const rung = getCurrentRung(state);
  if (!question || !rung) {
    return {outcome: 'ignored', nextState: state};
  }

  const correctIdx = findCorrectOptionIndex(question);
  const isCorrect = state.lockedOptionIndex === correctIdx;

  if (state.playMode === 'local_teams') {
    const isSummit = rung.isSummit || state.currentStepIndex >= state.ladder.length - 1;
    const nextReached = Math.max(state.reachedLevel, rung.level);
    const nextAltitude = Math.max(state.currentAltitude, rung.altitude);
    const stepGain = getRungStepAltitudeGain(state.ladder, state.currentStepIndex);

    const nextTeamCorrect: [number, number] = [...state.teamCorrectCounts];
    const nextTeamIncorrect: [number, number] = [...state.teamIncorrectCounts];
    const nextTeamPoints: [number, number] = [...state.teamPoints];

    if (isCorrect) {
      nextTeamCorrect[state.activeTeamIndex] += 1;
      nextTeamPoints[state.activeTeamIndex] += stepGain;
    } else {
      nextTeamIncorrect[state.activeTeamIndex] += 1;
    }

    if (isSummit) {
      return {
        outcome: isCorrect ? 'winner' : 'wrong',
        nextState: {
          ...state,
          phase: 'finished',
          reachedLevel: nextReached,
          currentAltitude: nextAltitude,
          teamCorrectCounts: nextTeamCorrect,
          teamIncorrectCounts: nextTeamIncorrect,
          teamPoints: nextTeamPoints,
          lastRoundOutcome: isCorrect ? 'correct' : 'wrong',
          revealedCorrectIndex: correctIdx,
          correctCount: state.correctCount + (isCorrect ? 1 : 0),
          incorrectCount: state.incorrectCount + (isCorrect ? 0 : 1),
          pointsEarned: Math.max(nextTeamPoints[0], nextTeamPoints[1]),
          endStatus: 'WINNER',
          completedAtMs: nowMs,
        },
      };
    }

    return {
      outcome: isCorrect ? 'correct' : 'wrong',
      nextState: {
        ...state,
        phase: 'correct_wait',
        reachedLevel: nextReached,
        currentAltitude: nextAltitude,
        teamCorrectCounts: nextTeamCorrect,
        teamIncorrectCounts: nextTeamIncorrect,
        teamPoints: nextTeamPoints,
        lastRoundOutcome: isCorrect ? 'correct' : 'wrong',
        revealedCorrectIndex: correctIdx,
        correctCount: state.correctCount + (isCorrect ? 1 : 0),
        incorrectCount: state.incorrectCount + (isCorrect ? 0 : 1),
      },
    };
  }

  if (isCorrect) {
    const nextReached = rung.level;
    const nextAltitude = rung.altitude;
    const isSummit = rung.isSummit || nextReached >= state.ladder.length;

    if (isSummit) {
      return {
        outcome: 'winner',
        nextState: {
          ...state,
          phase: 'finished',
          reachedLevel: nextReached,
          currentAltitude: nextAltitude,
          lastRoundOutcome: 'correct',
          revealedCorrectIndex: correctIdx,
          correctCount: state.correctCount + 1,
          pointsEarned: nextAltitude,
          endStatus: 'WINNER',
          completedAtMs: nowMs,
        },
      };
    }

    return {
      outcome: 'correct',
      nextState: {
        ...state,
        phase: 'correct_wait',
        reachedLevel: nextReached,
        currentAltitude: nextAltitude,
        lastRoundOutcome: 'correct',
        revealedCorrectIndex: correctIdx,
        correctCount: state.correctCount + 1,
      },
    };
  }

  const safeHavenPoints = getSecuredSafeHavenAltitude(
    state.ladder,
    state.reachedLevel,
  );

  return {
    outcome: 'wrong',
    nextState: {
      ...state,
      phase: 'finished',
      lastRoundOutcome: 'wrong',
      revealedCorrectIndex: correctIdx,
      incorrectCount: state.incorrectCount + 1,
      pointsEarned: safeHavenPoints,
      endStatus: 'WRONG',
      completedAtMs: nowMs,
    },
  };
}

/**
 * Advances to the next Pos on the ladder after a round review.
 * In `local_teams`, automatically alternates the active team turn (`0 <-> 1`).
 */
export function advanceToNextPos(
  state: MillionaireGameState,
): MillionaireGameState {
  if (state.phase !== 'correct_wait') return state;
  const nextIdx = state.currentStepIndex + 1;
  if (nextIdx >= state.ladder.length) return state;

  const nextActiveTeam: 0 | 1 =
    state.playMode === 'local_teams'
      ? state.activeTeamIndex === 0
        ? 1
        : 0
      : 0;

  return {
    ...state,
    phase: 'playing',
    activeTeamIndex: nextActiveTeam,
    lastRoundOutcome: null,
    currentStepIndex: nextIdx,
    selectedOptionIndex: null,
    lockedOptionIndex: null,
    eliminatedOptionIndices: [],
    activeHintText: null,
    swappedQuestionNotice: false,
    askClassOpen: false,
    askClassVotes: [],
    askClassSimulated: false,
    remainingTimerMs: state.timerDurationMs,
    revealedCorrectIndex: null,
  };
}

/**
 * Safe Walk Away ("Berhenti & Simpan Pos"):
 * Allowed ONLY while in 'playing' and no Ask Class overlay is open (blocked during 'revealing' and after 'TIMEOUT').
 * Secures the player's current conquered altitude (`currentAltitude`, 0 if still on Pos 1),
 * or ends the team expedition cleanly preserving the leading team's MDPL points.
 */
export function walkAwaySafe(
  state: MillionaireGameState,
  nowMs: number = Date.now(),
): {walkedAway: boolean; nextState: MillionaireGameState} {
  if (state.phase !== 'playing' || state.askClassOpen) {
    return {walkedAway: false, nextState: state};
  }
  const earned =
    state.playMode === 'local_teams'
      ? Math.max(state.teamPoints[0], state.teamPoints[1])
      : state.currentAltitude;
  return {
    walkedAway: true,
    nextState: {
      ...state,
      phase: 'finished',
      pointsEarned: earned,
      endStatus: 'WALK_AWAY',
      completedAtMs: nowMs,
    },
  };
}

/**
 * Pure keyboard shortcut resolver for Laptop/Desktop (Tahap 6B):
 * - A-F: select/confirm option (matching active question's option count)
 * - Enter: lock selected option (or advance next pos during correct_wait)
 * - 1: 50:50, 2: Tanya Kelas, 3: Petunjuk/Ganti Soal
 * - P / Space: Pause/Resume (ignored when focus is inside button/input/select)
 * - Esc: close Tanya Kelas, Pause, WalkAway dialog, or Ladder drawer
 * - Strictly locked during 'revealing' and blocks A-F/1/2/3 behind open overlays!
 */
export function resolveMillionaireKeyboardAction(params: {
  key: string;
  state: MillionaireGameState;
  walkAwayDialogOpen: boolean;
  ladderDrawerOpen: boolean;
  isInteractiveTarget: boolean;
}): MillionaireKeyboardAction {
  const {key, state, walkAwayDialogOpen, ladderDrawerOpen, isInteractiveTarget} =
    params;

  // Strictly lock ALL shortcuts during the ~1.2s reveal phase or finished certificate
  if (state.phase === 'revealing' || state.phase === 'finished') {
    return {type: 'none'};
  }

  if (key === 'Escape') {
    if (walkAwayDialogOpen) return {type: 'close_walkaway'};
    if (ladderDrawerOpen) return {type: 'close_drawer'};
    if (state.askClassOpen) return {type: 'close_ask_class'};
    if (state.phase === 'paused') return {type: 'toggle_pause'};
    return {type: 'none'};
  }

  // Block option/lifeline shortcuts whenever ANY overlay or pause modal is open
  if (walkAwayDialogOpen || ladderDrawerOpen || state.askClassOpen) {
    return {type: 'none'};
  }

  if (state.phase === 'paused') {
    if (
      !isInteractiveTarget &&
      (key === 'p' || key === 'P' || key === ' ')
    ) {
      return {type: 'toggle_pause'};
    }
    return {type: 'none'};
  }

  if (state.phase === 'correct_wait') {
    if (key === 'Enter' && !isInteractiveTarget) {
      return {type: 'advance_next'};
    }
    return {type: 'none'};
  }

  // Active playing phase
  const upper = key.toUpperCase();
  const idx = OPTION_LETTERS.indexOf(upper as (typeof OPTION_LETTERS)[number]);
  if (idx >= 0) {
    const currentQ = getCurrentQuestion(state);
    if (
      currentQ &&
      idx < currentQ.options.length &&
      !state.eliminatedOptionIndices.includes(idx)
    ) {
      return {type: 'select_option', optionIndex: idx};
    }
    return {type: 'none'};
  }

  if (key === 'Enter' && !isInteractiveTarget) {
    if (
      state.config.confirmationMode === 'confirm' &&
      state.selectedOptionIndex !== null
    ) {
      return {type: 'lock_answer'};
    }
    return {type: 'none'};
  }

  if (key === '1') return {type: 'use_fifty_fifty'};
  if (key === '2') return {type: 'open_ask_class'};
  if (key === '3') return {type: 'use_hint_or_swap'};

  if (
    !isInteractiveTarget &&
    (key === 'p' || key === 'P' || key === ' ')
  ) {
    return {type: 'toggle_pause'};
  }

  return {type: 'none'};
}

/**
 * Computes active gameplay duration in seconds, excluding any accumulated or ongoing pause/discussion intervals.
 */
export function computeMillionaireActiveDurationSeconds(
  state: MillionaireGameState,
  fallbackEndMs: number = Date.now(),
): number {
  const endMs = state.completedAtMs ?? fallbackEndMs;
  const rawElapsed = Math.max(0, endMs - state.startedAtMs);
  const ongoingPause =
    state.pausedAtMs !== null ? Math.max(0, endMs - state.pausedAtMs) : 0;
  const activeMs = Math.max(
    0,
    rawElapsed - state.accumulatedPauseMs - ongoingPause,
  );
  return Math.max(1, Math.round(activeMs / 1000));
}

export function resolveMillionaireTeamWinner(
  state: MillionaireGameState,
): 'left' | 'right' | 'draw' {
  if (state.playMode === 'local_teams') {
    const [pLeft, pRight] = state.teamPoints;
    if (pLeft > pRight) return 'left';
    if (pRight > pLeft) return 'right';
    const [cLeft, cRight] = state.teamCorrectCounts;
    if (cLeft > cRight) return 'left';
    if (cRight > cLeft) return 'right';
    return 'draw';
  }
  const endStatus: MillionaireEndStatus = state.endStatus ?? 'WALK_AWAY';
  return endStatus === 'WINNER'
    ? 'left'
    : endStatus === 'WALK_AWAY'
      ? 'draw'
      : 'right';
}

/**
 * Builds the `session_scores` IndexedDB payload strictly matching Tahap 6A + 6B specification
 * (no student full names, compatible with existing Core SessionScoreRecord schema).
 */
export function buildMillionaireSessionScorePayload(
  state: MillionaireGameState,
  pack: Pick<QuestionPackRecord, 'id' | 'level' | 'kelas' | 'phase' | 'subject'>,
  deviceClass: DeviceClass,
  completedAtMs: number = Date.now(),
): MillionaireSessionScorePayload {
  const gradeLabel = pack.kelas
    ? `${pack.level} Kelas ${pack.kelas}`
    : `${pack.level} Fase ${pack.phase as EducationPhase}`;

  const endStatus: MillionaireEndStatus = state.endStatus ?? 'WALK_AWAY';
  const durationSeconds = computeMillionaireActiveDurationSeconds(
    state,
    completedAtMs,
  );

  return {
    id: `score-${MILLIONAIRE_GAME_ID}-${completedAtMs}-${Math.random().toString(36).slice(2, 6)}`,
    game_id: MILLIONAIRE_GAME_ID,
    package_id: pack.id,
    grade: gradeLabel,
    phase: pack.phase,
    subject: pack.subject,
    team_names:
      state.playMode === 'local_teams'
        ? [state.teamNames[0], state.teamNames[1]]
        : ['Pendaki Kelas', 'Puncak Juara'],
    team_size: state.playMode === 'local_teams' ? 2 : 1,
    target_steps: state.ladder.length,
    turn_mode: `${state.playMode}_${state.config.confirmationMode}_${deviceClass}`,
    correct_count: state.correctCount,
    incorrect_count: state.incorrectCount,
    timeout_count: state.timeoutCount,
    final_position: state.reachedLevel,
    winner: resolveMillionaireTeamWinner(state),
    duration: durationSeconds,
    completed_at: completedAtMs,
    synced: false,
    device_class: deviceClass,
    ladder_size: state.ladder.length,
    reached_level: state.reachedLevel,
    points_earned: state.pointsEarned,
    end_status: endStatus,
    lifelines_used: [...state.lifelinesUsed],
  };
}
