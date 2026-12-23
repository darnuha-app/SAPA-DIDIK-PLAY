import {
  BOT_PROFILES,
  createSeededRng,
  isMultiSelectMcq,
  recordToUniversalItem,
  type AudioType,
  type BotDifficulty,
  type EducationPhase,
  type PlayMode,
  type QuestionItemRecord,
  type QuestionPackRecord,
  type QuestionType,
  type SessionScoreRecord,
  type SessionWinnerSide,
  type VisualType,
} from '../../sdk';
import {
  BOARD_TILE_COUNT,
  CORRECT_ANSWER_COINS,
  CORRECT_ANSWER_POINTS,
  DOUBLE_DICE_STREAK_THRESHOLD,
  INITIAL_PLAYER_COINS,
  LANDMARK_BUILD_COSTS,
  LANDMARK_SCORE_VALUES,
  MAX_LEVEL_FESTIVAL_COINS,
  PAWN_MASCOTS,
  REGION_CITY_INDICES,
  REGION_SET_SCORE_BONUS,
  REST_TILE_COINS,
  START_LAP_COIN_BONUS,
  START_LAP_SCORE_VALUE,
  SURPRISE_CARDS,
  TEAM_DEFAULT_NAMES,
  VISIT_GUEST_COINS,
  VISIT_HOST_COINS,
  WRONG_ANSWER_COINS,
  getRegionLabelsForTheme,
  getTileByIndex,
  type MonopolyBoardThemeId,
  type MonopolyPawnId,
  type MonopolyRegionId,
  type MonopolySurpriseCard,
} from './boardCities';

export const MONOPOLY_GAME_ID = 'monopoly_quiz_tour';

export const MONOPOLY_SUPPORTED_PHASES: readonly EducationPhase[] = [
  'A',
  'B',
  'C',
  'D',
  'E',
  'F',
];

export const MONOPOLY_SUPPORTED_TYPES: readonly QuestionType[] = [
  'pilihan_ganda',
  'boolean',
  'group',
];

/** All 4 official SapaDidik Play modes active in Tahap 2 */
export const MONOPOLY_SUPPORTED_PLAY_MODES: readonly PlayMode[] = [
  'solo',
  'vs_bot',
  'local_teams',
  'online_match',
];

export type MonopolyDeviceClass = 'phone' | 'tablet' | 'desktop' | 'ifp';

export type MonopolyTurnPhase =
  | 'question'
  | 'ready_to_roll'
  | 'tile_action'
  | 'finished';

export interface MonopolyOnlineParticipantSeed {
  id: string;
  name: string;
  isBot: boolean;
  isLocal: boolean;
  pawnId?: MonopolyPawnId;
  botDifficulty?: BotDifficulty;
}

export interface MonopolyConfig {
  playMode: PlayMode;
  boardTheme: MonopolyBoardThemeId;
  soloPawnId: MonopolyPawnId;
  teamCount: 2 | 3 | 4;
  teamNames: string[];
  teamPawns: MonopolyPawnId[];
  botCount: 1 | 2 | 3;
  botDifficulty: BotDifficulty;
  roomSeed: string;
  onlineRoomCode?: string;
  onlineParticipants?: MonopolyOnlineParticipantSeed[];
}

export const DEFAULT_MONOPOLY_CONFIG: MonopolyConfig = {
  playMode: 'solo',
  boardTheme: 'nusantara',
  soloPawnId: 'komodo',
  teamCount: 2,
  teamNames: [...TEAM_DEFAULT_NAMES],
  teamPawns: ['komodo', 'garuda', 'orangutan', 'harimau'],
  botCount: 1,
  botDifficulty: 'medium',
  roomSeed: 'nusantara-tour',
};

export interface MonopolyQuestionBase {
  id: string;
  pertanyaan: string;
  visualType: VisualType;
  visualContent?: string;
  audioType: AudioType;
  audioContent?: string;
  enableTts: boolean;
  pembahasan?: string;
}

export interface MonopolyMcqSingleQuestion extends MonopolyQuestionBase {
  adapterKind: 'pg_single';
  opsi: string[];
  kunci: string;
}

export interface MonopolyMcqComplexQuestion extends MonopolyQuestionBase {
  adapterKind: 'pg_complex';
  opsi: string[];
  kunciGanda: string[];
}

export interface MonopolyBooleanQuestion extends MonopolyQuestionBase {
  adapterKind: 'boolean';
  labelBenar: string;
  labelSalah: string;
  kunci: boolean;
}

export interface MonopolyGroupStatement {
  id: string;
  teks: string;
  kategori: string;
}

export interface MonopolyGroupQuestion extends MonopolyQuestionBase {
  adapterKind: 'group';
  kategori: string[];
  statements: MonopolyGroupStatement[];
}

export type MonopolyQuestion =
  | MonopolyMcqSingleQuestion
  | MonopolyMcqComplexQuestion
  | MonopolyBooleanQuestion
  | MonopolyGroupQuestion;

export type MonopolyAnswerSubmission =
  | {kind: 'pg_single'; value: string}
  | {kind: 'pg_complex'; values: string[]}
  | {kind: 'boolean'; value: boolean}
  | {kind: 'group'; assignments: Record<string, string>};

export interface MonopolyCityOwnership {
  tileIndex: number;
  ownerId: string | null;
  level: 0 | 1 | 2 | 3;
}

export interface MonopolyPlayerState {
  id: string;
  name: string;
  pawnId: MonopolyPawnId;
  accentHex: string;
  tileIndex: number;
  coins: number;
  answerPoints: number;
  streak: number;
  bestStreak: number;
  lapsCompleted: number;
  correctFirstTry: number;
  wrongAttempts: number;
  completedRegions: MonopolyRegionId[];
  hasBuildDiscount: boolean;
  isBot: boolean;
  isLocal: boolean;
  botDifficulty?: BotDifficulty;
  remotePlayerId?: string;
}

export interface MonopolyDiceOutcome {
  diceValues: number[];
  totalSteps: number;
  isDoubleDice: boolean;
  isSmallStep: boolean;
  seedUsed: string;
}

export interface MonopolyAnswerFeedback {
  questionId: string;
  isCorrect: boolean;
  coinsEarned: number;
  pointsEarned: number;
  diceMode: 'double' | 'standard' | 'small';
  explanation?: string;
  correctSummary: string;
}

export type MonopolyLandingEventKind =
  | 'city_buildable'
  | 'city_insufficient_coins'
  | 'city_max_festival'
  | 'city_visit_friend'
  | 'corner_start'
  | 'corner_rest'
  | 'corner_surprise'
  | 'corner_airport';

