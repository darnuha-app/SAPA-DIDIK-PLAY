import {
  computeTowerSellRefund,
  DEFAULT_WAVE_DIFFICULTY,
  ENEMY_DEFINITIONS,
  generateWavesForDifficulty,
  getTotalWavesForDifficulty,
  getTowerLevelStats,
  getTowerUpgradeCost,
  INITIAL_CASTLE_HP,
  INITIAL_MANA,
  INITIAL_METEOR_CHARGE,
  MAX_DELTA_TIME_SEC,
  MAX_METEOR_CHARGE,
  METEOR_BASE_DAMAGE,
  METEOR_SCREEN_SHAKE_INTENSITY,
  METEOR_SCREEN_SHAKE_SEC,
  METEOR_WAVE_DAMAGE_BONUS,
  PASSIVE_MANA_AMOUNT,
  PASSIVE_MANA_INTERVAL_SEC,
  QUIZ_REWARD_MANA_CORRECT,
  QUIZ_REWARD_MANA_WRONG,
  QUIZ_REWARD_METEOR_CORRECT,
  QUIZ_WAVE_COOLDOWN_SEC,
  TOWER_DEFINITIONS,
} from './constants';
import {
  buildPathGeometryLookup,
  DEFAULT_MAP_ID,
  getMapTheme,
  samplePathAtDistance,
  SHARED_PATH_LOOKUP,
  type PathGeometryLookup,
} from './maps';
import type {
  EnemyInstance,
  FloatingTextEffect,
  GameSpeedMultiplier,
  KingdomDefenseGameState,
  LightningArcEffect,
  MapId,
  MeteorStrikeEffect,
  ParticleEffect,
  PauseReason,
  PendingSpawnEntry,
  Point2D,
  ProjectileInstance,
  QuizFeedbackState,
  TowerInstance,
  TowerLevel,
  TowerTypeId,
  WaveDefinition,
  WaveDifficultyId,
} from './types';

export type EngineAudioCue =
  | 'ui_click'
  | 'build'
  | 'upgrade'
  | 'sell'
  | 'shoot_arrow'
  | 'shoot_ice'
  | 'shoot_cannon'
  | 'shoot_lightning'
  | 'explosion'
  | 'enemy_defeat'
  | 'castle_hit'
  | 'wave_start'
  | 'wave_clear'
  | 'meteor_launch'
  | 'meteor_impact'
  | 'quiz_correct'
  | 'quiz_wrong'
  | 'victory'
  | 'defeat';

export interface EngineActionResult {
  readonly ok: boolean;
  readonly reason?: string;
  readonly state: KingdomDefenseGameState;
  readonly cues: readonly EngineAudioCue[];
}

export interface EngineStepResult {
  readonly state: KingdomDefenseGameState;
  readonly cues: readonly EngineAudioCue[];
}

export interface QuizApplyResult {
  readonly state: KingdomDefenseGameState;
  readonly feedback: QuizFeedbackState;
  readonly cues: readonly EngineAudioCue[];
}

type MutableEnemy = {
  -readonly [K in keyof EnemyInstance]: EnemyInstance[K];
} & {
  killedByTowerId?: string;
};

const MAX_PARTICLES = 180;
const MAX_FLOATING_TEXTS = 36;
const METEOR_IMPACT_RADIUS = 108;

const QUIZ_CORRECT_MESSAGES: readonly string[] = [
  'Luar biasa! Kristal Mana benteng bersinar terang!',
  'Tepat sekali! Pasukan benteng semakin kuat!',
  'Hebat! Energi Mana dan Meteor bertambah drastis!',
  'Brilian! Strategi dan ilmumu menyelamatkan kerajaan!',
];

const QUIZ_WRONG_MESSAGES: readonly string[] = [
  'Tetap semangat! +10 Mana hiburan untuk terus bertahan!',
  'Hampir tepat! Jangan menyerah, +10 Mana tetap untukmu!',
  'Belajar sambil bertahan! Ini +10 Mana penyemangat!',
];

const pathLookupCache = new Map<MapId, PathGeometryLookup>();
const waveListCache = new Map<WaveDifficultyId, readonly WaveDefinition[]>();

function getPathLookupForMap(mapId: MapId): PathGeometryLookup {
  const cached = pathLookupCache.get(mapId);
  if (cached) return cached;
  const theme = getMapTheme(mapId);
  const lookup =
    theme.waypoints === SHARED_PATH_LOOKUP.waypoints
      ? SHARED_PATH_LOOKUP
      : buildPathGeometryLookup(theme.waypoints);
  pathLookupCache.set(mapId, lookup);
  return lookup;
}

export function getWavesForDifficulty(
  difficulty: WaveDifficultyId,
): readonly WaveDefinition[] {
  const cached = waveListCache.get(difficulty);
  if (cached) return cached;
  const waves = generateWavesForDifficulty(difficulty);
  waveListCache.set(difficulty, waves);
  return waves;
}

export function getCurrentWaveDefinition(
  state: KingdomDefenseGameState,
): WaveDefinition | null {
  if (state.currentWave <= 0) return null;
  const waves = getWavesForDifficulty(state.difficulty);
  return waves[state.currentWave - 1] ?? null;
}

export function getNextWaveDefinition(
  state: KingdomDefenseGameState,
): WaveDefinition | null {
  const waves = getWavesForDifficulty(state.difficulty);
  return waves[state.currentWave] ?? null;
}

export function createInitialGameState(options?: {
  mapId?: MapId;
  difficulty?: WaveDifficultyId;
  nowMs?: number;
}): KingdomDefenseGameState {
  const mapId = options?.mapId ?? DEFAULT_MAP_ID;
  const difficulty = options?.difficulty ?? DEFAULT_WAVE_DIFFICULTY;
  const nowMs = options?.nowMs ?? Date.now();

  return {
    phase: 'lobby',
    mapId,
    difficulty,
    totalWaves: getTotalWavesForDifficulty(difficulty),
    currentWave: 0,
    waveElapsedSec: 0,
    mana: INITIAL_MANA,
    hp: INITIAL_CASTLE_HP,
    maxHp: INITIAL_CASTLE_HP,
    meteorCharge: INITIAL_METEOR_CHARGE,
    speed: 1,
    pauseReasons: [],
    selectedPadId: null,
    towers: [],
    enemies: [],
    spawnQueue: [],
    projectiles: [],
    lightningArcs: [],
    meteorStrikes: [],
    particles: [],
    floatingTexts: [],
    passiveManaTimerSec: 0,
    quizCooldownSec: 0,
    screenShakeSec: 0,
    screenShakeIntensity: 0,
    castleHitFlashSec: 0,
    castleShieldPulseTime: 0,
    totalTimeSec: 0,
    enemiesDefeated: 0,
    quizCorrectCount: 0,
    quizWrongCount: 0,
    totalManaEarned: INITIAL_MANA,
    nextEntitySeq: 1,
    startedAtMs: nowMs,
    completedAtMs: null,
  };
}

