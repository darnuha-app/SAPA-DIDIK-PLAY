import type {GamePluginDefinition} from '../../sdk';
import {
  TKA_GAME_ID,
  TKA_SUPPORTED_PHASES,
  TKA_SUPPORTED_PLAY_MODES,
  TKA_SUPPORTED_TYPES,
} from './engine';
import {TkaQuestClimbGame} from './TkaQuestClimbGame';

/**
 * Official Plugin Definition for Game 07: Misi Puncak TKA! (`tka_quest_climb`).
 * Built 100% on the public SapaDidik Game SDK (`../../sdk`), supporting 5 official
 * Universal Question Schema types (including Kontrak Soal v1.2 PG Kompleks `kunci_ganda`)
 * across Kurikulum Merdeka Phases B–F.
 */
export const tkaQuestClimbPlugin: GamePluginDefinition = {
  id: TKA_GAME_ID,
  name: 'Misi Puncak TKA!',
  description:
    'Simulasi persiapan TKA lintas 5 tipe soal (termasuk PG Kompleks multi-centang) dengan mode Ekspedisi Puncak, Tryout Resmi CBT, Rapor Skor 0–100, dan Bedah Pembahasan.',
  supportedPhases: [...TKA_SUPPORTED_PHASES],
  supportedQuestionTypes: [...TKA_SUPPORTED_TYPES],
  supportedPlayModes: [...TKA_SUPPORTED_PLAY_MODES],
  defaultPlayMode: 'solo',
  category: 'diagnostik',
  minTier: 'free',
  iconEmoji: '🏔️',
  displayOrder: 7,
  isSandbox: false,
  component: TkaQuestClimbGame,
};
