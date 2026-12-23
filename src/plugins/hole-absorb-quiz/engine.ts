import {
  getBotProfile,
  isMultiSelectMcq,
  recordToUniversalItem,
  type BooleanItem,
  type BotDecision,
  type BotDifficulty,
  type BotProfile,
  type EducationPhase,
  type GroupItem,
  type PilihanGandaItem,
  type PlayMode,
  type QuestionItemRecord,
  type QuestionPackRecord,
  type QuestionType,
  type SessionScoreRecord,
  type SessionWinnerSide,
} from '../../sdk';
import {
  WORLD_CENTER,
  WORLD_SIZE,
  generateInitialCityObjects,
  generateMudPuddles,
  spawnOffCameraObjects,
  type CityObjectKind,
  type HoleMapTheme,
  type HoleRingSkin,
  type HoleTierLevel,
  type MudPuddleHazard,
  type WorldCityObject,
} from './cityObjects';

export const HOLE_GAME_ID = 'hole_absorb_quiz' as const;
export const HOLE_SUPPORTED_PHASES: readonly EducationPhase[] = [
  'A',
  'B',
  'C',
  'D',
  'E',
  'F',
] as const;
export const HOLE_SUPPORTED_TYPES: readonly QuestionType[] = [
  'pilihan_ganda',
  'boolean',
  'group',
] as const;
export const HOLE_SUPPORTED_PLAY_MODES: readonly PlayMode[] = [
  'solo',
  'vs_bot',
  'local_teams',
] as const;

export type HoleDeviceClass = 'phone' | 'tablet' | 'desktop' | 'ifp';
export type HolePhase = 'lobby' | 'question' | 'action' | 'wave_clear' | 'finished';

export interface HoleTierSpec {
  tier: HoleTierLevel;
  label: string;
  minMass: number;
  baseMeters: number;
  baseRadiusPx: number;
  targetZoom: number;
  maxSpeedPxPerSec: number;
  bannerText: string;
  unlockSummary: string;
}

export const HOLE_TIERS: readonly HoleTierSpec[] = [
  {
    tier: 1,
    label: 'Mini',
    minMass: 0,
    baseMeters: 22,
    baseRadiusPx: 26,
    targetZoom: 1.55,
    maxSpeedPxPerSec: 265,
    bannerText: 'Lubang Mini Siap Beraksi!',
    unlockSummary: 'Koin, Apel, Kerucut & Sepeda',
  },
  {
    tier: 2,
    label: 'Sedang',
    minMass: 18,
    baseMeters: 42,
    baseRadiusPx: 44,
    targetZoom: 1.2,
    maxSpeedPxPerSec: 300,
    bannerText: '🔥 TIER 2! SEKARANG BISA TELAN MOBIL & POHON!',
    unlockSummary: 'Bangku, Kios Jus, Mobil Mini & Palem',
  },
  {
    tier: 3,
    label: 'Besar',
    minMass: 68,
    baseMeters: 75,
    baseRadiusPx: 68,
    targetZoom: 0.9,
    maxSpeedPxPerSec: 345,
    bannerText: '🔥 TIER 3! SEKARANG BISA TELAN BUS & RUMAH!',
    unlockSummary: 'Bus Sekolah, Truk Pemadam & Rumah Tingkat',
  },
  {
    tier: 4,
    label: 'Raksasa',
    minMass: 175,
    baseMeters: 120,
    baseRadiusPx: 102,
    targetZoom: 0.65,
    maxSpeedPxPerSec: 395,
    bannerText: '👑 TIER 4 RAKSASA! TELAN GEDUNG & UFO!',
    unlockSummary: 'Gedung Pencakar Langit, Bianglala & UFO',
  },
] as const;

export const SWALLOW_DURATION_MS = 260;
export const MAX_DT_SECONDS = 0.05;
export const MUD_SLOW_DURATION_SEC = 1.0;
export const MUD_RETRIGGER_COOLDOWN_SEC = 1.9;
export const MUD_SPEED_MULTIPLIER = 0.55;

export interface HoleTeamPreset {
  id: string;
  name: string;
  accentHex: string;
  badgeBgHex: string;
  emoji: string;
}

export const DEFAULT_TEAM_PRESETS: readonly HoleTeamPreset[] = [
  {
    id: 'team_1',
    name: 'Regu Merah',
    accentHex: '#DC2626',
    badgeBgHex: '#FEF2F2',
    emoji: '🔴',
  },
  {
    id: 'team_2',
    name: 'Regu Biru',
    accentHex: '#1D4ED8',
    badgeBgHex: '#EFF6FF',
    emoji: '🔵',
  },
  {
    id: 'team_3',
    name: 'Regu Hijau',
    accentHex: '#15803D',
    badgeBgHex: '#F0FDF4',
    emoji: '🟢',
  },
  {
    id: 'team_4',
    name: 'Regu Emas',
    accentHex: '#B45309',
    badgeBgHex: '#FFFBEB',
    emoji: '🟡',
  },
] as const;

export interface HoleTeamEntry {
  id: string;
  name: string;
  accentHex: string;
  badgeBgHex: string;
  emoji: string;
  questionPoints: number;
  swallowedObjectScore: number;
  objectsSwallowed: number;
  wavesPlayed: number;
}

export interface HoleQuestionOption {
  id: string;
  label: string;
  text: string;
}

export interface HoleQuestion {
  id: string;
  sourceType: 'pilihan_ganda' | 'boolean' | 'group';
  prompt: string;
  visualType?: 'none' | 'emoji' | 'svg' | 'url';
  visualContent?: string;
  audioType?: 'none' | 'tts' | 'blob' | 'url';
  audioContent?: string;
  enableTts?: boolean;
  pembahasan?: string;
  options: HoleQuestionOption[];
  isMultiSelect: boolean;
  correctOptionIds: string[];
}

export interface HoleWavePlan {
  waveIndex: number; // 0-based
  questionIndices: number[];
}

export interface HoleQuizConfig {
  playMode: PlayMode;
  mapTheme: HoleMapTheme;
  holeSkin: HoleRingSkin;
  enableMudPuddles: boolean;
  botDifficulty: BotDifficulty;
  teamCount: 2 | 3 | 4;
  teamNames?: string[];
  seed: number;
}

export const DEFAULT_HOLE_CONFIG: HoleQuizConfig = {
  playMode: 'solo',
  mapTheme: 'sunny_city',
  holeSkin: 'plasma_blue',
  enableMudPuddles: false,
  botDifficulty: 'medium',
  teamCount: 2,
  seed: 202619,
};

export interface SwallowingObjectAnim {
  id: string;
  kind: CityObjectKind;
  tier: HoleTierLevel;
  startX: number;
  startY: number;
  radiusPx: number;
  rotation: number;
  variant: number;
  elapsedMs: number;
  durationMs: number;
}

export interface HoleScorePopupEvent {
  id: string;
  x: number;
  y: number;
  text: string;
  tier: HoleTierLevel;
  ageMs: number;
  durationMs: number;
  isBot?: boolean;
}

export interface HolePlayerBody {
  x: number;
  y: number;
  vx: number;
  vy: number;
  mass: number;
  tier: HoleTierLevel;
  radiusPx: number;
  sizeMeters: number;
  swallowPulse: number; // 0..1 bounce pulse (+4% radius)
  bumpShake: number; // 0..1 gentle bounce feedback when hitting larger object or Bot
  magnetRemainingSec: number;
  mudSlowRemainingSec: number;
  mudCooldownSec: number;
  waypoint: {x: number; y: number} | null;
}

export interface HoleBotRivalState {
  profile: BotProfile;
  hole: HolePlayerBody;
  swallowing: SwallowingObjectAnim[];
  questionPoints: number;
  swallowedObjectScore: number;
  objectsSwallowed: number;
  maxTierReached: HoleTierLevel;
  lastStatusText: string;
  pendingGrowthMass: number;
}

export interface HoleCameraState {
  x: number;
  y: number;
  zoom: number;
  targetZoom: number;
}

export interface HoleInputVector {
  /** Normalized directional input (-1..1) from Floating Joystick, D-Pad, or Keyboard */
  moveX: number;
  moveY: number;
  /** Optional new Tap-to-Glide world destination */
  newWaypoint?: {x: number; y: number} | null;
}

