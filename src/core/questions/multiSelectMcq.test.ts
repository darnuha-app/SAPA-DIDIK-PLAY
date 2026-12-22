import assert from 'node:assert/strict';
import test from 'node:test';
import {buildSdpArchiveBytes, parseSdpArchiveBytes} from '../media/sdpArchive';
import {sanitizeAndValidateAiJson} from './autoSanitizer';
import {
  buildFullAiPrompt,
  DEFAULT_PROMPT_CONFIG,
  getActiveQuestionTypes,
  normalizePromptBuilderConfig,
  PG_KOMPLEKS_PRESET_VALUE,
  PROMPT_CONTRACT_VERSION,
} from './promptBuilder';
import {
  recordToUniversalItem,
  universalItemToRecord,
  validateUniversalItem,
  type PilihanGandaItem,
} from './universalSchema';
import {isMultiSelectMcq} from '../../sdk';
import {
  countSkippedMultiSelectQuestions,
  extractPlayableQuestions,
} from '../../plugins/tug-of-war/engine';
import {
  countSkippedMultiSelectMountainQuestions,
  extractPlayableMountainQuestions,
} from '../../plugins/millionaire-quiz/engine';

test('Kontrak Soal v1.2: accepts valid PG Kompleks kunci_ganda (with or without single kunci) and deduplicates keys', () => {
  const withoutSingleKey = validateUniversalItem(
    {
      id: 'pgk-1',
      tipe: 'pilihan_ganda',
      pertanyaan: 'Pilih SEMUA bilangan prima:',
      opsi: ['2', '4', '5', '9'],
      kunci_ganda: ['2', '5', '2'],
      pembahasan: '2 dan 5 hanya habis dibagi 1 dan dirinya sendiri.',
    },
    1,
  );
  assert.equal(withoutSingleKey.valid, true);
  if (!withoutSingleKey.valid || withoutSingleKey.item.tipe !== 'pilihan_ganda') {
    throw new Error('Expected valid pilihan_ganda item');
  }
  assert.deepEqual(withoutSingleKey.item.kunci_ganda, ['2', '5']);
  assert.equal(withoutSingleKey.item.kunci, '2');
  assert.equal(isMultiSelectMcq(withoutSingleKey.item), true);

  const withSingleKey = validateUniversalItem(
    {
      id: 'pgk-2',
      tipe: 'pilihan_ganda',
      pertanyaan: 'Pilih SEMUA bilangan genap:',
      opsi: ['2', '3', '6', '7'],
      kunci: '6',
      kunci_ganda: ['2', '6'],
    },
    2,
  );
  assert.equal(withSingleKey.valid, true);
  if (!withSingleKey.valid || withSingleKey.item.tipe !== 'pilihan_ganda') {
    throw new Error('Expected valid pilihan_ganda item');
  }
  assert.deepEqual(withSingleKey.item.kunci_ganda, ['2', '6']);
  assert.equal(withSingleKey.item.kunci, '6');
  assert.equal(isMultiSelectMcq(withSingleKey.item), true);
});

test('Kontrak Soal v1.2: rejects invalid kunci_ganda cleanly via Partial Save with friendly Indonesian reasons', () => {
  const payload = JSON.stringify({
    metadata: {
      judul_paket: 'Uji Validasi PG Kompleks',
      jenjang: 'SMP',
      fase: 'D',
      kelas: '7-9',
      mapel: 'Matematika',
      bahasa: 'id-ID',
    },
    soal: [
      {
        id: 'valid-single',
        tipe: 'pilihan_ganda',
        pertanyaan: '2 + 2 = ?',
        opsi: ['3', '4', '5'],
        kunci: '4',
      },
      {
        id: 'invalid-one-key',
        tipe: 'pilihan_ganda',
        pertanyaan: 'Hanya 1 kunci ganda',
        opsi: ['A', 'B', 'C'],
        kunci_ganda: ['A', 'A'],
      },
      {
        id: 'invalid-typo-key',
        tipe: 'pilihan_ganda',
        pertanyaan: 'Kunci ganda typo tidak ada di opsi',
        opsi: ['A', 'B', 'C', 'D'],
        kunci_ganda: ['A', 'Z'],
      },
      {
        id: 'invalid-all-true',
        tipe: 'pilihan_ganda',
        pertanyaan: 'Semua opsi benar tidak boleh',
        opsi: ['A', 'B', 'C'],
        kunci_ganda: ['A', 'B', 'C'],
      },
      {
        id: 'valid-multi',
        tipe: 'pilihan_ganda',
        pertanyaan: 'Pilih 2 jawaban benar',
        opsi: ['A', 'B', 'C', 'D'],
        kunci_ganda: ['A', 'C'],
      },
    ],
  });

  const res = sanitizeAndValidateAiJson(payload);
  assert.equal(res.status, 'partial');
  assert.equal(res.validItems.length, 2);
  assert.equal(res.skippedItems.length, 3);
  assert.match(res.skippedItems[0].reason, /minimal 2/i);
  assert.match(res.skippedItems[1].reason, /tidak cocok persis/i);
  assert.match(res.skippedItems[2].reason, /lebih sedikit dari total opsi/i);
});

