import {
  BOT_PROFILES,
  getChildSafeReaction,
  isMultiSelectMcq,
  recordToUniversalItem,
  type BotDifficulty,
  type ChildSafeReactionId,
  type OpponentKind,
  type QuestionItemRecord,
  type QuestionPackRecord,
  type SessionScoreRecord,
  type SessionWinnerSide,
} from '../../sdk';
import {
  COMBO_MAX_METERS,
  COMBO_MAX_POINTS,
  COMBO_STEP_METERS,
  COMBO_STEP_POINTS,
  COUNTDOWN_STEP_MS,
  DEFAULT_LOCAL_TEAM_NAMES,
  DEFAULT_SECTOR_COUNT,
  FALLBACK_GRAND_PRIX_QUESTIONS,
  ITEM_EFFECT_CONFIG,
  KART_IDS,
  MAX_HEARTS,
  NITRO_REWARDS,
  NITRO_THRESHOLDS_MS,
  OBSTACLE_EFFECT_CONFIG,
  ONLINE_SECTOR_TIMEOUT_MS,
  PODIUM_BONUS_BY_RANK,
  QUIZ_KART_GAME_ID,
  REACTION_BUBBLE_DURATION_MS,
  READING_FRIENDLY_SECTOR_TIMER_MS,
  SPRINT_DURATION_MS,
  STANDARD_SECTOR_TIMER_MS,
  TEAM_COLOR_IDS,
} from './constants';
import type {
  GrandPrixConfig,
  GrandPrixOption,
  GrandPrixQuestion,
  GrandPrixRaceState,
  GrandPrixRankingSummary,
  GrandPrixResultSummary,
  KartId,
  NitroTier,
  RaceTempoId,
  RacerState,
  SectorOutcome,
  SprintObstacleKind,
  SprintPowerUpKind,
  TeamColorId,
  TrackEntity,
  TrackLane,
} from './types';

export interface OnlineRacerSeed {
  readonly id: string;
  readonly name: string;
  readonly isLocalPlayer: boolean;
  readonly opponentKind: OpponentKind | 'self';
  readonly kartId?: KartId;
  readonly colorId?: TeamColorId;
}

export interface ExtractedQuestionBundle {
  readonly questions: readonly GrandPrixQuestion[];
  readonly skippedMultiSelectCount: number;
  readonly usedFallbackQuestions: boolean;
}

export interface SectorAnswerResult {
  readonly accepted: boolean;
  readonly nextState: GrandPrixRaceState;
  readonly outcome: SectorOutcome | null;
}

export interface SprintCollisionEvent {
  readonly entityId: string;
  readonly kind: TrackEntity['kind'];
  readonly category: 'item' | 'obstacle';
  readonly absorbedByShield: boolean;
  readonly collectedByMagnet: boolean;
}

export interface SprintTickResult {
  readonly nextState: GrandPrixRaceState;
  readonly events: readonly SprintCollisionEvent[];
  readonly sprintFinished: boolean;
}

const OPTION_LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'] as const;

export function sanitizeRacerName(raw: string, fallback: string): string {
  const cleaned = raw.trim().replace(/\s+/g, ' ').slice(0, 16);
  return cleaned.length > 0 ? cleaned : fallback;
}

export function extractGrandPrixQuestions(
  records: readonly QuestionItemRecord[],
): ExtractedQuestionBundle {
  let skippedMultiSelectCount = 0;
  const playable: GrandPrixQuestion[] = [];

  const sorted = [...records].sort((a, b) => a.order - b.order);

  for (const record of sorted) {
    if (
      record.questionType !== 'pilihan_ganda' &&
      record.questionType !== 'boolean'
    ) {
      continue;
    }

    if (record.questionType === 'pilihan_ganda' && isMultiSelectMcq(record)) {
      skippedMultiSelectCount += 1;
      continue;
    }

    const universal = recordToUniversalItem(record);
    if (!universal) continue;

    if (universal.tipe === 'pilihan_ganda') {
      const uniqueOptions = universal.opsi
        .map((opt) => String(opt ?? '').trim())
        .filter((opt) => opt.length > 0);
      if (uniqueOptions.length < 2) continue;

      const correctValue = universal.kunci.trim();
      if (!uniqueOptions.includes(correctValue)) continue;

      const options: GrandPrixOption[] = uniqueOptions.slice(0, 6).map((label, idx) => ({
        id: `${universal.id}-opt-${idx}`,
        letter: OPTION_LETTERS[idx] ?? String(idx + 1),
        label,
        value: label,
      }));

      playable.push({
        id: universal.id,
        questionType: 'pilihan_ganda',
        prompt: universal.pertanyaan.trim(),
        options,
        correctValue,
        pembahasan: universal.pembahasan?.trim() ?? '',
        visualType: universal.visual_type ?? 'none',
        visualContent: universal.visual_content ?? '',
        audioType: universal.audio_type ?? 'tts',
        audioContent: universal.audio_content ?? '',
        enableTts: universal.enable_tts ?? true,
        source: 'pack',
      });
    } else if (universal.tipe === 'boolean') {
      const trueLabel = universal.label_benar?.trim() || 'Benar';
      const falseLabel = universal.label_salah?.trim() || 'Salah';
      const normalizedKey = universal.kunci.trim().toLowerCase();
      const isFalseKey =
        normalizedKey === 'false' ||
        normalizedKey === 'salah' ||
        normalizedKey === falseLabel.toLowerCase();
      const correctValue = isFalseKey ? falseLabel : trueLabel;

      const options: GrandPrixOption[] = [
        {id: `${universal.id}-true`, letter: 'A', label: trueLabel, value: trueLabel},
        {id: `${universal.id}-false`, letter: 'B', label: falseLabel, value: falseLabel},
      ];

      playable.push({
        id: universal.id,
        questionType: 'boolean',
        prompt: universal.pertanyaan.trim(),
        options,
        correctValue,
        pembahasan: universal.pembahasan?.trim() ?? '',
        visualType: universal.visual_type ?? 'none',
        visualContent: universal.visual_content ?? '',
        audioType: universal.audio_type ?? 'tts',
        audioContent: universal.audio_content ?? '',
        enableTts: universal.enable_tts ?? true,
        source: 'pack',
      });
    }
  }

  if (playable.length === 0) {
    return {
      questions: FALLBACK_GRAND_PRIX_QUESTIONS,
      skippedMultiSelectCount,
      usedFallbackQuestions: true,
    };
  }

  return {
    questions: playable,
    skippedMultiSelectCount,
    usedFallbackQuestions: false,
  };
}

