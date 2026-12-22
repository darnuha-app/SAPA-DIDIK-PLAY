import test from 'node:test';
import assert from 'node:assert/strict';
import {
  executeSequentialBatchCuration,
  getBatchVisibilityActionLabel,
  getBatchVisibilityConfirmMessage,
  pruneSelectedPackIds,
  togglePackSelection,
  toggleSelectAllVisiblePacks,
} from './batchCurationLogic';

const SAMPLE_PACKS = [
  {id: 'p1', title: 'Pecahan Kelas 4'},
  {id: 'p2', title: 'Fotosintesis IPAS'},
  {id: 'p3', title: 'Tajwid Dasar'},
  {id: 'p4', title: 'Sejarah Kemerdekaan'},
];

test('selection helpers toggle individual packs, select-all visible, and prune hidden IDs', () => {
  let selected = togglePackSelection([], 'p1');
  assert.deepEqual(selected, ['p1']);

  selected = togglePackSelection(selected, 'p3');
  assert.deepEqual(selected, ['p1', 'p3']);

  selected = togglePackSelection(selected, 'p1');
  assert.deepEqual(selected, ['p3']);

  // Select all visible
  selected = toggleSelectAllVisiblePacks(selected, SAMPLE_PACKS);
  assert.deepEqual(selected, ['p1', 'p2', 'p3', 'p4']);

  // Clicking select-all again clears all
  selected = toggleSelectAllVisiblePacks(selected, SAMPLE_PACKS);
  assert.deepEqual(selected, []);

  // Prune removes packs no longer in filtered list
  const pruned = pruneSelectedPackIds(['p1', 'p2', 'p4'], [SAMPLE_PACKS[0], SAMPLE_PACKS[2]]);
  assert.deepEqual(pruned, ['p1']);
});

test('executeSequentialBatchCuration reports exact progress and honest partial failure when network drops mid-batch', async () => {
  const progressLog: Array<{completed: number; total: number}> = [];

  const summary = await executeSequentialBatchCuration({
    packs: SAMPLE_PACKS,
    targetVisibility: 'official',
    updateOne: async (pack) => {
      if (pack.id === 'p2') {
        return {ok: false, error: 'Akses ditolak sementara.'};
      }
      if (pack.id === 'p4') {
        throw new Error('Koneksi internet terputus.');
      }
      return {ok: true};
    },
    onProgress: (p) => progressLog.push({completed: p.completed, total: p.total}),
  });

  assert.equal(summary.action, 'official');
  assert.equal(summary.total, 4);
  assert.equal(summary.succeededCount, 2);
  assert.equal(summary.failedCount, 2);
  assert.deepEqual(summary.succeededIds, ['p1', 'p3']);
  assert.equal(summary.failures.length, 2);
  assert.equal(summary.failures[0].packId, 'p2');
  assert.equal(summary.failures[0].reason, 'Akses ditolak sementara.');
  assert.equal(summary.failures[1].packId, 'p4');
  assert.equal(summary.failures[1].reason, 'Koneksi internet terputus.');
  assert.equal(summary.summaryText, 'Terbitkan Resmi: 2 berhasil, 2 gagal.');
  assert.equal(progressLog[progressLog.length - 1].completed, 4);
});

test('executeSequentialBatchCuration produces clean all-success summary and confirmation copy for all 3 actions', async () => {
  const summary = await executeSequentialBatchCuration({
    packs: SAMPLE_PACKS.slice(0, 2),
    targetVisibility: 'community_curated',
    updateOne: async () => ({ok: true}),
  });

  assert.equal(summary.succeededCount, 2);
  assert.equal(summary.failedCount, 0);
  assert.equal(
    summary.summaryText,
    'Terbitkan Kurasi: 2 dari 2 paket berhasil diperbarui.',
  );
  assert.equal(getBatchVisibilityActionLabel('private'), 'Tarik ke Pribadi');
  assert.ok(
    getBatchVisibilityConfirmMessage('private', 3).includes('3 paket terpilih'),
  );
});
