import {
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

export const LADDER_SIZE_OPTIONS = [10, 15] as const;
export type LadderSizePreset = (typeof LADDER_SIZE_OPTIONS)[number];

export type ConfirmationMode = 'confirm' | 'direct';
export type DeviceClass = 'mobile' | 'tablet' | 'laptop' | 'ifp';
export type MillionaireEndStatus = 'WINNER' | 'WALK_AWAY' | 'WRONG';
export type MillionaireLifelineId = 'fifty_fifty';
export type MillionairePhase =
  | 'playing'
  | 'revealing'
  | 'correct_wait'
  | 'finished';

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

/**
 * Reserved V1.1 extension slots for Tahap 6B (Ask Class, Hint/Swap, Timer, Keyboard, Reduced Motion).
 * Kept cleanly typed so Tahap 6B plugs directly into the engine without refactoring 6A.
 */
export interface MillionaireV11ExtensionSlots {
  timerSeconds?: 0 | 30 | 45 | 60;
  enableAskClass?: boolean;
  enableHintOrSwap?: boolean;
  enableKeyboardNav?: boolean;
  reducedMotion?: boolean;
}

export interface MillionaireConfig {
  requestedLadderSize: LadderSizePreset;
  confirmationMode: ConfirmationMode;
  /** Extension slot for Tahap 6B features (inactive in 6A MVP) */
  v11?: MillionaireV11ExtensionSlots;
}

export const DEFAULT_MILLIONAIRE_CONFIG: MillionaireConfig = {
  requestedLadderSize: 10,
  confirmationMode: 'confirm',
};

export interface MillionaireGameState {
  config: MillionaireConfig;
  phase: MillionairePhase;
  ladder: MountainLadderRung[];
  questions: MillionaireQuestion[];
  /** 0-based index into `ladder` and `questions` */
  currentStepIndex: number;
  /** Highest 1-based rung successfully conquered (0 before Pos 1 is answered) */
  reachedLevel: number;
  /** Current secured altitude (MDPL) of the highest conquered rung */
  currentAltitude: number;
  /** Option index currently highlighted in Amber before locking */
  selectedOptionIndex: number | null;
  /** Option index locked in during the 1.2s reveal pause and evaluation */
  lockedOptionIndex: number | null;
  /** Option indices removed by 50:50 on the current question only */
  eliminatedOptionIndices: number[];
  /** Lifelines consumed during this expedition */
  lifelinesUsed: MillionaireLifelineId[];
  /** Correct option index revealed on the current question */
  revealedCorrectIndex: number | null;
  correctCount: number;
  incorrectCount: number;
  /** Final earned MDPL points when finished */
  pointsEarned: number;
  endStatus: MillionaireEndStatus | null;
  startedAtMs: number;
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

/**
 * Extracts ONLY `pilihan_ganda` and `boolean` questions from Universal Question Schema records.
 * - Adapts `boolean` automatically into 2 crisp options (`A: Benar`, `B: Salah` or custom pack labels).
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
    const difficultyRank = normalizeDifficultyRank(
      record.payload?.difficulty ?? record.payload?.tingkat_kesulitan,
    );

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
  return ciIdx >= 0 ? ciIdx : 0;
}

export function createInitialMillionaireState(
  config: MillionaireConfig,
  playableQuestions: readonly MillionaireQuestion[],
  startedAtMs: number = Date.now(),
): MillionaireGameState {
  const ladder = buildMountainLadder(
    config.requestedLadderSize,
    playableQuestions.length,
  );
  const selectedQuestions = playableQuestions.slice(0, ladder.length);

  return {
    config,
    phase: ladder.length > 0 ? 'playing' : 'finished',
    ladder,
    questions: selectedQuestions,
    currentStepIndex: 0,
    reachedLevel: 0,
    currentAltitude: 0,
    selectedOptionIndex: null,
    lockedOptionIndex: null,
    eliminatedOptionIndices: [],
    lifelinesUsed: [],
    revealedCorrectIndex: null,
    correctCount: 0,
    incorrectCount: 0,
    pointsEarned: 0,
    endStatus: ladder.length > 0 ? null : 'WALK_AWAY',
    startedAtMs,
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
  const used = state.lifelinesUsed.includes('fifty_fifty');
  if (used) {
    return {available: false, used: true, reason: 'Sudah dipakai'};
  }
  if (state.phase !== 'playing') {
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

  // Fisher-Yates shuffle wrong indices with injectable RNG
  const shuffled = [...wrongIndices];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.max(0, Math.min(0.999999, rng())) * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }

  // Eliminate 2 wrong options (keeping correct + 1 distractor for 4-option questions)
  const eliminated = shuffled.slice(0, 2).sort((a, b) => a - b);
  const clearedSelection =
    state.selectedOptionIndex !== null &&
    eliminated.includes(state.selectedOptionIndex)
      ? null
      : state.selectedOptionIndex;

  return {
    applied: true,
    nextState: {
      ...state,
      selectedOptionIndex: clearedSelection,
      eliminatedOptionIndices: eliminated,
      lifelinesUsed: [...state.lifelinesUsed, 'fifty_fifty'],
    },
  };
}

/**
 * Handles tapping an option (A–D).
 * - Blocked completely during 'revealing', 'correct_wait', or 'finished' (anti-rapid-tap!).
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
  if (state.phase !== 'playing') {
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

  // Confirm mode: tapping an already-selected option locks it in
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
  if (state.phase !== 'playing' || state.selectedOptionIndex === null) {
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
 * Resolves the ~1.2s reveal beat:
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
        revealedCorrectIndex: correctIdx,
        correctCount: state.correctCount + 1,
      },
    };
  }

  // Wrong answer -> falls back safely to highest passed Safe Haven (or 0)
  const safeHavenPoints = getSecuredSafeHavenAltitude(
    state.ladder,
    state.reachedLevel,
  );

  return {
    outcome: 'wrong',
    nextState: {
      ...state,
      phase: 'finished',
      revealedCorrectIndex: correctIdx,
      incorrectCount: state.incorrectCount + 1,
      pointsEarned: safeHavenPoints,
      endStatus: 'WRONG',
      completedAtMs: nowMs,
    },
  };
}

/**
 * Advances to the next Pos on the ladder after a correct answer celebration.
 */
export function advanceToNextPos(
  state: MillionaireGameState,
): MillionaireGameState {
  if (state.phase !== 'correct_wait') return state;
  const nextIdx = state.currentStepIndex + 1;
  if (nextIdx >= state.ladder.length) return state;

  return {
    ...state,
    phase: 'playing',
    currentStepIndex: nextIdx,
    selectedOptionIndex: null,
    lockedOptionIndex: null,
    eliminatedOptionIndices: [],
    revealedCorrectIndex: null,
  };
}

/**
 * Safe Walk Away ("Berhenti & Simpan Pos"):
 * Allowed ONLY while in 'playing' (blocked during 'revealing' so rapid taps cannot exploit it).
 * Secures the player's current conquered altitude (`currentAltitude`, 0 if still on Pos 1).
 */
export function walkAwaySafe(
  state: MillionaireGameState,
  nowMs: number = Date.now(),
): {walkedAway: boolean; nextState: MillionaireGameState} {
  if (state.phase !== 'playing') {
    return {walkedAway: false, nextState: state};
  }
  return {
    walkedAway: true,
    nextState: {
      ...state,
      phase: 'finished',
      pointsEarned: state.currentAltitude,
      endStatus: 'WALK_AWAY',
      completedAtMs: nowMs,
    },
  };
}

/**
 * Builds the `session_scores` IndexedDB payload strictly matching Tahap 6A specification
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
  const durationSeconds = Math.max(
    1,
    Math.round(
      Math.max(0, (state.completedAtMs ?? completedAtMs) - state.startedAtMs) /
        1000,
    ),
  );

  return {
    id: `score-${MILLIONAIRE_GAME_ID}-${completedAtMs}-${Math.random().toString(36).slice(2, 6)}`,
    game_id: MILLIONAIRE_GAME_ID,
    package_id: pack.id,
    grade: gradeLabel,
    phase: pack.phase,
    subject: pack.subject,
    team_names: ['Pendaki Kelas', 'Puncak Juara'],
    team_size: 1,
    target_steps: state.ladder.length,
    turn_mode: `${state.config.confirmationMode}_${deviceClass}`,
    correct_count: state.correctCount,
    incorrect_count: state.incorrectCount,
    timeout_count: 0,
    final_position: state.reachedLevel,
    winner: endStatus === 'WINNER' ? 'left' : endStatus === 'WALK_AWAY' ? 'draw' : 'right',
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