/**
 * Ensures fair question count across all play modes.
 * For `local_teams` (2–4 teams), rounds up to an exact multiple of team count
 * so every team receives equal turns.
 */
export function resolveTotalSectorCount(
  config: GrandPrixConfig,
  availableQuestionCount: number,
): number {
  const requested = Math.max(
    4,
    Math.min(20, Math.round(config.sectorCount || DEFAULT_SECTOR_COUNT)),
  );
  if (config.playMode === 'local_teams') {
    const teams = config.localTeamCount;
    const minTurnsPerTeam = 2;
    const base = Math.max(teams * minTurnsPerTeam, requested);
    const balanced = Math.ceil(base / teams) * teams;
    return Math.min(20, balanced);
  }
  return Math.min(requested, Math.max(4, availableQuestionCount));
}

export function buildRaceQuestionDeck(
  sourceQuestions: readonly GrandPrixQuestion[],
  totalSectors: number,
): readonly GrandPrixQuestion[] {
  const pool =
    sourceQuestions.length > 0 ? sourceQuestions : FALLBACK_GRAND_PRIX_QUESTIONS;
  const deck: GrandPrixQuestion[] = [];
  for (let i = 0; i < totalSectors; i += 1) {
    const base = pool[i % pool.length];
    deck.push({
      ...base,
      id: i < pool.length ? base.id : `${base.id}-lap-${Math.floor(i / pool.length) + 1}`,
    });
  }
  return deck;
}

export function evaluateNitroTier(
  isCorrect: boolean,
  reactionMs: number,
  tempo: RaceTempoId,
): NitroTier {
  if (!isCorrect) return 'slip';
  const clampedMs = Math.max(0, reactionMs);
  const thresholds = NITRO_THRESHOLDS_MS[tempo] ?? NITRO_THRESHOLDS_MS.standard;
  if (clampedMs <= thresholds.superNitroMaxMs) {
    return 'super_nitro';
  }
  if (clampedMs <= thresholds.turboMaxMs) {
    return 'turbo';
  }
  return 'cruise';
}

export function computeSectorMove(params: {
  readonly isCorrect: boolean;
  readonly reactionMs: number;
  readonly tempo: RaceTempoId;
  readonly currentStreak: number;
}): {
  readonly nitroTier: NitroTier;
  readonly newStreak: number;
  readonly baseMeters: number;
  readonly basePoints: number;
  readonly comboBonusMeters: number;
  readonly comboBonusPoints: number;
  readonly totalMeters: number;
  readonly totalPoints: number;
} {
  const nitroTier = evaluateNitroTier(
    params.isCorrect,
    params.reactionMs,
    params.tempo,
  );
  const reward = NITRO_REWARDS[nitroTier];

  if (!params.isCorrect) {
    return {
      nitroTier: 'slip',
      newStreak: 0,
      baseMeters: reward.meters,
      basePoints: 0,
      comboBonusMeters: 0,
      comboBonusPoints: 0,
      totalMeters: reward.meters,
      totalPoints: 0,
    };
  }

  const newStreak = params.currentStreak + 1;
  const comboSteps = Math.max(0, newStreak - 1);
  const comboBonusMeters = Math.min(
    COMBO_MAX_METERS,
    comboSteps * COMBO_STEP_METERS,
  );
  const comboBonusPoints = Math.min(
    COMBO_MAX_POINTS,
    comboSteps * COMBO_STEP_POINTS,
  );

  return {
    nitroTier,
    newStreak,
    baseMeters: reward.meters,
    basePoints: reward.points,
    comboBonusMeters,
    comboBonusPoints,
    totalMeters: reward.meters + comboBonusMeters,
    totalPoints: reward.points + comboBonusPoints,
  };
}

export function getSectorTimeLimitMs(config: GrandPrixConfig): number {
  if (config.playMode === 'online_match') {
    return ONLINE_SECTOR_TIMEOUT_MS;
  }
  return config.tempo === 'reading_friendly'
    ? READING_FRIENDLY_SECTOR_TIMER_MS
    : STANDARD_SECTOR_TIMER_MS;
}

function createRacerRecord(params: {
  id: string;
  name: string;
  isHuman: boolean;
  isLocalPlayer: boolean;
  opponentKind: OpponentKind | 'self' | 'local_team';
  kartId: KartId;
  colorId: TeamColorId;
  lane: TrackLane;
  rank: number;
}): RacerState {
  return {
    id: params.id,
    name: params.name,
    isHuman: params.isHuman,
    isLocalPlayer: params.isLocalPlayer,
    opponentKind: params.opponentKind,
    kartId: params.kartId,
    colorId: params.colorId,
    lane: params.lane,
    distanceMeters: 0,
    targetDistanceMeters: 0,
    score: 0,
    coins: 0,
    hearts: MAX_HEARTS,
    maxHearts: MAX_HEARTS,
    streak: 0,
    bestStreak: 0,
    correctCount: 0,
    wrongCount: 0,
    superNitroCount: 0,
    overtakes: 0,
    totalReactionMs: 0,
    answeredCount: 0,
    lastNitroTier: null,
    lastDeltaMeters: 0,
    lastDeltaPoints: 0,
    shieldActive: false,
    magnetActive: false,
    slipTimerSec: 0,
    rank: params.rank,
    activeReaction: null,
  };
}