export interface MonopolyLandingEvent {
  kind: MonopolyLandingEventKind;
  tileIndex: number;
  tileName: string;
  headline: string;
  detail: string;
  coinsDelta: number;
  hostPlayerId?: string;
  hostCoinsDelta?: number;
  buildCost?: number;
  nextLevel?: 1 | 2 | 3;
  discountApplied?: boolean;
  surpriseCard?: MonopolySurpriseCard;
  flightFromIndex?: number;
  flightToIndex?: number;
  lapsAwardedOnMove: number;
  regionBonusAwarded?: MonopolyRegionId;
}

export interface MonopolyGameState {
  config: MonopolyConfig;
  questions: MonopolyQuestion[];
  currentQuestionIndex: number;
  turnNumber: number;
  activePlayerIndex: number;
  players: MonopolyPlayerState[];
  cities: Record<number, MonopolyCityOwnership>;
  phase: MonopolyTurnPhase;
  paused: boolean;
  lastAnswer: MonopolyAnswerFeedback | null;
  lastDice: MonopolyDiceOutcome | null;
  lastLanding: MonopolyLandingEvent | null;
  rollNonce: number;
  startedAtMs: number;
  pausedAtMs: number | null;
  accumulatedPausedMs: number;
  finishedAtMs: number | null;
}

export interface MonopolySummary {
  totalQuestions: number;
  correctFirstTry: number;
  wrongAttempts: number;
  bestStreak: number;
  totalLandmarksBuilt: number;
  totalMonumentLevels: number;
  totalLapsCompleted: number;
  primaryScore: number;
  stars: 1 | 2 | 3;
  rankedPlayers: Array<{
    player: MonopolyPlayerState;
    totalScore: number;
    landmarksCount: number;
    monumentLevels: number;
  }>;
  builtMonuments: Array<{
    tileIndex: number;
    tileName: string;
    landmarkLabel: string;
    regionName: string;
    regionColorHex: string;
    level: 1 | 2 | 3;
    ownerName: string;
    ownerEmoji: string;
  }>;
}

export interface MonopolySessionScorePayload extends SessionScoreRecord {
  device_class: MonopolyDeviceClass;
  game_mode: PlayMode;
  board_theme: MonopolyBoardThemeId;
  total_items: number;
  score: number;
  stars: 1 | 2 | 3;
  correct_first_try: number;
  wrong_attempts: number;
  best_streak: number;
  landmarks_built: number;
  laps_completed: number;
}

export function classifyMonopolyDevice(widthPx: number): MonopolyDeviceClass {
  if (widthPx >= 1440) return 'ifp';
  if (widthPx >= 1024) return 'desktop';
  if (widthPx >= 640) return 'tablet';
  return 'phone';
}

export function sanitizeTeamName(raw: string, fallback: string): string {
  const cleaned = raw.trim().replace(/\s+/g, ' ');
  if (!cleaned) return fallback;
  return cleaned.slice(0, 18);
}

/**
 * Extracts all Monopoly-compatible questions (`pilihan_ganda` single & complex,
 * `boolean`, and `group`) from Universal Question Schema records.
 */
export function extractMonopolyQuestions(
  records: readonly QuestionItemRecord[],
): MonopolyQuestion[] {
  const sorted = [...records].sort((a, b) => a.order - b.order);
  const result: MonopolyQuestion[] = [];

  for (const record of sorted) {
    const universal = recordToUniversalItem(record);
    if (!universal) continue;

    const base: MonopolyQuestionBase = {
      id: universal.id,
      pertanyaan: universal.pertanyaan,
      visualType: universal.visual_type ?? 'none',
      visualContent: universal.visual_content,
      audioType: universal.audio_type ?? 'none',
      audioContent: universal.audio_content,
      enableTts: universal.enable_tts ?? true,
      pembahasan: universal.pembahasan,
    };

    if (universal.tipe === 'pilihan_ganda') {
      if (isMultiSelectMcq(universal) && universal.kunci_ganda) {
        result.push({
          ...base,
          adapterKind: 'pg_complex',
          opsi: [...universal.opsi],
          kunciGanda: [...universal.kunci_ganda],
        });
      } else {
        result.push({
          ...base,
          adapterKind: 'pg_single',
          opsi: [...universal.opsi],
          kunci: universal.kunci,
        });
      }
    } else if (universal.tipe === 'boolean') {
      const labelBenar = universal.label_benar || 'Benar';
      const labelSalah = universal.label_salah || 'Salah';
      const normalizedKey = String(universal.kunci).trim().toLowerCase();
      const normalizedBenar = labelBenar.trim().toLowerCase();
      const boolKey =
        normalizedKey === normalizedBenar ||
        normalizedKey === 'benar' ||
        normalizedKey === 'true' ||
        normalizedKey === 'ya';
      result.push({
        ...base,
        adapterKind: 'boolean',
        labelBenar,
        labelSalah,
        kunci: boolKey,
      });
    } else if (
      universal.tipe === 'group' &&
      universal.kategori.length >= 2 &&
      universal.item_kategori.length >= 2
    ) {
      result.push({
        ...base,
        adapterKind: 'group',
        kategori: [...universal.kategori],
        statements: universal.item_kategori.slice(0, 4).map((entry, idx) => ({
          id: `${universal.id}_g_${idx}`,
          teks: entry.teks,
          kategori: entry.kategori,
        })),
      });
    }
  }

  return result;
}

function createInitialCityMap(): Record<number, MonopolyCityOwnership> {
  const map: Record<number, MonopolyCityOwnership> = {};
  for (let i = 0; i < BOARD_TILE_COUNT; i += 1) {
    const tile = getTileByIndex(i);
    if (tile.kind === 'city') {
      map[i] = {tileIndex: i, ownerId: null, level: 0};
    }
  }
  return map;
}

const BOT_EXPLORER_NAMES = [
  'SapaBot',
  'BintangBot',
  'CendekiaBot',
] as const;

function createBasePlayerState(params: {
  id: string;
  name: string;
  pawnId: MonopolyPawnId;
  isBot: boolean;
  isLocal: boolean;
  botDifficulty?: BotDifficulty;
  remotePlayerId?: string;
}): MonopolyPlayerState {
  const pawnMeta =
    PAWN_MASCOTS.find((p) => p.id === params.pawnId) ?? PAWN_MASCOTS[0];
  return {
    id: params.id,
    name: params.name,
    pawnId: pawnMeta.id,
    accentHex: pawnMeta.accentHex,
    tileIndex: 0,
    coins: INITIAL_PLAYER_COINS,
    answerPoints: 0,
    streak: 0,
    bestStreak: 0,
    lapsCompleted: 0,
    correctFirstTry: 0,
    wrongAttempts: 0,
    completedRegions: [],
    hasBuildDiscount: false,
    isBot: params.isBot,
    isLocal: params.isLocal,
    botDifficulty: params.botDifficulty,
    remotePlayerId: params.remotePlayerId,
  };
}

