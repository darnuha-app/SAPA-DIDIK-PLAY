import type {GamePluginDefinition} from '../../sdk';
import {
  MONOPOLY_GAME_ID,
  MONOPOLY_SUPPORTED_PHASES,
  MONOPOLY_SUPPORTED_PLAY_MODES,
  MONOPOLY_SUPPORTED_TYPES,
} from './engine';
import {MonopolyQuizTourGame} from './MonopolyQuizTourGame';

/**
 * Official Plugin Definition for Game 18: Monopoli Keliling Nusantara! (`monopoly_quiz_tour`).
 * Built 100% on the public SapaDidik Game SDK (`../../sdk`) with zero-destruction
 * isolation, 2.5D 60fps 5x5 board, 3-level growing landmarks, and child-friendly rules.
 */
export const monopolyQuizTourPlugin: GamePluginDefinition = {
  id: MONOPOLY_GAME_ID,
  name: 'Monopoli Keliling Nusantara!',
  description:
    'Permainan papan strategi 2.5D keliling 12 kota Nusantara: jawab soal untuk melempar Dadu 3D, buka Kartu Kejutan, dan bangun Monumen Emas Level 1–3 bersama kelas.',
  supportedPhases: [...MONOPOLY_SUPPORTED_PHASES],
  supportedQuestionTypes: [...MONOPOLY_SUPPORTED_TYPES],
  supportedPlayModes: [...MONOPOLY_SUPPORTED_PLAY_MODES],
  defaultPlayMode: 'solo',
  category: 'kolaborasi',
  minTier: 'free',
  iconEmoji: '🏝️',
  displayOrder: 8,
  isSandbox: false,
  component: MonopolyQuizTourGame,
};