test('SDK isMultiSelectMcq distinguishes PG Kompleks from regular single-choice PG and other types', () => {
  const normalMcq: PilihanGandaItem = {
    id: 'pg-normal',
    tipe: 'pilihan_ganda',
    pertanyaan: 'Ibu kota Indonesia?',
    visual_type: 'none',
    visual_content: '',
    audio_type: 'none',
    audio_content: '',
    enable_tts: false,
    pembahasan: '',
    opsi: ['Jakarta', 'Bandung', 'Surabaya'],
    kunci: 'Jakarta',
  };
  const multiMcq: PilihanGandaItem = {
    ...normalMcq,
    id: 'pg-multi',
    kunci_ganda: ['Jakarta', 'Bandung'],
  };

  assert.equal(isMultiSelectMcq(normalMcq), false);
  assert.equal(isMultiSelectMcq(multiMcq), true);
  assert.equal(
    isMultiSelectMcq({tipe: 'boolean', kunci_ganda: ['Benar', 'Salah']}),
    false,
  );
  assert.equal(isMultiSelectMcq(null), false);

  // Also works directly on IndexedDB QuestionItemRecord
  const multiRec = universalItemToRecord(multiMcq, 'pack-1', 1);
  const normalRec = universalItemToRecord(normalMcq, 'pack-1', 2);
  assert.equal(isMultiSelectMcq(multiRec), true);
  assert.equal(isMultiSelectMcq(normalRec), false);
});

test('IndexedDB record conversion and .sdp/.zip export-import preserve kunci_ganda intact', () => {
  const multiItem: PilihanGandaItem = {
    id: 'pgk-roundtrip',
    tipe: 'pilihan_ganda',
    pertanyaan: 'Pilih semua bilangan kelipatan $3$:',
    visual_type: 'emoji',
    visual_content: '🔢',
    audio_type: 'tts',
    audio_content: '',
    enable_tts: true,
    pembahasan: '3 dan 6 habis dibagi 3.',
    opsi: ['2', '3', '5', '6'],
    kunci: '3',
    kunci_ganda: ['3', '6'],
  };

  // IndexedDB round-trip
  const record = universalItemToRecord(multiItem, 'pack-rt', 1);
  assert.deepEqual(record.payload.kunci_ganda, ['3', '6']);
  const restored = recordToUniversalItem(record);
  assert.equal(restored.tipe, 'pilihan_ganda');
  if (restored.tipe === 'pilihan_ganda') {
    assert.deepEqual(restored.kunci_ganda, ['3', '6']);
    assert.equal(restored.kunci, '3');
  }

  // .sdp archive round-trip
  const archiveBytes = buildSdpArchiveBytes({
    metadata: {
      judul_paket: 'Paket TKA Multi-Centang',
      jenjang: 'SMA',
      fase: 'F',
      kelas: '11-12',
      mapel: 'Matematika',
      bahasa: 'id-ID',
    },
    items: [multiItem],
    audioAssets: [],
  });
  const parsed = parseSdpArchiveBytes(archiveBytes);
  assert.equal(parsed.ok, true);
  if (!parsed.ok) throw new Error('Expected .sdp import success');
  assert.equal(parsed.items.length, 1);
  const imported = parsed.items[0];
  assert.equal(imported.tipe, 'pilihan_ganda');
  if (imported.tipe === 'pilihan_ganda') {
    assert.deepEqual(imported.kunci_ganda, ['3', '6']);
    assert.equal(imported.kunci, '3');
    assert.equal(isMultiSelectMcq(imported), true);
  }
});

