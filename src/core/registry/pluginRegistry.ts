import {
  PHASE_LABELS,
  QUESTION_TYPE_LABELS,
  type QuestionPackRecord,
  type QuestionType,
} from '../storage/schema';
import type {
  GamePluginDefinition,
  PluginCompatibilityResult,
  PluginFilterCriteria,
} from './types';

export function checkPluginCompatibility(
  plugin: GamePluginDefinition,
  pack: QuestionPackRecord | null,
): PluginCompatibilityResult {
  if (!pack) {
    return {
      plugin,
      compatible: true,
      matchedPhase: true,
      matchedQuestionTypes: [...plugin.supportedQuestionTypes],
      reason: 'Siap dijalankan (belum ada paket soal dipilih)',
    };
  }

  const matchedPhase = plugin.supportedPhases.includes(pack.phase);
  const matchedQuestionTypes = pack.supportedTypes.filter((type) =>
    plugin.supportedQuestionTypes.includes(type),
  );
  const compatible = matchedPhase && matchedQuestionTypes.length > 0;

  if (compatible) {
    const typeNames = matchedQuestionTypes
      .map((t) => QUESTION_TYPE_LABELS[t])
      .join(', ');
    return {
      plugin,
      compatible: true,
      matchedPhase: true,
      matchedQuestionTypes,
      reason: `Cocok untuk ${PHASE_LABELS[pack.phase]} (${typeNames})`,
    };
  }

  if (!matchedPhase) {
    return {
      plugin,
      compatible: false,
      matchedPhase: false,
      matchedQuestionTypes,
      reason: `Tidak mendukung Fase ${pack.phase}`,
    };
  }

  return {
    plugin,
    compatible: false,
    matchedPhase: true,
    matchedQuestionTypes: [],
    reason: 'Tipe soal paket belum didukung modul ini',
  };
}

export function filterPluginsByCriteria(
  plugins: readonly GamePluginDefinition[],
  criteria: PluginFilterCriteria,
): PluginCompatibilityResult[] {
  return plugins
    .filter((plugin) => {
      if (
        criteria.phase &&
        criteria.phase !== 'ALL' &&
        !plugin.supportedPhases.includes(criteria.phase)
      ) {
        return false;
      }
      if (
        criteria.questionType &&
        criteria.questionType !== 'ALL' &&
        !plugin.supportedQuestionTypes.includes(criteria.questionType)
      ) {
        return false;
      }
      return true;
    })
    .map((plugin) => checkPluginCompatibility(plugin, criteria.pack ?? null));
}

export class GamePluginRegistry {
  private readonly plugins = new Map<string, GamePluginDefinition>();

  register(plugin: GamePluginDefinition): void {
    if (!plugin.id.trim()) {
      throw new Error('Plugin ID wajib diisi saat registrasi.');
    }
    if (plugin.supportedPhases.length === 0) {
      throw new Error(`Plugin "${plugin.id}" wajib mendaftarkan minimal 1 Fase.`);
    }
    if (plugin.supportedQuestionTypes.length === 0) {
      throw new Error(
        `Plugin "${plugin.id}" wajib mendaftarkan minimal 1 tipe soal.`,
      );
    }
    this.plugins.set(plugin.id, plugin);
  }

  unregister(pluginId: string): boolean {
    return this.plugins.delete(pluginId);
  }

  getById(pluginId: string): GamePluginDefinition | undefined {
    return this.plugins.get(pluginId);
  }

  getAll(): GamePluginDefinition[] {
    return Array.from(this.plugins.values());
  }

  query(criteria: PluginFilterCriteria): PluginCompatibilityResult[] {
    return filterPluginsByCriteria(this.getAll(), criteria);
  }

  clear(): void {
    this.plugins.clear();
  }
}

export const gamePluginRegistry = new GamePluginRegistry();