export function startNewMatch(
  mapId: MapId,
  difficulty: WaveDifficultyId,
  nowMs: number = Date.now(),
): KingdomDefenseGameState {
  const base = createInitialGameState({mapId, difficulty, nowMs});
  return {
    ...base,
    phase: 'prep',
  };
}

export function restartMatch(
  state: KingdomDefenseGameState,
  nowMs: number = Date.now(),
): KingdomDefenseGameState {
  return startNewMatch(state.mapId, state.difficulty, nowMs);
}

export function returnToLobby(
  state: KingdomDefenseGameState,
  nowMs: number = Date.now(),
): KingdomDefenseGameState {
  return createInitialGameState({
    mapId: state.mapId,
    difficulty: state.difficulty,
    nowMs,
  });
}

export function isGamePaused(state: KingdomDefenseGameState): boolean {
  return state.pauseReasons.length > 0;
}

export function addPauseReason(
  state: KingdomDefenseGameState,
  reason: PauseReason,
): KingdomDefenseGameState {
  if (state.pauseReasons.includes(reason)) return state;
  return {
    ...state,
    pauseReasons: [...state.pauseReasons, reason],
  };
}

export function removePauseReason(
  state: KingdomDefenseGameState,
  reason: PauseReason,
): KingdomDefenseGameState {
  if (!state.pauseReasons.includes(reason)) return state;
  return {
    ...state,
    pauseReasons: state.pauseReasons.filter((item) => item !== reason),
  };
}

export function toggleManualPause(
  state: KingdomDefenseGameState,
): KingdomDefenseGameState {
  if (state.pauseReasons.includes('manual')) {
    return removePauseReason(state, 'manual');
  }
  return addPauseReason(state, 'manual');
}

export function setGameSpeed(
  state: KingdomDefenseGameState,
  speed: GameSpeedMultiplier,
): KingdomDefenseGameState {
  if (state.speed === speed) return state;
  return {...state, speed};
}

export function toggleGameSpeed(
  state: KingdomDefenseGameState,
): KingdomDefenseGameState {
  return setGameSpeed(state, state.speed === 1 ? 2 : 1);
}

export function selectPad(
  state: KingdomDefenseGameState,
  padId: string | null,
): KingdomDefenseGameState {
  if (state.phase !== 'prep' && state.phase !== 'wave') {
    return state.selectedPadId === null ? state : {...state, selectedPadId: null};
  }
  if (state.selectedPadId === padId) return state;
  return {...state, selectedPadId: padId};
}

export function getTowerOnPad(
  state: KingdomDefenseGameState,
  padId: string,
): TowerInstance | undefined {
  return state.towers.find((tower) => tower.padId === padId);
}

export function canOpenQuiz(state: KingdomDefenseGameState): boolean {
  if (state.phase === 'prep') return true;
  if (state.phase === 'wave') return state.quizCooldownSec <= 0;
  return false;
}

export function canStartNextWave(state: KingdomDefenseGameState): boolean {
  return state.phase === 'prep' && state.currentWave < state.totalWaves;
}

export function canCastMeteor(state: KingdomDefenseGameState): boolean {
  return (
    state.phase === 'wave' &&
    state.meteorCharge >= MAX_METEOR_CHARGE &&
    state.enemies.length > 0
  );
}

function createParticleBurst(
  startSeq: number,
  x: number,
  y: number,
  count: number,
  colorHex: string,
  options?: {
    speedMin?: number;
    speedMax?: number;
    radiusMin?: number;
    radiusMax?: number;
    durationSec?: number;
    gravity?: number;
  },
): {particles: ParticleEffect[]; nextSeq: number} {
  const speedMin = options?.speedMin ?? 45;
  const speedMax = options?.speedMax ?? 135;
  const radiusMin = options?.radiusMin ?? 2.5;
  const radiusMax = options?.radiusMax ?? 5.5;
  const durationSec = options?.durationSec ?? 0.55;
  const gravity = options?.gravity ?? 150;

  const particles: ParticleEffect[] = [];
  let seq = startSeq;

  for (let i = 0; i < count; i++) {
    const angle = (Math.PI * 2 * i) / count + ((seq * 1.618033) % 0.65);
    const ratio = ((seq * 37) % 100) / 100;
    const speed = speedMin + (speedMax - speedMin) * ratio;
    const radius = radiusMin + (radiusMax - radiusMin) * (((seq * 53) % 100) / 100);

    particles.push({
      id: `pt-${seq}`,
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 25,
      radius,
      colorHex,
      remainingSec: durationSec,
      durationSec,
      gravity,
    });
    seq += 1;
  }

  return {particles, nextSeq: seq};
}

function appendParticles(
  existing: readonly ParticleEffect[],
  incoming: readonly ParticleEffect[],
): ParticleEffect[] {
  if (incoming.length === 0) return [...existing];
  const merged = [...existing, ...incoming];
  return merged.length > MAX_PARTICLES
    ? merged.slice(merged.length - MAX_PARTICLES)
    : merged;
}

function appendFloatingText(
  existing: readonly FloatingTextEffect[],
  nextText: FloatingTextEffect,
): FloatingTextEffect[] {
  const merged = [...existing, nextText];
  return merged.length > MAX_FLOATING_TEXTS
    ? merged.slice(merged.length - MAX_FLOATING_TEXTS)
    : merged;
}

