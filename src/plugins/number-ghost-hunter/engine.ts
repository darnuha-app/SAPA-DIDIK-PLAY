import {GHOST_ROSTER, getEligibleGhostsForWave, getGhostProfile} from './ghostRoster';
import {allocateUniqueAvatars, getHunterAvatar} from './playersRoster';
import {
  DEFAULT_TOPICS_BY_DIFFICULTY,
  MATH_TOPIC_MAP,
  generateMathQuestion,
  nextRngStep,
} from './questionGenerator';
import type {
  ActiveGhostEntity,
  GameSummarySnapshot,
  GhostHunterEngineEvent,
  GhostHunterEngineState,
  GhostHunterQuestion,
  GhostHunterSessionConfig,
  GhostHunterSfxEventType,
  GhostId,
  HunterPlayerState,
  MathTopicCode,
  PlayerSummaryRanking,
} from './types';

export const ENGINE_CONSTANTS = {
  MAX_DT_SEC: 0.05,
  COUNTDOWN_DURATION_MS: 2400,
  WAVE_CLEAR_DURATION_MS: 1500,
  DEBOUNCE_LOCKOUT_MS: 250,
  WRONG_LOCKOUT_NORMAL_MS: 1000,
  WRONG_LOCKOUT_SD_MS: 600,
  SD_TELEGRAPH_MULTIPLIER: 1.35,
  SD_MAX_SPEED: 0.088,
  BEACON_DURATION_MS: 4000,
  BEACON_SLOW_FACTOR: 0.42,
  VERSUS_MICRO_SLOW_MS: 600,
  VERSUS_MICRO_SLOW_FACTOR: 0.55,
  TUYUL_STEAL_TIME_MS: 2000,
  RESOLVE_SEALED_MS: 420,
  RESOLVE_HIT_MS: 480,
  DEFAULT_PLAYER_HP: 5,
  DEFAULT_COOP_SHARED_HP: 6,
  FEEDBACK_DURATION_MS: 1200,
  RECENT_PROMPT_LIMIT: 10,
} as const;

function createEmptyGhostCountMap(): Record<GhostId, number> {
  return {
    pocong: 0,
    kuntilanak: 0,
    genderuwo: 0,
    tuyul: 0,
    sundel: 0,
    wewe: 0,
    jenglot: 0,
  };
}

export function createDefaultSessionConfig(
  overrides: Partial<GhostHunterSessionConfig> = {},
): GhostHunterSessionConfig {
  const matchMode = overrides.matchMode ?? 'solo';
  const rawCount =
    overrides.playerCount ??
    (matchMode === 'solo'
      ? 1
      : matchMode === 'duet'
        ? 2
        : matchMode === 'coop'
          ? 3
          : 4);
  const playerCount = Math.max(1, Math.min(4, rawCount)) as 1 | 2 | 3 | 4;
  const difficulty = overrides.difficulty ?? 'sd_lanjut';
  const avatars = allocateUniqueAvatars(playerCount, overrides.playerAvatars);
  const playerNames = avatars.map(
    (avatarId, idx) =>
      overrides.playerNames?.[idx]?.trim() || getHunterAvatar(avatarId).name,
  );
  const topics =
    overrides.topics && overrides.topics.length > 0
      ? [...overrides.topics]
      : [...DEFAULT_TOPICS_BY_DIFFICULTY[difficulty]];

  return {
    matchMode,
    playerCount,
    playerAvatars: avatars,
    playerNames,
    questionSource: overrides.questionSource ?? 'math_engine',
    topics,
    difficulty,
    sessionLength: overrides.sessionLength ?? 'standard_5',
    sdFriendlyMode: overrides.sdFriendlyMode ?? true,
    audioEnabled: overrides.audioEnabled ?? true,
    seed: overrides.seed,
  };
}

function resolveTotalWaves(
  sessionLength: GhostHunterSessionConfig['sessionLength'],
): number | null {
  if (sessionLength === 'quick_3') return 3;
  if (sessionLength === 'standard_5') return 5;
  return null;
}

function resolveLaneCount(config: GhostHunterSessionConfig): number {
  if (config.matchMode === 'solo' || config.matchMode === 'coop') {
    return 1;
  }
  return config.playerCount;
}

function resolveWaveTargetSeals(
  wave: number,
  config: GhostHunterSessionConfig,
): number {
  const laneCount = resolveLaneCount(config);
  if (config.matchMode === 'coop') {
    return 4 + Math.min(4, wave) + Math.floor(config.playerCount / 2);
  }
  const perLane = 3 + Math.min(3, Math.floor((wave + 1) / 2));
  return perLane * laneCount;
}

function isBossWave(wave: number, totalWaves: number | null): boolean {
  if (totalWaves !== null && wave === totalWaves) return true;
  return wave >= 3 && wave % 3 === 0;
}

function nextRandom(state: GhostHunterEngineState): number {
  const step = nextRngStep(state.rngState);
  state.rngState = step.nextState;
  return step.value;
}

function emitEvent(
  state: GhostHunterEngineState,
  type: GhostHunterSfxEventType,
  extra: Omit<GhostHunterEngineEvent, 'id' | 'type'> = {laneIndex: 0},
): void {
  state.nextSequenceId += 1;
  state.pendingEvents.push({
    id: state.nextSequenceId,
    type,
    ...extra,
  });
}

