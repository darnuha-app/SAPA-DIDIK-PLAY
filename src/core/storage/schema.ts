export const DB_NAME = 'sapadidik_play_db';
export const DB_VERSION = 2;
export const PACK_SCHEMA_VERSION = 2;

export const STORE_NAMES = {
  QUESTION_PACKS: 'question_packs',
  QUESTION_ITEMS: 'question_items',
  MEDIA_BLOBS: 'media_blobs',
  SESSION_LICENSE_CACHE: 'session_license_cache',
  LOCAL_SCORES_HISTORY: 'local_scores_history',
} as const;

/** Dedicated IndexedDB store (DB v2) for structured classroom game session outcomes across 20+ games */
export const SESSION_SCORES_STORE = 'session_scores' as const;

export type StoreName = (typeof STORE_NAMES)[keyof typeof STORE_NAMES];

export const ALL_STORE_NAMES: readonly StoreName[] = [
  STORE_NAMES.QUESTION_PACKS,
  STORE_NAMES.QUESTION_ITEMS,
  STORE_NAMES.MEDIA_BLOBS,
  STORE_NAMES.SESSION_LICENSE_CACHE,
  STORE_NAMES.LOCAL_SCORES_HISTORY,
];

export type EducationLevel = 'SD' | 'SMP' | 'SMA';
export type EducationPhase = 'A' | 'B' | 'C' | 'D' | 'E' | 'F';

export const QUESTION_TYPES = [
  'pilihan_ganda',
  'pair',
  'sequence',
  'boolean',
  'group',
  'media_clue',
] as const;

export type QuestionType = (typeof QUESTION_TYPES)[number];

export const QUESTION_TYPE_LABELS: Record<QuestionType, string> = {
  pilihan_ganda: 'Pilihan Ganda',
  pair: 'Pasangan (Pair)',
  sequence: 'Urutan (Sequence)',
  boolean: 'Benar / Salah',
  group: 'Kelompok (Group)',
  media_clue: 'Petunjuk Media',
};

export const PHASE_LABELS: Record<EducationPhase, string> = {
  A: 'Fase A (Kelas 1–2 SD)',
  B: 'Fase B (Kelas 3–4 SD)',
  C: 'Fase C (Kelas 5–6 SD)',
  D: 'Fase D (Kelas 7–9 SMP)',
  E: 'Fase E (Kelas 10 SMA)',
  F: 'Fase F (Kelas 11–12 SMA)',
};

export type PackSource = 'bundled' | 'user_custom' | 'library_cached';
export type PackVisibility = 'private' | 'official' | 'community_curated';
export type PackSyncStatus =
  | 'local_only'
  | 'pending'
  | 'syncing'
  | 'synced'
  | 'error';
export type StorageProviderId = 'supabase' | 'r2';

export interface QuestionPackRecord {
  id: string;
  title: string;
  level: EducationLevel;
  phase: EducationPhase;
  kelas?: string;
  subject: string;
  bahasa?: string;
  schemaVersion: number;
  source: PackSource;
  supportedTypes: QuestionType[];
  itemCount: number;
  createdAt: number;
  updatedAt: number;
  // Tahap 1C-3 optional cloud sync, Perpustakaan Bersama & IFP isolation metadata
  visibility?: PackVisibility;
  ownerId?: string;
  authorLabel?: string;
  voiceLabel?: string;
  syncStatus?: PackSyncStatus;
  syncError?: string;
  lastSyncedAt?: number;
  storageProvider?: StorageProviderId;
  sourceLibraryPackId?: string;
  /** Marks teacher's private cloud-synced packs on a shared IFP screen for automatic purge on exit */
  isIfpEphemeral?: boolean;
  /** Marks official starter_free packs auto-synced from Root Admin curation */
  isStarterFree?: boolean;
}

export interface QuestionItemRecord {
  id: string;
  packId: string;
  questionType: QuestionType;
  order: number;
  prompt: string;
  visualType?: 'none' | 'emoji' | 'svg' | 'url';
  visualContent?: string;
  audioType?: 'none' | 'tts' | 'blob' | 'url';
  audioContent?: string;
  enableTts?: boolean;
  pembahasan?: string;
  /** Flexible structure ready for all 6 question formats in Stage 1C+ */
  payload: Record<string, unknown>;
  /** References IDs inside media_blobs; binary media is NEVER stored inline */
  mediaRefs: string[];
  updatedAt: number;
}

export interface MediaBlobRecord {
  id: string;
  packId: string;
  kind: 'audio' | 'svg' | 'image';
  mimeType: string;
  label: string;
  sizeBytes: number;
  blob: Blob;
  createdAt: number;
  /** Cloud storage adapter metadata (zero lock-in across Supabase / R2) */
  storageProvider?: StorageProviderId;
  storagePath?: string;
}

export interface SessionLicenseCacheRecord<T = unknown> {
  key: string;
  value: T;
  updatedAt: number;
  expiresAt: number | null;
}

export interface LocalScoreHistoryRecord {
  id: string;
  gameId: string;
  packId: string;
  phase: EducationPhase;
  score: number;
  maxScore: number;
  completedAt: number;
  synced: boolean;
  notes?: string;
}

export type SessionWinnerSide = 'left' | 'right' | 'draw';

/** Structured classroom game session summary saved offline to IndexedDB store `session_scores` */
export interface SessionScoreRecord {
  id: string;
  game_id: string;
  package_id: string;
  grade: string;
  phase: EducationPhase;
  subject: string;
  team_names: [string, string];
  team_size: number;
  target_steps: number;
  turn_mode: string;
  correct_count: number;
  incorrect_count: number;
  timeout_count: number;
  final_position: number;
  winner: SessionWinnerSide;
  /** Elapsed gameplay duration in whole seconds */
  duration: number;
  completed_at: number;
  synced: boolean;
}

export interface LocalTeacherProfile {
  teacherName: string;
  schoolName: string;
  activeClassName: string;
  username?: string;
  hobbies?: string;
  gradeLevel?: string;
  cityOrRegion?: string;
}

export interface DevicePreferences {
  defaultChildTouchZone: boolean;
  defaultPhase: EducationPhase;
}

export interface StoreCounts {
  question_packs: number;
  question_items: number;
  media_blobs: number;
  session_license_cache: number;
  local_scores_history: number;
}

export const CACHE_KEYS = {
  TEACHER_PROFILE: 'teacher_profile_local',
  DEVICE_PREFERENCES: 'device_preferences',
  LICENSE_OFFLINE_SLOT: 'license_offline_slot',
  SYNC_QUEUE: 'cloud_sync_queue_v1',
  LIBRARY_CATALOG_CACHE: 'shared_library_catalog_v1',
  REMOTE_CONFIG: 'app_remote_config_v1',
  GAME_PLAY_STATS: 'game_play_stats_v1',
  ADMIN_PROMPT_VAULT: 'admin_prompt_vault_v1',
  PROMPT_TEMPLATES: 'prompt_templates_v1',
  PROMPT_TEMPLATE_SYNC_QUEUE: 'prompt_template_sync_queue_v1',
} as const;

export const DEFAULT_TEACHER_PROFILE: LocalTeacherProfile = {
  teacherName: 'Mode Tamu (Uji Coba)',
  schoolName: 'Belum Masuk Akun',
  activeClassName: 'Kelas Uji Coba',
};

export const DEFAULT_DEVICE_PREFERENCES: DevicePreferences = {
  defaultChildTouchZone: true,
  defaultPhase: 'A',
};
