import type {EducationPhase, PlayMode, QuestionType} from '../../sdk';

export const NUMBER_GHOST_HUNTER_GAME_ID = 'number_ghost_hunter';

export const NUMBER_GHOST_HUNTER_SUPPORTED_PHASES: readonly EducationPhase[] = [
  'A',
  'B',
  'C',
  'D',
  'E',
  'F',
];

export const NUMBER_GHOST_HUNTER_SUPPORTED_TYPES: readonly QuestionType[] = [
  'pilihan_ganda',
  'boolean',
];

export const NUMBER_GHOST_HUNTER_SUPPORTED_PLAY_MODES: readonly PlayMode[] = [
  'solo',
  'local_teams',
];

/** Global gameplay state machine (Spec §3) */
export type GhostHunterGameState =
  | 'LOBBY'
  | 'COUNTDOWN'
  | 'WAVE_ACTIVE'
  | 'RESOLVE'
  | 'WAVE_CLEAR'
  | 'PAUSED'
  | 'SUMMARY';

/** Player match mode variants (Spec §2.1) */
export type GhostHunterMatchMode = 'solo' | 'duet' | 'coop' | 'versus';

/** Wave progression length preset */
export type GhostHunterSessionLength = 'quick_3' | 'standard_5' | 'endless';

/** Question source mode: built-in 17-topic math engine or active Teacher Bank Soal */
export type GhostHunterQuestionSource = 'math_engine' | 'question_pack';

/** Grade difficulty presets (Spec §1 & §7) */
export type GhostHunterDifficulty = 'sd_awal' | 'sd_lanjut' | 'smp' | 'sma';

/** 6 Islamic 2.5D hunter avatars (Spec §4) */
export type HunterAvatarId = 'reza' | 'andi' | 'bimo' | 'siti' | 'nisa' | 'maya';

/** 7 Indonesian folklore ghosts (Spec §5) */
export type GhostId =
  | 'pocong'
  | 'kuntilanak'
  | 'genderuwo'
  | 'tuyul'
  | 'sundel'
  | 'wewe'
  | 'jenglot';

/** 7 unique ghost traits (Spec §5) */
export type GhostTrait =
  | 'RITME_STABIL'
  | 'GANGGUAN_VISIBILITAS'
  | 'ARMOR_ANGKA'
  | 'PENCURI_WAKTU'
  | 'PENJEBAK_DISTRKTOR'
  | 'KABUT_JALUR'
  | 'TIMER_PENDEK';

/** Procedural Canvas 2D ghost motion pattern (Spec §5 & §6) */
export type GhostMotionPattern =
  | 'hop_parabola'
  | 'float_sine'
  | 'heavy_stomp'
  | 'zigzag_peek'
  | 'smooth_drift'
  | 'mist_emerge'
  | 'micro_jitter';

/** Per-ghost animation lifecycle state (Spec §6.1) */
export type GhostAnimState =
  | 'spawn'
  | 'idle_patrol'
  | 'telegraph'
  | 'sealed'
  | 'hit_player';

/** All 17 built-in math topics (Spec §7) */
export type MathTopicCode =
  | 'ADD'
  | 'SUB'
  | 'MUL'
  | 'DIV'
  | 'CYCLE'
  | 'ADD_2D'
  | 'SUB_2D'
  | 'POW2'
  | 'POW3'
  | 'SQRT'
  | 'CBRT'
  | 'PCT'
  | 'GCD'
  | 'LCM'
  | 'TIME'
  | 'DIST'
  | 'COUNT';

export type PropAssetId = 'senter' | 'segel_cahaya' | 'lentera';
export type BackdropAssetId = 'forest_corridor' | 'forest_sky_canopy';

export interface SpriteAssetSpec {
  readonly id: string;
  readonly src: string;
  readonly width: number;
  readonly height: number;
  readonly pivotX: number;
  readonly pivotY: number;
}

export interface HunterAvatarProfile {
  readonly id: HunterAvatarId;
  readonly slotNumber: number;
  readonly name: string;
  readonly gender: 'L' | 'P';
  readonly pedestalLabel: string;
  readonly pedestalTopHex: string;
  readonly pedestalMidHex: string;
  readonly pedestalEdgeHex: string;
  readonly glowHex: string;
  readonly beamHex: string;
  readonly accentTextHex: string;
  readonly styleSummary: string;
  readonly lightTool: 'senter' | 'lentera';
  readonly sprite: SpriteAssetSpec;
}

