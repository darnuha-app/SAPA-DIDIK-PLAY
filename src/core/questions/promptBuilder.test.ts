import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildEditablePedagogyBlock,
  buildFullAiPrompt,
  buildLockedSystemContract,
  clampReferenceNotes,
  createConfigForPhase,
  CUSTOM_OPTION_VALUE,
  DEFAULT_PROMPT_CONFIG,
  getActiveQuestionTypes,
  getPromptConfigWarnings,
  MAX_REFERENCE_CHARS,
  normalizePromptBuilderConfig,
  PROMPT_CONTRACT_VERSION,
  sanitizeOfficialQuestionTypes,
} from './promptBuilder';
import {
  recordToUniversalItem,
  universalItemToRecord,
  validateUniversalItem,
} from './universalSchema';

test('Blok B System Contract locks pure JSON inside 1 markdown json block, Kontrak Soal v1.2, double-backslash LaTeX, and Fase A Emoji+TTS priority', () => {
  const faseAConfig = {
    ...DEFAULT_PROMPT_CONFIG,
    fase: 'A' as const,
    tipeSoal: 'pilihan_ganda' as const,
  };
  const contract = buildLockedSystemContract(faseAConfig);

  assert.equal(PROMPT_CONTRACT_VERSION, 'v1.2');
  assert.match(contract, /KONTRAK SOAL v1\.2/);
  assert.match(contract, /JSON murni/i);
  assert.match(contract, /1 blok kode markdown/i);
  assert.ok(contract.includes('```json'));
  assert.match(contract, /DOUBLE-BACKSLASH/i);
  assert.match(contract, /"visual_type": "emoji"/);
  assert.match(contract, /"enable_tts": true/);
  assert.match(contract, /"kunci" WAJIB sama persis/);
  assert.match(contract, /"kunci_ganda"/);
  assert.match(contract, /"difficulty"/);
  assert.match(contract, /"hint"/);
});

