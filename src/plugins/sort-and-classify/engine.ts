import {
  recordToUniversalItem,
  type AudioType,
  type EducationPhase,
  type QuestionItemRecord,
  type QuestionPackRecord,
  type SessionScoreRecord,
  type SessionWinnerSide,
  type VisualType,
} from '../../sdk';

export const SORT_GAME_ID = 'sort_and_classify' as const;

export const DRAG_THRESHOLD_PX = 6;
export const MAGNETIC_PAD_PX = 20;
export const WRONG_FEEDBACK_MS = 300;
export const CORRECT_FEEDBACK_MS = 240;
/** 400ms grace lock on Estafet Tim (Relay) turn transition so two IFP students never clash */
export const RELAY_TURN_LOCK_MS = 400;
export const MAX_VISUAL_TOKENS_PER_BASKET = 6;
export const CONVEYOR_MAX_REQUEUES = 1;

export const SCORE_FIRST_TRY = 100;
export const SCORE_RETRY = 50;
export const STREAK_BONUS_THRESHOLD = 3;
export const STREAK_BONUS_STEP = 20;
export const STREAK_BONUS_CAP = 60;

export const SORT_TIMER_OPTIONS = [0, 45, 60, 90] as const;
export type SortTimerOption = (typeof SORT_TIMER_OPTIONS)[number];

export type DeviceClass = 'mobile' | 'tablet' | 'laptop' | 'ifp';

export type SortGameMode = 'relaxed' | 'conveyor' | 'relay';
export type RelayTeamId = 'red' | 'blue';

export type BasketShapeId = 'circle' | 'square' | 'triangle' | 'diamond';

export interface BasketVisualProfile {
  slotNumber: 1 | 2 | 3 | 4;
  shape: BasketShapeId;
  shapeLabel: string;
  accentHex: string;
  borderHex: string;
  bgTintHex: string;
  headerBgHex: string;
  tokenHex: string;
  textHex: string;
}

/**
 * 4 High-Contrast Anti-Color-Only Basket Profiles (color + number [1]–[4] + distinct shape).
 * Designed for bright classrooms and color-vision accessibility (WCAG AA/AAA).
 */
export const BASKET_VISUAL_PROFILES: readonly BasketVisualProfile[] = [
  {
    slotNumber: 1,
    shape: 'circle',
    shapeLabel: 'Lingkaran',
    accentHex: '#1D4ED8',
    borderHex: '#2563EB',
    bgTintHex: '#EFF6FF',
    headerBgHex: '#DBEAFE',
    tokenHex: '#2563EB',
    textHex: '#1E3A8A',
  },
  {
    slotNumber: 2,
    shape: 'square',
    shapeLabel: 'Kotak',
    accentHex: '#047857',
    borderHex: '#059669',
    bgTintHex: '#ECFDF5',
    headerBgHex: '#D1FAE5',
    tokenHex: '#059669',
    textHex: '#064E3B',
  },
  {
    slotNumber: 3,
    shape: 'triangle',
    shapeLabel: 'Segitiga',
    accentHex: '#B45309',
    borderHex: '#D97706',
    bgTintHex: '#FFFBEB',
    headerBgHex: '#FEF3C7',
    tokenHex: '#D97706',
    textHex: '#78350F',
  },
  {
    slotNumber: 4,
    shape: 'diamond',
    shapeLabel: 'Belah Ketupat',
    accentHex: '#6D28D9',
    borderHex: '#7C3AED',
    bgTintHex: '#F5F3FF',
    headerBgHex: '#EDE9FE',
    tokenHex: '#7C3AED',
    textHex: '#4C1D95',
  },
] as const;

export interface SortClassifyConfig {
  gameMode: SortGameMode;
  /** Round timer in seconds (0 = Nonaktif, 45 / 60 / 90) */
  timerSeconds: SortTimerOption;
  /** Synchronized with SDK gameMotion & prefers-reduced-motion */
  reducedMotion: boolean;
  /** Auto-TTS reading on item change (default true on Fase A Relaxed, false on Conveyor) */
  autoAudio: boolean;
  /** Optional custom team names for Relay mode: [Tim Merah, Tim Biru] */
  teamNames: [string, string];
}

export const DEFAULT_SORT_CONFIG: SortClassifyConfig = {
  gameMode: 'relaxed',
  timerSeconds: 0,
  reducedMotion: false,
  autoAudio: false,
  teamNames: ['Tim Merah', 'Tim Biru'],
};

export interface SortItemCard {
  itemId: string;
  sourceQuestionId: string;
  text: string;
  targetCategoryId: string;
  targetCategoryLabel: string;
  visualType: VisualType;
  visualContent: string;
  audioType: AudioType;
  audioContent: string;
  enableTts: boolean;
  pembahasan: string;
  /** Optional non-spoiler hint text on item or parent question */
  hint?: string;
}

export interface SortBasket {
  id: string;
  slotIndex: 0 | 1 | 2 | 3;
  label: string;
  expectedItemCount: number;
}

export interface SortRound {
  roundIndex: number;
  sourceQuestionId: string;
  batchIndex: number;
  totalBatchesInQuestion: number;
  prompt: string;
  pembahasan: string;
  hint?: string;
  visualType: VisualType;
  visualContent: string;
  audioType: AudioType;
  audioContent: string;
  enableTts: boolean;
  baskets: SortBasket[];
  items: SortItemCard[];
}

export interface RoundGroupedBasketSummary {
  roundIndex: number;
  prompt: string;
  basketId: string;
  slotIndex: 0 | 1 | 2 | 3;
  categoryLabel: string;
  items: Array<{itemId: string; text: string; missedOnConveyor?: boolean}>;
}

export type SortGamePhase =
  | 'playing'
  | 'correct_lock'
  | 'wrong_lock'
  | 'round_complete'
  | 'round_timeout'
  | 'paused'
  | 'finished';

export type ResumableSortPhase =
  | 'playing'
  | 'correct_lock'
  | 'wrong_lock'
  | 'round_complete'
  | 'round_timeout';

export interface SortAttemptFeedback {
  kind: 'correct' | 'wrong';
  basketId: string;
  itemId: string;
  pointsAwarded: number;
  streakAfter: number;
  streakMilestone: number | null;
  teamId?: RelayTeamId;
  triggeredAtMs: number;
}