function pickDistinctColor(used: Set<TeamColorId>, fallbackIdx: number): TeamColorId {
  for (const candidate of TEAM_COLOR_IDS) {
    if (!used.has(candidate)) {
      used.add(candidate);
      return candidate;
    }
  }
  return TEAM_COLOR_IDS[fallbackIdx % TEAM_COLOR_IDS.length];
}

function pickDistinctKart(used: Set<KartId>, fallbackIdx: number): KartId {
  for (const candidate of KART_IDS) {
    if (!used.has(candidate)) {
      used.add(candidate);
      return candidate;
    }
  }
  return KART_IDS[fallbackIdx % KART_IDS.length];
}

export function createInitialRacers(
  config: GrandPrixConfig,
  playerDisplayName = 'Pembalap Kamu',
  onlineParticipants?: readonly OnlineRacerSeed[],
): readonly RacerState[] {
  const safePlayerName = sanitizeRacerName(playerDisplayName, 'Pembalap Kamu');
  const usedColors = new Set<TeamColorId>([config.teamColorId]);
  const usedKarts = new Set<KartId>([config.kartId]);

  if (config.playMode === 'solo') {
    return [
      createRacerRecord({
        id: 'player-1',
        name: safePlayerName,
        isHuman: true,
        isLocalPlayer: true,
        opponentKind: 'self',
        kartId: config.kartId,
        colorId: config.teamColorId,
        lane: 0,
        rank: 1,
      }),
    ];
  }

  if (config.playMode === 'vs_bot') {
    const botCount = config.botRaceSize === 'duel_1v1' ? 1 : 3;
    const difficultyOrder: BotDifficulty[] =
      config.botDifficulty === 'hard'
        ? ['hard', 'medium', 'easy']
        : config.botDifficulty === 'easy'
          ? ['easy', 'medium', 'hard']
          : ['medium', 'easy', 'hard'];

    const racers: RacerState[] = [
      createRacerRecord({
        id: 'player-1',
        name: safePlayerName,
        isHuman: true,
        isLocalPlayer: true,
        opponentKind: 'self',
        kartId: config.kartId,
        colorId: config.teamColorId,
        lane: 0,
        rank: 1,
      }),
    ];

    const lanes: readonly TrackLane[] = [-1, 1, -1];
    for (let i = 0; i < botCount; i += 1) {
      const diff = difficultyOrder[i % difficultyOrder.length];
      const profile = BOT_PROFILES[diff] ?? BOT_PROFILES.medium;
      racers.push(
        createRacerRecord({
          id: `bot-${i + 1}`,
          name: botCount === 1 ? profile.displayName : `${profile.displayName} #${i + 1}`,
          isHuman: false,
          isLocalPlayer: false,
          opponentKind: 'bot',
          kartId: pickDistinctKart(usedKarts, i + 1),
          colorId: pickDistinctColor(usedColors, i + 1),
          lane: lanes[i % lanes.length],
          rank: i + 2,
        }),
      );
    }
    return racers;
  }

  if (config.playMode === 'local_teams') {
    const count = config.localTeamCount;
    const lanes: readonly TrackLane[] = [-1, 1, 0, -1];
    const racers: RacerState[] = [];
    for (let i = 0; i < count; i += 1) {
      const rawName = config.localTeamNames[i] ?? DEFAULT_LOCAL_TEAM_NAMES[i];
      const teamName = sanitizeRacerName(rawName, DEFAULT_LOCAL_TEAM_NAMES[i]);
      racers.push(
        createRacerRecord({
          id: `team-${i + 1}`,
          name: teamName,
          isHuman: true,
          isLocalPlayer: true,
          opponentKind: 'local_team',
          kartId: i === 0 ? config.kartId : KART_IDS[i % KART_IDS.length],
          colorId: TEAM_COLOR_IDS[i % TEAM_COLOR_IDS.length],
          lane: lanes[i % lanes.length],
          rank: i + 1,
        }),
      );
    }
    return racers;
  }

  // online_match
  if (onlineParticipants && onlineParticipants.length >= 2) {
    const lanes: readonly TrackLane[] = [0, -1, 1, 0];
    return onlineParticipants.slice(0, 4).map((p, idx) =>
      createRacerRecord({
        id: p.id,
        name: sanitizeRacerName(p.name, `Pembalap ${idx + 1}`),
        isHuman: p.opponentKind !== 'bot',
        isLocalPlayer: p.isLocalPlayer,
        opponentKind: p.opponentKind,
        kartId:
          p.kartId ?? (p.isLocalPlayer ? config.kartId : pickDistinctKart(usedKarts, idx)),
        colorId:
          p.colorId ??
          (p.isLocalPlayer ? config.teamColorId : pickDistinctColor(usedColors, idx)),
        lane: lanes[idx % lanes.length],
        rank: idx + 1,
      }),
    );
  }

  // Default 1v1 online fallback roster
  return [
    createRacerRecord({
      id: 'player-1',
      name: safePlayerName,
      isHuman: true,
      isLocalPlayer: true,
      opponentKind: 'self',
      kartId: config.kartId,
      colorId: config.teamColorId,
      lane: 0,
      rank: 1,
    }),
    createRacerRecord({
      id: 'online-rival-1',
      name: BOT_PROFILES[config.botDifficulty].displayName,
      isHuman: false,
      isLocalPlayer: false,
      opponentKind: 'bot',
      kartId: pickDistinctKart(usedKarts, 1),
      colorId: pickDistinctColor(usedColors, 1),
      lane: -1,
      rank: 2,
    }),
  ];
}

