import type {GamePluginDefinition} from '../../core/registry/types';
import {QUESTION_TYPES} from '../../core/storage/schema';
import {ErgonomicSandboxPlugin} from './ErgonomicSandboxPlugin';

/**
 * Declarative Plugin Definition for the Stage 1A Ergonomic & Storage Sandbox.
 * Plugs into the Core Layer strictly via GamePluginRegistry without modifying Core code.
 */
export const ergonomicSandboxPlugin: GamePluginDefinition = {
  id: 'ergonomic-storage-sandbox',
  name: 'Papan Uji Sentuh & Media Kelas',
  description:
    'Ruang uji tampilan soal berumus, gambar edukasi, audio suara, dan kenyamanan tombol sentuh besar bagi siswa SD di papan tulis kelas.',
  supportedPhases: ['A', 'B', 'C', 'D', 'E', 'F'],
  supportedQuestionTypes: [...QUESTION_TYPES],
  category: 'diagnostik',
  minTier: 'free',
  iconEmoji: '🧩',
  displayOrder: 10,
  isSandbox: true,
  component: ErgonomicSandboxPlugin,
};