function createInitialPlayers(
  config: GhostHunterSessionConfig,
): HunterPlayerState[] {
  const avatars = allocateUniqueAvatars(config.playerCount, config.playerAvatars);
  const maxHp = ENGINE_CONSTANTS.DEFAULT_PLAYER_HP;
  return avatars.map((avatarId, slotIndex) => ({
    slotIndex,
    name: config.playerNames[slotIndex]?.trim() || getHunterAvatar(avatarId).name,
    avatarId,
    hp: maxHp,
    maxHp,
    score: 0,
    streak: 0,
    bestStreak: 0,
    correctCount: 0,
    wrongCount: 0,
    timeoutCount: 0,
    totalResponseMs: 0,
    lockoutRemainingMs: 0,
    opponentSlowRemainingMs: 0,
    activeQuestion: null,
    questionElapsedMs: 0,
    lastTappedIndex: null,
    feedback: null,
    beamIntensity: 0,
    sealedByGhost: createEmptyGhostCountMap(),
    topicStats: {},
  }));
}

function drawQuestionForPlayer(
  state: GhostHunterEngineState,
  includeDistractorTrap: boolean,
): GhostHunterQuestion {
  // Bonus Upgrade: draw from Teacher Bank Soal when configured and populated
  if (
    state.config.questionSource === 'question_pack' &&
    state.packQuestionPool.length > 0
  ) {
    const idx = state.packQuestionCursor % state.packQuestionPool.length;
    state.packQuestionCursor += 1;
    const base = state.packQuestionPool[idx];
    state.nextSequenceId += 1;
    return {
      ...base,
      id: `${base.id}-${state.nextSequenceId}`,
    };
  }

  state.nextSequenceId += 1;
  const generated = generateMathQuestion({
    topics: state.config.topics,
    difficulty: state.config.difficulty,
    rngState: state.rngState,
    sequenceId: state.nextSequenceId,
    includeDistractorTrap,
    recentPrompts: state.recentPrompts,
  });
  state.rngState = generated.nextRngState;
  state.recentPrompts.push(generated.question.prompt);
  if (state.recentPrompts.length > ENGINE_CONSTANTS.RECENT_PROMPT_LIMIT) {
    state.recentPrompts.shift();
  }
  return generated.question;
}

function pickGhostIdForLane(
  state: GhostHunterEngineState,
  forceBoss: boolean,
): GhostId {
  if (forceBoss) {
    const bossPool = GHOST_ROSTER.filter((g) => g.isBossEligible);
    const picked =
      bossPool[Math.floor(nextRandom(state) * bossPool.length)] ?? bossPool[0];
    return picked.id;
  }

  const eligible = getEligibleGhostsForWave(state.wave);
  const picked =
    eligible[Math.floor(nextRandom(state) * eligible.length)] ?? eligible[0];
  return picked.id;
}

function computeTelegraphMs(
  ghostId: GhostId,
  wave: number,
  sdFriendlyMode: boolean,
  isBoss: boolean,
): number {
  const profile = getGhostProfile(ghostId);
  const waveTightening = Math.max(0.76, 1 - (wave - 1) * 0.045);
  let base = profile.telegraphBaseMs * waveTightening;

  // Jenglot TIMER_PENDEK tightens answer window while awarding +40% points
  if (profile.trait === 'TIMER_PENDEK') {
    base *= sdFriendlyMode ? 0.92 : 0.82;
  }
  if (isBoss) {
    base *= 1.15;
  }
  // Spec TEMUAN-04: Mode Ramah SD extends telegraphMs by +35%
  if (sdFriendlyMode) {
    base *= ENGINE_CONSTANTS.SD_TELEGRAPH_MULTIPLIER;
  }
  return Math.round(base);
}

function spawnGhostInLane(
  state: GhostHunterEngineState,
  laneIndex: number,
  overrideGhostId?: GhostId,
  forceBoss = false,
): ActiveGhostEntity {
  const ghostId = overrideGhostId ?? pickGhostIdForLane(state, forceBoss);
  const profile = getGhostProfile(ghostId);
  const isBoss =
    forceBoss ||
    (isBossWave(state.wave, state.totalWaves) &&
      state.waveCurrentSeals >= state.waveTargetSeals - 1 &&
      profile.isBossEligible);

  const sealHp = isBoss ? Math.max(2, profile.sealHp) : profile.sealHp;
  const telegraphTotalMs = computeTelegraphMs(
    ghostId,
    state.wave,
    state.config.sdFriendlyMode,
    isBoss,
  );

  // Nenek Mistik (KABUT_JALUR) briefly veils 1 non-correct distractor
  const mistVeilRemainingMs =
    profile.trait === 'KABUT_JALUR'
      ? state.config.sdFriendlyMode
        ? 900
        : 1500
      : 0;

  state.nextSequenceId += 1;
  const entity: ActiveGhostEntity = {
    instanceId: `ghost-${state.nextSequenceId}-${ghostId}`,
    ghostId,
    laneIndex,
    isBoss,
    animState: 'idle_patrol',
    progress: 0.06,
    lateralOffset: 0,
    animTimeSec: 0,
    hp: sealHp,
    maxHp: sealHp,
    telegraphTotalMs,
    telegraphElapsedMs: 0,
    resolveRemainingMs: 0,
    mistVeilRemainingMs,
    mistOptionIndex: null,
    visibilityFlickerActive: false,
    hitFlashSec: 0,
    knockbackOffset: 0,
  };

  // Assign fresh questions to players owning this lane
  const includeTrap = profile.trait === 'PENJEBAK_DISTRKTOR';
  const targetPlayers =
    state.config.matchMode === 'coop'
      ? state.players
      : state.players.filter((p) => p.slotIndex === laneIndex);

  for (const player of targetPlayers) {
    const q = drawQuestionForPlayer(state, includeTrap);
    player.activeQuestion = q;
    player.questionElapsedMs = 0;
    player.lastTappedIndex = null;

    if (profile.trait === 'KABUT_JALUR' && entity.mistOptionIndex === null) {
      const wrongIndices = q.options
        .map((_, i) => i)
        .filter((i) => i !== q.correctIndex);
      entity.mistOptionIndex = wrongIndices[0] ?? null;
    }
  }

  const existingIdx = state.ghosts.findIndex((g) => g.laneIndex === laneIndex);
  if (existingIdx >= 0) {
    state.ghosts[existingIdx] = entity;
  } else {
    state.ghosts.push(entity);
  }
  return entity;
}

