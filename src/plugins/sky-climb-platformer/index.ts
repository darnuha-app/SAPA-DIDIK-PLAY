import type {GamePluginDefinition} from '../../sdk';
import {
  SKY_CLIMB_GAME_ID,
  SKY_CLIMB_SUPPORTED_PHASES,
  SKY_CLIMB_SUPPORTED_PLAY_MODES,
  SKY_CLIMB_SUPPORTED_TYPES,
} from './engine';
import {SkyClimbGame} from './SkyClimbGame';

/**
 * Official Plugin Definition for Game 20 (Platinum):
 * Lompat Awan Ke Puncak! (`sky_climb_platformer`).
 */
export const skyClimbPlatformerPlugin: GamePluginDefinition = {
  id: SKY_CLIMB_GAME_ID,
  name: 'Lompat Awan Ke Puncak!',
  description:
    'Platformer langit 2.5D-3D mewah: daki pulau melayang ber-air terjun, isi Stamina Sayap lewat 5 tipe soal tanpa terputus di udara, dan raih Sayap Garuda!',
  supportedPhases: [...SKY_CLIMB_SUPPORTED_PHASES],
  supportedQuestionTypes: [...SKY_CLIMB_SUPPORTED_TYPES],
  supportedPlayModes: [...SKY_CLIMB_SUPPORTED_PLAY_MODES],
  defaultPlayMode: 'solo',
  category: 'kuis',
  minTier: 'platinum',
  iconEmoji: '🧗',
  displayOrder: 10,
  isSandbox: false,
  component: SkyClimbGame,
};
