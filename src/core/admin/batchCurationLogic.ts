import type {PackVisibility} from '../storage/schema';

export type BatchCurationVisibility = PackVisibility;

export interface BatchCurationPackRef {
  id: string;
  title: string;
}

export interface BatchCurationFailureItem {
  packId: string;
  title: string;
  reason: string;
}

export interface BatchCurationProgress {
  completed: number;
  total: number;
  currentTitle: string;
}

export interface BatchCurationSummary {
  action: BatchCurationVisibility;
  total: number;
  succeededCount: number;
  failedCount: number;
  succeededIds: string[];
  failures: BatchCurationFailureItem[];
  summaryText: string;
}

export function getBatchVisibilityActionLabel(
  action: BatchCurationVisibility,
): string {
  if (action === 'official') return 'Terbitkan Resmi';
  if (action === 'community_curated') return 'Terbitkan Kurasi';
  return 'Tarik ke Pribadi';
}

export function getBatchVisibilityConfirmMessage(
  action: BatchCurationVisibility,
  count: number,
): string {
  if (action === 'official') {
    return `Terbitkan ${count} paket terpilih sebagai Paket Resmi di Perpustakaan Bersama?`;
  }
  if (action === 'community_curated') {
    return `Terbitkan ${count} paket terpilih sebagai Paket Kurasi Guru di Perpustakaan Bersama?`;
  }
  return `Tarik ${count} paket terpilih kembali ke status Pribadi (keluar dari Perpustakaan Bersama)?`;
}

/**
 * Keeps selected IDs strictly aligned with the currently visible (filtered) pack list.
 */
export function pruneSelectedPackIds(
  selectedIds: readonly string[],
  visiblePacks: readonly BatchCurationPackRef[],
): string[] {
  const visibleSet = new Set(visiblePacks.map((p) => p.id));
  return selectedIds.filter((id) => visibleSet.has(id));
}

/**
 * Toggles a single pack ID in the selection list.
 */
export function togglePackSelection(
  selectedIds: readonly string[],
  packId: string,
): string[] {
  if (selectedIds.includes(packId)) {
    return selectedIds.filter((id) => id !== packId);
  }
  return [...selectedIds, packId];
}

/**
 * Selects all currently visible (filtered) packs, or clears them if all visible packs are already selected.
 */
export function toggleSelectAllVisiblePacks(
  selectedIds: readonly string[],
  visiblePacks: readonly BatchCurationPackRef[],
): string[] {
  if (visiblePacks.length === 0) return [];
  const selectedSet = new Set(selectedIds);
  const allVisibleSelected = visiblePacks.every((pack) =>
    selectedSet.has(pack.id),
  );
  if (allVisibleSelected) {
    return [];
  }
  return visiblePacks.map((pack) => pack.id);
}

/**
 * Executes batch visibility curation sequentially using the existing Root Admin RPC.
 * Never aborts or crashes mid-batch if connectivity drops; reports honest counts and failure reasons.
 */
export async function executeSequentialBatchCuration<
  T extends BatchCurationPackRef,
>(params: {
  packs: readonly T[];
  targetVisibility: BatchCurationVisibility;
  updateOne: (
    pack: T,
    targetVisibility: BatchCurationVisibility,
  ) => Promise<{ok: boolean; error?: string}>;
  onProgress?: (progress: BatchCurationProgress) => void;
}): Promise<BatchCurationSummary> {
  const {packs, targetVisibility, updateOne, onProgress} = params;
  const succeededIds: string[] = [];
  const failures: BatchCurationFailureItem[] = [];
  const total = packs.length;

  for (let idx = 0; idx < total; idx += 1) {
    const pack = packs[idx];
    onProgress?.({
      completed: idx,
      total,
      currentTitle: pack.title,
    });

    try {
      const res = await updateOne(pack, targetVisibility);
      if (res.ok) {
        succeededIds.push(pack.id);
      } else {
        failures.push({
          packId: pack.id,
          title: pack.title,
          reason:
            res.error?.trim() ||
            'Server tidak merespons permintaan pembaruan paket ini.',
        });
      }
    } catch (err) {
      failures.push({
        packId: pack.id,
        title: pack.title,
        reason:
          err instanceof Error && err.message.trim()
            ? err.message.trim()
            : 'Koneksi terputus saat memperbarui paket ini.',
      });
    }

    onProgress?.({
      completed: idx + 1,
      total,
      currentTitle: pack.title,
    });
  }

  const actionLabel = getBatchVisibilityActionLabel(targetVisibility);
  const succeededCount = succeededIds.length;
  const failedCount = failures.length;

  const summaryText =
    failedCount === 0
      ? `${actionLabel}: ${succeededCount} dari ${total} paket berhasil diperbarui.`
      : `${actionLabel}: ${succeededCount} berhasil, ${failedCount} gagal.`;

  return {
    action: targetVisibility,
    total,
    succeededCount,
    failedCount,
    succeededIds,
    failures,
    summaryText,
  };
}