function recordTopicAttempt(
  player: HunterPlayerState,
  topicKey: string,
  correct: boolean,
  responseMs: number,
): void {
  const bucket = player.topicStats[topicKey] ?? {
    attempts: 0,
    correct: 0,
    totalResponseMs: 0,
  };
  bucket.attempts += 1;
  if (correct) bucket.correct += 1;
  bucket.totalResponseMs += Math.max(0, responseMs);
  player.topicStats[topicKey] = bucket;
}

export function buildSummarySnapshot(
  state: GhostHunterEngineState,
  victory: boolean,
): GameSummarySnapshot {
  const sealedByGhost = createEmptyGhostCountMap();
  const topicAggregate: Record<
    string,
    {attempts: number; correct: number; totalResponseMs: number}
  > = {};

  for (const player of state.players) {
    for (const ghost of GHOST_ROSTER) {
      sealedByGhost[ghost.id] += player.sealedByGhost[ghost.id] ?? 0;
    }
    for (const [topic, stats] of Object.entries(player.topicStats)) {
      const agg = topicAggregate[topic] ?? {
        attempts: 0,
        correct: 0,
        totalResponseMs: 0,
      };
      agg.attempts += stats.attempts;
      agg.correct += stats.correct;
      agg.totalResponseMs += stats.totalResponseMs;
      topicAggregate[topic] = agg;
    }
  }

  const unsortedRankings = state.players.map((p) => {
    const totalAttempts = p.correctCount + p.wrongCount + p.timeoutCount;
    const accuracyPct =
      totalAttempts > 0 ? Math.round((p.correctCount / totalAttempts) * 100) : 0;
    const avgResponseMs =
      p.correctCount > 0 ? Math.round(p.totalResponseMs / p.correctCount) : 0;
    const totalSealed = Object.values(p.sealedByGhost).reduce(
      (sum, count) => sum + count,
      0,
    );
    return {
      slotIndex: p.slotIndex,
      name: p.name,
      avatarId: p.avatarId,
      score: p.score,
      accuracyPct,
      avgResponseMs,
      bestStreak: p.bestStreak,
      totalSealed,
    };
  });

  unsortedRankings.sort(
    (a, b) =>
      b.score - a.score ||
      b.accuracyPct - a.accuracyPct ||
      a.avgResponseMs - b.avgResponseMs,
  );

  const rankings: PlayerSummaryRanking[] = unsortedRankings.map((row, idx) => ({
    rank: idx + 1,
    ...row,
  }));

  // Pick 1 concrete study topic recommendation (lowest accuracy, tiebreak slowest)
  let weakestTopic: MathTopicCode | 'PACK' =
    state.config.questionSource === 'question_pack'
      ? 'PACK'
      : state.config.topics[0] ?? 'ADD';
  let weakestAccuracy = 2;
  let slowestAvg = -1;

  for (const [topicKey, agg] of Object.entries(topicAggregate)) {
    if (agg.attempts === 0) continue;
    const acc = agg.correct / agg.attempts;
    const avgMs = agg.totalResponseMs / agg.attempts;
    if (
      acc < weakestAccuracy ||
      (acc === weakestAccuracy && avgMs > slowestAvg)
    ) {
      weakestAccuracy = acc;
      slowestAvg = avgMs;
      weakestTopic = topicKey as MathTopicCode | 'PACK';
    }
  }

  const recommendedTopicLabel =
    weakestTopic === 'PACK'
      ? 'Paket Bank Soal Aktif'
      : MATH_TOPIC_MAP[weakestTopic]?.label ?? weakestTopic;

  const recommendationReason =
    weakestAccuracy >= 0.95 && slowestAvg >= 0
      ? `Penguasaan sangat kuat (${Math.round(weakestAccuracy * 100)}%)! Coba naikkan tingkat kesulitan atau tambah topik baru.`
      : weakestAccuracy < 2
        ? `Akurasi topik ${recommendedTopicLabel} sebesar ${Math.round(weakestAccuracy * 100)}% — latihan 3 menit lagi akan mempercepat refleksmu.`
        : `Mulai latihan rutin pada topik ${recommendedTopicLabel} untuk membangun kecepatan berhitung.`;

  const totalTeamScore = state.players.reduce((sum, p) => sum + p.score, 0);

  return {
    victory,
    wavesCleared: victory ? state.wave : Math.max(0, state.wave - 1),
    totalWavesPlanned: state.totalWaves,
    durationMs: Math.round(state.elapsedPlayMs),
    totalTeamScore,
    totalGhostsSealed: state.totalGhostsSealed,
    sealedByGhost,
    rankings,
    recommendedTopicCode: weakestTopic,
    recommendedTopicLabel,
    recommendationReason,
  };
}

