import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MAX_AI_TEXT_IMPORT_BYTES,
  MAX_BATCH_IMPORT_FILES,
  buildExistingTitleSet,
  deriveTitleFromFilename,
  processBatchImportFile,
  sliceBatchFilesWithLimit,
  summarizeBatchImportQueue,
  toggleAllSelectableBatchEntries,
  toggleBatchEntrySelection,
  updateBatchEntryTitle,
} from './batchImportLogic';

const VALID_PACK_JSON = JSON.stringify({
  metadata: {
    judul_paket: 'Pecahan Dasar Fase B',
    jenjang: 'SD',
    fase: 'B',
    kelas: 'Kelas 4',
    mapel: 'Matematika',
    bahasa: 'id-ID',
  },
  soal: [
    {
      id: 'q1',
      tipe: 'pilihan_ganda',
      pertanyaan: 'Berapa nilai $\\frac{1}{2} + \\frac{1}{2}$?',
      opsi: ['1', '2', '3', '4'],
      kunci: '1',
      pembahasan: 'Dua setengah menjadi satu utuh.',
    },
    {
      id: 'q2',
      tipe: 'boolean',
      pertanyaan: '1/4 lebih kecil dari 1/2.',
      kunci: 'Benar',
      pembahasan: 'Semakin besar penyebut dengan pembilang sama, nilainya makin kecil.',
    },
  ],
});

const PARTIAL_RAW_ARRAY_TXT = JSON.stringify([
  {
    id: 'a1',
    tipe: 'pilihan_ganda',
    pertanyaan: 'Ibu kota Indonesia adalah...',
    opsi: ['Jakarta', 'Bandung', 'Surabaya', 'Medan'],
    kunci: 'Jakarta',
  },
  {
    id: 'a2',
    tipe: 'pilihan_ganda',
    pertanyaan: 'Soal rusak tanpa kunci cocok',
    opsi: ['A', 'B'],
    kunci: 'Z',
  },
]);

test('deriveTitleFromFilename cleans extensions, underscores, and hyphens gracefully', () => {
  assert.equal(
    deriveTitleFromFilename('latihan_ipa-kelas_4_sd.json'),
    'Latihan Ipa Kelas 4 Sd',
  );
  assert.equal(
    deriveTitleFromFilename('Soal_IPA-SD_Fase-B.md'),
    'Soal IPA SD Fase B',
  );
  assert.equal(deriveTitleFromFilename('   ___.txt'), 'Paket Soal Impor AI');
});

test('sliceBatchFilesWithLimit enforces 50-file cap and produces friendly Indonesian notice', () => {
  const fiftyFiles = Array.from({length: 50}, (_, i) => `file-${i}.json`);
  const within = sliceBatchFilesWithLimit(fiftyFiles);
  assert.equal(within.accepted.length, 50);
  assert.equal(within.skippedOverflowCount, 0);
  assert.equal(within.limitNotice, null);

  const sixtyThreeFiles = Array.from({length: 63}, (_, i) => `file-${i}.json`);
  const capped = sliceBatchFilesWithLimit(sixtyThreeFiles);
  assert.equal(capped.accepted.length, MAX_BATCH_IMPORT_FILES);
  assert.equal(capped.skippedOverflowCount, 13);
  assert.ok(capped.limitNotice?.includes('50'));
  assert.ok(capped.limitNotice?.includes('13'));
});