export interface HoleActionStepEvents {
  swallowedCount: number;
  swallowedScore: number;
  highestSwallowedTier: HoleTierLevel | 0;
  leveledUpToTier: HoleTierLevel | null;
  bumpedLargeObject: boolean;
  bumpedBotHole: boolean;
  hitMudPuddle: boolean;
  waveEnded: boolean;
}

export interface HoleCompassHint {
  visible: boolean;
  angleRad: number;
  distancePx: number;
  targetX: number;
  targetY: number;
}

export interface HoleAnswerOutcome {
  isCorrect: boolean;
  isFirstTry: boolean;
  pointsAwarded: number;
  comboBonusAwarded: number;
  growthMassAwarded: number;
  actionTimeAddedSec: number;
  magnetAddedSec: number;
  pembahasan?: string;
}

export interface HoleGameState {
  phase: HolePhase;
  config: HoleQuizConfig;
  questions: HoleQuestion[];
  waves: HoleWavePlan[];
  currentWaveIndex: number;
  currentWaveQuestionSlot: number;
  currentQuestionAttempts: number;
  /** Accumulated reward for the upcoming action phase from all questions in this wave */
  pendingActionSeconds: number;
  pendingMagnetSeconds: number;
  pendingGrowthMass: number;

  // Action Phase live state
  actionRemainingSec: number;
  actionDurationSec: number;
  hole: HolePlayerBody;
  bot: HoleBotRivalState | null;
  teams: HoleTeamEntry[];
  activeTeamIndex: number;
  camera: HoleCameraState;
  worldObjects: WorldCityObject[];
  mudPuddles: MudPuddleHazard[];
  swallowing: SwallowingObjectAnim[];
  scorePopups: HoleScorePopupEvent[];
  compassHint: HoleCompassHint;
  tierBannerText: string | null;
  tierBannerRemainingMs: number;
  respawnNonce: number;

  // Cumulative Session Metrics (NEVER reset across waves!)
  questionPoints: number;
  comboBonus: number;
  swallowedObjectScore: number;
  objectsSwallowed: number;
  swallowedByTier: Record<HoleTierLevel, number>;
  correctFirstTry: number;
  wrongAttempts: number;
  currentStreak: number;
  bestStreak: number;
  maxTierReached: HoleTierLevel;
  startedAtMs: number;
  pausedAccumulatedMs: number;
  pausedAtMs: number | null;
  isPaused: boolean;
}

export interface HoleResultSummary {
  totalItems: number;
  correctFirstTry: number;
  wrongAttempts: number;
  bestStreak: number;
  questionPoints: number;
  comboBonus: number;
  swallowedObjectScore: number;
  objectsSwallowed: number;
  swallowedByTier: Record<HoleTierLevel, number>;
  maxHoleTier: HoleTierLevel;
  targetTier: HoleTierLevel;
  finalHoleSizeMeters: number;
  sizeBonusScore: number;
  totalScore: number;
  stars: 1 | 2 | 3;
  accuracyRatio: number;
  combinedRatio: number;
  botTotalScore: number | null;
  botObjectsSwallowed: number | null;
  botFinalSizeMeters: number | null;
  rankedTeams: HoleTeamEntry[];
  winner: SessionWinnerSide;
}

export interface HoleSessionScorePayload extends SessionScoreRecord {
  device_class: HoleDeviceClass;
  game_mode: PlayMode;
  map_theme: HoleMapTheme;
  hole_skin: HoleRingSkin;
  total_items: number;
  score: number;
  stars: 1 | 2 | 3;
  correct_first_try: number;
  wrong_attempts: number;
  best_streak: number;
  objects_swallowed: number;
  max_hole_tier: HoleTierLevel;
  final_hole_size: number;
}

const OPTION_LABELS = ['A', 'B', 'C', 'D', 'E', 'F'];

const BOT_AGILITY_FACTOR: Record<BotDifficulty, number> = {
  easy: 0.68,
  medium: 0.84,
  hard: 0.96,
};

export function classifyHoleDevice(viewportWidth: number): HoleDeviceClass {
  if (viewportWidth < 640) return 'phone';
  if (viewportWidth < 1024) return 'tablet';
  if (viewportWidth < 1440) return 'desktop';
  return 'ifp';
}

export function getTierSpec(tier: HoleTierLevel): HoleTierSpec {
  return HOLE_TIERS[tier - 1] ?? HOLE_TIERS[0];
}

export function resolveTierForMass(mass: number): HoleTierLevel {
  let resolved: HoleTierLevel = 1;
  for (const spec of HOLE_TIERS) {
    if (mass >= spec.minMass) {
      resolved = spec.tier;
    }
  }
  return resolved;
}

export function computeHoleMetricsFromMass(mass: number): {
  tier: HoleTierLevel;
  radiusPx: number;
  sizeMeters: number;
  targetZoom: number;
  progressToNextTier: number;
  nextTierMass: number | null;
} {
  const safeMass = Math.max(0, mass);
  const tier = resolveTierForMass(safeMass);
  const spec = getTierSpec(tier);
  const nextSpec = tier < 4 ? getTierSpec((tier + 1) as HoleTierLevel) : null;

  if (!nextSpec) {
    const extraMass = safeMass - spec.minMass;
    const sizeMeters = Math.round(spec.baseMeters + Math.min(160, extraMass * 0.42));
    const radiusPx = Math.min(156, spec.baseRadiusPx + Math.min(54, extraMass * 0.16));
    return {
      tier,
      radiusPx,
      sizeMeters,
      targetZoom: spec.targetZoom,
      progressToNextTier: 1,
      nextTierMass: null,
    };
  }

  const span = Math.max(1, nextSpec.minMass - spec.minMass);
  const ratio = Math.max(0, Math.min(1, (safeMass - spec.minMass) / span));
  const sizeMeters = Math.round(
    spec.baseMeters + (nextSpec.baseMeters - spec.baseMeters - 1) * ratio,
  );
  const radiusPx =
    spec.baseRadiusPx + (nextSpec.baseRadiusPx - spec.baseRadiusPx) * ratio * 0.88;

  return {
    tier,
    radiusPx,
    sizeMeters,
    targetZoom: spec.targetZoom,
    progressToNextTier: ratio,
    nextTierMass: nextSpec.minMass,
  };
}

export function computePlayerTotalScore(state: HoleGameState): number {
  return (
    state.questionPoints +
    state.comboBonus +
    state.swallowedObjectScore +
    Math.round(state.hole.sizeMeters * 5)
  );
}

export function computeBotTotalScore(bot: HoleBotRivalState | null): number {
  if (!bot) return 0;
  return (
    bot.questionPoints +
    bot.swallowedObjectScore +
    Math.round(bot.hole.sizeMeters * 5)
  );
}

export function computeTeamTotalScore(team: HoleTeamEntry): number {
  return team.questionPoints + team.swallowedObjectScore;
}

/**
 * Adapts SapaDidik universal question records (`pilihan_ganda`, `boolean`, `group`)
 * into playable Hole Absorb Quiz questions.
 */