export function createGhostHunterEngineState(
  configInput: Partial<GhostHunterSessionConfig> = {},
  packQuestions: readonly GhostHunterQuestion[] = [],
): GhostHunterEngineState {
  const config = createDefaultSessionConfig(configInput);
  const seed = (config.seed ?? 20261224) >>> 0;

  return {
    phase: 'LOBBY',
    phaseBeforePause: null,
    config,
    seed,
    rngState: seed || 1337,
    countdownRemainingMs: ENGINE_CONSTANTS.COUNTDOWN_DURATION_MS,
    waveClearRemainingMs: 0,
    wave: 1,
    totalWaves: resolveTotalWaves(config.sessionLength),
    waveTargetSeals: resolveWaveTargetSeals(1, config),
    waveCurrentSeals: 0,
    totalGhostsSealed: 0,
    sharedHp: ENGINE_CONSTANTS.DEFAULT_COOP_SHARED_HP,
    sharedMaxHp: ENGINE_CONSTANTS.DEFAULT_COOP_SHARED_HP,
    beaconCharge: 0,
    beaconActiveRemainingMs: 0,
    stolenTimeMs: 0,
    hitstopSec: 0,
    cameraTrauma: 0,
    elapsedPlayMs: 0,
    ghosts: [],
    players: createInitialPlayers(config),
    nextSequenceId: 1,
    recentPrompts: [],
    packQuestionPool: [...packQuestions],
    packQuestionCursor: 0,
    pendingEvents: [],
    summary: null,
  };
}

export function startMatch(
  state: GhostHunterEngineState,
  overrideConfig?: Partial<GhostHunterSessionConfig>,
  packQuestions?: readonly GhostHunterQuestion[],
): GhostHunterEngineState {
  const mergedConfig = createDefaultSessionConfig({
    ...state.config,
    ...overrideConfig,
  });
  const nextSeed = (
    mergedConfig.seed ??
    (state.seed + 7919) >>> 0
  ) >>> 0;

  state.config = mergedConfig;
  state.seed = nextSeed;
  state.rngState = nextSeed || 1337;
  state.phase = 'COUNTDOWN';
  state.phaseBeforePause = null;
  state.countdownRemainingMs = ENGINE_CONSTANTS.COUNTDOWN_DURATION_MS;
  state.waveClearRemainingMs = 0;
  state.wave = 1;
  state.totalWaves = resolveTotalWaves(mergedConfig.sessionLength);
  state.waveTargetSeals = resolveWaveTargetSeals(1, mergedConfig);
  state.waveCurrentSeals = 0;
  state.totalGhostsSealed = 0;
  state.sharedHp = ENGINE_CONSTANTS.DEFAULT_COOP_SHARED_HP;
  state.sharedMaxHp = ENGINE_CONSTANTS.DEFAULT_COOP_SHARED_HP;
  state.beaconCharge = 0;
  state.beaconActiveRemainingMs = 0;
  state.stolenTimeMs = 0;
  state.hitstopSec = 0;
  state.cameraTrauma = 0;
  state.elapsedPlayMs = 0;
  state.ghosts = [];
  state.players = createInitialPlayers(mergedConfig);
  state.recentPrompts = [];
  if (packQuestions) {
    state.packQuestionPool = [...packQuestions];
    state.packQuestionCursor = 0;
  }
  state.pendingEvents = [];
  state.summary = null;

  return state;
}

export function pauseGame(state: GhostHunterEngineState): void {
  if (
    state.phase === 'WAVE_ACTIVE' ||
    state.phase === 'COUNTDOWN' ||
    state.phase === 'WAVE_CLEAR' ||
    state.phase === 'RESOLVE'
  ) {
    state.phaseBeforePause = state.phase;
    state.phase = 'PAUSED';
  }
}

export function resumeGame(state: GhostHunterEngineState): void {
  if (state.phase === 'PAUSED' && state.phaseBeforePause) {
    state.phase = state.phaseBeforePause;
    state.phaseBeforePause = null;
  }
}

export function returnToLobby(state: GhostHunterEngineState): void {
  state.phase = 'LOBBY';
  state.phaseBeforePause = null;
  state.ghosts = [];
  state.hitstopSec = 0;
  state.cameraTrauma = 0;
  state.pendingEvents = [];
}

function beginWaveSpawns(state: GhostHunterEngineState): void {
  state.phase = 'WAVE_ACTIVE';
  state.waveCurrentSeals = 0;
  state.waveTargetSeals = resolveWaveTargetSeals(state.wave, state.config);
  state.ghosts = [];
  const laneCount = resolveLaneCount(state.config);
  const bossOnFirst =
    isBossWave(state.wave, state.totalWaves) && state.waveTargetSeals <= 2;

  for (let lane = 0; lane < laneCount; lane++) {
    spawnGhostInLane(state, lane, undefined, bossOnFirst);
  }
}

function enterSummary(state: GhostHunterEngineState, victory: boolean): void {
  if (state.phase === 'SUMMARY') return;
  state.phase = 'SUMMARY';
  state.summary = buildSummarySnapshot(state, victory);
  emitEvent(state, victory ? 'sfx_victory' : 'sfx_defeat', {laneIndex: 0});
}

