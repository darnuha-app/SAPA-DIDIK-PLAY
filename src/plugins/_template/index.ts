import type {GamePluginDefinition} from '../../sdk';
import {TEMPLATE_GAME_ID, TemplateGame} from './TemplateGame';

/**
 * Reference Template Plugin Definition (NOT registered in `src/plugins/index.ts`).
 *
 * Cara memakai untuk tim pengembang game #2 s/d #20+:
 * 1. Salin folder `src/plugins/_template/` menjadi `src/plugins/<nama-game-baru>/`.
 * 2. Ganti `id`, `name`, `description`, `supportedPhases`, `supportedQuestionTypes`, dan mekanik game.
 * 3. Impor seluruh utilitas inti hanya dari `../../sdk`.
 * 4. Daftarkan 1 baris di `src/plugins/index.ts`, lalu jalankan `pluginContractGuard.test.ts`.
 */
export const templateGamePlugin: GamePluginDefinition = {
  id: TEMPLATE_GAME_ID,
  name: 'Template Game SapaDidik',
  description:
    'Contoh modul starter resmi yang memakai SapaDidik Game SDK (tidak didaftarkan di katalog rilis).',
  supportedPhases: ['A', 'B', 'C', 'D', 'E', 'F'],
  supportedQuestionTypes: ['pilihan_ganda', 'boolean'],
  supportedPlayModes: ['solo', 'vs_bot'],
  defaultPlayMode: 'solo',
  category: 'kuis',
  minTier: 'free',
  iconEmoji: '🧩',
  displayOrder: 999,
  isSandbox: true,
  component: TemplateGame,
};