export function buildTower(
  state: KingdomDefenseGameState,
  padId: string,
  towerType: TowerTypeId,
): EngineActionResult {
  if (state.phase !== 'prep' && state.phase !== 'wave') {
    return {ok: false, reason: 'Pertandingan tidak sedang aktif.', state, cues: []};
  }

  const theme = getMapTheme(state.mapId);
  const pad = theme.pads.find((item) => item.id === padId);
  if (!pad) {
    return {ok: false, reason: 'Pad bangunan tidak ditemukan.', state, cues: []};
  }

  if (getTowerOnPad(state, padId)) {
    return {ok: false, reason: 'Pad sudah terisi menara.', state, cues: []};
  }

  const towerDef = TOWER_DEFINITIONS[towerType];
  const level1 = towerDef.levels[0];
  if (state.mana < level1.cost) {
    return {ok: false, reason: 'Mana tidak cukup.', state, cues: []};
  }

  let seq = state.nextEntitySeq;
  const newTower: TowerInstance = {
    id: `tw-${seq++}`,
    padId: pad.id,
    type: towerType,
    level: 1,
    x: pad.x,
    y: pad.y,
    totalInvestedMana: level1.cost,
    cooldownSec: 0,
    facingSign: 1,
    recoilTimerSec: 0.2,
    pulsePhase: 0,
    kills: 0,
  };

  const burst = createParticleBurst(seq, pad.x, pad.y - 16, 12, towerDef.accentHex, {
    speedMin: 40,
    speedMax: 115,
    durationSec: 0.52,
    gravity: 120,
  });
  seq = burst.nextSeq;

  const text: FloatingTextEffect = {
    id: `ft-${seq++}`,
    text: `-${level1.cost} Mana`,
    x: pad.x,
    y: pad.y - 54,
    colorHex: '#FCD34D',
    remainingSec: 1.05,
    durationSec: 1.05,
    scale: 1,
  };

  return {
    ok: true,
    state: {
      ...state,
      mana: state.mana - level1.cost,
      selectedPadId: null,
      towers: [...state.towers, newTower],
      particles: appendParticles(state.particles, burst.particles),
      floatingTexts: appendFloatingText(state.floatingTexts, text),
      nextEntitySeq: seq,
    },
    cues: ['build'],
  };
}

export function upgradeTower(
  state: KingdomDefenseGameState,
  padId: string,
): EngineActionResult {
  if (state.phase !== 'prep' && state.phase !== 'wave') {
    return {ok: false, reason: 'Pertandingan tidak sedang aktif.', state, cues: []};
  }

  const tower = getTowerOnPad(state, padId);
  if (!tower) {
    return {ok: false, reason: 'Tidak ada menara di pad ini.', state, cues: []};
  }

  const upgradeCost = getTowerUpgradeCost(tower.type, tower.level);
  if (upgradeCost === null || tower.level >= 3) {
    return {ok: false, reason: 'Menara sudah mencapai level maksimal.', state, cues: []};
  }

  if (state.mana < upgradeCost) {
    return {ok: false, reason: 'Mana tidak cukup untuk upgrade.', state, cues: []};
  }

  const nextLevel = (tower.level + 1) as TowerLevel;
  let seq = state.nextEntitySeq;

  const updatedTowers = state.towers.map((item) =>
    item.id === tower.id
      ? {
          ...item,
          level: nextLevel,
          totalInvestedMana: item.totalInvestedMana + upgradeCost,
          recoilTimerSec: 0.26,
        }
      : item,
  );

  const burst = createParticleBurst(seq, tower.x, tower.y - 24, 14, '#F59E0B', {
    speedMin: 50,
    speedMax: 145,
    durationSec: 0.62,
    gravity: 110,
  });
  seq = burst.nextSeq;

  const text: FloatingTextEffect = {
    id: `ft-${seq++}`,
    text: `Lv.${nextLevel}!`,
    x: tower.x,
    y: tower.y - 64,
    colorHex: '#FDE047',
    remainingSec: 1.15,
    durationSec: 1.15,
    scale: 1.12,
  };

  return {
    ok: true,
    state: {
      ...state,
      mana: state.mana - upgradeCost,
      selectedPadId: null,
      towers: updatedTowers,
      particles: appendParticles(state.particles, burst.particles),
      floatingTexts: appendFloatingText(state.floatingTexts, text),
      nextEntitySeq: seq,
    },
    cues: ['upgrade'],
  };
}

export function sellTower(
  state: KingdomDefenseGameState,
  padId: string,
): EngineActionResult {
  if (state.phase !== 'prep' && state.phase !== 'wave') {
    return {ok: false, reason: 'Pertandingan tidak sedang aktif.', state, cues: []};
  }

  const tower = getTowerOnPad(state, padId);
  if (!tower) {
    return {ok: false, reason: 'Tidak ada menara untuk dijual.', state, cues: []};
  }

  const refund = computeTowerSellRefund(tower.totalInvestedMana);
  let seq = state.nextEntitySeq;

  const burst = createParticleBurst(seq, tower.x, tower.y - 16, 10, '#38BDF8', {
    speedMin: 35,
    speedMax: 105,
    durationSec: 0.5,
    gravity: 110,
  });
  seq = burst.nextSeq;

  const text: FloatingTextEffect = {
    id: `ft-${seq++}`,
    text: `+${refund} Mana`,
    x: tower.x,
    y: tower.y - 54,
    colorHex: '#38BDF8',
    remainingSec: 1.1,
    durationSec: 1.1,
    scale: 1.05,
  };

  return {
    ok: true,
    state: {
      ...state,
      mana: state.mana + refund,
      selectedPadId: null,
      towers: state.towers.filter((item) => item.id !== tower.id),
      particles: appendParticles(state.particles, burst.particles),
      floatingTexts: appendFloatingText(state.floatingTexts, text),
      nextEntitySeq: seq,
    },
    cues: ['sell'],
  };
}

export function startNextWave(state: KingdomDefenseGameState): EngineActionResult {
  if (!canStartNextWave(state)) {
    return {ok: false, reason: 'Gelombang berikutnya belum siap dimulai.', state, cues: []};
  }

  const nextWaveNumber = state.currentWave + 1;
  const waves = getWavesForDifficulty(state.difficulty);
  const waveDef = waves[nextWaveNumber - 1];
  if (!waveDef) {
    return {ok: false, reason: 'Definisi gelombang tidak ditemukan.', state, cues: []};
  }

  let seq = state.nextEntitySeq;
  const queue: PendingSpawnEntry[] = [];

  for (const group of waveDef.groups) {
    for (let i = 0; i < group.count; i++) {
      queue.push({
        id: `sp-${nextWaveNumber}-${seq++}`,
        enemyType: group.enemyType,
        spawnAtWaveSec: Number((group.startDelaySec + i * group.intervalSec).toFixed(3)),
        hpMultiplier: group.hpMultiplier,
        speedMultiplier: group.speedMultiplier,
      });
    }
  }

  queue.sort((a, b) => a.spawnAtWaveSec - b.spawnAtWaveSec);

  const banner: FloatingTextEffect = {
    id: `ft-${seq++}`,
    text: `Wave ${nextWaveNumber}: ${waveDef.title}`,
    x: 640,
    y: 168,
    colorHex: '#FDE68A',
    remainingSec: 1.8,
    durationSec: 1.8,
    scale: 1.25,
  };

  return {
    ok: true,
    state: {
      ...state,
      phase: 'wave',
      currentWave: nextWaveNumber,
      waveElapsedSec: 0,
      passiveManaTimerSec: 0,
      selectedPadId: null,
      spawnQueue: queue,
      floatingTexts: appendFloatingText(state.floatingTexts, banner),
      nextEntitySeq: seq,
    },
    cues: ['wave_start'],
  };
}

