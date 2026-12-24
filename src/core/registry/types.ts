import type React from 'react';
import type {EducationLevel, SubscriptionTier} from '../config/tierLogic';
import type {CompanionAudioTriggerPayload} from '../media/audioEngine';
import type {
  EducationPhase,
  LocalTeacherProfile,
  QuestionPackRecord,
  QuestionType,
} from '../storage/schema';
import type {PersistentStorageStatus} from '../storage/persistence';

export const PLAY_MODES = [
  'solo',
  'vs_bot',
  'local_teams',
  'online_match',
] as const;

export type PlayMode = (typeof PLAY_MODES)[number];

export const DEFAULT_PLAY_MODES: readonly PlayMode[] = ['local_teams'];

export const PLAY_MODE_LABELS: Record<PlayMode, string> = {
  solo: 'Main Sendiri (Solo)',
  vs_bot: 'Lawan Komputer (Bot)',
  local_teams: 'Tim di Layar Kelas',
  online_match: 'Tanding Online',
};

export const PLAY_MODE_SHORT_LABELS: Record<PlayMode, string> = {
  solo: 'Solo',
  vs_bot: 'Lawan Bot',
  local_teams: 'Tim Kelas',
  online_match: 'Online',
};

export interface GameStagePluginProps {
  activePack: QuestionPackRecord | null;
  childTouchZone: boolean;
  isOnline: boolean;
  teacherProfile: LocalTeacherProfile;
  storageStatus: PersistentStorageStatus | null;
  onDataMutated: () => Promise<void>;
  companionSpeakerActive?: boolean;
  onCompanionAudioDispatch?: (
    payload: CompanionAudioTriggerPayload,
  ) => Promise<boolean>;
  /** Optional list of local/cached packs so the game lobby can switch packs directly */
  availablePacks?: QuestionPackRecord[];
  /** Optional callback to switch active pack directly inside the game lobby */
  onSelectPack?: (packId: string) => void;
  /** Optional callback to open question pack creation (routes to Ruang Guru / Login if required) */
  onCreateNewPack?: () => void;
  /** Returns cleanly to Game Hub or Home (e.g. from Podium "Ganti Paket" or incompatible pack state) */
  onExitToHub?: () => void;
  /** Optional initial play mode requested by the shell or lobby (defaults to plugin's defaultPlayMode) */
  initialPlayMode?: PlayMode;
  /** Optional offline license status passed to premium plugins for lobby start gating */
  isLicensedOffline?: boolean;
  /** Optional upgrade/activation callback triggered from a premium plugin preview lobby */
  onRequireUpgrade?: () => void;
}

export interface GamePluginDefinition {
  id: string;
  name: string;
  description: string;
  supportedPhases: EducationPhase[];
  /** Optional explicit education levels (e.g. ['paud', 'sd']) overriding phase-derived defaults */
  educationLevels?: EducationLevel[];
  supportedQuestionTypes: QuestionType[];
  category: 'diagnostik' | 'kuis' | 'eksplorasi' | 'kolaborasi';
  /** Optional play modes supported by this plugin; defaults to ['local_teams'] when omitted */
  supportedPlayModes?: PlayMode[];
  /** Optional preferred initial play mode; defaults to first entry in supportedPlayModes */
  defaultPlayMode?: PlayMode;
  minTier?: SubscriptionTier;
  iconEmoji?: string;
  iconSvgId?: string;
  displayOrder?: number;
  isSandbox?: boolean;
  /** True when the game includes a complete built-in curriculum and can run even if the currently selected Hub pack targets another phase */
  optionalPack?: boolean;
  component: React.ComponentType<GameStagePluginProps>;
}

export interface PluginCompatibilityResult {
  plugin: GamePluginDefinition;
  compatible: boolean;
  matchedPhase: boolean;
  matchedQuestionTypes: QuestionType[];
  reason: string;
}

export interface PluginFilterCriteria {
  phase?: EducationPhase | 'ALL';
  questionType?: QuestionType | 'ALL';
  playMode?: PlayMode | 'ALL';
  pack?: QuestionPackRecord | null;
}