function createPlayersForConfig(config: MonopolyConfig): MonopolyPlayerState[] {
  if (config.playMode === 'local_teams') {
    const count = Math.max(2, Math.min(4, config.teamCount));
    return Array.from({length: count}, (_, idx) => {
      const fallbackName = TEAM_DEFAULT_NAMES[idx] ?? `Regu ${idx + 1}`;
      const pawnId =
        config.teamPawns[idx] ?? PAWN_MASCOTS[idx % PAWN_MASCOTS.length].id;
      return createBasePlayerState({
        id: `team_${idx + 1}`,
        name: sanitizeTeamName(config.teamNames[idx] ?? '', fallbackName),
        pawnId,
        isBot: false,
        isLocal: true,
      });
    });
  }

  if (config.playMode === 'vs_bot') {
    const humanPawn =
      PAWN_MASCOTS.find((p) => p.id === config.soloPawnId) ?? PAWN_MASCOTS[0];
    const remainingPawns = PAWN_MASCOTS.filter((p) => p.id !== humanPawn.id);
    const botCount = Math.max(1, Math.min(3, config.botCount ?? 1));
    const profile = BOT_PROFILES[config.botDifficulty] ?? BOT_PROFILES.medium;

    const players: MonopolyPlayerState[] = [
      createBasePlayerState({
        id: 'player_human',
        name: `Penjelajah ${humanPawn.shortName}`,
        pawnId: humanPawn.id,
        isBot: false,
        isLocal: true,
      }),
    ];

    for (let i = 0; i < botCount; i += 1) {
      const botPawn = remainingPawns[i % remainingPawns.length] ?? PAWN_MASCOTS[1];
      const baseBotName =
        i === 0
          ? profile.displayName
          : BOT_EXPLORER_NAMES[i % BOT_EXPLORER_NAMES.length];
      players.push(
        createBasePlayerState({
          id: `bot_${i + 1}`,
          name: `${baseBotName}`,
          pawnId: botPawn.id,
          isBot: true,
          isLocal: false,
          botDifficulty: config.botDifficulty,
        }),
      );
    }
    return players;
  }

  if (
    config.playMode === 'online_match' &&
    config.onlineParticipants &&
    config.onlineParticipants.length >= 2
  ) {
    const usedPawns = new Set<MonopolyPawnId>();
    return config.onlineParticipants.slice(0, 4).map((seed, idx) => {
      const desiredPawn =
        seed.pawnId ??
        (seed.isLocal ? config.soloPawnId : undefined) ??
        PAWN_MASCOTS.find((p) => !usedPawns.has(p.id))?.id ??
        PAWN_MASCOTS[idx % PAWN_MASCOTS.length].id;
      const finalPawn = usedPawns.has(desiredPawn)
        ? (PAWN_MASCOTS.find((p) => !usedPawns.has(p.id))?.id ?? desiredPawn)
        : desiredPawn;
      usedPawns.add(finalPawn);
      return createBasePlayerState({
        id: seed.id,
        name: sanitizeTeamName(
          seed.name,
          seed.isBot ? 'Bot AI' : `Pemain ${idx + 1}`,
        ),
        pawnId: finalPawn,
        isBot: seed.isBot,
        isLocal: seed.isLocal,
        botDifficulty: seed.isBot
          ? (seed.botDifficulty ?? config.botDifficulty)
          : undefined,
        remotePlayerId: seed.id,
      });
    });
  }

  const pawnMeta =
    PAWN_MASCOTS.find((p) => p.id === config.soloPawnId) ?? PAWN_MASCOTS[0];
  return [
    createBasePlayerState({
      id: 'player_solo',
      name: `Penjelajah ${pawnMeta.shortName}`,
      pawnId: pawnMeta.id,
      isBot: false,
      isLocal: true,
    }),
  ];
}

/**
 * Converts a BotDecision's `isCorrect` outcome into a concrete MonopolyAnswerSubmission
 * across all 4 supported question adapters (`pg_single`, `pg_complex`, `boolean`, `group`).
 */
export function createBotAnswerSubmission(
  question: MonopolyQuestion,
  isCorrect: boolean,
  rng: () => number = Math.random,
): MonopolyAnswerSubmission {
  if (question.adapterKind === 'pg_single') {
    if (isCorrect) {
      return {kind: 'pg_single', value: question.kunci};
    }
    const wrongOptions = question.opsi.filter(
      (opt) => opt.trim() !== question.kunci.trim(),
    );
    const chosen =
      wrongOptions.length > 0
        ? wrongOptions[Math.floor(rng() * wrongOptions.length) % wrongOptions.length]
        : question.kunci;
    return {kind: 'pg_single', value: chosen};
  }

  if (question.adapterKind === 'pg_complex') {
    if (isCorrect) {
      return {kind: 'pg_complex', values: [...question.kunciGanda]};
    }
    const wrongOptions = question.opsi.filter(
      (opt) => !question.kunciGanda.includes(opt),
    );
    const fallback = wrongOptions[0] ?? question.opsi[0] ?? '';
    return {kind: 'pg_complex', values: fallback ? [fallback] : []};
  }

  if (question.adapterKind === 'boolean') {
    return {kind: 'boolean', value: isCorrect ? question.kunci : !question.kunci};
  }

  // Group adapter
  const assignments: Record<string, string> = {};
  for (const st of question.statements) {
    assignments[st.id] = st.kategori;
  }
  if (!isCorrect && question.statements.length > 0 && question.kategori.length >= 2) {
    const first = question.statements[0];
    const altCat = question.kategori.find((c) => c !== first.kategori);
    if (altCat) {
      assignments[first.id] = altCat;
    }
  }
  return {kind: 'group', assignments};
}

/**
 * Pure heuristic deciding whether a Bot AI builds/upgrades a monument when landing
 * on an affordable city. Bots always invest when affordable so the board feels alive!
 */
export function shouldBotBuildMonument(state: MonopolyGameState): boolean {
  if (
    state.phase !== 'tile_action' ||
    !state.lastLanding ||
    state.lastLanding.kind !== 'city_buildable'
  ) {
    return false;
  }
  const active = getActiveMonopolyPlayer(state);
  const cost = state.lastLanding.buildCost ?? 0;
  return active.coins >= cost;
}

