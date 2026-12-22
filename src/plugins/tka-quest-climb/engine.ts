import {
  BOT_PROFILES,
  isMultiSelectMcq,
  recordToUniversalItem,
  type BooleanItem,
  type BotDifficulty,
  type EducationPhase,
  type GroupEntry,
  type GroupItem,
  type PairEntry,
  type PairItem,
  type PilihanGandaItem,
  type PlayMode,
  type QuestionItemRecord,
  type QuestionPackRecord,
  type QuestionType,
  type SequenceItem,
  type SessionScoreRecord,
  type SessionWinnerSide,
  type UniversalQuestionItem,
  type VisualType,
} from '../../sdk';

// ============================================================================
// GAME 07: MISI PUNCAK TKA! (TKA QUEST CLIMB — STAGE 10A PURE ENGINE)
// ============================================================================

export const TKA_GAME_ID = 'tka_quest_climb' as const;

export const TKA_SUPPORTED_TYPES: readonly QuestionType[] = [
  'pilihan_ganda',
  'boolean',
  'group',
  'pair',
  'sequence',
];

export const TKA_SUPPORTED_PHASES: readonly EducationPhase[] = [
  'B',
  'C',
  'D',
  'E',
  'F',
];

export const TKA_SUPPORTED_PLAY_MODES: readonly PlayMode[] = [
  'solo',
  'vs_bot',
  'local_teams',
];

export const TKA_GROUP_MAX_CATEGORIES = 4;
export const TKA_BASE_POINTS_PER_ITEM = 100;
export const TKA_COMBO_STEP_BONUS = 15;
export const TKA_COMBO_MAX_BONUS = 45;

export type TkaGameMode = 'ekspedisi' | 'tryout_sim';
export type TkaComplexScoringMode = 'partial_fair' | 'strict_tka';
export type TkaExpeditionTimerSec = 0 | 90 | 150;
export type TkaTryoutPaceMode = 'standard_150s' | 'fast_90s' | 'untimed';
export type TkaDeviceClass = 'mobile' | 'tablet' | 'desktop' | 'ifp';

export type TkaAdapterKind =
  | 'pg_single'
  | 'pg_complex'
  | 'boolean'
  | 'group'
  | 'pair'
  | 'sequence';

export const TKA_ADAPTER_LABELS: Record<TkaAdapterKind, string> = {
  pg_single: 'PG Biasa',
  pg_complex: 'PG Kompleks',
  boolean: 'Benar / Salah',
  group: 'Kategori Pernyataan',
  pair: 'Menjodohkan',
  sequence: 'Urutan Langkah',
};

export const TKA_TACTIC_5050_LIMIT = 2;
export const TKA_TACTIC_SOROT_LIMIT = 2;

export type TkaTacticId = '50_50' | 'sorot_metode' | 'pos_cadangan';

export interface TkaStage10BSlots {
  playModeExtension: PlayMode;
  botDifficulty: BotDifficulty;
  teamNames: [string, string];
  scratchpadEnabled: boolean;
  tacticsEnabled: boolean;
  keyboardShortcutsEnabled: boolean;
  reducedMotionOverride: boolean | null;
}

export const DEFAULT_STAGE_10B_SLOTS: TkaStage10BSlots = {
  playModeExtension: 'solo',
  botDifficulty: 'medium',
  teamNames: ['Regu Alfa', 'Regu Beta'],
  scratchpadEnabled: true,
  tacticsEnabled: true,
  keyboardShortcutsEnabled: true,
  reducedMotionOverride: null,
};

export interface TkaConfig {
  gameMode: TkaGameMode;
  expeditionTimerSec: TkaExpeditionTimerSec;
  tryoutPaceMode: TkaTryoutPaceMode;
  complexScoringMode: TkaComplexScoringMode;
  shuffleQuestions: boolean;
  stage10bSlots?: Partial<TkaStage10BSlots>;
}

export const DEFAULT_TKA_CONFIG: TkaConfig = {
  gameMode: 'ekspedisi',
  expeditionTimerSec: 0,
  tryoutPaceMode: 'standard_150s',
  complexScoringMode: 'partial_fair',
  shuffleQuestions: false,
  stage10bSlots: DEFAULT_STAGE_10B_SLOTS,
};

// ============================================================================
// NORMALIZED QUESTION MODELS (5 TKA ADAPTERS)
// ============================================================================

export interface TkaQuestionBase {
  id: string;
  originalIndex: number;
  adapterKind: TkaAdapterKind;
  sourceType: QuestionType;
  pertanyaan: string;
  visualType: VisualType;
  visualContent: string;
  audioType: 'none' | 'tts' | 'blob' | 'url';
  audioContent: string;
  enableTts: boolean;
  pembahasan: string;
  hint?: string;
}

export interface TkaPgSingleQuestion extends TkaQuestionBase {
  adapterKind: 'pg_single';
  sourceType: 'pilihan_ganda';
  opsi: string[];
  kunci: string;
}

export interface TkaPgComplexQuestion extends TkaQuestionBase {
  adapterKind: 'pg_complex';
  sourceType: 'pilihan_ganda';
  opsi: string[];
  kunciGanda: string[];
}

export interface TkaBooleanQuestion extends TkaQuestionBase {
  adapterKind: 'boolean';
  sourceType: 'boolean';
  labelBenar: string;
  labelSalah: string;
  kunci: string;
}

export interface TkaGroupStatement {
  teks: string;
  kategori: string;
}

export interface TkaGroupQuestion extends TkaQuestionBase {
  adapterKind: 'group';
  sourceType: 'group';
  /** Up to 4 valid non-empty categories */
  kategori: string[];
  statements: TkaGroupStatement[];
  /** Number of categories trimmed when corrupt data had > 4 valid categories */
  trimmedCategoryCount: number;
}

export interface TkaPairRightOption {
  rightIndex: number;
  text: string;
}

export interface TkaPairQuestion extends TkaQuestionBase {
  adapterKind: 'pair';
  sourceType: 'pair';
  pasangan: PairEntry[];
  /** Deterministically shuffled right-hand options (never jumps on re-render) */
  shuffledRightOptions: TkaPairRightOption[];
}

export interface TkaSequencePoolOption {
  poolIndex: number;
  text: string;
}

export interface TkaSequenceQuestion extends TkaQuestionBase {
  adapterKind: 'sequence';
  sourceType: 'sequence';
  /** Canonical correct order */
  urutan: string[];
  /** Deterministically shuffled pool for tap-to-order */
  shuffledPool: TkaSequencePoolOption[];
}

export type TkaQuestion =
  | TkaPgSingleQuestion
  | TkaPgComplexQuestion
  | TkaBooleanQuestion
  | TkaGroupQuestion
  | TkaPairQuestion
  | TkaSequenceQuestion;

// ============================================================================
// DRAFT ANSWERS & EVALUATION
// ============================================================================

export type TkaDraftAnswer =
  | {kind: 'pg_single'; selectedOption: string | null}
  | {kind: 'pg_complex'; selectedOptions: string[]}
  | {kind: 'boolean'; selectedOption: string | null}
  | {kind: 'group'; assignments: Record<number, string>}
  | {kind: 'pair'; matches: Record<number, number>}
  | {kind: 'sequence'; orderedPoolIndices: number[]};

export interface TkaQuestionEvaluation {
  questionId: string;
  adapterKind: TkaAdapterKind;
  /** Official TKA accuracy in range [0.0, 1.0] */
  itemAccuracy: number;
  /** Exact 100% mastery on this question */
  isPerfect: boolean;
  /** Partial credit (0 < accuracy < 1) */
  isPartial: boolean;
  /** True when submitted with no answer selected */
  isUnanswered: boolean;
  /** Base expedition points (0..100) */
  basePoints: number;
  /** Expedition Combo Fokus bonus (+15/+30/+45 for perfect streak >= 2) */
  comboBonus: number;
  /** Detail counts for UI feedback */
  correctSubItems: number;
  totalSubItems: number;
  wrongSubItems: number;
  /** Snapshot of the student's draft at grading time */
  draftSnapshot: TkaDraftAnswer;
}

export interface TkaStrengthMetric {
  adapterKind: TkaAdapterKind;
  label: string;
  questionCount: number;
  averageAccuracyPercent: number;
  perfectCount: number;
}

export interface TkaSessionSummary {
  totalQuestions: number;
  answeredCount: number;
  unansweredCount: number;
  perfectCount: number;
  partialCount: number;
  wrongCount: number;
  /** Official TKA Score (0..100), never negative */
  tkaScore: number;
  /** Expedition / session total points (base + combo bonus), never negative */
  totalPoints: number;
  /** 3★ >= 80, 2★ 55..79, 1★ < 55 */
  stars: 1 | 2 | 3;
  bestStreak: number;
  raguCount: number;
  strengthByType: TkaStrengthMetric[];
}

export interface TkaHintReveal {
  text: string;
  usedFallbackElimination: boolean;
}

export interface TkaLockedSubItems {
  groupIndices?: number[];
  pairLeftIndices?: number[];
  sequenceSlots?: number[];
}

export interface TkaBotTurnEval {
  questionId: string;
  isCorrect: boolean;
  points: number;
  statusLabel: string;
}

export interface TkaBotMatchState {
  difficulty: BotDifficulty;
  botName: string;
  statusMessage: string;
  lockedOnCurrent: boolean;
  totalPoints: number;
  correctCount: number;
  evaluations: Record<string, TkaBotTurnEval>;
}

export interface TkaDuelTeamScore {
  name: string;
  totalPoints: number;
  perfectCount: number;
  streak: number;
  bestStreak: number;
}

export interface TkaLocalTeamsState {
  teams: [TkaDuelTeamScore, TkaDuelTeamScore];
  activeTeamIndex: 0 | 1;
  questionOwners: Record<string, 0 | 1>;
}

