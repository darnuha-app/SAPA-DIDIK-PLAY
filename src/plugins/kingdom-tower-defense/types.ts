import type {AudioType, VisualType} from '../../sdk';

export interface Point2D {
  readonly x: number;
  readonly y: number;
}

export type MapId = 'emerald' | 'desert' | 'snow';

export type WaveDifficultyId = 'fast' | 'standard' | 'challenge';

export type TowerTypeId = 'arrow' | 'ice' | 'cannon' | 'lightning';

export type TowerLevel = 1 | 2 | 3;

export type EnemyTypeId = 'slime' | 'robot' | 'bat' | 'golem';

export type EnemyAnimationStyle = 'bounce' | 'vibrate' | 'hover' | 'heavy';

export type GamePhase = 'lobby' | 'prep' | 'wave' | 'victory' | 'defeat';

export type GameSpeedMultiplier = 1 | 2;

export type PauseReason = 'manual' | 'quiz' | 'portrait' | 'hidden' | 'dialog';

export type ProjectileKind = 'arrow' | 'ice' | 'cannon';

export type DebugCalibrationMode = 'waypoints' | 'pads' | 'castle';

export type KtdAssetKey =
  | 'logo'
  | 'icon'
  | 'thumb'
  | 'mapEmerald'
  | 'mapDesert'
  | 'mapSnow'
  | 'propCastle'
  | 'towerArrow'
  | 'towerIce'
  | 'towerCannon'
  | 'towerLightning'
  | 'pwrMeteor'
  | 'badgeVictory'
  | 'hudCrystal'
  | 'hudShield'
  | 'enemySlime'
  | 'enemyRobot'
  | 'enemyBat'
  | 'enemyGolem';

export interface BuildPadDefinition {
  readonly id: string;
  readonly index: number;
  readonly x: number;
  readonly y: number;
  readonly radius: number;
}

export interface CastleAnchor {
  /** Bottom-center anchor where prop-castle.webp rests on the stone terrace */
  readonly x: number;
  readonly y: number;
  /** Center of the pulsing crystal shield dome */
  readonly shieldCenterX: number;
  readonly shieldCenterY: number;
  readonly shieldRadius: number;
  readonly renderWidth: number;
  readonly renderHeight: number;
}

export interface MapThemeDefinition {
  readonly id: MapId;
  readonly name: string;
  readonly subtitle: string;
  readonly assetKey: Extract<KtdAssetKey, 'mapEmerald' | 'mapDesert' | 'mapSnow'>;
  readonly accentHex: string;
  readonly fallbackGradient: readonly [string, string];
  readonly pathColorHex: string;
  readonly shieldTintHex: string;
  readonly waypoints: readonly Point2D[];
  readonly pads: readonly BuildPadDefinition[];
  readonly castle: CastleAnchor;
}

export interface WaveDifficultyOption {
  readonly id: WaveDifficultyId;
  readonly label: string;
  readonly totalWaves: number;
  readonly description: string;
  readonly badgeHex: string;
}

export interface TowerLevelStats {
  readonly level: TowerLevel;
  /** Upgrade cost to reach this level (for level 1, equals initial build cost) */
  readonly cost: number;
  readonly damage: number;
  readonly range: number;
  /** Shots fired per second */
  readonly fireRate: number;
  /** Optional slow ratio (0.4 = 40% slower) */
  readonly slowPercent?: number;
  readonly slowDurationSec?: number;
  /** Optional AoE splash radius in virtual px */
  readonly splashRadius?: number;
  /** Optional chain lightning target count */
  readonly chainCount?: number;
  readonly chainRadius?: number;
}

export interface TowerDefinition {
  readonly id: TowerTypeId;
  readonly name: string;
  readonly shortName: string;
  readonly roleLabel: string;
  readonly description: string;
  readonly assetKey: Extract<
    KtdAssetKey,
    'towerArrow' | 'towerIce' | 'towerCannon' | 'towerLightning'
  >;
  readonly accentHex: string;
  readonly flipTowardsTarget: boolean;
  readonly projectileSpeed: number;
  readonly levels: readonly [TowerLevelStats, TowerLevelStats, TowerLevelStats];
}