export function createMonopolyGameState(
  questions: readonly MonopolyQuestion[],
  config: MonopolyConfig,
  nowMs: number = Date.now(),
): MonopolyGameState {
  const safeQuestions = [...questions];
  return {
    config: {
      ...config,
      teamNames: [...config.teamNames],
      teamPawns: [...config.teamPawns],
    },
    questions: safeQuestions,
    currentQuestionIndex: 0,
    turnNumber: 1,
    activePlayerIndex: 0,
    players: createPlayersForConfig(config),
    cities: createInitialCityMap(),
    phase: safeQuestions.length > 0 ? 'question' : 'finished',
    paused: false,
    lastAnswer: null,
    lastDice: null,
    lastLanding: null,
    rollNonce: 0,
    startedAtMs: nowMs,
    pausedAtMs: null,
    accumulatedPausedMs: 0,
    finishedAtMs: safeQuestions.length > 0 ? null : nowMs,
  };
}

export function getActiveMonopolyQuestion(
  state: MonopolyGameState,
): MonopolyQuestion | null {
  return state.questions[state.currentQuestionIndex] ?? null;
}

export function getActiveMonopolyPlayer(
  state: MonopolyGameState,
): MonopolyPlayerState {
  return state.players[state.activePlayerIndex] ?? state.players[0];
}

export function evaluateMonopolyAnswer(
  question: MonopolyQuestion,
  submission: MonopolyAnswerSubmission,
): {isCorrect: boolean; correctSummary: string} {
  if (question.adapterKind === 'pg_single' && submission.kind === 'pg_single') {
    const isCorrect = submission.value.trim() === question.kunci.trim();
    return {isCorrect, correctSummary: question.kunci};
  }

  if (
    question.adapterKind === 'pg_complex' &&
    submission.kind === 'pg_complex'
  ) {
    const expected = new Set(question.kunciGanda.map((v) => v.trim()));
    const submitted = new Set(submission.values.map((v) => v.trim()));
    const isCorrect =
      expected.size === submitted.size &&
      [...expected].every((v) => submitted.has(v));
    return {isCorrect, correctSummary: question.kunciGanda.join(' • ')};
  }

  if (question.adapterKind === 'boolean' && submission.kind === 'boolean') {
    const isCorrect = submission.value === question.kunci;
    return {
      isCorrect,
      correctSummary: question.kunci ? question.labelBenar : question.labelSalah,
    };
  }

  if (question.adapterKind === 'group' && submission.kind === 'group') {
    const allMatched = question.statements.every(
      (st) => (submission.assignments[st.id] ?? '').trim() === st.kategori.trim(),
    );
    const summary = question.statements
      .map((st) => `${st.teks} → ${st.kategori}`)
      .join(' | ');
    return {isCorrect: allMatched, correctSummary: summary};
  }

  return {isCorrect: false, correctSummary: ''};
}

/**
 * Deterministic Seeded Dice Roller:
 * Ensures 100% reproducible dice outcomes across devices & future online_match sync.
 */
export function rollMonopolyDice(params: {
  roomSeed: string;
  roundIndex: number;
  playerId: string;
  answerCorrect: boolean;
  streakAfterAnswer: number;
  rollNonce?: number;
}): MonopolyDiceOutcome {
  const seedUsed = [
    params.roomSeed || 'nusantara',
    `r${params.roundIndex}`,
    params.playerId,
    params.answerCorrect ? 'ok' : 'try',
    `n${params.rollNonce ?? 0}`,
  ].join(':');
  const rng = createSeededRng(seedUsed);

  if (!params.answerCorrect) {
    const smallStep = 1 + Math.floor(rng() * 3); // 1..3 steps
    return {
      diceValues: [smallStep],
      totalSteps: smallStep,
      isDoubleDice: false,
      isSmallStep: true,
      seedUsed,
    };
  }

  if (params.streakAfterAnswer >= DOUBLE_DICE_STREAK_THRESHOLD) {
    const d1 = 1 + Math.floor(rng() * 6);
    const d2 = 1 + Math.floor(rng() * 6);
    return {
      diceValues: [d1, d2],
      totalSteps: d1 + d2,
      isDoubleDice: true,
      isSmallStep: false,
      seedUsed,
    };
  }

  const single = 1 + Math.floor(rng() * 6); // 1..6 steps
  return {
    diceValues: [single],
    totalSteps: single,
    isDoubleDice: false,
    isSmallStep: false,
    seedUsed,
  };
}

/**
 * Deterministic Seeded Surprise Card Picker.
 */
export function drawSurpriseCard(params: {
  roomSeed: string;
  roundIndex: number;
  playerId: string;
  rollNonce?: number;
}): MonopolySurpriseCard {
  const seed = [
    params.roomSeed || 'nusantara',
    'surprise',
    `r${params.roundIndex}`,
    params.playerId,
    `n${params.rollNonce ?? 0}`,
  ].join(':');
  const rng = createSeededRng(seed);
  const idx = Math.floor(rng() * SURPRISE_CARDS.length) % SURPRISE_CARDS.length;
  return SURPRISE_CARDS[idx];
}

/**
 * Pure circular movement (`mod 16`) with exact lap counting across tile 0 (START).
 */
export function advanceBoardPosition(
  fromIndex: number,
  steps: number,
): {nextIndex: number; lapsPassed: number; pathIndices: number[]} {
  const safeSteps = Math.max(0, Math.floor(steps));
  const safeFrom =
    ((Math.floor(fromIndex) % BOARD_TILE_COUNT) + BOARD_TILE_COUNT) %
    BOARD_TILE_COUNT;
  const rawTotal = safeFrom + safeSteps;
  const lapsPassed = Math.floor(rawTotal / BOARD_TILE_COUNT);
  const nextIndex = rawTotal % BOARD_TILE_COUNT;

  const pathIndices: number[] = [];
  for (let s = 1; s <= safeSteps; s += 1) {
    pathIndices.push((safeFrom + s) % BOARD_TILE_COUNT);
  }

  return {nextIndex, lapsPassed, pathIndices};
}

export function computeBuildCostForLevel(
  nextLevel: 1 | 2 | 3,
  hasDiscount: boolean,
): number {
  const baseCost = LANDMARK_BUILD_COSTS[nextLevel];
  return hasDiscount ? Math.round(baseCost * 0.5) : baseCost;
}

/**
 * Selects a helpful strategic city across the opposite half of the board for Airport flights.
 */