export function applyQuizAnswerResult(
  state: KingdomDefenseGameState,
  selectedIndex: number,
  isCorrect: boolean,
): QuizApplyResult {
  const theme = getMapTheme(state.mapId);
  let seq = state.nextEntitySeq;

  if (isCorrect) {
    const nextMeteor = Math.min(
      MAX_METEOR_CHARGE,
      state.meteorCharge + QUIZ_REWARD_METEOR_CORRECT,
    );
    const actualMeteorGain = nextMeteor - state.meteorCharge;
    const message =
      QUIZ_CORRECT_MESSAGES[state.quizCorrectCount % QUIZ_CORRECT_MESSAGES.length];

    const burst = createParticleBurst(
      seq,
      theme.castle.shieldCenterX,
      theme.castle.shieldCenterY,
      16,
      '#38BDF8',
      {speedMin: 60, speedMax: 165, durationSec: 0.7, gravity: 80},
    );
    seq = burst.nextSeq;

    const text: FloatingTextEffect = {
      id: `ft-${seq++}`,
      text: `+${QUIZ_REWARD_MANA_CORRECT} Mana · +${QUIZ_REWARD_METEOR_CORRECT}% Meteor`,
      x: 640,
      y: 155,
      colorHex: '#34D399',
      remainingSec: 1.65,
      durationSec: 1.65,
      scale: 1.18,
    };

    return {
      state: {
        ...state,
        mana: state.mana + QUIZ_REWARD_MANA_CORRECT,
        totalManaEarned: state.totalManaEarned + QUIZ_REWARD_MANA_CORRECT,
        meteorCharge: nextMeteor,
        quizCorrectCount: state.quizCorrectCount + 1,
        particles: appendParticles(state.particles, burst.particles),
        floatingTexts: appendFloatingText(state.floatingTexts, text),
        nextEntitySeq: seq,
      },
      feedback: {
        selectedIndex,
        isCorrect: true,
        manaAwarded: QUIZ_REWARD_MANA_CORRECT,
        meteorAwarded: actualMeteorGain,
        message,
      },
      cues: ['quiz_correct'],
    };
  }

  const message =
    QUIZ_WRONG_MESSAGES[state.quizWrongCount % QUIZ_WRONG_MESSAGES.length];

  const text: FloatingTextEffect = {
    id: `ft-${seq++}`,
    text: `+${QUIZ_REWARD_MANA_WRONG} Mana Semangat!`,
    x: 640,
    y: 155,
    colorHex: '#FCD34D',
    remainingSec: 1.45,
    durationSec: 1.45,
    scale: 1.08,
  };

  return {
    state: {
      ...state,
      mana: state.mana + QUIZ_REWARD_MANA_WRONG,
      totalManaEarned: state.totalManaEarned + QUIZ_REWARD_MANA_WRONG,
      quizWrongCount: state.quizWrongCount + 1,
      floatingTexts: appendFloatingText(state.floatingTexts, text),
      nextEntitySeq: seq,
    },
    feedback: {
      selectedIndex,
      isCorrect: false,
      manaAwarded: QUIZ_REWARD_MANA_WRONG,
      meteorAwarded: 0,
      message,
    },
    cues: ['quiz_wrong'],
  };
}

/**
 * Applies the 20-second quiz cooldown ONLY when closing the quiz during an active wave.
 * During prep phase, quiz remains freely reusable (anti-soft-lock).
 */
export function markQuizSessionClosed(
  state: KingdomDefenseGameState,
): KingdomDefenseGameState {
  const nextState = removePauseReason(state, 'quiz');
  if (nextState.phase === 'wave') {
    return {
      ...nextState,
      quizCooldownSec: QUIZ_WAVE_COOLDOWN_SEC,
    };
  }
  return {
    ...nextState,
    quizCooldownSec: 0,
  };
}

export function castMeteorShower(
  state: KingdomDefenseGameState,
): EngineActionResult {
  if (!canCastMeteor(state)) {
    return {
      ok: false,
      reason:
        state.meteorCharge < MAX_METEOR_CHARGE
          ? 'Charge Meteor belum penuh (100%).'
          : 'Belum ada musuh aktif di arena.',
      state,
      cues: [],
    };
  }

  let seq = state.nextEntitySeq;
  const strikes: MeteorStrikeEffect[] = state.enemies.map((enemy, idx) => {
    const enemyDef = ENEMY_DEFINITIONS[enemy.type];
    const targetY = enemy.y + enemyDef.flyOffsetY;
    const durationSec = Number((0.42 + (idx % 5) * 0.06).toFixed(2));
    return {
      id: `mt-${seq++}`,
      startX: enemy.x - 160 - (idx % 3) * 35,
      startY: -90 - (idx % 4) * 38,
      targetX: enemy.x,
      targetY,
      progress: 0,
      durationSec,
      impacted: false,
    };
  });

  const announcement: FloatingTextEffect = {
    id: `ft-${seq++}`,
    text: 'HUJAN METEOR CAHAYA!',
    x: 640,
    y: 162,
    colorHex: '#FB923C',
    remainingSec: 1.5,
    durationSec: 1.5,
    scale: 1.32,
  };

  return {
    ok: true,
    state: {
      ...state,
      meteorCharge: 0,
      meteorStrikes: [...state.meteorStrikes, ...strikes],
      screenShakeSec: Math.max(state.screenShakeSec, METEOR_SCREEN_SHAKE_SEC * 0.5),
      screenShakeIntensity: Math.max(
        state.screenShakeIntensity,
        METEOR_SCREEN_SHAKE_INTENSITY * 0.65,
      ),
      floatingTexts: appendFloatingText(state.floatingTexts, announcement),
      nextEntitySeq: seq,
    },
    cues: ['meteor_launch'],
  };
}

