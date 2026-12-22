import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AI_TEXT_ONLY_ACCEPT,
  BANK_SOAL_UNIFIED_ACCEPT,
  classifyImportFileExtension,
  computeClampedTooltipPosition,
  getFileExtensionLower,
  hasDraggedFiles,
  partitionUnifiedImportFiles,
} from './importFileDispatcher';

test('accept attributes exclude application/octet-stream and keep clean extensions only', () => {
  assert.equal(BANK_SOAL_UNIFIED_ACCEPT, '.json,.txt,.md,.sdp,.zip');
  assert.equal(AI_TEXT_ONLY_ACCEPT, '.json,.txt,.md');
  assert.equal(
    BANK_SOAL_UNIFIED_ACCEPT.includes('application/octet-stream'),
    false,
  );
  assert.equal(
    AI_TEXT_ONLY_ACCEPT.includes('application/octet-stream'),
    false,
  );
});

test('classifyImportFileExtension separates .sdp/.zip, .json/.txt/.md, and unsupported files', () => {
  assert.equal(getFileExtensionLower('Materi_Kelas_4.SDP'), '.sdp');
  assert.equal(getFileExtensionLower('C:\\folder\\backup.json.zip'), '.zip');
  assert.equal(getFileExtensionLower('README'), '');

  assert.equal(classifyImportFileExtension('paket_ipa.sdp'), 'archive');
  assert.equal(classifyImportFileExtension('arsip.ZIP'), 'archive');
  assert.equal(classifyImportFileExtension('soal_mat.json'), 'text');
  assert.equal(classifyImportFileExtension('kisi.TXT'), 'text');
  assert.equal(classifyImportFileExtension('ringkasan.md'), 'text');

  assert.equal(classifyImportFileExtension('setup.exe'), 'unsupported');
  assert.equal(classifyImportFileExtension('dokumen.pdf'), 'unsupported');
  assert.equal(classifyImportFileExtension('gambar.jpg'), 'unsupported');
  assert.equal(classifyImportFileExtension('tanpa_ekstensi'), 'unsupported');
});

test('partitionUnifiedImportFiles routes mixed files cleanly without dropping valid files', () => {
  const mixed = [
    {name: 'paket_1.sdp'},
    {name: 'bank_2.ZIP'},
    {name: 'soal_a.json'},
    {name: 'soal_b.txt'},
    {name: 'soal_c.md'},
    {name: 'installer.exe'},
    {name: 'silabus.pdf'},
  ];

  const partitioned = partitionUnifiedImportFiles(mixed);
  assert.deepEqual(
    partitioned.archiveFiles.map((f) => f.name),
    ['paket_1.sdp', 'bank_2.ZIP'],
  );
  assert.deepEqual(
    partitioned.textFiles.map((f) => f.name),
    ['soal_a.json', 'soal_b.txt', 'soal_c.md'],
  );
  assert.deepEqual(
    partitioned.rejectedFiles.map((f) => f.name),
    ['installer.exe', 'silabus.pdf'],
  );
  assert.ok(
    partitioned.unsupportedMessage?.includes('Format file tidak didukung'),
  );
  assert.ok(partitioned.unsupportedMessage?.includes('installer.exe'));
});

test('hasDraggedFiles detects real OS Files and ignores internal text/DOM drags', () => {
  assert.equal(hasDraggedFiles({types: ['Files']}), true);
  assert.equal(hasDraggedFiles({types: ['text/plain', 'text/html']}), false);
  assert.equal(hasDraggedFiles({types: []}), false);
  assert.equal(hasDraggedFiles(null), false);
});

test('computeClampedTooltipPosition clamps horizontally near right edge and flips below near top', () => {
  const rightEdge = computeClampedTooltipPosition(
    {top: 240, left: 1245, width: 32, height: 32},
    {width: 1280, height: 720},
    {width: 120, height: 32},
  );
  assert.equal(rightEdge.placement, 'top');
  assert.ok(rightEdge.left + 120 <= 1280 - 8);

  const nearTop = computeClampedTooltipPosition(
    {top: 10, left: 600, width: 32, height: 32},
    {width: 1280, height: 720},
    {width: 120, height: 32},
  );
  assert.equal(nearTop.placement, 'bottom');
  assert.equal(nearTop.top, 50);
});