export function chooseAirportDestination(
  playerId: string,
  cities: Record<number, MonopolyCityOwnership>,
): number {
  const oppositeCities = [1, 2, 3, 5, 6, 7];
  // Prefer player's own upgradeable city first, then unowned city, then Monas (5)
  const ownUpgradeable = oppositeCities.find((idx) => {
    const c = cities[idx];
    return c && c.ownerId === playerId && c.level < 3;
  });
  if (ownUpgradeable !== undefined) return ownUpgradeable;

  const unowned = oppositeCities.find((idx) => {
    const c = cities[idx];
    return c && c.ownerId === null;
  });
  if (unowned !== undefined) return unowned;

  return 5;
}

export function submitMonopolyAnswer(
  state: MonopolyGameState,
  submission: MonopolyAnswerSubmission,
): MonopolyGameState {
  if (state.phase !== 'question' || state.paused) return state;
  const question = getActiveMonopolyQuestion(state);
  if (!question) return state;

  const evalResult = evaluateMonopolyAnswer(question, submission);
  const players = state.players.map((p, idx) => {
    if (idx !== state.activePlayerIndex) return p;
    if (evalResult.isCorrect) {
      const nextStreak = p.streak + 1;
      return {
        ...p,
        coins: p.coins + CORRECT_ANSWER_COINS,
        answerPoints: p.answerPoints + CORRECT_ANSWER_POINTS,
        streak: nextStreak,
        bestStreak: Math.max(p.bestStreak, nextStreak),
        correctFirstTry: p.correctFirstTry + 1,
      };
    }
    return {
      ...p,
      coins: p.coins + WRONG_ANSWER_COINS,
      streak: 0,
      wrongAttempts: p.wrongAttempts + 1,
    };
  });

  const activePlayer = players[state.activePlayerIndex];
  const diceMode: MonopolyAnswerFeedback['diceMode'] = !evalResult.isCorrect
    ? 'small'
    : activePlayer.streak >= DOUBLE_DICE_STREAK_THRESHOLD
      ? 'double'
      : 'standard';

  return {
    ...state,
    players,
    phase: 'ready_to_roll',
    lastAnswer: {
      questionId: question.id,
      isCorrect: evalResult.isCorrect,
      coinsEarned: evalResult.isCorrect
        ? CORRECT_ANSWER_COINS
        : WRONG_ANSWER_COINS,
      pointsEarned: evalResult.isCorrect ? CORRECT_ANSWER_POINTS : 0,
      diceMode,
      explanation: question.pembahasan,
      correctSummary: evalResult.correctSummary,
    },
    lastDice: null,
    lastLanding: null,
  };
}