export function extractHoleQuestions(
  records: readonly QuestionItemRecord[],
): HoleQuestion[] {
  const result: HoleQuestion[] = [];

  for (const record of records) {
    const universal = recordToUniversalItem(record);
    if (!universal) continue;

    if (universal.tipe === 'pilihan_ganda') {
      const item = universal as PilihanGandaItem;
      const cleanOptions = item.opsi
        .map((text, idx) => ({
          id: `opt_${idx}`,
          label: OPTION_LABELS[idx] ?? String(idx + 1),
          text: String(text ?? '').trim(),
        }))
        .filter((o) => o.text.length > 0);

      if (cleanOptions.length < 2) continue;

      const multi = isMultiSelectMcq(item);
      const targetKeys =
        multi && Array.isArray(item.kunci_ganda) && item.kunci_ganda.length >= 2
          ? item.kunci_ganda.map((k) => k.trim().toLowerCase())
          : [String(item.kunci ?? '').trim().toLowerCase()];

      const correctOptionIds = cleanOptions
        .filter((opt) => targetKeys.includes(opt.text.toLowerCase()))
        .map((opt) => opt.id);

      if (correctOptionIds.length === 0) continue;

      result.push({
        id: record.id,
        sourceType: 'pilihan_ganda',
        prompt: item.pertanyaan || record.prompt,
        visualType: record.visualType ?? item.visual_type,
        visualContent: record.visualContent ?? item.visual_content,
        audioType: record.audioType ?? item.audio_type,
        audioContent: record.audioContent ?? item.audio_content,
        enableTts: record.enableTts ?? item.enable_tts,
        pembahasan: record.pembahasan ?? item.pembahasan,
        options: cleanOptions,
        isMultiSelect: multi && correctOptionIds.length > 1,
        correctOptionIds,
      });
      continue;
    }

    if (universal.tipe === 'boolean') {
      const item = universal as BooleanItem;
      const trueLabel = (item.label_benar ?? 'Benar').trim() || 'Benar';
      const falseLabel = (item.label_salah ?? 'Salah').trim() || 'Salah';
      const keyNorm = String(item.kunci ?? '').trim().toLowerCase();
      const isTrueCorrect =
        keyNorm === trueLabel.toLowerCase() ||
        keyNorm === 'benar' ||
        keyNorm === 'true';

      result.push({
        id: record.id,
        sourceType: 'boolean',
        prompt: item.pertanyaan || record.prompt,
        visualType: record.visualType ?? item.visual_type,
        visualContent: record.visualContent ?? item.visual_content,
        audioType: record.audioType ?? item.audio_type,
        audioContent: record.audioContent ?? item.audio_content,
        enableTts: record.enableTts ?? item.enable_tts,
        pembahasan: record.pembahasan ?? item.pembahasan,
        options: [
          {id: 'bool_true', label: 'A', text: trueLabel},
          {id: 'bool_false', label: 'B', text: falseLabel},
        ],
        isMultiSelect: false,
        correctOptionIds: [isTrueCorrect ? 'bool_true' : 'bool_false'],
      });
      continue;
    }

    if (universal.tipe === 'group') {
      const item = universal as GroupItem;
      const categories = item.kategori
        .map((c) => c.trim())
        .filter((c) => c.length > 0);
      if (categories.length < 2 || item.item_kategori.length === 0) continue;

      const cappedEntries = item.item_kategori.slice(0, 3);
      cappedEntries.forEach((entry, idx) => {
        const catIdx = categories.findIndex(
          (cat) => cat.toLowerCase() === entry.kategori.trim().toLowerCase(),
        );
        if (catIdx < 0) return;
        const options = categories.map((cat, cIdx) => ({
          id: `grp_${cIdx}`,
          label: OPTION_LABELS[cIdx] ?? String(cIdx + 1),
          text: cat,
        }));
        result.push({
          id: `${record.id}_g${idx}`,
          sourceType: 'group',
          prompt: `${item.pertanyaan || record.prompt}\nTermasuk kelompok manakah "${entry.teks}"?`,
          visualType: record.visualType ?? item.visual_type,
          visualContent: record.visualContent ?? item.visual_content,
          audioType: record.audioType ?? item.audio_type,
          audioContent: record.audioContent ?? item.audio_content,
          enableTts: record.enableTts ?? item.enable_tts,
          pembahasan: record.pembahasan ?? item.pembahasan,
          options,
          isMultiSelect: false,
          correctOptionIds: [options[catIdx].id],
        });
      });
    }
  }

  return result;
}

/**
 * Splits N questions into 3–5 balanced waves (1–3 questions per wave).
 * In `local_teams` mode, ensures at least `minWaves` waves whenever enough questions exist
 * so every classroom team gets fair turns!
 */
export function buildWavePlan(
  totalQuestions: number,
  minWaves = 1,
): HoleWavePlan[] {
  const safeTotal = Math.max(0, Math.floor(totalQuestions));
  if (safeTotal === 0) return [];

  let waveCount: number;
  if (safeTotal <= 2) {
    waveCount = safeTotal;
  } else if (safeTotal <= 5) {
    waveCount = Math.max(3, Math.min(safeTotal, minWaves));
  } else if (safeTotal <= 10) {
    waveCount = Math.max(4, Math.min(safeTotal, minWaves));
  } else {
    waveCount = 5;
  }
  waveCount = Math.min(5, Math.max(1, Math.min(safeTotal, waveCount)));

  const waves: HoleWavePlan[] = [];
  const basePerWave = Math.floor(safeTotal / waveCount);
  const remainder = safeTotal % waveCount;
  let cursor = 0;

  for (let w = 0; w < waveCount; w++) {
    const count = Math.min(3, basePerWave + (w < remainder ? 1 : 0));
    const indices: number[] = [];
    for (let i = 0; i < count && cursor < safeTotal; i++) {
      indices.push(cursor++);
    }
    if (indices.length > 0) {
      waves.push({waveIndex: w, questionIndices: indices});
    }
  }

  return waves;
}

function makeInitialHoleBody(x: number, y: number): HolePlayerBody {
  const initialMetrics = computeHoleMetricsFromMass(0);
  return {
    x,
    y,
    vx: 0,
    vy: 0,
    mass: 0,
    tier: initialMetrics.tier,
    radiusPx: initialMetrics.radiusPx,
    sizeMeters: initialMetrics.sizeMeters,
    swallowPulse: 0,
    bumpShake: 0,
    magnetRemainingSec: 0,
    mudSlowRemainingSec: 0,
    mudCooldownSec: 0,
    waypoint: null,
  };
}

function createInitialTeams(config: HoleQuizConfig): HoleTeamEntry[] {
  if (config.playMode !== 'local_teams') return [];
  const count = Math.max(2, Math.min(4, config.teamCount));
  return DEFAULT_TEAM_PRESETS.slice(0, count).map((preset, idx) => {
    const customName = config.teamNames?.[idx]?.trim();
    return {
      id: preset.id,
      name: customName && customName.length > 0 ? customName.slice(0, 18) : preset.name,
      accentHex: preset.accentHex,
      badgeBgHex: preset.badgeBgHex,
      emoji: preset.emoji,
      questionPoints: 0,
      swallowedObjectScore: 0,
      objectsSwallowed: 0,
      wavesPlayed: 0,
    };
  });
}

function createInitialBotRival(config: HoleQuizConfig): HoleBotRivalState | null {
  if (config.playMode !== 'vs_bot') return null;
  const profile = getBotProfile(config.botDifficulty);
  return {
    profile,
    hole: makeInitialHoleBody(WORLD_CENTER + 210, WORLD_CENTER - 160),
    swallowing: [],
    questionPoints: 0,
    swallowedObjectScore: 0,
    objectsSwallowed: 0,
    maxTierReached: 1,
    lastStatusText: `${profile.displayName} siap balapan!`,
    pendingGrowthMass: 0,
  };
}

export function createHoleGameState(params: {
  questions: readonly HoleQuestion[];
  config?: Partial<HoleQuizConfig>;
  nowMs?: number;
  startInLobby?: boolean;
}): HoleGameState {
  const nowMs = params.nowMs ?? Date.now();
  const config: HoleQuizConfig = {
    ...DEFAULT_HOLE_CONFIG,
    ...params.config,
  };
  const minWaves = config.playMode === 'local_teams' ? config.teamCount : 1;
  const waves = buildWavePlan(params.questions.length, minWaves);
  const initialMetrics = computeHoleMetricsFromMass(0);
  const worldObjects = generateInitialCityObjects(config.seed);
  const mudPuddles = config.enableMudPuddles ? generateMudPuddles(config.seed) : [];

  const hole = makeInitialHoleBody(WORLD_CENTER, WORLD_CENTER);
  const bot = createInitialBotRival(config);
  const teams = createInitialTeams(config);

  const state: HoleGameState = {
    phase: params.startInLobby ? 'lobby' : waves.length > 0 ? 'question' : 'finished',
    config,
    questions: [...params.questions],
    waves,
    currentWaveIndex: 0,
    currentWaveQuestionSlot: 0,
    currentQuestionAttempts: 0,
    pendingActionSeconds: 0,
    pendingMagnetSeconds: 0,
    pendingGrowthMass: 0,
    actionRemainingSec: 0,
    actionDurationSec: 0,
    hole,
    bot,
    teams,
    activeTeamIndex: 0,
    camera: {
      x: WORLD_CENTER,
      y: WORLD_CENTER,
      zoom: initialMetrics.targetZoom,
      targetZoom: initialMetrics.targetZoom,
    },
    worldObjects,
    mudPuddles,
    swallowing: [],
    scorePopups: [],
    compassHint: {
      visible: false,
      angleRad: 0,
      distancePx: 0,
      targetX: WORLD_CENTER,
      targetY: WORLD_CENTER,
    },
    tierBannerText: null,
    tierBannerRemainingMs: 0,
    respawnNonce: 1,
    questionPoints: 0,
    comboBonus: 0,
    swallowedObjectScore: 0,
    objectsSwallowed: 0,
    swallowedByTier: {1: 0, 2: 0, 3: 0, 4: 0},
    correctFirstTry: 0,
    wrongAttempts: 0,
    currentStreak: 0,
    bestStreak: 0,
    maxTierReached: 1,
    startedAtMs: nowMs,
    pausedAccumulatedMs: 0,
    pausedAtMs: null,
    isPaused: false,
  };

  state.compassHint = computeNearestSwallowableTarget(state.hole, state.worldObjects);
  return state;
}

