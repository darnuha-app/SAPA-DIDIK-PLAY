import type {PackSource, QuestionPackRecord} from './schema';

export interface PackWriteDecision {
  allowed: boolean;
  reason?: string;
}

/**
 * Prevents user_custom writes or deletions from overwriting bundled curriculum packs.
 * Bundled packs can only be updated by internal bundled migrations with an equal or higher schemaVersion.
 */
export function evaluatePackWritePermission(
  existing: QuestionPackRecord | undefined,
  incoming: Pick<QuestionPackRecord, 'id' | 'source' | 'schemaVersion'>,
): PackWriteDecision {
  if (!existing) {
    return {allowed: true};
  }

  if (existing.source === 'bundled' && incoming.source !== 'bundled') {
    return {
      allowed: false,
      reason: `Paket bawaan "${existing.title}" dilindungi dan tidak dapat ditimpa oleh paket kustom.`,
    };
  }

  if (existing.source === 'library_cached' && incoming.source === 'user_custom') {
    return {
      allowed: false,
      reason: `Paket Perpustakaan Bersama "${existing.title}" dilindungi. Gunakan "Salin ke Bank Soal Saya" untuk mengedit.`,
    };
  }

  if (
    existing.source === 'bundled' &&
    incoming.source === 'bundled' &&
    incoming.schemaVersion < existing.schemaVersion
  ) {
    return {
      allowed: false,
      reason: `Versi skema paket bawaan (${incoming.schemaVersion}) lebih lama dari versi terpasang (${existing.schemaVersion}).`,
    };
  }

  return {allowed: true};
}

export function canDeletePack(
  pack: Pick<QuestionPackRecord, 'id' | 'source'> | undefined,
  allowBundledDeletion = false,
): PackWriteDecision {
  if (!pack) {
    return {allowed: false, reason: 'Paket tidak ditemukan.'};
  }
  if (pack.source === 'bundled' && !allowBundledDeletion) {
    return {
      allowed: false,
      reason: 'Paket bawaan tidak boleh dihapus oleh pengguna.',
    };
  }
  return {allowed: true};
}

export function isValidPackSource(source: string): source is PackSource {
  return (
    source === 'bundled' ||
    source === 'user_custom' ||
    source === 'library_cached'
  );
}