function resolveLandingForTile(
  state: MonopolyGameState,
  playersInput: MonopolyPlayerState[],
  targetTileIndex: number,
  lapsAwardedOnMove: number,
  extraMeta?: {
    surpriseCard?: MonopolySurpriseCard;
    flightFromIndex?: number;
    flightToIndex?: number;
  },
): {
  players: MonopolyPlayerState[];
  landing: MonopolyLandingEvent;
} {
  let players = playersInput.map((p) => ({...p}));
  const active = players[state.activePlayerIndex];
  const tile = getTileByIndex(targetTileIndex, state.config.boardTheme);

  if (tile.kind === 'start') {
    return {
      players,
      landing: {
        kind: 'corner_start',
        tileIndex: tile.index,
        tileName: tile.name,
        headline: 'Tiba di Gerbang Start!',
        detail:
          lapsAwardedOnMove > 0
            ? `Selamat menyelesaikan putaran! +${lapsAwardedOnMove * START_LAP_COIN_BONUS} Koin & +${lapsAwardedOnMove} Bintang Putaran!`
            : 'Siap melanjutkan penjelajahan keliling Nusantara!',
        coinsDelta: lapsAwardedOnMove * START_LAP_COIN_BONUS,
        lapsAwardedOnMove,
      },
    };
  }

  if (tile.kind === 'rest') {
    active.coins += REST_TILE_COINS;
    return {
      players,
      landing: {
        kind: 'corner_rest',
        tileIndex: tile.index,
        tileName: tile.name,
        headline: '☕ Istirahat Nyaman!',
        detail: `Minum es kelapa segar sambil memulihkan semangat. +${REST_TILE_COINS} Koin Santai!`,
        coinsDelta: REST_TILE_COINS,
        lapsAwardedOnMove,
      },
    };
  }

  if (tile.kind === 'surprise') {
    const card =
      extraMeta?.surpriseCard ??
      drawSurpriseCard({
        roomSeed: state.config.roomSeed,
        roundIndex: state.turnNumber,
        playerId: active.id,
        rollNonce: state.rollNonce,
      });

    if (card.id === 'bonus_200') {
      active.coins += 200;
      return {
        players,
        landing: {
          kind: 'corner_surprise',
          tileIndex: tile.index,
          tileName: tile.name,
          headline: `🎁 ${card.title}`,
          detail: card.description,
          coinsDelta: 200,
          surpriseCard: card,
          lapsAwardedOnMove,
        },
      };
    }

    if (card.id === 'build_discount_50') {
      active.hasBuildDiscount = true;
      return {
        players,
        landing: {
          kind: 'corner_surprise',
          tileIndex: tile.index,
          tileName: tile.name,
          headline: `🎟️ ${card.title}`,
          detail: card.description,
          coinsDelta: 0,
          surpriseCard: card,
          lapsAwardedOnMove,
        },
      };
    }

    // advance_3: advance 3 more tiles and resolve destination city cleanly
    const bonusMove = advanceBoardPosition(tile.index, 3);
    active.tileIndex = bonusMove.nextIndex;
    if (bonusMove.lapsPassed > 0) {
      active.lapsCompleted += bonusMove.lapsPassed;
      active.coins += bonusMove.lapsPassed * START_LAP_COIN_BONUS;
    }
    const destTile = getTileByIndex(bonusMove.nextIndex, state.config.boardTheme);
    const nested = resolveLandingForTile(
      state,
      players,
      bonusMove.nextIndex,
      lapsAwardedOnMove + bonusMove.lapsPassed,
      {surpriseCard: card},
    );
    return {
      players: nested.players,
      landing: {
        ...nested.landing,
        surpriseCard: card,
        headline: `⛵ Angin Kencang! Maju +3 ke ${destTile.name}`,
      },
    };
  }

  if (tile.kind === 'airport') {
    const destinationIdx = chooseAirportDestination(active.id, state.cities);
    active.tileIndex = destinationIdx;
    const destTile = getTileByIndex(destinationIdx, state.config.boardTheme);
    const nested = resolveLandingForTile(
      state,
      players,
      destinationIdx,
      lapsAwardedOnMove,
      {flightFromIndex: tile.index, flightToIndex: destinationIdx},
    );
    return {
      players: nested.players,
      landing: {
        ...nested.landing,
        flightFromIndex: tile.index,
        flightToIndex: destinationIdx,
        headline: `✈️ Terbang ke ${destTile.name}!`,
      },
    };
  }

  // City Tile Resolution
  const ownership = state.cities[tile.index] ?? {
    tileIndex: tile.index,
    ownerId: null,
    level: 0 as const,
  };

  // Owned by another team/player -> Wisata Kunjungan (Supportive, NEVER negative!)
  if (ownership.ownerId !== null && ownership.ownerId !== active.id) {
    const hostIndex = players.findIndex((p) => p.id === ownership.ownerId);
    const hostName = hostIndex >= 0 ? players[hostIndex].name : 'Tuan Rumah';
    if (hostIndex >= 0) {
      players[hostIndex].coins += VISIT_HOST_COINS;
    }
    active.coins += VISIT_GUEST_COINS;
    return {
      players,
      landing: {
        kind: 'city_visit_friend',
        tileIndex: tile.index,
        tileName: tile.name,
        headline: `🤝 Wisata Kunjungan di ${tile.name}!`,
        detail: `${hostName} menerima +${VISIT_HOST_COINS} 🪙 Koin Turis & kamu mendapat +${VISIT_GUEST_COINS} 🪙 Bonus Foto Wisata!`,
        coinsDelta: VISIT_GUEST_COINS,
        hostPlayerId: ownership.ownerId,
        hostCoinsDelta: VISIT_HOST_COINS,
        lapsAwardedOnMove,
        flightFromIndex: extraMeta?.flightFromIndex,
        flightToIndex: extraMeta?.flightToIndex,
        surpriseCard: extraMeta?.surpriseCard,
      },
    };
  }

  // Owned by active player and already Level 3 -> Festival Kota Sempurna!
  if (ownership.ownerId === active.id && ownership.level === 3) {
    active.coins += MAX_LEVEL_FESTIVAL_COINS;
    return {
      players,
      landing: {
        kind: 'city_max_festival',
        tileIndex: tile.index,
        tileName: tile.name,
        headline: `🎉 Festival Kota Sempurna ${tile.name}!`,
        detail: `Monumen Emas Lv 3 milikmu bersinar megah! Hadiah +${MAX_LEVEL_FESTIVAL_COINS} 🪙 Koin Festival!`,
        coinsDelta: MAX_LEVEL_FESTIVAL_COINS,
        lapsAwardedOnMove,
        flightFromIndex: extraMeta?.flightFromIndex,
        flightToIndex: extraMeta?.flightToIndex,
        surpriseCard: extraMeta?.surpriseCard,
      },
    };
  }

  // Unowned (Lv 0) or Own City Upgradeable (Lv 1 -> 2, Lv 2 -> 3)
  const nextLevel = (ownership.level + 1) as 1 | 2 | 3;
  const buildCost = computeBuildCostForLevel(nextLevel, active.hasBuildDiscount);
  const canAfford = active.coins >= buildCost;

  if (canAfford) {
    return {
      players,
      landing: {
        kind: 'city_buildable',
        tileIndex: tile.index,
        tileName: tile.name,
        headline:
          nextLevel === 1
            ? `🏗️ Bangun ${tile.name} (Lv 1)!`
            : `✨ Upgrade ${tile.name} ke Lv ${nextLevel}!`,
        detail: active.hasBuildDiscount
          ? `Voucher Diskon 50% aktif! Bangun cukup ${buildCost} 🪙 untuk meraih +${LANDMARK_SCORE_VALUES[nextLevel] - LANDMARK_SCORE_VALUES[ownership.level]} skor monumen.`
          : `Gunakan ${buildCost} 🪙 untuk membangun ${tile.landmarkLabel ?? tile.name} (+${LANDMARK_SCORE_VALUES[nextLevel] - LANDMARK_SCORE_VALUES[ownership.level]} skor).`,
        coinsDelta: 0,
        buildCost,
        nextLevel,
        discountApplied: active.hasBuildDiscount,
        lapsAwardedOnMove,
        flightFromIndex: extraMeta?.flightFromIndex,
        flightToIndex: extraMeta?.flightToIndex,
        surpriseCard: extraMeta?.surpriseCard,
      },
    };
  }

  const missingCoins = Math.max(1, buildCost - active.coins);
  return {
    players,
    landing: {
      kind: 'city_insufficient_coins',
      tileIndex: tile.index,
      tileName: tile.name,
      headline: `📍 Singgah di ${tile.name}`,
      detail: `Butuh ${missingCoins} 🪙 lagi untuk bangun Lv ${nextLevel} (${buildCost} 🪙). Simpan koinmu untuk putaran berikutnya!`,
      coinsDelta: 0,
      buildCost,
      nextLevel,
      discountApplied: active.hasBuildDiscount,
      lapsAwardedOnMove,
      flightFromIndex: extraMeta?.flightFromIndex,
      flightToIndex: extraMeta?.flightToIndex,
      surpriseCard: extraMeta?.surpriseCard,
    },
  };
}

/**
 * Executes the dice roll, moves active pawn around the 16-tile perimeter (`mod 16`),
 * awards START lap bonus when crossed, and computes landing action.
 */
