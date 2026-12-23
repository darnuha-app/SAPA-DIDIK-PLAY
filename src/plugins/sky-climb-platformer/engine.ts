import {
  BOT_PROFILES,
  createSeededRng,
  isMultiSelectMcq,
  recordToUniversalItem,
  type AudioType,
  type BotDifficulty,
  type EducationPhase,
  type GroupEntry,
  type PairEntry,
  type PlayMode,
  type QuestionItemRecord,
  type QuestionPackRecord,
  type QuestionType,
  type SessionScoreRecord,
  type SessionWinnerSide,
  type VisualType,
} from '../../sdk';
import {
  SKY_BIOMES,
  TEAM_RELAY_PALETTE,
  getBiomeForAltitude,
  type SkyMascotId,
} from './skyBiomes';

export const SKY_CLIMB_GAME_ID = 'sky_climb_platformer';

export const SKY_CLIMB_SUPPORTED_PHASES: readonly EducationPhase[] = [
  'A',
  'B',
  'C',
  'D',
  'E',
  'F',
];

export const SKY_CLIMB_SUPPORTED_TYPES: readonly QuestionType[] = [
  'pilihan_ganda',
  'boolean',
  'group',
  'pair',
  'sequence',
];

export const SKY_CLIMB_SUPPORTED_PLAY_MODES: readonly PlayMode[] = [
  'solo',
  'vs_bot',
  'local_teams',
  'online_match',
];

export type SkyControlStyle = 'auto_bounce' | 'manual';
export type SkyGraphicsQuality = 'ultra' | 'hemat';
export type SkyExpeditionScope = 'kilat_2' | 'penuh_5';
export const UPDRAFT_COLUMN_HEIGHT = 215;
export const UPDRAFT_TARGET_VY = -590;
export const ONLINE_TURN_TIMEOUT_SEC = 18;

export const WORLD_WIDTH = 900;
export const UNITS_PER_METER = 18;
export const SUMMIT_INTERVAL_M = 250;

export const PLAYER_HALF_WIDTH = 18;
export const PLAYER_HEIGHT = 44;

export const GRAVITY = 1520;
export const JUMP_VY = -760;
export const DOUBLE_JUMP_VY = -690;
export const SPRING_VY = -1140;
export const JETPACK_VY = -820;
export const JETPACK_DURATION_SEC = 1.35;
export const MOVE_SPEED = 420;
export const MAX_FALL_SPEED = 980;

// Theoretical single-jump apex = JUMP_VY^2 / (2 * GRAVITY) = 190 world units.
export const SINGLE_JUMP_APEX = (JUMP_VY * JUMP_VY) / (2 * GRAVITY);
export const MAX_GENERATED_STEP_DY = 136;
export const MAX_GENERATED_EDGE_DX = 185;

export const COYOTE_TIME_SEC = 0.11;
export const JUMP_BUFFER_SEC = 0.12;
export const LEDGE_ASSIST_PX = 18;

export const STAMINA_MAX = 100;
export const STAMINA_JUMP_COST = 7;
export const STAMINA_DOUBLE_JUMP_COST = 10;
export const STAMINA_LOW_THRESHOLD = 15;
export const STAMINA_CRYSTAL_GAIN = 8;
export const STAMINA_CRYSTAL_CLEAR_QUIZ_THRESHOLD = 35;
export const STAMINA_WRONG_RECOVERY_CAP = 30;
export const QUESTIONS_PER_CHECKPOINT_GATE = 2;

export const SCORE_QUESTION_FIRST_TRY_BASE = 100;
export const SCORE_QUESTION_STREAK_STEP = 10;
export const SCORE_QUESTION_STREAK_CAP = 40;
export const SCORE_QUESTION_RETRY = 45;
export const SCORE_RELIC_BONUS = 60;
export const SCORE_STAR_BONUS = 15;
export const SCORE_ALTITUDE_PER_METER = 0.5;
export const SCORE_FINAL_SUMMIT_BONUS = 150;

export type SkyPlatformKind =
  | 'island_3d'
  | 'cloud_dip'
  | 'spring_gold'
  | 'updraft_geyser'
  | 'rainbow_bridge';

export interface SkyPlatform {
  id: string;
  x: number;
  y: number;
  baseX: number;
  width: number;
  height: number;
  kind: SkyPlatformKind;
  moveAmp: number;
  moveSpeed: number;
  phaseOffset: number;
  dipOffset: number;
  dipVelocity: number;
  isCheckpoint: boolean;
  checkpointSummitIndex: number; // 0 = not checkpoint, 1..5 = summit checkpoint
  biomeIndex: number;
  hasWaterfall: boolean;
  visited: boolean;
}

export type SkyPickupKind = 'wind_crystal' | 'gold_star';

export interface SkyPickup {
  id: string;
  x: number;
  y: number;
  kind: SkyPickupKind;
  collected: boolean;
  bobPhase: number;
}

export interface SkyQuestion {
  id: string;
  sourceType: QuestionType;
  prompt: string;
  visualType: VisualType;
  visualContent: string;
  audioType: AudioType;
  audioContent: string;
  enableTts: boolean;
  pembahasan: string;
  // pilihan_ganda & boolean
  options: string[];
  correctOptions: string[];
  isMultiSelect: boolean;
  // group
  categories: string[];
  groupEntries: GroupEntry[];
  // pair
  pairEntries: PairEntry[];
  // sequence
  sequenceSteps: string[];
}

export type SkyAnswerSubmission =
  | {kind: 'choice'; selectedTexts: string[]}
  | {kind: 'group'; assignments: Record<string, string>}
  | {kind: 'pair'; pairs: Record<string, string>}
  | {kind: 'sequence'; order: string[]};

export interface SkyAnswerOutcome {
  isCorrect: boolean;
  isFirstTry: boolean;
  pointsAwarded: number;
  staminaRestoredTo: number;
  jetpackAwarded: boolean;
  pembahasan: string;
  checkpointGateTotal: number;
  checkpointGateRemaining: number;
  checkpointCleared: boolean;
}

export interface SkyQuizConfig {
  playMode: PlayMode;
  expeditionScope: SkyExpeditionScope;
  controlStyle: SkyControlStyle;
  mascotId: SkyMascotId;
  graphicsQuality: SkyGraphicsQuality;
  seed: number;
  botDifficulty: BotDifficulty;
  teamCount: 2 | 3 | 4;
  teamNames: string[];
  onlineSeedString?: string;
  onlineOpponentName?: string;
  onlineOpponentEmoji?: string;
  onlineOpponentIsBot?: boolean;
}

export const DEFAULT_SKY_CONFIG: SkyQuizConfig = {
  playMode: 'solo',
  expeditionScope: 'kilat_2',
  controlStyle: 'manual',
  mascotId: 'garuda',
  graphicsQuality: 'ultra',
  seed: 202601,
  botDifficulty: 'medium',
  teamCount: 2,
  teamNames: TEAM_RELAY_PALETTE.map((t) => t.defaultName),
};

export interface SkyRivalState {
  active: boolean;
  kind: 'bot' | 'online';
  displayName: string;
  avatarEmoji: string;
  difficulty: BotDifficulty;
  altitudeM: number;
  score: number;
  starsCollected: number;
  relicsUnlocked: number;
  correctCount: number;
  wrongCount: number;
  visualX: number;
  visualY: number;
  finishedSummit: boolean;
  statusText: string | null;
}

export interface SkyTeamRelayEntry {
  index: number;
  name: string;
  colorHex: string;
  emoji: string;
  score: number;
  starsCollected: number;
  correctCount: number;
  wrongCount: number;
  summitsCleared: number;
  maxAltitudeM: number;
}

export type SkyGamePhase =
  | 'lobby'
  | 'climbing'
  | 'question'
  | 'finished';

export interface SkyPlayerState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  grounded: boolean;
  groundedPlatformId: string | null;
  coyoteTimerSec: number;
  jumpBufferTimerSec: number;
  doubleJumpAvailable: boolean;
  squashX: number;
  squashY: number;
  stamina: number;
  pendingStaminaQuiz: boolean;
  pendingCheckpointSummit: number | null;
  jetpackCharges: number;
  jetpackRemainingSec: number;
  wasInUpdraft: boolean;
}

export interface SkyStepEvents {
  jumped: boolean;
  doubleJumped: boolean;
  cloudDipped: boolean;
  springLaunched: boolean;
  inUpdraft: boolean;
  enteredUpdraft: boolean;
  safetyBounced: boolean;
  jetpackActivated: boolean;
  collectedCrystal: boolean;
  collectedStar: boolean;
  enteredQuestion: boolean;
  unlockedCheckpointSummit: number | null;
  reachedFinalSummit: boolean;
}

export interface SkyClimbInput {
  moveX: -1 | 0 | 1;
  jumpHeld: boolean;
  jumpJustPressed: boolean;
  jumpJustReleased: boolean;
  jetpackJustPressed: boolean;
}

