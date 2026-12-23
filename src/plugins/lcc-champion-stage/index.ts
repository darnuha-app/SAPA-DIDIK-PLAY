import type {GamePluginDefinition} from '../../sdk';
import {
  LCC_GAME_ID,
  LCC_SUPPORTED_PHASES,
  LCC_SUPPORTED_PLAY_MODES,
  LCC_SUPPORTED_TYPES,
} from './engine';
import {LccChampionStageGame} from './LccChampionStageGame';

/**
 * Official Plugin Definition for Game 28 (Platinum Stage):
 * Panggung Juara Cerdas Cermat 3D! (`lcc_champion_stage`).
 */
export const lccChampionStagePlugin: GamePluginDefinition = {
  id: LCC_GAME_ID,
  name: 'Panggung Juara Cerdas Cermat 3D',
  description:
    'Kompetisi Lomba Cerdas Cermat 3D bergaya studio siaran TV nasional: 3 Babak Resmi (Wajib, Lemparan, Rebutan), Pilih Amplop 3D, Kontrol Juri, Bot AI, dan Duel Online!',
  supportedPhases: [...LCC_SUPPORTED_PHASES],
  supportedQuestionTypes: [...LCC_SUPPORTED_TYPES],
  supportedPlayModes: [...LCC_SUPPORTED_PLAY_MODES],
  defaultPlayMode: 'local_teams',
  category: 'kolaborasi',
  minTier: 'platinum',
  iconEmoji: '🏆',
  displayOrder: 12,
  isSandbox: false,
  component: LccChampionStageGame,
};