function checkDefeatCondition(state: GhostHunterEngineState): boolean {
  if (state.config.matchMode === 'coop') {
    return state.sharedHp <= 0;
  }
  if (state.config.matchMode === 'solo') {
    return (state.players[0]?.hp ?? 0) <= 0;
  }
  // Duet / Versus: end match when all players fall OR when only 1 survivor remains with HP > 0 and someone fell
  const alivePlayers = state.players.filter((p) => p.hp > 0);
  if (alivePlayers.length === 0) return true;
  if (state.players.length >= 2 && alivePlayers.length === 1) {
    // End competitively as soon as last rival is eliminated!
    return true;
  }
  return false;
}

function triggerWaveClearOrVictory(state: GhostHunterEngineState): void {
  if (state.totalWaves !== null && state.wave >= state.totalWaves) {
    enterSummary(state, true);
    return;
  }

  state.phase = 'WAVE_CLEAR';
  state.waveClearRemainingMs = ENGINE_CONSTANTS.WAVE_CLEAR_DURATION_MS;
  // Spec §3.5: partial HP/energy refill between waves
  if (state.config.matchMode === 'coop') {
    state.sharedHp = Math.min(state.sharedMaxHp, state.sharedHp + 1);
  } else {
    for (const p of state.players) {
      if (p.hp > 0) {
        p.hp = Math.min(p.maxHp, p.hp + 1);
      }
    }
  }
  emitEvent(state, 'sfx_wave_clear', {laneIndex: 0});
}

/**
 * Forces a specific ghost in a lane (helpful for deterministic unit tests and boss waves).
 */
export function spawnSpecificGhostForLane(
  state: GhostHunterEngineState,
  laneIndex: number,
  ghostId: GhostId,
  forceBoss = false,
): ActiveGhostEntity {
  return spawnGhostInLane(state, laneIndex, ghostId, forceBoss);
}

/**
 * Evaluates a player's answer tap with strict per-player lockout debounce,
 * 7 ghost trait mechanics, Lampu Suar (Streak 3x), Segel Ganda (Streak >= 2 / 5x),
 * and Mode Ramah SD cooldown (600ms vs 1000ms).
 */