export interface GhostProfile {
  readonly id: GhostId;
  readonly displayLabel: string;
  readonly folkloreSubtitle: string;
  readonly sealHp: number;
  readonly trait: GhostTrait;
  readonly traitTitle: string;
  readonly traitDescription: string;
  readonly motionPattern: GhostMotionPattern;
  readonly auraHex: string;
  readonly badgeHex: string;
  readonly pointsMultiplier: number;
  readonly telegraphBaseMs: number;
  readonly baseSpeed: number;
  readonly minWave: number;
  readonly isBossEligible: boolean;
  readonly sprite: SpriteAssetSpec;
}

export interface GhostHunterQuestion {
  readonly id: string;
  readonly topic: MathTopicCode | 'PACK';
  readonly prompt: string;
  readonly options: readonly string[];
  readonly correctIndex: number;
  readonly correctAnswer: string;
  readonly difficultyWeight: number;
  readonly distractorTrapIndex?: number;
  readonly explanation?: string;
}

export interface GhostHunterSessionConfig {
  readonly matchMode: GhostHunterMatchMode;
  readonly playerCount: 1 | 2 | 3 | 4;
  readonly playerAvatars: readonly HunterAvatarId[];
  readonly playerNames: readonly string[];
  readonly questionSource: GhostHunterQuestionSource;
  readonly topics: readonly MathTopicCode[];
  readonly difficulty: GhostHunterDifficulty;
  readonly sessionLength: GhostHunterSessionLength;
  readonly sdFriendlyMode: boolean;
  readonly audioEnabled: boolean;
  readonly seed?: number;
}

export interface ActiveGhostEntity {
  readonly instanceId: string;
  readonly ghostId: GhostId;
  readonly laneIndex: number;
  readonly isBoss: boolean;
  animState: GhostAnimState;
  /** Normalized depth progress down the corridor: 0 = far horizon, 1 = danger line */
  progress: number;
  /** Lateral normalized offset (-1..1) driven by motion pattern */
  lateralOffset: number;
  /** Elapsed lifetime in seconds for deterministic sine/hop procedural motion */
  animTimeSec: number;
  /** Remaining HP seals (1 for normal, 2 for Genderuwo/Boss) */
  hp: number;
  maxHp: number;
  /** Total allowed telegraph duration in milliseconds */
  telegraphTotalMs: number;
  /** Elapsed telegraph time in milliseconds */
  telegraphElapsedMs: number;
  /** Remaining visual resolve animation timer in milliseconds (sealed / hit_player) */
  resolveRemainingMs: number;
  /** Remaining mist veil duration for Nenek Mistik (KABUT_JALUR) */
  mistVeilRemainingMs: number;
  /** Index of gently veiled option during KABUT_JALUR (never hides correct answer alone) */
  mistOptionIndex: number | null;
  /** True during final 2s of Kuntilanak telegraph when NOT in Mode Ramah SD */
  visibilityFlickerActive: boolean;
  /** Brief white hit-flash timer (seconds) on armor crack or seal */
  hitFlashSec: number;
  /** Knockback offset when armor cracked or pushed back */
  knockbackOffset: number;
}

export interface PlayerAnswerFeedback {
  readonly kind: 'correct' | 'armor_crack' | 'wrong' | 'timeout';
  readonly pointsDelta: number;
  readonly correctAnswer: string;
  readonly message: string;
  readonly remainingMs: number;
}

export interface TopicStatBucket {
  attempts: number;
  correct: number;
  totalResponseMs: number;
}

export interface HunterPlayerState {
  readonly slotIndex: number;
  readonly name: string;
  readonly avatarId: HunterAvatarId;
  hp: number;
  maxHp: number;
  score: number;
  streak: number;
  bestStreak: number;
  correctCount: number;
  wrongCount: number;
  timeoutCount: number;
  totalResponseMs: number;
  /** Cooldown remaining before player can tap again (250ms debounce or 600/1000ms penalty) */
  lockoutRemainingMs: number;
  /** Versus micro-slow received from opponent's correct answer (600ms) */
  opponentSlowRemainingMs: number;
  /** Active question assigned to this player's keypad */
  activeQuestion: GhostHunterQuestion | null;
  /** Elapsed time (ms) on current question for speed bonus calculation */
  questionElapsedMs: number;
  /** Last tapped option index for immediate visual highlight */
  lastTappedIndex: number | null;
  /** Brief feedback banner shown on keypad */
  feedback: PlayerAnswerFeedback | null;
  /** Flashlight burst intensity (0..1) decaying in renderer */
  beamIntensity: number;
  /** Counts of sealed ghosts per GhostId */
  sealedByGhost: Record<GhostId, number>;
  /** Per-topic performance stats for Summary recommendation */
  topicStats: Record<string, TopicStatBucket>;
}

