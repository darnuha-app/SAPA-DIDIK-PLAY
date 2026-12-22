/**
 * ============================================================================
 * SAPADIDIK PLAY — OFFICIAL GAME PLUGIN SDK (PUBLIC BARREL FACADE)
 * ============================================================================
 * Satu-satunya pintu impor resmi bagi seluruh modul permainan di `src/plugins/*`.
 * Pengembang game #2 s/d #20+ cukup mengimpor dari `../../sdk` tanpa perlu
 * membaca atau menyentuh file internal `src/core/*`.
 * ============================================================================
 */

// 1. Plugin Registry & Play Mode Contracts
export {
  DEFAULT_PLAY_MODES,
  PLAY_MODES,
  PLAY_MODE_LABELS,
  PLAY_MODE_SHORT_LABELS,
  type GamePluginDefinition,
  type GameStagePluginProps,
  type PlayMode,
  type PluginCompatibilityResult,
  type PluginFilterCriteria,
} from '../core/registry/types';

export {
  checkPluginCompatibility,
  isPlayMode,
  pluginSupportsPlayMode,
  resolveDefaultPlayMode,
  resolvePluginPlayModes,
} from '../core/registry/pluginRegistry';

// 2. Universal Question Schema (6 Tipe Soal) & Education Metadata
export {
  PHASE_LABELS,
  QUESTION_TYPES,
  QUESTION_TYPE_LABELS,
  SESSION_SCORES_STORE,
  type EducationLevel,
  type EducationPhase,
  type LocalTeacherProfile,
  type PackSource,
  type PackVisibility,
  type QuestionItemRecord,
  type QuestionPackRecord,
  type QuestionType,
  type SessionScoreRecord,
  type SessionWinnerSide,
} from '../core/storage/schema';

export {
  AUDIO_TYPES,
  VISUAL_TYPES,
  defaultKelasForPhase,
  extractSupportedTypes,
  inferLevelFromPhase,
  isMultiSelectMcq,
  recordToUniversalItem,
  universalItemToRecord,
  validateUniversalItem,
  type AudioType,
  type BooleanItem,
  type GroupEntry,
  type GroupItem,
  type MediaClueItem,
  type PairEntry,
  type PairItem,
  type PilihanGandaItem,
  type SequenceItem,
  type UniversalItemEnvelope,
  type UniversalPackMetadata,
  type UniversalQuestionItem,
  type UniversalQuestionPackPayload,
  type VisualType,
} from '../core/questions/universalSchema';

export {
  EDUCATION_LEVELS,
  EDUCATION_LEVEL_LABELS,
  TIER_LABELS,
  TIER_SHORT_LABELS,
  deriveDefaultEducationLevels,
  type EducationLevel as CatalogEducationLevel,
  type SubscriptionTier,
} from '../core/config/tierLogic';

// 3. Offline Question & Session Score Storage Helpers (IndexedDB)
export {
  getPackWithUniversalItems,
  getQuestionItemsByPack,
  getSessionScoresByGame,
  saveSessionScore,
} from '../core/storage/indexedDb';

// 4. Shared Media, KaTeX Formula, 3-Layer Visuals & Hybrid Audio
export {MathTextRenderer} from '../core/media/MathTextRenderer';
export {
  renderLatexSafe,
  stripLatexForSpeech,
  tokenizeMathSegments,
} from '../core/media/mathTokenizer';

export {
  VisualMediaRenderer,
  isValidExternalImageUrl,
  type VisualMediaRendererProps,
} from '../core/media/VisualMediaRenderer';

export {
  ALL_LOCAL_SVG_ASSETS,
  LOCAL_GEOMETRIC_SHAPES,
  LOCAL_SD_EDUCATIONAL_SVGS,
  resolveLocalSvgAsset,
  type LocalGeometricAsset,
  type LocalSvgCategory,
} from '../design/localShapes';

export {AudioSpeakerButton} from '../core/media/AudioSpeakerButton';
export {
  hybridAudioPlayer,
  resolveAudioPlaybackPlan,
  type AudioResolutionInput,
  type AudioSourceResolution,
  type CompanionAudioTriggerPayload,
  type HybridAudioPlayOutcome,
  type HybridAudioPlayRequest,
} from '../core/media/audioEngine';

// 5. Shared Classroom Game Utilities (0 KB SFX, Motion Preference, Podium & Confetti)
export {gameSfx} from '../core/games/sfxSynth';
export {gameMotion} from '../core/games/motionPreference';
export {
  GameResultPodium,
  formatDurationMmSs,
  type GameResultPodiumProps,
  type GameResultTeamSummary,
} from '../core/games/GameResultPodium';
export {
  GameConfettiCanvas,
  type GameConfettiCanvasProps,
} from '../core/games/GameConfettiCanvas';

// 6. Offline Adaptive Computer Opponent (Bot AI — Easy / Medium / Hard)
export {
  BOT_DIFFICULTIES,
  BOT_DIFFICULTY_LABELS,
  BOT_PROFILES,
  analyzePromptComplexity,
  computeAdaptiveAccuracy,
  createBotThinkingTimeline,
  createSeededRng,
  estimateQuestionReadingMs,
  generateBotDecision,
  generateGenericBotDecision,
  getBotProfile,
  isBotDifficulty,
  scheduleBotDecision,
  type BotContext,
  type BotDecision,
  type BotDifficulty,
  type BotProfile,
  type BotSelectedAnswer,
  type BotThinkingPhase,
  type BotThinkingPhrases,
  type BotThinkingStep,
  type GenericBotQuestionInput,
} from '../core/games/adaptiveBotEngine';

// 7. Online Match Multiplayer (Supabase Realtime Private Room, Quick Match + Bot Fallback)
export {
  CHILD_SAFE_REACTIONS,
  DEFAULT_QUICK_MATCH_TIMEOUT_MS,
  REACTION_COOLDOWN_MS,
  ROOM_CODE_LENGTH,
  SAFE_ROOM_CODE_ALPHABET,
  applyBotFallbackToMatch,
  applyOnlineMatchEvent,
  canSendReaction,
  createInitialOnlineMatchState,
  createMatchEventId,
  generateRoomCode,
  getChildSafeReaction,
  getPrivateMatchChannelName,
  getQuickMatchLobbyChannelName,
  isChildSafeReactionId,
  isValidRoomCode,
  normalizeRoomCode,
  reconcilePresencePlayers,
  resolveOnlineMatchWinner,
  selectQuickMatchPair,
  type ChildSafeReactionId,
  type OnlineMatchEvent,
  type OnlineMatchRole,
  type OnlineMatchState,
  type OnlineMatchStatus,
  type OnlinePlayerParticipant,
  type OnlinePresenceMember,
  type OpponentKind,
} from '../core/multiplayer/onlineMatchLogic';

export {
  createOnlineMatchSession,
  type OnlineMatchSessionConfig,
  type OnlineMatchSessionController,
  type QuickMatchOptions,
} from '../core/multiplayer/onlineMatchService';