export interface SortGameState {
  phase: SortGamePhase;
  phaseBeforePause: ResumableSortPhase | null;
  config: SortClassifyConfig;
  rounds: SortRound[];
  currentRoundIndex: number;
  /** Live queue of remaining items in the active round (supports Relay & Conveyor requeue cleanly) */
  roundQueue: SortItemCard[];
  /** Number of items completed (sorted or finalized after 2nd conveyor miss) in active round */
  currentItemIndex: number;
  /** Selected active target item ID (Conveyor Tap selection; defaults to roundQueue[0]) */
  activeTargetItemId: string | null;
  /** Unique item count across all sanitized rounds (NEVER inflated by requeues) */
  totalUniqueItems: number;
  /** Completed unique items sorted correctly so far */
  sortedItemsCount: number;
  /** Items sorted per basket in the active round (drives Living Baskets + counter) */
  roundSortedByBasket: Record<string, Array<{itemId: string; text: string}>>;
  /** Complete grouped history across all rounds (drives Podium Ringkasan Kelompok) */
  groupedSummary: RoundGroupedBasketSummary[];
  /** Item IDs that had at least 1 wrong attempt or conveyor miss before succeeding */
  retriedItemIds: string[];
  /** Conveyor requeue counter per itemId (strictly capped at 1 requeue -> anti-infinite-loop) */
  conveyorRequeueCounts: Record<string, number>;
  /** Items missed twice on Conveyor and resolved to final review */
  missedForReviewIds: string[];
  score: number;
  streak: number;
  bestStreak: number;
  correctFirstTry: number;
  wrongAttempts: number;
  /** Estafet Tim (Relay) explicit 2-team state */
  activeTeam: RelayTeamId;
  teamScores: {red: number; blue: number};
  teamStreaks: {red: number; blue: number};
  /** Teacher Hint (>=3 categories) state */
  consecutiveWrongOnCurrentItem: number;
  lastWrongItemId: string | null;
  hintOfferSoftGlow: boolean;
  activeHintText: string | null;
  eliminatedBasketIds: string[];
  hintsUsed: number;
  missedConveyor: number;
  /** Deterministic Round Timer state */
  timerEnabled: boolean;
  roundDurationMs: number;
  roundRemainingMs: number;
  timeoutCount: number;
  lastFeedback: SortAttemptFeedback | null;
  startedAtMs: number;
  pausedAtMs: number | null;
  accumulatedPauseMs: number;
  elapsedMs: number;
}