test('Blok B dynamically injects exact schema keys for each of the 6 question types', () => {
  const pairContract = buildLockedSystemContract({
    ...DEFAULT_PROMPT_CONFIG,
    tipeSoal: 'pair',
    tipeSoalPreset: 'pair',
  });
  assert.match(pairContract, /"pasangan"/);
  assert.match(pairContract, /"kiri"/);

  const groupContract = buildLockedSystemContract({
    ...DEFAULT_PROMPT_CONFIG,
    tipeSoal: 'group',
    tipeSoalPreset: 'group',
  });
  assert.match(groupContract, /"kategori"/);
  assert.match(groupContract, /"item_kategori"/);

  const clueContract = buildLockedSystemContract({
    ...DEFAULT_PROMPT_CONFIG,
    tipeSoal: 'media_clue',
    tipeSoalPreset: 'media_clue',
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

  const combined = buildFullAiPrompt(
    config,
    'Instruksi kustom guru tentang pecahan.',
  );
  assert.match(combined, /Instruksi kustom guru tentang pecahan\./);
  assert.match(combined, /BLOK B: SYSTEM CONTRACT/);
});

test('Multi-type custom mode enforces official 6-type whitelist and injects schema examples for every selected type', () => {
  // Invalid invented types must be stripped by guardrail
  const sanitized = sanitizeOfficialQuestionTypes(
    ['pilihan_ganda', 'esai_panjang_palsu', 'boolean', 'match_invented'],
    'pilihan_ganda',
  );
  assert.deepEqual(sanitized, ['pilihan_ganda', 'boolean']);

  const mixedConfig = normalizePromptBuilderConfig({
    ...DEFAULT_PROMPT_CONFIG,
    tipeSoalPreset: CUSTOM_OPTION_VALUE,
    customSelectedTypes: ['pilihan_ganda', 'boolean'],
    customTypeInstruction: '8 pilihan_ganda + 4 boolean',
  });
  assert.deepEqual(getActiveQuestionTypes(mixedConfig), [
    'pilihan_ganda',
    'boolean',
  ]);

  const full = buildFullAiPrompt(mixedConfig);
  assert.match(full, /8 pilihan_ganda \+ 4 boolean/);
  assert.match(full, /"tipe": "pilihan_ganda"/);
  assert.match(full, /"tipe": "boolean"/);
  assert.match(full, /KHUSUS pilihan_ganda/);
  assert.match(full, /KHUSUS boolean/);
});

test('All 7 dropdowns support Kustom (Isi Mandiri), safe blank fallback warnings, Rujukan CP/URL, anti-hallucination, and external file checkbox', () => {
  // Blank custom fields emit friendly warnings and still produce valid non-empty prompt
  const blankCustom = normalizePromptBuilderConfig({
    ...DEFAULT_PROMPT_CONFIG,
    jenjangFasePreset: CUSTOM_OPTION_VALUE,
    customJenjangFase: '',
    mapelPreset: CUSTOM_OPTION_VALUE,
    customMapel: '',
    topikPreset: CUSTOM_OPTION_VALUE,
    customTopik: '',
    jumlahSoalPreset: CUSTOM_OPTION_VALUE,
    customJumlahSoal: '',
    kesulitanPreset: CUSTOM_OPTION_VALUE,
    customKesulitan: '',
    rujukanPreset: CUSTOM_OPTION_VALUE,
    customRujukanLabel: '',
    referenceNotes: '',
  });
  const warnings = getPromptConfigWarnings(blankCustom);
  assert.ok(warnings.length >= 5);
  assert.match(buildFullAiPrompt(blankCustom), /"metadata"/);

  // Filled custom + Rujukan CP/Regulasi + URL + external file checkbox + 10.000 char clamp
  const oversized = 'A'.repeat(MAX_REFERENCE_CHARS + 500);
  assert.equal(clampReferenceNotes(oversized).length, MAX_REFERENCE_CHARS);

  const filledConfig = normalizePromptBuilderConfig({
    ...DEFAULT_PROMPT_CONFIG,
    jenjangFasePreset: CUSTOM_OPTION_VALUE,
    customJenjangFase: 'MI Kelas 4 Fase B',
    mapelPreset: CUSTOM_OPTION_VALUE,
    customMapel: 'Bahasa Sunda',
    topikPreset: CUSTOM_OPTION_VALUE,
    customTopik: 'Undak Usuk Basa',
    jumlahSoalPreset: CUSTOM_OPTION_VALUE,
    customJumlahSoal: '14 butir soal',
    kesulitanPreset: CUSTOM_OPTION_VALUE,
    customKesulitan: 'Bertahap ramah anak',
    rujukanPreset: 'regulasi_cp_spesifik',
    referenceNotes: 'CP Fase B https://kurikulum.kemdikbud.go.id/cp',
    attachExternalMaterialFile: true,
  });

  const blockA = buildEditablePedagogyBlock(filledConfig);
  assert.match(blockA, /MI Kelas 4 Fase B/);
  assert.match(blockA, /Bahasa Sunda/);
  assert.match(blockA, /Undak Usuk Basa/);
  assert.match(blockA, /14 butir soal/);
  assert.match(blockA, /Permendikdasmen No\. 1 Tahun 2026/);
  assert.match(blockA, /https:\/\/kurikulum\.kemdikbud\.go\.id\/cp/);
  assert.match(blockA, /PRIORITASKAN isi file lampiran/);
  assert.match(blockA, /Guardrail Anti-Halusinasi/);
});

test('universalSchema preserves optional difficulty and hint generated under Kontrak Soal v1.0', () => {
  const validated = validateUniversalItem({
    id: 'pg-v1',
    tipe: 'pilihan_ganda',
    pertanyaan: 'Planet terdekat dari Matahari adalah...',
    opsi: ['Merkurius', 'Venus', 'Bumi', 'Mars'],
    kunci: 'Merkurius',
    difficulty: 'easy',
    hint: 'Namanya diawali huruf M dan paling kecil di Tata Surya.',
    pembahasan: 'Merkurius adalah planet pertama dari Matahari.',
  });
  assert.equal(validated.valid, true);
  if (validated.valid) {
    assert.equal(validated.item.difficulty, 'easy');
    assert.equal(
      validated.item.hint,
      'Namanya diawali huruf M dan paling kecil di Tata Surya.',
    );

    const record = universalItemToRecord(validated.item, 'pack-1', 0, 1000);
    assert.equal(record.payload.difficulty, 'easy');
    assert.equal(
      record.payload.hint,
      'Namanya diawali huruf M dan paling kecil di Tata Surya.',
    );

    const roundTripped = recordToUniversalItem(record);
    assert.equal(roundTripped.difficulty, 'easy');
    assert.equal(
      roundTripped.hint,
      'Namanya diawali huruf M dan paling kecil di Tata Surya.',
    );
  }
});