export function getActiveHoleQuestion(state: HoleGameState): HoleQuestion | null {
  const wave = state.waves[state.currentWaveIndex];
  if (!wave) return null;
  const qIndex = wave.questionIndices[state.currentWaveQuestionSlot];
  if (qIndex === undefined) return null;
  return state.questions[qIndex] ?? null;
}

export function getActiveHoleTeam(state: HoleGameState): HoleTeamEntry | null {
  if (state.config.playMode !== 'local_teams' || state.teams.length === 0) {
    return null;
  }
  return state.teams[state.activeTeamIndex % state.teams.length] ?? null;
}

export function getTotalScheduledQuestions(state: HoleGameState): number {
  return state.waves.reduce((sum, w) => sum + w.questionIndices.length, 0);
}

export function getCurrentQuestionOrderNumber(state: HoleGameState): number {
  let count = 0;
  for (let i = 0; i < state.currentWaveIndex; i++) {
    count += state.waves[i]?.questionIndices.length ?? 0;
  }
  return count + state.currentWaveQuestionSlot + 1;
}

export function startHoleSessionFromLobby(
  state: HoleGameState,
  nowMs = Date.now(),
): HoleGameState {
  if (state.waves.length === 0) {
    return {...state, phase: 'finished'};
  }
  return {
    ...state,
    phase: 'question',
    startedAtMs: nowMs,
    pausedAccumulatedMs: 0,
    pausedAtMs: null,
    isPaused: false,
  };
}

/**
 * Applies a Bot AI quiz decision from the official SDK (`generateGenericBotDecision` / `scheduleBotDecision`)
 * so the Bot Rival earns realistic quiz points and grows across waves in `vs_bot` mode.
 */
export function applyBotQuestionDecision(
  state: HoleGameState,
  decision: Pick<BotDecision, 'isCorrect' | 'botName'>,
): HoleGameState {
  if (!state.bot) return state;
  const wave = state.waves[state.currentWaveIndex];
  const waveSize = Math.max(1, wave?.questionIndices.length ?? 1);
  const botTier = state.bot.hole.tier;
  const tierGrowthBase =
    botTier === 1 ? 6 : botTier === 2 ? 12 : botTier === 3 ? 20 : 26;

  const addedPoints = decision.isCorrect ? 150 : 0;
  const addedMass = Math.max(
    1,
    Math.round((tierGrowthBase * (decision.isCorrect ? 1.15 : 0.35)) / waveSize),
  );

  return {
    ...state,
    bot: {
      ...state.bot,
      questionPoints: state.bot.questionPoints + addedPoints,
      pendingGrowthMass: state.bot.pendingGrowthMass + addedMass,
      lastStatusText: decision.isCorrect
        ? `${decision.botName} menjawab tepat (+150)`
        : `${decision.botName} kurang tepat (tetap ikut serap)`,
    },
  };
}

export function evaluateHoleQuestionAnswer(
  state: HoleGameState,
  selectedOptionIds: readonly string[],
): {nextState: HoleGameState; outcome: HoleAnswerOutcome} {
  const question = getActiveHoleQuestion(state);
  if (!question) {
    return {
      nextState: state,
      outcome: {
        isCorrect: false,
        isFirstTry: false,
        pointsAwarded: 0,
        comboBonusAwarded: 0,
        growthMassAwarded: 0,
        actionTimeAddedSec: 10,
        magnetAddedSec: 0,
      },
    };
  }

  const normalizedSelected = Array.from(new Set(selectedOptionIds)).sort();
  const normalizedCorrect = [...question.correctOptionIds].sort();
  const isCorrect =
    normalizedSelected.length === normalizedCorrect.length &&
    normalizedSelected.every((id, idx) => id === normalizedCorrect[idx]);

  const isFirstTry = state.currentQuestionAttempts === 0;
  const wave = state.waves[state.currentWaveIndex];
  const waveSize = Math.max(1, wave?.questionIndices.length ?? 1);

  const tierGrowthBase =
    state.hole.tier === 1 ? 6 : state.hole.tier === 2 ? 12 : state.hole.tier === 3 ? 22 : 28;

  if (isCorrect) {
    const pointsAwarded = isFirstTry ? 150 : 80;
    const nextStreak = isFirstTry ? state.currentStreak + 1 : state.currentStreak;
    const comboBonusAwarded =
      isFirstTry && nextStreak >= 2 ? Math.min(4, nextStreak - 1) * 25 : 0;
    const growthMassAwarded = Math.max(
      2,
      Math.round((tierGrowthBase * (isFirstTry ? 1.25 : 0.9)) / waveSize),
    );
    const actionTimeAddedSec = isFirstTry ? 14 : 12;
    const magnetAddedSec = isFirstTry ? 5 : 0;

    // Credit active team in local_teams mode
    const nextTeams =
      state.config.playMode === 'local_teams' && state.teams.length > 0
        ? state.teams.map((t, idx) =>
            idx === state.activeTeamIndex
              ? {
                  ...t,
                  questionPoints: t.questionPoints + pointsAwarded + comboBonusAwarded,
                }
              : t,
          )
        : state.teams;

    const nextState: HoleGameState = {
      ...state,
      teams: nextTeams,
      questionPoints: state.questionPoints + pointsAwarded,
      comboBonus: state.comboBonus + comboBonusAwarded,
      correctFirstTry: state.correctFirstTry + (isFirstTry ? 1 : 0),
      currentStreak: nextStreak,
      bestStreak: Math.max(state.bestStreak, nextStreak),
      pendingActionSeconds: Math.max(state.pendingActionSeconds, actionTimeAddedSec),
      pendingMagnetSeconds: Math.min(8, state.pendingMagnetSeconds + magnetAddedSec),
      pendingGrowthMass: state.pendingGrowthMass + growthMassAwarded,
    };

    return {
      nextState,
      outcome: {
        isCorrect: true,
        isFirstTry,
        pointsAwarded,
        comboBonusAwarded,
        growthMassAwarded,
        actionTimeAddedSec,
        magnetAddedSec,
        pembahasan: question.pembahasan,
      },
    };
  }

  const nextState: HoleGameState = {
    ...state,
    currentQuestionAttempts: state.currentQuestionAttempts + 1,
    wrongAttempts: state.wrongAttempts + 1,
    currentStreak: 0,
    pendingActionSeconds: Math.max(state.pendingActionSeconds, 10),
    pendingGrowthMass:
      state.pendingGrowthMass +
      Math.max(1, Math.round((tierGrowthBase * 0.35) / waveSize)),
  };

  return {
    nextState,
    outcome: {
      isCorrect: false,
      isFirstTry,
      pointsAwarded: 0,
      comboBonusAwarded: 0,
      growthMassAwarded: 0,
      actionTimeAddedSec: 10,
      magnetAddedSec: 0,
      pembahasan: question.pembahasan,
    },
  };
}

