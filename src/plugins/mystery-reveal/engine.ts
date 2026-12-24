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

export const MYSTERY_GAME_ID = 'mystery_reveal' as const;

export type MysteryGameMode = 'class_stage' | 'solo_mcq' | 'solo_selfcheck';
export type MysteryClassVariant = 'single_class' | 'team_duel';
export type MysteryTeamCount = 2 | 3 | 4;
export type MysteryTeamId = 'red' | 'blue' | 'green' | 'amber';
export type MysteryDeviceClass = 'phone' | 'tablet' | 'desktop' | 'ifp';
export type MysteryOptionsGridLayout = 'grid_2x2' | 'stack_1x4';

export interface MysteryTeamProfile {
  id: MysteryTeamId;
  name: string;
  shortName: string;
  /** Non-color geometric badge marker for WCAG color-blind clarity */
  symbol: string;
  accentHex: string;
  bgTintHex: string;
  borderHex: string;
  textHex: string;
}

export const MYSTERY_TEAM_PROFILES: readonly MysteryTeamProfile[] = [
  {
    id: 'red',
    name: 'Tim Merah',
    shortName: 'Merah',
    symbol: '●',
    accentHex: '#DC2626',
    bgTintHex: '#FEF2F2',
    borderHex: '#FCA5A5',
    textHex: '#991B1B',
  },
  {
    id: 'blue',
    name: 'Tim Biru',
    shortName: 'Biru',
    symbol: '■',
    accentHex: '#1D4ED8',
    bgTintHex: '#EFF6FF',
    borderHex: '#93C5FD',
    textHex: '#1E3A8A',
  },
  {
    id: 'green',
    name: 'Tim Hijau',
    shortName: 'Hijau',
    symbol: '▲',
    accentHex: '#047857',
    bgTintHex: '#ECFDF5',
    borderHex: '#6EE7B7',
    textHex: '#065F46',
  },
  {
    id: 'amber',
    name: 'Tim Kuning',
    shortName: 'Kuning',
    symbol: '◆',
    accentHex: '#B45309',
    bgTintHex: '#FFFBEB',
    borderHex: '#FCD34D',
    textHex: '#92400E',
  },
] as const;

/**
 * Reserved Tahap 8B extension contract (kept inert in Tahap 8A MVP so 8B slots
 * straight in without breaking existing state shapes or tests).
 */
export interface MysteryStage8BSlots {
  boardSelectionMode: 'sequential' | 'mystery_grid';
  tileRevealMode: 'curtain' | 'peek_tiles_3d';
  fastDetectiveTimerSec: number | null;
  keyboardShortcutsEnabled: boolean;
  autoReadCluesEnabled: boolean;
  reducedMotionOverride: boolean;
}

export const DEFAULT_STAGE_8B_SLOTS: MysteryStage8BSlots = {
  boardSelectionMode: 'sequential',
  tileRevealMode: 'curtain',
  fastDetectiveTimerSec: null,
  keyboardShortcutsEnabled: false,
  autoReadCluesEnabled: false,
  reducedMotionOverride: false,
};

export interface MysteryQuestion {
  id: string;
  prompt: string;
  jawaban: string;
  petunjuk: string[];
  pembahasan: string;
  visualType: VisualType;
  visualContent: string;
  hasVisual: boolean;
  audioType: AudioType;
  audioContent: string;
  enableTts: boolean;
  /** Optional explicit options authored in pack payload (`opsi`) */
  explicitOptions: string[];
}

export interface MysteryOption {
  id: string;
  letter: string;
  label: string;
  isCorrect: boolean;
}

export interface MysteryMcqGenerationResult {
  options: MysteryOption[];
  gridLayout: MysteryOptionsGridLayout;
  isMiniPackLimited: boolean;
}

export interface MysteryModeRecommendation {
  recommendedMode: MysteryGameMode;
  uniqueAnswerCount: number;
  hasEnoughForMcq: boolean;
  advisoryMessage: string | null;
}

export interface MysteryConfig {
  gameMode: MysteryGameMode;
  classVariant: MysteryClassVariant;
  teamCount: MysteryTeamCount;
  stage8bSlots: MysteryStage8BSlots;
}

export interface MysteryTeamScoreEntry {
  id: MysteryTeamId;
  name: string;
  shortName: string;
  symbol: string;
  accentHex: string;
  bgTintHex: string;
  borderHex: string;
  textHex: string;
  score: number;
  solvedCount: number;
}

export interface MysteryGalleryEntry {
  questionId: string;
  prompt: string;
  jawaban: string;
  pembahasan: string;
  visualType: VisualType;
  visualContent: string;
  hasVisual: boolean;
  solved: boolean;
  pointsEarned: number;
  basePointsEarned: number;
  streakBonusEarned: number;
  clueBucket: 1 | 2 | 3 | null;
  winnerTeamName: string | null;
}

export const MYSTERY_LUCKY_BOX_BONUS = 50;
export const MYSTERY_LUCKY_BOX_MIN_QUESTIONS = 4;
export const MYSTERY_LUCKY_BOX_CHANCE = 0.1;

export const TIMED_DETECTIVE_TOTAL_MS = 24_000;
export const TIMED_DETECTIVE_CLUE2_MS = 7_000;
export const TIMED_DETECTIVE_CLUE3_MS = 14_000;
export const TIMED_SOLO_BRIEF_PAUSE_MS = 350;

export interface MysteryBoardTile {
  tileNumber: number;
  questionIndex: number;
  opened: boolean;
  isLuckyBox: boolean;
  luckyClaimed: boolean;
}

export interface MysteryLuckyBoxBanner {
  tileNumber: number;
  bonusPoints: number;
  teamName: string | null;
  message: string;
}

export type MysteryPhase = 'playing' | 'paused' | 'finished';

export interface MysteryGameState {
  phase: MysteryPhase;
  config: MysteryConfig;
  questions: MysteryQuestion[];
  currentIndex: number;
  /** Tahap 8B: Number Board (`1..N`) state */
  boardTiles: MysteryBoardTile[];
  awaitingBoardPick: boolean;
  activeBoardTileNumber: number | null;
  activeLuckyBoxBanner: MysteryLuckyBoxBanner | null;
  /** Number of clues currently revealed on the active question (starts at 1) */
  revealedClueCount: number;
  /** Wrong MCQ attempts on current question that step potential tier down (300 -> 200 -> 100) */
  wrongPenaltyStepsOnCurrent: number;
  /** Total wrong attempts on current question (used to guard first-try streak) */
  wrongAttemptsOnCurrent: number;
  /** Active MCQ options generated for the current question */
  currentOptions: MysteryOption[];
  currentGridLayout: MysteryOptionsGridLayout;
  eliminatedOptionIds: string[];
  lastWrongOptionId: string | null;
  suggestNextCluePulse: boolean;
  /** Anti-spoiler curtain state: MUST stay false until explicitly revealed or answered correctly */
  isCurtainRevealed: boolean;
  /** True once the active question has been judged/resolved and awaits Next button */
  isCurrentResolved: boolean;
  /** Tahap 8B: Timed Detective (0-7-14-24s + Tahan Waktu) state */
  timerElapsedMs: number;
  timerFrozenByHold: boolean;
  timerBriefPauseUntilMs: number | null;
  isTimedOutOnCurrent: boolean;
  timedOutCount: number;
  lastResolution: {
    solved: boolean;
    basePoints: number;
    streakBonus: number;
    totalPoints: number;
    message: string;
  } | null;
  /** Class-stage 2–4 team rotation & pre-reveal pass state */
  teams: MysteryTeamScoreEntry[];
  activeTeamIndex: number;
  teamsTriedOnCurrent: number[];
  teamPassBanner: string | null;
  allTeamsTriedOnCurrent: boolean;
  /** Cumulative scoring & isolated deduction telemetry */
  baseScore: number;
  streakBonusTotal: number;
  luckBonusTotal: number;
  totalScore: number;
  currentStreak: number;
  bestStreak: number;
  solvedClue1: number;
  solvedClue2: number;
  solvedClue3: number;
  wrongAttempts: number;
  gallery: MysteryGalleryEntry[];
  /** Timing (excludes paused intervals) */
  startedAtMs: number;
  pausedAtMs: number | null;
  accumulatedPauseMs: number;
  elapsedMs: number;
}

