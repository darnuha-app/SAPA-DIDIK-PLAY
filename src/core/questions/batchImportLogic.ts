import {
  MAX_AI_TEXT_IMPORT_BYTES,
  sanitizeAndValidateAiJson,
  validateAiTextImportContent,
  validateAiTextImportFile,
  type SanitizeAndValidateResult,
  type SkippedItemReport,
} from './autoSanitizer';
import {
  createDefaultMetadata,
  type UniversalPackMetadata,
  type UniversalQuestionItem,
} from './universalSchema';

export const MAX_BATCH_IMPORT_FILES = 50;
export {MAX_AI_TEXT_IMPORT_BYTES};

export type BatchImportEntryStatus = 'valid' | 'partial' | 'failed';

export interface BatchImportRawFileInput {
  id: string;
  name: string;
  size: number;
  type?: string;
  rawText?: string;
  readError?: string;
}

export interface BatchImportEntry {
  id: string;
  fileName: string;
  fileSize: number;
  status: BatchImportEntryStatus;
  selected: boolean;
  metadata: UniversalPackMetadata;
  needsMetadataReview: boolean;
  usedFilenameFallbackTitle: boolean;
  isDuplicateTitle: boolean;
  validItems: UniversalQuestionItem[];
  skippedItems: SkippedItemReport[];
  totalInputItems: number;
  appliedFixes: string[];
  statusBadgeLabel: string;
  friendlyMessage: string;
  repairPrompt: string | null;
}

export interface BatchImportQueueSummary {
  totalFiles: number;
  validCount: number;
  partialCount: number;
  failedCount: number;
  selectableCount: number;
  selectedCount: number;
  totalSelectedItems: number;
  duplicateSelectedCount: number;
}

const DEFAULT_FALLBACK_TITLE = 'Paket Soal Impor AI';
const GENERIC_DEFAULT_TITLES = new Set([
  '',
  'paket soal kustom baru',
  'paket soal impor ai',
  'paket soal baru',
]);

/**
 * Normalizes a pack title for case-insensitive exact duplicate matching.
 */
export function normalizeTitleKey(title: string): string {
  return (title ?? '').trim().replace(/\s+/g, ' ').toLowerCase();
}

/**
 * Builds a normalized lookup set of existing user_custom pack titles.
 */
export function buildExistingTitleSet(
  titles: Iterable<string>,
): ReadonlySet<string> {
  const set = new Set<string>();
  for (const title of titles) {
    const key = normalizeTitleKey(title);
    if (key) set.add(key);
  }
  return set;
}

/**
 * Checks if a candidate title exactly matches an existing user_custom pack title.
 * Non-blocking: used purely as a friendly warning indicator.
 */
export function isDuplicatePackTitle(
  title: string,
  existingTitleSet: ReadonlySet<string>,
): boolean {
  const key = normalizeTitleKey(title);
  return key.length > 0 && existingTitleSet.has(key);
}

/**
 * Derives a clean, human-readable default pack title from a filename
 * (strips .json/.txt/.md extension, replaces _ and - with spaces, trims extra whitespace).
 */
export function deriveTitleFromFilename(fileName: string): string {
  const base = (fileName ?? '')
    .trim()
    .replace(/^.*[\\/]/, '')
    .replace(/\.(json|txt|md)$/i, '')
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!base) {
    return DEFAULT_FALLBACK_TITLE;
  }

  return base
    .split(' ')
    .map((word) => {
      if (!word) return word;
      // Keep uppercase acronyms like IPA, IPS, SD, SMP, SMA, PAI, PPKN intact
      if (word.length <= 4 && word === word.toUpperCase() && /[A-Z]/.test(word)) {
        return word;
      }
      return word.charAt(0).toUpperCase() + word.slice(1);
    })
    .join(' ');
}

/**
 * Applies filename-based fallback title when a parsed result came from a raw array [...]
 * or had an empty/generic default title.
 */