export function submitPlayerAnswer(
  state: GhostHunterEngineState,
  playerIndex: number,
  optionIndex: number,
): {accepted: boolean; correct: boolean; pointsDelta: number} {
  if (state.phase !== 'WAVE_ACTIVE') {
    return {accepted: false, correct: false, pointsDelta: 0};
  }
  const player = state.players[playerIndex];
  if (!player || !player.activeQuestion) {
    return {accepted: false, correct: false, pointsDelta: 0};
  }
  if (state.config.matchMode !== 'coop' && player.hp <= 0) {
    return {accepted: false, correct: false, pointsDelta: 0};
  }
  // Spec §2.2: enforce debounce / wrong-answer lockout
  if (player.lockoutRemainingMs > 0) {
    return {accepted: false, correct: false, pointsDelta: 0};
  }

  const laneIndex = state.config.matchMode === 'coop' ? 0 : playerIndex;
  const ghost = state.ghosts.find((g) => g.laneIndex === laneIndex);
  if (!ghost || (ghost.animState !== 'idle_patrol' && ghost.animState !== 'telegraph')) {
    return {accepted: false, correct: false, pointsDelta: 0};
  }

  const question = player.activeQuestion;
  const isCorrect = optionIndex === question.correctIndex;
  player.lastTappedIndex = optionIndex;

  emitEvent(state, 'sfx_tap', {laneIndex, playerIndex});

  if (!isCorrect) {
    player.streak = 0;
    player.wrongCount += 1;
    recordTopicAttempt(player, question.topic, false, player.questionElapsedMs);
    const lockoutMs = state.config.sdFriendlyMode
      ? ENGINE_CONSTANTS.WRONG_LOCKOUT_SD_MS
      : ENGINE_CONSTANTS.WRONG_LOCKOUT_NORMAL_MS;
    player.lockoutRemainingMs = lockoutMs;
    player.feedback = {
      kind: 'wrong',
      pointsDelta: 0,
      correctAnswer: question.correctAnswer,
      message: `Belum tepat! Jawaban: ${question.correctAnswer}`,
      remainingMs: ENGINE_CONSTANTS.FEEDBACK_DURATION_MS,
    };
    if (!state.config.sdFriendlyMode) {
      state.cameraTrauma = Math.min(1, state.cameraTrauma + 0.18);
    }
    emitEvent(state, 'sfx_miss', {laneIndex, playerIndex, ghostId: ghost.ghostId});
    return {accepted: true, correct: false, pointsDelta: 0};
  }

  // === CORRECT ANSWER ===
  const profile = getGhostProfile(ghost.ghostId);
  player.streak += 1;
  player.bestStreak = Math.max(player.bestStreak, player.streak);
  player.correctCount += 1;
  player.totalResponseMs += player.questionElapsedMs;
  recordTopicAttempt(player, question.topic, true, player.questionElapsedMs);
  player.lockoutRemainingMs = ENGINE_CONSTANTS.DEBOUNCE_LOCKOUT_MS;
  player.beamIntensity = 1.0;

  // Spec §8 scoring: 100 * topicWeight * ghostMultiplier + speed bonus (<= +50 if < 40% telegraph)
  const elapsedRatio =
    ghost.telegraphTotalMs > 0
      ? Math.min(1, ghost.telegraphElapsedMs / ghost.telegraphTotalMs)
      : 1;
  const basePoints = Math.round(
    100 * question.difficultyWeight * profile.pointsMultiplier,
  );
  const speedBonus =
    elapsedRatio < 0.4 ? Math.round(50 * (1 - elapsedRatio / 0.4)) : 0;
  const superSealBonus = player.streak >= 5 ? Math.round(basePoints * 0.2) : 0;
  const pointsDelta = basePoints + speedBonus + superSealBonus;
  player.score += pointsDelta;

  // Spec §5 & §8: ARMOR_ANGKA (Genderuwo 2 HP) pierced in 1 shot at Streak >= 2 (Segel Ganda)
  const doubleSealActive = player.streak >= 2;
  const damage = doubleSealActive ? ghost.hp : 1;
  ghost.hp = Math.max(0, ghost.hp - damage);
  ghost.hitFlashSec = 0.08;

  // Spec §8: Streak 3x activates LAMPU SUAR (4s global slow)
  // In Co-op, every correct answer also charges shared Lampu Suar (+25%)
  if (state.config.matchMode === 'coop') {
    state.beaconCharge = Math.min(100, state.beaconCharge + 25);
    if (state.beaconCharge >= 100 || player.streak === 3 || (player.streak > 3 && player.streak % 3 === 0)) {
      state.beaconCharge = 0;
      state.beaconActiveRemainingMs = ENGINE_CONSTANTS.BEACON_DURATION_MS;
      emitEvent(state, 'sfx_beacon', {laneIndex, playerIndex});
    }
  } else if (player.streak > 0 && player.streak % 3 === 0) {
    state.beaconActiveRemainingMs = ENGINE_CONSTANTS.BEACON_DURATION_MS;
    state.beaconCharge = 100;
    emitEvent(state, 'sfx_beacon', {laneIndex, playerIndex});
  } else {
    state.beaconCharge = Math.min(95, (player.streak % 3) * 33);
  }

  // Spec §2.1: Duet & Versus correct answer applies 0.6s micro-slow to opponent lanes
  if (state.config.matchMode === 'duet' || state.config.matchMode === 'versus') {
    for (const rival of state.players) {
      if (rival.slotIndex !== playerIndex && rival.hp > 0) {
        rival.opponentSlowRemainingMs = Math.max(
          rival.opponentSlowRemainingMs,
          ENGINE_CONSTANTS.VERSUS_MICRO_SLOW_MS,
        );
      }
    }
  }

  if (ghost.hp > 0) {
    // Armor cracked (e.g. Genderuwo 1st hit without Segel Ganda): push back + fresh question
    ghost.progress = Math.max(0.14, ghost.progress - 0.26);
    ghost.knockbackOffset = 0.16;
    ghost.telegraphElapsedMs = Math.max(0, ghost.telegraphElapsedMs - 2200);
    state.hitstopSec = 0.04;
    if (!state.config.sdFriendlyMode) {
      state.cameraTrauma = Math.min(1, state.cameraTrauma + 0.22);
    }
    player.feedback = {
      kind: 'armor_crack',
      pointsDelta,
      correctAnswer: question.correctAnswer,
      message: `Perisai retak! +${pointsDelta} (1 hit lagi!)`,
      remainingMs: ENGINE_CONSTANTS.FEEDBACK_DURATION_MS,
    };
    player.activeQuestion = drawQuestionForPlayer(
      state,
      profile.trait === 'PENJEBAK_DISTRKTOR',
    );
    player.questionElapsedMs = 0;
    emitEvent(state, 'sfx_armor_crack', {
      laneIndex,
      playerIndex,
      ghostId: ghost.ghostId,
      points: pointsDelta,
    });
    return {accepted: true, correct: true, pointsDelta};
  }

  // === GHOST SEALED! ===
  ghost.animState = 'sealed';
  ghost.resolveRemainingMs = ENGINE_CONSTANTS.RESOLVE_SEALED_MS;
  state.hitstopSec = 0.055;
  if (!state.config.sdFriendlyMode) {
    state.cameraTrauma = Math.min(1, state.cameraTrauma + 0.28);
  }
  state.waveCurrentSeals += 1;
  state.totalGhostsSealed += 1;
  player.sealedByGhost[ghost.ghostId] =
    (player.sealedByGhost[ghost.ghostId] ?? 0) + 1;

  player.feedback = {
    kind: 'correct',
    pointsDelta,
    correctAnswer: question.correctAnswer,
    message:
      speedBonus > 0
        ? `Tersegel Kilat! +${pointsDelta}`
        : `Tersegel! +${pointsDelta}`,
    remainingMs: ENGINE_CONSTANTS.FEEDBACK_DURATION_MS,
  };

  // In Co-op, immediately give this player a fresh parallel question while seal plays
  if (state.config.matchMode === 'coop') {
    player.activeQuestion = drawQuestionForPlayer(state, false);
    player.questionElapsedMs = 0;
  }

  emitEvent(state, 'sfx_seal', {
    laneIndex,
    playerIndex,
    ghostId: ghost.ghostId,
    combo: player.streak,
    points: pointsDelta,
    xNorm: 0.5 + ghost.lateralOffset * 0.28,
    yNorm: 0.24 + ghost.progress * 0.56,
  });

  return {accepted: true, correct: true, pointsDelta};
}

/**
 * Advances simulation by clamped `dt <= 0.05s` (Spec TEMUAN-05).
 */