export interface SkyClimbState {
  phase: SkyGamePhase;
  config: SkyQuizConfig;
  isPaused: boolean;
  summitCount: number;
  targetAltitudeM: number;
  platforms: SkyPlatform[];
  pickups: SkyPickup[];
  player: SkyPlayerState;
  cameraY: number;
  safetyFloorAltitudeM: number;
  unlockedSummitIndex: number;
  relicsUnlocked: number;
  maxAltitudeM: number;
  starsCollected: number;
  crystalsCollected: number;
  bannerText: string | null;
  bannerTimerSec: number;
  // Multiplayer / Bot / Team Relay extensions
  rival: SkyRivalState | null;
  relayTeams: SkyTeamRelayEntry[];
  activeTeamIndex: number;
  pendingTeamHandover: boolean;
  pendingQuestionFromCheckpoint: boolean;
  checkpointGateTotal: number;
  checkpointGateRemaining: number;
  pendingFinalSummitCompletion: boolean;
  finalGateCleared: boolean;
  // Cyclic Mastery Deck & Anti-Inflation Stats
  questions: SkyQuestion[];
  deckQueue: number[];
  priorityRetryQueue: number[];
  activeQuestionIndex: number | null;
  activeQuestionWrongAttempted: boolean;
  activeQuestionSolved: boolean;
  firstSeenOutcomes: Record<string, boolean>;
  questionsCycled: number;
  questionPoints: number;
  wrongAttempts: number;
  currentStreak: number;
  bestStreak: number;
  elapsedSec: number;
  startedAtMs: number | null;
  simTimeSec: number;
}

export function classifySkyDevice(
  viewportWidthPx: number,
  viewportHeightPx: number,
): 'hp_landscape' | 'hp_portrait' | 'tablet' | 'laptop' | 'ifp_4k' {
  if (viewportHeightPx <= 540 && viewportWidthPx > viewportHeightPx) {
    return 'hp_landscape';
  }
  if (viewportWidthPx < 640) return 'hp_portrait';
  if (viewportWidthPx < 1024) return 'tablet';
  if (viewportWidthPx >= 1920) return 'ifp_4k';
  return 'laptop';
}

export function defaultControlStyleForPhase(
  phase?: EducationPhase,
): SkyControlStyle {
  return phase === 'A' ? 'auto_bounce' : 'manual';
}

export function altitudeFromWorldY(worldY: number): number {
  return Math.max(0, -worldY / UNITS_PER_METER);
}

export function worldYFromAltitude(altitudeM: number): number {
  return -altitudeM * UNITS_PER_METER;
}

/**
 * Deterministic 31-bit integer seed derived from an arbitrary room/match string
 * so Host and Guest generate identical sky layouts in `online_match` without desync.
 */