export function applyFilenameTitleFallback(
  analyzed: SanitizeAndValidateResult,
  fileName: string,
): {metadata: UniversalPackMetadata; usedFilenameFallbackTitle: boolean} {
  const currentKey = normalizeTitleKey(analyzed.metadata.judul_paket);
  const shouldFallback =
    GENERIC_DEFAULT_TITLES.has(currentKey) ||
    (analyzed.needsMetadataReview && currentKey === 'paket soal kustom baru');

  if (!shouldFallback) {
    return {
      metadata: analyzed.metadata,
      usedFilenameFallbackTitle: false,
    };
  }

  return {
    metadata: {
      ...analyzed.metadata,
      judul_paket: deriveTitleFromFilename(fileName),
    },
    usedFilenameFallbackTitle: true,
  };
}

/**
 * Enforces the safe 50-file cap per batch without rejecting the entire selection.
 */
export function sliceBatchFilesWithLimit<T>(
  files: readonly T[],
  maxFiles = MAX_BATCH_IMPORT_FILES,
): {
  accepted: T[];
  skippedOverflowCount: number;
  limitNotice: string | null;
} {
  if (files.length <= maxFiles) {
    return {
      accepted: [...files],
      skippedOverflowCount: 0,
      limitNotice: null,
    };
  }

  const skippedOverflowCount = files.length - maxFiles;
  return {
    accepted: files.slice(0, maxFiles),
    skippedOverflowCount,
    limitNotice: `Batas sekali impor adalah ${maxFiles} file. ${maxFiles} file pertama diproses dan ${skippedOverflowCount} file selebihnya dapat diimpor pada gelombang berikutnya.`,
  };
}

/**
 * Processes a single file entry inside a multi-file batch using the existing
 * 3-Layer Auto-Sanitizer & validator without ever throwing or blocking other files.
 */
export function processBatchImportFile(
  input: BatchImportRawFileInput,
  existingUserCustomTitleSet: ReadonlySet<string>,
): BatchImportEntry {
  const fallbackTitle = deriveTitleFromFilename(input.name);
  const defaultMeta: UniversalPackMetadata = {
    ...createDefaultMetadata(),
    judul_paket: fallbackTitle,
  };

  // 1. Validate extension & <= 2 MB size cap
  const fileCheck = validateAiTextImportFile({
    name: input.name,
    size: input.size,
    type: input.type,
  });
  if (!fileCheck.valid) {
    return {
      id: input.id,
      fileName: input.name,
      fileSize: input.size,
      status: 'failed',
      selected: false,
      metadata: defaultMeta,
      needsMetadataReview: true,
      usedFilenameFallbackTitle: true,
      isDuplicateTitle: false,
      validItems: [],
      skippedItems: [],
      totalInputItems: 0,
      appliedFixes: [],
      statusBadgeLabel: 'Ditolak',
      friendlyMessage:
        fileCheck.error ??
        'File tidak didukung atau melebihi batas ukuran 2 MB.',
      repairPrompt: null,
    };
  }

  // 2. Check read error from FileReader / file.text()
  if (input.readError) {
    return {
      id: input.id,
      fileName: input.name,
      fileSize: input.size,
      status: 'failed',
      selected: false,
      metadata: defaultMeta,
      needsMetadataReview: true,
      usedFilenameFallbackTitle: true,
      isDuplicateTitle: false,
      validItems: [],
      skippedItems: [],
      totalInputItems: 0,
      appliedFixes: [],
      statusBadgeLabel: 'Gagal Dibaca',
      friendlyMessage:
        'Gagal membaca isi file dari perangkat. Pastikan file teks masih utuh dan dapat dibuka.',
      repairPrompt: null,
    };
  }

  // 3. Validate plain-text (non-binary, non-empty) content
  const rawText = input.rawText ?? '';
  const contentCheck = validateAiTextImportContent(rawText);
  if (!contentCheck.valid) {
    return {
      id: input.id,
      fileName: input.name,
      fileSize: input.size,
      status: 'failed',
      selected: false,
      metadata: defaultMeta,
      needsMetadataReview: true,
      usedFilenameFallbackTitle: true,
      isDuplicateTitle: false,
      validItems: [],
      skippedItems: [],
      totalInputItems: 0,
      appliedFixes: [],
      statusBadgeLabel: 'Bukan Teks Valid',
      friendlyMessage:
        contentCheck.error ?? 'Isi file tidak terbaca sebagai teks soal valid.',
      repairPrompt: null,
    };
  }

  // 4. Run 3-Layer Auto-Sanitizer & per-item schema validator
  const analyzed = sanitizeAndValidateAiJson(rawText);
  const {metadata, usedFilenameFallbackTitle} = applyFilenameTitleFallback(
    analyzed,
    input.name,
  );

  const status: BatchImportEntryStatus =
    analyzed.status === 'success'
      ? 'valid'
      : analyzed.status === 'partial'
        ? 'partial'
        : 'failed';

  const statusBadgeLabel =
    status === 'valid'
      ? `${analyzed.validItems.length}/${analyzed.totalInputItems} soal siap`
      : status === 'partial'
        ? `${analyzed.validItems.length}/${analyzed.totalInputItems} soal siap (${analyzed.skippedItems.length} dilewati)`
        : 'Format belum terbaca';

  const isDuplicateTitle =
    status !== 'failed' &&
    isDuplicatePackTitle(metadata.judul_paket, existingUserCustomTitleSet);

  return {
    id: input.id,
    fileName: input.name,
    fileSize: input.size,
    status,
    selected: status !== 'failed',
    metadata,
    needsMetadataReview: analyzed.needsMetadataReview,
    usedFilenameFallbackTitle,
    isDuplicateTitle,
    validItems: analyzed.validItems,
    skippedItems: analyzed.skippedItems,
    totalInputItems: analyzed.totalInputItems,
    appliedFixes: analyzed.appliedFixes,
    statusBadgeLabel,
    friendlyMessage: analyzed.friendlyMessage,
    repairPrompt: analyzed.repairPrompt,
  };
}