function advanceVisualEffects(
  state: KingdomDefenseGameState,
  dt: number,
  realDt: number,
): {
  lightningArcs: LightningArcEffect[];
  particles: ParticleEffect[];
  floatingTexts: FloatingTextEffect[];
  screenShakeSec: number;
  screenShakeIntensity: number;
  castleHitFlashSec: number;
  castleShieldPulseTime: number;
} {
  const lightningArcs: LightningArcEffect[] = [];
  for (const arc of state.lightningArcs) {
    const remainingSec = arc.remainingSec - dt;
    if (remainingSec > 0) {
      lightningArcs.push({...arc, remainingSec});
    }
  }

  const particles: ParticleEffect[] = [];
  for (const pt of state.particles) {
    const remainingSec = pt.remainingSec - realDt;
    if (remainingSec > 0) {
      const nextVy = pt.vy + pt.gravity * realDt;
      particles.push({
        ...pt,
        x: pt.x + pt.vx * realDt,
        y: pt.y + nextVy * realDt,
        vy: nextVy,
        remainingSec,
      });
    }
  }

  const floatingTexts: FloatingTextEffect[] = [];
  for (const ft of state.floatingTexts) {
    const remainingSec = ft.remainingSec - realDt;
    if (remainingSec > 0) {
      floatingTexts.push({
        ...ft,
        y: ft.y - 28 * realDt,
        remainingSec,
      });
    }
  }

  const screenShakeSec = Math.max(0, state.screenShakeSec - realDt);
  const screenShakeIntensity = screenShakeSec > 0 ? state.screenShakeIntensity : 0;
  const castleHitFlashSec = Math.max(0, state.castleHitFlashSec - realDt);
  const castleShieldPulseTime = state.castleShieldPulseTime + realDt;

  return {
    lightningArcs,
    particles,
    floatingTexts,
    screenShakeSec,
    screenShakeIntensity,
    castleHitFlashSec,
    castleShieldPulseTime,
  };
}

/**
 * Pure 60fps simulation tick. Clamps raw delta time to `MAX_DELTA_TIME_SEC` (0.05s)
 * to guarantee zero tunneling on frame hiccups or background tab returns.
 */