/**
 * Deterministic 3-lane track entities spawned during each 2.8s Sprint Nitro segment.
 * Always leaves at least one obstacle-free safe lane so kids are never unfairly trapped.
 */
export function generateSprintEntities(
  sectorIndex: number,
  seedOffset = 0,
): readonly TrackEntity[] {
  const lanes: readonly TrackLane[] = [-1, 0, 1];
  const powerUps: readonly SprintPowerUpKind[] = [
    'nitro_boost',
    'shield',
    'magnet',
  ];
  const obstacles: readonly SprintObstacleKind[] = [
    'traffic_cone',
    'oil_slick',
    'barrier',
  ];

  const hash = (sectorIndex + 1) * 31 + seedOffset * 17;
  const coinLaneA = lanes[hash % 3];
  const coinLaneB = lanes[(hash + 1) % 3];
  const powerUpKind = powerUps[sectorIndex % powerUps.length];
  const powerUpLane = lanes[(hash + 2) % 3];
  const obstacleKind = obstacles[sectorIndex % obstacles.length];
  // Guarantee obstacle sits in a different lane than the featured power-up
  const obstacleLane = lanes[(hash + 1) % 3];
  const secondObstacleKind = obstacles[(sectorIndex + 1) % obstacles.length];
  const secondObstacleLane = lanes[hash % 3];

  const entities: TrackEntity[] = [
    {
      id: `s${sectorIndex}-coin-1`,
      kind: 'star_coin',
      category: 'item',
      assetKey: ITEM_EFFECT_CONFIG.star_coin.assetKey,
      lane: coinLaneA,
      progressZ: 0.24,
      collectedOrHit: false,
    },
    {
      id: `s${sectorIndex}-obs-1`,
      kind: obstacleKind,
      category: 'obstacle',
      assetKey: OBSTACLE_EFFECT_CONFIG[obstacleKind].assetKey,
      lane: obstacleLane,
      progressZ: 0.42,
      collectedOrHit: false,
    },
    {
      id: `s${sectorIndex}-pow-1`,
      kind: powerUpKind,
      category: 'item',
      assetKey: ITEM_EFFECT_CONFIG[powerUpKind].assetKey,
      lane: powerUpLane,
      progressZ: 0.56,
      collectedOrHit: false,
    },
    {
      id: `s${sectorIndex}-coin-2`,
      kind: 'star_coin',
      category: 'item',
      assetKey: ITEM_EFFECT_CONFIG.star_coin.assetKey,
      lane: coinLaneB,
      progressZ: 0.72,
      collectedOrHit: false,
    },
    {
      id: `s${sectorIndex}-obs-2`,
      kind: secondObstacleKind,
      category: 'obstacle',
      assetKey: OBSTACLE_EFFECT_CONFIG[secondObstacleKind].assetKey,
      lane: secondObstacleLane,
      progressZ: 0.84,
      collectedOrHit: false,
    },
  ];

  return entities;
}

export function sortRacersForRanking(racers: readonly RacerState[]): RacerState[] {
  return [...racers].sort((a, b) => {
    const distDiff = b.targetDistanceMeters - a.targetDistanceMeters;
    if (Math.abs(distDiff) > 0.001) return distDiff;

    const avgA =
      a.answeredCount > 0 ? a.totalReactionMs / a.answeredCount : Number.MAX_SAFE_INTEGER;
    const avgB =
      b.answeredCount > 0 ? b.totalReactionMs / b.answeredCount : Number.MAX_SAFE_INTEGER;
    if (Math.abs(avgA - avgB) > 0.001) return avgA - avgB;

    if (b.score !== a.score) return b.score - a.score;
    return a.id.localeCompare(b.id);
  });
}

export function assignRacerRanks(racers: readonly RacerState[]): readonly RacerState[] {
  const ordered = sortRacersForRanking(racers);
  const rankMap = new Map<string, number>();
  ordered.forEach((racer, idx) => {
    rankMap.set(racer.id, idx + 1);
  });
  return racers.map((racer) => ({
    ...racer,
    rank: rankMap.get(racer.id) ?? racer.rank,
  }));
}

export function getActingRacer(state: GrandPrixRaceState): RacerState {
  if (state.config.playMode === 'local_teams') {
    return state.racers[state.activeTeamIndex % state.racers.length] ?? state.racers[0];
  }
  return state.racers.find((r) => r.isLocalPlayer) ?? state.racers[0];
}

