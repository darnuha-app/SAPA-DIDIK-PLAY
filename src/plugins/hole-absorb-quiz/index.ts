import type {GamePluginDefinition} from '../../sdk';
import {
  HOLE_GAME_ID,
  HOLE_SUPPORTED_PHASES,
  HOLE_SUPPORTED_PLAY_MODES,
  HOLE_SUPPORTED_TYPES,
} from './engine';
import {HoleAbsorbQuizGame} from './HoleAbsorbQuizGame';

/**
 * Official Plugin Definition for Game 19: Lubang Penyerap Raksasa! (`hole_absorb_quiz`).
 * Built 100% on the public SapaDidik Game SDK (`../../sdk`) with zero-destruction
 * isolation, 60fps 2.5D Eat & Grow city diorama, 4-Tier Dynamic Camera Zoom-Out,
 * Floating Virtual Joystick, and Tap-to-Glide Waypoint controls.
 */
export const holeAbsorbQuizPlugin: GamePluginDefinition = {
  id: HOLE_GAME_ID,
  name: 'Lubang Penyerap Raksasa!',
  description:
    'Game aksi fisika 60fps Eat & Grow: jawab soal untuk memperbesar lubang dan mengaktifkan magnet, lalu telan koin, mobil, bus, hingga gedung pencakar langit di peta kota 2.5D!',
  supportedPhases: [...HOLE_SUPPORTED_PHASES],
  supportedQuestionTypes: [...HOLE_SUPPORTED_TYPES],
  supportedPlayModes: [...HOLE_SUPPORTED_PLAY_MODES],
  defaultPlayMode: 'solo',
  category: 'kuis',
  minTier: 'free',
  iconEmoji: '🕳️',
  displayOrder: 9,
  isSandbox: false,
  component: HoleAbsorbQuizGame,
};
