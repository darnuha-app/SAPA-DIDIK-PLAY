import type {GamePluginDefinition} from '../../sdk';
import {CalistungWonderlandGame} from './CalistungWonderlandGame';
import {
  CALISTUNG_GAME_ID,
  CALISTUNG_SUPPORTED_PHASES,
  CALISTUNG_SUPPORTED_PLAY_MODES,
  CALISTUNG_SUPPORTED_TYPES,
} from './engine';

/**
 * Official Plugin Definition for Game 16 (PAUD & Fase A):
 * Taman Pintar Calistung! (`calistung_wonderland`).
 * Note: `isSandbox` is intentionally `false` so the game auto-promotes ("Auto-Naik Kelas")
 * from Segera Hadir to Siap Dimainkan in the public catalog and IFP Game Hub, while
 * seamlessly supporting `activePack: null` via its built-in offline Calistung curriculum bank.
 */
export const calistungWonderlandPlugin: GamePluginDefinition = {
  id: CALISTUNG_GAME_ID,
  name: 'Taman Pintar Calistung!',
  description:
    'Taman bermain interaktif Baca (suku kata hidup), Tulis (jejak pelangi multi-stroke & lebah pemandu), dan Hitung (keranjang buah konkret) ramah PAUD & Fase A tanpa timer.',
  supportedPhases: [...CALISTUNG_SUPPORTED_PHASES],
  educationLevels: ['paud', 'sd'],
  supportedQuestionTypes: [...CALISTUNG_SUPPORTED_TYPES],
  supportedPlayModes: [...CALISTUNG_SUPPORTED_PLAY_MODES],
  defaultPlayMode: 'solo',
  category: 'eksplorasi',
  minTier: 'free',
  iconEmoji: '🌈',
  displayOrder: 7,
  isSandbox: false,
  optionalPack: true,
  component: CalistungWonderlandGame,
};
