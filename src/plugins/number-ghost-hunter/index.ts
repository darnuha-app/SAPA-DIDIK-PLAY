import type {GamePluginDefinition} from '../../sdk';
import {NumberGhostHunterGame} from './NumberGhostHunterGame';
import {
  NUMBER_GHOST_HUNTER_GAME_ID,
  NUMBER_GHOST_HUNTER_SUPPORTED_PHASES,
  NUMBER_GHOST_HUNTER_SUPPORTED_PLAY_MODES,
  NUMBER_GHOST_HUNTER_SUPPORTED_TYPES,
} from './types';

/**
 * Official Plugin Definition for Pemburu Pengetahuan (Pemburu Cahaya Nusantara).
 * - Standalone math speed-chase (17 topics) + optional Bank Soal integration.
 * - Free tier (`minTier: 'free'`) per user decision; easily adjustable later.
 */
export const numberGhostHunterPlugin: GamePluginDefinition = {
  id: NUMBER_GHOST_HUNTER_GAME_ID,
  name: 'Pemburu Pengetahuan',
  description:
    'Tantangan belajar seru 2.5D (1–4 Pemain): sorotkan senter & lepaskan Segel Cahaya dengan berhitung cepat atau Bank Soal melawan 7 hantu folklore ramah anak.',
  supportedPhases: [...NUMBER_GHOST_HUNTER_SUPPORTED_PHASES],
  educationLevels: ['sd', 'smp', 'sma'],
  supportedQuestionTypes: [...NUMBER_GHOST_HUNTER_SUPPORTED_TYPES],
  supportedPlayModes: [...NUMBER_GHOST_HUNTER_SUPPORTED_PLAY_MODES],
  defaultPlayMode: 'solo',
  category: 'eksplorasi',
  minTier: 'free',
  iconEmoji: '🏮',
  displayOrder: 2,
  isSandbox: false,
  component: NumberGhostHunterGame,
};