export function stepGameSimulation(
  state: KingdomDefenseGameState,
  rawDtSec: number,
  nowMs: number = Date.now(),
): EngineStepResult {
  const realDt = Math.min(MAX_DELTA_TIME_SEC, Math.max(0, rawDtSec));
  if (realDt <= 0) {
    return {state, cues: []};
  }

  // Freeze entire gameplay simulation while any pause reason is active
  if (isGamePaused(state)) {
    return {state, cues: []};
  }

  // In lobby / victory / defeat, keep subtle ambient animations & particles running smoothly
  if (state.phase === 'lobby' || state.phase === 'victory' || state.phase === 'defeat') {
    const fx = advanceVisualEffects(state, realDt, realDt);
    return {
      state: {
        ...state,
        ...fx,
      },
      cues: [],
    };
  }

  // In prep phase, animate castle shield, tower idle pulse, and build particles
  if (state.phase === 'prep') {
    const fx = advanceVisualEffects(state, realDt, realDt);
    const towers = state.towers.map((tower) => ({
      ...tower,
      recoilTimerSec: Math.max(0, tower.recoilTimerSec - realDt),
      pulsePhase: tower.pulsePhase + realDt * 3.0,
    }));
    return {
      state: {
        ...state,
        towers,
        ...fx,
      },
      cues: [],
    };
  }

  // Active Wave Simulation
  const dt = realDt * state.speed;
  const cues: EngineAudioCue[] = [];
  const theme = getMapTheme(state.mapId);
  const pathLookup = getPathLookupForMap(state.mapId);

  let seq = state.nextEntitySeq;
  let mana = state.mana;
  let totalManaEarned = state.totalManaEarned;
  let hp = state.hp;
  let meteorCharge = state.meteorCharge;
  let enemiesDefeated = state.enemiesDefeated;
  let waveElapsedSec = state.waveElapsedSec + dt;
  let passiveManaTimerSec = state.passiveManaTimerSec + dt;
  let quizCooldownSec = Math.max(0, state.quizCooldownSec - dt);

  const fx = advanceVisualEffects(state, dt, realDt);
  let particles = fx.particles;
  let floatingTexts = fx.floatingTexts;
  let lightningArcs = fx.lightningArcs;
  let screenShakeSec = fx.screenShakeSec;
  let screenShakeIntensity = fx.screenShakeIntensity;
  let castleHitFlashSec = fx.castleHitFlashSec;
  const castleShieldPulseTime = fx.castleShieldPulseTime;

  // 1. Passive Mana Regeneration (+2 Mana every 3s during active wave)
  while (passiveManaTimerSec >= PASSIVE_MANA_INTERVAL_SEC) {
    passiveManaTimerSec -= PASSIVE_MANA_INTERVAL_SEC;
    mana += PASSIVE_MANA_AMOUNT;
    totalManaEarned += PASSIVE_MANA_AMOUNT;
  }

  // 2. Spawn Queue Processing
  const remainingQueue: PendingSpawnEntry[] = [];
  const mutableEnemies: MutableEnemy[] = state.enemies.map((enemy) => ({...enemy}));

  for (const entry of state.spawnQueue) {
    if (entry.spawnAtWaveSec <= waveElapsedSec) {
      const def = ENEMY_DEFINITIONS[entry.enemyType];
      const startPose = samplePathAtDistance(0, pathLookup);
      const maxHp = Math.max(1, Math.round(def.baseHp * entry.hpMultiplier));
      mutableEnemies.push({
        id: `en-${seq++}`,
        type: entry.enemyType,
        hp: maxHp,
        maxHp,
        baseSpeed: def.baseSpeed * entry.speedMultiplier,
        distanceTraveled: 0,
        x: startPose.x,
        y: startPose.y,
        dirX: startPose.dirX,
        dirY: startPose.dirY,
        slowRemainingSec: 0,
        slowPercent: 0,
        hitFlashSec: 0,
        animTime: (seq % 7) * 0.31,
        castleDamage: def.castleDamage,
        manaReward: def.manaReward,
        meteorChargeReward: def.meteorChargeReward,
      });
    } else {
      remainingQueue.push(entry);
    }
  }

  // 3. Move Active Enemies Along S-Curve & Check Castle Reach
  const survivingEnemies: MutableEnemy[] = [];

  for (const enemy of mutableEnemies) {
    const nextSlowRemaining = Math.max(0, enemy.slowRemainingSec - dt);
    const activeSlowPercent = nextSlowRemaining > 0 ? enemy.slowPercent : 0;
    const effectiveSpeed = enemy.baseSpeed * (1 - activeSlowPercent);
    const nextDistance = enemy.distanceTraveled + effectiveSpeed * dt;
    const pose = samplePathAtDistance(nextDistance, pathLookup);

    if (pose.reachedEnd) {
      hp = Math.max(0, hp - enemy.castleDamage);
      castleHitFlashSec = 0.45;
      screenShakeSec = Math.max(screenShakeSec, 0.32);
      screenShakeIntensity = Math.max(screenShakeIntensity, 6.5);
      cues.push('castle_hit');

      const burst = createParticleBurst(
        seq,
        theme.castle.shieldCenterX - 38,
        theme.castle.shieldCenterY + 12,
        12,
        '#EF4444',
        {speedMin: 45, speedMax: 135, durationSec: 0.55, gravity: 150},
      );
      seq = burst.nextSeq;
      particles = appendParticles(particles, burst.particles);
      floatingTexts = appendFloatingText(floatingTexts, {
        id: `ft-${seq++}`,
        text: `-${enemy.castleDamage} HP`,
        x: theme.castle.shieldCenterX - 24,
        y: theme.castle.shieldCenterY - 26,
        colorHex: '#F87171',
        remainingSec: 1.25,
        durationSec: 1.25,
        scale: 1.2,
      });
      continue;
    }

    survivingEnemies.push({
      ...enemy,
      distanceTraveled: nextDistance,
      x: pose.x,
      y: pose.y,
      dirX: pose.dirX,
      dirY: pose.dirY,
      slowRemainingSec: nextSlowRemaining,
      slowPercent: activeSlowPercent,
      hitFlashSec: Math.max(0, enemy.hitFlashSec - dt),
      animTime: enemy.animTime + dt,
    });
  }

  // 4. Immediate Defeat Check if Castle HP Hit 0
  if (hp <= 0) {
    cues.push('defeat');
    const defeatBurst = createParticleBurst(
      seq,
      theme.castle.shieldCenterX,
      theme.castle.shieldCenterY,
      24,
      '#EF4444',
      {speedMin: 60, speedMax: 200, durationSec: 0.85, gravity: 140},
    );
    seq = defeatBurst.nextSeq;
    particles = appendParticles(particles, defeatBurst.particles);

    return {
      state: {
        ...state,
        phase: 'defeat',
        hp: 0,
        mana,
        totalManaEarned,
        meteorCharge,
        waveElapsedSec,
        totalTimeSec: state.totalTimeSec + dt,
        passiveManaTimerSec,
        quizCooldownSec,
        selectedPadId: null,
        enemies: [],
        spawnQueue: [],
        projectiles: [],
        lightningArcs,
        meteorStrikes: [],
        particles,
        floatingTexts,
        screenShakeSec: 0.55,
        screenShakeIntensity: 10,
        castleHitFlashSec: 0.65,
        castleShieldPulseTime,
        enemiesDefeated,
        nextEntitySeq: seq,
        completedAtMs: nowMs,
      },
      cues,
    };
  }

  // 5. Tower Targeting ("First" along path) & Firing
  const mutableTowers = state.towers.map((tower) => ({...tower}));
  const mutableProjectiles: ProjectileInstance[] = state.projectiles.map((p) => ({...p}));

  for (let i = 0; i < mutableTowers.length; i++) {
    const tower = mutableTowers[i];
    const def = TOWER_DEFINITIONS[tower.type];
    const stats = getTowerLevelStats(tower.type, tower.level);

    let cooldownSec = Math.max(0, tower.cooldownSec - dt);
    let recoilTimerSec = Math.max(0, tower.recoilTimerSec - dt);
    let facingSign = tower.facingSign;
    const pulsePhase = tower.pulsePhase + dt * 3.4;

    if (cooldownSec <= 0 && survivingEnemies.length > 0) {
      // Choose furthest enemy along S-curve inside tower range
      let bestTargetIdx = -1;
      let bestProgress = -1;
      for (let eIdx = 0; eIdx < survivingEnemies.length; eIdx++) {
        const candidate = survivingEnemies[eIdx];
        if (candidate.hp <= 0) continue;
        const dist = Math.hypot(candidate.x - tower.x, candidate.y - tower.y);
        if (dist <= stats.range && candidate.distanceTraveled > bestProgress) {
          bestProgress = candidate.distanceTraveled;
          bestTargetIdx = eIdx;
        }
      }

      if (bestTargetIdx >= 0) {
        const target = survivingEnemies[bestTargetIdx];
        if (def.flipTowardsTarget) {
          facingSign = target.x > tower.x ? -1 : 1;
        }
        cooldownSec = 1 / stats.fireRate;
        recoilTimerSec = 0.22;

        if (tower.type === 'lightning') {
          const maxChains = stats.chainCount ?? 3;
          const chainRadius = stats.chainRadius ?? 160;
          const hitIndices: number[] = [bestTargetIdx];
          let anchorEnemy = target;

          while (hitIndices.length < maxChains) {
            let nextIdx = -1;
            let nearestDist = Number.POSITIVE_INFINITY;
            for (let eIdx = 0; eIdx < survivingEnemies.length; eIdx++) {
              if (hitIndices.includes(eIdx)) continue;
              const cand = survivingEnemies[eIdx];
              if (cand.hp <= 0) continue;
              const d = Math.hypot(cand.x - anchorEnemy.x, cand.y - anchorEnemy.y);
              if (d <= chainRadius && d < nearestDist) {
                nearestDist = d;
                nextIdx = eIdx;
              }
            }
            if (nextIdx < 0) break;
            hitIndices.push(nextIdx);
            anchorEnemy = survivingEnemies[nextIdx];
          }

          const arcPoints: Point2D[] = [{x: tower.x, y: tower.y - 52}];
          hitIndices.forEach((enemyIdx, chainOrder) => {
            const victim = survivingEnemies[enemyIdx];
            const victimDef = ENEMY_DEFINITIONS[victim.type];
            const chainFalloff = chainOrder === 0 ? 1 : chainOrder === 1 ? 0.85 : 0.75;
            const dmg = Math.max(1, Math.round(stats.damage * chainFalloff));
            const visualY = victim.y + victimDef.flyOffsetY - 14;

            victim.hp -= dmg;
            victim.hitFlashSec = 0.14;
            if (victim.hp <= 0 && !victim.killedByTowerId) {
              victim.killedByTowerId = tower.id;
            }
            arcPoints.push({x: victim.x, y: visualY});

            const spark = createParticleBurst(seq, victim.x, visualY, 5, '#C084FC', {
              speedMin: 35,
              speedMax: 95,
              radiusMin: 2,
              radiusMax: 4,
              durationSec: 0.3,
              gravity: 60,
            });
            seq = spark.nextSeq;
            particles = appendParticles(particles, spark.particles);
          });

          lightningArcs.push({
            id: `la-${seq++}`,
            points: arcPoints,
            remainingSec: 0.22,
            durationSec: 0.22,
          });
          cues.push('shoot_lightning');
        } else {
          const targetDef = ENEMY_DEFINITIONS[target.type];
          const projectileKind = tower.type;
          mutableProjectiles.push({
            id: `pr-${seq++}`,
            kind: projectileKind,
            sourceTowerId: tower.id,
            targetEnemyId: target.id,
            x: tower.x,
            y: tower.y - 44,
            targetX: target.x,
            targetY: target.y + targetDef.flyOffsetY - 12,
            speed: def.projectileSpeed,
            damage: stats.damage,
            splashRadius: stats.splashRadius ?? 0,
            slowPercent: stats.slowPercent ?? 0,
            slowDurationSec: stats.slowDurationSec ?? 0,
            colorHex: def.accentHex,
          });
          if (projectileKind === 'arrow') cues.push('shoot_arrow');
          else if (projectileKind === 'ice') cues.push('shoot_ice');
          else cues.push('shoot_cannon');
        }
      }
    }

    mutableTowers[i] = {
      ...tower,
      cooldownSec,
      recoilTimerSec,
      facingSign,
      pulsePhase,
    };
  }

  // 6. Projectile Movement & Impact Resolution
  const activeProjectiles: ProjectileInstance[] = [];
  const enemyById = new Map<string, (typeof survivingEnemies)[number]>();
  for (const enemy of survivingEnemies) {
    enemyById.set(enemy.id, enemy);
  }

  for (const proj of mutableProjectiles) {
    const tracked = enemyById.get(proj.targetEnemyId);
    let targetX = proj.targetX;
    let targetY = proj.targetY;
    if (tracked && tracked.hp > 0) {
      const trackedDef = ENEMY_DEFINITIONS[tracked.type];
      targetX = tracked.x;
      targetY = tracked.y + trackedDef.flyOffsetY - 12;
    }

    const dx = targetX - proj.x;
    const dy = targetY - proj.y;
    const dist = Math.hypot(dx, dy);
    const stepDist = proj.speed * dt;

    if (dist <= Math.max(16, stepDist)) {
      if (proj.splashRadius > 0) {
        // Cannon AoE splash explosion
        for (const victim of survivingEnemies) {
          if (victim.hp <= 0) continue;
          const victimDist = Math.hypot(victim.x - targetX, victim.y - targetY);
          if (victimDist <= proj.splashRadius) {
            const splashMult = victimDist <= proj.splashRadius * 0.5 ? 1 : 0.78;
            const dmg = Math.max(1, Math.round(proj.damage * splashMult));
            victim.hp -= dmg;
            victim.hitFlashSec = 0.16;
            if (victim.hp <= 0 && !victim.killedByTowerId) {
              victim.killedByTowerId = proj.sourceTowerId;
            }
          }
        }
        const explosion = createParticleBurst(seq, targetX, targetY, 12, '#FB923C', {
          speedMin: 50,
          speedMax: 155,
          radiusMin: 3,
          radiusMax: 6.5,
          durationSec: 0.45,
          gravity: 110,
        });
        seq = explosion.nextSeq;
        particles = appendParticles(particles, explosion.particles);
        cues.push('explosion');
      } else {
        // Single-target hit (Arrow or Ice)
        let victim = tracked && tracked.hp > 0 ? tracked : undefined;
        if (!victim) {
          // If original target died mid-flight, check if another enemy is right at impact point
          for (const cand of survivingEnemies) {
            if (cand.hp <= 0) continue;
            if (Math.hypot(cand.x - targetX, cand.y - targetY) <= 32) {
              victim = cand;
              break;
            }
          }
        }

        if (victim) {
          victim.hp -= proj.damage;
          victim.hitFlashSec = 0.14;
          if (proj.slowPercent > 0 && proj.slowDurationSec > 0) {
            victim.slowPercent = Math.max(victim.slowPercent, proj.slowPercent);
            victim.slowRemainingSec = Math.max(
              victim.slowRemainingSec,
              proj.slowDurationSec,
            );
          }
          if (victim.hp <= 0 && !victim.killedByTowerId) {
            victim.killedByTowerId = proj.sourceTowerId;
          }
        }

        const hitBurst = createParticleBurst(
          seq,
          targetX,
          targetY,
          proj.kind === 'ice' ? 8 : 5,
          proj.colorHex,
          {
            speedMin: 30,
            speedMax: 95,
            radiusMin: 2,
            radiusMax: 4.5,
            durationSec: 0.34,
            gravity: 90,
          },
        );
        seq = hitBurst.nextSeq;
        particles = appendParticles(particles, hitBurst.particles);
      }
      continue;
    }

    const ratio = stepDist / Math.max(0.0001, dist);
    activeProjectiles.push({
      ...proj,
      x: proj.x + dx * ratio,
      y: proj.y + dy * ratio,
      targetX,
      targetY,
    });
  }

  // 7. Meteor Shower Progression & Impact Damage
  const meteorDamage =
    METEOR_BASE_DAMAGE + state.currentWave * METEOR_WAVE_DAMAGE_BONUS;
  const activeMeteorStrikes: MeteorStrikeEffect[] = [];

  for (const strike of state.meteorStrikes) {
    const nextProgress = strike.progress + realDt / Math.max(0.1, strike.durationSec);
    let impacted = strike.impacted;

    if (nextProgress >= 1 && !impacted) {
      impacted = true;
      for (const victim of survivingEnemies) {
        if (victim.hp <= 0) continue;
        const victimDef = ENEMY_DEFINITIONS[victim.type];
        const vy = victim.y + victimDef.flyOffsetY;
        const d = Math.hypot(victim.x - strike.targetX, vy - strike.targetY);
        if (d <= METEOR_IMPACT_RADIUS) {
          victim.hp -= meteorDamage;
          victim.hitFlashSec = 0.24;
        }
      }

      const burst = createParticleBurst(
        seq,
        strike.targetX,
        strike.targetY,
        16,
        '#F59E0B',
        {
          speedMin: 65,
          speedMax: 190,
          radiusMin: 3.5,
          radiusMax: 7.5,
          durationSec: 0.62,
          gravity: 130,
        },
      );
      seq = burst.nextSeq;
      particles = appendParticles(particles, burst.particles);
      screenShakeSec = Math.max(screenShakeSec, METEOR_SCREEN_SHAKE_SEC);
      screenShakeIntensity = Math.max(
        screenShakeIntensity,
        METEOR_SCREEN_SHAKE_INTENSITY,
      );
      cues.push('meteor_impact');
    }

    if (nextProgress < 1.38) {
      activeMeteorStrikes.push({
        ...strike,
        progress: nextProgress,
        impacted,
      });
    }
  }

  // 8. Collect Defeated Enemies & Award Mana / Meteor Charge / Tower Kills
  const finalEnemies: EnemyInstance[] = [];
  const towerKillIncrements = new Map<string, number>();

  for (const enemy of survivingEnemies) {
    if (enemy.hp <= 0) {
      enemiesDefeated += 1;
      mana += enemy.manaReward;
      totalManaEarned += enemy.manaReward;
      meteorCharge = Math.min(
        MAX_METEOR_CHARGE,
        meteorCharge + enemy.meteorChargeReward,
      );
      if (enemy.killedByTowerId) {
        towerKillIncrements.set(
          enemy.killedByTowerId,
          (towerKillIncrements.get(enemy.killedByTowerId) ?? 0) + 1,
        );
      }

      const def = ENEMY_DEFINITIONS[enemy.type];
      const visualY = enemy.y + def.flyOffsetY;
      const pop = createParticleBurst(seq, enemy.x, visualY, 9, def.accentHex, {
        speedMin: 40,
        speedMax: 120,
        durationSec: 0.48,
        gravity: 120,
      });
      seq = pop.nextSeq;
      particles = appendParticles(particles, pop.particles);
      floatingTexts = appendFloatingText(floatingTexts, {
        id: `ft-${seq++}`,
        text: `+${enemy.manaReward}`,
        x: enemy.x,
        y: visualY - 22,
        colorHex: '#FDE047',
        remainingSec: 0.9,
        durationSec: 0.9,
        scale: enemy.type === 'golem' ? 1.25 : 0.95,
      });
      cues.push('enemy_defeat');
      continue;
    }

    const {killedByTowerId: _ignored, ...cleanEnemy} = enemy;
    finalEnemies.push(cleanEnemy);
  }

  const finalTowers =
    towerKillIncrements.size > 0
      ? mutableTowers.map((tower) => {
          const added = towerKillIncrements.get(tower.id);
          return added ? {...tower, kills: tower.kills + added} : tower;
        })
      : mutableTowers;

  // 9. Clean Wave Completion Check (strictly spawnQueue === 0 && enemies === 0)
  let nextPhase: KingdomDefenseGameState['phase'] = 'wave';
  let completedAtMs = state.completedAtMs;

  if (remainingQueue.length === 0 && finalEnemies.length === 0) {
    const waveDef = getCurrentWaveDefinition(state);
    const clearBonus = waveDef?.clearBonusMana ?? 40;
    mana += clearBonus;
    totalManaEarned += clearBonus;

    if (state.currentWave >= state.totalWaves) {
      nextPhase = 'victory';
      completedAtMs = nowMs;
      quizCooldownSec = 0;
      cues.push('victory');

      const celebration = createParticleBurst(seq, 640, 260, 28, '#F59E0B', {
        speedMin: 70,
        speedMax: 230,
        radiusMin: 3.5,
        radiusMax: 7.5,
        durationSec: 1.1,
        gravity: 110,
      });
      seq = celebration.nextSeq;
      particles = appendParticles(particles, celebration.particles);
      floatingTexts = appendFloatingText(floatingTexts, {
        id: `ft-${seq++}`,
        text: 'BENTENG AMAN! MENANG!',
        x: 640,
        y: 210,
        colorHex: '#FDE047',
        remainingSec: 2.2,
        durationSec: 2.2,
        scale: 1.38,
      });
    } else {
      nextPhase = 'prep';
      quizCooldownSec = 0;
      cues.push('wave_clear');
      floatingTexts = appendFloatingText(floatingTexts, {
        id: `ft-${seq++}`,
        text: `Wave ${state.currentWave} Selesai! +${clearBonus} Mana`,
        x: 640,
        y: 175,
        colorHex: '#34D399',
        remainingSec: 1.8,
        durationSec: 1.8,
        scale: 1.22,
      });
    }
  }

  return {
    state: {
      ...state,
      phase: nextPhase,
      mana,
      totalManaEarned,
      hp,
      meteorCharge,
      waveElapsedSec,
      totalTimeSec: state.totalTimeSec + dt,
      passiveManaTimerSec,
      quizCooldownSec,
      towers: finalTowers,
      enemies: finalEnemies,
      spawnQueue: remainingQueue,
      projectiles: activeProjectiles,
      lightningArcs,
      meteorStrikes: activeMeteorStrikes,
      particles,
      floatingTexts,
      screenShakeSec,
      screenShakeIntensity,
      castleHitFlashSec,
      castleShieldPulseTime,
      enemiesDefeated,
      nextEntitySeq: seq,
      completedAtMs,
    },
    cues,
  };
}

/**
 * Computes a clean 0..1000+ educational performance score for Victory/Defeat summary
 * and SapaDidik Play session completion telemetry.
 */
export function computeKingdomDefenseScore(state: KingdomDefenseGameState): number {
  const wavesCleared =
    state.phase === 'victory'
      ? state.totalWaves
      : Math.max(0, state.currentWave - (state.phase === 'wave' ? 1 : 0));
  const wavePoints = wavesCleared * 120;
  const hpPoints = state.hp * 25;
  const defeatPoints = state.enemiesDefeated * 6;
  const quizPoints = state.quizCorrectCount * 45;
  const victoryBonus = state.phase === 'victory' ? 250 : 0;
  return wavePoints + hpPoints + defeatPoints + quizPoints + victoryBonus;
}

/**
 * Computes star rating (1 to 3 stars on victory, 0 on defeat) based on remaining Castle HP.
 */
export function computeVictoryStars(state: KingdomDefenseGameState): 0 | 1 | 2 | 3 {
  if (state.phase !== 'victory') return 0;
  const hpRatio = state.hp / Math.max(1, state.maxHp);
  if (hpRatio >= 0.85) return 3;
  if (hpRatio >= 0.5) return 2;
  return 1;
}
