import type {GamePluginDefinition} from '../../sdk';
import {MYSTERY_GAME_ID} from './engine';
import {MysteryRevealGame} from './MysteryRevealGame';

/**
 * Declarative Plugin Definition for Game 05: Kotak Misteri! (`mystery_reveal`).
 * Built 100% on the official SapaDidik Game SDK (`../../sdk`), activating the
 * Universal Question Schema `media_clue` across Phases A–F (PAUD/SD hingga SMA).
 */
export const mysteryRevealPlugin: GamePluginDefinition = {
  id: MYSTERY_GAME_ID,
  name: 'Kotak Misteri!',
  description:
    'Permainan tebak petunjuk bertahap anti-spoiler untuk Panggung Kelas (1 Kelas atau Duel 2–4 Regu) maupun Mandiri (Pilihan Cepat & Kartu Jujur).',
  supportedPhases: ['A', 'B', 'C', 'D', 'E', 'F'],
  supportedQuestionTypes: ['media_clue'],
  supportedPlayModes: ['solo', 'local_teams'],
  defaultPlayMode: 'solo',
  category: 'eksplorasi',
  minTier: 'free',
  iconEmoji: '🎁',
  displayOrder: 5,
  isSandbox: false,
  component: MysteryRevealGame,
};
