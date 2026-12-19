import type React from 'react';
import type {SubscriptionTier} from '../config/tierLogic';
import type {CompanionAudioTriggerPayload} from '../media/audioEngine';
import type {
  EducationPhase,
  LocalTeacherProfile,
  QuestionPackRecord,
  QuestionType,
} from '../storage/schema';
import type {PersistentStorageStatus} from '../storage/persistence';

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
  /** Returns cleanly to IFP Game Hub (e.g. from Podium "Ganti Paket" or incompatible pack state) */
  onExitToHub?: () => void;
}

export interface GamePluginDefinition {
  id: string;
  name: string;
  description: string;
  supportedPhases: EducationPhase[];
  supportedQuestionTypes: QuestionType[];
  category: 'diagnostik' | 'kuis' | 'eksplorasi' | 'kolaborasi';
  minTier?: SubscriptionTier;
  iconEmoji?: string;
  iconSvgId?: string;
  displayOrder?: number;
  isSandbox?: boolean;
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
  pack?: QuestionPackRecord | null;
}
