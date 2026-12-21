import type {GamePluginDefinition} from '../../sdk';
import {MILLIONAIRE_GAME_ID} from './engine';
import {MillionaireQuizGame} from './MillionaireQuizGame';

/**
 * Declarative Plugin Definition for Game 03: Puncak Juara Ilmu (`millionaire_quiz`).
 * Uses 100% official Game SDK (`../../sdk`), supports `pilihan_ganda` & `boolean`,
 * and spans Curriculum Merdeka Phases C–F (SD Kelas 5–6, SMP Fase D, SMA Fase E–F).
 */
export const millionaireQuizPlugin: GamePluginDefinition = {
  id: MILLIONAIRE_GAME_ID,
  name: 'Puncak Juara Ilmu',
  description:
    'Tantangan kuis pendakian gunung pengetahuan bertahap hingga 3.676 MDPL dengan Titik Aman dan bantuan Kompas 50:50.',
  supportedPhases: ['C', 'D', 'E', 'F'],
  supportedQuestionTypes: ['pilihan_ganda', 'boolean'],
  supportedPlayModes: ['solo', 'local_teams'],
  defaultPlayMode: 'solo',
  category: 'kuis',
  minTier: 'free',
  iconEmoji: '🏔️',
  displayOrder: 3,
  isSandbox: false,
  component: MillionaireQuizGame,
};
