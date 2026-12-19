import assert from 'node:assert/strict';
import {describe, it} from 'node:test';
import {
  deriveSyncBannerState,
  enqueuePackSoftDelete,
  enqueuePackUpsert,
  isEligibleForTeacherCloudSync,
  removeQueueEntry,
  resolvePackSyncConflict,
} from './syncLogic';

describe('Stage 1C-3 Sync Logic & Offline Queue', () => {
  it('only allows user_custom packs into teacher cloud sync queue', () => {
    assert.equal(isEligibleForTeacherCloudSync('user_custom'), true);
    assert.equal(isEligibleForTeacherCloudSync('bundled'), false);
    assert.equal(isEligibleForTeacherCloudSync('library_cached'), false);

    let queue = enqueuePackUpsert([], 'pack-bundled-1', 1000, 'bundled');
    assert.equal(queue.length, 0);

    queue = enqueuePackUpsert(queue, 'lib-official-1', 1000, 'library_cached');
    assert.equal(queue.length, 0);

    queue = enqueuePackUpsert(queue, 'pack-custom-1', 1000, 'user_custom');
    assert.equal(queue.length, 1);
    assert.equal(queue[0]?.action, 'upsert');

    // Coalesces duplicate upserts for the same pack with latest timestamp
    queue = enqueuePackUpsert(queue, 'pack-custom-1', 2500, 'user_custom');
    assert.equal(queue.length, 1);
    assert.equal(queue[0]?.updatedAt, 2500);
  });

  it('replaces pending upsert with soft_delete tombstone and preserves storage paths for cleanup', () => {
    let queue = enqueuePackUpsert([], 'pack-custom-2', 1000, 'user_custom');
    queue = enqueuePackSoftDelete(
      queue,
      'pack-custom-2',
      2000,
      ['teacher-1/pack-custom-2/blob-1.webm'],
      'user_custom',
    );

    assert.equal(queue.length, 1);
    assert.equal(queue[0]?.action, 'soft_delete');
    assert.equal(queue[0]?.updatedAt, 2000);
    assert.deepEqual(queue[0]?.deletedStoragePaths, [
      'teacher-1/pack-custom-2/blob-1.webm',
    ]);

    const cleared = removeQueueEntry(queue, 'pack-custom-2');
    assert.equal(cleared.length, 0);
  });

  it('prevents stale HP cache from overwriting newer Laptop edit (Last-Write Timestamp Guard)', () => {
    // Laptop edited at t=5000 (remote), HP still has stale t=3000 (local) -> must pull_remote
    const decisionLaptopNewer = resolvePackSyncConflict({
      local: {id: 'pack-1', updatedAt: 3000},
      remote: {id: 'pack-1', updatedAt: 5000, deletedAt: null},
    });
    assert.equal(decisionLaptopNewer, 'pull_remote');

    // HP edited offline at t=6000 (local), remote still at t=5000 -> must push_local
    const decisionHpNewer = resolvePackSyncConflict({
      local: {id: 'pack-1', updatedAt: 6000},
      remote: {id: 'pack-1', updatedAt: 5000, deletedAt: null},
    });
    assert.equal(decisionHpNewer, 'push_local');
  });

  it('prevents deleted packs from resurrecting across devices (soft-delete tombstone guard)', () => {
    // Remote was soft-deleted at t=7000 while local HP still has t=4000 -> must delete_local
    const decisionRemoteDeleted = resolvePackSyncConflict({
      local: {id: 'pack-del', updatedAt: 4000},
      remote: {id: 'pack-del', updatedAt: 4000, deletedAt: 7000},
    });
    assert.equal(decisionRemoteDeleted, 'delete_local');

    // Local deleted offline at t=8000 while remote was last edited at t=5000 -> must push_delete
    const decisionLocalDeletedNewer = resolvePackSyncConflict({
      local: null,
      remote: {id: 'pack-del-2', updatedAt: 5000, deletedAt: null},
      pendingLocalDeleteAt: 8000,
    });
    assert.equal(decisionLocalDeletedNewer, 'push_delete');

    // Another device edited at t=9500 AFTER local delete at t=8000 -> newer edit wins
    const decisionRemoteEditedAfterDelete = resolvePackSyncConflict({
      local: null,
      remote: {id: 'pack-del-3', updatedAt: 9500, deletedAt: null},
      pendingLocalDeleteAt: 8000,
    });
    assert.equal(decisionRemoteEditedAfterDelete, 'pull_remote');
  });

  it('derives calm Indonesian sync status banner states cleanly', () => {
    const syncing = deriveSyncBannerState({
      isOnline: true,
      isSyncing: true,
      isCloudConnected: true,
      pendingCount: 2,
      lastError: null,
    });
    assert.equal(syncing.phase, 'syncing');
    assert.equal(syncing.label, 'Sedang Menyinkron');

    const offline = deriveSyncBannerState({
      isOnline: false,
      isSyncing: false,
      isCloudConnected: true,
      pendingCount: 3,
      lastError: null,
    });
    assert.equal(offline.phase, 'waiting_signal');
    assert.equal(offline.label, 'Menunggu Sinyal');
    assert.match(offline.detail, /3 perubahan/);

    const synced = deriveSyncBannerState({
      isOnline: true,
      isSyncing: false,
      isCloudConnected: true,
      pendingCount: 0,
      lastError: null,
    });
    assert.equal(synced.phase, 'synced');
    assert.equal(synced.label, 'Tersinkron');

    const localMode = deriveSyncBannerState({
      isOnline: true,
      isSyncing: false,
      isCloudConnected: false,
      pendingCount: 0,
      lastError: null,
    });
    assert.equal(localMode.phase, 'local_mode');
  });
});
