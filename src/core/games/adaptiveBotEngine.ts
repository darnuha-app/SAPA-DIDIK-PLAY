import {
  recordToUniversalItem,
  type GroupEntry,
  type PairEntry,
  type UniversalQuestionItem,
} from '../questions/universalSchema';
import type {
  EducationPhase,
  QuestionItemRecord,
  QuestionType,
} from '../storage/schema';

export const BOT_DIFFICULTIES = ['easy', 'medium', 'hard'] as const;

export type BotDifficulty = (typeof BOT_DIFFICULTIES)[number];

export const BOT_DIFFICULTY_LABELS: Record<BotDifficulty, string> = {
  easy: 'Santai (Mudah)',
  medium: 'Tangkas (Sedang)',
  hard: 'Juara (Sulit)',
};

export interface BotThinkingPhrases {
  reading: string;
  thinking: string;
  hesitating: string;
  ready: string;
}

export interface BotProfile {
  id: string;
  difficulty: BotDifficulty;
  displayName: string;
  badgeLabel: string;
  avatarEmoji: string;
  description: string;
  /** Baseline accuracy probability in [0, 1] before adaptive adjustments */
  baseAccuracy: number;
  /** Minimum human-like response delay in milliseconds */
  minThinkMs: number;
  /** Maximum human-like response delay in milliseconds */
  maxThinkMs: number;
  /** Average reading milliseconds per word */
  msPerWord: number;
  /** Extra thinking time per detected math/LaTeX formula block */
  formulaPenaltyMs: number;
  /** Probability of showing natural hesitation before answering */
  hesitationChance: number;
  /**
   * Gentle educational rubber-banding strength (0 = disabled).
   * Helps keep Easy matches encouraging for young learners without making Hard unfair.
   */
  rubberBandStrength: number;
  phrases: BotThinkingPhrases;
}

export const BOT_PROFILES: Record<BotDifficulty, BotProfile> = {
  easy: {
    id: 'bot_raka_easy',
    difficulty: 'easy',
    displayName: 'Kak Raka',
    badgeLabel: 'Santai',
    avatarEmoji: '🤖',
    description: 'Lawan santai untuk berlatih dengan tenang tanpa terburu-buru.',
    baseAccuracy: 0.58,
    minThinkMs: 2600,
    maxThinkMs: 9200,
    msPerWord: 210,
    formulaPenaltyMs: 900,
    hesitationChance: 0.34,
    rubberBandStrength: 0.14,
    phrases: {
      reading: 'Kak Raka sedang membaca soal...',
      thinking: 'Kak Raka sedang memikirkan jawaban...',
      hesitating: 'Kak Raka masih menimbang pilihannya...',
      ready: 'Kak Raka sudah menentukan jawaban!',
    },
  },
  medium: {
    id: 'bot_sapabot_medium',
    difficulty: 'medium',
    displayName: 'SapaBot',
    badgeLabel: 'Tangkas',
    avatarEmoji: '🦊',
    description: 'Lawan seimbang dengan ritme membaca dan berpikir yang alami.',
    baseAccuracy: 0.77,
    minThinkMs: 1850,
    maxThinkMs: 7000,
    msPerWord: 155,
    formulaPenaltyMs: 650,
    hesitationChance: 0.22,
    rubberBandStrength: 0.06,
    phrases: {
      reading: 'SapaBot sedang membaca soal...',
      thinking: 'SapaBot sedang menghitung jawabannya...',
      hesitating: 'SapaBot mengecek ulang pilihannya...',
      ready: 'SapaBot siap mengunci jawaban!',
    },
  },
  hard: {
    id: 'bot_cendekia_hard',
    difficulty: 'hard',
    displayName: 'Prof. Cendekia',
    badgeLabel: 'Juara',
    avatarEmoji: '🦉',
    description: 'Lawan cepat dan teliti untuk menguji ketangkasan terbaikmu.',
    baseAccuracy: 0.91,
    minThinkMs: 1150,
    maxThinkMs: 4800,
    msPerWord: 105,
    formulaPenaltyMs: 420,
    hesitationChance: 0.1,
    rubberBandStrength: 0,
    phrases: {
      reading: 'Prof. Cendekia memindai soal...',
      thinking: 'Prof. Cendekia menyusun jawaban cepat...',
      hesitating: 'Prof. Cendekia memverifikasi detail soal...',
      ready: 'Prof. Cendekia mengunci jawaban!',
    },
  },
};