export function createInitialRaceState(params: {
  readonly config: GrandPrixConfig;
  readonly questions: readonly GrandPrixQuestion[];
  readonly usedFallbackQuestions?: boolean;
  readonly playerDisplayName?: string;
  readonly onlineParticipants?: readonly OnlineRacerSeed[];
  readonly nowMs?: number;
}): GrandPrixRaceState {
  const nowMs = params.nowMs ?? Date.now();
  const totalSectors = resolveTotalSectorCount(
    params.config,
    params.questions.length,
  );
  const deck = buildRaceQuestionDeck(params.questions, totalSectors);
  const racers = createInitialRacers(
    params.config,
    params.playerDisplayName,
    params.onlineParticipants,
  );

  return {
    phase: 'countdown',
    phaseBeforePause: null,
    config: params.config,
    questions: deck,
    currentSectorIndex: 0,
    totalSectors,
    activeTeamIndex: 0,
    countdownStep: 3,
    countdownRemainingMs: COUNTDOWN_STEP_MS,
    sectorElapsedMs: 0,
    sectorTimeLimitMs: getSectorTimeLimitMs(params.config),
    answerLocked: false,
    sprintRemainingMs: 0,
    sprintDurationMs: SPRINT_DURATION_MS,
    sprintEntities: [],
    racers,
    lastOutcome: null,
    lastAdvancedRoundIndex: -1,
    elapsedPlayMs: 0,
    startedAtMs: nowMs,
    finishedAtMs: null,
    usedFallbackQuestions: Boolean(params.usedFallbackQuestions),
  };
}

export function tickCountdown(
  state: GrandPrixRaceState,
  dtMs: number,
): GrandPrixRaceState {
  if (state.phase !== 'countdown' || dtMs <= 0) return state;

  let remaining = state.countdownRemainingMs - dtMs;
  let step = state.countdownStep;

  while (remaining <= 0 && step > 0) {
    step -= 1;
    remaining += COUNTDOWN_STEP_MS;
  }

  if (step <= 0 && remaining <= 0) {
    return {
      ...state,
      phase: 'question',
      countdownStep: 0,
      countdownRemainingMs: 0,
      sectorElapsedMs: 0,
      answerLocked: false,
    };
  }

  return {
    ...state,
    countdownStep: step,
    countdownRemainingMs: remaining,
  };
}

export function togglePauseRace(
  state: GrandPrixRaceState,
  forcePaused?: boolean,
): GrandPrixRaceState {
  // Never pause online matches so timer stays synced with opponent
  if (state.config.playMode === 'online_match') {
    return state;
  }
  if (state.phase === 'lobby' || state.phase === 'online_room' || state.phase === 'finished') {
    return state;
  }

  if (state.phase === 'paused') {
    if (forcePaused === true) return state;
    return {
      ...state,
      phase: state.phaseBeforePause ?? 'question',
      phaseBeforePause: null,
    };
  }

  if (forcePaused === false) return state;
  return {
    ...state,
    phaseBeforePause: state.phase,
    phase: 'paused',
  };
}

export function applyRacerSectorMove(
  racers: readonly RacerState[],
  racerId: string,
  params: {
    readonly isCorrect: boolean;
    readonly reactionMs: number;
    readonly tempo: RaceTempoId;
  },
): {
  readonly racers: readonly RacerState[];
  readonly move: ReturnType<typeof computeSectorMove>;
  readonly didOvertake: boolean;
} {
  const beforeRanked = assignRacerRanks(racers);
  const previousRank =
    beforeRanked.find((r) => r.id === racerId)?.rank ?? 1;

  let computedMove = computeSectorMove({
    isCorrect: params.isCorrect,
    reactionMs: params.reactionMs,
    tempo: params.tempo,
    currentStreak: 0,
  });

  const updated = beforeRanked.map((racer) => {
    if (racer.id !== racerId) return racer;
    computedMove = computeSectorMove({
      isCorrect: params.isCorrect,
      reactionMs: params.reactionMs,
      tempo: params.tempo,
      currentStreak: racer.streak,
    });
    return {
      ...racer,
      targetDistanceMeters: racer.targetDistanceMeters + computedMove.totalMeters,
      score: racer.score + computedMove.totalPoints,
      streak: computedMove.newStreak,
      bestStreak: Math.max(racer.bestStreak, computedMove.newStreak),
      correctCount: racer.correctCount + (params.isCorrect ? 1 : 0),
      wrongCount: racer.wrongCount + (params.isCorrect ? 0 : 1),
      superNitroCount:
        racer.superNitroCount + (computedMove.nitroTier === 'super_nitro' ? 1 : 0),
      totalReactionMs: racer.totalReactionMs + Math.max(0, Math.round(params.reactionMs)),
      answeredCount: racer.answeredCount + 1,
      lastNitroTier: computedMove.nitroTier,
      lastDeltaMeters: computedMove.totalMeters,
      lastDeltaPoints: computedMove.totalPoints,
      slipTimerSec: computedMove.nitroTier === 'slip' ? 0.85 : 0,
    };
  });

  const afterRanked = assignRacerRanks(updated);
  const nextRank = afterRanked.find((r) => r.id === racerId)?.rank ?? previousRank;
  const didOvertake = nextRank < previousRank;

  const finalRacers = didOvertake
    ? afterRanked.map((r) =>
        r.id === racerId ? {...r, overtakes: r.overtakes + 1} : r,
      )
    : afterRanked;

  return {
    racers: finalRacers,
    move: computedMove,
    didOvertake,
  };
}

/**
 * Applies an opponent/bot answer result cleanly without breaking local player state.
 */
export function applyOpponentSectorResult(
  state: GrandPrixRaceState,
  opponentId: string,
  isCorrect: boolean,
  reactionMs: number,
): GrandPrixRaceState {
  const exists = state.racers.some((r) => r.id === opponentId);
  if (!exists) return state;

  const {racers} = applyRacerSectorMove(state.racers, opponentId, {
    isCorrect,
    reactionMs,
    tempo: state.config.tempo,
  });

  return {
    ...state,
    racers,
  };
}

/**
 * Submits the acting player's answer (or timeout when `selectedValue === null`).
 * Enforces strict anti-double-submit guard (`answerLocked`).
 */