export type GhostHunterSfxEventType =
  | 'sfx_tap'
  | 'sfx_seal'
  | 'sfx_armor_crack'
  | 'sfx_warn'
  | 'sfx_miss'
  | 'sfx_beacon'
  | 'sfx_wave_clear'
  | 'sfx_victory'
  | 'sfx_defeat';

export interface GhostHunterEngineEvent {
  readonly id: number;
  readonly type: GhostHunterSfxEventType;
  readonly laneIndex: number;
  readonly playerIndex?: number;
  readonly ghostId?: GhostId;
  readonly combo?: number;
  readonly points?: number;
  readonly xNorm?: number;
  readonly yNorm?: number;
}

export interface PlayerSummaryRanking {
  readonly rank: number;
  readonly slotIndex: number;
  readonly name: string;
  readonly avatarId: HunterAvatarId;
  readonly score: number;
  readonly accuracyPct: number;
  readonly avgResponseMs: number;
  readonly bestStreak: number;
  readonly totalSealed: number;
}

export interface GameSummarySnapshot {
  readonly victory: boolean;
  readonly wavesCleared: number;
  readonly totalWavesPlanned: number | null;
  readonly durationMs: number;
  readonly totalTeamScore: number;
  readonly totalGhostsSealed: number;
  readonly sealedByGhost: Record<GhostId, number>;
  readonly rankings: readonly PlayerSummaryRanking[];
  readonly recommendedTopicCode: MathTopicCode | 'PACK';
  readonly recommendedTopicLabel: string;
  readonly recommendationReason: string;
}

export interface GhostHunterEngineState {
  phase: GhostHunterGameState;
  phaseBeforePause: GhostHunterGameState | null;
  config: GhostHunterSessionConfig;
  seed: number;
  rngState: number;
  /** Countdown seconds remaining (3 -> 0) */
  countdownRemainingMs: number;
  /** Wave clear pause timer (1500ms per Spec §3.5) */
  waveClearRemainingMs: number;
  /** Current wave number (1-based) */
  wave: number;
  /** Total waves planned (3, 5, or null for endless) */
  totalWaves: number | null;
  /** Ghosts required to clear current wave */
  waveTargetSeals: number;
  /** Ghosts sealed so far in current wave */
  waveCurrentSeals: number;
  /** Total ghosts sealed across match */
  totalGhostsSealed: number;
  /** Shared HP for Co-op mode */
  sharedHp: number;
  sharedMaxHp: number;
  /** Shared Lampu Suar charge (0..100) for Co-op & Solo visual meter */
  beaconCharge: number;
  /** Global Lampu Suar slow-motion remaining (4000ms on Streak >= 3 or full Co-op charge) */
  beaconActiveRemainingMs: number;
  /** Cumulative time stolen by Tuyul (ms) */
  stolenTimeMs: number;
  /** Simulation hitstop freeze timer (seconds, 0.03-0.06s on heavy seal/armor crack) */
  hitstopSec: number;
  /** Camera trauma (0..1) for subtle shake (disabled when sdFriendlyMode is true) */
  cameraTrauma: number;
  /** Total active gameplay elapsed time (ms) */
  elapsedPlayMs: number;
  /** Active lane ghosts (1 in solo/coop, 2 in duet, 2-4 in versus) */
  ghosts: ActiveGhostEntity[];
  /** Player states (1-4 players) */
  players: HunterPlayerState[];
  /** Monotonic sequence counter for IDs */
  nextSequenceId: number;
  /** Recent math prompt strings to avoid immediate repeats */
  recentPrompts: string[];
  /** Optional Bank Soal questions pool (when questionSource === 'question_pack') */
  packQuestionPool: GhostHunterQuestion[];
  packQuestionCursor: number;
  /** Pending audio/VFX events emitted during the latest tick or action */
  pendingEvents: GhostHunterEngineEvent[];
  /** Immutable snapshot populated when entering SUMMARY */
  summary: GameSummarySnapshot | null;
}

