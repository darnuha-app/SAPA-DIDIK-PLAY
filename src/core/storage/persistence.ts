export interface PersistentStorageStatus {
  supported: boolean;
  persisted: boolean;
  status: 'granted' | 'denied_or_best_effort' | 'unsupported';
  usageBytes: number | null;
  quotaBytes: number | null;
}

/**
 * Gracefully requests Persistent Storage permission from the browser.
 * Never throws or surfaces intrusive errors on unsupported/low-RAM devices.
 */
export async function requestPersistentStorage(): Promise<PersistentStorageStatus> {
  if (typeof navigator === 'undefined' || !navigator.storage) {
    return {
      supported: false,
      persisted: false,
      status: 'unsupported',
      usageBytes: null,
      quotaBytes: null,
    };
  }

  let persisted = false;
  let supported = false;

  try {
    if (typeof navigator.storage.persisted === 'function') {
      supported = true;
      persisted = await navigator.storage.persisted();
    }
    if (!persisted && typeof navigator.storage.persist === 'function') {
      supported = true;
      persisted = await navigator.storage.persist();
    }
  } catch {
    persisted = false;
  }

  let usageBytes: number | null = null;
  let quotaBytes: number | null = null;

  try {
    if (typeof navigator.storage.estimate === 'function') {
      const estimate = await navigator.storage.estimate();
      usageBytes = typeof estimate.usage === 'number' ? estimate.usage : null;
      quotaBytes = typeof estimate.quota === 'number' ? estimate.quota : null;
    }
  } catch {
    usageBytes = null;
    quotaBytes = null;
  }

  return {
    supported,
    persisted,
    status: !supported
      ? 'unsupported'
      : persisted
        ? 'granted'
        : 'denied_or_best_effort',
    usageBytes,
    quotaBytes,
  };
}

export function formatStorageBytes(bytes: number | null): string {
  if (bytes === null || Number.isNaN(bytes)) {
    return 'Tidak tersedia';
  }
  if (bytes < 1024) {
    return `${bytes} B`;
  }
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  }
  if (bytes < 1024 * 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}