export function submitSectorAnswer(
  state: GrandPrixRaceState,
  selectedValue: string | null,
  reactionMsInput?: number,
  options?: {readonly waitForOnlineOpponent?: boolean},
): SectorAnswerResult {
  if (state.phase !== 'question' || state.answerLocked) {
    return {accepted: false, nextState: state, outcome: null};
  }

  const question = state.questions[state.currentSectorIndex];
  if (!question) {
    return {accepted: false, nextState: state, outcome: null};
  }

  const actingRacer = getActingRacer(state);
  const reactionMs = Math.max(
    0,
    Math.round(reactionMsInput ?? state.sectorElapsedMs),
  );
  const isTimeout = selectedValue === null;
  const isCorrect = !isTimeout && selectedValue === question.correctValue;

  const {racers, move, didOvertake} = applyRacerSectorMove(
    state.racers,
    actingRacer.id,
    {
      isCorrect,
      reactionMs,
      tempo: state.config.tempo,
    },
  );

  const outcome: SectorOutcome = {
    sectorIndex: state.currentSectorIndex,
    actingRacerId: actingRacer.id,
    selectedValue,
    correctValue: question.correctValue,
    isCorrect,
    isTimeout,
    reactionMs,
    nitroTier: move.nitroTier,
    deltaMeters: move.totalMeters,
    deltaPoints: move.totalPoints,
    comboBonusMeters: move.comboBonusMeters,
    comboBonusPoints: move.comboBonusPoints,
    didOvertake,
    explanation: question.pembahasan,
  };

  const shouldWaitOnline =
    state.config.playMode === 'online_match' &&
    Boolean(options?.waitForOnlineOpponent);

  const nextState: GrandPrixRaceState = {
    ...state,
    phase: shouldWaitOnline ? 'waiting_opponent' : 'sprint',
    answerLocked: true,
    sprintRemainingMs: shouldWaitOnline ? 0 : state.sprintDurationMs,
    sprintEntities: shouldWaitOnline
      ? []
      : generateSprintEntities(state.currentSectorIndex, state.totalSectors),
    racers,
    lastOutcome: outcome,
  };

  return {accepted: true, nextState, outcome};
}

/**
 * Idempotent transition from `waiting_opponent` (or online timeout) into Sprint Nitro.
 * Guarantees duplicate `advanceRound()` triggers on the same sector index are ignored.
 */
export function advanceOnlineSectorIdempotent(
  state: GrandPrixRaceState,
  roundIndex: number,
): GrandPrixRaceState {
  if (roundIndex <= state.lastAdvancedRoundIndex) {
    return state;
  }
  if (state.phase === 'finished') {
    return state;
  }

  // If the local player hadn't answered before the 15s sector timeout, resolve as slip
  let working = state;
  if (working.phase === 'question' && !working.answerLocked) {
    working = submitSectorAnswer(working, null, working.sectorTimeLimitMs, {
      waitForOnlineOpponent: false,
    }).nextState;
  }

  return {
    ...working,
    phase: 'sprint',
    answerLocked: true,
    lastAdvancedRoundIndex: roundIndex,
    sprintRemainingMs: working.sprintDurationMs,
    sprintEntities: generateSprintEntities(
      working.currentSectorIndex,
      working.totalSectors,
    ),
  };
}

export function tickQuestionTimer(
  state: GrandPrixRaceState,
  dtMs: number,
  options?: {readonly waitForOnlineOpponent?: boolean},
): {readonly nextState: GrandPrixRaceState; readonly timedOut: boolean} {
  if (state.phase !== 'question' || state.answerLocked || dtMs <= 0) {
    return {nextState: state, timedOut: false};
  }

  const nextElapsed = state.sectorElapsedMs + dtMs;
  const updatedState: GrandPrixRaceState = {
    ...state,
    sectorElapsedMs: nextElapsed,
    elapsedPlayMs: state.elapsedPlayMs + dtMs,
  };

  if (nextElapsed >= state.sectorTimeLimitMs) {
    const res = submitSectorAnswer(updatedState, null, state.sectorTimeLimitMs, options);
    return {nextState: res.nextState, timedOut: true};
  }

  return {nextState: updatedState, timedOut: false};
}

export function steerPlayerLane(
  state: GrandPrixRaceState,
  directionOrLane: 'left' | 'right' | TrackLane,
): GrandPrixRaceState {
  if (state.phase !== 'sprint' && state.phase !== 'question') {
    return state;
  }
  const acting = getActingRacer(state);
  let targetLane: TrackLane = acting.lane;
  if (directionOrLane === 'left') {
    targetLane = Math.max(-1, acting.lane - 1) as TrackLane;
  } else if (directionOrLane === 'right') {
    targetLane = Math.min(1, acting.lane + 1) as TrackLane;
  } else {
    targetLane = directionOrLane;
  }

  if (targetLane === acting.lane) return state;

  return {
    ...state,
    racers: state.racers.map((r) =>
      r.id === acting.id ? {...r, lane: targetLane} : r,
    ),
  };
}