test('Game 01 (tug_of_war) and Game 03 (millionaire_quiz) safely skip PG Kompleks items without treating them as single-choice MCQ', () => {
  const singleMcq = universalItemToRecord(
    {
      id: 'q-single',
      tipe: 'pilihan_ganda',
      pertanyaan: '5 + 5 = ?',
      visual_type: 'none',
      visual_content: '',
      audio_type: 'none',
      audio_content: '',
      enable_tts: false,
      pembahasan: '',
      opsi: ['8', '10', '12', '14'],
      kunci: '10',
    },
    'pack-mix',
    1,
  );
  const multiMcq = universalItemToRecord(
    {
      id: 'q-multi',
      tipe: 'pilihan_ganda',
      pertanyaan: 'Pilih semua bilangan ganjil:',
      visual_type: 'none',
      visual_content: '',
      audio_type: 'none',
      audio_content: '',
      enable_tts: false,
      pembahasan: '',
      opsi: ['1', '2', '3', '4'],
      kunci: '1',
      kunci_ganda: ['1', '3'],
    },
    'pack-mix',
    2,
  );
  const boolItem = universalItemToRecord(
    {
      id: 'q-bool',
      tipe: 'boolean',
      pertanyaan: 'Bumi berbentuk bulat.',
      visual_type: 'none',
      visual_content: '',
      audio_type: 'none',
      audio_content: '',
      enable_tts: false,
      pembahasan: '',
      label_benar: 'Benar',
      label_salah: 'Salah',
      kunci: 'Benar',
    },
    'pack-mix',
    3,
  );

  // Mixed pack: only single MCQ + boolean playable; PG Kompleks skipped cleanly
  const tugMixed = extractPlayableQuestions([singleMcq, multiMcq, boolItem]);
  assert.deepEqual(
    tugMixed.map((q) => q.id),
    ['q-single', 'q-bool'],
  );
  assert.equal(
    countSkippedMultiSelectQuestions([singleMcq, multiMcq, boolItem]),
    1,
  );

  const mqMixed = extractPlayableMountainQuestions([
    singleMcq,
    multiMcq,
    boolItem,
  ]);
  assert.deepEqual(
    mqMixed.map((q) => q.id),
    ['q-single', 'q-bool'],
  );
  assert.equal(
    countSkippedMultiSelectMountainQuestions([singleMcq, multiMcq, boolItem]),
    1,
  );

  // All-PG-Kompleks pack: 0 playable questions, skippedMultiSelectCount === 1
  assert.equal(extractPlayableQuestions([multiMcq]).length, 0);
  assert.equal(countSkippedMultiSelectQuestions([multiMcq]), 1);
  assert.equal(extractPlayableMountainQuestions([multiMcq]).length, 0);
  assert.equal(countSkippedMultiSelectMountainQuestions([multiMcq]), 1);
});

test('Prompt Builder v1.2 supports PG Kompleks (Multi-Centang TKA) preset while emitting official tipe pilihan_ganda', () => {
  assert.equal(PROMPT_CONTRACT_VERSION, 'v1.2');

  const normalized = normalizePromptBuilderConfig({
    ...DEFAULT_PROMPT_CONFIG,
    fase: 'F',
    jenjang: 'SMA',
    kelas: '11-12',
    tipeSoalPreset: PG_KOMPLEKS_PRESET_VALUE,
  });

  assert.equal(normalized.tipeSoalPreset, PG_KOMPLEKS_PRESET_VALUE);
  assert.equal(normalized.tipeSoal, 'pilihan_ganda');
  assert.deepEqual(getActiveQuestionTypes(normalized), ['pilihan_ganda']);

  const fullPrompt = buildFullAiPrompt(normalized);
  assert.match(fullPrompt, /KONTRAK SOAL v1\.2/);
  assert.match(fullPrompt, /"tipe": "pilihan_ganda"/);
  assert.match(fullPrompt, /"kunci_ganda": \["2", "5"\]/);
  assert.match(fullPrompt, /PG Kompleks/i);
});