export function executeMonopolyRoll(state: MonopolyGameState): {
  nextState: MonopolyGameState;
  dice: MonopolyDiceOutcome;
  pathIndices: number[];
  fromTileIndex: number;
} {
  const activePlayer = getActiveMonopolyPlayer(state);
  if (state.phase !== 'ready_to_roll' || state.paused || !state.lastAnswer) {
    const fallbackDice: MonopolyDiceOutcome = state.lastDice ?? {
      diceValues: [1],
      totalSteps: 1,
      isDoubleDice: false,
      isSmallStep: false,
      seedUsed: 'noop',
    };
    return {
      nextState: state,
      dice: fallbackDice,
      pathIndices: [],
      fromTileIndex: activePlayer.tileIndex,
    };
  }

  const dice = rollMonopolyDice({
    roomSeed: state.config.roomSeed,
    roundIndex: state.turnNumber,
    playerId: activePlayer.id,
    answerCorrect: state.lastAnswer.isCorrect,
    streakAfterAnswer: activePlayer.streak,
    rollNonce: state.rollNonce,
  });

  const fromTileIndex = activePlayer.tileIndex;
  const move = advanceBoardPosition(fromTileIndex, dice.totalSteps);

  const playersMoved = state.players.map((p, idx) => {
    if (idx !== state.activePlayerIndex) return p;
    return {
      ...p,
      tileIndex: move.nextIndex,
      lapsCompleted: p.lapsCompleted + move.lapsPassed,
      coins: p.coins + move.lapsPassed * START_LAP_COIN_BONUS,
    };
  });

  const resolved = resolveLandingForTile(
    state,
    playersMoved,
    move.nextIndex,
    move.lapsPassed,
  );

  // If surprise card caused advance_3, extend hop path nicely for canvas animation
  const fullPath = [...move.pathIndices];
  if (
    resolved.landing.surpriseCard?.id === 'advance_3' &&
    resolved.landing.tileIndex !== move.nextIndex
  ) {
    const bonusPath = advanceBoardPosition(move.nextIndex, 3).pathIndices;
    fullPath.push(...bonusPath);
  }

  return {
    nextState: {
      ...state,
      players: resolved.players,
      phase: 'tile_action',
      lastDice: dice,
      lastLanding: resolved.landing,
      rollNonce: state.rollNonce + 1,
    },
    dice,
    pathIndices: fullPath,
    fromTileIndex,
  };
}

/**
 * Builds or upgrades the monument on the landed city tile and checks Regional Set bonus (+300).
 */
export function executeBuildMonument(
  state: MonopolyGameState,
  nowMs: number = Date.now(),
): {nextState: MonopolyGameState; builtLevel: 1 | 2 | 3 | null; completedRegion: MonopolyRegionId | null} {
  if (
    state.phase !== 'tile_action' ||
    state.paused ||
    !state.lastLanding ||
    state.lastLanding.kind !== 'city_buildable'
  ) {
    return {nextState: state, builtLevel: null, completedRegion: null};
  }

  const landing = state.lastLanding;
  const active = getActiveMonopolyPlayer(state);
  const cost = landing.buildCost ?? 0;
  const nextLevel = landing.nextLevel ?? 1;

  if (active.coins < cost) {
    return {nextState: state, builtLevel: null, completedRegion: null};
  }

  const nextCities: Record<number, MonopolyCityOwnership> = {
    ...state.cities,
    [landing.tileIndex]: {
      tileIndex: landing.tileIndex,
      ownerId: active.id,
      level: nextLevel,
    },
  };

  const tile = getTileByIndex(landing.tileIndex, state.config.boardTheme);
  let newlyCompletedRegion: MonopolyRegionId | null = null;
  if (tile.regionId && !active.completedRegions.includes(tile.regionId)) {
    const regionTiles = REGION_CITY_INDICES[tile.regionId];
    const ownsAll = regionTiles.every(
      (idx) => nextCities[idx]?.ownerId === active.id && nextCities[idx].level >= 1,
    );
    if (ownsAll) {
      newlyCompletedRegion = tile.regionId;
    }
  }

  const nextPlayers = state.players.map((p, idx) => {
    if (idx !== state.activePlayerIndex) return p;
    return {
      ...p,
      coins: Math.max(0, p.coins - cost),
      hasBuildDiscount: landing.discountApplied ? false : p.hasBuildDiscount,
      completedRegions: newlyCompletedRegion
        ? [...p.completedRegions, newlyCompletedRegion]
        : p.completedRegions,
    };
  });

  const updatedState: MonopolyGameState = {
    ...state,
    players: nextPlayers,
    cities: nextCities,
    lastLanding: {
      ...landing,
      regionBonusAwarded: newlyCompletedRegion ?? undefined,
    },
  };

  return {
    nextState: advanceToNextMonopolyTurn(updatedState, nowMs),
    builtLevel: nextLevel,
    completedRegion: newlyCompletedRegion,
  };
}

/**
 * Advances to the next question & rotates team turn, or finishes the tour when all questions are done.
 */
export function advanceToNextMonopolyTurn(
  state: MonopolyGameState,
  nowMs: number = Date.now(),
): MonopolyGameState {
  if (state.phase === 'finished') return state;
  const nextQuestionIdx = state.currentQuestionIndex + 1;

  if (nextQuestionIdx >= state.questions.length) {
    return {
      ...state,
      phase: 'finished',
      finishedAtMs: nowMs,
      paused: false,
      pausedAtMs: null,
    };
  }

  const nextPlayerIdx = (state.activePlayerIndex + 1) % state.players.length;
  return {
    ...state,
    currentQuestionIndex: nextQuestionIdx,
    turnNumber: state.turnNumber + 1,
    activePlayerIndex: nextPlayerIdx,
    phase: 'question',
    lastAnswer: null,
    lastDice: null,
    lastLanding: null,
  };
}

export function togglePauseMonopoly(
  state: MonopolyGameState,
  nowMs: number = Date.now(),
): MonopolyGameState {
  if (state.phase === 'finished') return state;
  if (!state.paused) {
    return {
      ...state,
      paused: true,
      pausedAtMs: nowMs,
    };
  }
  const extraPaused =
    state.pausedAtMs !== null ? Math.max(0, nowMs - state.pausedAtMs) : 0;
  return {
    ...state,
    paused: false,
    pausedAtMs: null,
    accumulatedPausedMs: state.accumulatedPausedMs + extraPaused,
  };
}

export function computeMonopolyElapsedSeconds(
  state: MonopolyGameState,
  nowMs: number = Date.now(),
): number {
  const effectiveEnd =
    state.finishedAtMs ??
    (state.paused && state.pausedAtMs !== null ? state.pausedAtMs : nowMs);
  const elapsedMs = Math.max(
    0,
    effectiveEnd - state.startedAtMs - state.accumulatedPausedMs,
  );
  return Math.round(elapsedMs / 1000);
}

/**
 * Official Score Formula:
 * (Poin Jawaban Soal) + (Nilai Monumen: Lv1=150, Lv2=350, Lv3=700)
 * + (Bonus Set Wilayah +300) + (Putaran Start x 250) + (Sisa Koin x 0.5)
 */
export function calculatePlayerTotalScore(
  player: MonopolyPlayerState,
  cities: Record<number, MonopolyCityOwnership>,
): {
  totalScore: number;
  landmarksCount: number;
  monumentLevels: number;
} {
  let landmarkScore = 0;
  let landmarksCount = 0;
  let monumentLevels = 0;

  for (const city of Object.values(cities)) {
    if (city.ownerId === player.id && city.level > 0) {
      landmarksCount += 1;
      monumentLevels += city.level;
      landmarkScore += LANDMARK_SCORE_VALUES[city.level];
    }
  }

  const regionScore = player.completedRegions.length * REGION_SET_SCORE_BONUS;
  const lapScore = player.lapsCompleted * START_LAP_SCORE_VALUE;
  const coinScore = Math.round(player.coins * 0.5);

  return {
    totalScore:
      player.answerPoints + landmarkScore + regionScore + lapScore + coinScore,
    landmarksCount,
    monumentLevels,
  };
}

