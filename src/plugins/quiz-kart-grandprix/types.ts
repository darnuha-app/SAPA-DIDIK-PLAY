import type {
  AudioType,
  BotDifficulty,
  ChildSafeReactionId,
  EducationPhase,
  OpponentKind,
  PlayMode,
  VisualType,
} from '../../sdk';

export type GrandPrixAssetKey =
  | 'bgBeachSky'
  | 'bgGarageLobby'
  | 'bgNeonSky'
  | 'bgRainbowSky'
  | 'iconGrandprix'
  | 'itemMagnet'
  | 'itemNitroBoost'
  | 'itemShield'
  | 'itemStarCoin'
  | 'kartBuggyHero'
  | 'kartBuggyRear'
  | 'kartFormulaHero'
  | 'kartFormulaRear'
  | 'kartScooterHero'
  | 'kartScooterRear'
  | 'logoGrandprix'
  | 'obsBarrier'
  | 'obsOilSlick'
  | 'obsTrafficCone'
  | 'propBeachUmbrella'
  | 'propChevronSign'
  | 'propHoloArch'
  | 'propNeonLamp'
  | 'propPalmTree'
  | 'propQuizGate'
  | 'propRainbowCrystal'
  | 'propStarPillar'
  | 'propStartGate'
  | 'thumbGrandprix'
  | 'uiHeartLife'
  | 'uiHome'
  | 'uiLock'
  | 'uiPause'
  | 'uiPlay'
  | 'uiPodiumStand'
  | 'uiRestart'
  | 'uiSoundOff'
  | 'uiSoundOn'
  | 'uiStarRating'
  | 'uiTrophyBronze'
  | 'uiTrophyGold'
  | 'uiTrophySilver';

export type KartId = 'formula' | 'buggy' | 'scooter';

export type BiomeId = 'beach' | 'neon' | 'rainbow';

export type TeamColorId = 'crimson' | 'azure' | 'amber' | 'emerald';

export type RaceTempoId = 'reading_friendly' | 'standard';

export type BotRaceSize = 'duel_1v1' | 'grand_prix_4';

export type LocalTeamCount = 2 | 3 | 4;

export type TrackLane = -1 | 0 | 1;

export type NitroTier = 'super_nitro' | 'turbo' | 'cruise' | 'slip';

export type RacePhase =
  | 'lobby'
  | 'online_room'
  | 'countdown'
  | 'question'
  | 'waiting_opponent'
  | 'sprint'
  | 'paused'
  | 'finished';

export type SprintPowerUpKind = 'star_coin' | 'nitro_boost' | 'shield' | 'magnet';

export type SprintObstacleKind = 'traffic_cone' | 'barrier' | 'oil_slick';

export type TrackEntityKind = SprintPowerUpKind | SprintObstacleKind;

export interface GrandPrixOption {
  readonly id: string;
  readonly letter: string;
  readonly label: string;
  readonly value: string;
}

export interface GrandPrixQuestion {
  readonly id: string;
  readonly questionType: 'pilihan_ganda' | 'boolean';
  readonly prompt: string;
  readonly options: readonly GrandPrixOption[];
  readonly correctValue: string;
  readonly pembahasan: string;
  readonly visualType: VisualType;
  readonly visualContent: string;
  readonly audioType: AudioType;
  readonly audioContent: string;
  readonly enableTts: boolean;
  readonly source: 'pack' | 'fallback';
}

export interface KartDefinition {
  readonly id: KartId;
  readonly name: string;
  readonly shortName: string;
  readonly tagline: string;
  readonly heroAsset: GrandPrixAssetKey;
  readonly rearAsset: GrandPrixAssetKey;
  readonly accentHex: string;
  readonly badgeBgHex: string;
}

export interface BiomeDefinition {
  readonly id: BiomeId;
  readonly name: string;
  readonly shortName: string;
  readonly description: string;
  readonly skyAsset: GrandPrixAssetKey;
  readonly tallPropAsset: GrandPrixAssetKey;
  readonly lowPropAsset: GrandPrixAssetKey;
  readonly skyFallbackTop: string;
  readonly skyFallbackBottom: string;
  readonly groundLightHex: string;
  readonly groundDarkHex: string;
  readonly roadLightHex: string;
  readonly roadDarkHex: string;
  readonly rumblePrimaryHex: string;
  readonly rumbleSecondaryHex: string;
  readonly laneStripeHex: string;
  readonly curveIntensity: number;
  readonly accentHex: string;
}

export interface TeamColorDefinition {
  readonly id: TeamColorId;
  readonly label: string;
  readonly ringHex: string;
  readonly glowRgba: string;
  readonly badgeBgHex: string;
  readonly badgeTextHex: string;
  readonly trailRgba: string;
}

export interface GrandPrixConfig {
  readonly playMode: PlayMode;
  readonly kartId: KartId;
  readonly biomeId: BiomeId;
  readonly teamColorId: TeamColorId;
  readonly tempo: RaceTempoId;
  readonly botDifficulty: BotDifficulty;
  readonly botRaceSize: BotRaceSize;
  readonly localTeamCount: LocalTeamCount;
  readonly localTeamNames: readonly [string, string, string, string];
  readonly sectorCount: number;
  readonly phase: EducationPhase;
}

