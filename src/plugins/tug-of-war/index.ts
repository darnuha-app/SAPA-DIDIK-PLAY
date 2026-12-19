import type {GamePluginDefinition} from '../../core/registry/types';
import {TUG_GAME_ID} from './engine';
import {TugOfWarGame} from './TugOfWarGame';

/**
 * Declarative Plugin Definition for Game 01: Tarik Tambang Edukasi.
 * Plugs cleanly into Core Plugin Registry, IFP Game Hub, and Root Admin Catalog Overrides.
 */
export const tugOfWarPlugin: GamePluginDefinition = {
  id: TUG_GAME_ID,
  name: 'Tarik Tambang Edukasi',
  description:
    'Lomba tarik tambang dua regu bergantian menjawab soal Pilihan Ganda atau Benar/Salah di papan tulis kelas—adil, seru, dan ramah anak SD.',
  supportedPhases: ['A', 'B', 'C', 'D', 'E', 'F'],
  supportedQuestionTypes: ['pilihan_ganda', 'boolean'],
  category: 'kolaborasi',
  minTier: 'free',
  iconEmoji: '🪢',
  displayOrder: 1,
  isSandbox: false,
  component: TugOfWarGame,
};