export interface EnemyDefinition {
  readonly id: EnemyTypeId;
  readonly name: string;
  readonly roleLabel: string;
  readonly assetKey: Extract<
    KtdAssetKey,
    'enemySlime' | 'enemyRobot' | 'enemyBat' | 'enemyGolem'
  >;
  readonly baseHp: number;
  /** Speed in virtual px/sec along S-curve waypoints */
  readonly baseSpeed: number;
  readonly castleDamage: number;
  readonly manaReward: number;
  readonly meteorChargeReward: number;
  readonly renderScale: number;
  /** Negative Y offset for flying units (e.g. -22 for Bat) */
  readonly flyOffsetY: number;
  readonly animationStyle: EnemyAnimationStyle;
  readonly accentHex: string;
}

export interface WaveSpawnGroup {
  readonly enemyType: EnemyTypeId;
  readonly count: number;
  readonly intervalSec: number;
  readonly startDelaySec: number;
  readonly hpMultiplier: number;
  readonly speedMultiplier: number;
}

export interface WaveDefinition {
  readonly waveNumber: number;
  readonly title: string;
  readonly clearBonusMana: number;
  readonly groups: readonly WaveSpawnGroup[];
}

export interface PendingSpawnEntry {
  readonly id: string;
  readonly enemyType: EnemyTypeId;
  readonly spawnAtWaveSec: number;
  readonly hpMultiplier: number;
  readonly speedMultiplier: number;
}

export interface TowerInstance {
  readonly id: string;
  readonly padId: string;
  readonly type: TowerTypeId;
  readonly level: TowerLevel;
  readonly x: number;
  readonly y: number;
  /** Total mana invested (build + all upgrades) for accurate 70% refund */
  readonly totalInvestedMana: number;
  readonly cooldownSec: number;
  /** 1 = facing left (sprite default), -1 = flipped right */
  readonly facingSign: 1 | -1;
  /** Visual recoil / pulse timer in seconds (counts down to 0) */
  readonly recoilTimerSec: number;
  readonly pulsePhase: number;
  readonly kills: number;
}

export interface EnemyInstance {
  readonly id: string;
  readonly type: EnemyTypeId;
  readonly hp: number;
  readonly maxHp: number;
  readonly baseSpeed: number;
  /** Distance traveled along the waypoint polyline in virtual px */
  readonly distanceTraveled: number;
  readonly x: number;
  readonly y: number;
  /** Current horizontal velocity direction (>0 moving right -> flip sprite!) */
  readonly dirX: number;
  readonly dirY: number;
  readonly slowRemainingSec: number;
  readonly slowPercent: number;
  readonly hitFlashSec: number;
  readonly animTime: number;
  readonly castleDamage: number;
  readonly manaReward: number;
  readonly meteorChargeReward: number;
}

export interface ProjectileInstance {
  readonly id: string;
  readonly kind: ProjectileKind;
  readonly sourceTowerId: string;
  readonly targetEnemyId: string;
  readonly x: number;
  readonly y: number;
  readonly targetX: number;
  readonly targetY: number;
  readonly speed: number;
  readonly damage: number;
  readonly splashRadius: number;
  readonly slowPercent: number;
  readonly slowDurationSec: number;
  readonly colorHex: string;
}

export interface LightningArcEffect {
  readonly id: string;
  readonly points: readonly Point2D[];
  readonly remainingSec: number;
  readonly durationSec: number;
}

export interface MeteorStrikeEffect {
  readonly id: string;
  readonly startX: number;
  readonly startY: number;
  readonly targetX: number;
  readonly targetY: number;
  readonly progress: number;
  readonly durationSec: number;
  readonly impacted: boolean;
}