/**
 * Official Star Rating Formula (75% learning accuracy + 25% city building progress):
 * >= 78% -> 3 Stars, >= 50% -> 2 Stars, < 50% -> 1 Star (minimum 1 appreciative star).
 */
export function calculateMonopolyStars(params: {
  correctFirstTry: number;
  totalQuestions: number;
  monumentLevelsBuilt: number;
}): 1 | 2 | 3 {
  const safeTotal = Math.max(1, params.totalQuestions);
  const accuracyRatio = Math.min(
    1,
    Math.max(0, params.correctFirstTry / safeTotal),
  );
  // Target 1 landmark level per question (capped at 12) for full 25% building mastery
  const targetLevels = Math.max(1, Math.min(safeTotal, 12));
  const buildRatio = Math.min(
    1,
    Math.max(0, params.monumentLevelsBuilt / targetLevels),
  );

  const combined = accuracyRatio * 0.75 + buildRatio * 0.25;
  if (combined >= 0.78) return 3;
  if (combined >= 0.5) return 2;
  return 1;
}

export function computeMonopolySummary(
  state: MonopolyGameState,
): MonopolySummary {
  const rankedPlayers = state.players
    .map((player) => {
      const stats = calculatePlayerTotalScore(player, state.cities);
      return {
        player,
        totalScore: stats.totalScore,
        landmarksCount: stats.landmarksCount,
        monumentLevels: stats.monumentLevels,
      };
    })
    .sort((a, b) => b.totalScore - a.totalScore);

  const correctFirstTry = state.players.reduce(
    (sum, p) => sum + p.correctFirstTry,
    0,
  );
  const wrongAttempts = state.players.reduce(
    (sum, p) => sum + p.wrongAttempts,
    0,
  );
  const bestStreak = state.players.reduce(
    (best, p) => Math.max(best, p.bestStreak),
    0,
  );
  const totalLandmarksBuilt = rankedPlayers.reduce(
    (sum, r) => sum + r.landmarksCount,
    0,
  );
  const totalMonumentLevels = rankedPlayers.reduce(
    (sum, r) => sum + r.monumentLevels,
    0,
  );
  const totalLapsCompleted = state.players.reduce(
    (sum, p) => sum + p.lapsCompleted,
    0,
  );

  const primaryScore = rankedPlayers[0]?.totalScore ?? 0;
  const stars = calculateMonopolyStars({
    correctFirstTry,
    totalQuestions: state.questions.length,
    monumentLevelsBuilt: totalMonumentLevels,
  });

  const regionLabels = getRegionLabelsForTheme(state.config.boardTheme);
  const builtMonuments: MonopolySummary['builtMonuments'] = [];
  for (const city of Object.values(state.cities)) {
    if (!city.ownerId || city.level <= 0) continue;
    const tile = getTileByIndex(city.tileIndex, state.config.boardTheme);
    const owner = state.players.find((p) => p.id === city.ownerId);
    const pawn = PAWN_MASCOTS.find((m) => m.id === owner?.pawnId);
    builtMonuments.push({
      tileIndex: city.tileIndex,
      tileName: tile.name,
      landmarkLabel: tile.landmarkLabel ?? tile.name,
      regionName: tile.regionId
        ? regionLabels[tile.regionId]
        : state.config.boardTheme === 'planet'
          ? 'Koloni Planet'
          : state.config.boardTheme === 'wildlife'
            ? 'Kerajaan Satwa'
            : 'Nusantara',
      regionColorHex: tile.regionColorHex,
      level: city.level as 1 | 2 | 3,
      ownerName: owner?.name ?? 'Penjelajah',
      ownerEmoji: pawn?.emoji ?? '🏝️',
    });
  }
  builtMonuments.sort((a, b) => b.level - a.level || a.tileIndex - b.tileIndex);

  return {
    totalQuestions: state.questions.length,
    correctFirstTry,
    wrongAttempts,
    bestStreak,
    totalLandmarksBuilt,
    totalMonumentLevels,
    totalLapsCompleted,
    primaryScore,
    stars,
    rankedPlayers,
    builtMonuments,
  };
}

export function buildMonopolySessionScorePayload(params: {
  state: MonopolyGameState;
  pack: QuestionPackRecord;
  deviceClass: MonopolyDeviceClass;
  nowMs?: number;
}): MonopolySessionScorePayload {
  const nowMs = params.nowMs ?? Date.now();
  const summary = computeMonopolySummary(params.state);
  const duration = computeMonopolyElapsedSeconds(params.state, nowMs);

  const first = summary.rankedPlayers[0];
  const second = summary.rankedPlayers[1];
  let winner: SessionWinnerSide = 'left';
  if (second) {
    if (first.totalScore === second.totalScore) {
      winner = 'draw';
    } else {
      winner = 'left';
    }
  }

  return {
    id: `monopoly_${nowMs}_${Math.floor(Math.random() * 10000)}`,
    game_id: MONOPOLY_GAME_ID,
    package_id: params.pack.id,
    grade: params.pack.kelas || params.pack.level,
    phase: params.pack.phase,
    subject: params.pack.subject,
    team_names: [
      first?.player.name ?? 'Penjelajah',
      second?.player.name ?? 'Target Nusantara',
    ],
    team_size: params.state.players.length,
    target_steps: summary.totalQuestions,
    turn_mode: params.state.config.playMode,
    correct_count: summary.correctFirstTry,
    incorrect_count: summary.wrongAttempts,
    timeout_count: 0,
    final_position: summary.primaryScore,
    winner,
    duration,
    completed_at: nowMs,
    synced: false,
    // Extended Game 18 Analytics Fields
    device_class: params.deviceClass,
    game_mode: params.state.config.playMode,
    board_theme: params.state.config.boardTheme,
    total_items: summary.totalQuestions,
    score: summary.primaryScore,
    stars: summary.stars,
    correct_first_try: summary.correctFirstTry,
    wrong_attempts: summary.wrongAttempts,
    best_streak: summary.bestStreak,
    landmarks_built: summary.totalLandmarksBuilt,
    laps_completed: summary.totalLapsCompleted,
  };
}