test('processBatchImportFile handles mixed batch (valid, partial raw array, broken JSON, >2MB, unsupported ext, binary)', () => {
  const existingTitles = buildExistingTitleSet(['Pecahan Dasar Fase B']);

  const validEntry = processBatchImportFile(
    {
      id: 'f1',
      name: 'pecahan.json',
      size: VALID_PACK_JSON.length,
      rawText: VALID_PACK_JSON,
    },
    existingTitles,
  );
  assert.equal(validEntry.status, 'valid');
  assert.equal(validEntry.selected, true);
  assert.equal(validEntry.statusBadgeLabel, '2/2 soal siap');
  assert.equal(validEntry.isDuplicateTitle, true); // non-blocking duplicate warning!
  assert.equal(validEntry.usedFilenameFallbackTitle, false);

  const partialRawArrayEntry = processBatchImportFile(
    {
      id: 'f2',
      name: 'kuis_ips-nusantara_paket1.txt',
      size: PARTIAL_RAW_ARRAY_TXT.length,
      rawText: PARTIAL_RAW_ARRAY_TXT,
    },
    existingTitles,
  );
  assert.equal(partialRawArrayEntry.status, 'partial');
  assert.equal(partialRawArrayEntry.selected, true);
  assert.equal(partialRawArrayEntry.usedFilenameFallbackTitle, true);
  assert.equal(
    partialRawArrayEntry.metadata.judul_paket,
    'Kuis Ips Nusantara Paket1',
  );
  assert.equal(partialRawArrayEntry.validItems.length, 1);
  assert.equal(partialRawArrayEntry.skippedItems.length, 1);
  assert.equal(
    partialRawArrayEntry.statusBadgeLabel,
    '1/2 soal siap (1 dilewati)',
  );
  assert.equal(partialRawArrayEntry.isDuplicateTitle, false);

  const brokenJsonEntry = processBatchImportFile(
    {
      id: 'f3',
      name: 'rusak.md',
      size: 40,
      rawText: 'Halo guru! Ini teks tanpa kurung JSON sama sekali.',
    },
    existingTitles,
  );
  assert.equal(brokenJsonEntry.status, 'failed');
  assert.equal(brokenJsonEntry.selected, false);
  assert.equal(/SyntaxError/i.test(brokenJsonEntry.friendlyMessage), false);
  assert.ok(brokenJsonEntry.repairPrompt && brokenJsonEntry.repairPrompt.length > 20);

  const oversizeEntry = processBatchImportFile(
    {
      id: 'f4',
      name: 'raksasa.json',
      size: MAX_AI_TEXT_IMPORT_BYTES + 1024,
      rawText: '',
    },
    existingTitles,
  );
  assert.equal(oversizeEntry.status, 'failed');
  assert.equal(oversizeEntry.selected, false);
  assert.ok(oversizeEntry.friendlyMessage.includes('2 MB'));

  const binaryEntry = processBatchImportFile(
    {
      id: 'f5',
      name: 'foto_palsu.txt',
      size: 120,
      rawText: 'PNG\u0000\u0001\u0002binary',
    },
    existingTitles,
  );
  assert.equal(binaryEntry.status, 'failed');
  assert.equal(binaryEntry.selected, false);
  assert.ok(binaryEntry.friendlyMessage.toLowerCase().includes('biner'));

  const wrongExtEntry = processBatchImportFile(
    {
      id: 'f6',
      name: 'modul.pdf',
      size: 500,
      rawText: '',
    },
    existingTitles,
  );
  assert.equal(wrongExtEntry.status, 'failed');
  assert.equal(wrongExtEntry.selected, false);

  const queue = [
    validEntry,
    partialRawArrayEntry,
    brokenJsonEntry,
    oversizeEntry,
    binaryEntry,
    wrongExtEntry,
  ];
  const summary = summarizeBatchImportQueue(queue);
  assert.equal(summary.totalFiles, 6);
  assert.equal(summary.validCount, 1);
  assert.equal(summary.partialCount, 1);
  assert.equal(summary.failedCount, 4);
  assert.equal(summary.selectableCount, 2);
  assert.equal(summary.selectedCount, 2);
  assert.equal(summary.totalSelectedItems, 3);
  assert.equal(summary.duplicateSelectedCount, 1);
});

test('editing title refreshes non-blocking duplicate detection and failed entries stay unselectable', () => {
  const existingTitles = buildExistingTitleSet(['Pecahan Dasar Fase B']);
  const validEntry = processBatchImportFile(
    {
      id: 'f1',
      name: 'pecahan.json',
      size: VALID_PACK_JSON.length,
      rawText: VALID_PACK_JSON,
    },
    existingTitles,
  );
  const failedEntry = processBatchImportFile(
    {
      id: 'f2',
      name: 'kosong.json',
      size: 0,
      rawText: '',
    },
    existingTitles,
  );

  let queue = [validEntry, failedEntry];
  assert.equal(queue[0].isDuplicateTitle, true);

  // Rename away from duplicate -> duplicate indicator clears
  queue = updateBatchEntryTitle(
    queue,
    'f1',
    'Pecahan Dasar Fase B (Edisi 2)',
    existingTitles,
  );
  assert.equal(queue[0].isDuplicateTitle, false);

  // Toggling failed entry never selects it
  queue = toggleBatchEntrySelection(queue, 'f2');
  assert.equal(queue[1].selected, false);

  // Deselect all selectable then reselect all selectable
  queue = toggleAllSelectableBatchEntries(queue, false);
  assert.equal(queue[0].selected, false);
  assert.equal(queue[1].selected, false);

  queue = toggleAllSelectableBatchEntries(queue, true);
  assert.equal(queue[0].selected, true);
  assert.equal(queue[1].selected, false);
});