export interface ParticleEffect {
  readonly id: string;
  readonly x: number;
  readonly y: number;
  readonly vx: number;
  readonly vy: number;
  readonly radius: number;
  readonly colorHex: string;
  readonly remainingSec: number;
  readonly durationSec: number;
  readonly gravity: number;
}

export interface FloatingTextEffect {
  readonly id: string;
  readonly text: string;
  readonly x: number;
  readonly y: number;
  readonly colorHex: string;
  readonly remainingSec: number;
  readonly durationSec: number;
  readonly scale: number;
}

export interface QuizQuestionItem {
  readonly id: string;
  readonly prompt: string;
  readonly options: readonly string[];
  readonly correctIndex: number;
  readonly subject: string;
  readonly explanation: string;
  readonly visualType: VisualType;
  readonly visualContent: string;
  readonly audioType: AudioType;
  readonly audioContent: string;
  readonly enableTts: boolean;
  readonly isFallback: boolean;
}

export interface QuizFeedbackState {
  readonly selectedIndex: number;
  readonly isCorrect: boolean;
  readonly manaAwarded: number;
  readonly meteorAwarded: number;
  readonly message: string;
}

export interface DebugCalibrationState {
  readonly enabled: boolean;
  readonly mode: DebugCalibrationMode;
  readonly waypoints: readonly Point2D[];
  readonly pads: readonly Point2D[];
  readonly castle: Point2D;
  readonly hoverPoint: Point2D | null;
}

export interface KingdomDefenseGameState {
  readonly phase: GamePhase;
  readonly mapId: MapId;
  readonly difficulty: WaveDifficultyId;
  readonly totalWaves: number;
  readonly currentWave: number;
  readonly waveElapsedSec: number;
  readonly mana: number;
  readonly hp: number;
  readonly maxHp: number;
  readonly meteorCharge: number;
  readonly speed: GameSpeedMultiplier;
  readonly pauseReasons: readonly PauseReason[];
  readonly selectedPadId: string | null;
  readonly towers: readonly TowerInstance[];
  readonly enemies: readonly EnemyInstance[];
  readonly spawnQueue: readonly PendingSpawnEntry[];
  readonly projectiles: readonly ProjectileInstance[];
  readonly lightningArcs: readonly LightningArcEffect[];
  readonly meteorStrikes: readonly MeteorStrikeEffect[];
  readonly particles: readonly ParticleEffect[];
  readonly floatingTexts: readonly FloatingTextEffect[];
  /** Passive mana accumulator during active wave (+2 mana every 3s) */
  readonly passiveManaTimerSec: number;
  /** Quiz button cooldown during active wave (20s); 0 during prep */
  readonly quizCooldownSec: number;
  readonly screenShakeSec: number;
  readonly screenShakeIntensity: number;
  readonly castleHitFlashSec: number;
  readonly castleShieldPulseTime: number;
  readonly totalTimeSec: number;
  readonly enemiesDefeated: number;
  readonly quizCorrectCount: number;
  readonly quizWrongCount: number;
  readonly totalManaEarned: number;
  readonly nextEntitySeq: number;
  readonly startedAtMs: number;
  readonly completedAtMs: number | null;
}

export interface KtdAssetManifestItem {
  readonly key: KtdAssetKey;
  readonly fileName: string;
  readonly label: string;
  readonly fallbackColor: string;
  readonly category: 'branding' | 'map' | 'structure' | 'hud' | 'enemy';
}

export interface KtdAssetLoadProgress {
  readonly loaded: number;
  readonly total: number;
  readonly percent: number;
  readonly ready: boolean;
  readonly failedKeys: readonly KtdAssetKey[];
}

export interface KtdLoadedAssets {
  readonly images: Readonly<Partial<Record<KtdAssetKey, HTMLImageElement>>>;
  readonly failedKeys: ReadonlySet<KtdAssetKey>;
  readonly urls: Readonly<Record<KtdAssetKey, string>>;
}
