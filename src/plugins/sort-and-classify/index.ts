import type {GamePluginDefinition} from '../../sdk';
import {SORT_GAME_ID} from './engine';
import {SortClassifyGame} from './SortClassifyGame';

/**
 * Declarative Plugin Definition for Game 04: Pilah Cepat! (`sort_and_classify`).
 * Built 100% on the official SapaDidik Game SDK (`../../sdk`), supporting
 * Universal Question Schema `group` across Phases A–F (PAUD/SD hingga SMA).
 */
export const sortAndClassifyPlugin: GamePluginDefinition = {
  id: SORT_GAME_ID,
  name: 'Pilah Cepat!',
  description:
    'Permainan memilah dan mengelompokkan kartu ke keranjang kategori dengan Mode Santai, Ban Berjalan 60fps, dan Estafet Tim—ramah HP, Tablet, Laptop, dan IFP.',
  supportedPhases: ['A', 'B', 'C', 'D', 'E', 'F'],
  supportedQuestionTypes: ['group'],
  supportedPlayModes: ['solo', 'local_teams'],
  defaultPlayMode: 'solo',
  category: 'kuis',
  minTier: 'free',
  iconEmoji: '🧺',
  displayOrder: 4,
  isSandbox: false,
  component: SortClassifyGame,
};