export function advanceAfterHoleQuestion(state: HoleGameState): HoleGameState {
  const wave = state.waves[state.currentWaveIndex];
  if (!wave) {
    return {...state, phase: 'finished'};
  }

  const nextSlot = state.currentWaveQuestionSlot + 1;
  if (nextSlot < wave.questionIndices.length) {
    return {
      ...state,
      currentWaveQuestionSlot: nextSlot,
      currentQuestionAttempts: 0,
    };
  }

  // Launch Action Phase: apply persistent wave growth mass (NEVER resets to 0!)
  const prevTier = state.hole.tier;
  const nextMass = state.hole.mass + state.pendingGrowthMass;
  const metrics = computeHoleMetricsFromMass(nextMass);
  const actionDuration = Math.max(10, state.pendingActionSeconds || 12);
  const leveledUp = metrics.tier > prevTier;
  const nextTierSpec = getTierSpec(metrics.tier);

  const nextHole: HolePlayerBody = {
    ...state.hole,
    vx: 0,
    vy: 0,
    waypoint: null,
    mass: nextMass,
    tier: metrics.tier,
    radiusPx: metrics.radiusPx,
    sizeMeters: metrics.sizeMeters,
    magnetRemainingSec: state.pendingMagnetSeconds,
    mudSlowRemainingSec: 0,
    mudCooldownSec: 0,
    swallowPulse: state.pendingGrowthMass > 0 ? 0.85 : 0,
  };

  // Apply accumulated wave growth to Bot Rival as well (in vs_bot mode)
  let nextBot = state.bot;
  if (nextBot) {
    const botMass = nextBot.hole.mass + nextBot.pendingGrowthMass;
    const botMetrics = computeHoleMetricsFromMass(botMass);
    nextBot = {
      ...nextBot,
      pendingGrowthMass: 0,
      maxTierReached: Math.max(
        nextBot.maxTierReached,
        botMetrics.tier,
      ) as HoleTierLevel,
      hole: {
        ...nextBot.hole,
        vx: 0,
        vy: 0,
        mass: botMass,
        tier: botMetrics.tier,
        radiusPx: botMetrics.radiusPx,
        sizeMeters: botMetrics.sizeMeters,
        mudSlowRemainingSec: 0,
        mudCooldownSec: 0,
      },
    };
  }

  // Track wave played by active team
  const nextTeams =
    state.config.playMode === 'local_teams' && state.teams.length > 0
      ? state.teams.map((t, idx) =>
          idx === state.activeTeamIndex
            ? {...t, wavesPlayed: t.wavesPlayed + 1}
            : t,
        )
      : state.teams;

  return {
    ...state,
    phase: 'action',
    currentQuestionAttempts: 0,
    actionDurationSec: actionDuration,
    actionRemainingSec: actionDuration,
    pendingActionSeconds: 0,
    pendingMagnetSeconds: 0,
    pendingGrowthMass: 0,
    hole: nextHole,
    bot: nextBot,
    teams: nextTeams,
    camera: {
      ...state.camera,
      targetZoom: metrics.targetZoom,
    },
    maxTierReached: Math.max(state.maxTierReached, metrics.tier) as HoleTierLevel,
    tierBannerText: leveledUp ? nextTierSpec.bannerText : state.tierBannerText,
    tierBannerRemainingMs: leveledUp ? 2600 : state.tierBannerRemainingMs,
    compassHint: computeNearestSwallowableTarget(nextHole, state.worldObjects),
  };
}

export function canHoleSwallowObject(
  hole: Pick<HolePlayerBody, 'tier' | 'radiusPx'>,
  obj: Pick<WorldCityObject, 'tier' | 'radiusPx'>,
): boolean {
  return obj.tier <= hole.tier;
}

export function computeNearestSwallowableTarget(
  hole: Pick<HolePlayerBody, 'x' | 'y' | 'tier' | 'radiusPx'>,
  objects: readonly WorldCityObject[],
): HoleCompassHint {
  let nearest: WorldCityObject | null = null;
  let nearestDistSq = Number.POSITIVE_INFINITY;

  for (let i = 0; i < objects.length; i++) {
    const obj = objects[i];
    if (!canHoleSwallowObject(hole, obj)) continue;
    const dx = obj.x - hole.x;
    const dy = obj.y - hole.y;
    const distSq = dx * dx + dy * dy;
    if (distSq < nearestDistSq) {
      nearestDistSq = distSq;
      nearest = obj;
    }
  }

  if (!nearest) {
    return {
      visible: false,
      angleRad: 0,
      distancePx: 0,
      targetX: hole.x,
      targetY: hole.y,
    };
  }

  const dist = Math.sqrt(nearestDistSq);
  const localClearThreshold = Math.max(230, hole.radiusPx * 4.4);
  return {
    visible: dist > localClearThreshold,
    angleRad: Math.atan2(nearest.y - hole.y, nearest.x - hole.x),
    distancePx: dist,
    targetX: nearest.x,
    targetY: nearest.y,
  };
}

function clampHoleToWorld(hole: HolePlayerBody): void {
  const wallPad = hole.radiusPx + 18;
  if (hole.x < wallPad) {
    hole.x = wallPad;
    hole.vx = Math.max(0, hole.vx);
  } else if (hole.x > WORLD_SIZE - wallPad) {
    hole.x = WORLD_SIZE - wallPad;
    hole.vx = Math.min(0, hole.vx);
  }
  if (hole.y < wallPad) {
    hole.y = wallPad;
    hole.vy = Math.max(0, hole.vy);
  } else if (hole.y > WORLD_SIZE - wallPad) {
    hole.y = WORLD_SIZE - wallPad;
    hole.vy = Math.min(0, hole.vy);
  }
}

/**
 * Checks optional mud puddle touch: triggers harmless 1.0s slow (`0.55x` speed, 0 penalty).
 */
function checkMudPuddlesForHole(
  hole: HolePlayerBody,
  puddles: readonly MudPuddleHazard[],
  timerDt: number,
): boolean {
  if (hole.mudSlowRemainingSec > 0) {
    hole.mudSlowRemainingSec = Math.max(0, hole.mudSlowRemainingSec - timerDt);
  }
  if (hole.mudCooldownSec > 0) {
    hole.mudCooldownSec = Math.max(0, hole.mudCooldownSec - timerDt);
  }
  if (puddles.length === 0 || hole.mudCooldownSec > 0) return false;

  for (let i = 0; i < puddles.length; i++) {
    const p = puddles[i];
    const dist = Math.hypot(hole.x - p.x, hole.y - p.y);
    if (dist < hole.radiusPx * 0.72 + p.radiusPx * 0.78) {
      hole.mudSlowRemainingSec = MUD_SLOW_DURATION_SEC;
      hole.mudCooldownSec = MUD_RETRIGGER_COOLDOWN_SEC;
      return true;
    }
  }
  return false;
}

/**
 * Polite Bounce Separation between Player Hole & Bot Rival Hole.
 * NON-NEGOTIABLE ANTI-BULLY RULE: Holes NEVER eat each other; they bounce gently apart with 0 score penalty!
 */
export function resolvePoliteHoleBounce(
  playerHole: HolePlayerBody,
  botHole: HolePlayerBody,
  reducedMotion: boolean,
): boolean {
  const dx = playerHole.x - botHole.x;
  const dy = playerHole.y - botHole.y;
  const dist = Math.hypot(dx, dy);
  const minDist = playerHole.radiusPx + botHole.radiusPx + 8;

  if (dist >= minDist) return false;

  const nx = dist > 0.001 ? dx / dist : 1;
  const ny = dist > 0.001 ? dy / dist : 0;
  const pushHalf = (minDist - dist) * 0.52;

  playerHole.x += nx * pushHalf;
  playerHole.y += ny * pushHalf;
  botHole.x -= nx * pushHalf;
  botHole.y -= ny * pushHalf;

  // Soft elastic separation impulse
  const bounceSpeed = 165;
  playerHole.vx = nx * bounceSpeed;
  playerHole.vy = ny * bounceSpeed;
  botHole.vx = -nx * bounceSpeed;
  botHole.vy = -ny * bounceSpeed;

  playerHole.bumpShake = reducedMotion ? 0 : 0.65;
  botHole.bumpShake = reducedMotion ? 0 : 0.65;
  clampHoleToWorld(playerHole);
  clampHoleToWorld(botHole);
  return true;
}

/**
 * Autonomous Bot Rival movement & object swallowing in `vs_bot` mode.
 */
