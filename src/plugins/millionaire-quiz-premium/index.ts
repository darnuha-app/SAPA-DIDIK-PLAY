import type {GamePluginDefinition} from '../../sdk';
import {MILLIONAIRE_PRO_GAME_ID} from './assets';
import {MillionaireProGame} from './MillionaireProGame';

/**
 * Declarative Plugin Definition for Puncak Juara Ilmu Pro (`millionaire_quiz_premium`).
 * Constitutional default gate: `minTier: 'free'` (safe default unless explicitly changed by Root Admin).
 */
export const millionaireQuizPremiumPlugin: GamePluginDefinition = {
  id: MILLIONAIRE_PRO_GAME_ID,
  name: 'Puncak Juara Ilmu Pro',
  description:
    'Ekspedisi kuis berjenjang 2 tim & solo menuju Puncak Mahameru 3.676 MDPL dengan tangga dinamis, 3 suasana arena, dan 3 bantuan kelas.',
  supportedPhases: ['C', 'D', 'E', 'F'],
  supportedQuestionTypes: ['pilihan_ganda', 'boolean'],
  supportedPlayModes: ['local_teams', 'solo'],
  defaultPlayMode: 'local_teams',
  category: 'kuis',
  minTier: 'free',
  iconEmoji: '🏔️',
  displayOrder: 3.5,
  isSandbox: false,
  component: MillionaireProGame,
};

export {MILLIONAIRE_PRO_GAME_ID} from './assets';
export {MillionaireProGame} from './MillionaireProGame';
export {MillionaireProLobby} from './MillionaireProLobby';
export {MountainProgressTrack} from './MountainProgressTrack';