export interface ActiveReactionBubble {
  readonly reactionId: ChildSafeReactionId;
  readonly emoji: string;
  readonly label: string;
  readonly expiresAtMs: number;
}

export interface RacerState {
  readonly id: string;
  readonly name: string;
  readonly isHuman: boolean;
  readonly isLocalPlayer: boolean;
  readonly opponentKind: OpponentKind | 'self' | 'local_team';
  readonly kartId: KartId;
  readonly colorId: TeamColorId;
  readonly lane: TrackLane;
  readonly distanceMeters: number;
  readonly targetDistanceMeters: number;
  readonly score: number;
  readonly coins: number;
  readonly hearts: number;
  readonly maxHearts: number;
  readonly streak: number;
  readonly bestStreak: number;
  readonly correctCount: number;
  readonly wrongCount: number;
  readonly superNitroCount: number;
  readonly overtakes: number;
  readonly totalReactionMs: number;
  readonly answeredCount: number;
  readonly lastNitroTier: NitroTier | null;
  readonly lastDeltaMeters: number;
  readonly lastDeltaPoints: number;
  readonly shieldActive: boolean;
  readonly magnetActive: boolean;
  readonly slipTimerSec: number;
  readonly rank: number;
  readonly activeReaction: ActiveReactionBubble | null;
}

export interface TrackEntity {
  readonly id: string;
  readonly kind: TrackEntityKind;
  readonly category: 'item' | 'obstacle';
  readonly assetKey: GrandPrixAssetKey;
  readonly lane: TrackLane;
  /** Relative distance ahead within current sprint segment (0..1) */
  readonly progressZ: number;
  readonly collectedOrHit: boolean;
}

export interface SectorOutcome {
  readonly sectorIndex: number;
  readonly actingRacerId: string;
  readonly selectedValue: string | null;
  readonly correctValue: string;
  readonly isCorrect: boolean;
  readonly isTimeout: boolean;
  readonly reactionMs: number;
  readonly nitroTier: NitroTier;
  readonly deltaMeters: number;
  readonly deltaPoints: number;
  readonly comboBonusMeters: number;
  readonly comboBonusPoints: number;
  readonly didOvertake: boolean;
  readonly explanation: string;
}

export interface GrandPrixRaceState {
  readonly phase: RacePhase;
  readonly phaseBeforePause: Exclude<RacePhase, 'paused'> | null;
  readonly config: GrandPrixConfig;
  readonly questions: readonly GrandPrixQuestion[];
  readonly currentSectorIndex: number;
  readonly totalSectors: number;
  /** Used in local_teams to rotate which team answers the current sector */
  readonly activeTeamIndex: number;
  /** Countdown value 3 -> 2 -> 1 -> 0 (GO) */
  readonly countdownStep: number;
  readonly countdownRemainingMs: number;
  /** Sector question timer */
  readonly sectorElapsedMs: number;
  readonly sectorTimeLimitMs: number;
  /** Anti-double-submit guard */
  readonly answerLocked: boolean;
  /** Sprint animation remaining time in ms */
  readonly sprintRemainingMs: number;
  readonly sprintDurationMs: number;
  /** Interactive 3-lane entities spawned during sprint */
  readonly sprintEntities: readonly TrackEntity[];
  readonly racers: readonly RacerState[];
  readonly lastOutcome: SectorOutcome | null;
  /** Idempotent guard for online round advancement */
  readonly lastAdvancedRoundIndex: number;
  readonly elapsedPlayMs: number;
  readonly startedAtMs: number;
  readonly finishedAtMs: number | null;
  readonly usedFallbackQuestions: boolean;
}

export interface GrandPrixRankingSummary {
  readonly racer: RacerState;
  readonly rank: number;
  readonly avgReactionMs: number;
  readonly podiumBonusPoints: number;
  readonly finalScore: number;
  readonly trophyAsset: GrandPrixAssetKey | null;
}

export interface GrandPrixResultSummary {
  readonly rankings: readonly GrandPrixRankingSummary[];
  readonly playerRanking: GrandPrixRankingSummary;
  readonly accuracyPercent: number;
  readonly stars: 1 | 2 | 3;
  readonly totalCorrect: number;
  readonly totalWrong: number;
  readonly totalSectors: number;
  readonly totalCoins: number;
  readonly superNitroCount: number;
  readonly overtakes: number;
  readonly avgSpeedKmh: number;
  readonly durationSec: number;
  readonly isPhotoFinish: boolean;
}

export type GrandPrixTooltipId =
  | 'lobby_mode_solo'
  | 'lobby_mode_bot'
  | 'lobby_mode_teams'
  | 'lobby_mode_online'
  | 'lobby_tempo'
  | 'lobby_biome'
  | 'lobby_kart'
  | 'hud_hearts'
  | 'hud_nitro_item'
  | 'hud_shield_item'
  | 'hud_magnet_item'
  | 'hud_steer'
  | 'hud_sound'
  | 'hud_pause';

export interface AssetLoadProgress {
  readonly loaded: number;
  readonly total: number;
  readonly percent: number;
  readonly failedKeys: readonly GrandPrixAssetKey[];
}