export function stepGame(
  state: GhostHunterEngineState,
  rawDtSec: number,
): void {
  const dt = Math.min(Math.max(rawDtSec, 0), ENGINE_CONSTANTS.MAX_DT_SEC);
  if (dt <= 0) return;
  if (
    state.phase === 'LOBBY' ||
    state.phase === 'PAUSED' ||
    state.phase === 'SUMMARY'
  ) {
    return;
  }

  const dtMs = dt * 1000;

  // Decay camera trauma & hit-flash even during hitstop (real-time visual juice)
  state.cameraTrauma = Math.max(0, state.cameraTrauma - dt * 1.9);
  for (const ghost of state.ghosts) {
    ghost.hitFlashSec = Math.max(0, ghost.hitFlashSec - dt);
    ghost.knockbackOffset = Math.max(0, ghost.knockbackOffset - dt * 0.9);
  }
  for (const player of state.players) {
    player.beamIntensity = Math.max(0, player.beamIntensity - dt * 2.4);
  }

  // Hitstop freezes simulation physics briefly on heavy seal/crack impacts
  if (state.hitstopSec > 0) {
    state.hitstopSec = Math.max(0, state.hitstopSec - dt);
    return;
  }

  // 1. COUNTDOWN -> WAVE_ACTIVE
  if (state.phase === 'COUNTDOWN') {
    state.countdownRemainingMs = Math.max(0, state.countdownRemainingMs - dtMs);
    if (state.countdownRemainingMs <= 0) {
      beginWaveSpawns(state);
    }
    return;
  }

  // 2. WAVE_CLEAR -> Next Wave
  if (state.phase === 'WAVE_CLEAR') {
    state.waveClearRemainingMs = Math.max(0, state.waveClearRemainingMs - dtMs);
    if (state.waveClearRemainingMs <= 0) {
      state.wave += 1;
      beginWaveSpawns(state);
    }
    return;
  }

  // 3. WAVE_ACTIVE simulation
  state.elapsedPlayMs += dtMs;
  if (state.beaconActiveRemainingMs > 0) {
    state.beaconActiveRemainingMs = Math.max(
      0,
      state.beaconActiveRemainingMs - dtMs,
    );
    if (state.beaconActiveRemainingMs === 0) {
      state.beaconCharge = 0;
    }
  }

  // Update player timers & feedback
  for (const player of state.players) {
    if (player.lockoutRemainingMs > 0) {
      player.lockoutRemainingMs = Math.max(0, player.lockoutRemainingMs - dtMs);
    }
    if (player.opponentSlowRemainingMs > 0) {
      player.opponentSlowRemainingMs = Math.max(
        0,
        player.opponentSlowRemainingMs - dtMs,
      );
    }
    if (player.activeQuestion) {
      player.questionElapsedMs += dtMs;
    }
    if (player.feedback) {
      const nextRem = player.feedback.remainingMs - dtMs;
      player.feedback =
        nextRem > 0 ? {...player.feedback, remainingMs: nextRem} : null;
    }
  }

  // Update active ghosts per lane
  const lanesToRespawn: number[] = [];

  for (const ghost of state.ghosts) {
    ghost.animTimeSec += dt;

    if (ghost.animState === 'sealed' || ghost.animState === 'hit_player') {
      ghost.resolveRemainingMs = Math.max(0, ghost.resolveRemainingMs - dtMs);
      if (ghost.resolveRemainingMs <= 0) {
        lanesToRespawn.push(ghost.laneIndex);
      }
      continue;
    }

    const profile = getGhostProfile(ghost.ghostId);
    const laneOwner = state.players[ghost.laneIndex];
    const waveSpeedScale = 1 + (state.wave - 1) * 0.08;
    let speed = profile.baseSpeed * waveSpeedScale;
    // Spec TEMUAN-04: cap max speed in Mode Ramah SD
    if (state.config.sdFriendlyMode) {
      speed = Math.min(speed, ENGINE_CONSTANTS.SD_MAX_SPEED);
    }

    let slowFactor = 1;
    if (state.beaconActiveRemainingMs > 0) {
      slowFactor *= ENGINE_CONSTANTS.BEACON_SLOW_FACTOR;
    }
    if (laneOwner && laneOwner.opponentSlowRemainingMs > 0) {
      slowFactor *= ENGINE_CONSTANTS.VERSUS_MICRO_SLOW_FACTOR;
    }

    // Advance depth progress & telegraph
    ghost.progress = Math.min(1, ghost.progress + speed * slowFactor * dt);
    ghost.telegraphElapsedMs += dtMs * slowFactor;

    // Procedural lateral motion per ghost archetype
    switch (profile.motionPattern) {
      case 'hop_parabola':
        ghost.lateralOffset = Math.sin(ghost.animTimeSec * 2.1) * 0.22;
        break;
      case 'float_sine':
        ghost.lateralOffset = Math.sin(ghost.animTimeSec * 2.7) * 0.45;
        break;
      case 'heavy_stomp':
        ghost.lateralOffset = Math.sin(ghost.animTimeSec * 1.4) * 0.14;
        break;
      case 'zigzag_peek':
        ghost.lateralOffset = Math.sin(ghost.animTimeSec * 4.4) * 0.58;
        break;
      case 'smooth_drift':
        ghost.lateralOffset = Math.cos(ghost.animTimeSec * 1.8) * 0.36;
        break;
      case 'mist_emerge':
        ghost.lateralOffset = Math.sin(ghost.animTimeSec * 1.5) * 0.26;
        break;
      case 'micro_jitter':
        ghost.lateralOffset =
          Math.sin(ghost.animTimeSec * 7.5) *
          (state.config.sdFriendlyMode ? 0.18 : 0.34);
        break;
    }

    // KABUT_JALUR mist countdown
    if (ghost.mistVeilRemainingMs > 0) {
      ghost.mistVeilRemainingMs = Math.max(0, ghost.mistVeilRemainingMs - dtMs);
      if (ghost.mistVeilRemainingMs === 0) {
        ghost.mistOptionIndex = null;
      }
    }

    // Telegraph warning phase (final 30% of telegraph or progress >= 0.72)
    const remainingTelegraphMs = ghost.telegraphTotalMs - ghost.telegraphElapsedMs;
    const enteringTelegraph =
      ghost.animState === 'idle_patrol' &&
      (ghost.progress >= 0.7 || remainingTelegraphMs <= 2400);

    if (enteringTelegraph) {
      ghost.animState = 'telegraph';
      emitEvent(state, 'sfx_warn', {
        laneIndex: ghost.laneIndex,
        ghostId: ghost.ghostId,
      });
    }

    // Spec §5 & TEMUAN-04: Kuntilanak visibility flicker ONLY in last 2s & NEVER in SD Friendly Mode
    ghost.visibilityFlickerActive =
      !state.config.sdFriendlyMode &&
      profile.trait === 'GANGGUAN_VISIBILITAS' &&
      remainingTelegraphMs <= 2000 &&
      remainingTelegraphMs > 0;

    // Ghost breaches danger line or telegraph runs out -> hit_player!
    if (ghost.progress >= 1 || ghost.telegraphElapsedMs >= ghost.telegraphTotalMs) {
      ghost.animState = 'hit_player';
      ghost.resolveRemainingMs = ENGINE_CONSTANTS.RESOLVE_HIT_MS;
      ghost.visibilityFlickerActive = false;

      // Spec §5: Tuyul PENCURI_WAKTU trims round bonus clock
      if (profile.trait === 'PENCURI_WAKTU') {
        state.stolenTimeMs += ENGINE_CONSTANTS.TUYUL_STEAL_TIME_MS;
      }

      if (state.config.matchMode === 'coop') {
        state.sharedHp = Math.max(0, state.sharedHp - 1);
        for (const p of state.players) {
          p.streak = 0;
          p.timeoutCount += 1;
          p.feedback = {
            kind: 'timeout',
            pointsDelta: 0,
            correctAnswer: p.activeQuestion?.correctAnswer ?? '',
            message: `${profile.displayLabel} menembus batas!`,
            remainingMs: ENGINE_CONSTANTS.FEEDBACK_DURATION_MS,
          };
        }
      } else if (laneOwner) {
        laneOwner.hp = Math.max(0, laneOwner.hp - 1);
        laneOwner.streak = 0;
        laneOwner.timeoutCount += 1;
        if (laneOwner.activeQuestion) {
          recordTopicAttempt(
            laneOwner,
            laneOwner.activeQuestion.topic,
            false,
            laneOwner.questionElapsedMs,
          );
        }
        laneOwner.feedback = {
          kind: 'timeout',
          pointsDelta: 0,
          correctAnswer: laneOwner.activeQuestion?.correctAnswer ?? '',
          message:
            profile.trait === 'PENCURI_WAKTU'
              ? 'Tuyul mencuri waktu bonus! (-1 HP)'
              : `${profile.displayLabel} lewat batas! (-1 HP)`,
          remainingMs: ENGINE_CONSTANTS.FEEDBACK_DURATION_MS,
        };
      }

      if (!state.config.sdFriendlyMode) {
        state.cameraTrauma = Math.min(1, state.cameraTrauma + 0.42);
      }
      emitEvent(state, 'sfx_miss', {
        laneIndex: ghost.laneIndex,
        ghostId: ghost.ghostId,
      });
    }
  }

  // Check defeat immediately
  if (checkDefeatCondition(state)) {
    const isCompetitiveWin =
      (state.config.matchMode === 'duet' ||
        state.config.matchMode === 'versus') &&
      state.players.some((p) => p.hp > 0);
    enterSummary(state, isCompetitiveWin);
    return;
  }

  // Check wave completion once all resolving seals settle
  if (
    state.waveCurrentSeals >= state.waveTargetSeals &&
    state.ghosts.every(
      (g) => g.animState !== 'sealed' || g.resolveRemainingMs <= 0,
    )
  ) {
    triggerWaveClearOrVictory(state);
    return;
  }

  // Respawn ghosts in lanes that finished their resolve transition
  for (const laneIdx of lanesToRespawn) {
    const laneOwner =
      state.config.matchMode === 'coop' ? null : state.players[laneIdx];
    if (laneOwner && laneOwner.hp <= 0) continue;
    const isFinalBossSeal =
      isBossWave(state.wave, state.totalWaves) &&
      state.waveCurrentSeals === state.waveTargetSeals - 1;
    spawnGhostInLane(state, laneIdx, undefined, isFinalBossSeal);
  }
}

export function drainEngineEvents(
  state: GhostHunterEngineState,
): GhostHunterEngineEvent[] {
  if (state.pendingEvents.length === 0) return [];
  const drained = [...state.pendingEvents];
  state.pendingEvents = [];
  return drained;
}
