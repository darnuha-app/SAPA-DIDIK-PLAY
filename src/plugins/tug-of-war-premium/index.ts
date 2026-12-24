import type {GamePluginDefinition} from '../../sdk';
import {TUG_PREMIUM_GAME_ID} from './engine';
import {TugOfWarPremiumGame} from './TugOfWarPremiumGame';

/**
 * Declarative Plugin Definition for Tarik Tambang Premium (`tug_of_war_premium`).
 * - Strictly isolated from free `tug_of_war`.
 * - Uses SapaDidik Play `SubscriptionTier` (`'pro'`) matching catalog & lobby entitlement checks.
 */
export const tugOfWarPremiumPlugin: GamePluginDefinition = {
  id: TUG_PREMIUM_GAME_ID,
  name: 'Tarik Tambang Premium',
  description:
    'Edisi kejuaraan stadion dua regu dengan visual kartun 3D premium, 3 atmosfer waktu, kamera broadcast dinamis, dan mode rebutan 3 kolom untuk IFP, laptop, serta HP.',
  supportedPhases: ['A', 'B', 'C', 'D', 'E', 'F'],
  supportedQuestionTypes: ['pilihan_ganda', 'boolean'],
  supportedPlayModes: ['local_teams'],
  defaultPlayMode: 'local_teams',
  category: 'kolaborasi',
  minTier: 'pro',
  iconEmoji: '🏆',
  displayOrder: 1,
  isSandbox: false,
  component: TugOfWarPremiumGame,
};