function stepBotRivalInPlace(
  state: HoleGameState,
  dt: number,
  timerDt: number,
  reducedMotion: boolean,
): void {
  const bot = state.bot;
  if (!bot) return;
  const bHole = bot.hole;
  const tierSpec = getTierSpec(bHole.tier);
  const agility = BOT_AGILITY_FACTOR[bot.profile.difficulty] ?? 0.84;

  checkMudPuddlesForHole(bHole, state.mudPuddles, timerDt);
  const mudFactor = bHole.mudSlowRemainingSec > 0 ? MUD_SPEED_MULTIPLIER : 1;
  const maxSpeed = tierSpec.maxSpeedPxPerSec * agility * mudFactor;

  // Pick nearest highest-value swallowable object
  let bestTarget: WorldCityObject | null = null;
  let bestScoreMetric = Number.POSITIVE_INFINITY;
  for (let i = 0; i < state.worldObjects.length; i++) {
    const obj = state.worldObjects[i];
    if (!canHoleSwallowObject(bHole, obj)) continue;
    const d = Math.hypot(obj.x - bHole.x, obj.y - bHole.y);
    // Prefer higher-tier objects slightly when nearby
    const weightedDist = d / (1 + obj.tier * 0.18);
    if (weightedDist < bestScoreMetric) {
      bestScoreMetric = weightedDist;
      bestTarget = obj;
    }
  }

  if (bestTarget) {
    const dx = bestTarget.x - bHole.x;
    const dy = bestTarget.y - bHole.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 4) {
      const steer = 1 - Math.exp(-9 * dt);
      bHole.vx += ((dx / dist) * maxSpeed - bHole.vx) * steer;
      bHole.vy += ((dy / dist) * maxSpeed - bHole.vy) * steer;
    }
  } else {
    const damp = Math.exp(-8 * dt);
    bHole.vx *= damp;
    bHole.vy *= damp;
  }

  bHole.x += bHole.vx * dt;
  bHole.y += bHole.vy * dt;
  clampHoleToWorld(bHole);

  if (bHole.swallowPulse > 0) {
    bHole.swallowPulse = Math.max(0, bHole.swallowPulse - dt * 4.5);
  }
  if (bHole.bumpShake > 0) {
    bHole.bumpShake = Math.max(0, bHole.bumpShake - dt * 5.2);
  }

  // Bot swallows eligible objects & slides around larger-tier objects
  for (let i = state.worldObjects.length - 1; i >= 0; i--) {
    const obj = state.worldObjects[i];
    const dx = obj.x - bHole.x;
    const dy = obj.y - bHole.y;
    const dist = Math.hypot(dx, dy);

    if (canHoleSwallowObject(bHole, obj)) {
      const captureDist = bHole.radiusPx * 1.1 - obj.radiusPx * 0.2;
      if (dist <= Math.max(16, captureDist)) {
        state.worldObjects.splice(i, 1);
        bot.swallowing.push({
          id: obj.id,
          kind: obj.kind,
          tier: obj.tier,
          startX: obj.x,
          startY: obj.y,
          radiusPx: obj.radiusPx,
          rotation: obj.rotation,
          variant: obj.variant,
          elapsedMs: 0,
          durationMs: SWALLOW_DURATION_MS,
        });

        bHole.mass += obj.mass;
        const metrics = computeHoleMetricsFromMass(bHole.mass);
        bHole.tier = metrics.tier;
        bHole.radiusPx = metrics.radiusPx;
        bHole.sizeMeters = metrics.sizeMeters;
        bHole.swallowPulse = 1;

        bot.swallowedObjectScore += obj.score;
        bot.objectsSwallowed += 1;
        bot.maxTierReached = Math.max(
          bot.maxTierReached,
          metrics.tier,
        ) as HoleTierLevel;

        state.scorePopups.push({
          id: `bpop_${obj.id}`,
          x: bHole.x,
          y: bHole.y - bHole.radiusPx * 0.6,
          text: `+${obj.score}`,
          tier: obj.tier,
          ageMs: 0,
          durationMs: 680,
          isBot: true,
        });
        if (state.scorePopups.length > 22) {
          state.scorePopups.shift();
        }
      }
    } else {
      const minSep = bHole.radiusPx + obj.radiusPx * 0.82;
      if (dist < minSep) {
        const nx = dist > 0.001 ? -dx / dist : 1;
        const ny = dist > 0.001 ? -dy / dist : 0;
        bHole.x += nx * (minSep - dist);
        bHole.y += ny * (minSep - dist);
        const dot = bHole.vx * nx + bHole.vy * ny;
        if (dot < 0) {
          bHole.vx -= nx * dot * 1.15;
          bHole.vy -= ny * dot * 1.15;
        }
        bHole.bumpShake = reducedMotion ? 0 : 0.4;
      }
    }
  }

  // Advance bot swallowing animations
  const dtMs = dt * 1000;
  for (let i = bot.swallowing.length - 1; i >= 0; i--) {
    bot.swallowing[i].elapsedMs += dtMs;
    if (bot.swallowing[i].elapsedMs >= bot.swallowing[i].durationMs) {
      bot.swallowing.splice(i, 1);
    }
  }
}