export function tickSprintPhase(
  state: GrandPrixRaceState,
  dtMs: number,
  nowMs = Date.now(),
): SprintTickResult {
  if (state.phase !== 'sprint' || dtMs <= 0) {
    return {nextState: state, events: [], sprintFinished: false};
  }

  const nextRemaining = Math.max(0, state.sprintRemainingMs - dtMs);
  const progress =
    1 - nextRemaining / Math.max(1, state.sprintDurationMs);
  const dtSec = dtMs / 1000;
  const actingId = getActingRacer(state).id;
  const events: SprintCollisionEvent[] = [];

  // Lerp racer distances smoothly toward targetDistanceMeters
  let racers = state.racers.map((racer) => {
    const gap = racer.targetDistanceMeters - racer.distanceMeters;
    const step =
      nextRemaining === 0 ? gap : gap * Math.min(1, dtSec * 4.2);
    return {
      ...racer,
      distanceMeters: racer.distanceMeters + step,
      slipTimerSec: Math.max(0, racer.slipTimerSec - dtSec),
    };
  });

  // Resolve 3-lane interactive items & obstacles for the acting racer
  const nextEntities = state.sprintEntities.map((entity) => {
    if (entity.collectedOrHit) return entity;
    if (progress < entity.progressZ) return entity;

    const actorIdx = racers.findIndex((r) => r.id === actingId);
    if (actorIdx < 0) return entity;
    const actor = racers[actorIdx];

    const isDirectHit = entity.lane === actor.lane;
    const isMagnetCoinPull =
      entity.kind === 'star_coin' &&
      actor.magnetActive &&
      Math.abs(entity.lane - actor.lane) <= 1;

    if (!isDirectHit && !isMagnetCoinPull) {
      return entity;
    }

    if (entity.category === 'item') {
      const cfg = ITEM_EFFECT_CONFIG[entity.kind as SprintPowerUpKind];
      racers = racers.map((r, idx) => {
        if (idx !== actorIdx) return r;
        return {
          ...r,
          targetDistanceMeters: r.targetDistanceMeters + cfg.bonusMeters,
          score: r.score + cfg.bonusPoints,
          coins: r.coins + cfg.coinValue,
          shieldActive:
            entity.kind === 'shield' ? true : r.shieldActive,
          magnetActive:
            entity.kind === 'magnet' ? true : r.magnetActive,
        };
      });
      events.push({
        entityId: entity.id,
        kind: entity.kind,
        category: 'item',
        absorbedByShield: false,
        collectedByMagnet: !isDirectHit && isMagnetCoinPull,
      });
      return {...entity, collectedOrHit: true};
    }

    // Obstacle collision — positive pedagogy (never negative score or instant Game Over)
    const obsCfg = OBSTACLE_EFFECT_CONFIG[entity.kind as SprintObstacleKind];
    const absorbedByShield = actor.shieldActive;
    racers = racers.map((r, idx) => {
      if (idx !== actorIdx) return r;
      if (absorbedByShield) {
        return {...r, shieldActive: false};
      }
      const softenedTarget = Math.max(
        r.distanceMeters,
        r.targetDistanceMeters - obsCfg.speedPenaltyMeters,
      );
      return {
        ...r,
        targetDistanceMeters: softenedTarget,
        slipTimerSec: Math.max(r.slipTimerSec, obsCfg.slipSec),
        hearts: obsCfg.losesHeart ? Math.max(0, r.hearts - 1) : r.hearts,
      };
    });
    events.push({
      entityId: entity.id,
      kind: entity.kind,
      category: 'obstacle',
      absorbedByShield,
      collectedByMagnet: false,
    });
    return {...entity, collectedOrHit: true};
  });

  const rankedRacers = assignRacerRanks(racers);

  if (nextRemaining > 0) {
    return {
      nextState: {
        ...state,
        sprintRemainingMs: nextRemaining,
        elapsedPlayMs: state.elapsedPlayMs + dtMs,
        sprintEntities: nextEntities,
        racers: rankedRacers,
      },
      events,
      sprintFinished: false,
    };
  }

  // Sprint finished — snap distances, clear per-sprint magnet, advance sector
  const snappedRacers = assignRacerRanks(
    rankedRacers.map((r) => ({
      ...r,
      distanceMeters: r.targetDistanceMeters,
      magnetActive: false,
      slipTimerSec: 0,
    })),
  );

  const nextSectorIndex = state.currentSectorIndex + 1;
  const isRaceDone = nextSectorIndex >= state.totalSectors;

  if (isRaceDone) {
    return {
      nextState: {
        ...state,
        phase: 'finished',
        sprintRemainingMs: 0,
        sprintEntities: [],
        elapsedPlayMs: state.elapsedPlayMs + dtMs,
        finishedAtMs: nowMs,
        racers: snappedRacers,
      },
      events,
      sprintFinished: true,
    };
  }

  const nextTeamIndex =
    state.config.playMode === 'local_teams'
      ? (state.activeTeamIndex + 1) % snappedRacers.length
      : state.activeTeamIndex;

  return {
    nextState: {
      ...state,
      phase: 'question',
      currentSectorIndex: nextSectorIndex,
      activeTeamIndex: nextTeamIndex,
      sectorElapsedMs: 0,
      answerLocked: false,
      sprintRemainingMs: 0,
      sprintEntities: [],
      elapsedPlayMs: state.elapsedPlayMs + dtMs,
      racers: snappedRacers,
    },
    events,
    sprintFinished: true,
  };
}

export function applyRacerReaction(
  state: GrandPrixRaceState,
  racerId: string,
  reactionId: ChildSafeReactionId,
  nowMs = Date.now(),
): GrandPrixRaceState {
  const rx = getChildSafeReaction(reactionId);
  return {
    ...state,
    racers: state.racers.map((r) =>
      r.id === racerId
        ? {
            ...r,
            activeReaction: {
              reactionId: rx.id,
              emoji: rx.emoji,
              label: rx.label,
              expiresAtMs: nowMs + REACTION_BUBBLE_DURATION_MS,
            },
          }
        : r,
    ),
  };
}

export function pruneExpiredReactions(
  state: GrandPrixRaceState,
  nowMs = Date.now(),
): GrandPrixRaceState {
  const hasExpired = state.racers.some(
    (r) => r.activeReaction !== null && r.activeReaction.expiresAtMs <= nowMs,
  );
  if (!hasExpired) return state;

  return {
    ...state,
    racers: state.racers.map((r) =>
      r.activeReaction && r.activeReaction.expiresAtMs <= nowMs
        ? {...r, activeReaction: null}
        : r,
    ),
  };
}

