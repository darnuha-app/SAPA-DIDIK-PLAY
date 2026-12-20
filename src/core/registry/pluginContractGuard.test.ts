import test from 'node:test';
import assert from 'node:assert/strict';
import {
  gamePluginRegistry,
  resolveDefaultPlayMode,
  resolvePluginPlayModes,
} from './pluginRegistry';
import {PLAY_MODES, type GamePluginDefinition} from './types';
import {QUESTION_TYPES, type EducationPhase} from '../storage/schema';
import {registerAllGamePlugins} from '../../plugins';
import {templateGamePlugin} from '../../plugins/_template';

const VALID_PHASES: readonly EducationPhase[] = ['A', 'B', 'C', 'D', 'E', 'F'];
const VALID_CATEGORIES = ['diagnostik', 'kuis', 'eksplorasi', 'kolaborasi'];
const VALID_SLUG_PATTERN = /^[a-z0-9_][a-z0-9_-]{1,63}$/;

function assertValidPluginContract(
  plugin: GamePluginDefinition,
  label: string,
): void {
  assert.equal(
    typeof plugin.id,
    'string',
    `${label}: id wajib bertipe string`,
  );
  assert.match(
    plugin.id,
    VALID_SLUG_PATTERN,
    `${label}: id "${plugin.id}" harus berupa slug huruf kecil, angka, "_" atau "-" (2-64 karakter)`,
  );

  assert.ok(
    typeof plugin.name === 'string' && plugin.name.trim().length >= 2,
    `${label}: name wajib diisi minimal 2 karakter`,
  );
  assert.ok(
    typeof plugin.description === 'string' &&
      plugin.description.trim().length >= 10,
    `${label}: description wajib diisi minimal 10 karakter`,
  );

  assert.ok(
    Array.isArray(plugin.supportedQuestionTypes) &&
      plugin.supportedQuestionTypes.length >= 1,
    `${label}: wajib mendukung minimal 1 dari 6 tipe soal dasar`,
  );
  for (const qType of plugin.supportedQuestionTypes) {
    assert.ok(
      (QUESTION_TYPES as readonly string[]).includes(qType),
      `${label}: tipe soal "${qType}" tidak termasuk 6 tipe soal resmi SapaDidik`,
    );
  }

  assert.ok(
    Array.isArray(plugin.supportedPhases) && plugin.supportedPhases.length >= 1,
    `${label}: wajib mendukung minimal 1 Fase Kurikulum Merdeka (A-F)`,
  );
  for (const phase of plugin.supportedPhases) {
    assert.ok(
      VALID_PHASES.includes(phase),
      `${label}: fase "${phase}" tidak valid (harus A-F)`,
    );
  }

  assert.ok(
    VALID_CATEGORIES.includes(plugin.category),
    `${label}: category "${plugin.category}" tidak valid`,
  );

  const playModes = resolvePluginPlayModes(plugin);
  assert.ok(
    playModes.length >= 1,
    `${label}: supportedPlayModes harus menghasilkan minimal 1 mode valid`,
  );
  for (const mode of playModes) {
    assert.ok(
      (PLAY_MODES as readonly string[]).includes(mode),
      `${label}: playMode "${mode}" tidak dikenal`,
    );
  }
  const defaultMode = resolveDefaultPlayMode(plugin);
  assert.ok(
    playModes.includes(defaultMode),
    `${label}: defaultPlayMode "${defaultMode}" harus ada di dalam supportedPlayModes`,
  );

  assert.equal(
    typeof plugin.component,
    'function',
    `${label}: component wajib mengekspor komponen React yang valid`,
  );
}

test('Plugin Contract Guard: seluruh plugin terdaftar di Plugin Registry valid dan memiliki game_id unik', () => {
  registerAllGamePlugins();
  const registered = gamePluginRegistry.getAll();

  assert.ok(
    registered.length >= 1,
    'Minimal 1 game produksi wajib terdaftar di gamePluginRegistry',
  );

  const seenIds = new Set<string>();
  for (const plugin of registered) {
    assert.equal(
      seenIds.has(plugin.id),
      false,
      `Duplikasi game_id terdeteksi pada Plugin Registry: "${plugin.id}"`,
    );
    seenIds.add(plugin.id);
    assertValidPluginContract(plugin, `Plugin "${plugin.id}"`);
  }

  // Pastikan Game 01 tetap terdaftar utuh
  assert.ok(
    seenIds.has('tug_of_war'),
    'Game 01 (tug_of_war) wajib tetap terdaftar di Plugin Registry',
  );
});

test('Plugin Contract Guard: folder template (_template) lolos kontrak SDK tetapi TIDAK terdaftar di Game Hub produksi', () => {
  registerAllGamePlugins();

  assertValidPluginContract(templateGamePlugin, 'Template Plugin (_template)');
  assert.equal(
    gamePluginRegistry.getById(templateGamePlugin.id),
    undefined,
    'Template plugin tidak boleh terdaftar di gamePluginRegistry agar tidak memunculkan kartu palsu di Game Hub',
  );
});