export interface BotContext {
  difficulty: BotDifficulty;
  /** Optional Curriculum Merdeka phase to tune reading tempo for younger/older learners */
  phase?: EducationPhase;
  /** 0-based round index inside the current match */
  roundIndex?: number;
  /** Human player's current score (used for gentle rubber-banding on Easy/Medium) */
  humanScore?: number;
  /** Bot's current score */
  botScore?: number;
  /** Consecutive correct answers by human player */
  humanStreak?: number;
  /** Consecutive incorrect/missed answers by human player */
  humanMissStreak?: number;
  /** Optional per-question countdown limit in milliseconds (bot never exceeds 85% of it) */
  roundTimeLimitMs?: number;
  /** Optional pool of plausible distractors for media_clue or custom prompts */
  distractorPool?: readonly string[];
  /** Optional partial profile override for game-specific tuning */
  profileOverrides?: Partial<Omit<BotProfile, 'phrases'>> & {
    phrases?: Partial<BotThinkingPhrases>;
  };
  /** Optional deterministic RNG returning numbers in [0, 1); defaults to Math.random */
  rng?: () => number;
}

export type BotSelectedAnswer =
  | {
      questionType: 'pilihan_ganda';
      selectedOption: string;
      selectedIndex: number;
    }
  | {
      questionType: 'boolean';
      selectedLabel: string;
    }
  | {
      questionType: 'pair';
      pairs: PairEntry[];
    }
  | {
      questionType: 'sequence';
      steps: string[];
    }
  | {
      questionType: 'group';
      assignments: GroupEntry[];
    }
  | {
      questionType: 'media_clue';
      textAnswer: string;
    }
  | {
      questionType: 'generic';
      selectedOption: string;
      selectedIndex: number;
    };

export interface BotDecision {
  botId: string;
  botName: string;
  difficulty: BotDifficulty;
  isCorrect: boolean;
  /** Effective accuracy probability [0, 1] used for this turn */
  effectiveAccuracy: number;
  /** Total simulated delay before the bot commits its answer (ms) */
  thinkDurationMs: number;
  /** Portion of thinkDurationMs spent reading the prompt (ms) */
  readingMs: number;
  /** Whether the bot exhibited natural hesitation before answering */
  hesitated: boolean;
  /** Perceived confidence score in [0.15, 0.99] for subtle UI cues */
  confidence: number;
  /** Concrete answer payload matching the question type */
  answer: BotSelectedAnswer;
  /** Friendly, non-mocking Indonesian status message */
  statusMessage: string;
}

export interface GenericBotQuestionInput {
  prompt: string;
  questionType?: QuestionType;
  options?: readonly string[];
  correctAnswer?: string;
}

export type BotThinkingPhase = 'reading' | 'thinking' | 'hesitating' | 'ready';

export interface BotThinkingStep {
  phase: BotThinkingPhase;
  /** Offset in ms from question start when this phase begins */
  atMs: number;
  /** Child-safe Indonesian status message */
  message: string;
}

const QUESTION_TYPE_TIME_FACTOR: Record<QuestionType, number> = {
  boolean: 0.85,
  pilihan_ganda: 1.0,
  media_clue: 1.08,
  pair: 1.25,
  sequence: 1.3,
  group: 1.35,
};

const PHASE_TEMPO_FACTOR: Record<EducationPhase, number> = {
  A: 1.18,
  B: 1.1,
  C: 1.02,
  D: 0.96,
  E: 0.92,
  F: 0.9,
};

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