export interface MysterySessionScorePayload extends SessionScoreRecord {
  device_class: MysteryDeviceClass;
  game_mode: MysteryGameMode;
  total_items: number;
  score: number;
  stars: 1 | 2 | 3;
  solved_clue_1: number;
  solved_clue_2: number;
  solved_clue_3: number;
  wrong_attempts: number;
  best_streak: number;
  luck_bonus: number;
}

const OPTION_LETTERS = ['A', 'B', 'C', 'D'] as const;
const KATEX_INLINE_PATTERN = /\$[^$]+\$/;

export function normalizeAnswerKey(text: string): string {
  return text.trim().replace(/\s+/g, ' ').toLowerCase();
}

export function classifyMysteryDevice(viewportWidth: number): MysteryDeviceClass {
  if (viewportWidth < 640) return 'phone';
  if (viewportWidth < 1024) return 'tablet';
  if (viewportWidth >= 1440) return 'ifp';
  return 'desktop';
}

export function shuffleDeterministic<T>(
  items: readonly T[],
  rng: () => number = Math.random,
): T[] {
  const copy = items.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Extracts valid `media_clue` questions from IndexedDB `QuestionItemRecord[]`.
 * Handles optional `opsi` in payload defensively and normalizes flexible `1..4+` clues.
 */
export function extractMysteryQuestions(
  records: readonly QuestionItemRecord[],
): MysteryQuestion[] {
  const result: MysteryQuestion[] = [];

  for (const record of records) {
    const item = recordToUniversalItem(record);
    if (!item || item.tipe !== 'media_clue') {
      continue;
    }

    const jawaban = item.jawaban.trim();
    if (!jawaban) {
      continue;
    }

    const sanitizedClues = item.petunjuk
      .map((clue) => String(clue ?? '').trim())
      .filter((clue) => clue.length > 0);
    const petunjuk =
      sanitizedClues.length > 0
        ? sanitizedClues
        : ['Amati petunjuk yang tersedia dengan cermat.'];

    const rawOpsi = Array.isArray(record.payload?.opsi)
      ? (record.payload.opsi as unknown[])
          .map((entry) => String(entry ?? '').trim())
          .filter((entry) => entry.length > 0)
      : [];

    const dedupExplicit: string[] = [];
    const seenExplicit = new Set<string>();
    for (const opt of rawOpsi) {
      const key = normalizeAnswerKey(opt);
      if (!seenExplicit.has(key)) {
        seenExplicit.add(key);
        dedupExplicit.push(opt);
      }
    }

    const visualContent = item.visual_content.trim();
    const hasVisual = item.visual_type !== 'none' && visualContent.length > 0;
    const prompt = item.pertanyaan.trim() || 'Siapakah Aku?';

    result.push({
      id: item.id,
      prompt,
      jawaban,
      petunjuk,
      pembahasan: item.pembahasan.trim(),
      visualType: hasVisual ? item.visual_type : 'none',
      visualContent: hasVisual ? visualContent : '',
      hasVisual,
      audioType: item.audio_type,
      audioContent: item.audio_content.trim(),
      enableTts: item.enable_tts,
      explicitOptions: dedupExplicit,
    });
  }

  return result;
}

/**
 * Computes smart default Lobby mode from viewport width + unique answers in the active pack:
 * - >= 1024px (Laptop / IFP): `class_stage`
 * - < 1024px (HP / Tablet): `solo_mcq` when pack has >= 3 unique answers (or explicit `opsi`),
 *   otherwise recommends `solo_selfcheck` (Kartu Jujur) so students never see duplicate options.
 */
export function resolveRecommendedMysteryMode(
  viewportWidth: number,
  questions: readonly MysteryQuestion[],
): MysteryModeRecommendation {
  const uniqueKeys = new Set<string>();
  for (const q of questions) {
    uniqueKeys.add(normalizeAnswerKey(q.jawaban));
  }
  const uniqueAnswerCount = uniqueKeys.size;
  const allHaveExplicitOptions =
    questions.length > 0 &&
    questions.every((q) => q.explicitOptions.length >= 2);
  const hasEnoughForMcq = uniqueAnswerCount >= 3 || allHaveExplicitOptions;

  if (viewportWidth >= 1024) {
    return {
      recommendedMode: 'class_stage',
      uniqueAnswerCount,
      hasEnoughForMcq,
      advisoryMessage: hasEnoughForMcq
        ? null
        : 'Paket ini memiliki kurang dari 3 jawaban unik — untuk bermain mandiri disarankan Mode Kartu Jujur.',
    };
  }

  if (hasEnoughForMcq) {
    return {
      recommendedMode: 'solo_mcq',
      uniqueAnswerCount,
      hasEnoughForMcq: true,
      advisoryMessage: null,
    };
  }

  return {
    recommendedMode: 'solo_selfcheck',
    uniqueAnswerCount,
    hasEnoughForMcq: false,
    advisoryMessage:
      'Paket ini memiliki kurang dari 3 soal unik tanpa opsi pengecoh — Mode Kartu Jujur paling pas agar tebakan tetap seru!',
  };
}

/**
 * Adaptive MCQ options grid resolver:
 * - Average length <= 20 chars AND zero KaTeX (`$ ... $`) -> `grid_2x2`
 * - Average length > 20 chars OR contains KaTeX (`$ ... $`) -> `stack_1x4`
 */
export function resolveMysteryOptionsGridLayout(
  options: readonly Pick<MysteryOption, 'label'>[],
): MysteryOptionsGridLayout {
  if (options.length === 0) return 'grid_2x2';

  let totalLength = 0;
  for (const opt of options) {
    const trimmed = opt.label.trim();
    if (KATEX_INLINE_PATTERN.test(trimmed)) {
      return 'stack_1x4';
    }
    totalLength += trimmed.length;
  }

  const avgLength = totalLength / options.length;
  return avgLength > 20 ? 'stack_1x4' : 'grid_2x2';
}

/**
 * Defensive distractor generator for `solo_mcq`:
 * 1) Uses explicit `opsi` if authored on the item (ensuring `jawaban` is included, max 4).
 * 2) Otherwise gathers unique `jawaban` from other `media_clue` items in the same pack (max 3 distractors + 1 key).
 * 3) NEVER duplicates distractors on mini packs (< 3 unique answers).
 */
export function buildMysteryMcqOptions(
  question: MysteryQuestion,
  allQuestions: readonly MysteryQuestion[],
  rng: () => number = Math.random,
): MysteryMcqGenerationResult {
  const correctKey = normalizeAnswerKey(question.jawaban);

  if (question.explicitOptions.length >= 2) {
    const distractors = question.explicitOptions.filter(
      (opt) => normalizeAnswerKey(opt) !== correctKey,
    );
    const chosenDistractors = shuffleDeterministic(distractors, rng).slice(0, 3);
    const pool = shuffleDeterministic([question.jawaban, ...chosenDistractors], rng);
    const options: MysteryOption[] = pool.map((label, idx) => ({
      id: `${question.id}-opt-${idx}`,
      letter: OPTION_LETTERS[idx] ?? String(idx + 1),
      label,
      isCorrect: normalizeAnswerKey(label) === correctKey,
    }));
    return {
      options,
      gridLayout: resolveMysteryOptionsGridLayout(options),
      isMiniPackLimited: options.length < 3,
    };
  }

  const distractorPool: string[] = [];
  const seen = new Set<string>([correctKey]);
  for (const other of allQuestions) {
    const key = normalizeAnswerKey(other.jawaban);
    if (!seen.has(key)) {
      seen.add(key);
      distractorPool.push(other.jawaban);
    }
  }

  const chosenDistractors = shuffleDeterministic(distractorPool, rng).slice(0, 3);
  const combined = shuffleDeterministic([question.jawaban, ...chosenDistractors], rng);
  const options: MysteryOption[] = combined.map((label, idx) => ({
    id: `${question.id}-opt-${idx}`,
    letter: OPTION_LETTERS[idx] ?? String(idx + 1),
    label,
    isCorrect: normalizeAnswerKey(label) === correctKey,
  }));

  return {
    options,
    gridLayout: resolveMysteryOptionsGridLayout(options),
    isMiniPackLimited: options.length < 3,
  };
}

/**
 * Deduction point tier formula:
 * - Tier 0 (Clue 1, no wrong MCQ penalty): +300 (bucket 1)
 * - Tier 1 (Clue 2 or 1 wrong MCQ penalty): +200 (bucket 2)
 * - Tier 2+ (Clue 3+ or 2+ wrong MCQ penalties): +100 (bucket 3)
 */
export function getMysteryPotentialTier(
  revealedClueCount: number,
  wrongPenaltyStepsOnCurrent: number = 0,
): {points: 300 | 200 | 100; bucket: 1 | 2 | 3} {
  const clueStep = Math.max(0, revealedClueCount - 1);
  const penaltyStep = Math.max(0, wrongPenaltyStepsOnCurrent);
  const effectiveIndex = Math.min(2, clueStep + penaltyStep);

  if (effectiveIndex === 0) return {points: 300, bucket: 1};
  if (effectiveIndex === 1) return {points: 200, bucket: 2};
  return {points: 100, bucket: 3};
}

/**
 * First-try consecutive streak bonus (Mandiri & 1 Kelas):
 * Starts at 2nd consecutive first-try correct: +25, +50, +75 max per question.
 */
export function calculateMysteryStreakBonus(nextStreak: number): number {
  if (nextStreak < 2) return 0;
  return Math.min(75, (nextStreak - 1) * 25);
}

/**
 * Isolated Star Rating strictly from pure deduction efficiency (`base_score / (total_items * 300)`):
 * - 3★ >= 75%
 * - 2★ 45%–74%
 * - 1★ < 45%
 * Streak bonus NEVER inflates stars!
 */
export function calculateMysteryStars(
  baseScore: number,
  totalItems: number,
): 1 | 2 | 3 {
  if (totalItems <= 0) return 1;
  const maxBaseScore = totalItems * 300;
  const pct = (Math.max(0, baseScore) / maxBaseScore) * 100;
  if (pct >= 75) return 3;
  if (pct >= 45) return 2;
  return 1;
}

export function computeDeductionEfficiencyPercent(
  baseScore: number,
  totalItems: number,
): number {
  if (totalItems <= 0) return 0;
  return Math.round((Math.max(0, baseScore) / (totalItems * 300)) * 100);
}

export function isStreakEnabledForConfig(config: MysteryConfig): boolean {
  if (config.gameMode === 'solo_mcq' || config.gameMode === 'solo_selfcheck') {
    return true;
  }
  return config.classVariant === 'single_class';
}

export function createInitialMysteryTeams(
  teamCount: MysteryTeamCount,
): MysteryTeamScoreEntry[] {
  return MYSTERY_TEAM_PROFILES.slice(0, teamCount).map((profile) => ({
    ...profile,
    score: 0,
    solvedCount: 0,
  }));
}

export function isTimedDetectiveEnabled(config: MysteryConfig): boolean {
  const sec = config.stage8bSlots?.fastDetectiveTimerSec ?? null;
  return typeof sec === 'number' && sec > 0;
}

export function isMysteryGridMode(config: MysteryConfig): boolean {
  return (
    config.gameMode === 'class_stage' &&
    config.stage8bSlots?.boardSelectionMode === 'mystery_grid'
  );
}

/**
 * Builds shuffled `1..N` Number Board tiles where EVERY tile maps 1-to-1 to a real question.
 * `Kotak Berkah` (+50 luck_bonus) has 10% chance per tile ONLY when `N >= 4` (never on mini packs).
 */
export function buildMysteryBoardTiles(
  questionCount: number,
  rng: () => number = Math.random,
): MysteryBoardTile[] {
  if (questionCount <= 0) return [];
  const indices = Array.from({length: questionCount}, (_, i) => i);
  const shuffledIndices = shuffleDeterministic(indices, rng);
  const allowLucky = questionCount >= MYSTERY_LUCKY_BOX_MIN_QUESTIONS;

  return shuffledIndices.map((questionIndex, idx) => ({
    tileNumber: idx + 1,
    questionIndex,
    opened: false,
    isLuckyBox: allowLucky ? rng() < MYSTERY_LUCKY_BOX_CHANCE : false,
    luckyClaimed: false,
  }));
}

export function createMysteryGameState(
  questions: readonly MysteryQuestion[],
  config: MysteryConfig,
  nowMs: number = Date.now(),
  rng: () => number = Math.random,
): MysteryGameState {
  const mergedConfig: MysteryConfig = {
    ...config,
    stage8bSlots: {...DEFAULT_STAGE_8B_SLOTS, ...config.stage8bSlots},
  };
  const list = questions.slice();
  const useGridBoard = isMysteryGridMode(mergedConfig) && list.length > 0;
  const boardTiles = useGridBoard ? buildMysteryBoardTiles(list.length, rng) : [];
  const firstQuestion = list[0] ?? null;
  const firstMcq =
    firstQuestion && mergedConfig.gameMode === 'solo_mcq'
      ? buildMysteryMcqOptions(firstQuestion, list, rng)
      : {options: [], gridLayout: 'grid_2x2' as MysteryOptionsGridLayout, isMiniPackLimited: false};

  const teams =
    mergedConfig.gameMode === 'class_stage' && mergedConfig.classVariant === 'team_duel'
      ? createInitialMysteryTeams(mergedConfig.teamCount)
      : [];

  return {
    phase: list.length > 0 ? 'playing' : 'finished',
    config: mergedConfig,
    questions: list,
    currentIndex: 0,
    boardTiles,
    awaitingBoardPick: useGridBoard,
    activeBoardTileNumber: null,
    activeLuckyBoxBanner: null,
    revealedClueCount: 1,
    wrongPenaltyStepsOnCurrent: 0,
    wrongAttemptsOnCurrent: 0,
    currentOptions: firstMcq.options,
    currentGridLayout: firstMcq.gridLayout,
    eliminatedOptionIds: [],
    lastWrongOptionId: null,
    suggestNextCluePulse: false,
    isCurtainRevealed: false,
    isCurrentResolved: false,
    timerElapsedMs: 0,
    timerFrozenByHold: false,
    timerBriefPauseUntilMs: null,
    isTimedOutOnCurrent: false,
    timedOutCount: 0,
    lastResolution: null,
    teams,
    activeTeamIndex: 0,
    teamsTriedOnCurrent: [],
    teamPassBanner: null,
    allTeamsTriedOnCurrent: false,
    baseScore: 0,
    streakBonusTotal: 0,
    luckBonusTotal: 0,
    totalScore: 0,
    currentStreak: 0,
    bestStreak: 0,
    solvedClue1: 0,
    solvedClue2: 0,
    solvedClue3: 0,
    wrongAttempts: 0,
    gallery: [],
    startedAtMs: nowMs,
    pausedAtMs: null,
    accumulatedPauseMs: 0,
    elapsedMs: 0,
  };
}

export function getActiveMysteryQuestion(
  state: MysteryGameState,
): MysteryQuestion | null {
  return state.questions[state.currentIndex] ?? null;
}

export function canRevealNextClue(state: MysteryGameState): boolean {
  if (state.phase !== 'playing' || state.isCurtainRevealed || state.isCurrentResolved) {
    return false;
  }
  const q = getActiveMysteryQuestion(state);
  if (!q) return false;
  return state.revealedClueCount < q.petunjuk.length;
}

export function revealNextMysteryClue(state: MysteryGameState): MysteryGameState {
  if (!canRevealNextClue(state)) return state;
  return {
    ...state,
    revealedClueCount: state.revealedClueCount + 1,
    suggestNextCluePulse: false,
  };
}

/**
 * Class Stage (`team_duel`) pre-reveal pass: `[Salah -> Lempar Regu]`.
 * Strictly keeps the curtain CLOSED (`isCurtainRevealed: false`) so there is ZERO spoiler!
 */
export function passClassTeamTurn(state: MysteryGameState): MysteryGameState {
  if (
    state.phase !== 'playing' ||
    state.config.gameMode !== 'class_stage' ||
    state.config.classVariant !== 'team_duel' ||
    state.isCurtainRevealed ||
    state.isCurrentResolved ||
    state.teams.length < 2
  ) {
    return state;
  }

  const triedSet = new Set<number>(state.teamsTriedOnCurrent);
  triedSet.add(state.activeTeamIndex);
  const nextTried = Array.from(triedSet);
  const allTried = nextTried.length >= state.teams.length;
  const nextTeamIndex = (state.activeTeamIndex + 1) % state.teams.length;
  const nextTeam = state.teams[nextTeamIndex];

  return {
    ...state,
    wrongAttempts: state.wrongAttempts + 1,
    wrongAttemptsOnCurrent: state.wrongAttemptsOnCurrent + 1,
    activeTeamIndex: nextTeamIndex,
    teamsTriedOnCurrent: nextTried,
    allTeamsTriedOnCurrent: allTried,
    timerFrozenByHold: false,
    teamPassBanner: allTried
      ? 'Semua regu sudah menebak — siap buka jawaban!'
      : `Lempar ke ${nextTeam.name}!`,
    lastWrongOptionId: null,
  };
}

/**
 * Opens the mystery curtain in `class_stage` or `solo_selfcheck` so teacher/student
 * can verify the revealed answer before scoring (`[Benar!]` / `[Belum Tepat]`).
 */
export function revealMysteryCurtain(state: MysteryGameState): MysteryGameState {
  if (state.phase !== 'playing' || state.isCurtainRevealed || state.isCurrentResolved) {
    return state;
  }
  return {
    ...state,
    isCurtainRevealed: true,
    suggestNextCluePulse: false,
  };
}

/**
 * Evaluates a `solo_mcq` option click:
 * - Correct -> reveals curtain immediately, awards tier base points + streak bonus, logs gallery entry.
 * - Wrong -> disables option, zero negative points, drops potential tier 1 step (300 -> 200 -> 100),
 *   resets streak, pulses next locked clue button if available.
 */
export function submitSoloMcqAnswer(
  state: MysteryGameState,
  optionId: string,
  nowMs: number = Date.now(),
): {nextState: MysteryGameState; outcome: 'correct' | 'wrong' | 'ignored'} {
  if (
    state.phase !== 'playing' ||
    state.config.gameMode !== 'solo_mcq' ||
    state.isCurrentResolved ||
    state.eliminatedOptionIds.includes(optionId)
  ) {
    return {nextState: state, outcome: 'ignored'};
  }

  const question = getActiveMysteryQuestion(state);
  const chosen = state.currentOptions.find((opt) => opt.id === optionId);
  if (!question || !chosen) {
    return {nextState: state, outcome: 'ignored'};
  }

  if (chosen.isCorrect) {
    const tier = getMysteryPotentialTier(
      state.revealedClueCount,
      state.wrongPenaltyStepsOnCurrent,
    );
    const isFirstTry = state.wrongAttemptsOnCurrent === 0;
    const nextStreak = isFirstTry ? state.currentStreak + 1 : 0;
    const streakBonus = isFirstTry ? calculateMysteryStreakBonus(nextStreak) : 0;
    const totalEarned = tier.points + streakBonus;

    const entry: MysteryGalleryEntry = {
      questionId: question.id,
      prompt: question.prompt,
      jawaban: question.jawaban,
      pembahasan: question.pembahasan,
      visualType: question.visualType,
      visualContent: question.visualContent,
      hasVisual: question.hasVisual,
      solved: true,
      pointsEarned: totalEarned,
      basePointsEarned: tier.points,
      streakBonusEarned: streakBonus,
      clueBucket: tier.bucket,
      winnerTeamName: null,
    };

    return {
      outcome: 'correct',
      nextState: {
        ...state,
        isCurtainRevealed: true,
        isCurrentResolved: true,
        lastWrongOptionId: null,
        suggestNextCluePulse: false,
        baseScore: state.baseScore + tier.points,
        streakBonusTotal: state.streakBonusTotal + streakBonus,
        totalScore: state.totalScore + totalEarned,
        currentStreak: nextStreak,
        bestStreak: Math.max(state.bestStreak, nextStreak),
        solvedClue1: state.solvedClue1 + (tier.bucket === 1 ? 1 : 0),
        solvedClue2: state.solvedClue2 + (tier.bucket === 2 ? 1 : 0),
        solvedClue3: state.solvedClue3 + (tier.bucket === 3 ? 1 : 0),
        gallery: [...state.gallery, entry],
        lastResolution: {
          solved: true,
          basePoints: tier.points,
          streakBonus,
          totalPoints: totalEarned,
          message:
            streakBonus > 0
              ? `Tepat! +${tier.points} poin (+${streakBonus} bonus beruntun)`
              : `Tepat! +${tier.points} poin deduksi`,
        },
      },
    };
  }

  // Wrong MCQ guess: gentle shake & disable, NO minus score, step tier down 300 -> 200 -> 100
  const hasLockedClue = state.revealedClueCount < question.petunjuk.length;
  const briefPauseUntil = isTimedDetectiveEnabled(state.config)
    ? nowMs + TIMED_SOLO_BRIEF_PAUSE_MS
    : state.timerBriefPauseUntilMs;
  return {
    outcome: 'wrong',
    nextState: {
      ...state,
      eliminatedOptionIds: [...state.eliminatedOptionIds, optionId],
      lastWrongOptionId: optionId,
      wrongAttempts: state.wrongAttempts + 1,
      wrongAttemptsOnCurrent: state.wrongAttemptsOnCurrent + 1,
      wrongPenaltyStepsOnCurrent: state.wrongPenaltyStepsOnCurrent + 1,
      currentStreak: 0,
      suggestNextCluePulse: hasLockedClue,
      timerBriefPauseUntilMs: briefPauseUntil,
    },
  };
}

/**
 * Post-reveal scoring judgment for `class_stage` and `solo_selfcheck`:
 * - Requires curtain to be revealed first.
 * - `isCorrect === true`: awards current clue tier points (+ streak bonus in Mandiri / 1 Kelas;
 *   or adds points to active team in Duel 2–4 Regu) and advances to next mystery (or finishes).
 * - `isCorrect === false`: 0 points (never minus), resets streak, records in gallery, and advances.
 */
export function resolveRevealedMystery(
  state: MysteryGameState,
  isCorrect: boolean,
  nowMs: number = Date.now(),
  rng: () => number = Math.random,
): MysteryGameState {
  if (
    state.phase !== 'playing' ||
    !state.isCurtainRevealed ||
    state.isCurrentResolved ||
    state.config.gameMode === 'solo_mcq'
  ) {
    return state;
  }

  const question = getActiveMysteryQuestion(state);
  if (!question) return state;

  const isTeamDuel =
    state.config.gameMode === 'class_stage' &&
    state.config.classVariant === 'team_duel' &&
    state.teams.length > 0;
  const streakEnabled = isStreakEnabledForConfig(state.config);

  let basePoints = 0;
  let streakBonus = 0;
  let bucket: 1 | 2 | 3 | null = null;
  let nextStreak = 0;
  let winnerTeamName: string | null = null;
  let nextTeams = state.teams;

  if (isCorrect) {
    const tier = getMysteryPotentialTier(state.revealedClueCount, 0);
    basePoints = tier.points;
    bucket = tier.bucket;

    if (streakEnabled) {
      const isFirstTry = state.wrongAttemptsOnCurrent === 0;
      nextStreak = isFirstTry ? state.currentStreak + 1 : 0;
      streakBonus = isFirstTry ? calculateMysteryStreakBonus(nextStreak) : 0;
    }

    if (isTeamDuel) {
      const activeTeam = state.teams[state.activeTeamIndex];
      winnerTeamName = activeTeam?.name ?? null;
      nextTeams = state.teams.map((team, idx) =>
        idx === state.activeTeamIndex
          ? {
              ...team,
              score: team.score + basePoints,
              solvedCount: team.solvedCount + 1,
            }
          : team,
      );
    }
  }

  const totalEarned = basePoints + streakBonus;
  const entry: MysteryGalleryEntry = {
    questionId: question.id,
    prompt: question.prompt,
    jawaban: question.jawaban,
    pembahasan: question.pembahasan,
    visualType: question.visualType,
    visualContent: question.visualContent,
    hasVisual: question.hasVisual,
    solved: isCorrect,
    pointsEarned: totalEarned,
    basePointsEarned: basePoints,
    streakBonusEarned: streakBonus,
    clueBucket: bucket,
    winnerTeamName,
  };

  const nextStateAfterScore: MysteryGameState = {
    ...state,
    isCurrentResolved: true,
    teams: nextTeams,
    baseScore: state.baseScore + basePoints,
    streakBonusTotal: state.streakBonusTotal + streakBonus,
    totalScore: state.totalScore + totalEarned,
    currentStreak: isCorrect ? nextStreak : 0,
    bestStreak: Math.max(state.bestStreak, nextStreak),
    solvedClue1: state.solvedClue1 + (bucket === 1 ? 1 : 0),
    solvedClue2: state.solvedClue2 + (bucket === 2 ? 1 : 0),
    solvedClue3: state.solvedClue3 + (bucket === 3 ? 1 : 0),
    wrongAttempts: state.wrongAttempts + (isCorrect ? 0 : 1),
    gallery: [...state.gallery, entry],
    lastResolution: {
      solved: isCorrect,
      basePoints,
      streakBonus,
      totalPoints: totalEarned,
      message: isCorrect
        ? winnerTeamName
          ? `${winnerTeamName} berhasil menebak! +${basePoints} poin`
          : streakBonus > 0
            ? `Benar! +${basePoints} poin (+${streakBonus} bonus beruntun)`
            : `Benar! +${basePoints} poin`
        : 'Belum tepat — tetap semangat di misteri berikutnya!',
    },
  };

  return advanceToNextMystery(nextStateAfterScore, nowMs, rng);
}

export function computeMysteryElapsedMs(
  state: MysteryGameState,
  nowMs: number = Date.now(),
): number {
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
 * Advances to the next mystery item (rotating starting team in `team_duel`),
 * or transitions cleanly to `'finished'` after the last question.
 */
export function advanceToNextMystery(
  state: MysteryGameState,
  nowMs: number = Date.now(),
  rng: () => number = Math.random,
): MysteryGameState {
  if (state.phase !== 'playing') return state;

  // Tahap 8B Number Board mode: mark active tile opened, then return to board or finish
  if (state.boardTiles.length > 0 && state.activeBoardTileNumber !== null) {
    const updatedTiles = state.boardTiles.map((tile) =>
      tile.tileNumber === state.activeBoardTileNumber
        ? {...tile, opened: true}
        : tile,
    );
    const hasRemaining = updatedTiles.some((tile) => !tile.opened);
    if (!hasRemaining) {
      return {
        ...state,
        boardTiles: updatedTiles,
        awaitingBoardPick: false,
        activeBoardTileNumber: null,
        activeLuckyBoxBanner: null,
        phase: 'finished',
        elapsedMs: computeMysteryElapsedMs(state, nowMs),
      };
    }

    const openedCount = updatedTiles.filter((t) => t.opened).length;
    const nextActiveTeamIndex =
      state.teams.length > 0 ? openedCount % state.teams.length : 0;

    return {
      ...state,
      boardTiles: updatedTiles,
      awaitingBoardPick: true,
      activeBoardTileNumber: null,
      activeLuckyBoxBanner: null,
      revealedClueCount: 1,
      wrongPenaltyStepsOnCurrent: 0,
      wrongAttemptsOnCurrent: 0,
      eliminatedOptionIds: [],
      lastWrongOptionId: null,
      suggestNextCluePulse: false,
      isCurtainRevealed: false,
      isCurrentResolved: false,
      timerElapsedMs: 0,
      timerFrozenByHold: false,
      timerBriefPauseUntilMs: null,
      isTimedOutOnCurrent: false,
      lastResolution: null,
      activeTeamIndex: nextActiveTeamIndex,
      teamsTriedOnCurrent: [],
      teamPassBanner: null,
      allTeamsTriedOnCurrent: false,
    };
  }

  const nextIndex = state.currentIndex + 1;
  const nextQuestion = state.questions[nextIndex];
  if (!nextQuestion) {
    return {
      ...state,
      phase: 'finished',
      elapsedMs: computeMysteryElapsedMs(state, nowMs),
    };
  }

  const nextMcq =
    state.config.gameMode === 'solo_mcq'
      ? buildMysteryMcqOptions(nextQuestion, state.questions, rng)
      : {options: [], gridLayout: 'grid_2x2' as MysteryOptionsGridLayout, isMiniPackLimited: false};

  const nextActiveTeamIndex =
    state.teams.length > 0 ? nextIndex % state.teams.length : 0;

  return {
    ...state,
    currentIndex: nextIndex,
    revealedClueCount: 1,
    wrongPenaltyStepsOnCurrent: 0,
    wrongAttemptsOnCurrent: 0,
    currentOptions: nextMcq.options,
    currentGridLayout: nextMcq.gridLayout,
    eliminatedOptionIds: [],
    lastWrongOptionId: null,
    suggestNextCluePulse: false,
    isCurtainRevealed: false,
    isCurrentResolved: false,
    timerElapsedMs: 0,
    timerFrozenByHold: false,
    timerBriefPauseUntilMs: null,
    isTimedOutOnCurrent: false,
    lastResolution: null,
    activeTeamIndex: nextActiveTeamIndex,
    teamsTriedOnCurrent: [],
    teamPassBanner: null,
    allTeamsTriedOnCurrent: false,
  };
}

export function togglePauseMystery(
  state: MysteryGameState,
  nowMs: number = Date.now(),
): MysteryGameState {
  if (state.phase === 'playing') {
    return {
      ...state,
      phase: 'paused',
      pausedAtMs: nowMs,
    };
  }
  if (state.phase === 'paused') {
    const pausedDelta =
      state.pausedAtMs !== null ? Math.max(0, nowMs - state.pausedAtMs) : 0;
    return {
      ...state,
      phase: 'playing',
      pausedAtMs: null,
      accumulatedPauseMs: state.accumulatedPauseMs + pausedDelta,
    };
  }
  return state;
}

export function finishMysteryEarly(
  state: MysteryGameState,
  nowMs: number = Date.now(),
): MysteryGameState {
  if (state.phase === 'finished') return state;
  return {
    ...state,
    phase: 'finished',
    elapsedMs: computeMysteryElapsedMs(state, nowMs),
  };
}

export function resolveMysteryTeamRanking(
  teams: readonly MysteryTeamScoreEntry[],
): {
  sorted: MysteryTeamScoreEntry[];
  isTieForFirst: boolean;
  leader: MysteryTeamScoreEntry | null;
} {
  if (teams.length === 0) {
    return {sorted: [], isTieForFirst: false, leader: null};
  }
  const sorted = teams
    .slice()
    .sort((a, b) => b.score - a.score || b.solvedCount - a.solvedCount);
  const top = sorted[0];
  const isTieForFirst =
    sorted.length >= 2 && sorted[1].score === top.score;
  return {sorted, isTieForFirst, leader: top};
}

/**
 * Builds the `session_scores` IndexedDB record strictly matching Tahap 8A telemetry
 * (zero student full names, zero Core `schema.ts` edits).
 */
export function buildMysterySessionScorePayload(
  state: MysteryGameState,
  pack: Pick<QuestionPackRecord, 'id' | 'level' | 'kelas' | 'phase' | 'subject'>,
  deviceClass: MysteryDeviceClass,
  completedAtMs: number = Date.now(),
): MysterySessionScorePayload {
  const gradeLabel = pack.kelas
    ? `${pack.level} Kelas ${pack.kelas}`
    : `${pack.level} Fase ${pack.phase as EducationPhase}`;
  const totalItems = state.questions.length;
  const stars = calculateMysteryStars(state.baseScore, totalItems);
  const solvedTotal =
    state.solvedClue1 + state.solvedClue2 + state.solvedClue3;
  const durationSec = Math.max(
    1,
    Math.round(computeMysteryElapsedMs(state, completedAtMs) / 1000),
  );

  const isTeamDuel =
    state.config.gameMode === 'class_stage' &&
    state.config.classVariant === 'team_duel' &&
    state.teams.length >= 2;
  const ranking = resolveMysteryTeamRanking(state.teams);

  let winner: SessionWinnerSide = solvedTotal > 0 ? 'left' : 'draw';
  let teamNames: [string, string] = ['Kelas Bersama', 'Target'];

  if (isTeamDuel && ranking.sorted.length >= 2) {
    teamNames = [ranking.sorted[0].name, ranking.sorted[1].name];
    winner = ranking.isTieForFirst ? 'draw' : 'left';
  } else if (state.config.gameMode !== 'class_stage') {
    teamNames = ['Detektif Mandiri', 'Target'];
  }

  return {
    id: `score-${MYSTERY_GAME_ID}-${completedAtMs}-${Math.random().toString(36).slice(2, 6)}`,
    game_id: MYSTERY_GAME_ID,
    package_id: pack.id,
    grade: gradeLabel,
    phase: pack.phase,
    subject: pack.subject,
    team_names: teamNames,
    team_size: isTeamDuel ? state.teams.length : 1,
    target_steps: totalItems,
    turn_mode: `${state.config.gameMode}_${deviceClass}`,
    correct_count: solvedTotal,
    incorrect_count: state.wrongAttempts,
    timeout_count: state.timedOutCount,
    final_position: state.totalScore,
    winner,
    duration: durationSec,
    completed_at: completedAtMs,
    synced: false,
    device_class: deviceClass,
    game_mode: state.config.gameMode,
    total_items: totalItems,
    score: state.totalScore,
    stars,
    solved_clue_1: state.solvedClue1,
    solved_clue_2: state.solvedClue2,
    solved_clue_3: state.solvedClue3,
    wrong_attempts: state.wrongAttempts,
    best_streak: state.bestStreak,
    luck_bonus: state.luckBonusTotal,
  };
}

// ============================================================================
// TAHAP 8B PURE LOGIC MODULES
// ============================================================================

/**
 * Selects an unopened tile (`1..N`) on the Papan Kotak Nomor.
 * Always connects to its real underlying question. If `isLuckyBox` (`N >= 4`),
 * grants `+50` strictly to `luckBonusTotal` (isolated from `baseScore` / stars!)
 * and shows a non-destructive Kotak Berkah announcement before solving the question.
 */
export function selectMysteryBoardTile(
  state: MysteryGameState,
  tileNumber: number,
  rng: () => number = Math.random,
): MysteryGameState {
  if (state.phase !== 'playing' || !state.awaitingBoardPick) {
    return state;
  }

  const tile = state.boardTiles.find(
    (t) => t.tileNumber === tileNumber && !t.opened,
  );
  if (!tile) return state;

  const targetQuestion = state.questions[tile.questionIndex];
  if (!targetQuestion) return state;

  const isTeamDuel =
    state.config.gameMode === 'class_stage' &&
    state.config.classVariant === 'team_duel' &&
    state.teams.length > 0;
  const activeTeam = isTeamDuel ? state.teams[state.activeTeamIndex] ?? null : null;

  let nextTeams = state.teams;
  let luckBonusDelta = 0;
  let luckyBanner: MysteryLuckyBoxBanner | null = null;
  let nextBoardTiles = state.boardTiles;

  if (tile.isLuckyBox && !tile.luckyClaimed) {
    luckBonusDelta = MYSTERY_LUCKY_BOX_BONUS;
    if (isTeamDuel && activeTeam) {
      nextTeams = state.teams.map((team, idx) =>
        idx === state.activeTeamIndex
          ? {...team, score: team.score + MYSTERY_LUCKY_BOX_BONUS}
          : team,
      );
    }
    nextBoardTiles = state.boardTiles.map((entry) =>
      entry.tileNumber === tileNumber ? {...entry, luckyClaimed: true} : entry,
    );
    luckyBanner = {
      tileNumber,
      bonusPoints: MYSTERY_LUCKY_BOX_BONUS,
      teamName: activeTeam?.name ?? null,
      message: activeTeam
        ? `Kotak Berkah! +${MYSTERY_LUCKY_BOX_BONUS} Bonus untuk ${activeTeam.name} — Lanjut pecahkan misterinya!`
        : `Kotak Berkah! +${MYSTERY_LUCKY_BOX_BONUS} Bonus Kelas — Lanjut pecahkan misterinya!`,
    };
  }

  const nextMcq =
    state.config.gameMode === 'solo_mcq'
      ? buildMysteryMcqOptions(targetQuestion, state.questions, rng)
      : {options: [], gridLayout: 'grid_2x2' as MysteryOptionsGridLayout, isMiniPackLimited: false};

  return {
    ...state,
    currentIndex: tile.questionIndex,
    boardTiles: nextBoardTiles,
    awaitingBoardPick: false,
    activeBoardTileNumber: tileNumber,
    activeLuckyBoxBanner: luckyBanner,
    revealedClueCount: 1,
    wrongPenaltyStepsOnCurrent: 0,
    wrongAttemptsOnCurrent: 0,
    currentOptions: nextMcq.options,
    currentGridLayout: nextMcq.gridLayout,
    eliminatedOptionIds: [],
    lastWrongOptionId: null,
    suggestNextCluePulse: false,
    isCurtainRevealed: false,
    isCurrentResolved: false,
    timerElapsedMs: 0,
    timerFrozenByHold: false,
    timerBriefPauseUntilMs: null,
    isTimedOutOnCurrent: false,
    lastResolution: null,
    teams: nextTeams,
    teamsTriedOnCurrent: [],
    teamPassBanner: null,
    allTeamsTriedOnCurrent: false,
    luckBonusTotal: state.luckBonusTotal + luckBonusDelta,
    totalScore: state.totalScore + luckBonusDelta,
  };
}

export function dismissMysteryLuckyBanner(
  state: MysteryGameState,
): MysteryGameState {
  if (!state.activeLuckyBoxBanner) return state;
  return {
    ...state,
    activeLuckyBoxBanner: null,
  };
}

const KEYCAP_EMOJI_PATTERN = /[0-9#*]\uFE0F?\u20E3/gu;
const TEXT_CHAR_PATTERN = /[\p{L}\p{N}]/u;

export function isPeekVisualAvailable(
  question: Pick<MysteryQuestion, 'hasVisual' | 'visualType' | 'visualContent'>,
  isOnline: boolean,
): boolean {
  if (!question.hasVisual) return false;
  if (question.visualType === 'url' && !isOnline) return false;
  if (question.visualType === 'emoji') {
    const withoutKeycaps = question.visualContent.trim().replace(KEYCAP_EMOJI_PATTERN, '');
    if (TEXT_CHAR_PATTERN.test(withoutKeycaps)) {
      return false;
    }
  }
  return true;
}

/**
 * 3D Peek Tile guard: automatically disables when question has no visual (`visual_type === 'none'`)
 * or when visual cannot fit/load safely (offline external URL or wide text badge).
 */
export function shouldUsePeekTiles(
  tileRevealMode: MysteryStage8BSlots['tileRevealMode'],
  hasVisual: boolean,
): boolean {
  return tileRevealMode === 'peek_tiles_3d' && hasVisual;
}

/**
 * Returns a boolean mask (length 4) indicating which cover tiles are flipped open (`true`).
 * Always keeps at least 1 tile closed before full reveal so visual stays partial & exciting.
 */
export function computePeekTileMask(
  revealedClueCount: number,
  isCurtainRevealed: boolean,
  tileCount: number = 4,
): boolean[] {
  const safeCount = Math.max(2, tileCount);
  if (isCurtainRevealed) {
    return Array.from({length: safeCount}, () => true);
  }
  const openCount = Math.min(safeCount - 1, Math.max(1, revealedClueCount));
  return Array.from({length: safeCount}, (_, idx) => idx < openCount);
}

/**
 * Mode Detektif Cepat (`timed_detective`):
 * 0–7s -> Clue 1 (+300), 7–14s -> auto Clue 2 (+200), 14–24s -> auto Clue 3 (+100),
 * 24s -> gentle timeout reveal (0 pts, anti-shaming).
 * Freezes accurately during Pause, Hold (`Tahan Waktu`), Lucky Banner, Board Pick,
 * and brief Solo MCQ 350ms pause.
 */
export function tickMysteryTimer(
  state: MysteryGameState,
  deltaMs: number,
  nowMs: number = Date.now(),
): MysteryGameState {
  if (
    !isTimedDetectiveEnabled(state.config) ||
    state.phase !== 'playing' ||
    state.awaitingBoardPick ||
    state.activeLuckyBoxBanner !== null ||
    state.isCurtainRevealed ||
    state.isCurrentResolved ||
    state.timerFrozenByHold
  ) {
    return state;
  }

  if (
    state.timerBriefPauseUntilMs !== null &&
    nowMs < state.timerBriefPauseUntilMs
  ) {
    return state;
  }

  const question = getActiveMysteryQuestion(state);
  if (!question) return state;

  const totalMs =
    (state.config.stage8bSlots.fastDetectiveTimerSec ?? 24) * 1000;
  const safeDelta = Math.max(0, deltaMs);
  const nextElapsed = Math.min(totalMs, state.timerElapsedMs + safeDelta);

  let nextRevealedClues = state.revealedClueCount;
  if (nextElapsed >= TIMED_DETECTIVE_CLUE2_MS && question.petunjuk.length >= 2) {
    nextRevealedClues = Math.max(nextRevealedClues, 2);
  }
  if (nextElapsed >= TIMED_DETECTIVE_CLUE3_MS && question.petunjuk.length >= 3) {
    nextRevealedClues = Math.max(nextRevealedClues, 3);
  }

  if (nextElapsed >= totalMs) {
    const entry: MysteryGalleryEntry = {
      questionId: question.id,
      prompt: question.prompt,
      jawaban: question.jawaban,
      pembahasan: question.pembahasan,
      visualType: question.visualType,
      visualContent: question.visualContent,
      hasVisual: question.hasVisual,
      solved: false,
      pointsEarned: 0,
      basePointsEarned: 0,
      streakBonusEarned: 0,
      clueBucket: null,
      winnerTeamName: null,
    };

    return {
      ...state,
      timerElapsedMs: totalMs,
      timerBriefPauseUntilMs: null,
      revealedClueCount: nextRevealedClues,
      isCurtainRevealed: true,
      isCurrentResolved: true,
      isTimedOutOnCurrent: true,
      timedOutCount: state.timedOutCount + 1,
      currentStreak: 0,
      suggestNextCluePulse: false,
      gallery: [...state.gallery, entry],
      lastResolution: {
        solved: false,
        basePoints: 0,
        streakBonus: 0,
        totalPoints: 0,
        message: 'Waktu habis — mari pelajari jawabannya bersama!',
      },
    };
  }

  return {
    ...state,
    timerElapsedMs: nextElapsed,
    timerBriefPauseUntilMs: null,
    revealedClueCount: nextRevealedClues,
  };
}

/**
 * Class Stage Timed Detective `Jawab Sekarang! (Tahan Waktu)`:
 * Freezes timer cleanly at current ms & deduction tier while teacher verifies oral answer.
 */
export function holdMysteryTimer(state: MysteryGameState): MysteryGameState {
  if (
    !isTimedDetectiveEnabled(state.config) ||
    state.phase !== 'playing' ||
    state.awaitingBoardPick ||
    state.activeLuckyBoxBanner !== null ||
    state.isCurtainRevealed ||
    state.isCurrentResolved
  ) {
    return state;
  }
  return {
    ...state,
    timerFrozenByHold: true,
  };
}

export function resumeMysteryTimerFromHold(
  state: MysteryGameState,
): MysteryGameState {
  if (!state.timerFrozenByHold) return state;
  return {
    ...state,
    timerFrozenByHold: false,
  };
}

export function getMysteryTimerRemainingSec(state: MysteryGameState): number {
  const totalMs =
    (state.config.stage8bSlots.fastDetectiveTimerSec ?? 24) * 1000;
  return Math.ceil(Math.max(0, totalMs - state.timerElapsedMs) / 1000);
}

// ============================================================================
// TAHAP 8B KEYBOARD SHORTCUT RESOLVER (PURE & OVERLAY-SAFE)
// ============================================================================

export interface MysteryKeyboardContext {
  phase: MysteryPhase;
  isTransitionLocked: boolean;
  isTypingInInput: boolean;
  hasLuckyBanner: boolean;
  awaitingBoardPick: boolean;
  isCurtainRevealed: boolean;
  isCurrentResolved: boolean;
  gameMode: MysteryGameMode;
  classVariant: MysteryClassVariant;
  isTimedDetective: boolean;
  timerFrozenByHold?: boolean;
  canUnlockMoreClues: boolean;
  optionCount: number;
  unopenedTileNumbers: readonly number[];
}

export type MysteryKeyboardAction =
  | {type: 'toggle_pause'}
  | {type: 'dismiss_lucky_banner'}
  | {type: 'unlock_clue'}
  | {type: 'hold_timer'}
  | {type: 'resume_timer'}
  | {type: 'reveal_curtain'}
  | {type: 'pass_team'}
  | {type: 'judge_correct'}
  | {type: 'judge_wrong'}
  | {type: 'next_mystery'}
  | {type: 'select_mcq_option'; optionIndex: number}
  | {type: 'pick_board_tile'; tileNumber: number};

export function resolveMysteryKeyboardAction(
  rawKey: string,
  ctx: MysteryKeyboardContext,
): MysteryKeyboardAction | null {
  if (ctx.isTypingInInput || ctx.phase === 'finished') {
    return null;
  }

  const key = rawKey === ' ' ? 'Space' : rawKey;
  const lower = key.toLowerCase();

  // Pause overlay strictly blocks all underlying gameplay shortcuts
  if (ctx.phase === 'paused') {
    if (lower === 'p' || key === 'Escape') {
      return {type: 'toggle_pause'};
    }
    return null;
  }

  // Kotak Berkah overlay strictly blocks underlying shortcuts until dismissed
  if (ctx.hasLuckyBanner) {
    if (key === 'Enter' || key === 'Space' || key === 'Escape') {
      return {type: 'dismiss_lucky_banner'};
    }
    return null;
  }

  // Transition / flip lock (~350ms) blocks all shortcuts safely
  if (ctx.isTransitionLocked) {
    return null;
  }

  if (lower === 'p') {
    return {type: 'toggle_pause'};
  }

  // Number Board (`1..N`) selection: keys `1`–`9` pick the matching visible unopened tile number
  if (ctx.awaitingBoardPick) {
    if (key >= '1' && key <= '9') {
      const requestedTile = Number(key);
      if (ctx.unopenedTileNumbers.includes(requestedTile)) {
        return {type: 'pick_board_tile', tileNumber: requestedTile};
      }
    }
    return null;
  }

  if (key === 'Space' || key === 'Enter') {
    if (ctx.isCurrentResolved) {
      return {type: 'next_mystery'};
    }
    if (
      ctx.gameMode === 'class_stage' &&
      ctx.isTimedDetective &&
      !ctx.isCurtainRevealed
    ) {
      return ctx.timerFrozenByHold
        ? {type: 'resume_timer'}
        : {type: 'hold_timer'};
    }
    if (!ctx.isCurtainRevealed && ctx.canUnlockMoreClues) {
      return {type: 'unlock_clue'};
    }
    return null;
  }

  if (lower === 'c') {
    if (
      !ctx.isCurtainRevealed &&
      !ctx.isCurrentResolved &&
      ctx.canUnlockMoreClues
    ) {
      return {type: 'unlock_clue'};
    }
    return null;
  }

  if (lower === 'r') {
    if (
      !ctx.isCurtainRevealed &&
      !ctx.isCurrentResolved &&
      ctx.gameMode !== 'solo_mcq'
    ) {
      return {type: 'reveal_curtain'};
    }
    return null;
  }

  if (key >= '1' && key <= '4') {
    if (ctx.gameMode === 'solo_mcq' && !ctx.isCurrentResolved) {
      const optionIndex = Number(key) - 1;
      if (optionIndex < ctx.optionCount) {
        return {type: 'select_mcq_option', optionIndex};
      }
    }
    return null;
  }

  if (lower === 'b') {
    if (
      ctx.isCurtainRevealed &&
      !ctx.isCurrentResolved &&
      ctx.gameMode !== 'solo_mcq'
    ) {
      return {type: 'judge_correct'};
    }
    return null;
  }

  if (lower === 'l') {
    if (
      !ctx.isCurtainRevealed &&
      ctx.gameMode === 'class_stage' &&
      ctx.classVariant === 'team_duel'
    ) {
      return {type: 'pass_team'};
    }
    if (
      ctx.isCurtainRevealed &&
      !ctx.isCurrentResolved &&
      ctx.gameMode !== 'solo_mcq'
    ) {
      return {type: 'judge_wrong'};
    }
    if (ctx.isCurrentResolved) {
      return {type: 'next_mystery'};
    }
    return null;
  }

  return null;
}

// ============================================================================
// TAHAP 8B TTS LATEX SANITIZER & DEFAULT PHASE AUDIO
// ============================================================================

export function resolveDefaultAutoReadForPhase(
  phase?: EducationPhase | null,
): boolean {
  return phase === 'A';
}

function convertSimpleMathExpressionToSpeech(expr: string): string | null {
  let text = expr.trim();
  if (!text) return '';

  // Reject inherently complex LaTeX structures immediately (silent safe skip)
  if (
    /\\(int|sum|prod|lim|matrix|pmatrix|bmatrix|begin|end|sqrt|log|ln|sin|cos|tan|vec|hat|overline|underline|left|right)\b/i.test(
      text,
    )
  ) {
    return null;
  }

  // Convert simple \frac{a}{b} -> "a per b" (handles up to 2 non-nested fractions)
  text = text.replace(
    /\\frac\s*\{([^{}]+)\}\s*\{([^{}]+)\}/g,
    (_, num: string, den: string) => `${num.trim()} per ${den.trim()}`,
  );

  // Convert standard arithmetic operators, subscripts & symbols to natural Indonesian speech
  text = text
    .replace(/\\times\b/g, ' kali ')
    .replace(/\\cdot\b/g, ' kali ')
    .replace(/\\div\b/g, ' bagi ')
    .replace(/\\pm\b/g, ' plus minus ')
    .replace(/\\neq\b/g, ' tidak sama dengan ')
    .replace(/\\leq\b/g, ' kurang dari atau sama dengan ')
    .replace(/\\geq\b/g, ' lebih dari atau sama dengan ')
    .replace(/\\pi\b/g, ' pi ')
    .replace(/\^2\b/g, ' kuadrat ')
    .replace(/\^3\b/g, ' pangkat tiga ')
    .replace(/\^\{([^{}]+)\}/g, ' pangkat $1 ')
    .replace(/_\{([^{}]+)\}/g, '$1')
    .replace(/_([0-9a-zA-Z]+)/g, '$1')
    .replace(/_/g, ' ')
    .replace(/([0-9a-zA-Z)])\s*-\s*([0-9a-zA-Z(])/g, '$1 kurang $2')
    .replace(/\+/g, ' tambah ')
    .replace(/=/g, ' sama dengan ');

  // If any unparsed raw LaTeX command or remaining braces exist, skip silently!
  if (/\\[a-zA-Z]+|[{}]|\\/.test(text)) {
    return null;
  }

  return text.replace(/\s+/g, ' ').trim();
}

/**
 * Sanitizes Indonesian clue text with optional KaTeX (`$ ... $` or `$$ ... $$`) for TTS.
 * - Translates basic arithmetic (`\frac`, `\times`, `\div`, `+`, `=`) cleanly into Indonesian.
 * - Silently skips complex/unparseable LaTeX formulas so TTS NEVER reads `"backslash"`.
 */
export function sanitizeMysteryTextForTts(rawText: string): string {
  const input = (rawText ?? '').trim();
  if (!input) return '';

  let hasComplexRemoved = false;

  // Process $$...$$ and $...$ math segments
  const replaced = input.replace(
    /\$\$([^$]+)\$\$|\$([^$]+)\$/g,
    (_, blockExpr?: string, inlineExpr?: string) => {
      const expr = blockExpr ?? inlineExpr ?? '';
      const spoken = convertSimpleMathExpressionToSpeech(expr);
      if (spoken === null) {
        hasComplexRemoved = true;
        return ' ';
      }
      return ` ${spoken} `;
    },
  );

  // Also guard bare un-delimited LaTeX commands outside $...$
  if (/\\[a-zA-Z]+|\\/.test(replaced)) {
    const cleanedBare = convertSimpleMathExpressionToSpeech(replaced);
    if (cleanedBare === null) {
      return '';
    }
    return cleanedBare;
  }

  const normalized = replaced.replace(/\$/g, '').replace(/\s+/g, ' ').trim();
  if (hasComplexRemoved && normalized.replace(/[.,!?;:\-–—]/g, '').trim().length < 2) {
    return '';
  }
  return normalized;
}