export function stepHoleSimulationInPlace(
  state: HoleGameState,
  rawDtSec: number,
  input: HoleInputVector,
  options?: {
    viewportWidth?: number;
    viewportHeight?: number;
    reducedMotion?: boolean;
  },
): HoleActionStepEvents {
  const events: HoleActionStepEvents = {
    swallowedCount: 0,
    swallowedScore: 0,
    highestSwallowedTier: 0,
    leveledUpToTier: null,
    bumpedLargeObject: false,
    bumpedBotHole: false,
    hitMudPuddle: false,
    waveEnded: false,
  };

  if (state.phase !== 'action' || state.isPaused) {
    return events;
  }

  const dt = Math.min(Math.max(rawDtSec, 0), MAX_DT_SECONDS);
  const timerDt = Math.min(Math.max(rawDtSec, 0), 1.0);
  if (dt <= 0) return events;

  const hole = state.hole;
  const tierSpec = getTierSpec(hole.tier);
  const reducedMotion = Boolean(options?.reducedMotion);

  // 0. Optional Mud Puddle Check (harmless 1.0s slow, 0 penalty!)
  if (checkMudPuddlesForHole(hole, state.mudPuddles, timerDt)) {
    events.hitMudPuddle = true;
  }
  const effectiveMaxSpeed =
    tierSpec.maxSpeedPxPerSec *
    (hole.mudSlowRemainingSec > 0 ? MUD_SPEED_MULTIPLIER : 1);

  // 1. Handle input priority: Direct Vector (Joystick/D-Pad/WASD) > Tap-to-Glide Waypoint > Friction Decay
  if (input.newWaypoint !== undefined) {
    hole.waypoint = input.newWaypoint
      ? {
          x: Math.max(
            hole.radiusPx + 24,
            Math.min(WORLD_SIZE - hole.radiusPx - 24, input.newWaypoint.x),
          ),
          y: Math.max(
            hole.radiusPx + 24,
            Math.min(WORLD_SIZE - hole.radiusPx - 24, input.newWaypoint.y),
          ),
        }
      : null;
  }

  const inputMag = Math.hypot(input.moveX, input.moveY);
  if (inputMag > 0.04) {
    hole.waypoint = null;
    const clampedMag = Math.min(1, inputMag);
    const dirX = input.moveX / inputMag;
    const dirY = input.moveY / inputMag;
    const targetVx = dirX * effectiveMaxSpeed * clampedMag;
    const targetVy = dirY * effectiveMaxSpeed * clampedMag;
    const accelLerp = 1 - Math.exp(-14 * dt);
    hole.vx += (targetVx - hole.vx) * accelLerp;
    hole.vy += (targetVy - hole.vy) * accelLerp;
  } else if (hole.waypoint) {
    const dx = hole.waypoint.x - hole.x;
    const dy = hole.waypoint.y - hole.y;
    const dist = Math.hypot(dx, dy);
    if (dist <= 14) {
      hole.waypoint = null;
      const damp = Math.exp(-12 * dt);
      hole.vx *= damp;
      hole.vy *= damp;
    } else {
      const speedScale = Math.min(1, Math.max(0.28, dist / 90));
      const targetVx = (dx / dist) * effectiveMaxSpeed * speedScale;
      const targetVy = (dy / dist) * effectiveMaxSpeed * speedScale;
      const steerLerp = 1 - Math.exp(-13 * dt);
      hole.vx += (targetVx - hole.vx) * steerLerp;
      hole.vy += (targetVy - hole.vy) * steerLerp;
    }
  } else {
    const friction = Math.exp(-9.5 * dt);
    hole.vx *= friction;
    hole.vy *= friction;
    if (Math.hypot(hole.vx, hole.vy) < 2) {
      hole.vx = 0;
      hole.vy = 0;
    }
  }

  // 2. Integrate position & clamp inside 2000x2000 world
  hole.x += hole.vx * dt;
  hole.y += hole.vy * dt;
  clampHoleToWorld(hole);

  // 3. Decay pulse, bump shake, magnet timer, and banner timer
  if (hole.swallowPulse > 0) {
    hole.swallowPulse = Math.max(0, hole.swallowPulse - dt * 4.5);
  }
  if (hole.bumpShake > 0) {
    hole.bumpShake = Math.max(0, hole.bumpShake - dt * 5.2);
  }
  if (hole.magnetRemainingSec > 0) {
    hole.magnetRemainingSec = Math.max(0, hole.magnetRemainingSec - timerDt);
  }
  if (state.tierBannerRemainingMs > 0) {
    state.tierBannerRemainingMs = Math.max(0, state.tierBannerRemainingMs - timerDt * 1000);
    if (state.tierBannerRemainingMs === 0) {
      state.tierBannerText = null;
    }
  }

  // 4. Interact with world objects: Magnet pull (2.4x), Swallow Capture (1.15x), & Sliding Collision
  const magnetActive = hole.magnetRemainingSec > 0;
  const magnetRadius = hole.radiusPx * 2.4;

  for (let i = state.worldObjects.length - 1; i >= 0; i--) {
    const obj = state.worldObjects[i];
    const dx = obj.x - hole.x;
    const dy = obj.y - hole.y;
    const dist = Math.hypot(dx, dy);

    if (canHoleSwallowObject(hole, obj)) {
      if (magnetActive && dist > 4 && dist < magnetRadius) {
        const pullFactor = (1 - dist / magnetRadius) * 320 * dt;
        obj.x -= (dx / dist) * pullFactor;
        obj.y -= (dy / dist) * pullFactor;
      }

      const captureDist = hole.radiusPx * 1.15 - obj.radiusPx * 0.2;
      if (dist <= Math.max(18, captureDist)) {
        state.worldObjects.splice(i, 1);
        state.swallowing.push({
          id: obj.id,
          kind: obj.kind,
          tier: obj.tier,
          startX: obj.x,
          startY: obj.y,
          radiusPx: obj.radiusPx,
          rotation: obj.rotation,
          variant: obj.variant,
          elapsedMs: 0,
          durationMs: SWALLOW_DURATION_MS,
        });

        const prevTier = hole.tier;
        hole.mass += obj.mass;
        const metrics = computeHoleMetricsFromMass(hole.mass);
        hole.tier = metrics.tier;
        hole.radiusPx = metrics.radiusPx;
        hole.sizeMeters = metrics.sizeMeters;
        hole.swallowPulse = 1;
        state.camera.targetZoom = metrics.targetZoom;

        state.swallowedObjectScore += obj.score;
        state.objectsSwallowed += 1;
        state.swallowedByTier[obj.tier] = (state.swallowedByTier[obj.tier] ?? 0) + 1;

        // Credit active classroom team in local_teams mode
        if (state.config.playMode === 'local_teams' && state.teams[state.activeTeamIndex]) {
          state.teams[state.activeTeamIndex].swallowedObjectScore += obj.score;
          state.teams[state.activeTeamIndex].objectsSwallowed += 1;
        }

        events.swallowedCount += 1;
        events.swallowedScore += obj.score;
        if (obj.tier > events.highestSwallowedTier) {
          events.highestSwallowedTier = obj.tier;
        }

        state.scorePopups.push({
          id: `pop_${obj.id}`,
          x: hole.x + (Math.random() - 0.5) * Math.min(34, hole.radiusPx * 0.5),
          y: hole.y - hole.radiusPx * 0.55,
          text: `+${obj.score}`,
          tier: obj.tier,
          ageMs: 0,
          durationMs: 760,
        });
        if (state.scorePopups.length > 22) {
          state.scorePopups.shift();
        }

        if (metrics.tier > prevTier) {
          state.maxTierReached = Math.max(
            state.maxTierReached,
            metrics.tier,
          ) as HoleTierLevel;
          const evolvedSpec = getTierSpec(metrics.tier);
          state.tierBannerText = evolvedSpec.bannerText;
          state.tierBannerRemainingMs = 2800;
          events.leveledUpToTier = metrics.tier;
        }
      }
    } else {
      const minSeparation = hole.radiusPx + obj.radiusPx * 0.82;
      if (dist < minSeparation) {
        const nx = dist > 0.001 ? -dx / dist : 1;
        const ny = dist > 0.001 ? -dy / dist : 0;
        const overlap = minSeparation - dist;
        hole.x += nx * overlap;
        hole.y += ny * overlap;

        const dot = hole.vx * nx + hole.vy * ny;
        if (dot < 0) {
          hole.vx -= nx * dot * 1.15;
          hole.vy -= ny * dot * 1.15;
        }
        if (hole.waypoint) {
          const wpDist = Math.hypot(hole.waypoint.x - obj.x, hole.waypoint.y - obj.y);
          if (wpDist < obj.radiusPx + 18) {
            hole.waypoint = null;
          }
        }
        hole.bumpShake = reducedMotion ? 0 : 0.75;
        events.bumpedLargeObject = true;
      }
    }
  }

  // 4.5 Step Bot Rival AI + Polite Anti-Bully Bounce (`vs_bot`)
  if (state.bot) {
    stepBotRivalInPlace(state, dt, timerDt, reducedMotion);
    if (resolvePoliteHoleBounce(hole, state.bot.hole, reducedMotion)) {
      events.bumpedBotHole = true;
    }
  }

  // 5. Advance swallowing[] spiral-sink animations & floating score popups
  const dtMs = dt * 1000;
  for (let i = state.swallowing.length - 1; i >= 0; i--) {
    state.swallowing[i].elapsedMs += dtMs;
    if (state.swallowing[i].elapsedMs >= state.swallowing[i].durationMs) {
      state.swallowing.splice(i, 1);
    }
  }
  for (let i = state.scorePopups.length - 1; i >= 0; i--) {
    state.scorePopups[i].ageMs += dtMs;
    state.scorePopups[i].y -= 38 * dt;
    if (state.scorePopups[i].ageMs >= state.scorePopups[i].durationMs) {
      state.scorePopups.splice(i, 1);
    }
  }

  // 6. Dynamic Camera Smooth Tracking & Zoom-Out Lerp
  const camFollowRate = reducedMotion ? 5.5 : 8.5;
  const zoomRate = reducedMotion ? 1.8 : 3.4;
  const camAlpha = 1 - Math.exp(-camFollowRate * dt);
  const zoomAlpha = 1 - Math.exp(-zoomRate * dt);
  state.camera.x += (hole.x - state.camera.x) * camAlpha;
  state.camera.y += (hole.y - state.camera.y) * camAlpha;
  state.camera.zoom += (state.camera.targetZoom - state.camera.zoom) * zoomAlpha;

  // 7. Update compass hint & safe off-camera auto-respawn
  let swallowableRemaining = 0;
  for (let i = 0; i < state.worldObjects.length; i++) {
    if (canHoleSwallowObject(hole, state.worldObjects[i])) {
      swallowableRemaining++;
    }
  }
  if (swallowableRemaining < 24) {
    const viewW = (options?.viewportWidth ?? 1024) / Math.max(0.5, state.camera.zoom);
    const viewH = (options?.viewportHeight ?? 768) / Math.max(0.5, state.camera.zoom);
    const spawned = spawnOffCameraObjects({
      existing: state.worldObjects,
      maxTier: hole.tier,
      count: 14,
      cameraX: state.camera.x,
      cameraY: state.camera.y,
      viewHalfWidth: viewW * 0.5,
      viewHalfHeight: viewH * 0.5,
      seed: state.config.seed + state.respawnNonce * 97,
      idPrefix: `resp_${state.respawnNonce}`,
    });
    if (spawned.length > 0) {
      state.worldObjects.push(...spawned);
      state.respawnNonce += 1;
    }
  }
  state.compassHint = computeNearestSwallowableTarget(hole, state.worldObjects);

  // 8. Countdown Action Wave Timer
  state.actionRemainingSec = Math.max(0, state.actionRemainingSec - timerDt);
  if (state.actionRemainingSec <= 0) {
    hole.vx = 0;
    hole.vy = 0;
    hole.waypoint = null;
    if (state.bot) {
      state.bot.hole.vx = 0;
      state.bot.hole.vy = 0;
    }
    events.waveEnded = true;
    const isLastWave = state.currentWaveIndex >= state.waves.length - 1;
    if (isLastWave) {
      state.phase = 'finished';
    } else {
      state.currentWaveIndex += 1;
      state.currentWaveQuestionSlot = 0;
      state.currentQuestionAttempts = 0;
      if (state.config.playMode === 'local_teams' && state.teams.length > 0) {
        state.activeTeamIndex = state.currentWaveIndex % state.teams.length;
      }
      state.phase = 'question';
    }
  }

  return events;
}