export interface TkaGameState {
  phase: 'playing' | 'finished';
  config: TkaConfig;
  questions: TkaQuestion[];
  currentIndex: number;
  /** Draft answers keyed by question.id (preserved across resize, pause, and Tryout jumps) */
  drafts: Record<string, TkaDraftAnswer>;
  /** Graded results keyed by question.id (populated per-item in ekspedisi, all at once in tryout_sim) */
  evaluations: Record<string, TkaQuestionEvaluation>;
  /** Question IDs flagged as "Ragu-Ragu" in tryout_sim */
  raguIds: string[];
  /** Expedition feedback banner active for current question */
  isCurrentLocked: boolean;
  /** Active consecutive perfect streak in ekspedisi */
  currentStreak: number;
  bestStreak: number;
  /** Remaining countdown timer in seconds (null when untimed) */
  remainingSeconds: number | null;
  /** Total configured timer in seconds for current scope (null when untimed) */
  configuredTimerSeconds: number | null;
  /** True if tryout auto-submitted on 00:00 or expedition current item timed out */
  timedOut: boolean;
  isPaused: boolean;
  startedAtMs: number;
  pausedAtMs: number | null;
  accumulatedPauseMs: number;
  finishedAtMs: number | null;
  /** Stage 10B: Tactics Cards & Backup Post state */
  tactic5050UsedCount: number;
  tacticSorotUsedCount: number;
  tacticBackupUsedCount: number;
  used5050Ids: string[];
  eliminatedOptionsByQ: Record<string, string[]>;
  lockedSubItemsByQ: Record<string, TkaLockedSubItems>;
  revealedHintsByQ: Record<string, TkaHintReveal>;
  parkedQuestionIds: string[];
  lifelinesUsed: string[];
  /** Stage 10B: Opponent states */
  botState: TkaBotMatchState | null;
  localTeamsState: TkaLocalTeamsState | null;
}

export interface TkaSessionScorePayload extends SessionScoreRecord {
  device_class: TkaDeviceClass;
  game_mode: TkaGameMode;
  total_items: number;
  score: number;
  tka_score: number;
  stars: 1 | 2 | 3;
  correct_first_try: number;
  wrong_attempts: number;
  lifelines_used: string[];
  ragu_count: number;
  best_streak: number;
}

// ============================================================================
// DETERMINISTIC HELPERS
// ============================================================================