function hashSeedString(seed: string): number {
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

/**
 * Creates a fast, deterministic Mulberry32 PRNG returning values in [0, 1).
 * Ideal for reproducible unit tests, replays, and consistent offline simulation.
 */
export function createSeededRng(seed: number | string): () => number {
  let state =
    typeof seed === 'string'
      ? hashSeedString(seed)
      : (Math.floor(seed) >>> 0) || 1;

  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function isBotDifficulty(value: unknown): value is BotDifficulty {
  return (
    typeof value === 'string' &&
    (BOT_DIFFICULTIES as readonly string[]).includes(value)
  );
}

export function getBotProfile(
  difficulty: BotDifficulty,
  overrides?: BotContext['profileOverrides'],
): BotProfile {
  const base = BOT_PROFILES[difficulty] ?? BOT_PROFILES.medium;
  if (!overrides) {
    return base;
  }
  return {
    ...base,
    ...overrides,
    phrases: {
      ...base.phrases,
      ...(overrides.phrases ?? {}),
    },
  };
}

/**
 * Counts readable words and LaTeX math formula expressions inside a prompt
 * so longer or formula-heavy questions naturally take longer for the bot to read.
 */
export function analyzePromptComplexity(prompt: string): {
  wordCount: number;
  formulaCount: number;
} {
  const trimmed = prompt.trim();
  if (!trimmed) {
    return {wordCount: 0, formulaCount: 0};
  }

  const blockMathMatches = trimmed.match(/\$\$[\s\S]*?\$\$/g) ?? [];
  const withoutBlockMath = trimmed.replace(/\$\$[\s\S]*?\$\$/g, ' ');
  const inlineMathMatches = withoutBlockMath.match(/\$[^$\n]+?\$/g) ?? [];
  const rawLatexCommands =
    trimmed.match(/\\(?:frac|sqrt|sum|int|times|div|leq|geq|neq|pi|theta)/g) ??
    [];

  const formulaCount = Math.max(
    blockMathMatches.length + inlineMathMatches.length,
    Math.ceil(rawLatexCommands.length / 2),
  );

  const plainText = withoutBlockMath
    .replace(/\$[^$\n]+?\$/g, ' rumus ')
    .replace(/[^\p{L}\p{N}\s]+/gu, ' ')
    .trim();

  const words = plainText ? plainText.split(/\s+/).filter(Boolean) : [];
  return {
    wordCount: words.length,
    formulaCount,
  };
}

/**
 * Estimates natural human reading time in milliseconds based on prompt words,
 * math formulas, question type, and student education phase.
 */
export function estimateQuestionReadingMs(params: {
  prompt: string;
  profile: BotProfile;
  questionType?: QuestionType;
  phase?: EducationPhase;
}): number {
  const {wordCount, formulaCount} = analyzePromptComplexity(params.prompt);
  const typeFactor = params.questionType
    ? QUESTION_TYPE_TIME_FACTOR[params.questionType]
    : 1;
  const phaseFactor = params.phase ? PHASE_TEMPO_FACTOR[params.phase] : 1;

  const baseReading =
    650 +
    Math.min(wordCount, 45) * params.profile.msPerWord +
    Math.min(formulaCount, 4) * params.profile.formulaPenaltyMs;

  return Math.round(baseReading * typeFactor * phaseFactor);
}

/**
 * Computes effective bot accuracy for the current round, applying gentle
 * anti-frustration rubber-banding on Easy/Medium while keeping Hard strictly fair.
 */
export function computeAdaptiveAccuracy(context: BotContext): number {
  const profile = getBotProfile(context.difficulty, context.profileOverrides);
  let accuracy = profile.baseAccuracy;

  const strength = clamp(profile.rubberBandStrength, 0, 0.25);
  if (strength > 0) {
    const humanScore = context.humanScore ?? 0;
    const botScore = context.botScore ?? 0;
    const scoreDelta = humanScore - botScore;
    const missStreak = Math.max(0, context.humanMissStreak ?? 0);
    const hitStreak = Math.max(0, context.humanStreak ?? 0);

    // If the student is falling behind or struggling on consecutive questions, soften the bot gently
    if (scoreDelta <= -2 || missStreak >= 2) {
      const pressure = Math.min(
        1,
        (scoreDelta <= -2 ? Math.abs(scoreDelta) / 4 : 0) +
          (missStreak >= 2 ? 0.5 : 0),
      );
      accuracy -= strength * pressure;
    } else if (scoreDelta >= 3 || hitStreak >= 4) {
      // If the student is cruising comfortably ahead, sharpen the bot slightly to keep tension fun
      const boost = Math.min(1, Math.max(scoreDelta / 6, hitStreak / 8));
      accuracy += strength * 0.55 * boost;
    }
  }

  return Number(clamp(accuracy, 0.25, 0.96).toFixed(4));
}

function isQuestionItemRecord(
  input: UniversalQuestionItem | QuestionItemRecord,
): input is QuestionItemRecord {
  return 'questionType' in input && 'prompt' in input;
}

function pickWrongOption(
  options: readonly string[],
  correctAnswer: string,
  rng: () => number,
): {selectedOption: string; selectedIndex: number} {
  const distractors: Array<{text: string; index: number; weight: number}> = [];
  const targetLen = Math.max(1, correctAnswer.length);

  options.forEach((opt, index) => {
    if (opt !== correctAnswer) {
      // Slightly prefer distractors of similar length so wrong guesses feel plausible
      const lengthRatio =
        1 / (1 + Math.abs(opt.length - targetLen) / Math.max(8, targetLen));
      distractors.push({text: opt, index, weight: 0.4 + lengthRatio});
    }
  });

  if (distractors.length === 0) {
    const fallbackIndex = options.length > 0 ? 0 : -1;
    return {
      selectedOption: options[0] ?? '',
      selectedIndex: fallbackIndex,
    };
  }

  const totalWeight = distractors.reduce((acc, item) => acc + item.weight, 0);
  let cursor = rng() * totalWeight;
  for (const item of distractors) {
    cursor -= item.weight;
    if (cursor <= 0) {
      return {selectedOption: item.text, selectedIndex: item.index};
    }
  }

  const last = distractors[distractors.length - 1];
  return {selectedOption: last.text, selectedIndex: last.index};
}

function buildWrongPairs(
  pasangan: readonly PairEntry[],
  rng: () => number,
): PairEntry[] {
  const clone = pasangan.map((p) => ({kiri: p.kiri, kanan: p.kanan}));
  if (clone.length < 2) {
    return clone;
  }
  const idxA = Math.floor(rng() * (clone.length - 1));
  const idxB = idxA + 1;
  const tempRight = clone[idxA].kanan;
  clone[idxA].kanan = clone[idxB].kanan;
  clone[idxB].kanan = tempRight;
  return clone;
}

function buildWrongSequence(
  urutan: readonly string[],
  rng: () => number,
): string[] {
  const clone = [...urutan];
  if (clone.length < 2) {
    return clone;
  }
  const idxA = Math.floor(rng() * (clone.length - 1));
  const idxB = idxA + 1;
  const temp = clone[idxA];
  clone[idxA] = clone[idxB];
  clone[idxB] = temp;
  return clone;
}

function buildWrongGroups(
  kategori: readonly string[],
  itemKategori: readonly GroupEntry[],
  rng: () => number,
): GroupEntry[] {
  const clone = itemKategori.map((entry) => ({
    teks: entry.teks,
    kategori: entry.kategori,
  }));
  if (clone.length === 0 || kategori.length < 2) {
    return clone;
  }
  const flipIndex = Math.floor(rng() * clone.length);
  const currentCat = clone[flipIndex].kategori;
  const altCategories = kategori.filter((c) => c !== currentCat);
  if (altCategories.length > 0) {
    const chosenCat =
      altCategories[Math.floor(rng() * altCategories.length)] ??
      altCategories[0];
    clone[flipIndex].kategori = chosenCat;
  }
  return clone;
}

function buildBotAnswerForUniversalItem(
  item: UniversalQuestionItem,
  isCorrect: boolean,
  rng: () => number,
  distractorPool?: readonly string[],
): {answer: BotSelectedAnswer; resolvedCorrect: boolean} {
  switch (item.tipe) {
    case 'pilihan_ganda': {
      const correctIdx = item.opsi.findIndex((o) => o === item.kunci);
      if (isCorrect) {
        return {
          resolvedCorrect: true,
          answer: {
            questionType: 'pilihan_ganda',
            selectedOption: item.kunci,
            selectedIndex: correctIdx >= 0 ? correctIdx : 0,
          },
        };
      }
      const hasDistractor = item.opsi.some((o) => o !== item.kunci);
      if (!hasDistractor) {
        return {
          resolvedCorrect: true,
          answer: {
            questionType: 'pilihan_ganda',
            selectedOption: item.kunci,
            selectedIndex: correctIdx >= 0 ? correctIdx : 0,
          },
        };
      }
      const wrong = pickWrongOption(item.opsi, item.kunci, rng);
      return {
        resolvedCorrect: false,
        answer: {
          questionType: 'pilihan_ganda',
          selectedOption: wrong.selectedOption,
          selectedIndex: wrong.selectedIndex,
        },
      };
    }

    case 'boolean': {
      const selectedLabel = isCorrect
        ? item.kunci
        : item.kunci === item.label_benar
          ? item.label_salah
          : item.label_benar;
      return {
        resolvedCorrect: selectedLabel === item.kunci,
        answer: {
          questionType: 'boolean',
          selectedLabel,
        },
      };
    }

    case 'pair': {
      const pairs = isCorrect
        ? item.pasangan.map((p) => ({kiri: p.kiri, kanan: p.kanan}))
        : buildWrongPairs(item.pasangan, rng);
      return {
        resolvedCorrect: isCorrect || item.pasangan.length < 2,
        answer: {
          questionType: 'pair',
          pairs,
        },
      };
    }

    case 'sequence': {
      const steps = isCorrect
        ? [...item.urutan]
        : buildWrongSequence(item.urutan, rng);
      return {
        resolvedCorrect: isCorrect || item.urutan.length < 2,
        answer: {
          questionType: 'sequence',
          steps,
        },
      };
    }

    case 'group': {
      const assignments = isCorrect
        ? item.item_kategori.map((e) => ({teks: e.teks, kategori: e.kategori}))
        : buildWrongGroups(item.kategori, item.item_kategori, rng);
      return {
        resolvedCorrect:
          isCorrect ||
          item.item_kategori.length === 0 ||
          item.kategori.length < 2,
        answer: {
          questionType: 'group',
          assignments,
        },
      };
    }

    case 'media_clue': {
      if (isCorrect) {
        return {
          resolvedCorrect: true,
          answer: {
            questionType: 'media_clue',
            textAnswer: item.jawaban,
          },
        };
      }
      const plausibleDistractors = (distractorPool ?? []).filter(
        (candidate) =>
          candidate.trim().length > 0 &&
          candidate.trim().toLowerCase() !== item.jawaban.trim().toLowerCase(),
      );
      const wrongText =
        plausibleDistractors.length > 0
          ? plausibleDistractors[
              Math.floor(rng() * plausibleDistractors.length)
            ] ?? ''
          : '';
      return {
        resolvedCorrect: false,
        answer: {
          questionType: 'media_clue',
          textAnswer: wrongText,
        },
      };
    }
  }
}

function computeTimingAndState(params: {
  prompt: string;
  questionType?: QuestionType;
  profile: BotProfile;
  context: BotContext;
  isCorrect: boolean;
  rng: () => number;
}): {
  thinkDurationMs: number;
  readingMs: number;
  hesitated: boolean;
  confidence: number;
} {
  const {prompt, questionType, profile, context, isCorrect, rng} = params;

  const rawReadingMs = estimateQuestionReadingMs({
    prompt,
    profile,
    questionType,
    phase: context.phase,
  });

  // Bell-like triangular variance centered near 1.0 (more natural than flat uniform)
  const variance = 0.78 + ((rng() + rng()) / 2) * 0.44;
  // Slightly higher hesitation likelihood when the bot is unsure (wrong answers)
  const hesitationProb = clamp(
    profile.hesitationChance + (isCorrect ? -0.05 : 0.16),
    0.04,
    0.75,
  );
  const hesitated = rng() < hesitationProb;
  const hesitationExtraMs = hesitated ? Math.round(520 + rng() * 880) : 0;

  // Easy bot slows down subtly when student is trailing so it feels less stressful
  const trailingBonusMs =
    profile.rubberBandStrength > 0 &&
    ((context.humanScore ?? 0) - (context.botScore ?? 0) <= -2 ||
      (context.humanMissStreak ?? 0) >= 2)
      ? Math.round(450 * (profile.rubberBandStrength / 0.14))
      : 0;

  const rawTotalMs = Math.round(
    rawReadingMs * variance + hesitationExtraMs + trailingBonusMs,
  );

  const timeLimitCeilingMs =
    typeof context.roundTimeLimitMs === 'number' &&
    Number.isFinite(context.roundTimeLimitMs) &&
    context.roundTimeLimitMs > 0
      ? Math.max(600, Math.floor(context.roundTimeLimitMs * 0.85))
      : profile.maxThinkMs;

  const maxAllowedMs = Math.min(profile.maxThinkMs, timeLimitCeilingMs);
  const minAllowedMs = Math.min(profile.minThinkMs, maxAllowedMs);
  const thinkDurationMs = Math.round(
    clamp(rawTotalMs, minAllowedMs, maxAllowedMs),
  );

  const readingMs = Math.round(
    clamp(rawReadingMs * 0.52, thinkDurationMs * 0.28, thinkDurationMs * 0.65),
  );

  const baseConfidence = isCorrect
    ? 0.72 + rng() * 0.24 - (hesitated ? 0.12 : 0)
    : 0.3 + rng() * 0.32 - (hesitated ? 0.08 : 0);
  const confidence = Number(clamp(baseConfidence, 0.15, 0.99).toFixed(2));

  return {thinkDurationMs, readingMs, hesitated, confidence};
}

/**
 * Generates a realistic, offline Bot opponent turn for any SapaDidik Universal Question
 * (supports all 6 official question types and accepts both UniversalQuestionItem & QuestionItemRecord).
 */
export function generateBotDecision(
  question: UniversalQuestionItem | QuestionItemRecord,
  context: BotContext,
): BotDecision {
  const universalItem = isQuestionItemRecord(question)
    ? recordToUniversalItem(question)
    : question;

  const rng = context.rng ?? Math.random;
  const profile = getBotProfile(context.difficulty, context.profileOverrides);
  const effectiveAccuracy = computeAdaptiveAccuracy(context);
  const rolledCorrect = rng() < effectiveAccuracy;

  const {answer, resolvedCorrect} = buildBotAnswerForUniversalItem(
    universalItem,
    rolledCorrect,
    rng,
    context.distractorPool,
  );

  const timing = computeTimingAndState({
    prompt: universalItem.pertanyaan,
    questionType: universalItem.tipe,
    profile,
    context,
    isCorrect: resolvedCorrect,
    rng,
  });

  return {
    botId: profile.id,
    botName: profile.displayName,
    difficulty: profile.difficulty,
    isCorrect: resolvedCorrect,
    effectiveAccuracy,
    thinkDurationMs: timing.thinkDurationMs,
    readingMs: timing.readingMs,
    hesitated: timing.hesitated,
    confidence: timing.confidence,
    answer,
    statusMessage: profile.phrases.ready,
  };
}

/**
 * Lightweight fallback for custom mini-games that do not use the full UniversalQuestionItem envelope
 * (e.g., rapid mental math duels, custom card choices, or ladder trivia).
 */
export function generateGenericBotDecision(
  input: GenericBotQuestionInput,
  context: BotContext,
): BotDecision {
  const rng = context.rng ?? Math.random;
  const profile = getBotProfile(context.difficulty, context.profileOverrides);
  const effectiveAccuracy = computeAdaptiveAccuracy(context);
  const rolledCorrect = rng() < effectiveAccuracy;

  const options = input.options ?? [];
  const correctAnswer = input.correctAnswer ?? options[0] ?? '';

  let selectedOption = correctAnswer;
  let selectedIndex = options.findIndex((o) => o === correctAnswer);
  let resolvedCorrect = rolledCorrect;

  if (!rolledCorrect) {
    if (options.length > 1 && options.some((o) => o !== correctAnswer)) {
      const wrong = pickWrongOption(options, correctAnswer, rng);
      selectedOption = wrong.selectedOption;
      selectedIndex = wrong.selectedIndex;
      resolvedCorrect = false;
    } else if (options.length === 0) {
      selectedOption = '';
      selectedIndex = -1;
      resolvedCorrect = false;
    } else {
      // Only 1 option existed, cannot pick a distinct wrong option
      resolvedCorrect = true;
    }
  }

  const timing = computeTimingAndState({
    prompt: input.prompt,
    questionType: input.questionType,
    profile,
    context,
    isCorrect: resolvedCorrect,
    rng,
  });

  return {
    botId: profile.id,
    botName: profile.displayName,
    difficulty: profile.difficulty,
    isCorrect: resolvedCorrect,
    effectiveAccuracy,
    thinkDurationMs: timing.thinkDurationMs,
    readingMs: timing.readingMs,
    hesitated: timing.hesitated,
    confidence: timing.confidence,
    answer: {
      questionType: 'generic',
      selectedOption,
      selectedIndex,
    },
    statusMessage: profile.phrases.ready,
  };
}

/**
 * Breaks a BotDecision into 3–4 natural visual status phases so game plugins
 * can show realistic "Sedang membaca..." -> "Sedang berpikir..." indicators.
 */
export function createBotThinkingTimeline(
  decision: BotDecision,
  profileOverrides?: BotContext['profileOverrides'],
): BotThinkingStep[] {
  const profile = getBotProfile(decision.difficulty, profileOverrides);
  const steps: BotThinkingStep[] = [
    {
      phase: 'reading',
      atMs: 0,
      message: profile.phrases.reading,
    },
  ];

  const thinkAtMs = Math.min(
    decision.readingMs,
    Math.max(200, decision.thinkDurationMs - 300),
  );
  steps.push({
    phase: 'thinking',
    atMs: thinkAtMs,
    message: profile.phrases.thinking,
  });

  if (decision.hesitated && decision.thinkDurationMs - thinkAtMs >= 500) {
    const hesitateAtMs = Math.round(
      thinkAtMs + (decision.thinkDurationMs - thinkAtMs) * 0.55,
    );
    steps.push({
      phase: 'hesitating',
      atMs: hesitateAtMs,
      message: profile.phrases.hesitating,
    });
  }

  steps.push({
    phase: 'ready',
    atMs: decision.thinkDurationMs,
    message: profile.phrases.ready,
  });

  return steps;
}

/**
 * Schedules a BotDecision with browser-safe timers and returns a guaranteed `cancel()`
 * cleanup function so React plugins never leak timers on unmount or round reset.
 */
export function scheduleBotDecision(
  decision: BotDecision,
  callbacks: {
    onPhaseChange?: (step: BotThinkingStep) => void;
    onAnswer: (decision: BotDecision) => void;
  },
  profileOverrides?: BotContext['profileOverrides'],
): () => void {
  let cancelled = false;
  const timerIds: ReturnType<typeof setTimeout>[] = [];
  const timeline = createBotThinkingTimeline(decision, profileOverrides);

  for (const step of timeline) {
    if (step.atMs <= 0) {
      if (!cancelled) {
        callbacks.onPhaseChange?.(step);
      }
      continue;
    }

    const id = setTimeout(() => {
      if (cancelled) return;
      callbacks.onPhaseChange?.(step);
      if (step.phase === 'ready') {
        callbacks.onAnswer(decision);
      }
    }, step.atMs);
    timerIds.push(id);
  }

  // Edge guard: if thinkDurationMs were 0, still deliver onAnswer asynchronously
  if (decision.thinkDurationMs <= 0) {
    const id = setTimeout(() => {
      if (cancelled) return;
      callbacks.onAnswer(decision);
    }, 0);
    timerIds.push(id);
  }

  return () => {
    cancelled = true;
    for (const id of timerIds) {
      clearTimeout(id);
    }
    timerIds.length = 0;
  };
}