/**
 * Updates a batch entry's editable title and refreshes its non-blocking duplicate badge.
 */
export function updateBatchEntryTitle(
  entries: readonly BatchImportEntry[],
  entryId: string,
  nextTitle: string,
  existingUserCustomTitleSet: ReadonlySet<string>,
): BatchImportEntry[] {
  return entries.map((entry) => {
    if (entry.id !== entryId) return entry;
    return {
      ...entry,
      metadata: {
        ...entry.metadata,
        judul_paket: nextTitle,
      },
      isDuplicateTitle:
        entry.status !== 'failed' &&
        isDuplicatePackTitle(nextTitle, existingUserCustomTitleSet),
    };
  });
}

/**
 * Toggles selection of a single selectable (valid/partial) batch entry.
 */
export function toggleBatchEntrySelection(
  entries: readonly BatchImportEntry[],
  entryId: string,
): BatchImportEntry[] {
  return entries.map((entry) => {
    if (entry.id !== entryId || entry.status === 'failed') return entry;
    return {...entry, selected: !entry.selected};
  });
}

/**
 * Selects or deselects all selectable (valid + partial) entries in the batch queue.
 */
export function toggleAllSelectableBatchEntries(
  entries: readonly BatchImportEntry[],
  selectAll: boolean,
): BatchImportEntry[] {
  return entries.map((entry) =>
    entry.status === 'failed' ? entry : {...entry, selected: selectAll},
  );
}

/**
 * Computes live summary counts for the multi-file import preview queue.
 */
export function summarizeBatchImportQueue(
  entries: readonly BatchImportEntry[],
): BatchImportQueueSummary {
  let validCount = 0;
  let partialCount = 0;
  let failedCount = 0;
  let selectedCount = 0;
  let totalSelectedItems = 0;
  let duplicateSelectedCount = 0;

  for (const entry of entries) {
    if (entry.status === 'valid') validCount += 1;
    else if (entry.status === 'partial') partialCount += 1;
    else failedCount += 1;

    if (entry.selected && entry.status !== 'failed') {
      selectedCount += 1;
      totalSelectedItems += entry.validItems.length;
      if (entry.isDuplicateTitle) {
        duplicateSelectedCount += 1;
      }
    }
  }

  return {
    totalFiles: entries.length,
    validCount,
    partialCount,
    failedCount,
    selectableCount: validCount + partialCount,
    selectedCount,
    totalSelectedItems,
    duplicateSelectedCount,
  };
}