export function computeStarRating(accuracyPercent: number): 1 | 2 | 3 {
  if (accuracyPercent >= 80) return 3;
  if (accuracyPercent >= 50) return 2;
  return 1;
}

export function computeGrandPrixResultSummary(
  state: GrandPrixRaceState,
): GrandPrixResultSummary {
  const ordered = sortRacersForRanking(state.racers);
  const trophyByRank = ['uiTrophyGold', 'uiTrophySilver', 'uiTrophyBronze'] as const;

  const rankings: GrandPrixRankingSummary[] = ordered.map((racer, idx) => {
    const rank = idx + 1;
    const avgReactionMs =
      racer.answeredCount > 0
        ? Math.round(racer.totalReactionMs / racer.answeredCount)
        : 0;
    const podiumBonusPoints = PODIUM_BONUS_BY_RANK[rank] ?? 50;
    return {
      racer: {...racer, rank},
      rank,
      avgReactionMs,
      podiumBonusPoints,
      finalScore: racer.score + podiumBonusPoints,
      trophyAsset: trophyByRank[idx] ?? null,
    };
  });

  const playerRanking =
    state.config.playMode === 'local_teams'
      ? rankings[0]
      : rankings.find((entry) => entry.racer.isLocalPlayer) ?? rankings[0];

  const isPhotoFinish =
    rankings.length >= 2 &&
    Math.abs(
      rankings[0].racer.distanceMeters - rankings[1].racer.distanceMeters,
    ) < 0.001;

  const totalCorrect =
    state.config.playMode === 'local_teams'
      ? state.racers.reduce((sum, r) => sum + r.correctCount, 0)
      : playerRanking.racer.correctCount;
  const totalWrong =
    state.config.playMode === 'local_teams'
      ? state.racers.reduce((sum, r) => sum + r.wrongCount, 0)
      : playerRanking.racer.wrongCount;
  const denom = Math.max(1, totalCorrect + totalWrong);
  const accuracyPercent = Math.round((totalCorrect / denom) * 100);
  const stars = computeStarRating(accuracyPercent);

  const durationSec = Math.max(1, Math.round(state.elapsedPlayMs / 1000));
  const totalMeters = Math.max(
    playerRanking.racer.distanceMeters,
    playerRanking.racer.targetDistanceMeters,
  );
  const avgSpeedKmh = Math.min(
    240,
    Math.max(45, Math.round((totalMeters / durationSec) * 3.6)),
  );

  return {
    rankings,
    playerRanking,
    accuracyPercent,
    stars,
    totalCorrect,
    totalWrong,
    totalSectors: state.totalSectors,
    totalCoins:
      state.config.playMode === 'local_teams'
        ? state.racers.reduce((sum, r) => sum + r.coins, 0)
        : playerRanking.racer.coins,
    superNitroCount:
      state.config.playMode === 'local_teams'
        ? state.racers.reduce((sum, r) => sum + r.superNitroCount, 0)
        : playerRanking.racer.superNitroCount,
    overtakes:
      state.config.playMode === 'local_teams'
        ? state.racers.reduce((sum, r) => sum + r.overtakes, 0)
        : playerRanking.racer.overtakes,
    avgSpeedKmh,
    durationSec,
    isPhotoFinish,
  };
}

/**
 * Maps a finished Quiz Kart Grand Prix race cleanly onto the official SDK
 * `SessionScoreRecord` schema for offline IndexedDB persistence via `saveSessionScore`.
 */
export function buildGrandPrixSessionScorePayload(params: {
  readonly state: GrandPrixRaceState;
  readonly activePack: QuestionPackRecord | null;
  readonly completedAtMs?: number;
}): SessionScoreRecord {
  const {state, activePack} = params;
  const summary = computeGrandPrixResultSummary(state);
  const completedAt = params.completedAtMs ?? Date.now();

  const firstRacer = summary.rankings[0]?.racer;
  const secondRacer = summary.rankings[1]?.racer;
  const teamNames: [string, string] = [
    firstRacer?.name ?? 'Pembalap 1',
    secondRacer?.name ?? (state.config.playMode === 'solo' ? 'Rekor Sirkuit' : 'Pembalap 2'),
  ];

  let winner: SessionWinnerSide = 'left';
  if (state.config.playMode === 'solo') {
    winner = summary.stars >= 2 ? 'left' : 'draw';
  } else if (state.config.playMode !== 'local_teams') {
    winner =
      summary.playerRanking.rank === 1
        ? 'left'
        : summary.isPhotoFinish
          ? 'draw'
          : 'right';
  }

  return {
    id: `${QUIZ_KART_GAME_ID}-${completedAt}-${Math.random().toString(36).slice(2, 7)}`,
    game_id: QUIZ_KART_GAME_ID,
    package_id: activePack?.id ?? 'builtin_grandprix_fallback',
    grade: activePack?.kelas ?? `Fase ${state.config.phase}`,
    phase: activePack?.phase ?? state.config.phase,
    subject: activePack?.subject ?? 'Campuran Umum',
    team_names: teamNames,
    team_size: state.racers.length,
    target_steps: state.totalSectors,
    turn_mode: `${state.config.playMode}:${state.config.biomeId}:${state.config.kartId}`,
    correct_count: summary.totalCorrect,
    incorrect_count: summary.totalWrong,
    timeout_count: 0,
    final_position: summary.playerRanking.finalScore,
    winner,
    duration: summary.durationSec,
    completed_at: completedAt,
    synced: false,
  };
}
