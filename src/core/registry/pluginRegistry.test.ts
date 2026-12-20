import test from 'node:test';
import assert from 'node:assert/strict';
import type React from 'react';
import {
  GamePluginRegistry,
  checkPluginCompatibility,
  pluginSupportsPlayMode,
  resolveDefaultPlayMode,
  resolvePluginPlayModes,
} from './pluginRegistry';
import type {GamePluginDefinition} from './types';
import type {QuestionPackRecord} from '../storage/schema';

const DummyComponent: React.FC = () => null;

const phaseAGame: GamePluginDefinition = {
  id: 'game-fase-a-pair',
  name: 'Pasangkan Bentuk',
  description: 'Uji registrasi game Fase A',
  supportedPhases: ['A', 'B'],
  supportedQuestionTypes: ['pair', 'media_clue'],
  category: 'kuis',
  component: DummyComponent,
};

const smpGame: GamePluginDefinition = {
  id: 'game-fase-d-group',
  name: 'Sortir Konsep',
  description: 'Uji registrasi game Fase D',
  supportedPhases: ['D', 'E'],
  supportedQuestionTypes: ['group', 'boolean'],
  supportedPlayModes: ['solo', 'vs_bot', 'online_match', 'solo'],
  defaultPlayMode: 'vs_bot',
  category: 'eksplorasi',
  component: DummyComponent,
};

const packFaseA: QuestionPackRecord = {
  id: 'pack-a',
  title: 'Bangun Datar',
  level: 'SD',
  phase: 'A',
  subject: 'Matematika',
  schemaVersion: 1,
  source: 'bundled',
  supportedTypes: ['pilihan_ganda', 'pair'],
  itemCount: 5,
  createdAt: 1,
  updatedAt: 1,
};

test('registry registers plugins declaratively and retrieves by ID', () => {
  const registry = new GamePluginRegistry();
  registry.register(phaseAGame);
  registry.register(smpGame);

  assert.equal(registry.getAll().length, 2);
  assert.equal(registry.getById('game-fase-a-pair')?.name, 'Pasangkan Bentuk');
});

test('compatibility engine matches phase and supported question types dynamically', () => {
  const matchA = checkPluginCompatibility(phaseAGame, packFaseA);
  assert.equal(matchA.compatible, true);
  assert.deepEqual(matchA.matchedQuestionTypes, ['pair']);

  const mismatchD = checkPluginCompatibility(smpGame, packFaseA);
  assert.equal(mismatchD.compatible, false);
  assert.equal(mismatchD.matchedPhase, false);
});

test('registry query filters by phase, question type, and playMode without hardcoding', () => {
  const registry = new GamePluginRegistry();
  registry.register(phaseAGame);
  registry.register(smpGame);

  const byPhase = registry.query({phase: 'A'});
  assert.equal(byPhase.length, 1);
  assert.equal(byPhase[0].plugin.id, 'game-fase-a-pair');

  const byType = registry.query({questionType: 'boolean'});
  assert.equal(byType.length, 1);
  assert.equal(byType[0].plugin.id, 'game-fase-d-group');

  const byLocalTeams = registry.query({playMode: 'local_teams'});
  assert.equal(byLocalTeams.length, 1);
  assert.equal(byLocalTeams[0].plugin.id, 'game-fase-a-pair');

  const byVsBot = registry.query({playMode: 'vs_bot'});
  assert.equal(byVsBot.length, 1);
  assert.equal(byVsBot[0].plugin.id, 'game-fase-d-group');
});

test('playMode helpers remain 100% backward-compatible with legacy plugins', () => {
  assert.deepEqual(resolvePluginPlayModes(phaseAGame), ['local_teams']);
  assert.equal(resolveDefaultPlayMode(phaseAGame), 'local_teams');
  assert.equal(pluginSupportsPlayMode(phaseAGame, 'local_teams'), true);
  assert.equal(pluginSupportsPlayMode(phaseAGame, 'solo'), false);

  assert.deepEqual(resolvePluginPlayModes(smpGame), [
    'solo',
    'vs_bot',
    'online_match',
  ]);
  assert.equal(resolveDefaultPlayMode(smpGame), 'vs_bot');
  assert.equal(pluginSupportsPlayMode(smpGame, 'online_match'), true);
});
