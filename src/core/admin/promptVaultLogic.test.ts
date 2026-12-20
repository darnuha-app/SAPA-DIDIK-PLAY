import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BUILTIN_SYSTEM_PROMPTS,
  applyPromptSave,
  countPromptMetrics,
  mergePromptVaultWithDefaults,
  removeCustomPrompt,
  resetSystemPromptToDefault,
  type PromptVaultStoredRecord,
} from './promptVaultLogic';

test('built-in system prompts contain all 3 required repo-accurate Master Prompts', () => {
  assert.equal(BUILTIN_SYSTEM_PROMPTS.length, 3);

  const ids = BUILTIN_SYSTEM_PROMPTS.map((p) => p.id);
  assert.deepEqual(ids, [
    'sdk_new_game_plugin',
    'official_question_pack_audio',
    'fast_github_integration',
  ]);

  const sdkPrompt = BUILTIN_SYSTEM_PROMPTS[0].content;
  assert.ok(sdkPrompt.includes('../../sdk'));
  assert.ok(sdkPrompt.includes('GamePluginDefinition'));
  assert.ok(sdkPrompt.includes('GameStagePluginProps'));
  assert.ok(sdkPrompt.includes('MathTextRenderer'));
  assert.ok(sdkPrompt.includes('VisualMediaRenderer'));
  assert.ok(sdkPrompt.includes('AudioSpeakerButton'));
  assert.ok(sdkPrompt.includes('gameSfx'));
  assert.ok(sdkPrompt.includes('GameResultPodium'));
  assert.ok(sdkPrompt.includes('GameConfettiCanvas'));
  assert.ok(sdkPrompt.includes('gameMotion'));
  assert.ok(sdkPrompt.includes('saveSessionScore'));
  assert.ok(sdkPrompt.includes('generateBotDecision'));
  assert.ok(sdkPrompt.includes('createOnlineMatchSession'));
  assert.ok(sdkPrompt.includes('CHILD_SAFE_REACTIONS'));
  assert.ok(sdkPrompt.includes('IFPTeachingStage'));
  assert.ok(sdkPrompt.includes('64×64 CSS px'));

  const packPrompt = BUILTIN_SYSTEM_PROMPTS[1].content;
  assert.ok(packPrompt.includes('pilihan_ganda'));
  assert.ok(packPrompt.includes('media_clue'));
  assert.ok(packPrompt.includes('\\\\frac'));
  assert.ok(packPrompt.includes('fraction-half'));
  assert.ok(packPrompt.includes('500 KB'));

  const integrationPrompt = BUILTIN_SYSTEM_PROMPTS[2].content;
  assert.ok(integrationPrompt.includes('src/plugins/index.ts'));
  assert.ok(integrationPrompt.includes('pluginContractGuard.test.ts'));
});

test('CRUD flow: creates custom prompt, validates inputs, edits system prompt, and resets to repo default', () => {
  let stored: PromptVaultStoredRecord[] = [];

  // 1. Validation rejects short/empty title or body
  const invalid = applyPromptSave(stored, {
    title: 'Hi',
    category: 'custom',
    summary: '',
    content: 'pendek',
  });
  assert.equal(invalid.ok, false);

  // 2. Create custom prompt
  const created = applyPromptSave(
    stored,
    {
      title: 'Prompt Review UX IFP',
      category: 'custom',
      summary: 'Checklist audit UI layar kelas',
      content: 'Periksa seluruh tombol minimal 64x64 px dan kontras anti silau.',
    },
    '2026-12-20T01:00:00.000Z',
  );
  assert.equal(created.ok, true);
  assert.ok(created.saved && created.nextStored);
  assert.equal(created.saved.isSystem, false);
  stored = created.nextStored;

  let merged = mergePromptVaultWithDefaults(stored);
  assert.equal(merged.length, 4);
  assert.equal(merged[3].title, 'Prompt Review UX IFP');

  // 3. Edit a built-in system prompt -> marked isModifiedFromDefault = true
  const edited = applyPromptSave(
    stored,
    {
      id: 'sdk_new_game_plugin',
      title: 'Master Prompt SDK (Versi Kustom Tim)',
      category: 'game_sdk',
      summary: 'Sudah disesuaikan oleh admin',
      content: 'Isi prompt yang telah diedit sementara oleh pemilik aplikasi.',
    },
    '2026-12-20T02:00:00.000Z',
  );
  assert.equal(edited.ok, true);
  stored = edited.nextStored!;

  merged = mergePromptVaultWithDefaults(stored);
  const editedSys = merged.find((p) => p.id === 'sdk_new_game_plugin')!;
  assert.equal(editedSys.isModifiedFromDefault, true);
  assert.equal(editedSys.title, 'Master Prompt SDK (Versi Kustom Tim)');

  // 4. Attempting to delete system prompt is strictly blocked
  const blockedDelete = removeCustomPrompt(stored, 'sdk_new_game_plugin');
  assert.equal(blockedDelete.ok, false);

  // 5. 1-Click Reset ke Bawaan Repo restores exact canonical prompt
  const reset = resetSystemPromptToDefault(stored, 'sdk_new_game_plugin');
  assert.equal(reset.ok, true);
  stored = reset.nextStored!;

  merged = mergePromptVaultWithDefaults(stored);
  const restoredSys = merged.find((p) => p.id === 'sdk_new_game_plugin')!;
  assert.equal(restoredSys.isModifiedFromDefault, false);
  assert.equal(restoredSys.title, BUILTIN_SYSTEM_PROMPTS[0].title);
  assert.equal(restoredSys.content, BUILTIN_SYSTEM_PROMPTS[0].content);

  // 6. Delete custom prompt succeeds cleanly
  const deletedCustom = removeCustomPrompt(stored, created.saved.id);
  assert.equal(deletedCustom.ok, true);
  stored = deletedCustom.nextStored!;

  merged = mergePromptVaultWithDefaults(stored);
  assert.equal(merged.length, 3);
});

test('countPromptMetrics computes characters, words, and lines accurately for long prompts', () => {
  const metrics = countPromptMetrics('Baris satu\nBaris dua dengan tiga kata');
  assert.equal(metrics.lines, 2);
  assert.equal(metrics.words, 7);
  assert.ok(metrics.chars > 20);
});
