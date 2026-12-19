import type {PackSource} from '../storage/schema';

export type SyncQueueAction = 'upsert' | 'soft_delete';

export interface SyncQueueEntry {
  packId: string;
  action: SyncQueueAction;
  updatedAt: number;
  deletedStoragePaths?: string[];
  attempts: number;
  lastError?: string;
}

export type SyncBannerPhase =
  | 'synced'
  | 'waiting_signal'
  | 'syncing'
  | 'error'
  | 'local_mode';

export interface SyncConflictComparable {
  id: string;
  updatedAt: number;
  deletedAt?: number | null;
}

export type SyncConflictResolution =
  | 'push_local'
  | 'pull_remote'
  | 'push_delete'
  | 'delete_local'
  | 'in_sync';

/**
 * Only user_custom packs are ever queued for teacher cloud sync.
 * Bundled curriculum packs and read-only library_cached packs are NEVER uploaded to teacher cloud.
 */
export function isEligibleForTeacherCloudSync(source: PackSource): boolean {
  return source === 'user_custom';
}

/**
 * Adds or coalesces an upsert entry in the offline sync queue.
 * Never queues non-user_custom packs.
 */
export function enqueuePackUpsert(
  queue: readonly SyncQueueEntry[],
  packId: string,
  updatedAt: number,
  source: PackSource = 'user_custom',
): SyncQueueEntry[] {
  if (!isEligibleForTeacherCloudSync(source)) {
    return [...queue];
  }

  const filtered = queue.filter((entry) => entry.packId !== packId);
  return [
    ...filtered,
    {
      packId,
      action: 'upsert',
      updatedAt,
      attempts: 0,
    },
  ];
}

/**
 * Adds a soft-delete tombstone to the offline sync queue, replacing any prior pending upsert
 * so a pack deleted while offline NEVER resurrects when the device reconnects.
 */
export function enqueuePackSoftDelete(
  queue: readonly SyncQueueEntry[],
  packId: string,
  deletedAt: number,
  deletedStoragePaths: string[] = [],
  source: PackSource = 'user_custom',
): SyncQueueEntry[] {
  if (!isEligibleForTeacherCloudSync(source)) {
    return [...queue];
  }

  const existing = queue.find((entry) => entry.packId === packId);
  const mergedPaths = Array.from(
    new Set([...(existing?.deletedStoragePaths ?? []), ...deletedStoragePaths]),
  );
  const filtered = queue.filter((entry) => entry.packId !== packId);

  return [
    ...filtered,
    {
      packId,
      action: 'soft_delete',
      updatedAt: deletedAt,
      deletedStoragePaths: mergedPaths,
      attempts: 0,
    },
  ];
}

export function removeQueueEntry(
  queue: readonly SyncQueueEntry[],
  packId: string,
): SyncQueueEntry[] {
  return queue.filter((entry) => entry.packId !== packId);
}

/**
 * Deterministic Last-Write / Timestamp Guard conflict resolver:
 * - Compares updatedAt / deletedAt timestamps between local device (HP/Laptop) and cloud server
 * - Ensures newer edits on Laptop are NEVER overwritten by stale cache on HP
 * - Ensures soft-deleted packs stay deleted across devices unless explicitly superseded by a newer edit
 */
export function resolvePackSyncConflict(params: {
  local?: SyncConflictComparable | null;
  remote?: SyncConflictComparable | null;
  pendingLocalDeleteAt?: number | null;
}): SyncConflictResolution {
  const {local, remote, pendingLocalDeleteAt} = params;

  // Case 1: Local device has an unsynced soft-delete tombstone
  if (pendingLocalDeleteAt && pendingLocalDeleteAt > 0) {
    if (!remote) {
      return 'push_delete';
    }
    const remoteVersionTs = Math.max(remote.updatedAt, remote.deletedAt ?? 0);
    if (remote.deletedAt && remote.deletedAt > 0) {
      return 'in_sync';
    }
    // If another device edited AFTER local delete, pull the newer version; otherwise push soft-delete
    return remoteVersionTs > pendingLocalDeleteAt
      ? 'pull_remote'
      : 'push_delete';
  }

  // Case 2: Only exists locally -> push up to cloud
  if (local && !remote) {
    return 'push_local';
  }

  // Case 3: Only exists on remote
  if (!local && remote) {
    return remote.deletedAt ? 'in_sync' : 'pull_remote';
  }

  // Case 4: Exists on both local and remote
  if (local && remote) {
    if (remote.deletedAt && remote.deletedAt >= local.updatedAt) {
      return 'delete_local';
    }
    if (remote.updatedAt > local.updatedAt) {
      return 'pull_remote';
    }
    if (local.updatedAt > remote.updatedAt) {
      return 'push_local';
    }
    return 'in_sync';
  }

  return 'in_sync';
}

export function deriveSyncBannerState(params: {
  isOnline: boolean;
  isSyncing: boolean;
  isCloudConnected: boolean;
  pendingCount: number;
  lastError: string | null;
}): {
  phase: SyncBannerPhase;
  label: string;
  detail: string;
} {
  if (params.isSyncing) {
    return {
      phase: 'syncing',
      label: 'Sedang Menyinkron',
      detail: 'Menyelaraskan paket soal dan audio kustom Anda dengan cloud...',
    };
  }

  if (!params.isOnline) {
    return {
      phase: 'waiting_signal',
      label: 'Menunggu Sinyal',
      detail:
        params.pendingCount > 0
          ? `${params.pendingCount} perubahan tersimpan aman di perangkat dan akan tersinkron otomatis saat daring.`
          : 'Mode offline aktif. Semua perubahan lokal tetap aman dan akan disinkronkan saat online.',
    };
  }

  if (!params.isCloudConnected) {
    return {
      phase: 'local_mode',
      label:
        params.pendingCount > 0
          ? `Antrean Lokal (${params.pendingCount})`
          : 'Tersimpan Lokal',
      detail:
        'Masuk akun guru (Supabase aktif) untuk menyinkronkan paket kustom lintas HP, Laptop, dan IFP.',
    };
  }

  if (params.lastError) {
    return {
      phase: 'error',
      label: 'Sinkronisasi Tertunda',
      detail: params.lastError,
    };
  }

  if (params.pendingCount > 0) {
    return {
      phase: 'waiting_signal',
      label: `Menunggu Sinkron (${params.pendingCount})`,
      detail:
        'Ada perubahan baru yang siap diunggah ke cloud secara otomatis.',
    };
  }

  return {
    phase: 'synced',
    label: 'Tersinkron',
    detail:
      'Semua paket kustom dan audio Anda selaras lintas perangkat (HP, Laptop, dan IFP).',
  };
}
