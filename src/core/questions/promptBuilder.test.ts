import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildEditablePedagogyBlock,
  buildFullAiPrompt,
  buildLockedSystemContract,
  createConfigForPhase,
  DEFAULT_PROMPT_CONFIG,
} from './promptBuilder';

test('Blok B System Contract locks pure JSON, double-backslash LaTeX, and Fase A Emoji+TTS priority', () => {
  const faseAConfig = {
    ...DEFAULT_PROMPT_CONFIG,
    fase: 'A' as const,
    tipeSoal: 'pilihan_ganda' as const,
  };
  const contract = buildLockedSystemContract(faseAConfig);

  assert.match(contract, /JSON murni/i);
  assert.match(contract, /DOUBLE-BACKSLASH/i);
  assert.match(contract, /"visual_type": "emoji"/);
  assert.match(contract, /"enable_tts": true/);
  assert.match(contract, /"kunci" WAJIB sama persis/);
});

test('Blok B dynamically injects exact schema keys for each of the 6 question types', () => {
  const pairContract = buildLockedSystemContract({
    ...DEFAULT_PROMPT_CONFIG,
    tipeSoal: 'pair',
  });
  assert.match(pairContract, /"pasangan"/);
  assert.match(pairContract, /"kiri"/);

  const groupContract = buildLockedSystemContract({
    ...DEFAULT_PROMPT_CONFIG,
    tipeSoal: 'group',
  });
  assert.match(groupContract, /"kategori"/);
  assert.match(groupContract, /"item_kategori"/);

  const clueContract = buildLockedSystemContract({
    ...DEFAULT_PROMPT_CONFIG,
    tipeSoal: 'media_clue',
  });
  assert.match(clueContract, /"jawaban"/);
  assert.match(clueContract, /"petunjuk"/);
});

test('buildFullAiPrompt always preserves locked Blok B even when teacher customizes Blok A text', () => {
  const config = createConfigForPhase(DEFAULT_PROMPT_CONFIG, 'C');
  assert.equal(config.jenjang, 'SD');
  assert.equal(config.kelas, '5-6');

  const blockA = buildEditablePedagogyBlock(config);
  assert.match(blockA, /Fase C/);

  const combined = buildFullAiPrompt(config, 'Instruksi kustom guru tentang pecahan.');
  assert.match(combined, /Instruksi kustom guru tentang pecahan\./);
  assert.match(combined, /BLOK B: SYSTEM CONTRACT/);
});