export function toggleHolePause(
  state: HoleGameState,
  nowMs = Date.now(),
): HoleGameState {
  if (state.phase === 'lobby' || state.phase === 'finished') {
    return state;
  }
  if (state.isPaused) {
    const pausedDelta = state.pausedAtMs ? Math.max(0, nowMs - state.pausedAtMs) : 0;
    return {
      ...state,
      isPaused: false,
      pausedAtMs: null,
      pausedAccumulatedMs: state.pausedAccumulatedMs + pausedDelta,
    };
  }
  return {
    ...state,
    isPaused: true,
    pausedAtMs: nowMs,
  };
}

export function computeHoleElapsedSeconds(
  state: HoleGameState,
  nowMs = Date.now(),
): number {
  const effectiveNow = state.isPaused && state.pausedAtMs ? state.pausedAtMs : nowMs;
  const activeMs = Math.max(
    0,
    effectiveNow - state.startedAtMs - state.pausedAccumulatedMs,
  );
  return Math.max(1, Math.round(activeMs / 1000));
}

export function computeHoleResultSummary(state: HoleGameState): HoleResultSummary {
  const totalItems = Math.max(1, getTotalScheduledQuestions(state));
  const targetTier: HoleTierLevel = state.waves.length <= 2 ? 2 : 3;
  const finalHoleSizeMeters = Math.round(state.hole.sizeMeters);
  const sizeBonusScore = Math.round(finalHoleSizeMeters * 5);
  const totalScore = computePlayerTotalScore(state);

  const accuracyRatio = Math.max(0, Math.min(1, state.correctFirstTry / totalItems));
  const tierRatio = Math.max(0, Math.min(1, state.maxTierReached / targetTier));
  const combinedRatio = 0.7 * accuracyRatio + 0.3 * tierRatio;
  const stars: 1 | 2 | 3 =
    combinedRatio >= 0.78 ? 3 : combinedRatio >= 0.5 ? 2 : 1;

  const botTotalScore = state.bot ? computeBotTotalScore(state.bot) : null;
  const botObjectsSwallowed = state.bot ? state.bot.objectsSwallowed : null;
  const botFinalSizeMeters = state.bot ? Math.round(state.bot.hole.sizeMeters) : null;

  const rankedTeams = [...state.teams].sort(
    (a, b) =>
      computeTeamTotalScore(b) - computeTeamTotalScore(a) ||
      b.objectsSwallowed - a.objectsSwallowed,
  );

  let winner: SessionWinnerSide = 'left';
  if (state.config.playMode === 'vs_bot' && botTotalScore !== null) {
    winner =
      totalScore > botTotalScore
        ? 'left'
        : totalScore < botTotalScore
          ? 'right'
          : 'draw';
  } else if (state.config.playMode === 'local_teams' && rankedTeams.length >= 2) {
    const top1 = computeTeamTotalScore(rankedTeams[0]);
    const top2 = computeTeamTotalScore(rankedTeams[1]);
    winner = top1 === top2 ? 'draw' : 'left';
  }

  return {
    totalItems,
    correctFirstTry: state.correctFirstTry,
    wrongAttempts: state.wrongAttempts,
    bestStreak: state.bestStreak,
    questionPoints: state.questionPoints,
    comboBonus: state.comboBonus,
    swallowedObjectScore: state.swallowedObjectScore,
    objectsSwallowed: state.objectsSwallowed,
    swallowedByTier: {...state.swallowedByTier},
    maxHoleTier: state.maxTierReached,
    targetTier,
    finalHoleSizeMeters,
    sizeBonusScore,
    totalScore,
    stars,
    accuracyRatio,
    combinedRatio,
    botTotalScore,
    botObjectsSwallowed,
    botFinalSizeMeters,
    rankedTeams,
    winner,
  };
}

export function buildHoleSessionScorePayload(params: {
  state: HoleGameState;
  pack: QuestionPackRecord;
  deviceClass: HoleDeviceClass;
  nowMs?: number;
}): HoleSessionScorePayload {
  const nowMs = params.nowMs ?? Date.now();
  const summary = computeHoleResultSummary(params.state);
  const duration = computeHoleElapsedSeconds(params.state, nowMs);

  let teamNames: [string, string] = [
    'Lubang Penyerap',
    `Tier ${summary.maxHoleTier} (${summary.finalHoleSizeMeters}m)`,
  ];
  let teamSize = 1;

  if (params.state.config.playMode === 'vs_bot' && params.state.bot) {
    teamNames = ['Pemain', params.state.bot.profile.displayName];
    teamSize = 2;
  } else if (
    params.state.config.playMode === 'local_teams' &&
    summary.rankedTeams.length >= 2
  ) {
    teamNames = [summary.rankedTeams[0].name, summary.rankedTeams[1].name];
    teamSize = summary.rankedTeams.length;
  }

  return {
    id: `hole_${nowMs}_${Math.floor(Math.random() * 10000)}`,
    game_id: HOLE_GAME_ID,
    package_id: params.pack.id,
    grade: params.pack.kelas || params.pack.level,
    phase: params.pack.phase,
    subject: params.pack.subject,
    team_names: teamNames,
    team_size: teamSize,
    target_steps: summary.totalItems,
    turn_mode: params.state.config.playMode,
    correct_count: summary.correctFirstTry,
    incorrect_count: summary.wrongAttempts,
    timeout_count: 0,
    final_position: summary.totalScore,
    winner: summary.winner,
    duration,
    completed_at: nowMs,
    synced: false,
    // Extended Game 19 Analytics Fields
    device_class: params.deviceClass,
    game_mode: params.state.config.playMode,
    map_theme: params.state.config.mapTheme,
    hole_skin: params.state.config.holeSkin,
    total_items: summary.totalItems,
    score: summary.totalScore,
    stars: summary.stars,
    correct_first_try: summary.correctFirstTry,
    wrong_attempts: summary.wrongAttempts,
    best_streak: summary.bestStreak,
    objects_swallowed: summary.objectsSwallowed,
    max_hole_tier: summary.maxHoleTier,
    final_hole_size: summary.finalHoleSizeMeters,
  };
}

export interface FpsMonitorState {
  dprCap: number;
  particleScale: number;
  sampleCount: number;
  accumulatedSec: number;
}

export function createFpsMonitorState(): FpsMonitorState {
  return {
    dprCap: 2.0,
    particleScale: 1.0,
    sampleCount: 0,
    accumulatedSec: 0,
  };
}

/**
 * Monitors active unpaused action-frame durations and automatically downscales
 * DPR from 2.0 -> 1.5 (and 1.25 if severely low) whenever FPS drops below 40fps.
 * Ignores pause/tab-switch outlier dt spikes (>= 0.25s).
 */
export function stepFpsMonitor(
  monitor: FpsMonitorState,
  rawDtSec: number,
): {dprChanged: boolean; avgFps: number | null} {
  if (rawDtSec <= 0 || rawDtSec >= 0.25) {
    return {dprChanged: false, avgFps: null};
  }

  monitor.sampleCount += 1;
  monitor.accumulatedSec += rawDtSec;

  if (monitor.sampleCount < 24) {
    return {dprChanged: false, avgFps: null};
  }

  const avgFps = monitor.sampleCount / monitor.accumulatedSec;
  monitor.sampleCount = 0;
  monitor.accumulatedSec = 0;

  let nextDprCap = monitor.dprCap;
  let nextParticleScale = monitor.particleScale;

  if (avgFps < 32) {
    nextDprCap = Math.min(monitor.dprCap, 1.25);
    nextParticleScale = 0.6;
  } else if (avgFps < 40) {
    nextDprCap = Math.min(monitor.dprCap, 1.5);
    nextParticleScale = Math.min(monitor.particleScale, 0.75);
  }

  const dprChanged = nextDprCap !== monitor.dprCap;
  monitor.dprCap = nextDprCap;
  monitor.particleScale = nextParticleScale;
  return {dprChanged, avgFps};
}

