import type {GamePluginDefinition} from '../../sdk';
import {MATCH_GAME_ID} from './engine';
import {MatchAndConnectGame} from './MatchAndConnectGame';

/**
 * Declarative Plugin Definition for Game 02: Tarik Garis / Jodohkan (`match_and_connect`).
 * Uses 100% official Game SDK (`../../sdk`) and supports Universal Question Schema `pair` across Phases A–F.
 */
export const matchAndConnectPlugin: GamePluginDefinition = {
  id: MATCH_GAME_ID,
  name: 'Tarik Garis: Match & Connect',
  description:
    'Permainan mencocokkan pasangan kartu dengan ketuk atau seret garis penghubung—responsif untuk HP, Tablet, Laptop, dan IFP.',
  supportedPhases: ['A', 'B', 'C', 'D', 'E', 'F'],
  supportedQuestionTypes: ['pair'],
  supportedPlayModes: ['solo', 'local_teams'],
  defaultPlayMode: 'solo',
  category: 'kuis',
  minTier: 'free',
  iconEmoji: '🔗',
  displayOrder: 2,
  isSandbox: false,
  component: MatchAndConnectGame,
};