export function classifyTkaDevice(viewportWidth: number): TkaDeviceClass {
  if (viewportWidth < 640) return 'mobile';
  if (viewportWidth < 1024) return 'tablet';
  if (viewportWidth < 1440) return 'desktop';
  return 'ifp';
}

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function createDeterministicRng(seedInput: string): () => number {
  let state = hashSeed(seedInput) || 1;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

export function shuffleDeterministic<T>(
  items: readonly T[],
  rng: () => number,
): T[] {
  const copy = items.slice();
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy;
}

/**
 * Ensures shuffled sequence/pair list is not identical to canonical order when length >= 2.
 */
function shuffleAvoidingIdentity<T>(
  items: readonly T[],
  seed: string,
  isSameOrder: (a: readonly T[], b: readonly T[]) => boolean,
): T[] {
  if (items.length <= 1) return items.slice();
  const rng = createDeterministicRng(seed);
  const shuffled = shuffleDeterministic(items, rng);
  if (isSameOrder(items, shuffled)) {
    const rotated = shuffled.slice(1);
    rotated.push(shuffled[0]);
    return rotated;
  }
  return shuffled;
}

// ============================================================================
// EXTRACTION & SANITIZATION FOR ALL 5 TKA ADAPTERS
// ============================================================================

function buildEnvelopeBase(
  item: UniversalQuestionItem,
  originalIndex: number,
  adapterKind: TkaAdapterKind,
): TkaQuestionBase {
  return {
    id: item.id || `tka-q-${originalIndex}`,
    originalIndex,
    adapterKind,
    sourceType: item.tipe,
    pertanyaan: item.pertanyaan.trim(),
    visualType: item.visual_type ?? 'none',
    visualContent: item.visual_content ?? '',
    audioType: item.audio_type ?? 'none',
    audioContent: item.audio_content ?? '',
    enableTts: Boolean(item.enable_tts),
    pembahasan: (item.pembahasan ?? '').trim(),
    ...(item.hint ? {hint: item.hint} : {}),
  };
}

function normalizePilihanGanda(
  item: PilihanGandaItem,
  index: number,
): TkaPgSingleQuestion | TkaPgComplexQuestion | null {
  const opsi = Array.from(
    new Set(
      (item.opsi ?? [])
        .map((entry) => (typeof entry === 'string' ? entry.trim() : ''))
        .filter(Boolean),
    ),
  );
  if (opsi.length < 2) return null;

  if (isMultiSelectMcq(item) && Array.isArray(item.kunci_ganda)) {
    const cleanKeys = Array.from(
      new Set(
        item.kunci_ganda
          .map((k) => (typeof k === 'string' ? k.trim() : ''))
          .filter((k) => Boolean(k) && opsi.includes(k)),
      ),
    );
    if (cleanKeys.length >= 2 && cleanKeys.length < opsi.length) {
      return {
        ...buildEnvelopeBase(item, index, 'pg_complex'),
        adapterKind: 'pg_complex',
        sourceType: 'pilihan_ganda',
        opsi,
        kunciGanda: cleanKeys,
      };
    }
    // Malformed PG Kompleks (e.g., all options marked true or unmatched keys) -> safely skip
    return null;
  }

  const kunci = (item.kunci ?? '').trim();
  if (!kunci || !opsi.includes(kunci)) return null;

  return {
    ...buildEnvelopeBase(item, index, 'pg_single'),
    adapterKind: 'pg_single',
    sourceType: 'pilihan_ganda',
    opsi,
    kunci,
  };
}

function normalizeBoolean(
  item: BooleanItem,
  index: number,
): TkaBooleanQuestion | null {
  const labelBenar = (item.label_benar ?? '').trim() || 'Benar';
  const labelSalah = (item.label_salah ?? '').trim() || 'Salah';
  if (labelBenar.toLowerCase() === labelSalah.toLowerCase()) return null;

  const rawKunci = (item.kunci ?? '').trim();
  let kunci = labelBenar;
  if (rawKunci.toLowerCase() === labelSalah.toLowerCase()) {
    kunci = labelSalah;
  } else if (rawKunci.toLowerCase() === labelBenar.toLowerCase()) {
    kunci = labelBenar;
  } else {
    return null;
  }

  return {
    ...buildEnvelopeBase(item, index, 'boolean'),
    adapterKind: 'boolean',
    sourceType: 'boolean',
    labelBenar,
    labelSalah,
    kunci,
  };
}

/**
 * Sanitizes `group` (Matriks Pernyataan TKA):
 * - Uses official `item_kategori` entries (`teks` & `kategori`, with defensive fallback for `item`).
 * - Discards empty categories and statements referencing unknown categories.
 * - If corrupt data has > 4 valid categories, keeps the first 4 valid categories that have >= 1 valid item.
 */
function normalizeGroup(
  item: GroupItem,
  index: number,
): TkaGroupQuestion | null {
  const declaredCategories = Array.from(
    new Set(
      (item.kategori ?? [])
        .map((c) => (typeof c === 'string' ? c.trim() : ''))
        .filter(Boolean),
    ),
  );
  if (declaredCategories.length < 2) return null;

  const declaredSet = new Set(declaredCategories);
  const rawEntries: GroupEntry[] = Array.isArray(item.item_kategori)
    ? item.item_kategori
    : [];

  const validStatementsAll: TkaGroupStatement[] = [];
  for (const rawEntry of rawEntries) {
    if (!rawEntry || typeof rawEntry !== 'object') continue;
    const rawRec = rawEntry as unknown as Record<string, unknown>;
    const teks =
      typeof rawEntry.teks === 'string' && rawEntry.teks.trim()
        ? rawEntry.teks.trim()
        : typeof rawRec.item === 'string' && rawRec.item.trim()
          ? rawRec.item.trim()
          : '';
    const kategori =
      typeof rawEntry.kategori === 'string' ? rawEntry.kategori.trim() : '';
    if (!teks || !kategori || !declaredSet.has(kategori)) continue;
    validStatementsAll.push({teks, kategori});
  }

  if (validStatementsAll.length < 1) return null;

  // Keep only categories that actually have >= 1 valid statement, preserving original order
  const populatedCategories = declaredCategories.filter((cat) =>
    validStatementsAll.some((st) => st.kategori === cat),
  );
  if (populatedCategories.length < 2) return null;

  const cappedCategories = populatedCategories.slice(0, TKA_GROUP_MAX_CATEGORIES);
  const trimmedCategoryCount = Math.max(
    0,
    populatedCategories.length - cappedCategories.length,
  );
  const cappedSet = new Set(cappedCategories);
  const statements = validStatementsAll.filter((st) =>
    cappedSet.has(st.kategori),
  );

  if (statements.length < 2) return null;

  return {
    ...buildEnvelopeBase(item, index, 'group'),
    adapterKind: 'group',
    sourceType: 'group',
    kategori: cappedCategories,
    statements,
    trimmedCategoryCount,
  };
}

function normalizePair(item: PairItem, index: number): TkaPairQuestion | null {
  const pasangan: PairEntry[] = [];
  const seenLeft = new Set<string>();

  for (const entry of item.pasangan ?? []) {
    const kiri = (entry?.kiri ?? '').trim();
    const kanan = (entry?.kanan ?? '').trim();
    if (!kiri || !kanan) continue;
    const key = kiri.toLowerCase();
    if (seenLeft.has(key)) continue;
    seenLeft.add(key);
    pasangan.push({kiri, kanan});
  }

  if (pasangan.length < 2) return null;

  const canonicalRight: TkaPairRightOption[] = pasangan.map((p, idx) => ({
    rightIndex: idx,
    text: p.kanan,
  }));

  const shuffledRightOptions = shuffleAvoidingIdentity(
    canonicalRight,
    `pair:${item.id}:${index}`,
    (a, b) => a.every((entry, i) => entry.rightIndex === b[i]?.rightIndex),
  );

  return {
    ...buildEnvelopeBase(item, index, 'pair'),
    adapterKind: 'pair',
    sourceType: 'pair',
    pasangan,
    shuffledRightOptions,
  };
}

function normalizeSequence(
  item: SequenceItem,
  index: number,
): TkaSequenceQuestion | null {
  const urutan = (item.urutan ?? [])
    .map((step) => (typeof step === 'string' ? step.trim() : ''))
    .filter(Boolean);

  if (urutan.length < 2) return null;

  const canonicalPool: TkaSequencePoolOption[] = urutan.map((text, idx) => ({
    poolIndex: idx,
    text,
  }));

  const shuffledPool = shuffleAvoidingIdentity(
    canonicalPool,
    `seq:${item.id}:${index}`,
    (a, b) => a.every((entry, i) => entry.poolIndex === b[i]?.poolIndex),
  );

  return {
    ...buildEnvelopeBase(item, index, 'sequence'),
    adapterKind: 'sequence',
    sourceType: 'sequence',
    urutan,
    shuffledPool,
  };
}

export function extractTkaQuestions(
  records: readonly QuestionItemRecord[],
): TkaQuestion[] {
  const sorted = records.slice().sort((a, b) => a.order - b.order);
  const extracted: TkaQuestion[] = [];

  for (let i = 0; i < sorted.length; i += 1) {
    const item = recordToUniversalItem(sorted[i]);
    if (!item.pertanyaan || !item.pertanyaan.trim()) continue;

    let normalized: TkaQuestion | null = null;
    switch (item.tipe) {
      case 'pilihan_ganda':
        normalized = normalizePilihanGanda(item, i);
        break;
      case 'boolean':
        normalized = normalizeBoolean(item, i);
        break;
      case 'group':
        normalized = normalizeGroup(item, i);
        break;
      case 'pair':
        normalized = normalizePair(item, i);
        break;
      case 'sequence':
        normalized = normalizeSequence(item, i);
        break;
      case 'media_clue':
        // Explicitly excluded from TKA Quest Climb
        normalized = null;
        break;
    }

    if (normalized) {
      extracted.push(normalized);
    }
  }

  return extracted;
}

// ============================================================================
// EMPTY DRAFT FACTORY & COMPLETENESS CHECKS
// ============================================================================

export function createEmptyDraft(question: TkaQuestion): TkaDraftAnswer {
  switch (question.adapterKind) {
    case 'pg_single':
      return {kind: 'pg_single', selectedOption: null};
    case 'pg_complex':
      return {kind: 'pg_complex', selectedOptions: []};
    case 'boolean':
      return {kind: 'boolean', selectedOption: null};
    case 'group':
      return {kind: 'group', assignments: {}};
    case 'pair':
      return {kind: 'pair', matches: {}};
    case 'sequence':
      return {kind: 'sequence', orderedPoolIndices: []};
  }
}

export function isDraftComplete(
  question: TkaQuestion,
  draft: TkaDraftAnswer | undefined,
): boolean {
  if (!draft || draft.kind !== question.adapterKind) return false;
  switch (question.adapterKind) {
    case 'pg_single':
      return Boolean(
        draft.kind === 'pg_single' &&
          draft.selectedOption &&
          question.opsi.includes(draft.selectedOption),
      );
    case 'pg_complex':
      return draft.kind === 'pg_complex' && draft.selectedOptions.length >= 1;
    case 'boolean':
      return Boolean(draft.kind === 'boolean' && draft.selectedOption);
    case 'group':
      return (
        draft.kind === 'group' &&
        question.statements.every((_, idx) => Boolean(draft.assignments[idx]))
      );
    case 'pair':
      return (
        draft.kind === 'pair' &&
        question.pasangan.every((_, idx) => typeof draft.matches[idx] === 'number')
      );
    case 'sequence':
      return (
        draft.kind === 'sequence' &&
        draft.orderedPoolIndices.length === question.urutan.length
      );
  }
}

export function isDraftStarted(
  question: TkaQuestion,
  draft: TkaDraftAnswer | undefined,
): boolean {
  if (!draft || draft.kind !== question.adapterKind) return false;
  switch (draft.kind) {
    case 'pg_single':
      return draft.selectedOption !== null;
    case 'pg_complex':
      return draft.selectedOptions.length > 0;
    case 'boolean':
      return draft.selectedOption !== null;
    case 'group':
      return Object.keys(draft.assignments).length > 0;
    case 'pair':
      return Object.keys(draft.matches).length > 0;
    case 'sequence':
      return draft.orderedPoolIndices.length > 0;
  }
}

// ============================================================================
// OFFICIAL TKA SCORING & ANTI-SPAM EVALUATION
// ============================================================================

export function evaluateTkaAnswer(
  question: TkaQuestion,
  draftInput: TkaDraftAnswer | undefined,
  complexScoringMode: TkaComplexScoringMode,
  comboBonus = 0,
): TkaQuestionEvaluation {
  const draft =
    draftInput && draftInput.kind === question.adapterKind
      ? draftInput
      : createEmptyDraft(question);

  const unanswered = !isDraftStarted(question, draft);
  let itemAccuracy = 0;
  let correctSubItems = 0;
  let totalSubItems = 1;
  let wrongSubItems = 0;

  switch (question.adapterKind) {
    case 'pg_single': {
      const selected = draft.kind === 'pg_single' ? draft.selectedOption : null;
      totalSubItems = 1;
      if (selected === question.kunci) {
        correctSubItems = 1;
        itemAccuracy = 1;
      } else {
        wrongSubItems = selected ? 1 : 0;
        itemAccuracy = 0;
      }
      break;
    }

    case 'boolean': {
      const selected = draft.kind === 'boolean' ? draft.selectedOption : null;
      totalSubItems = 1;
      if (selected === question.kunci) {
        correctSubItems = 1;
        itemAccuracy = 1;
      } else {
        wrongSubItems = selected ? 1 : 0;
        itemAccuracy = 0;
      }
      break;
    }

    case 'pg_complex': {
      const selectedList =
        draft.kind === 'pg_complex'
          ? Array.from(new Set(draft.selectedOptions)).filter((opt) =>
              question.opsi.includes(opt),
            )
          : [];
      const keySet = new Set(question.kunciGanda);
      const totalKunci = question.kunciGanda.length;
      const totalPengecoh = Math.max(0, question.opsi.length - totalKunci);

      let benarTerpilih = 0;
      let salahTerpilih = 0;
      for (const opt of selectedList) {
        if (keySet.has(opt)) {
          benarTerpilih += 1;
        } else {
          salahTerpilih += 1;
        }
      }

      totalSubItems = totalKunci;
      correctSubItems = benarTerpilih;
      wrongSubItems = salahTerpilih;

      if (complexScoringMode === 'strict_tka') {
        itemAccuracy =
          benarTerpilih === totalKunci && salahTerpilih === 0 ? 1 : 0;
      } else {
        // Parsial Adil Anti-Spam:
        // Math.max(0, (benar_terpilih / total_kunci) - (total_pengecoh > 0 ? salah_terpilih / total_pengecoh : 0))
        const positiveRatio = totalKunci > 0 ? benarTerpilih / totalKunci : 0;
        const penaltyRatio =
          totalPengecoh > 0 ? salahTerpilih / totalPengecoh : 0;
        itemAccuracy = Math.max(0, Math.min(1, positiveRatio - penaltyRatio));
      }
      break;
    }

    case 'group': {
      const assignments = draft.kind === 'group' ? draft.assignments : {};
      totalSubItems = question.statements.length;
      for (let i = 0; i < question.statements.length; i += 1) {
        const picked = assignments[i];
        if (picked === question.statements[i].kategori) {
          correctSubItems += 1;
        } else if (picked) {
          wrongSubItems += 1;
        }
      }
      itemAccuracy = totalSubItems > 0 ? correctSubItems / totalSubItems : 0;
      break;
    }

    case 'pair': {
      const matches = draft.kind === 'pair' ? draft.matches : {};
      totalSubItems = question.pasangan.length;
      for (let leftIdx = 0; leftIdx < question.pasangan.length; leftIdx += 1) {
        const matchedRightIdx = matches[leftIdx];
        if (typeof matchedRightIdx !== 'number') continue;
        // Compare text equality as well as index so duplicate right texts (if any) still grade fairly
        const chosenText = question.pasangan[matchedRightIdx]?.kanan;
        if (
          matchedRightIdx === leftIdx ||
          (chosenText && chosenText === question.pasangan[leftIdx].kanan)
        ) {
          correctSubItems += 1;
        } else {
          wrongSubItems += 1;
        }
      }
      itemAccuracy = totalSubItems > 0 ? correctSubItems / totalSubItems : 0;
      break;
    }

    case 'sequence': {
      const ordered =
        draft.kind === 'sequence' ? draft.orderedPoolIndices : [];
      totalSubItems = question.urutan.length;
      for (let pos = 0; pos < question.urutan.length; pos += 1) {
        const poolIdx = ordered[pos];
        if (typeof poolIdx !== 'number') continue;
        const chosenText = question.urutan[poolIdx];
        if (chosenText === question.urutan[pos]) {
          correctSubItems += 1;
        } else {
          wrongSubItems += 1;
        }
      }
      itemAccuracy = totalSubItems > 0 ? correctSubItems / totalSubItems : 0;
      break;
    }
  }

  const clampedAccuracy = Math.max(0, Math.min(1, itemAccuracy));
  const isPerfect = Math.abs(clampedAccuracy - 1) < 1e-9;
  const isPartial = !isPerfect && clampedAccuracy > 0;
  const basePoints = Math.max(
    0,
    Math.round(clampedAccuracy * TKA_BASE_POINTS_PER_ITEM),
  );
  const safeCombo = isPerfect ? Math.max(0, comboBonus) : 0;

  return {
    questionId: question.id,
    adapterKind: question.adapterKind,
    itemAccuracy: clampedAccuracy,
    isPerfect,
    isPartial,
    isUnanswered: unanswered,
    basePoints,
    comboBonus: safeCombo,
    correctSubItems,
    totalSubItems,
    wrongSubItems,
    draftSnapshot: cloneDraft(draft),
  };
}

function cloneDraft(draft: TkaDraftAnswer): TkaDraftAnswer {
  switch (draft.kind) {
    case 'pg_single':
      return {kind: 'pg_single', selectedOption: draft.selectedOption};
    case 'pg_complex':
      return {kind: 'pg_complex', selectedOptions: [...draft.selectedOptions]};
    case 'boolean':
      return {kind: 'boolean', selectedOption: draft.selectedOption};
    case 'group':
      return {kind: 'group', assignments: {...draft.assignments}};
    case 'pair':
      return {kind: 'pair', matches: {...draft.matches}};
    case 'sequence':
      return {
        kind: 'sequence',
        orderedPoolIndices: [...draft.orderedPoolIndices],
      };
  }
}

export function calculateExpeditionComboBonus(newPerfectStreak: number): number {
  if (newPerfectStreak < 2) return 0;
  return Math.min(
    TKA_COMBO_MAX_BONUS,
    (newPerfectStreak - 1) * TKA_COMBO_STEP_BONUS,
  );
}

export function calculateTkaScore(
  evaluations: readonly Pick<TkaQuestionEvaluation, 'itemAccuracy'>[],
  totalQuestions: number,
): number {
  if (totalQuestions <= 0) return 0;
  const sum = evaluations.reduce(
    (acc, ev) => acc + Math.max(0, Math.min(1, ev.itemAccuracy)),
    0,
  );
  return Math.max(0, Math.min(100, Math.round((sum / totalQuestions) * 100)));
}

export function calculateTkaStars(tkaScore: number): 1 | 2 | 3 {
  if (tkaScore >= 80) return 3;
  if (tkaScore >= 55) return 2;
  return 1;
}

export function resolveConfiguredTimerSeconds(
  config: TkaConfig,
  questionCount: number,
): number | null {
  if (questionCount <= 0) return null;
  if (config.gameMode === 'ekspedisi') {
    return config.expeditionTimerSec > 0 ? config.expeditionTimerSec : null;
  }
  switch (config.tryoutPaceMode) {
    case 'standard_150s':
      return questionCount * 150;
    case 'fast_90s':
      return questionCount * 90;
    case 'untimed':
      return null;
  }
}

// ============================================================================
// GAME STATE MACHINE (EKSPEDISI SOLO & TRYOUT RESMI TKA)
// ============================================================================

export function resolveActivePlayMode(config: TkaConfig): PlayMode {
  if (config.gameMode === 'tryout_sim') return 'solo';
  return config.stage10bSlots?.playModeExtension ?? 'solo';
}

export function createTkaGameState(
  sourceQuestions: readonly TkaQuestion[],
  config: TkaConfig,
  nowMs: number = Date.now(),
  rng: () => number = Math.random,
): TkaGameState {
  const mergedSlots: TkaStage10BSlots = {
    ...DEFAULT_STAGE_10B_SLOTS,
    ...(config.stage10bSlots ?? {}),
  };
  const playMode: PlayMode =
    config.gameMode === 'tryout_sim' ? 'solo' : mergedSlots.playModeExtension;

  const mergedConfig: TkaConfig = {
    ...DEFAULT_TKA_CONFIG,
    ...config,
    stage10bSlots: {
      ...mergedSlots,
      playModeExtension: playMode,
    },
  };

  const questions = mergedConfig.shuffleQuestions
    ? shuffleDeterministic(sourceQuestions, rng)
    : sourceQuestions.slice();

  const drafts: Record<string, TkaDraftAnswer> = {};
  for (const q of questions) {
    drafts[q.id] = createEmptyDraft(q);
  }

  const configuredTimer = resolveConfiguredTimerSeconds(
    mergedConfig,
    questions.length,
  );

  const botDifficulty = mergedSlots.botDifficulty ?? 'medium';
  const botProfile = BOT_PROFILES[botDifficulty] ?? BOT_PROFILES.medium;
  const botState: TkaBotMatchState | null =
    playMode === 'vs_bot'
      ? {
          difficulty: botDifficulty,
          botName: botProfile.displayName,
          statusMessage: botProfile.phrases.reading,
          lockedOnCurrent: false,
          totalPoints: 0,
          correctCount: 0,
          evaluations: {},
        }
      : null;

  const rawTeamNames = mergedSlots.teamNames ?? ['Regu Alfa', 'Regu Beta'];
  const teamA = rawTeamNames[0]?.trim() || 'Regu Alfa';
  const teamB = rawTeamNames[1]?.trim() || 'Regu Beta';
  const localTeamsState: TkaLocalTeamsState | null =
    playMode === 'local_teams'
      ? {
          teams: [
            {
              name: teamA,
              totalPoints: 0,
              perfectCount: 0,
              streak: 0,
              bestStreak: 0,
            },
            {
              name: teamB,
              totalPoints: 0,
              perfectCount: 0,
              streak: 0,
              bestStreak: 0,
            },
          ],
          activeTeamIndex: 0,
          questionOwners: {},
        }
      : null;

  return {
    phase: questions.length > 0 ? 'playing' : 'finished',
    config: mergedConfig,
    questions,
    currentIndex: 0,
    drafts,
    evaluations: {},
    raguIds: [],
    isCurrentLocked: false,
    currentStreak: 0,
    bestStreak: 0,
    remainingSeconds: configuredTimer,
    configuredTimerSeconds: configuredTimer,
    timedOut: false,
    isPaused: false,
    startedAtMs: nowMs,
    pausedAtMs: null,
    accumulatedPauseMs: 0,
    finishedAtMs: questions.length > 0 ? null : nowMs,
    tactic5050UsedCount: 0,
    tacticSorotUsedCount: 0,
    tacticBackupUsedCount: 0,
    used5050Ids: [],
    eliminatedOptionsByQ: {},
    lockedSubItemsByQ: {},
    revealedHintsByQ: {},
    parkedQuestionIds: [],
    lifelinesUsed: [],
    botState,
    localTeamsState,
  };
}

export function getActiveTkaQuestion(state: TkaGameState): TkaQuestion | null {
  return state.questions[state.currentIndex] ?? null;
}

export function updateTkaDraft(
  state: TkaGameState,
  questionId: string,
  nextDraft: TkaDraftAnswer,
): TkaGameState {
  if (state.phase !== 'playing' || state.isPaused) return state;
  // In ekspedisi, once locked on the active question, draft is read-only
  const active = getActiveTkaQuestion(state);
  if (
    state.config.gameMode === 'ekspedisi' &&
    state.isCurrentLocked &&
    active?.id === questionId
  ) {
    return state;
  }

  return {
    ...state,
    drafts: {
      ...state.drafts,
      [questionId]: cloneDraft(nextDraft),
    },
  };
}

/**
 * Expedition Mode (`ekspedisi`): locks the active question, evaluates accuracy + combo bonus,
 * and exposes warm explanation (`pembahasan`).
 */
export function lockExpeditionAnswer(
  state: TkaGameState,
  timedOut = false,
): TkaGameState {
  if (
    state.phase !== 'playing' ||
    state.config.gameMode !== 'ekspedisi' ||
    state.isCurrentLocked
  ) {
    return state;
  }
  const q = getActiveTkaQuestion(state);
  if (!q) return state;

  const draft = state.drafts[q.id] ?? createEmptyDraft(q);
  const preliminary = evaluateTkaAnswer(
    q,
    draft,
    state.config.complexScoringMode,
    0,
  );

  const playMode = resolveActivePlayMode(state.config);

  if (playMode === 'local_teams' && state.localTeamsState) {
    const teamIdx = state.localTeamsState.activeTeamIndex;
    const prevTeam = state.localTeamsState.teams[teamIdx];
    const nextTeamStreak = preliminary.isPerfect ? prevTeam.streak + 1 : 0;
    const teamCombo = calculateExpeditionComboBonus(nextTeamStreak);
    const finalEval: TkaQuestionEvaluation = {
      ...preliminary,
      comboBonus: teamCombo,
    };
    const updatedTeam: TkaDuelTeamScore = {
      ...prevTeam,
      totalPoints: prevTeam.totalPoints + finalEval.basePoints + finalEval.comboBonus,
      perfectCount: prevTeam.perfectCount + (finalEval.isPerfect ? 1 : 0),
      streak: nextTeamStreak,
      bestStreak: Math.max(prevTeam.bestStreak, nextTeamStreak),
    };
    const nextTeams: [TkaDuelTeamScore, TkaDuelTeamScore] =
      teamIdx === 0
        ? [updatedTeam, state.localTeamsState.teams[1]]
        : [state.localTeamsState.teams[0], updatedTeam];

    return {
      ...state,
      isCurrentLocked: true,
      timedOut,
      currentStreak: nextTeamStreak,
      bestStreak: Math.max(state.bestStreak, nextTeamStreak),
      evaluations: {
        ...state.evaluations,
        [q.id]: finalEval,
      },
      localTeamsState: {
        ...state.localTeamsState,
        teams: nextTeams,
        questionOwners: {
          ...state.localTeamsState.questionOwners,
          [q.id]: teamIdx,
        },
      },
    };
  }

  const nextStreak = preliminary.isPerfect ? state.currentStreak + 1 : 0;
  const comboBonus = calculateExpeditionComboBonus(nextStreak);
  const finalEval: TkaQuestionEvaluation = {
    ...preliminary,
    comboBonus,
  };

  return {
    ...state,
    isCurrentLocked: true,
    timedOut,
    currentStreak: nextStreak,
    bestStreak: Math.max(state.bestStreak, nextStreak),
    evaluations: {
      ...state.evaluations,
      [q.id]: finalEval,
    },
  };
}

export function applyBotTurnResult(
  state: TkaGameState,
  questionId: string,
  botEval: TkaBotTurnEval,
  statusMessage?: string,
): TkaGameState {
  if (!state.botState) return state;
  if (state.botState.evaluations[questionId]) return state;

  return {
    ...state,
    botState: {
      ...state.botState,
      lockedOnCurrent:
        getActiveTkaQuestion(state)?.id === questionId
          ? true
          : state.botState.lockedOnCurrent,
      statusMessage: statusMessage ?? state.botState.statusMessage,
      totalPoints: state.botState.totalPoints + Math.max(0, botEval.points),
      correctCount: state.botState.correctCount + (botEval.isCorrect ? 1 : 0),
      evaluations: {
        ...state.botState.evaluations,
        [questionId]: botEval,
      },
    },
  };
}

export function updateBotStatusMessage(
  state: TkaGameState,
  statusMessage: string,
): TkaGameState {
  if (!state.botState) return state;
  if (state.botState.statusMessage === statusMessage) return state;
  return {
    ...state,
    botState: {
      ...state.botState,
      statusMessage,
    },
  };
}

export function advanceExpeditionQuestion(
  state: TkaGameState,
  nowMs: number = Date.now(),
): TkaGameState {
  if (state.phase !== 'playing' || state.config.gameMode !== 'ekspedisi') {
    return state;
  }
  if (!state.isCurrentLocked) return state;

  const nextIdx = state.currentIndex + 1;
  if (nextIdx >= state.questions.length) {
    return {
      ...state,
      phase: 'finished',
      finishedAtMs: nowMs,
    };
  }

  const nextTimer = resolveConfiguredTimerSeconds(
    state.config,
    state.questions.length,
  );
  const botProfile = state.botState
    ? BOT_PROFILES[state.botState.difficulty]
    : null;

  return {
    ...state,
    currentIndex: nextIdx,
    isCurrentLocked: false,
    timedOut: false,
    remainingSeconds: nextTimer,
    botState:
      state.botState && botProfile
        ? {
            ...state.botState,
            lockedOnCurrent: false,
            statusMessage: botProfile.phrases.reading,
          }
        : state.botState,
    localTeamsState: state.localTeamsState
      ? {
          ...state.localTeamsState,
          activeTeamIndex: state.localTeamsState.activeTeamIndex === 0 ? 1 : 0,
        }
      : state.localTeamsState,
  };
}

/**
 * Tryout Mode (`tryout_sim`): jump freely to any question `[0..N-1]` without grading spoilers.
 */
export function jumpToTryoutQuestion(
  state: TkaGameState,
  targetIndex: number,
): TkaGameState {
  if (
    state.phase !== 'playing' ||
    state.config.gameMode !== 'tryout_sim' ||
    state.isPaused
  ) {
    return state;
  }
  if (targetIndex < 0 || targetIndex >= state.questions.length) return state;
  return {
    ...state,
    currentIndex: targetIndex,
  };
}

export function toggleTryoutRagu(
  state: TkaGameState,
  questionId?: string,
): TkaGameState {
  if (
    state.phase !== 'playing' ||
    state.config.gameMode !== 'tryout_sim' ||
    state.isPaused
  ) {
    return state;
  }
  const targetId = questionId ?? getActiveTkaQuestion(state)?.id;
  if (!targetId) return state;

  const exists = state.raguIds.includes(targetId);
  return {
    ...state,
    raguIds: exists
      ? state.raguIds.filter((id) => id !== targetId)
      : [...state.raguIds, targetId],
  };
}

export function getTryoutStatusCounts(state: TkaGameState): {
  answeredCount: number;
  unansweredCount: number;
  raguCount: number;
} {
  let answeredCount = 0;
  for (const q of state.questions) {
    if (isDraftComplete(q, state.drafts[q.id])) {
      answeredCount += 1;
    }
  }
  return {
    answeredCount,
    unansweredCount: Math.max(0, state.questions.length - answeredCount),
    raguCount: state.raguIds.length,
  };
}

/**
 * Tryout Mode (`tryout_sim`): grades every question at once and moves to Rapor + Bedah Pembahasan.
 */
export function submitTryoutExam(
  state: TkaGameState,
  nowMs: number = Date.now(),
  autoSubmittedByTimer = false,
): TkaGameState {
  if (state.phase === 'finished') return state;

  const evaluations: Record<string, TkaQuestionEvaluation> = {};
  let runningStreak = 0;
  let bestStreak = 0;

  for (const q of state.questions) {
    const draft = state.drafts[q.id] ?? createEmptyDraft(q);
    const ev = evaluateTkaAnswer(q, draft, state.config.complexScoringMode, 0);
    evaluations[q.id] = ev;
    if (ev.isPerfect) {
      runningStreak += 1;
      bestStreak = Math.max(bestStreak, runningStreak);
    } else {
      runningStreak = 0;
    }
  }

  return {
    ...state,
    phase: 'finished',
    isPaused: false,
    pausedAtMs: null,
    timedOut: autoSubmittedByTimer,
    evaluations,
    currentStreak: runningStreak,
    bestStreak: Math.max(state.bestStreak, bestStreak),
    finishedAtMs: nowMs,
  };
}

export function togglePauseTka(
  state: TkaGameState,
  nowMs: number = Date.now(),
): TkaGameState {
  if (state.phase !== 'playing') return state;
  if (!state.isPaused) {
    return {
      ...state,
      isPaused: true,
      pausedAtMs: nowMs,
    };
  }
  const extraPause =
    state.pausedAtMs !== null ? Math.max(0, nowMs - state.pausedAtMs) : 0;
  return {
    ...state,
    isPaused: false,
    pausedAtMs: null,
    accumulatedPauseMs: state.accumulatedPauseMs + extraPause,
  };
}

/**
 * Advances active countdown timer by `deltaSeconds` (typically 1).
 * Frozen safely during Pause and while locked on Expedition feedback.
 * On `00:00`:
 * - In `tryout_sim`: auto-submits exam cleanly to Rapor.
 * - In `ekspedisi`: auto-locks current question with current draft.
 */
export function tickTkaTimer(
  state: TkaGameState,
  deltaSeconds = 1,
  nowMs: number = Date.now(),
): TkaGameState {
  if (state.phase !== 'playing' || state.isPaused) return state;
  if (state.remainingSeconds === null) return state;
  if (state.config.gameMode === 'ekspedisi' && state.isCurrentLocked) {
    return state;
  }

  const nextRemaining = Math.max(0, state.remainingSeconds - deltaSeconds);
  if (nextRemaining > 0) {
    return {
      ...state,
      remainingSeconds: nextRemaining,
    };
  }

  const atZero: TkaGameState = {...state, remainingSeconds: 0};
  if (state.config.gameMode === 'tryout_sim') {
    return submitTryoutExam(atZero, nowMs, true);
  }
  return lockExpeditionAnswer(atZero, true);
}

export function computeTkaElapsedSeconds(
  state: TkaGameState,
  nowMs: number = Date.now(),
): number {
  const endMs =
    state.finishedAtMs ??
    (state.isPaused && state.pausedAtMs !== null ? state.pausedAtMs : nowMs);
  const rawMs = Math.max(0, endMs - state.startedAtMs - state.accumulatedPauseMs);
  return Math.max(1, Math.round(rawMs / 1000));
}

// ============================================================================
// RAPOR KEKUATAN PER TIPE SOAL & SESSION SCORE PAYLOAD
// ============================================================================

export function computeStrengthByType(
  questions: readonly TkaQuestion[],
  evaluations: Record<string, TkaQuestionEvaluation>,
): TkaStrengthMetric[] {
  const order: TkaAdapterKind[] = [
    'pg_single',
    'pg_complex',
    'boolean',
    'group',
    'pair',
    'sequence',
  ];

  const buckets = new Map<
    TkaAdapterKind,
    {count: number; sumAccuracy: number; perfectCount: number}
  >();

  for (const q of questions) {
    const ev = evaluations[q.id];
    const acc = ev ? ev.itemAccuracy : 0;
    const prev = buckets.get(q.adapterKind) ?? {
      count: 0,
      sumAccuracy: 0,
      perfectCount: 0,
    };
    prev.count += 1;
    prev.sumAccuracy += acc;
    if (ev?.isPerfect) prev.perfectCount += 1;
    buckets.set(q.adapterKind, prev);
  }

  const result: TkaStrengthMetric[] = [];
  for (const kind of order) {
    const stats = buckets.get(kind);
    if (!stats || stats.count === 0) continue;
    result.push({
      adapterKind: kind,
      label: TKA_ADAPTER_LABELS[kind],
      questionCount: stats.count,
      averageAccuracyPercent: Math.round((stats.sumAccuracy / stats.count) * 100),
      perfectCount: stats.perfectCount,
    });
  }
  return result;
}

export function computeTkaSummary(state: TkaGameState): TkaSessionSummary {
  const totalQuestions = state.questions.length;
  const evalList = state.questions.map((q) => {
    const existing = state.evaluations[q.id];
    if (existing) return existing;
    return evaluateTkaAnswer(
      q,
      state.drafts[q.id],
      state.config.complexScoringMode,
      0,
    );
  });

  let answeredCount = 0;
  let perfectCount = 0;
  let partialCount = 0;
  let wrongCount = 0;
  let totalPoints = 0;

  for (const ev of evalList) {
    if (!ev.isUnanswered) answeredCount += 1;
    if (ev.isPerfect) {
      perfectCount += 1;
    } else if (ev.isPartial) {
      partialCount += 1;
    } else {
      wrongCount += 1;
    }
    totalPoints += Math.max(0, ev.basePoints + ev.comboBonus);
  }

  const tkaScore = calculateTkaScore(evalList, totalQuestions);
  const stars = calculateTkaStars(tkaScore);
  const evalMap: Record<string, TkaQuestionEvaluation> = {};
  for (const ev of evalList) {
    evalMap[ev.questionId] = ev;
  }

  return {
    totalQuestions,
    answeredCount,
    unansweredCount: Math.max(0, totalQuestions - answeredCount),
    perfectCount,
    partialCount,
    wrongCount,
    tkaScore,
    totalPoints: Math.max(0, totalPoints),
    stars,
    bestStreak: state.bestStreak,
    raguCount: state.raguIds.length,
    strengthByType: computeStrengthByType(state.questions, evalMap),
  };
}

export function buildTkaSessionScorePayload(
  state: TkaGameState,
  pack: Pick<QuestionPackRecord, 'id' | 'level' | 'kelas' | 'phase' | 'subject'>,
  deviceClass: TkaDeviceClass,
  completedAtMs: number = Date.now(),
): TkaSessionScorePayload {
  const summary = computeTkaSummary(state);
  const durationSec = computeTkaElapsedSeconds(state, completedAtMs);
  const gradeLabel = pack.kelas
    ? `${pack.level} Kelas ${pack.kelas}`
    : `${pack.level} Fase ${pack.phase as EducationPhase}`;

  const playMode = resolveActivePlayMode(state.config);
  let winner: SessionWinnerSide = summary.tkaScore >= 55 ? 'left' : 'draw';
  let teamNames: [string, string] = [
    state.config.gameMode === 'tryout_sim'
      ? 'Tryout Resmi TKA'
      : 'Ekspedisi Puncak',
    'Target TKA',
  ];
  let teamSize = 1;

  if (playMode === 'vs_bot' && state.botState) {
    teamNames = ['Kamu', state.botState.botName];
    if (summary.totalPoints > state.botState.totalPoints) {
      winner = 'left';
    } else if (state.botState.totalPoints > summary.totalPoints) {
      winner = 'right';
    } else {
      winner = 'draw';
    }
  } else if (playMode === 'local_teams' && state.localTeamsState) {
    const [teamA, teamB] = state.localTeamsState.teams;
    teamNames = [teamA.name, teamB.name];
    teamSize = 2;
    if (teamA.totalPoints > teamB.totalPoints) {
      winner = 'left';
    } else if (teamB.totalPoints > teamA.totalPoints) {
      winner = 'right';
    } else {
      winner = 'draw';
    }
  }

  return {
    id: `score-${TKA_GAME_ID}-${completedAtMs}-${Math.random().toString(36).slice(2, 6)}`,
    game_id: TKA_GAME_ID,
    package_id: pack.id,
    grade: gradeLabel,
    phase: pack.phase,
    subject: pack.subject,
    team_names: teamNames,
    team_size: teamSize,
    target_steps: summary.totalQuestions,
    turn_mode: `${state.config.gameMode}_${playMode}_${deviceClass}`,
    correct_count: summary.perfectCount,
    incorrect_count: summary.wrongCount + summary.partialCount,
    timeout_count: state.timedOut ? 1 : 0,
    final_position: summary.tkaScore,
    winner,
    duration: durationSec,
    completed_at: completedAtMs,
    synced: false,
    // Official Stage 10A/10B TKA diagnostics fields
    device_class: deviceClass,
    game_mode: state.config.gameMode,
    total_items: summary.totalQuestions,
    score: summary.totalPoints,
    tka_score: summary.tkaScore,
    stars: summary.stars,
    correct_first_try: summary.perfectCount,
    wrong_attempts: summary.wrongCount + summary.partialCount,
    lifelines_used: [...state.lifelinesUsed],
    ragu_count: summary.raguCount,
    best_streak: summary.bestStreak,
  };
}

// ============================================================================
// HUMAN-READABLE REVIEW FORMATTERS (BEDAH PEMBAHASAN SOAL)
// ============================================================================

export function formatStudentAnswerSummary(
  question: TkaQuestion,
  draft: TkaDraftAnswer,
): string[] {
  if (!isDraftStarted(question, draft)) {
    return ['Belum dijawab'];
  }
  switch (question.adapterKind) {
    case 'pg_single':
      return draft.kind === 'pg_single' && draft.selectedOption
        ? [draft.selectedOption]
        : ['Belum dijawab'];
    case 'pg_complex':
      return draft.kind === 'pg_complex' && draft.selectedOptions.length > 0
        ? draft.selectedOptions
        : ['Belum dijawab'];
    case 'boolean':
      return draft.kind === 'boolean' && draft.selectedOption
        ? [draft.selectedOption]
        : ['Belum dijawab'];
    case 'group':
      if (draft.kind !== 'group') return ['Belum dijawab'];
      return question.statements.map(
        (st, idx) => `${st.teks} → ${draft.assignments[idx] ?? 'Belum dipilih'}`,
      );
    case 'pair':
      if (draft.kind !== 'pair') return ['Belum dijawab'];
      return question.pasangan.map((p, idx) => {
        const rightIdx = draft.matches[idx];
        const chosen =
          typeof rightIdx === 'number'
            ? question.pasangan[rightIdx]?.kanan ?? 'Belum dipasangkan'
            : 'Belum dipasangkan';
        return `${p.kiri} ↔ ${chosen}`;
      });
    case 'sequence':
      if (draft.kind !== 'sequence') return ['Belum dijawab'];
      return draft.orderedPoolIndices.map(
        (poolIdx, pos) => `${pos + 1}. ${question.urutan[poolIdx] ?? '—'}`,
      );
  }
}

export function formatCorrectAnswerSummary(question: TkaQuestion): string[] {
  switch (question.adapterKind) {
    case 'pg_single':
      return [question.kunci];
    case 'pg_complex':
      return [...question.kunciGanda];
    case 'boolean':
      return [question.kunci];
    case 'group':
      return question.statements.map((st) => `${st.teks} → ${st.kategori}`);
    case 'pair':
      return question.pasangan.map((p) => `${p.kiri} ↔ ${p.kanan}`);
    case 'sequence':
      return question.urutan.map((step, idx) => `${idx + 1}. ${step}`);
  }
}

export function formatCountdownMmSs(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

// ============================================================================
// STAGE 10B: 3 KARTU TAKTIK (50:50, SOROT METODE ANTI-BOCOR, POS CADANGAN)
// ============================================================================

export function isTacticsEligible(state: TkaGameState): boolean {
  return (
    state.phase === 'playing' &&
    state.config.gameMode === 'ekspedisi' &&
    resolveActivePlayMode(state.config) === 'solo' &&
    !state.isPaused
  );
}

export interface TacticAvailability {
  allowed: boolean;
  reason?: string;
}

function getWrongOptionsRemaining(
  question: TkaQuestion,
  eliminated: readonly string[],
): string[] {
  const elimSet = new Set(eliminated);
  if (question.adapterKind === 'pg_single') {
    return question.opsi.filter((o) => o !== question.kunci && !elimSet.has(o));
  }
  if (question.adapterKind === 'pg_complex') {
    const keySet = new Set(question.kunciGanda);
    return question.opsi.filter((o) => !keySet.has(o) && !elimSet.has(o));
  }
  return [];
}

export function canUseTactic5050(state: TkaGameState): TacticAvailability {
  if (!isTacticsEligible(state)) {
    return {allowed: false, reason: 'Khusus Mode Ekspedisi Solo'};
  }
  if (state.isCurrentLocked) {
    return {allowed: false, reason: 'Jawaban pos ini sudah dikunci'};
  }
  if (state.tactic5050UsedCount >= TKA_TACTIC_5050_LIMIT) {
    return {allowed: false, reason: 'Kuota 50:50 sudah habis (2/2)'};
  }
  const q = getActiveTkaQuestion(state);
  if (!q) return {allowed: false, reason: 'Soal tidak tersedia'};
  if (state.used5050Ids.includes(q.id)) {
    return {allowed: false, reason: '50:50 sudah dipakai di pos ini'};
  }

  const eliminated = state.eliminatedOptionsByQ[q.id] ?? [];
  switch (q.adapterKind) {
    case 'boolean':
      return {
        allowed: false,
        reason: '50:50 otomatis nonaktif pada soal Benar/Salah',
      };
    case 'pg_single': {
      if (q.opsi.length < 3) {
        return {allowed: false, reason: 'Butuh minimal 3 opsi untuk 50:50'};
      }
      const wrongLeft = getWrongOptionsRemaining(q, eliminated);
      if (wrongLeft.length < 1) {
        return {allowed: false, reason: 'Tidak ada pengecoh tersisa'};
      }
      return {allowed: true};
    }
    case 'pg_complex': {
      const wrongLeft = getWrongOptionsRemaining(q, eliminated);
      if (wrongLeft.length < 2) {
        return {
          allowed: false,
          reason: 'Sisa pengecoh kurang dari 2 — nonaktif otomatis',
        };
      }
      return {allowed: true};
    }
    case 'group': {
      const locked = state.lockedSubItemsByQ[q.id]?.groupIndices ?? [];
      if (locked.length >= q.statements.length) {
        return {allowed: false, reason: 'Semua pernyataan sudah terkunci'};
      }
      return {allowed: true};
    }
    case 'pair': {
      const locked = state.lockedSubItemsByQ[q.id]?.pairLeftIndices ?? [];
      if (locked.length >= q.pasangan.length) {
        return {allowed: false, reason: 'Semua pasangan sudah terkunci'};
      }
      return {allowed: true};
    }
    case 'sequence': {
      const locked = state.lockedSubItemsByQ[q.id]?.sequenceSlots ?? [];
      if (locked.length >= q.urutan.length) {
        return {allowed: false, reason: 'Semua urutan sudah terkunci'};
      }
      return {allowed: true};
    }
  }
}

export function applyTactic5050(
  state: TkaGameState,
  rng: () => number = createDeterministicRng(
    `5050:${getActiveTkaQuestion(state)?.id ?? ''}:${state.tactic5050UsedCount}`,
  ),
): TkaGameState {
  const check = canUseTactic5050(state);
  if (!check.allowed) return state;

  const q = getActiveTkaQuestion(state);
  if (!q) return state;

  const prevEliminated = state.eliminatedOptionsByQ[q.id] ?? [];
  const nextDrafts = {...state.drafts};
  const nextEliminatedMap = {...state.eliminatedOptionsByQ};
  const nextLockedMap = {...state.lockedSubItemsByQ};

  switch (q.adapterKind) {
    case 'pg_single': {
      const wrongLeft = getWrongOptionsRemaining(q, prevEliminated);
      // Eliminate half of wrong options (for 4 options = 3 wrong -> removes 2, leaving 1 right + 1 wrong = true 50:50)
      const countToRemove = Math.min(
        wrongLeft.length - 1,
        Math.max(1, Math.floor(wrongLeft.length / 2)),
      );
      const safeRemoveCount = wrongLeft.length === 3 ? 2 : Math.max(1, countToRemove);
      const shuffledWrong = shuffleDeterministic(wrongLeft, rng);
      const pickedToRemove = shuffledWrong.slice(
        0,
        Math.min(wrongLeft.length, safeRemoveCount),
      );
      const updatedElim = Array.from(new Set([...prevEliminated, ...pickedToRemove]));
      nextEliminatedMap[q.id] = updatedElim;

      const curDraft = nextDrafts[q.id];
      if (
        curDraft?.kind === 'pg_single' &&
        curDraft.selectedOption &&
        updatedElim.includes(curDraft.selectedOption)
      ) {
        nextDrafts[q.id] = {kind: 'pg_single', selectedOption: null};
      }
      break;
    }

    case 'pg_complex': {
      const wrongLeft = getWrongOptionsRemaining(q, prevEliminated);
      // Remove 1-2 distractors while preserving >= 1 distractor if possible when 2 remain (removes 1)
      const removeCount = wrongLeft.length >= 3 ? 2 : 1;
      const shuffledWrong = shuffleDeterministic(wrongLeft, rng);
      const pickedToRemove = shuffledWrong.slice(0, removeCount);
      const updatedElim = Array.from(new Set([...prevEliminated, ...pickedToRemove]));
      nextEliminatedMap[q.id] = updatedElim;

      const curDraft = nextDrafts[q.id];
      if (curDraft?.kind === 'pg_complex') {
        nextDrafts[q.id] = {
          kind: 'pg_complex',
          selectedOptions: curDraft.selectedOptions.filter(
            (opt) => !updatedElim.includes(opt),
          ),
        };
      }
      break;
    }

    case 'group': {
      const prevLocked = nextLockedMap[q.id]?.groupIndices ?? [];
      const curDraft = nextDrafts[q.id];
      const curAssign = curDraft?.kind === 'group' ? {...curDraft.assignments} : {};
      // Prefer locking an unlocked statement not yet matching key
      let targetIdx = q.statements.findIndex(
        (st, idx) => !prevLocked.includes(idx) && curAssign[idx] !== st.kategori,
      );
      if (targetIdx < 0) {
        targetIdx = q.statements.findIndex((_, idx) => !prevLocked.includes(idx));
      }
      if (targetIdx < 0) return state;

      curAssign[targetIdx] = q.statements[targetIdx].kategori;
      nextDrafts[q.id] = {kind: 'group', assignments: curAssign};
      nextLockedMap[q.id] = {
        ...nextLockedMap[q.id],
        groupIndices: [...prevLocked, targetIdx],
      };
      break;
    }

    case 'pair': {
      const prevLocked = nextLockedMap[q.id]?.pairLeftIndices ?? [];
      const curDraft = nextDrafts[q.id];
      const curMatches = curDraft?.kind === 'pair' ? {...curDraft.matches} : {};
      let targetLeft = q.pasangan.findIndex(
        (_, idx) => !prevLocked.includes(idx) && curMatches[idx] !== idx,
      );
      if (targetLeft < 0) {
        targetLeft = q.pasangan.findIndex((_, idx) => !prevLocked.includes(idx));
      }
      if (targetLeft < 0) return state;

      // Free targetLeft's right index if another unlocked left had matched it
      for (const [lStr, rIdx] of Object.entries(curMatches)) {
        const lNum = Number(lStr);
        if (rIdx === targetLeft && lNum !== targetLeft && !prevLocked.includes(lNum)) {
          delete curMatches[lNum];
        }
      }
      curMatches[targetLeft] = targetLeft;
      nextDrafts[q.id] = {kind: 'pair', matches: curMatches};
      nextLockedMap[q.id] = {
        ...nextLockedMap[q.id],
        pairLeftIndices: [...prevLocked, targetLeft],
      };
      break;
    }

    case 'sequence': {
      const prevLocked = nextLockedMap[q.id]?.sequenceSlots ?? [];
      const curDraft = nextDrafts[q.id];
      const prevOrdered =
        curDraft?.kind === 'sequence' ? [...curDraft.orderedPoolIndices] : [];
      // Pick first unlocked slot pos that isn't already right
      let targetPos = q.urutan.findIndex(
        (_, pos) => !prevLocked.includes(pos) && prevOrdered[pos] !== pos,
      );
      if (targetPos < 0) {
        targetPos = q.urutan.findIndex((_, pos) => !prevLocked.includes(pos));
      }
      if (targetPos < 0) return state;

      const lowestUnlocked = q.urutan.findIndex(
        (_, pos) => !prevLocked.includes(pos),
      );
      const finalLockedPos = lowestUnlocked >= 0 ? lowestUnlocked : targetPos;
      const denseOrdered: number[] = [];
      const fixedPool = finalLockedPos;
      const lockedPoolValues = new Set(
        prevLocked.map((lp) => prevOrdered[lp] ?? lp),
      );
      const remainingOld = prevOrdered.filter(
        (p) => p !== fixedPool && !lockedPoolValues.has(p),
      );
      let remCursor = 0;
      for (let pos = 0; pos < q.urutan.length; pos += 1) {
        if (pos === finalLockedPos) {
          denseOrdered.push(fixedPool);
        } else if (prevLocked.includes(pos)) {
          denseOrdered.push(prevOrdered[pos] ?? pos);
        } else if (remCursor < remainingOld.length) {
          denseOrdered.push(remainingOld[remCursor]);
          remCursor += 1;
        }
      }

      nextDrafts[q.id] = {
        kind: 'sequence',
        orderedPoolIndices: denseOrdered,
      };
      nextLockedMap[q.id] = {
        ...nextLockedMap[q.id],
        sequenceSlots: [...prevLocked, finalLockedPos],
      };
      break;
    }

    case 'boolean':
      return state;
  }

  return {
    ...state,
    drafts: nextDrafts,
    tactic5050UsedCount: state.tactic5050UsedCount + 1,
    used5050Ids: [...state.used5050Ids, q.id],
    eliminatedOptionsByQ: nextEliminatedMap,
    lockedSubItemsByQ: nextLockedMap,
    lifelinesUsed: [...state.lifelinesUsed, '50_50'],
  };
}

function escapeRegExp(input: string): string {
  return input.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function extractPromptKeywordCue(question: TkaQuestion): string {
  const plain = question.pertanyaan
    .replace(/\$\$[\s\S]*?\$\$/g, ' [rumus] ')
    .replace(/\$[^$\n]+?\$/g, ' [rumus] ')
    .replace(/[^\p{L}\p{N}\s.,?![\]-]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const words = plain
    .split(/\s+/)
    .filter((w) => w.length >= 4 && !/^(yang|untuk|dari|pada|adalah|dengan|dalam|berikut|manakah)$/i.test(w))
    .slice(0, 5);

  if (words.length >= 2) {
    return `Sorot kata kunci soal: "${words.join(' · ')}" — periksa keterkaitan syarat utamanya terlebih dahulu.`;
  }

  switch (question.adapterKind) {
    case 'pg_complex':
      return 'Sorot Metode: Uji setiap pernyataan satu per satu terhadap syarat soal, karena lebih dari satu opsi bernilai benar.';
    case 'boolean':
      return 'Sorot Metode: Cari satu contoh penyangkal atau bukti fakta utama pada bacaan sebelum memilih.';
    case 'group':
      return 'Sorot Metode: Kelompokkan pernyataan yang ciri pembedanya paling jelas terlebih dahulu.';
    case 'pair':
      return 'Sorot Metode: Pasangkan item yang paling pasti dulu agar pilihan tersisa makin mengerucut.';
    case 'sequence':
      return 'Sorot Metode: Tentukan langkah awal (pemicu) dan langkah akhir (hasil), lalu susun bagian tengahnya.';
    default:
      return 'Sorot Metode: Identifikasi besaran yang diketahui dan yang ditanyakan pada soal sebelum menghitung.';
  }
}

/**
 * Pure anti-leak hint extractor for `💡 Sorot Metode`:
 * Extracts method/step clues from `question.hint` or `question.pembahasan` while
 * strictly stripping explicit answer leaks (`Jadi jawabannya adalah B`, exact keys, etc.).
 */
export function extractSafeHint(question: TkaQuestion): {
  hintText: string | null;
  shouldFallbackToEliminateOrKeyword: boolean;
  keywordFallback: string;
} {
  const keywordFallback = extractPromptKeywordCue(question);
  const rawSource = (question.hint?.trim() || question.pembahasan?.trim() || '').trim();
  if (!rawSource) {
    return {
      hintText: null,
      shouldFallbackToEliminateOrKeyword: true,
      keywordFallback,
    };
  }

  // Split into sentence/line segments and drop or scrub any answer-leaking parts
  const segments = rawSource
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const leakClauseRegex =
    /(?:^|\b)(?:jadi|maka|sehingga|oleh karena itu|dengan demikian|kesimpulannya)?\s*(?:jawabannya|jawaban yang benar|jawaban tepat|kunci jawaban|kuncinya|pilihan yang benar|pilihan yang tepat|opsi yang benar)\b[\s\S]*/i;
  const optionLetterLeakRegex =
    /\b(?:opsi|pilihan|huruf|jawaban)\s+[A-E]\b|^[A-E]\s*[.)]\s*/i;

  const exactKeys: string[] = [];
  if (question.adapterKind === 'pg_single') {
    exactKeys.push(question.kunci);
  } else if (question.adapterKind === 'pg_complex') {
    exactKeys.push(...question.kunciGanda);
  } else if (question.adapterKind === 'boolean') {
    exactKeys.push(question.kunci);
  }

  const safeSegments: string[] = [];
  for (let seg of segments) {
    // Strip explicit answer-conclusion clauses
    seg = seg.replace(leakClauseRegex, '').trim();
    if (!seg) continue;

    // Drop segments directly referencing an option letter like "pilihan B"
    if (optionLetterLeakRegex.test(seg)) continue;

    // Check if segment explicitly states "= <key>" or "adalah <key>" or contains exact long key verbatim
    let leaksExactKey = false;
    for (const k of exactKeys) {
      const cleanKey = k.trim();
      if (!cleanKey) continue;
      const escaped = escapeRegExp(cleanKey);
      const isShortAlphaNum = cleanKey.length <= 4;
      const eqPattern = isShortAlphaNum
        ? new RegExp(`(?:=|adalah|yaitu|ialah|:)\\s*["']?${escaped}["']?(?:\\b|$)`, 'i')
        : new RegExp(`(?:^|\\s)["']?${escaped}["']?(?:\\s|$|[.,!?])`, 'i');
      if (eqPattern.test(seg)) {
        leaksExactKey = true;
        break;
      }
    }
    if (leaksExactKey) continue;

    // Clean trailing punctuation noise
    const cleaned = seg.replace(/[,:;-\s]+$/, '').trim();
    if (cleaned.length >= 12) {
      safeSegments.push(cleaned);
    }
    if (safeSegments.length >= 2) break;
  }

  const combined = safeSegments.join(' ').trim();
  if (combined.length < 12) {
    return {
      hintText: null,
      shouldFallbackToEliminateOrKeyword: true,
      keywordFallback,
    };
  }

  const truncated =
    combined.length > 180 ? `${combined.slice(0, 177).trim()}...` : combined;
  return {
    hintText: truncated,
    shouldFallbackToEliminateOrKeyword: false,
    keywordFallback,
  };
}

export function canUseTacticSorotMetode(state: TkaGameState): TacticAvailability {
  if (!isTacticsEligible(state)) {
    return {allowed: false, reason: 'Khusus Mode Ekspedisi Solo'};
  }
  if (state.isCurrentLocked) {
    return {allowed: false, reason: 'Jawaban pos ini sudah dikunci'};
  }
  if (state.tacticSorotUsedCount >= TKA_TACTIC_SOROT_LIMIT) {
    return {allowed: false, reason: 'Kuota Sorot Metode habis (2/2)'};
  }
  const q = getActiveTkaQuestion(state);
  if (!q) return {allowed: false, reason: 'Soal tidak tersedia'};
  if (state.revealedHintsByQ[q.id]) {
    return {allowed: false, reason: 'Petunjuk pos ini sudah dibuka'};
  }
  return {allowed: true};
}

export function applyTacticSorotMetode(
  state: TkaGameState,
  rng: () => number = createDeterministicRng(
    `sorot:${getActiveTkaQuestion(state)?.id ?? ''}:${state.tacticSorotUsedCount}`,
  ),
): TkaGameState {
  const check = canUseTacticSorotMetode(state);
  if (!check.allowed) return state;

  const q = getActiveTkaQuestion(state);
  if (!q) return state;

  const extracted = extractSafeHint(q);
  const nextEliminatedMap = {...state.eliminatedOptionsByQ};
  const nextDrafts = {...state.drafts};
  let hintText = extracted.hintText;
  let usedFallbackElimination = false;

  if (!hintText || extracted.shouldFallbackToEliminateOrKeyword) {
    const prevElim = nextEliminatedMap[q.id] ?? [];
    const wrongLeft = getWrongOptionsRemaining(q, prevElim);
    const minWrongNeeded = q.adapterKind === 'pg_complex' ? 2 : 1;

    if (
      (q.adapterKind === 'pg_single' || q.adapterKind === 'pg_complex') &&
      wrongLeft.length >= minWrongNeeded &&
      // Always keep at least 1 wrong option on pg_single so it doesn't auto-solve
      (q.adapterKind !== 'pg_single' || wrongLeft.length >= 2)
    ) {
      const shuffled = shuffleDeterministic(wrongLeft, rng);
      const removed = shuffled[0];
      const updatedElim = Array.from(new Set([...prevElim, removed]));
      nextEliminatedMap[q.id] = updatedElim;
      usedFallbackElimination = true;
      hintText =
        'Pembahasan langsung belum tersedia tanpa membocorkan kunci — 1 opsi pengecoh disingkirkan otomatis untuk membantumu.';

      const curDraft = nextDrafts[q.id];
      if (curDraft?.kind === 'pg_single' && curDraft.selectedOption === removed) {
        nextDrafts[q.id] = {kind: 'pg_single', selectedOption: null};
      } else if (curDraft?.kind === 'pg_complex') {
        nextDrafts[q.id] = {
          kind: 'pg_complex',
          selectedOptions: curDraft.selectedOptions.filter((o) => o !== removed),
        };
      }
    } else {
      hintText = extracted.keywordFallback;
    }
  }

  return {
    ...state,
    drafts: nextDrafts,
    tacticSorotUsedCount: state.tacticSorotUsedCount + 1,
    eliminatedOptionsByQ: nextEliminatedMap,
    revealedHintsByQ: {
      ...state.revealedHintsByQ,
      [q.id]: {
        text: hintText,
        usedFallbackElimination,
      },
    },
    lifelinesUsed: [...state.lifelinesUsed, 'sorot_metode'],
  };
}

export function canParkBackupPost(state: TkaGameState): TacticAvailability {
  if (!isTacticsEligible(state)) {
    return {allowed: false, reason: 'Pos Cadangan hanya aktif di Ekspedisi Solo'};
  }
  if (state.isCurrentLocked) {
    return {allowed: false, reason: 'Jawaban pos ini sudah dikunci'};
  }
  if (state.currentIndex >= state.questions.length - 1) {
    return {allowed: false, reason: 'Ini sudah pos terakhir di antrean'};
  }
  const q = getActiveTkaQuestion(state);
  if (!q) return {allowed: false, reason: 'Soal tidak tersedia'};
  if (state.parkedQuestionIds.includes(q.id)) {
    return {allowed: false, reason: 'Pos ini sudah pernah diparkir ke belakang'};
  }
  return {allowed: true};
}

export function parkBackupPost(state: TkaGameState): TkaGameState {
  const check = canParkBackupPost(state);
  if (!check.allowed) return state;

  const q = getActiveTkaQuestion(state);
  if (!q) return state;

  const reordered = state.questions.slice();
  const [parked] = reordered.splice(state.currentIndex, 1);
  reordered.push(parked);

  const nextTimer = resolveConfiguredTimerSeconds(
    state.config,
    reordered.length,
  );

  return {
    ...state,
    questions: reordered,
    isCurrentLocked: false,
    timedOut: false,
    remainingSeconds: nextTimer,
    parkedQuestionIds: [...state.parkedQuestionIds, q.id],
    tacticBackupUsedCount: state.tacticBackupUsedCount + 1,
    lifelinesUsed: [...state.lifelinesUsed, 'pos_cadangan'],
  };
}

// ============================================================================
// STAGE 10B: PURE KEYBOARD SHORTCUT RESOLVER (LAPTOP / DESKTOP)
// ============================================================================

export interface TkaKeyboardResolveInput {
  key: string;
  phase: 'playing' | 'finished';
  gameMode: TkaGameMode;
  playModeExtension: PlayMode;
  isPaused: boolean;
  isCurrentLocked: boolean;
  isLastQuestion: boolean;
  canLockExpedition: boolean;
  isScratchpadOpen: boolean;
  isConfirmModalOpen: boolean;
  isMobileNavOpen: boolean;
  isInputFocused: boolean;
  adapterKind: TkaAdapterKind;
  optionCount: number;
  eliminatedOptions?: readonly string[];
  optionTexts?: readonly string[];
}

export type TkaKeyboardAction =
  | {type: 'SELECT_OPTION_INDEX'; index: number}
  | {type: 'LOCK_EXPEDITION'}
  | {type: 'ADVANCE_EXPEDITION'}
  | {type: 'TRYOUT_NEXT'}
  | {type: 'TOGGLE_SCRATCHPAD'}
  | {type: 'CLOSE_SCRATCHPAD'}
  | {type: 'TOGGLE_RAGU'}
  | {type: 'USE_POS_CADANGAN'}
  | {type: 'TOGGLE_PAUSE'}
  | {type: 'CLOSE_CONFIRM_MODAL'}
  | {type: 'CLOSE_MOBILE_NAV'};

export function resolveTkaKeyboardAction(
  input: TkaKeyboardResolveInput,
): TkaKeyboardAction | null {
  if (input.phase !== 'playing' || input.isInputFocused) {
    return null;
  }

  if (input.key === 'Escape') {
    if (input.isConfirmModalOpen) return {type: 'CLOSE_CONFIRM_MODAL'};
    if (input.isMobileNavOpen) return {type: 'CLOSE_MOBILE_NAV'};
    if (input.isScratchpadOpen) return {type: 'CLOSE_SCRATCHPAD'};
    if (input.isPaused) return {type: 'TOGGLE_PAUSE'};
    return null;
  }

  if (input.isConfirmModalOpen || input.isMobileNavOpen) {
    return null;
  }

  const lower = input.key.toLowerCase();
  if (lower === 'p') {
    return {type: 'TOGGLE_PAUSE'};
  }

  if (input.isPaused) {
    return null;
  }

  if (lower === 'c') {
    return {type: 'TOGGLE_SCRATCHPAD'};
  }

  if (lower === 'r') {
    if (input.gameMode === 'tryout_sim') {
      return {type: 'TOGGLE_RAGU'};
    }
    if (
      input.gameMode === 'ekspedisi' &&
      input.playModeExtension === 'solo' &&
      !input.isCurrentLocked
    ) {
      return {type: 'USE_POS_CADANGAN'};
    }
    return null;
  }

  if (input.key === 'Enter') {
    if (input.gameMode === 'ekspedisi') {
      if (input.isCurrentLocked) return {type: 'ADVANCE_EXPEDITION'};
      if (input.canLockExpedition) return {type: 'LOCK_EXPEDITION'};
      return null;
    }
    if (!input.isLastQuestion) {
      return {type: 'TRYOUT_NEXT'};
    }
    return null;
  }

  if (input.key >= '1' && input.key <= '4' && !input.isCurrentLocked) {
    if (
      input.adapterKind === 'pg_single' ||
      input.adapterKind === 'pg_complex' ||
      input.adapterKind === 'boolean'
    ) {
      const idx = Number(input.key) - 1;
      if (idx < input.optionCount) {
        const optText = input.optionTexts?.[idx];
        if (optText && input.eliminatedOptions?.includes(optText)) {
          return null;
        }
        return {type: 'SELECT_OPTION_INDEX', index: idx};
      }
    }
  }

  return null;
}