export interface Rect2D {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export interface BasketHitBox {
  basketId: string;
  rect: Rect2D;
}

export interface SortAttemptResult {
  nextState: SortGameState;
  outcome: 'ignored' | 'correct' | 'wrong';
  pointsAwarded: number;
  streakAfter: number;
}

export interface SortSessionScorePayload extends SessionScoreRecord {
  device_class: DeviceClass;
  game_mode: SortGameMode;
  total_items: number;
  score: number;
  stars: 1 | 2 | 3;
  best_streak: number;
  correct_first_try: number;
  wrong_attempts: number;
  hints_used: number;
  missed_conveyor: number;
}

export interface ConveyorSuitabilityReport {
  recommendRelaxed: boolean;
  longOrMathItemCount: number;
  totalItemCount: number;
  reason: string | null;
}

export type SortKeyboardAction =
  | {type: 'none'}
  | {type: 'select_basket'; basketId: string}
  | {type: 'toggle_pause'}
  | {type: 'close_overlay'};

export function detectDeviceClass(viewportWidth: number): DeviceClass {
  if (viewportWidth >= 1440) return 'ifp';
  if (viewportWidth >= 1024) return 'laptop';
  if (viewportWidth >= 640) return 'tablet';
  return 'mobile';
}

export function resolveDefaultAutoAudio(
  gameMode: SortGameMode,
  phase?: EducationPhase | null,
): boolean {
  // Always OFF by default on Conveyor so audio never piles up noisily
  if (gameMode === 'conveyor') return false;
  // ON by default for Fase A in Relaxed mode
  if (gameMode === 'relaxed' && phase === 'A') return true;
  return false;
}

export function resolveDefaultTimerForPhase(
  phase?: EducationPhase | null,
): SortTimerOption {
  if (phase === 'A') return 0;
  return 0;
}

export function sanitizeRelayTeamName(
  raw: string,
  fallback: string,
): string {
  const cleaned = raw.trim().slice(0, 18);
  return cleaned || fallback;
}

function asTrimmedString(value: unknown): string {
  if (typeof value === 'string') return value.trim();
  if (typeof value === 'number' || typeof value === 'boolean') {
    return String(value).trim();
  }
  return '';
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Deterministic Fisher-Yates shuffle (accepts injectable RNG for reproducible unit tests).
 */
export function shuffleItems<T>(
  list: readonly T[],
  rng: () => number = Math.random,
): T[] {
  const copy = list.slice();
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy;
}

/**
 * Splits categories into balanced batches of 2–4 categories each so NO batch
 * ever contains only 1 category and drop-zones NEVER require scrolling.
 */
export function splitCategoriesIntoBalancedBatches(
  categories: readonly string[],
): string[][] {
  const count = categories.length;
  if (count <= 0) return [];
  if (count <= 4) return [categories.slice()];

  const batchCount = Math.ceil(count / 4);
  const baseSize = Math.floor(count / batchCount);
  const remainder = count % batchCount;

  const batches: string[][] = [];
  let cursor = 0;
  for (let b = 0; b < batchCount; b += 1) {
    const size = baseSize + (b < remainder ? 1 : 0);
    batches.push(categories.slice(cursor, cursor + size));
    cursor += size;
  }
  return batches;
}

interface RawGroupExtraction {
  categories: string[];
  entries: Array<{text: string; kategori: string; hint?: string}>;
  questionHint?: string;
}

function extractRawGroupFields(record: QuestionItemRecord): RawGroupExtraction {
  const p = record.payload ?? {};
  const questionHint = asTrimmedString(p.hint ?? p.petunjuk_singkat) || undefined;

  if (Array.isArray(p.kategori) && Array.isArray(p.item_kategori)) {
    const categories = Array.from(
      new Set(p.kategori.map((c) => asTrimmedString(c)).filter(Boolean)),
    );
    const entries: Array<{text: string; kategori: string; hint?: string}> = [];
    for (const rawEntry of p.item_kategori) {
      if (!isRecord(rawEntry)) continue;
      const text = asTrimmedString(
        rawEntry.teks ?? rawEntry.item ?? rawEntry.label,
      );
      const kategori = asTrimmedString(rawEntry.kategori ?? rawEntry.group);
      const itemHint =
        asTrimmedString(rawEntry.hint ?? rawEntry.petunjuk) || undefined;
      if (text && kategori) {
        entries.push({text, kategori, hint: itemHint});
      }
    }
    return {categories, entries, questionHint};
  }

  const converted = recordToUniversalItem(record);
  if (converted.tipe !== 'group') {
    return {categories: [], entries: [], questionHint};
  }
  const categories = Array.from(
    new Set(converted.kategori.map((c) => asTrimmedString(c)).filter(Boolean)),
  );
  const entries = converted.item_kategori
    .map((entry) => ({
      text: asTrimmedString(entry.teks),
      kategori: asTrimmedString(entry.kategori),
    }))
    .filter((entry) => entry.text.length > 0 && entry.kategori.length > 0);
  return {categories, entries, questionHint: converted.hint ?? questionHint};
}

/**
 * Sanitizes raw `QuestionItemRecord[]` into playable `SortRound[]`:
 * 1. Filters strictly to `group` questions.
 * 2. Matches each `item_kategori` entry against declared `kategori` (discards mismatched items).
 * 3. Strips empty categories (0 valid items) BEFORE forming rounds or batching.
 * 4. Skips questions left with < 2 valid categories.
 * 5. Auto-batches > 4 valid categories into balanced sub-rounds of 2–4 categories (never 1).
 * 6. Shuffles item order inside every round/batch.
 */
export function extractAndBatchSortRounds(
  records: readonly QuestionItemRecord[],
  rng: () => number = Math.random,
): SortRound[] {
  const rounds: SortRound[] = [];

  for (const record of records) {
    if (record.questionType !== 'group') continue;

    const {
      categories: declaredCategories,
      entries: rawEntries,
      questionHint,
    } = extractRawGroupFields(record);
    if (declaredCategories.length < 2 || rawEntries.length === 0) continue;

    const exactSet = new Set(declaredCategories);
    const lowerMap = new Map<string, string>();
    for (const cat of declaredCategories) {
      const lower = cat.toLowerCase();
      if (!lowerMap.has(lower)) {
        lowerMap.set(lower, cat);
      }
    }

    const itemsByCategory = new Map<
      string,
      Array<{text: string; hint?: string}>
    >();
    for (const cat of declaredCategories) {
      itemsByCategory.set(cat, []);
    }

    for (const entry of rawEntries) {
      const matchedCat = exactSet.has(entry.kategori)
        ? entry.kategori
        : lowerMap.get(entry.kategori.toLowerCase());
      if (!matchedCat) continue;
      itemsByCategory.get(matchedCat)?.push({
        text: entry.text,
        hint: entry.hint,
      });
    }

    // STEP 1 (MANDATORY): Remove empty categories (0 valid items) BEFORE batching
    const nonEmptyCategories = declaredCategories.filter(
      (cat) => (itemsByCategory.get(cat)?.length ?? 0) > 0,
    );
    if (nonEmptyCategories.length < 2) continue;

    // STEP 2: Auto-batch > 4 categories into balanced 2–4 category sub-rounds
    const batches = splitCategoriesIntoBalancedBatches(nonEmptyCategories);

    batches.forEach((batchCategories, batchIdx) => {
      const roundIndex = rounds.length;
      const basketIdByLabel = new Map<string, string>();

      const baskets: SortBasket[] = batchCategories.map((label, slotIdx) => {
        const basketId = `${record.id}-b${batchIdx}-s${slotIdx}`;
        basketIdByLabel.set(label, basketId);
        return {
          id: basketId,
          slotIndex: slotIdx as 0 | 1 | 2 | 3,
          label,
          expectedItemCount: itemsByCategory.get(label)?.length ?? 0,
        };
      });

      const unshuffledCards: SortItemCard[] = [];
      let localItemCounter = 0;
      for (const label of batchCategories) {
        const targetCategoryId = basketIdByLabel.get(label) ?? '';
        const list = itemsByCategory.get(label) ?? [];
        for (const itemObj of list) {
          localItemCounter += 1;
          unshuffledCards.push({
            itemId: `${record.id}-b${batchIdx}-i${localItemCounter}`,
            sourceQuestionId: record.id,
            text: itemObj.text,
            targetCategoryId,
            targetCategoryLabel: label,
            visualType: record.visualType ?? 'none',
            visualContent: record.visualContent ?? '',
            audioType: record.audioType ?? 'none',
            audioContent: record.audioContent ?? record.mediaRefs?.[0] ?? '',
            enableTts: record.enableTts ?? record.audioType === 'tts',
            pembahasan: record.pembahasan ?? '',
            ...(itemObj.hint ? {hint: itemObj.hint} : {}),
          });
        }
      }

      if (unshuffledCards.length === 0) return;

      rounds.push({
        roundIndex,
        sourceQuestionId: record.id,
        batchIndex: batchIdx,
        totalBatchesInQuestion: batches.length,
        prompt:
          asTrimmedString(record.prompt) ||
          'Kelompokkan kartu berikut ke keranjang yang tepat!',
        pembahasan: record.pembahasan ?? '',
        ...(questionHint ? {hint: questionHint} : {}),
        visualType: record.visualType ?? 'none',
        visualContent: record.visualContent ?? '',
        audioType: record.audioType ?? 'none',
        audioContent: record.audioContent ?? record.mediaRefs?.[0] ?? '',
        enableTts: record.enableTts ?? record.audioType === 'tts',
        baskets,
        items: shuffleItems(unshuffledCards, rng),
      });
    });
  }

  return rounds;
}

/**
 * Counts inline KaTeX `$...$` expressions inside an item text.
 */
export function countKatexExpressions(text: string): number {
  const matches = text.match(/\$[^$]+\$/g);
  return matches ? matches.length : 0;
}

/**
 * Computes proportional conveyor transit duration (ms) so long text or KaTeX formulas
 * cross the belt slowly enough for comfortable classroom reading.
 */
export function computeConveyorTransitDurationMs(itemText: string): number {
  const baseMs = 10500;
  const trimmed = itemText.trim();
  const extraChars = Math.max(0, trimmed.length - 18);
  const charBonusMs = Math.min(6500, extraChars * 120);
  const mathCount = countKatexExpressions(trimmed);
  const mathBonusMs = Math.min(6600, mathCount * 2200);
  return Math.max(9500, Math.min(22000, baseMs + charBonusMs + mathBonusMs));
}

/**
 * Analyzes pack items to advise Mode Santai in Lobby when majority of items
 * are > 45 chars or contain >= 2 KaTeX formulas (non-blocking recommendation).
 */
export function analyzePackConveyorSuitability(
  rounds: readonly SortRound[],
): ConveyorSuitabilityReport {
  let totalItemCount = 0;
  let longOrMathItemCount = 0;

  for (const round of rounds) {
    for (const item of round.items) {
      totalItemCount += 1;
      const trimmed = item.text.trim();
      if (trimmed.length > 45 || countKatexExpressions(trimmed) >= 2) {
        longOrMathItemCount += 1;
      }
    }
  }

  const recommendRelaxed =
    totalItemCount > 0 && longOrMathItemCount * 2 >= totalItemCount;

  return {
    recommendRelaxed,
    longOrMathItemCount,
    totalItemCount,
    reason: recommendRelaxed
      ? 'Sebagian besar kartu di paket ini berteks panjang atau memuat rumus matematika. Disarankan menggunakan Mode Santai agar siswa lebih leluasa membaca (Mode Ban Berjalan tetap bisa dipilih).'
      : null,
  };
}

/**
 * TTS LaTeX Sanitizer for Indonesian Web Speech:
 * - Removes `$` delimiters
 * - Converts `\frac{a}{b}` -> `a per b`, `\times` -> `kali`, `\div` -> `bagi`,
 *   `+` -> `tambah`, math `-` -> `kurang`, `=` -> `sama dengan`, `H_2O` -> `H 2 O`
 * - Safely returns `""` (silent skip) for complex formulas (nested `\sqrt{\frac...}`,
 *   matrices, integrals, or any remaining raw backslash commands) so Web Speech NEVER
 *   reads "backslash" aloud or crashes.
 */
export function sanitizeTextForIndonesianTts(rawText: string): string {
  const input = rawText.trim();
  if (!input) return '';

  // Bail out safely on known complex LaTeX structures
  if (
    /\\(?:begin|end|matrix|pmatrix|bmatrix|vmatrix|cases|int|sum|prod|lim|infty|partial|nabla|vec|overline|underline)\b/i.test(
      input,
    ) ||
    /\\sqrt\s*\{[^}]*\\/.test(input) ||
    /\\frac\s*\{[^}]*\{/.test(input)
  ) {
    return '';
  }

  let out = input;

  // Convert simple \frac{a}{b} (non-nested braces) -> "a per b"
  out = out.replace(/\\frac\s*\{([^{}]+)\}\s*\{([^{}]+)\}/g, ' $1 per $2 ');

  // Convert common LaTeX operators & spacing commands
  out = out
    .replace(/\\times\b/g, ' kali ')
    .replace(/\\cdot\b/g, ' kali ')
    .replace(/\\div\b/g, ' bagi ')
    .replace(/\\neq\b/g, ' tidak sama dengan ')
    .replace(/\\leq\b/g, ' kurang dari sama dengan ')
    .replace(/\\geq\b/g, ' lebih dari sama dengan ')
    .replace(/\\text\s*\{([^{}]+)\}/g, ' $1 ')
    .replace(/\\(?:quad|qquad|,|;|!|\s)/g, ' ');

  // Convert chemical/math subscripts e.g. H_2O or H_{2}O -> H 2 O
  out = out.replace(/([A-Za-z0-9])\s*_\s*\{([^{}]+)\}/g, '$1 $2 ');
  out = out.replace(/([A-Za-z0-9])\s*_\s*([0-9]+|[A-Za-z])/g, '$1 $2 ');

  // Convert simple numeric superscripts e.g. x^2 or cm^{2} -> x pangkat 2
  out = out.replace(/([A-Za-z0-9])\s*\^\s*\{([0-9]+)\}/g, '$1 pangkat $2 ');
  out = out.replace(/([A-Za-z0-9])\s*\^\s*([0-9]+)/g, '$1 pangkat $2 ');

  // Inside `$...$` math segments, convert `-` to " kurang " before removing `$`
  out = out.replace(/\$([^$]+)\$/g, (_full, inner: string) => {
    return ` ${inner.replace(/-/g, ' kurang ')} `;
  });

  // Remove any stray `$` or `{}` left from simple math
  out = out.replace(/\$/g, ' ').replace(/[{}]/g, ' ');

  // Convert Unicode/ASCII math operators outside hyphenated words
  out = out
    .replace(/×/g, ' kali ')
    .replace(/÷/g, ' bagi ')
    .replace(/\+/g, ' tambah ')
    .replace(/=/g, ' sama dengan ')
    .replace(/(\d)\s*-\s*(\d)/g, '$1 kurang $2')
    .replace(/\s-\s/g, ' kurang ');

  // Final strict safety gate: if ANY raw backslash remains, silently skip!
  if (out.includes('\\')) {
    return '';
  }

  return out.replace(/\s+/g, ' ').trim();
}

/**
 * Returns true only once pointer movement strictly exceeds `thresholdPx` (default 6px),
 * ensuring quick taps never accidentally detach or flicker the card.
 */
export function shouldStartDrag(
  startX: number,
  startY: number,
  currentX: number,
  currentY: number,
  thresholdPx: number = DRAG_THRESHOLD_PX,
): boolean {
  return Math.hypot(currentX - startX, currentY - startY) > thresholdPx;
}

/**
 * Magnetic Snap Anti-Overlap target resolver:
 * Expands every basket hit-zone by `magnetPadPx` (default 20px, within 16–24px).
 * When the dragged card intersects >1 basket simultaneously, selects the winner by:
 *   1. Largest intersection area with the magnetic hit-zone (robust for unequal 2+1 widths),
 *   2. Tie-breaker: smallest Euclidean distance from card center to basket center (`nearest-center`).
 * NEVER defaults to first array index!
 */
export function resolveMagneticSnapTarget(
  cardRect: Rect2D,
  baskets: readonly BasketHitBox[],
  magnetPadPx: number = MAGNETIC_PAD_PX,
): string | null {
  if (baskets.length === 0) return null;

  const cardCenterX = (cardRect.left + cardRect.right) / 2;
  const cardCenterY = (cardRect.top + cardRect.bottom) / 2;

  let bestBasketId: string | null = null;
  let bestArea = 0;
  let bestCenterDistSq = Number.POSITIVE_INFINITY;

  for (const basket of baskets) {
    const expLeft = basket.rect.left - magnetPadPx;
    const expTop = basket.rect.top - magnetPadPx;
    const expRight = basket.rect.right + magnetPadPx;
    const expBottom = basket.rect.bottom + magnetPadPx;

    const overlapW =
      Math.min(cardRect.right, expRight) - Math.max(cardRect.left, expLeft);
    const overlapH =
      Math.min(cardRect.bottom, expBottom) - Math.max(cardRect.top, expTop);

    if (overlapW <= 0 || overlapH <= 0) continue;

    const area = overlapW * overlapH;
    const basketCenterX = (basket.rect.left + basket.rect.right) / 2;
    const basketCenterY = (basket.rect.top + basket.rect.bottom) / 2;
    const dx = cardCenterX - basketCenterX;
    const dy = cardCenterY - basketCenterY;
    const distSq = dx * dx + dy * dy;

    const areaDelta = area - bestArea;
    if (
      bestBasketId === null ||
      areaDelta > 1 ||
      (Math.abs(areaDelta) <= 1 && distSq < bestCenterDistSq)
    ) {
      bestBasketId = basket.basketId;
      bestArea = area;
      bestCenterDistSq = distSq;
    }
  }

  return bestBasketId;
}

/**
 * Streak bonus: starts at 3 consecutive correct (+20), scales +20 per item, capped at +60.
 */
export function calculateStreakBonus(streakCount: number): number {
  if (streakCount < STREAK_BONUS_THRESHOLD) return 0;
  return Math.min(
    STREAK_BONUS_CAP,
    (streakCount - STREAK_BONUS_THRESHOLD + 1) * STREAK_BONUS_STEP,
  );
}

/**
 * Official star rating based on `correctFirstTry / totalUniqueItems`:
 * 3★ >= 85%, 2★ 60%–84%, 1★ < 60% (minimum 1 appreciation star on completion).
 */
export function calculateStarRating(
  correctFirstTry: number,
  totalUniqueItems: number,
): 1 | 2 | 3 {
  if (totalUniqueItems <= 0) return 1;
  const ratio = correctFirstTry / totalUniqueItems;
  if (ratio >= 0.85) return 3;
  if (ratio >= 0.6) return 2;
  return 1;
}

function buildEmptyRoundBuckets(
  round: SortRound,
): Record<string, Array<{itemId: string; text: string}>> {
  const map: Record<string, Array<{itemId: string; text: string}>> = {};
  for (const b of round.baskets) {
    map[b.id] = [];
  }
  return map;
}

function buildInitialGroupedSummary(
  rounds: readonly SortRound[],
): RoundGroupedBasketSummary[] {
  const summaries: RoundGroupedBasketSummary[] = [];
  for (const round of rounds) {
    for (const basket of round.baskets) {
      summaries.push({
        roundIndex: round.roundIndex,
        prompt: round.prompt,
        basketId: basket.id,
        slotIndex: basket.slotIndex,
        categoryLabel: basket.label,
        items: [],
      });
    }
  }
  return summaries;
}

function flipRelayTeam(team: RelayTeamId): RelayTeamId {
  return team === 'red' ? 'blue' : 'red';
}

export function createInitialSortState(
  config: SortClassifyConfig,
  rounds: SortRound[],
  nowMs: number = Date.now(),
): SortGameState {
  const totalUniqueItems = rounds.reduce((sum, r) => sum + r.items.length, 0);
  const firstRound = rounds[0];
  const initialQueue = firstRound ? firstRound.items.slice() : [];
  const timerEnabled = config.timerSeconds > 0;
  const roundDurationMs = config.timerSeconds * 1000;

  return {
    phase: rounds.length > 0 && totalUniqueItems > 0 ? 'playing' : 'finished',
    phaseBeforePause: null,
    config: {
      ...config,
      teamNames: [
        sanitizeRelayTeamName(config.teamNames[0], 'Tim Merah'),
        sanitizeRelayTeamName(config.teamNames[1], 'Tim Biru'),
      ],
    },
    rounds,
    currentRoundIndex: 0,
    roundQueue: initialQueue,
    currentItemIndex: 0,
    activeTargetItemId: initialQueue[0]?.itemId ?? null,
    totalUniqueItems,
    sortedItemsCount: 0,
    roundSortedByBasket: firstRound ? buildEmptyRoundBuckets(firstRound) : {},
    groupedSummary: buildInitialGroupedSummary(rounds),
    retriedItemIds: [],
    conveyorRequeueCounts: {},
    missedForReviewIds: [],
    score: 0,
    streak: 0,
    bestStreak: 0,
    correctFirstTry: 0,
    wrongAttempts: 0,
    activeTeam: 'red',
    teamScores: {red: 0, blue: 0},
    teamStreaks: {red: 0, blue: 0},
    consecutiveWrongOnCurrentItem: 0,
    lastWrongItemId: null,
    hintOfferSoftGlow: false,
    activeHintText: null,
    eliminatedBasketIds: [],
    hintsUsed: 0,
    missedConveyor: 0,
    timerEnabled,
    roundDurationMs,
    roundRemainingMs: roundDurationMs,
    timeoutCount: 0,
    lastFeedback: null,
    startedAtMs: nowMs,
    pausedAtMs: null,
    accumulatedPauseMs: 0,
    elapsedMs: 0,
  };
}

export function getActiveSortRound(state: SortGameState): SortRound | null {
  return state.rounds[state.currentRoundIndex] ?? null;
}

export function getActiveSortItem(state: SortGameState): SortItemCard | null {
  if (state.roundQueue.length === 0) return null;
  if (state.activeTargetItemId) {
    const found = state.roundQueue.find(
      (item) => item.itemId === state.activeTargetItemId,
    );
    if (found) return found;
  }
  return state.roundQueue[0] ?? null;
}

export function getFeedbackLockDurationMs(state: SortGameState): number {
  if (state.config.gameMode === 'relay') {
    return RELAY_TURN_LOCK_MS;
  }
  return state.phase === 'wrong_lock' ? WRONG_FEEDBACK_MS : CORRECT_FEEDBACK_MS;
}

export function computeSortElapsedMs(
  state: SortGameState,
  nowMs: number = Date.now(),
): number {
  if (state.phase === 'finished') return state.elapsedMs;
  const effectiveNow =
    state.phase === 'paused' && state.pausedAtMs !== null
      ? state.pausedAtMs
      : nowMs;
  return Math.max(
    0,
    effectiveNow - state.startedAtMs - state.accumulatedPauseMs,
  );
}

/**
 * Selects a specific card on the Conveyor belt as `TARGET AKTIF` (via Tap <= 6px).
 */
export function selectConveyorTargetItem(
  state: SortGameState,
  itemId: string,
): SortGameState {
  if (state.phase !== 'playing') return state;
  const exists = state.roundQueue.some((i) => i.itemId === itemId);
  if (!exists || state.activeTargetItemId === itemId) return state;
  return {
    ...state,
    activeTargetItemId: itemId,
    activeHintText: null,
    eliminatedBasketIds: [],
    consecutiveWrongOnCurrentItem: 0,
    lastWrongItemId: null,
    hintOfferSoftGlow: false,
  };
}

/**
 * Evaluates a Tap-to-Sort, Drag-to-Sort, or Keyboard [1–4] placement into `basketId`.
 * Supports all 3 modes (`relaxed`, `conveyor`, `relay`):
 * - Ignores rapid-tap while locked (`correct_lock` / `wrong_lock` / 400ms Relay turn lock)
 * - Ignores baskets already eliminated by Teacher Hint
 * - In Relay mode on wrong: requeues item to back of queue (anti-free-answer on 2 categories) & switches turn
 * - In Relaxed / Conveyor on 3rd-try self-success: turns off Hint glow without incrementing `hintsUsed`
 */
export function submitSortAttempt(
  state: SortGameState,
  basketId: string,
  nowMs: number = Date.now(),
  explicitItemId?: string,
): SortAttemptResult {
  if (state.phase !== 'playing') {
    return {
      nextState: state,
      outcome: 'ignored',
      pointsAwarded: 0,
      streakAfter: state.streak,
    };
  }

  const round = getActiveSortRound(state);
  const activeItem = explicitItemId
    ? state.roundQueue.find((i) => i.itemId === explicitItemId) ?? null
    : getActiveSortItem(state);

  if (!round || !activeItem) {
    return {
      nextState: state,
      outcome: 'ignored',
      pointsAwarded: 0,
      streakAfter: state.streak,
    };
  }

  const validBasket = round.baskets.some((b) => b.id === basketId);
  if (!validBasket || state.eliminatedBasketIds.includes(basketId)) {
    return {
      nextState: state,
      outcome: 'ignored',
      pointsAwarded: 0,
      streakAfter: state.streak,
    };
  }

  const isRelay = state.config.gameMode === 'relay';
  const currentTeam = state.activeTeam;

  // CORRECT PLACEMENT
  if (basketId === activeItem.targetCategoryId) {
    const isFirstTry = !state.retriedItemIds.includes(activeItem.itemId);
    const basePoints = isFirstTry ? SCORE_FIRST_TRY : SCORE_RETRY;

    const nextTeamStreaks = {...state.teamStreaks};
    const nextTeamScores = {...state.teamScores};
    let nextStreak: number;
    let streakBonus: number;

    if (isRelay) {
      nextTeamStreaks[currentTeam] = state.teamStreaks[currentTeam] + 1;
      nextStreak = nextTeamStreaks[currentTeam];
      streakBonus = calculateStreakBonus(nextStreak);
      nextTeamScores[currentTeam] =
        state.teamScores[currentTeam] + basePoints + streakBonus;
    } else {
      nextStreak = state.streak + 1;
      streakBonus = calculateStreakBonus(nextStreak);
    }

    const pointsAwarded = basePoints + streakBonus;

    const existingRoundItems = state.roundSortedByBasket[basketId] ?? [];
    const nextRoundSortedByBasket = {
      ...state.roundSortedByBasket,
      [basketId]: [
        ...existingRoundItems,
        {itemId: activeItem.itemId, text: activeItem.text},
      ],
    };

    const nextGroupedSummary = state.groupedSummary.map((entry) =>
      entry.basketId === basketId
        ? {
            ...entry,
            items: [
              ...entry.items,
              {itemId: activeItem.itemId, text: activeItem.text},
            ],
          }
        : entry,
    );

    const remainingQueue = state.roundQueue.filter(
      (item) => item.itemId !== activeItem.itemId,
    );

    const nextState: SortGameState = {
      ...state,
      phase: 'correct_lock',
      roundQueue: remainingQueue,
      activeTargetItemId: remainingQueue[0]?.itemId ?? null,
      sortedItemsCount: state.sortedItemsCount + 1,
      roundSortedByBasket: nextRoundSortedByBasket,
      groupedSummary: nextGroupedSummary,
      score: state.score + pointsAwarded,
      streak: isRelay ? nextStreak : nextStreak,
      bestStreak: Math.max(state.bestStreak, nextStreak),
      correctFirstTry: state.correctFirstTry + (isFirstTry ? 1 : 0),
      activeTeam: isRelay ? flipRelayTeam(currentTeam) : state.activeTeam,
      teamScores: nextTeamScores,
      teamStreaks: nextTeamStreaks,
      // Edge case: self-success turns off Hint glow cleanly without incrementing hintsUsed
      consecutiveWrongOnCurrentItem: 0,
      lastWrongItemId: null,
      hintOfferSoftGlow: false,
      activeHintText: null,
      eliminatedBasketIds: [],
      lastFeedback: {
        kind: 'correct',
        basketId,
        itemId: activeItem.itemId,
        pointsAwarded,
        streakAfter: nextStreak,
        streakMilestone: nextStreak >= STREAK_BONUS_THRESHOLD ? nextStreak : null,
        teamId: isRelay ? currentTeam : undefined,
        triggeredAtMs: nowMs,
      },
    };

    return {
      nextState,
      outcome: 'correct',
      pointsAwarded,
      streakAfter: nextStreak,
    };
  }

  // WRONG PLACEMENT: zero negative points, silent streak reset, feedback lock
  const nextRetried = state.retriedItemIds.includes(activeItem.itemId)
    ? state.retriedItemIds
    : [...state.retriedItemIds, activeItem.itemId];

  const nextTeamStreaks = {...state.teamStreaks};
  let nextQueue = state.roundQueue;
  let nextActiveTargetId = activeItem.itemId;
  let nextConsecutiveWrong =
    state.lastWrongItemId === activeItem.itemId
      ? state.consecutiveWrongOnCurrentItem + 1
      : 1;
  let nextLastWrongItemId: string | null = activeItem.itemId;
  let nextHintGlow =
    round.baskets.length >= 3 &&
    (state.hintOfferSoftGlow || nextConsecutiveWrong >= 2);
  let nextActiveHintText = state.activeHintText;
  let nextEliminated = state.eliminatedBasketIds;

  if (isRelay) {
    nextTeamStreaks[currentTeam] = 0;
    // Relay Fairness Rule (Anti-Free-Answer in 2 Categories):
    // Move missed item to back of queue and immediately serve a fresh item to opposing team!
    if (state.roundQueue.length > 1) {
      nextQueue = [
        ...state.roundQueue.filter((i) => i.itemId !== activeItem.itemId),
        activeItem,
      ];
      nextActiveTargetId = nextQueue[0]?.itemId ?? activeItem.itemId;
      // Reset per-item hint state since a fresh item is served next
      nextConsecutiveWrong = 0;
      nextLastWrongItemId = null;
      nextHintGlow = false;
      nextActiveHintText = null;
      nextEliminated = [];
    }
  }

  const nextState: SortGameState = {
    ...state,
    phase: 'wrong_lock',
    roundQueue: nextQueue,
    activeTargetItemId: nextActiveTargetId,
    retriedItemIds: nextRetried,
    streak: 0,
    teamStreaks: nextTeamStreaks,
    activeTeam: isRelay ? flipRelayTeam(currentTeam) : state.activeTeam,
    wrongAttempts: state.wrongAttempts + 1,
    consecutiveWrongOnCurrentItem: nextConsecutiveWrong,
    lastWrongItemId: nextLastWrongItemId,
    hintOfferSoftGlow: nextHintGlow,
    activeHintText: nextActiveHintText,
    eliminatedBasketIds: nextEliminated,
    lastFeedback: {
      kind: 'wrong',
      basketId,
      itemId: activeItem.itemId,
      pointsAwarded: 0,
      streakAfter: 0,
      streakMilestone: null,
      teamId: isRelay ? currentTeam : undefined,
      triggeredAtMs: nowMs,
    },
  };

  return {
    nextState,
    outcome: 'wrong',
    pointsAwarded: 0,
    streakAfter: 0,
  };
}

/**
 * Mode Ban Berjalan (Conveyor): handles an item exiting the track unsorted.
 * - Increments `missedConveyor`
 * - Zero score penalty, silent streak reset to 0
 * - Requeues at most ONCE (`CONVEYOR_MAX_REQUEUES = 1`); on 2nd miss resolves item
 *   to final review so rounds NEVER enter an infinite loop!
 * - Keeps `totalUniqueItems` completely unchanged.
 */
export function handleConveyorItemMissed(
  state: SortGameState,
  itemId: string,
  nowMs: number = Date.now(),
): SortGameState {
  if (state.phase !== 'playing') return state;
  const missedItem = state.roundQueue.find((i) => i.itemId === itemId);
  if (!missedItem) return state;

  const prevRequeues = state.conveyorRequeueCounts[itemId] ?? 0;
  const nextRetried = state.retriedItemIds.includes(itemId)
    ? state.retriedItemIds
    : [...state.retriedItemIds, itemId];

  // 1st miss -> requeue once at back of queue
  if (prevRequeues < CONVEYOR_MAX_REQUEUES) {
    const nextQueue = [
      ...state.roundQueue.filter((i) => i.itemId !== itemId),
      missedItem,
    ];
    return {
      ...state,
      roundQueue: nextQueue,
      activeTargetItemId:
        state.activeTargetItemId === itemId
          ? nextQueue[0]?.itemId ?? null
          : state.activeTargetItemId ?? nextQueue[0]?.itemId ?? null,
      retriedItemIds: nextRetried,
      conveyorRequeueCounts: {
        ...state.conveyorRequeueCounts,
        [itemId]: prevRequeues + 1,
      },
      streak: 0,
      missedConveyor: state.missedConveyor + 1,
      activeHintText:
        state.activeTargetItemId === itemId ? null : state.activeHintText,
      eliminatedBasketIds:
        state.activeTargetItemId === itemId ? [] : state.eliminatedBasketIds,
    };
  }

  // 2nd miss -> remove from queue and finalize into review summary (anti-infinite-loop!)
  const remainingQueue = state.roundQueue.filter((i) => i.itemId !== itemId);
  const nextGroupedSummary = state.groupedSummary.map((entry) =>
    entry.basketId === missedItem.targetCategoryId
      ? {
          ...entry,
          items: [
            ...entry.items,
            {
              itemId: missedItem.itemId,
              text: missedItem.text,
              missedOnConveyor: true,
            },
          ],
        }
      : entry,
  );

  const nextCompletedIndex = state.currentItemIndex + 1;
  const hasMoreInRound = remainingQueue.length > 0;
  const hasNextRound = state.currentRoundIndex + 1 < state.rounds.length;

  const nextPhase: SortGamePhase = hasMoreInRound
    ? 'playing'
    : hasNextRound
      ? 'round_complete'
      : 'finished';

  return {
    ...state,
    phase: nextPhase,
    roundQueue: remainingQueue,
    currentItemIndex: nextCompletedIndex,
    activeTargetItemId: remainingQueue[0]?.itemId ?? null,
    retriedItemIds: nextRetried,
    missedForReviewIds: [...state.missedForReviewIds, itemId],
    groupedSummary: nextGroupedSummary,
    streak: 0,
    missedConveyor: state.missedConveyor + 1,
    consecutiveWrongOnCurrentItem: 0,
    lastWrongItemId: null,
    hintOfferSoftGlow: false,
    activeHintText: null,
    eliminatedBasketIds: [],
    elapsedMs:
      nextPhase === 'finished'
        ? computeSortElapsedMs(state, nowMs)
        : state.elapsedMs,
  };
}

/**
 * Returns true when Teacher Hint is legally available for the active round & item:
 * - Strictly FALSE when category count === 2 (disabled/hidden!)
 * - TRUE when category count >= 3 AND either an unshown text `hint` exists OR
 *   a wrong distractor basket can still be eliminated (keeping >= 2 choices).
 */
export function canTriggerSortHint(state: SortGameState): boolean {
  if (state.phase !== 'playing') return false;
  const round = getActiveSortRound(state);
  const activeItem = getActiveSortItem(state);
  if (!round || !activeItem) return false;
  if (round.baskets.length < 3) return false;

  const availableTextHint = (activeItem.hint ?? round.hint ?? '').trim();
  if (availableTextHint && state.activeHintText !== availableTextHint) {
    return true;
  }

  const remainingChoicesCount =
    round.baskets.length - state.eliminatedBasketIds.length;
  if (remainingChoicesCount <= 2) return false;

  return round.baskets.some(
    (b) =>
      b.id !== activeItem.targetCategoryId &&
      !state.eliminatedBasketIds.includes(b.id),
  );
}

/**
 * Teacher Hint (`>= 3` categories):
 * 1. If item/round has optional `hint` text not yet displayed -> reveals it + `hintsUsed + 1`.
 * 2. Otherwise -> eliminates 1 wrong distractor basket (dims + soft X) + `hintsUsed + 1`.
 * Strictly blocked on 2-category rounds!
 */
export function triggerSortHint(state: SortGameState): {
  nextState: SortGameState;
  triggered: boolean;
  kind: 'none' | 'text_hint' | 'eliminate_basket';
  eliminatedBasketId: string | null;
} {
  if (!canTriggerSortHint(state)) {
    return {
      nextState: state,
      triggered: false,
      kind: 'none',
      eliminatedBasketId: null,
    };
  }

  const round = getActiveSortRound(state)!;
  const activeItem = getActiveSortItem(state)!;
  const availableTextHint = (activeItem.hint ?? round.hint ?? '').trim();

  if (availableTextHint && state.activeHintText !== availableTextHint) {
    return {
      triggered: true,
      kind: 'text_hint',
      eliminatedBasketId: null,
      nextState: {
        ...state,
        activeHintText: availableTextHint,
        hintOfferSoftGlow: false,
        hintsUsed: state.hintsUsed + 1,
      },
    };
  }

  const wrongCandidate = round.baskets.find(
    (b) =>
      b.id !== activeItem.targetCategoryId &&
      !state.eliminatedBasketIds.includes(b.id),
  );
  if (!wrongCandidate) {
    return {
      nextState: state,
      triggered: false,
      kind: 'none',
      eliminatedBasketId: null,
    };
  }

  return {
    triggered: true,
    kind: 'eliminate_basket',
    eliminatedBasketId: wrongCandidate.id,
    nextState: {
      ...state,
      eliminatedBasketIds: [...state.eliminatedBasketIds, wrongCandidate.id],
      hintOfferSoftGlow: false,
      hintsUsed: state.hintsUsed + 1,
    },
  };
}

/**
 * Deterministic Round Timer tick:
 * - Freezes completely when paused or not in `playing` phase
 * - At 0ms: increments `timeoutCount + 1` and transitions neutrally to `round_timeout`
 *   with zero negative points!
 */
export function tickSortTimer(
  state: SortGameState,
  deltaMs: number,
  nowMs: number = Date.now(),
): {nextState: SortGameState; timedOut: boolean} {
  if (
    !state.timerEnabled ||
    state.phase !== 'playing' ||
    deltaMs <= 0
  ) {
    return {nextState: state, timedOut: false};
  }

  const nextRemaining = Math.max(0, state.roundRemainingMs - deltaMs);
  if (nextRemaining > 0) {
    return {
      nextState: {...state, roundRemainingMs: nextRemaining},
      timedOut: false,
    };
  }

  return {
    timedOut: true,
    nextState: {
      ...state,
      phase: 'round_timeout',
      roundRemainingMs: 0,
      timeoutCount: state.timeoutCount + 1,
      lastFeedback: null,
      hintOfferSoftGlow: false,
      elapsedMs: computeSortElapsedMs(state, nowMs),
    },
  };
}

/**
 * Pure Keyboard Shortcut Resolver (`1–4`, `P`/`Space`, `Esc`):
 * - Blocks all gameplay shortcuts behind overlays, confirm modal, or during feedback/400ms locks
 * - Blocks keys for nonexistent or hint-eliminated baskets
 */
export function resolveSortKeyboardAction(
  state: SortGameState,
  key: string,
  confirmEndOpen: boolean,
): SortKeyboardAction {
  if (key === 'Escape') {
    if (confirmEndOpen || state.phase === 'paused') {
      return {type: 'close_overlay'};
    }
    return {type: 'none'};
  }

  if (confirmEndOpen) {
    return {type: 'none'};
  }

  if (key === 'p' || key === 'P' || key === ' ') {
    if (state.phase === 'playing' || state.phase === 'paused') {
      return {type: 'toggle_pause'};
    }
    return {type: 'none'};
  }

  if (state.phase !== 'playing') {
    return {type: 'none'};
  }

  if (key === '1' || key === '2' || key === '3' || key === '4') {
    const slotIdx = Number(key) - 1;
    const round = getActiveSortRound(state);
    const targetBasket = round?.baskets[slotIdx];
    if (!targetBasket) return {type: 'none'};
    if (state.eliminatedBasketIds.includes(targetBasket.id)) {
      return {type: 'none'};
    }
    return {type: 'select_basket', basketId: targetBasket.id};
  }

  return {type: 'none'};
}

/**
 * Pure handler for cancelled drag (`pointercancel`) or drop onto empty stage:
 * returns card safely to center/belt WITHOUT incrementing `wrongAttempts` and WITHOUT resetting `streak`.
 */
export function handleCancelledDrag(state: SortGameState): SortGameState {
  return state;
}

/**
 * Completes the brief `wrong_lock` / `correct_lock` (or 400ms Relay grace lock).
 * On the last item of an intermediate round -> transitions to `round_complete`.
 * On the last item of the final round -> transitions directly to `finished` (Podium).
 */
export function resolveFeedbackLock(
  state: SortGameState,
  nowMs: number = Date.now(),
): SortGameState {
  if (state.phase === 'wrong_lock') {
    return {
      ...state,
      phase: 'playing',
      lastFeedback: null,
    };
  }

  if (state.phase === 'correct_lock') {
    const nextItemIndex = state.currentItemIndex + 1;
    if (state.roundQueue.length > 0) {
      return {
        ...state,
        phase: 'playing',
        currentItemIndex: nextItemIndex,
        activeTargetItemId: state.roundQueue[0]?.itemId ?? null,
        lastFeedback: null,
      };
    }

    const hasNextRound = state.currentRoundIndex + 1 < state.rounds.length;
    if (hasNextRound) {
      return {
        ...state,
        phase: 'round_complete',
        currentItemIndex: nextItemIndex,
        lastFeedback: null,
      };
    }

    return {
      ...state,
      phase: 'finished',
      currentItemIndex: nextItemIndex,
      lastFeedback: null,
      elapsedMs: computeSortElapsedMs(state, nowMs),
    };
  }

  return state;
}

export function advanceToNextSortRound(
  state: SortGameState,
  nowMs: number = Date.now(),
): SortGameState {
  if (state.phase !== 'round_complete' && state.phase !== 'round_timeout') {
    return state;
  }

  const nextRoundIndex = state.currentRoundIndex + 1;
  const nextRound = state.rounds[nextRoundIndex];
  if (!nextRound) {
    return {
      ...state,
      phase: 'finished',
      lastFeedback: null,
      elapsedMs: computeSortElapsedMs(state, nowMs),
    };
  }

  const nextQueue = nextRound.items.slice();
  return {
    ...state,
    phase: 'playing',
    currentRoundIndex: nextRoundIndex,
    roundQueue: nextQueue,
    currentItemIndex: 0,
    activeTargetItemId: nextQueue[0]?.itemId ?? null,
    roundSortedByBasket: buildEmptyRoundBuckets(nextRound),
    consecutiveWrongOnCurrentItem: 0,
    lastWrongItemId: null,
    hintOfferSoftGlow: false,
    activeHintText: null,
    eliminatedBasketIds: [],
    roundRemainingMs: state.roundDurationMs,
    lastFeedback: null,
  };
}

export function togglePauseSort(
  state: SortGameState,
  nowMs: number = Date.now(),
): SortGameState {
  if (
    state.phase === 'playing' ||
    state.phase === 'correct_lock' ||
    state.phase === 'wrong_lock' ||
    state.phase === 'round_complete' ||
    state.phase === 'round_timeout'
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
    const restored = state.phaseBeforePause ?? 'playing';
    const safePhase: ResumableSortPhase =
      restored === 'wrong_lock' ? 'playing' : restored;
    return {
      ...state,
      phase: safePhase,
      phaseBeforePause: null,
      pausedAtMs: null,
      lastFeedback: safePhase === 'playing' ? null : state.lastFeedback,
      accumulatedPauseMs: state.accumulatedPauseMs + pausedDelta,
    };
  }

  return state;
}

export function finishSortEarly(
  state: SortGameState,
  nowMs: number = Date.now(),
): SortGameState {
  if (state.phase === 'finished') return state;
  return {
    ...state,
    phase: 'finished',
    lastFeedback: null,
    elapsedMs: computeSortElapsedMs(state, nowMs),
  };
}

export function getVisibleLivingTokenCount(sortedCount: number): number {
  return Math.max(0, Math.min(MAX_VISUAL_TOKENS_PER_BASKET, sortedCount));
}

export function computeFirstTryAccuracyPercent(state: SortGameState): number {
  if (state.totalUniqueItems <= 0) return 0;
  return Math.round((state.correctFirstTry / state.totalUniqueItems) * 100);
}

export function resolveRelayWinner(state: SortGameState): SessionWinnerSide {
  if (state.teamScores.red > state.teamScores.blue) return 'left';
  if (state.teamScores.blue > state.teamScores.red) return 'right';
  return 'draw';
}

/**
 * Builds the `session_scores` IndexedDB payload strictly matching Tahap 7A + 7B telemetry
 * without storing any student full names and without touching Core `schema.ts`.
 */
export function buildSortSessionScorePayload(
  state: SortGameState,
  pack: Pick<QuestionPackRecord, 'id' | 'level' | 'kelas' | 'phase' | 'subject'>,
  deviceClass: DeviceClass,
  completedAtMs: number = Date.now(),
): SortSessionScorePayload {
  const gradeLabel = pack.kelas
    ? `${pack.level} Kelas ${pack.kelas}`
    : `${pack.level} Fase ${pack.phase as EducationPhase}`;
  const stars = calculateStarRating(
    state.correctFirstTry,
    state.totalUniqueItems,
  );
  const durationSec = Math.max(
    1,
    Math.round(computeSortElapsedMs(state, completedAtMs) / 1000),
  );
  const isRelay = state.config.gameMode === 'relay';

  return {
    id: `score-${SORT_GAME_ID}-${completedAtMs}-${Math.random().toString(36).slice(2, 6)}`,
    game_id: SORT_GAME_ID,
    package_id: pack.id,
    grade: gradeLabel,
    phase: pack.phase,
    subject: pack.subject,
    team_names: isRelay
      ? [state.config.teamNames[0], state.config.teamNames[1]]
      : ['Kelas Bersama', 'Target'],
    team_size: isRelay ? 2 : 1,
    target_steps: state.totalUniqueItems,
    turn_mode: `${state.config.gameMode}_${deviceClass}`,
    correct_count: state.correctFirstTry,
    incorrect_count: state.wrongAttempts,
    timeout_count: state.timeoutCount,
    final_position: state.score,
    winner: isRelay
      ? resolveRelayWinner(state)
      : state.sortedItemsCount > 0
        ? 'left'
        : 'draw',
    duration: durationSec,
    completed_at: completedAtMs,
    synced: false,
    device_class: deviceClass,
    game_mode: state.config.gameMode,
    total_items: state.totalUniqueItems,
    score: state.score,
    stars,
    best_streak: state.bestStreak,
    correct_first_try: state.correctFirstTry,
    wrong_attempts: state.wrongAttempts,
    hints_used: state.hintsUsed,
    missed_conveyor: state.missedConveyor,
  };
}