export function deriveNumericSeedFromString(rawSeed: string): number {
  let hash = 2166136261;
  for (let i = 0; i < rawSeed.length; i += 1) {
    hash ^= rawSeed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return Math.max(101, (hash >>> 0) % 9_000_000);
}

/**
 * Extracts and validates the 5 supported question types from IndexedDB records
 * using the official Universal Question Schema adapter.
 */
export function extractSkyQuestions(
  records: readonly QuestionItemRecord[],
): SkyQuestion[] {
  const out: SkyQuestion[] = [];
  for (const record of records) {
    const item = recordToUniversalItem(record);
    if (!SKY_CLIMB_SUPPORTED_TYPES.includes(item.tipe)) {
      continue;
    }

    const base = {
      id: item.id,
      sourceType: item.tipe,
      prompt: item.pertanyaan,
      visualType: item.visual_type ?? 'none',
      visualContent: item.visual_content ?? '',
      audioType: item.audio_type ?? 'none',
      audioContent: item.audio_content ?? '',
      enableTts: Boolean(item.enable_tts),
      pembahasan: item.pembahasan ?? '',
    };

    switch (item.tipe) {
      case 'pilihan_ganda': {
        if (item.opsi.length < 2) continue;
        const multi = isMultiSelectMcq(item) && item.kunci_ganda
          ? item.kunci_ganda
          : null;
        out.push({
          ...base,
          options: [...item.opsi],
          correctOptions: multi ? [...multi] : [item.kunci],
          isMultiSelect: Boolean(multi),
          categories: [],
          groupEntries: [],
          pairEntries: [],
          sequenceSteps: [],
        });
        break;
      }

      case 'boolean': {
        out.push({
          ...base,
          options: [item.label_benar, item.label_salah],
          correctOptions: [item.kunci],
          isMultiSelect: false,
          categories: [],
          groupEntries: [],
          pairEntries: [],
          sequenceSteps: [],
        });
        break;
      }

      case 'group': {
        if (item.kategori.length < 2 || item.item_kategori.length < 2) continue;
        out.push({
          ...base,
          options: [],
          correctOptions: [],
          isMultiSelect: false,
          categories: [...item.kategori],
          groupEntries: item.item_kategori.map((e) => ({...e})),
          pairEntries: [],
          sequenceSteps: [],
        });
        break;
      }

      case 'pair': {
        if (item.pasangan.length < 2) continue;
        out.push({
          ...base,
          options: [],
          correctOptions: [],
          isMultiSelect: false,
          categories: [],
          groupEntries: [],
          pairEntries: item.pasangan.map((p) => ({...p})),
          sequenceSteps: [],
        });
        break;
      }

      case 'sequence': {
        if (item.urutan.length < 2) continue;
        out.push({
          ...base,
          options: [],
          correctOptions: [],
          isMultiSelect: false,
          categories: [],
          groupEntries: [],
          pairEntries: [],
          sequenceSteps: [...item.urutan],
        });
        break;
      }
    }
  }
  return out;
}

/**
 * Procedurally generates floating 2.5D-3D islands & pickups across `summitCount`
 * summits (250m each) with a strict mathematical Reachability Invariant:
 * every consecutive island step has dY <= MAX_GENERATED_STEP_DY (< single-jump apex)
 * and worst-case edge-to-edge dX <= MAX_GENERATED_EDGE_DX.
 */
export function generateClimbPlatforms(params: {
  seed: number;
  summitCount: number;
}): {
  platforms: SkyPlatform[];
  pickups: SkyPickup[];
  targetAltitudeM: number;
} {
  const summitCount = Math.max(1, Math.min(5, Math.round(params.summitCount)));
  const targetAltitudeM = summitCount * SUMMIT_INTERVAL_M;
  const rng = createSeededRng(`sky_climb_${params.seed}_${summitCount}`);

  const platforms: SkyPlatform[] = [];
  const pickups: SkyPickup[] = [];

  // Starting Ground Sanctuary Island at 0m
  const startPlatform: SkyPlatform = {
    id: 'plat-start-0',
    x: WORLD_WIDTH * 0.5,
    y: 0,
    baseX: WORLD_WIDTH * 0.5,
    width: 300,
    height: 36,
    kind: 'island_3d',
    moveAmp: 0,
    moveSpeed: 0,
    phaseOffset: 0,
    dipOffset: 0,
    dipVelocity: 0,
    isCheckpoint: false,
    checkpointSummitIndex: 0,
    biomeIndex: 0,
    hasWaterfall: true,
    visited: true,
  };
  platforms.push(startPlatform);

  let prev = startPlatform;
  let platIndex = 1;
  let pickupIndex = 0;

  for (let summitIdx = 1; summitIdx <= summitCount; summitIdx += 1) {
    const summitTargetY = worldYFromAltitude(summitIdx * SUMMIT_INTERVAL_M);
    const biomeIdx = Math.min(SKY_BIOMES.length - 1, summitIdx - 1);

    // Build stepping platforms strictly up toward summitTargetY
    while (prev.y - summitTargetY > MAX_GENERATED_STEP_DY) {
      const remainingDy = prev.y - summitTargetY;
      // Pick safe vertical step so the final approach to checkpoint stays <= MAX_GENERATED_STEP_DY
      let stepDy = 92 + rng() * (MAX_GENERATED_STEP_DY - 96);
      if (remainingDy - stepDy < 70 && remainingDy > MAX_GENERATED_STEP_DY) {
        stepDy = remainingDy * 0.5;
      }
      stepDy = Math.max(72, Math.min(MAX_GENERATED_STEP_DY, stepDy));
      const nextY = prev.y - stepDy;

      // Determine platform variety based on biome progress (including Geyser Updraft Pillar)
      const roll = rng();
      let kind: SkyPlatformKind = 'island_3d';
      if (roll < 0.22) {
        kind = 'cloud_dip';
      } else if (roll < 0.34) {
        kind = 'spring_gold';
      } else if (roll < 0.48 && platIndex >= 3) {
        kind = 'updraft_geyser';
      } else if (roll < 0.64 && summitIdx >= 1) {
        kind = 'rainbow_bridge';
      }

      const width =
        kind === 'spring_gold'
          ? 122
          : kind === 'updraft_geyser'
            ? 116
            : kind === 'rainbow_bridge'
              ? 144
              : 138 + Math.round(rng() * 34);

      const moveAmp = kind === 'rainbow_bridge' ? 54 : 0;
      const moveSpeed = kind === 'rainbow_bridge' ? 1.15 + rng() * 0.5 : 0;
      const margin = 48 + width * 0.5 + moveAmp;
      const minBound = margin;
      const maxBound = WORLD_WIDTH - margin;

      // Compute guaranteed reachable horizontal span from prev edge-to-edge
      const prevLeft = prev.baseX - prev.width * 0.5 + prev.moveAmp;
      const prevRight = prev.baseX + prev.width * 0.5 - prev.moveAmp;

      // Desired shift alternating sides so climbs sweep gracefully left-right
      const preferDir = prev.baseX > WORLD_WIDTH * 0.5 ? -1 : 1;
      const rawShift = preferDir * (90 + rng() * 115) + (rng() - 0.5) * 90;
      let nextBaseX = Math.max(minBound, Math.min(maxBound, prev.baseX + rawShift));

      // Clamp edge-to-edge distance strictly <= MAX_GENERATED_EDGE_DX even at worst-case moving phase
      const maxCenterOffset =
        prev.width * 0.5 +
        width * 0.5 +
        MAX_GENERATED_EDGE_DX -
        prev.moveAmp -
        moveAmp;
      const clampedMin = Math.max(minBound, prev.baseX - maxCenterOffset);
      const clampedMax = Math.min(maxBound, prev.baseX + maxCenterOffset);
      if (clampedMin <= clampedMax) {
        nextBaseX = Math.max(clampedMin, Math.min(clampedMax, nextBaseX));
      } else {
        // Fallback center-aligned guaranteed reach
        nextBaseX = Math.max(
          minBound,
          Math.min(maxBound, (prevLeft + prevRight) * 0.5),
        );
      }

      const plat: SkyPlatform = {
        id: `plat-${platIndex}`,
        x: nextBaseX,
        y: nextY,
        baseX: nextBaseX,
        width,
        height: kind === 'cloud_dip' ? 24 : kind === 'rainbow_bridge' ? 18 : 30,
        kind,
        moveAmp,
        moveSpeed,
        phaseOffset: rng() * Math.PI * 2,
        dipOffset: 0,
        dipVelocity: 0,
        isCheckpoint: false,
        checkpointSummitIndex: 0,
        biomeIndex: biomeIdx,
        hasWaterfall: false,
        visited: false,
      };
      platforms.push(plat);

      // Place helpful pickups above ~42% of stepping stones
      const pickupRoll = rng();
      if (pickupRoll < 0.22) {
        pickups.push({
          id: `pk-${pickupIndex++}`,
          x: plat.baseX,
          y: plat.y - 42,
          kind: 'wind_crystal',
          collected: false,
          bobPhase: rng() * Math.PI * 2,
        });
      } else if (pickupRoll < 0.46) {
        pickups.push({
          id: `pk-${pickupIndex++}`,
          x: plat.baseX,
          y: plat.y - 40,
          kind: 'gold_star',
          collected: false,
          bobPhase: rng() * Math.PI * 2,
        });
      }

      prev = plat;
      platIndex += 1;
    }

    // Place the Summit Checkpoint Sanctuary Island right at summitTargetY
    const cpWidth = 288;
    const cpMinX = 36 + cpWidth * 0.5;
    const cpMaxX = WORLD_WIDTH - 36 - cpWidth * 0.5;
    const maxCpOffset =
      prev.width * 0.5 + cpWidth * 0.5 + MAX_GENERATED_EDGE_DX - prev.moveAmp;
    const cpX = Math.max(
      Math.max(cpMinX, prev.baseX - maxCpOffset),
      Math.min(Math.min(cpMaxX, prev.baseX + maxCpOffset), WORLD_WIDTH * 0.5),
    );

    const checkpointPlat: SkyPlatform = {
      id: `plat-summit-${summitIdx}`,
      x: cpX,
      y: summitTargetY,
      baseX: cpX,
      width: cpWidth,
      height: 40,
      kind: 'island_3d',
      moveAmp: 0,
      moveSpeed: 0,
      phaseOffset: 0,
      dipOffset: 0,
      dipVelocity: 0,
      isCheckpoint: true,
      checkpointSummitIndex: summitIdx,
      biomeIndex: biomeIdx,
      hasWaterfall: true,
      visited: false,
    };
    platforms.push(checkpointPlat);

    // Celebratory star above checkpoint island
    pickups.push({
      id: `pk-${pickupIndex++}`,
      x: checkpointPlat.baseX,
      y: checkpointPlat.y - 48,
      kind: 'gold_star',
      collected: false,
      bobPhase: 0,
    });

    prev = checkpointPlat;
  }

  return {platforms, pickups, targetAltitudeM};
}

/**
 * Verifies the mathematical reachability invariant for any generated platform set:
 * consecutive platforms must be climbable with a standard single jump.
 */
export function verifyReachabilityInvariant(platforms: readonly SkyPlatform[]): {
  ok: boolean;
  worstStepDy: number;
  worstEdgeDx: number;
} {
  let worstStepDy = 0;
  let worstEdgeDx = 0;

  for (let i = 1; i < platforms.length; i += 1) {
    const prev = platforms[i - 1];
    const next = platforms[i];
    const dy = prev.y - next.y;
    const centerDist = Math.abs(next.baseX - prev.baseX);
    const worstEdge = Math.max(
      0,
      centerDist - prev.width * 0.5 - next.width * 0.5 + prev.moveAmp + next.moveAmp,
    );

    worstStepDy = Math.max(worstStepDy, dy);
    worstEdgeDx = Math.max(worstEdgeDx, worstEdge);

    if (dy <= 0 || dy > SINGLE_JUMP_APEX * 0.85) {
      return {ok: false, worstStepDy, worstEdgeDx};
    }
    if (worstEdge > MAX_GENERATED_EDGE_DX + 24) {
      return {ok: false, worstStepDy, worstEdgeDx};
    }
  }

  return {ok: true, worstStepDy, worstEdgeDx};
}

function createShuffledDeckIndices(count: number, seed: number): number[] {
  const arr = Array.from({length: count}, (_, i) => i);
  const rng = createSeededRng(`sky_deck_${seed}_${count}`);
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

export function createSkyClimbState(params: {
  questions: SkyQuestion[];
  config: SkyQuizConfig;
  startInLobby: boolean;
}): SkyClimbState {
  const effectiveSeed =
    params.config.playMode === 'online_match' && params.config.onlineSeedString
      ? deriveNumericSeedFromString(params.config.onlineSeedString)
      : params.config.seed;

  const summitCount = params.config.expeditionScope === 'penuh_5' ? 5 : 2;
  const {platforms, pickups, targetAltitudeM} = generateClimbPlatforms({
    seed: effectiveSeed,
    summitCount,
  });

  const deckQueue = createShuffledDeckIndices(
    params.questions.length,
    effectiveSeed,
  );

  let rival: SkyRivalState | null = null;
  if (params.config.playMode === 'vs_bot') {
    const profile = BOT_PROFILES[params.config.botDifficulty] ?? BOT_PROFILES.medium;
    rival = {
      active: true,
      kind: 'bot',
      displayName: profile.displayName,
      avatarEmoji: profile.avatarEmoji,
      difficulty: profile.difficulty,
      altitudeM: 0,
      score: 0,
      starsCollected: 0,
      relicsUnlocked: 0,
      correctCount: 0,
      wrongCount: 0,
      visualX: WORLD_WIDTH * 0.5 + 48,
      visualY: 0,
      finishedSummit: false,
      statusText: `${profile.displayName} siap mendaki!`,
    };
  } else if (params.config.playMode === 'online_match') {
    const isBotOpp = Boolean(params.config.onlineOpponentIsBot);
    const profile = BOT_PROFILES[params.config.botDifficulty] ?? BOT_PROFILES.medium;
    rival = {
      active: true,
      kind: isBotOpp ? 'bot' : 'online',
      displayName:
        params.config.onlineOpponentName?.trim() ||
        (isBotOpp ? `${profile.displayName} (Bot AI)` : 'Penantang Online'),
      avatarEmoji:
        params.config.onlineOpponentEmoji ||
        (isBotOpp ? profile.avatarEmoji : '🌟'),
      difficulty: params.config.botDifficulty,
      altitudeM: 0,
      score: 0,
      starsCollected: 0,
      relicsUnlocked: 0,
      correctCount: 0,
      wrongCount: 0,
      visualX: WORLD_WIDTH * 0.5 + 48,
      visualY: 0,
      finishedSummit: false,
      statusText: 'Balap Puncak Online dimulai!',
    };
  }

  const relayTeams: SkyTeamRelayEntry[] =
    params.config.playMode === 'local_teams'
      ? Array.from({length: Math.max(2, Math.min(4, params.config.teamCount || 2))}, (_, idx) => {
          const pal = TEAM_RELAY_PALETTE[idx] ?? TEAM_RELAY_PALETTE[0];
          const rawName = params.config.teamNames?.[idx]?.trim();
          return {
            index: idx,
            name: rawName && rawName.length > 0 ? rawName.slice(0, 18) : pal.defaultName,
            colorHex: pal.scarfHex,
            emoji: pal.emoji,
            score: 0,
            starsCollected: 0,
            correctCount: 0,
            wrongCount: 0,
            summitsCleared: 0,
            maxAltitudeM: 0,
          };
        })
      : [];

  return {
    phase: params.startInLobby ? 'lobby' : 'climbing',
    config: {...params.config, seed: effectiveSeed},
    isPaused: false,
    summitCount,
    targetAltitudeM,
    platforms,
    pickups,
    player: {
      x: WORLD_WIDTH * 0.5,
      y: 0,
      vx: 0,
      vy: 0,
      facing: 1,
      grounded: true,
      groundedPlatformId: platforms[0]?.id ?? null,
      coyoteTimerSec: COYOTE_TIME_SEC,
      jumpBufferTimerSec: 0,
      doubleJumpAvailable: true,
      squashX: 1,
      squashY: 1,
      stamina: STAMINA_MAX,
      pendingStaminaQuiz: false,
      pendingCheckpointSummit: null,
      jetpackCharges: 0,
      jetpackRemainingSec: 0,
      wasInUpdraft: false,
    },
    cameraY: -120,
    safetyFloorAltitudeM: 0,
    unlockedSummitIndex: 0,
    relicsUnlocked: 0,
    maxAltitudeM: 0,
    starsCollected: 0,
    crystalsCollected: 0,
    bannerText: null,
    bannerTimerSec: 0,
    rival,
    relayTeams,
    activeTeamIndex: 0,
    pendingTeamHandover: false,
    pendingQuestionFromCheckpoint: false,
    checkpointGateTotal: 0,
    checkpointGateRemaining: 0,
    pendingFinalSummitCompletion: false,
    finalGateCleared: false,
    questions: params.questions,
    deckQueue,
    priorityRetryQueue: [],
    activeQuestionIndex: null,
    activeQuestionWrongAttempted: false,
    activeQuestionSolved: false,
    firstSeenOutcomes: {},
    questionsCycled: 0,
    questionPoints: 0,
    wrongAttempts: 0,
    currentStreak: 0,
    bestStreak: 0,
    elapsedSec: 0,
    startedAtMs: params.startInLobby ? null : Date.now(),
    simTimeSec: 0,
  };
}

export function startSkyClimbFromLobby(
  state: SkyClimbState,
  nowMs: number,
): SkyClimbState {
  return {
    ...state,
    phase: 'climbing',
    isPaused: false,
    startedAtMs: nowMs,
    bannerText:
      state.config.playMode === 'local_teams' && state.relayTeams[0]
        ? `${state.relayTeams[0].emoji} Giliran ${state.relayTeams[0].name} Mendaki!`
        : 'Mulai Mendaki ke Puncak!',
    bannerTimerSec: 2.2,
  };
}

export function toggleSkyPause(state: SkyClimbState): SkyClimbState {
  if (state.phase === 'lobby' || state.phase === 'finished') return state;
  return {
    ...state,
    isPaused: !state.isPaused,
  };
}

export function acknowledgeTeamHandover(state: SkyClimbState): SkyClimbState {
  if (!state.pendingTeamHandover) return state;
  const activeTeam = state.relayTeams[state.activeTeamIndex];
  return {
    ...state,
    pendingTeamHandover: false,
    bannerText: activeTeam
      ? `${activeTeam.emoji} Giliran ${activeTeam.name} Mendaki!`
      : 'Lanjutkan Mendaki!',
    bannerTimerSec: 2.2,
  };
}

export function stepSkyBotRivalInPlace(
  state: SkyClimbState,
  dt: number,
): void {
  const rival = state.rival;
  if (!rival || !rival.active || rival.kind !== 'bot' || rival.finishedSummit) {
    return;
  }

  const paceByDifficulty: Record<BotDifficulty, number> = {
    easy: 6.2,
    medium: 9.0,
    hard: 12.0,
  };
  const climbPace = paceByDifficulty[rival.difficulty] ?? 9.0;
  const nextAlt = Math.min(state.targetAltitudeM, rival.altitudeM + climbPace * dt);
  rival.altitudeM = nextAlt;

  const newRelics = Math.min(
    state.summitCount,
    Math.floor(nextAlt / SUMMIT_INTERVAL_M),
  );
  if (newRelics > rival.relicsUnlocked) {
    rival.relicsUnlocked = newRelics;
    rival.statusText = `${rival.displayName} mencapai Pos ${newRelics}!`;
  }

  // Smoothly track horizontal x of nearest island near rival altitude
  const targetY = worldYFromAltitude(nextAlt);
  let nearestX = rival.visualX;
  let bestDy = Infinity;
  for (const plat of state.platforms) {
    const dy = Math.abs(plat.y - targetY);
    if (dy < bestDy) {
      bestDy = dy;
      nearestX = plat.x;
    }
  }
  const hopWave = Math.abs(Math.sin(state.simTimeSec * 4.5)) * 22;
  rival.visualX += (nearestX - rival.visualX) * Math.min(1, 5 * dt);
  rival.visualY = targetY - hopWave;

  if (nextAlt >= state.targetAltitudeM - 0.1 && !rival.finishedSummit) {
    rival.finishedSummit = true;
    rival.score = computeBotGhostTotalScore(rival, state.targetAltitudeM);
    rival.statusText = `${rival.displayName} tiba di Puncak!`;
  } else {
    rival.score = computeBotGhostTotalScore(rival, state.targetAltitudeM);
  }
}

export function computeBotGhostTotalScore(
  rival: SkyRivalState,
  targetAltitudeM: number,
): number {
  const reachedFinal = rival.altitudeM >= targetAltitudeM - 0.5;
  return (
    rival.correctCount * (SCORE_QUESTION_FIRST_TRY_BASE + SCORE_QUESTION_STREAK_STEP) +
    Math.round(rival.altitudeM * SCORE_ALTITUDE_PER_METER) +
    rival.starsCollected * SCORE_STAR_BONUS +
    rival.relicsUnlocked * SCORE_RELIC_BONUS +
    (reachedFinal ? SCORE_FINAL_SUMMIT_BONUS : 0)
  );
}

export function applySkyBotQuestionOutcome(
  state: SkyClimbState,
  isCorrect: boolean,
  responseTimeMs = 1500,
): SkyClimbState {
  if (!state.rival || state.rival.kind !== 'bot') return state;
  const speedBonus = isCorrect && responseTimeMs < 3000 ? SCORE_QUESTION_STREAK_STEP : 0;
  const nextRival: SkyRivalState = {
    ...state.rival,
    correctCount: state.rival.correctCount + (isCorrect ? 1 : 0),
    wrongCount: state.rival.wrongCount + (isCorrect ? 0 : 1),
    starsCollected: state.rival.starsCollected + (isCorrect ? 1 : 0),
    altitudeM: Math.min(
      state.targetAltitudeM,
      state.rival.altitudeM + (isCorrect ? 12 : 3),
    ),
    statusText: isCorrect
      ? `${state.rival.displayName} melesat (+${SCORE_QUESTION_FIRST_TRY_BASE + speedBonus})!`
      : `${state.rival.displayName} terus mendaki!`,
  };
  nextRival.score = computeBotGhostTotalScore(nextRival, state.targetAltitudeM);
  return {
    ...state,
    rival: nextRival,
  };
}

export function syncOnlineOpponentSnapshot(
  state: SkyClimbState,
  params: {
    displayName: string;
    avatarEmoji: string;
    isBot: boolean;
    score: number;
    correctCount: number;
    wrongCount: number;
  },
): SkyClimbState {
  if (!state.rival) return state;
  const estimatedAlt = Math.min(
    state.targetAltitudeM,
    Math.max(
      state.rival.altitudeM,
      params.correctCount * 55 + Math.round(params.score * 0.35),
    ),
  );
  const relics = Math.min(
    state.summitCount,
    Math.floor(estimatedAlt / SUMMIT_INTERVAL_M),
  );
  return {
    ...state,
    rival: {
      ...state.rival,
      displayName: params.displayName,
      avatarEmoji: params.avatarEmoji,
      kind: params.isBot ? 'bot' : 'online',
      score: Math.max(state.rival.score, params.score),
      correctCount: Math.max(state.rival.correctCount, params.correctCount),
      wrongCount: Math.max(state.rival.wrongCount, params.wrongCount),
      altitudeM: estimatedAlt,
      relicsUnlocked: relics,
      visualY: worldYFromAltitude(estimatedAlt),
    },
  };
}

function drawNextQuestionIndex(state: SkyClimbState): {
  nextIdx: number | null;
  deckQueue: number[];
  priorityRetryQueue: number[];
} {
  if (state.questions.length === 0) {
    return {nextIdx: null, deckQueue: [], priorityRetryQueue: []};
  }
  const deck = [...state.deckQueue];
  const retry = [...state.priorityRetryQueue];

  if (deck.length > 0) {
    const idx = deck.shift()!;
    return {nextIdx: idx, deckQueue: deck, priorityRetryQueue: retry};
  }
  if (retry.length > 0) {
    const idx = retry.shift()!;
    return {nextIdx: idx, deckQueue: deck, priorityRetryQueue: retry};
  }

  const reshuffled = createShuffledDeckIndices(
    state.questions.length,
    state.config.seed + state.questionsCycled + 13,
  );
  const idx = reshuffled.shift() ?? 0;
  return {nextIdx: idx, deckQueue: reshuffled, priorityRetryQueue: retry};
}

export function getActiveSkyQuestion(state: SkyClimbState): SkyQuestion | null {
  if (state.activeQuestionIndex === null) return null;
  return state.questions[state.activeQuestionIndex] ?? null;
}

/**
 * Pure 60Hz-ready physics & platformer simulation step.
 * Clamps dt <= 0.05s, applies Coyote Time (110ms), Jump Buffer (120ms),
 * Ledge Assist, Cloud-Dip springs, Jetpack propulsion, and Land-Safe Stamina Quiz!
 */
export function stepSkySimulationInPlace(
  state: SkyClimbState,
  input: SkyClimbInput,
  rawDtSec: number,
): SkyStepEvents {
  const events: SkyStepEvents = {
    jumped: false,
    doubleJumped: false,
    cloudDipped: false,
    springLaunched: false,
    inUpdraft: false,
    enteredUpdraft: false,
    safetyBounced: false,
    jetpackActivated: false,
    collectedCrystal: false,
    collectedStar: false,
    enteredQuestion: false,
    unlockedCheckpointSummit: null,
    reachedFinalSummit: false,
  };

  if (state.phase !== 'climbing' || state.isPaused || state.pendingTeamHandover) {
    return events;
  }

  const dt = Math.min(Math.max(rawDtSec, 0), 0.05);
  if (dt <= 0) return events;

  state.simTimeSec += dt;
  state.elapsedSec += dt;
  if (state.bannerTimerSec > 0) {
    state.bannerTimerSec = Math.max(0, state.bannerTimerSec - dt);
    if (state.bannerTimerSec === 0) {
      state.bannerText = null;
    }
  }

  // Advance Bot rival asynchronously if active
  if (state.rival?.kind === 'bot') {
    stepSkyBotRivalInPlace(state, dt);
  }

  const p = state.player;
  const prevY = p.y;

  // 1. Update moving rainbow bridges & cloud dip springs
  const platPrevX = new Map<string, number>();
  for (const plat of state.platforms) {
    platPrevX.set(plat.id, plat.x);
    if (plat.moveAmp > 0) {
      plat.x =
        plat.baseX +
        Math.sin(state.simTimeSec * plat.moveSpeed + plat.phaseOffset) *
          plat.moveAmp;
    }
    if (plat.kind === 'cloud_dip' && (plat.dipOffset !== 0 || plat.dipVelocity !== 0)) {
      const springForce = -plat.dipOffset * 140 - plat.dipVelocity * 14;
      plat.dipVelocity += springForce * dt;
      plat.dipOffset += plat.dipVelocity * dt;
      if (Math.abs(plat.dipOffset) < 0.15 && Math.abs(plat.dipVelocity) < 0.8) {
        plat.dipOffset = 0;
        plat.dipVelocity = 0;
      }
    }
  }

  // Carry grounded player with moving platform
  if (p.grounded && p.groundedPlatformId) {
    const ridingPlat = state.platforms.find((pl) => pl.id === p.groundedPlatformId);
    if (ridingPlat) {
      const oldX = platPrevX.get(ridingPlat.id) ?? ridingPlat.x;
      p.x += ridingPlat.x - oldX;
    }
  }

  // 2. Horizontal movement (smooth snappy acceleration)
  const targetVx = input.moveX * MOVE_SPEED;
  const accelRate = p.grounded ? 18 : 13;
  p.vx += (targetVx - p.vx) * Math.min(1, accelRate * dt);
  if (Math.abs(targetVx) < 1 && Math.abs(p.vx) < 8) {
    p.vx = 0;
  }
  if (input.moveX !== 0) {
    p.facing = input.moveX;
  }
  p.x += p.vx * dt;
  if (p.x < PLAYER_HALF_WIDTH + 10) {
    p.x = PLAYER_HALF_WIDTH + 10;
    p.vx = Math.max(0, p.vx);
  } else if (p.x > WORLD_WIDTH - PLAYER_HALF_WIDTH - 10) {
    p.x = WORLD_WIDTH - PLAYER_HALF_WIDTH - 10;
    p.vx = Math.min(0, p.vx);
  }

  // 3. Jetpack boost activation
  if (
    input.jetpackJustPressed &&
    p.jetpackCharges > 0 &&
    p.jetpackRemainingSec <= 0
  ) {
    p.jetpackCharges -= 1;
    p.jetpackRemainingSec = JETPACK_DURATION_SEC;
    p.grounded = false;
    p.groundedPlatformId = null;
    p.vy = JETPACK_VY;
    p.squashX = 0.84;
    p.squashY = 1.2;
    events.jetpackActivated = true;
    state.bannerText = '🚀 Sayap Roket Garuda Meluncur!';
    state.bannerTimerSec = 2.2;
  }

  // 4. Jump Buffer & Coyote Time timers
  if (input.jumpJustPressed) {
    p.jumpBufferTimerSec = JUMP_BUFFER_SEC;
  } else {
    p.jumpBufferTimerSec = Math.max(0, p.jumpBufferTimerSec - dt);
  }

  if (p.grounded) {
    p.coyoteTimerSec = COYOTE_TIME_SEC;
    p.doubleJumpAvailable = true;
  } else {
    p.coyoteTimerSec = Math.max(0, p.coyoteTimerSec - dt);
  }

  // 5. Execute Jump (or Auto-Bounce!)
  const consumeJumpStamina = (cost = STAMINA_JUMP_COST) => {
    if (p.jetpackRemainingSec > 0) return;
    p.stamina = Math.max(0, p.stamina - cost);
    if (p.stamina <= STAMINA_LOW_THRESHOLD && !p.pendingStaminaQuiz) {
      p.pendingStaminaQuiz = true;
      state.bannerText = '⚡ Stamina menipis! Mendarat di pijakan untuk isi ulang';
      state.bannerTimerSec = 3.0;
    }
  };

  if (p.jetpackRemainingSec > 0) {
    p.jetpackRemainingSec = Math.max(0, p.jetpackRemainingSec - dt);
    p.vy = JETPACK_VY;
    p.grounded = false;
    p.groundedPlatformId = null;
  } else if (state.config.controlStyle === 'auto_bounce') {
    if (p.grounded) {
      p.vy = JUMP_VY;
      p.grounded = false;
      p.groundedPlatformId = null;
      p.coyoteTimerSec = 0;
      p.jumpBufferTimerSec = 0;
      p.squashX = 0.84;
      p.squashY = 1.2;
      consumeJumpStamina(STAMINA_JUMP_COST);
      events.jumped = true;
    }
  } else {
    // Manual Mode: Buffered ground/coyote jump OR Double Jump
    if (p.jumpBufferTimerSec > 0 && (p.grounded || p.coyoteTimerSec > 0)) {
      p.vy = JUMP_VY;
      p.grounded = false;
      p.groundedPlatformId = null;
      p.coyoteTimerSec = 0;
      p.jumpBufferTimerSec = 0;
      p.squashX = 0.85;
      p.squashY = 1.18;
      consumeJumpStamina(STAMINA_JUMP_COST);
      events.jumped = true;
    } else if (
      input.jumpJustPressed &&
      !p.grounded &&
      p.coyoteTimerSec <= 0 &&
      p.doubleJumpAvailable
    ) {
      p.vy = DOUBLE_JUMP_VY;
      p.doubleJumpAvailable = false;
      p.jumpBufferTimerSec = 0;
      p.squashX = 0.84;
      p.squashY = 1.18;
      consumeJumpStamina(STAMINA_DOUBLE_JUMP_COST);
      events.doubleJumped = true;
    }

    // Variable Jump Cut on early release while rising
    if (input.jumpJustReleased && p.vy < -220) {
      p.vy *= 0.52;
    }
  }

  // 6. Vertical gravity, Geyser Angin Updraft Lift & movement
  let insideUpdraft = false;
  if (!p.grounded && p.jetpackRemainingSec <= 0) {
    for (const plat of state.platforms) {
      if (plat.kind !== 'updraft_geyser') continue;
      if (
        Math.abs(p.x - plat.x) <= 44 &&
        p.y <= plat.y + 8 &&
        p.y >= plat.y - UPDRAFT_COLUMN_HEIGHT
      ) {
        insideUpdraft = true;
        break;
      }
    }
  }

  if (insideUpdraft) {
    events.inUpdraft = true;
    if (!p.wasInUpdraft) {
      events.enteredUpdraft = true;
    }
    p.wasInUpdraft = true;
    p.doubleJumpAvailable = true;
    p.vy = Math.max(UPDRAFT_TARGET_VY, p.vy - 2450 * dt);
    p.y += p.vy * dt;
  } else {
    p.wasInUpdraft = false;
    if (!p.grounded) {
      if (p.jetpackRemainingSec <= 0) {
        p.vy = Math.min(MAX_FALL_SPEED, p.vy + GRAVITY * dt);
      }
      p.y += p.vy * dt;
    } else if (p.groundedPlatformId) {
      const plat = state.platforms.find((pl) => pl.id === p.groundedPlatformId);
      if (!plat) {
        p.grounded = false;
        p.groundedPlatformId = null;
      } else {
        const halfSpan = plat.width * 0.5 + PLAYER_HALF_WIDTH * 0.65;
        if (Math.abs(p.x - plat.x) > halfSpan) {
          p.grounded = false;
          p.groundedPlatformId = null;
        } else {
          p.y = plat.y + plat.dipOffset;
        }
      }
    }
  }

  // 7. One-Way Swept Platform Landing Collision (with Ledge Assist)
  let landedPlatform: SkyPlatform | null = null;
  if (!p.grounded && p.vy >= 0) {
    for (const plat of state.platforms) {
      const surfaceY = plat.y + plat.dipOffset;
      const halfReach = plat.width * 0.5 + LEDGE_ASSIST_PX;
      if (Math.abs(p.x - plat.x) > halfReach) continue;

      if (prevY <= surfaceY + 8 && p.y >= surfaceY - 2) {
        landedPlatform = plat;
        p.y = surfaceY;
        break;
      }
    }
  }

  const nextLockedSummitIdx =
    state.unlockedSummitIndex < state.summitCount
      ? state.unlockedSummitIndex + 1
      : null;
  const nextGatePlat =
    nextLockedSummitIdx !== null
      ? state.platforms.find(
          (pl) => pl.isCheckpoint && pl.checkpointSummitIndex === nextLockedSummitIdx,
        ) ?? null
      : null;

  const activateCheckpointGate = (summitIdx: number) => {
    const gateQuota = Math.max(1, QUESTIONS_PER_CHECKPOINT_GATE);
    const gateAltM = (summitIdx - 1) * SUMMIT_INTERVAL_M;
    state.safetyFloorAltitudeM = Math.max(state.safetyFloorAltitudeM, gateAltM);
    state.maxAltitudeM = Math.max(
      state.maxAltitudeM,
      Math.min(altitudeFromWorldY(p.y), summitIdx * SUMMIT_INTERVAL_M),
    );
    events.unlockedCheckpointSummit = summitIdx;

    if (state.questions.length === 0) {
      state.unlockedSummitIndex = summitIdx;
      state.relicsUnlocked = Math.min(state.summitCount, summitIdx);
      state.safetyFloorAltitudeM = summitIdx * SUMMIT_INTERVAL_M;
      if (summitIdx >= state.summitCount) {
        state.maxAltitudeM = state.targetAltitudeM;
        state.finalGateCleared = true;
        state.phase = 'finished';
        state.bannerText = '👑 Singgasana Puncak Tercapai!';
        state.bannerTimerSec = 3.0;
        events.reachedFinalSummit = true;
      }
      return;
    }

    p.pendingCheckpointSummit = summitIdx;
    state.checkpointGateTotal = gateQuota;
    state.checkpointGateRemaining = gateQuota;
    state.pendingFinalSummitCompletion = summitIdx >= state.summitCount;
  };

  if (landedPlatform) {
    landedPlatform.visited = true;
    p.doubleJumpAvailable = true;
    p.squashX = 1.22;
    p.squashY = 0.78;

    if (landedPlatform.kind === 'cloud_dip') {
      landedPlatform.dipVelocity = 155;
      events.cloudDipped = true;
    }

    if (landedPlatform.kind === 'spring_gold') {
      p.vy = SPRING_VY;
      p.grounded = false;
      p.groundedPlatformId = null;
      p.squashX = 0.8;
      p.squashY = 1.26;
      events.springLaunched = true;
    } else {
      p.vy = 0;
      p.grounded = true;
      p.groundedPlatformId = landedPlatform.id;
    }

    // Trigger Mandatory Checkpoint Gate when landing on checkpoint OR any platform at/above locked gate height!
    if (
      landedPlatform.isCheckpoint &&
      landedPlatform.checkpointSummitIndex > state.unlockedSummitIndex
    ) {
      p.vy = 0;
      p.grounded = true;
      p.groundedPlatformId = landedPlatform.id;
      p.jetpackRemainingSec = 0;
      activateCheckpointGate(landedPlatform.checkpointSummitIndex);
    } else if (nextGatePlat && landedPlatform.y <= nextGatePlat.y + 1) {
      p.x = nextGatePlat.x;
      p.y = nextGatePlat.y;
      p.vx = 0;
      p.vy = 0;
      p.grounded = true;
      p.groundedPlatformId = nextGatePlat.id;
      p.jetpackRemainingSec = 0;
      activateCheckpointGate(nextGatePlat.checkpointSummitIndex);
    }

    if (events.reachedFinalSummit) {
      return events;
    }

    // Land-Safe Question Trigger: ONLY fires when grounded on a non-spring platform!
    if (
      p.grounded &&
      (p.pendingStaminaQuiz || p.pendingCheckpointSummit !== null) &&
      state.questions.length > 0
    ) {
      const draw = drawNextQuestionIndex(state);
      state.deckQueue = draw.deckQueue;
      state.priorityRetryQueue = draw.priorityRetryQueue;
      state.activeQuestionIndex = draw.nextIdx;
      state.activeQuestionWrongAttempted = false;
      state.activeQuestionSolved = false;
      state.pendingQuestionFromCheckpoint = p.pendingCheckpointSummit !== null;
      p.pendingStaminaQuiz = false;
      state.phase = 'question';
      events.enteredQuestion = true;
    }
  } else if (
    nextGatePlat &&
    p.y < nextGatePlat.y - 150 &&
    state.unlockedSummitIndex < nextGatePlat.checkpointSummitIndex
  ) {
    // Anti-Bypass Cloud Barrier: prevent Jetpack/Spring/Geyser from flying past a locked Pos Checkpoint
    p.x = nextGatePlat.x;
    p.y = nextGatePlat.y;
    p.vx = 0;
    p.vy = 0;
    p.grounded = true;
    p.groundedPlatformId = nextGatePlat.id;
    p.jetpackRemainingSec = 0;
    activateCheckpointGate(nextGatePlat.checkpointSummitIndex);

    if (!events.reachedFinalSummit && state.questions.length > 0) {
      const draw = drawNextQuestionIndex(state);
      state.deckQueue = draw.deckQueue;
      state.priorityRetryQueue = draw.priorityRetryQueue;
      state.activeQuestionIndex = draw.nextIdx;
      state.activeQuestionWrongAttempted = false;
      state.activeQuestionSolved = false;
      state.pendingQuestionFromCheckpoint = true;
      p.pendingStaminaQuiz = false;
      state.phase = 'question';
      events.enteredQuestion = true;
    } else if (events.reachedFinalSummit) {
      return events;
    }
  }

  // 8. Lantai Awan Pelangi Pengaman (Zero Minus & Zero Drop Below Unlocked Zone!)
  const safetyFloorY = worldYFromAltitude(state.safetyFloorAltitudeM);
  if (p.y > safetyFloorY) {
    p.y = safetyFloorY;
    p.vy = JUMP_VY * 1.04;
    p.grounded = false;
    p.groundedPlatformId = null;
    p.doubleJumpAvailable = true;
    p.squashX = 1.24;
    p.squashY = 0.76;
    events.safetyBounced = true;
    state.bannerText = '🌈 Lantai Awan Pelangi Melindungimu!';
    state.bannerTimerSec = 1.8;

    // If stamina was exhausted and player hit safety floor, trigger quiz cleanly on bounce
    if (p.pendingStaminaQuiz && state.questions.length > 0) {
      const draw = drawNextQuestionIndex(state);
      state.deckQueue = draw.deckQueue;
      state.priorityRetryQueue = draw.priorityRetryQueue;
      state.activeQuestionIndex = draw.nextIdx;
      state.activeQuestionWrongAttempted = false;
      state.activeQuestionSolved = false;
      state.pendingQuestionFromCheckpoint = false;
      p.pendingStaminaQuiz = false;
      state.phase = 'question';
      events.enteredQuestion = true;
    }
  }

  // 9. Collect Pickups (Air Crystals & Gold Stars)
  const playerCenterY = p.y - PLAYER_HEIGHT * 0.5;
  for (const pk of state.pickups) {
    if (pk.collected) continue;
    const dx = pk.x - p.x;
    const dy = pk.y - playerCenterY;
    if (dx * dx + dy * dy <= 34 * 34) {
      pk.collected = true;
      if (pk.kind === 'wind_crystal') {
        p.stamina = Math.min(STAMINA_MAX, p.stamina + STAMINA_CRYSTAL_GAIN);
        if (p.stamina >= STAMINA_CRYSTAL_CLEAR_QUIZ_THRESHOLD) {
          p.pendingStaminaQuiz = false;
        }
        state.crystalsCollected += 1;
        events.collectedCrystal = true;
      } else {
        state.starsCollected += 1;
        if (state.config.playMode === 'local_teams' && state.relayTeams[state.activeTeamIndex]) {
          state.relayTeams[state.activeTeamIndex].starsCollected += 1;
          state.relayTeams[state.activeTeamIndex].score += SCORE_STAR_BONUS;
        }
        events.collectedStar = true;
      }
    }
  }

  // 10. Relax Squash-and-Stretch back toward (1, 1)
  const relax = Math.min(1, 14 * dt);
  p.squashX += (1 - p.squashX) * relax;
  p.squashY += (1 - p.squashY) * relax;

  // 11. Track Max Altitude (capped at next locked gate altitude) & Look-Ahead Camera
  const gateCapAltM =
    state.unlockedSummitIndex < state.summitCount
      ? (state.unlockedSummitIndex + 1) * SUMMIT_INTERVAL_M
      : state.targetAltitudeM;
  const currentAltM = Math.min(gateCapAltM, altitudeFromWorldY(p.y));
  if (currentAltM > state.maxAltitudeM) {
    state.maxAltitudeM = currentAltM;
  }
  if (state.config.playMode === 'local_teams' && state.relayTeams[state.activeTeamIndex]) {
    state.relayTeams[state.activeTeamIndex].maxAltitudeM = Math.max(
      state.relayTeams[state.activeTeamIndex].maxAltitudeM,
      currentAltM,
    );
  }

  const targetCameraY = p.y - 110;
  state.cameraY += (targetCameraY - state.cameraY) * Math.min(1, 8.5 * dt);

  return events;
}

function normalizeText(raw: string): string {
  return raw.trim().toLowerCase();
}

export function isSkyAnswerCorrect(
  question: SkyQuestion,
  submission: SkyAnswerSubmission,
): boolean {
  switch (question.sourceType) {
    case 'pilihan_ganda':
    case 'boolean': {
      if (submission.kind !== 'choice') return false;
      const expected = new Set(question.correctOptions.map(normalizeText));
      const chosen = new Set(submission.selectedTexts.map(normalizeText));
      if (expected.size === 0 || chosen.size !== expected.size) return false;
      for (const e of expected) {
        if (!chosen.has(e)) return false;
      }
      return true;
    }

    case 'group': {
      if (submission.kind !== 'group') return false;
      for (const entry of question.groupEntries) {
        const picked = submission.assignments[entry.teks];
        if (!picked || normalizeText(picked) !== normalizeText(entry.kategori)) {
          return false;
        }
      }
      return true;
    }

    case 'pair': {
      if (submission.kind !== 'pair') return false;
      for (const entry of question.pairEntries) {
        const picked = submission.pairs[entry.kiri];
        if (!picked || normalizeText(picked) !== normalizeText(entry.kanan)) {
          return false;
        }
      }
      return true;
    }

    case 'sequence': {
      if (submission.kind !== 'sequence') return false;
      if (submission.order.length !== question.sequenceSteps.length) {
        return false;
      }
      return question.sequenceSteps.every(
        (step, idx) => normalizeText(submission.order[idx] ?? '') === normalizeText(step),
      );
    }

    default:
      return false;
  }
}

export function evaluateSkyQuestionAnswer(
  state: SkyClimbState,
  submission: SkyAnswerSubmission,
): {nextState: SkyClimbState; outcome: SkyAnswerOutcome} {
  const question = getActiveSkyQuestion(state);
  if (!question || state.activeQuestionIndex === null) {
    return {
      nextState: state,
      outcome: {
        isCorrect: false,
        isFirstTry: false,
        pointsAwarded: 0,
        staminaRestoredTo: state.player.stamina,
        jetpackAwarded: false,
        pembahasan: '',
        checkpointGateTotal: state.checkpointGateTotal,
        checkpointGateRemaining: state.checkpointGateRemaining,
        checkpointCleared: false,
      },
    };
  }

  const isCorrect = isSkyAnswerCorrect(question, submission);
  const alreadyRecordedFirstSeen =
    Object.prototype.hasOwnProperty.call(state.firstSeenOutcomes, question.id);
  const isFirstTry = !state.activeQuestionWrongAttempted;

  const nextFirstSeen = {...state.firstSeenOutcomes};
  if (!alreadyRecordedFirstSeen) {
    nextFirstSeen[question.id] = isCorrect && isFirstTry;
  }

  if (isCorrect) {
    const streak = state.currentStreak + 1;
    const pointsAwarded = isFirstTry
      ? SCORE_QUESTION_FIRST_TRY_BASE +
        Math.min(SCORE_QUESTION_STREAK_CAP, (streak - 1) * SCORE_QUESTION_STREAK_STEP)
      : SCORE_QUESTION_RETRY;
    const jetpackAwarded = isFirstTry;

    const isCheckpoint = state.pendingQuestionFromCheckpoint;
    const nextGateRemaining = isCheckpoint
      ? Math.max(0, state.checkpointGateRemaining - 1)
      : state.checkpointGateRemaining;
    const gateCleared = isCheckpoint && nextGateRemaining === 0;

    let nextUnlockedSummit = state.unlockedSummitIndex;
    let nextRelicsUnlocked = state.relicsUnlocked;
    let nextSafetyFloorM = state.safetyFloorAltitudeM;
    let nextFinalGateCleared = state.finalGateCleared;

    if (gateCleared && state.player.pendingCheckpointSummit !== null) {
      nextUnlockedSummit = Math.max(
        state.unlockedSummitIndex,
        state.player.pendingCheckpointSummit,
      );
      nextRelicsUnlocked = Math.min(state.summitCount, nextUnlockedSummit);
      nextSafetyFloorM = nextUnlockedSummit * SUMMIT_INTERVAL_M;
      if (state.pendingFinalSummitCompletion) {
        nextFinalGateCleared = true;
      }
    }

    const nextRelayTeams = state.relayTeams.map((team, idx) =>
      idx === state.activeTeamIndex
        ? {
            ...team,
            score: team.score + pointsAwarded + (gateCleared ? SCORE_RELIC_BONUS : 0),
            correctCount: team.correctCount + 1,
            summitsCleared: team.summitsCleared + (gateCleared ? 1 : 0),
          }
        : team,
    );

    const nextState: SkyClimbState = {
      ...state,
      firstSeenOutcomes: nextFirstSeen,
      questionsCycled: state.questionsCycled + 1,
      activeQuestionWrongAttempted: false,
      activeQuestionSolved: true,
      questionPoints: state.questionPoints + pointsAwarded,
      currentStreak: streak,
      bestStreak: Math.max(state.bestStreak, streak),
      checkpointGateRemaining: nextGateRemaining,
      unlockedSummitIndex: nextUnlockedSummit,
      relicsUnlocked: nextRelicsUnlocked,
      safetyFloorAltitudeM: nextSafetyFloorM,
      finalGateCleared: nextFinalGateCleared,
      relayTeams: nextRelayTeams,
      player: {
        ...state.player,
        stamina: STAMINA_MAX,
        pendingStaminaQuiz: false,
        jetpackCharges: state.player.jetpackCharges + (jetpackAwarded ? 1 : 0),
      },
    };

    return {
      nextState,
      outcome: {
        isCorrect: true,
        isFirstTry,
        pointsAwarded,
        staminaRestoredTo: STAMINA_MAX,
        jetpackAwarded,
        pembahasan: question.pembahasan,
        checkpointGateTotal: state.checkpointGateTotal,
        checkpointGateRemaining: nextGateRemaining,
        checkpointCleared: gateCleared,
      },
    };
  }

  // Wrong attempt: no free 85% stamina! Queue for Cyclic Mastery Deck retry and require retry / gate mastery.
  const retryQueue = state.priorityRetryQueue.includes(state.activeQuestionIndex)
    ? [...state.priorityRetryQueue]
    : [...state.priorityRetryQueue, state.activeQuestionIndex];

  const nextRelayTeamsOnWrong = state.relayTeams.map((team, idx) =>
    idx === state.activeTeamIndex
      ? {...team, wrongCount: team.wrongCount + 1}
      : team,
  );

  const preservedStamina = Math.round(state.player.stamina);
  const nextState: SkyClimbState = {
    ...state,
    firstSeenOutcomes: nextFirstSeen,
    priorityRetryQueue: retryQueue,
    activeQuestionWrongAttempted: true,
    activeQuestionSolved: false,
    wrongAttempts: state.wrongAttempts + 1,
    currentStreak: 0,
    relayTeams: nextRelayTeamsOnWrong,
  };

  return {
    nextState,
    outcome: {
      isCorrect: false,
      isFirstTry: false,
      pointsAwarded: 0,
      staminaRestoredTo: preservedStamina,
      jetpackAwarded: false,
      pembahasan: question.pembahasan,
      checkpointGateTotal: state.checkpointGateTotal,
      checkpointGateRemaining: state.checkpointGateRemaining,
      checkpointCleared: false,
    },
  };
}

export function resumeClimbAfterQuestion(
  state: SkyClimbState,
  options?: {fromTimeout?: boolean},
): SkyClimbState {
  if (state.phase !== 'question') return state;
  const fromTimeout = Boolean(options?.fromTimeout);

  if (state.activeQuestionSolved) {
    // More questions remaining in this Pos Checkpoint Gate -> advance immediately to next gate question!
    if (
      state.pendingQuestionFromCheckpoint &&
      state.checkpointGateRemaining > 0 &&
      state.questions.length > 0 &&
      !fromTimeout
    ) {
      const draw = drawNextQuestionIndex(state);
      return {
        ...state,
        phase: 'question',
        deckQueue: draw.deckQueue,
        priorityRetryQueue: draw.priorityRetryQueue,
        activeQuestionIndex: draw.nextIdx,
        activeQuestionWrongAttempted: false,
        activeQuestionSolved: false,
        pendingQuestionFromCheckpoint: true,
      };
    }

    // Final Summit Gate cleared -> Victory Podium!
    if (state.pendingFinalSummitCompletion && state.checkpointGateRemaining === 0) {
      return {
        ...state,
        phase: 'finished',
        activeQuestionIndex: null,
        activeQuestionWrongAttempted: false,
        activeQuestionSolved: false,
        pendingQuestionFromCheckpoint: false,
        pendingFinalSummitCompletion: false,
        checkpointGateTotal: 0,
        checkpointGateRemaining: 0,
        unlockedSummitIndex: state.summitCount,
        relicsUnlocked: state.summitCount,
        safetyFloorAltitudeM: state.targetAltitudeM,
        maxAltitudeM: state.targetAltitudeM,
        finalGateCleared: true,
        bannerText: '👑 Singgasana Puncak Tercapai!',
        bannerTimerSec: 3.0,
        player: {
          ...state.player,
          stamina: STAMINA_MAX,
          pendingStaminaQuiz: false,
          pendingCheckpointSummit: null,
        },
      };
    }

    // Gate cleared (or Stamina Quiz solved) -> resume climb!
    const shouldRotateTeam =
      state.config.playMode === 'local_teams' &&
      state.pendingQuestionFromCheckpoint &&
      state.checkpointGateRemaining === 0 &&
      state.relayTeams.length > 1 &&
      state.unlockedSummitIndex < state.summitCount;

    const nextTeamIndex = shouldRotateTeam
      ? (state.activeTeamIndex + 1) % state.relayTeams.length
      : state.activeTeamIndex;

    return {
      ...state,
      phase: 'climbing',
      activeQuestionIndex: null,
      activeQuestionWrongAttempted: false,
      activeQuestionSolved: false,
      pendingQuestionFromCheckpoint: false,
      checkpointGateTotal: 0,
      checkpointGateRemaining: 0,
      activeTeamIndex: nextTeamIndex,
      pendingTeamHandover: shouldRotateTeam,
      player: {
        ...state.player,
        stamina: STAMINA_MAX,
        pendingStaminaQuiz: false,
        pendingCheckpointSummit: null,
      },
    };
  }

  // Question NOT solved yet (wrong attempt or online timeout):
  // Mandatory Checkpoint Gate cannot be bypassed in solo/bot/local modes!
  if (
    state.pendingQuestionFromCheckpoint &&
    !fromTimeout &&
    state.questions.length > 0
  ) {
    const draw = drawNextQuestionIndex(state);
    return {
      ...state,
      phase: 'question',
      deckQueue: draw.deckQueue,
      priorityRetryQueue: draw.priorityRetryQueue,
      activeQuestionIndex: draw.nextIdx,
      activeQuestionWrongAttempted: false,
      activeQuestionSolved: false,
      questionsCycled: state.questionsCycled + 1,
      pendingQuestionFromCheckpoint: true,
    };
  }

  // Online timeout OR Stamina Quiz emergency exit: only 30% emergency stamina, 0 relic/gate reward!
  let nextUnlockedSummit = state.unlockedSummitIndex;
  let nextSafetyFloorM = state.safetyFloorAltitudeM;
  if (fromTimeout && state.pendingQuestionFromCheckpoint && state.player.pendingCheckpointSummit !== null) {
    nextUnlockedSummit = Math.max(
      state.unlockedSummitIndex,
      state.player.pendingCheckpointSummit,
    );
    nextSafetyFloorM = nextUnlockedSummit * SUMMIT_INTERVAL_M;
    if (state.pendingFinalSummitCompletion) {
      return {
        ...state,
        phase: 'finished',
        activeQuestionIndex: null,
        activeQuestionWrongAttempted: false,
        activeQuestionSolved: false,
        pendingQuestionFromCheckpoint: false,
        pendingFinalSummitCompletion: false,
        checkpointGateTotal: 0,
        checkpointGateRemaining: 0,
        unlockedSummitIndex: state.summitCount,
        safetyFloorAltitudeM: state.targetAltitudeM,
        maxAltitudeM: state.targetAltitudeM,
        questionsCycled: state.questionsCycled + 1,
        player: {
          ...state.player,
          stamina: Math.max(state.player.stamina, STAMINA_WRONG_RECOVERY_CAP),
          pendingStaminaQuiz: false,
          pendingCheckpointSummit: null,
        },
      };
    }
  }

  return {
    ...state,
    phase: 'climbing',
    activeQuestionIndex: null,
    activeQuestionWrongAttempted: false,
    activeQuestionSolved: false,
    pendingQuestionFromCheckpoint: false,
    pendingFinalSummitCompletion: false,
    checkpointGateTotal: 0,
    checkpointGateRemaining: 0,
    unlockedSummitIndex: nextUnlockedSummit,
    safetyFloorAltitudeM: nextSafetyFloorM,
    questionsCycled: state.questionsCycled + 1,
    player: {
      ...state.player,
      stamina: Math.max(state.player.stamina, STAMINA_WRONG_RECOVERY_CAP),
      pendingStaminaQuiz: false,
      pendingCheckpointSummit: null,
    },
  };
}

export function computeSkyTotalScore(state: SkyClimbState): number {
  const reachedFinalWithGate =
    state.finalGateCleared ||
    (state.questions.length === 0 && state.maxAltitudeM >= state.targetAltitudeM - 0.5);
  return (
    state.questionPoints +
    Math.round(state.maxAltitudeM * SCORE_ALTITUDE_PER_METER) +
    state.starsCollected * SCORE_STAR_BONUS +
    state.relicsUnlocked * SCORE_RELIC_BONUS +
    (reachedFinalWithGate ? SCORE_FINAL_SUMMIT_BONUS : 0)
  );
}

export function computeSkyResultSummary(state: SkyClimbState): {
  totalScore: number;
  stars: 1 | 2 | 3;
  uniqueFirstTryCorrect: number;
  totalUniqueQuestions: number;
  attemptedUniqueQuestions: number;
  accuracyRatio: number;
  summitProgressRatio: number;
  reachedSummit: boolean;
} {
  const totalPackQuestions = Math.max(1, state.questions.length);
  const outcomes = Object.values(state.firstSeenOutcomes);
  const attemptedUniqueQuestions = outcomes.length;
  const minExpectedQuestions = Math.min(
    totalPackQuestions,
    state.summitCount * QUESTIONS_PER_CHECKPOINT_GATE,
  );
  const evaluationDenominator = Math.max(
    1,
    attemptedUniqueQuestions,
    minExpectedQuestions,
  );
  const uniqueFirstTryCorrect = Math.min(
    evaluationDenominator,
    outcomes.filter(Boolean).length,
  );
  const accuracyRatio = uniqueFirstTryCorrect / evaluationDenominator;
  const summitProgressRatio = Math.min(
    1,
    state.maxAltitudeM / Math.max(1, state.targetAltitudeM),
  );
  const weighted = accuracyRatio * 0.75 + summitProgressRatio * 0.25;
  const stars: 1 | 2 | 3 = weighted >= 0.78 ? 3 : weighted >= 0.5 ? 2 : 1;

  return {
    totalScore: computeSkyTotalScore(state),
    stars,
    uniqueFirstTryCorrect,
    totalUniqueQuestions: totalPackQuestions,
    attemptedUniqueQuestions,
    accuracyRatio,
    summitProgressRatio,
    reachedSummit: state.maxAltitudeM >= state.targetAltitudeM - 0.5,
  };
}

export interface SkySessionScorePayload extends SessionScoreRecord {
  device_class: 'mobile' | 'tablet' | 'laptop' | 'ifp';
  game_mode: PlayMode;
  total_items: number;
  score: number;
  stars: 1 | 2 | 3;
  correct_first_try: number;
  wrong_attempts: number;
  best_streak: number;
  control_style: SkyControlStyle;
  mascot_id: SkyMascotId;
  graphics_quality: SkyGraphicsQuality;
  screen_orientation: 'landscape' | 'portrait';
  questions_cycled: number;
  max_altitude_m: number;
  relics_unlocked: number;
  stars_collected: number;
}

export function buildSkySessionScorePayload(params: {
  state: SkyClimbState;
  pack: QuestionPackRecord;
  deviceClass: ReturnType<typeof classifySkyDevice>;
  screenOrientation: 'landscape' | 'portrait';
}): SkySessionScorePayload {
  const summary = computeSkyResultSummary(params.state);
  const nowMs = Date.now();
  const duration = Math.max(1, Math.round(params.state.elapsedSec));
  const mappedDevice: SkySessionScorePayload['device_class'] =
    params.deviceClass === 'ifp_4k'
      ? 'ifp'
      : params.deviceClass === 'hp_landscape' ||
          params.deviceClass === 'hp_portrait'
        ? 'mobile'
        : params.deviceClass === 'tablet'
          ? 'tablet'
          : 'laptop';

  let teamNames: [string, string] = [
    'Pendaki Langit',
    `${Math.round(params.state.maxAltitudeM)}m`,
  ];
  let teamSize = 1;
  let winner: SessionWinnerSide = 'left';

  if (params.state.config.playMode === 'vs_bot' || params.state.config.playMode === 'online_match') {
    const rivalScore = params.state.rival?.score ?? 0;
    teamNames = [
      'Pendaki Utama',
      params.state.rival?.displayName ?? 'Penantang',
    ];
    winner =
      summary.totalScore > rivalScore
        ? 'left'
        : rivalScore > summary.totalScore
          ? 'right'
          : 'draw';
  } else if (
    params.state.config.playMode === 'local_teams' &&
    params.state.relayTeams.length >= 2
  ) {
    const sorted = [...params.state.relayTeams].sort((a, b) => b.score - a.score);
    teamNames = [sorted[0].name, sorted[1].name];
    teamSize = params.state.relayTeams.length;
    winner =
      sorted[0].score === sorted[1].score
        ? 'draw'
        : sorted[0].index === 0
          ? 'left'
          : 'right';
  }

  return {
    id: `score-sky-${nowMs.toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    game_id: SKY_CLIMB_GAME_ID,
    package_id: params.pack.id,
    grade: params.pack.kelas || params.pack.level,
    phase: params.pack.phase,
    subject: params.pack.subject,
    team_names: teamNames,
    team_size: teamSize,
    target_steps: params.state.targetAltitudeM,
    turn_mode: params.state.config.playMode,
    correct_count: summary.uniqueFirstTryCorrect,
    incorrect_count: params.state.wrongAttempts,
    timeout_count: 0,
    final_position: summary.totalScore,
    winner,
    duration,
    completed_at: nowMs,
    synced: false,
    device_class: mappedDevice,
    game_mode: params.state.config.playMode,
    total_items: params.state.questions.length,
    score: summary.totalScore,
    stars: summary.stars,
    correct_first_try: summary.uniqueFirstTryCorrect,
    wrong_attempts: params.state.wrongAttempts,
    best_streak: params.state.bestStreak,
    control_style: params.state.config.controlStyle,
    mascot_id: params.state.config.mascotId,
    graphics_quality: params.state.config.graphicsQuality,
    screen_orientation: params.screenOrientation,
    questions_cycled: params.state.questionsCycled,
    max_altitude_m: Math.round(params.state.maxAltitudeM),
    relics_unlocked: params.state.relicsUnlocked,
    stars_collected: params.state.starsCollected,
  };
}
