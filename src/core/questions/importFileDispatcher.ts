export const BANK_SOAL_UNIFIED_ACCEPT = '.json,.txt,.md,.sdp,.zip';
export const AI_TEXT_ONLY_ACCEPT = '.json,.txt,.md';

const ARCHIVE_EXTENSION_SET = new Set(['.sdp', '.zip']);
const TEXT_EXTENSION_SET = new Set(['.json', '.txt', '.md']);

export type UnifiedImportFileCategory = 'archive' | 'text' | 'unsupported';

export interface UnifiedImportPartitionResult<T extends {name: string}> {
  archiveFiles: T[];
  textFiles: T[];
  rejectedFiles: T[];
  unsupportedMessage: string | null;
}

export interface TooltipPositionInput {
  top: number;
  left: number;
  width: number;
  height: number;
}

export interface TooltipViewportInput {
  width: number;
  height: number;
}

export interface TooltipSizeInput {
  width: number;
  height: number;
}

export interface TooltipPositionOutput {
  top: number;
  left: number;
  placement: 'top' | 'bottom';
}

/**
 * Extracts lowercased file extension including the leading dot (e.g. ".json").
 * Returns empty string if filename has no extension.
 */
export function getFileExtensionLower(fileName: string): string {
  const trimmed = (fileName ?? '').trim();
  const baseName = trimmed.replace(/^.*[\\/]/, '');
  const dotIdx = baseName.lastIndexOf('.');
  if (dotIdx <= 0 || dotIdx === baseName.length - 1) {
    return '';
  }
  return baseName.slice(dotIdx).toLowerCase();
}

/**
 * Classifies a file into archive (.sdp/.zip), AI text (.json/.txt/.md), or unsupported.
 */
export function classifyImportFileExtension(
  fileName: string,
): UnifiedImportFileCategory {
  const ext = getFileExtensionLower(fileName);
  if (ARCHIVE_EXTENSION_SET.has(ext)) return 'archive';
  if (TEXT_EXTENSION_SET.has(ext)) return 'text';
  return 'unsupported';
}

/**
 * Builds a friendly Indonesian rejection message for unsupported file extensions.
 */
export function formatUnsupportedFilesMessage(
  rejectedNames: readonly string[],
): string | null {
  if (rejectedNames.length === 0) return null;
  const preview = rejectedNames.slice(0, 3).join(', ');
  const extra =
    rejectedNames.length > 3
      ? ` (+${rejectedNames.length - 3} lainnya)`
      : '';
  return `Format file tidak didukung (${preview}${extra}). Gunakan file .json, .txt, .md, .sdp, atau .zip.`;
}

/**
 * Partitions any mixed batch of selected or dropped files into archive (.sdp/.zip),
 * question text (.json/.txt/.md), and unsupported files without failing the entire batch.
 */
export function partitionUnifiedImportFiles<T extends {name: string}>(
  files: readonly T[],
): UnifiedImportPartitionResult<T> {
  const archiveFiles: T[] = [];
  const textFiles: T[] = [];
  const rejectedFiles: T[] = [];

  for (const file of files) {
    const category = classifyImportFileExtension(file.name);
    if (category === 'archive') {
      archiveFiles.push(file);
    } else if (category === 'text') {
      textFiles.push(file);
    } else {
      rejectedFiles.push(file);
    }
  }

  return {
    archiveFiles,
    textFiles,
    rejectedFiles,
    unsupportedMessage: formatUnsupportedFilesMessage(
      rejectedFiles.map((file) => file.name),
    ),
  };
}

/**
 * Returns true only when a DragEvent carries OS/Explorer files (not internal text/DOM drags).
 */
export function hasDraggedFiles(
  dataTransfer:
    | {types?: ArrayLike<string> | Iterable<string> | null}
    | null
    | undefined,
): boolean {
  if (!dataTransfer || !dataTransfer.types) return false;
  const types = Array.from(dataTransfer.types);
  return types.includes('Files');
}

/**
 * Computes fixed tooltip coordinates clamped within viewport edges so tooltips
 * on rightmost/topmost table icons never clip off-screen.
 */
export function computeClampedTooltipPosition(
  triggerRect: TooltipPositionInput,
  viewport: TooltipViewportInput,
  tooltipSize: TooltipSizeInput = {width: 140, height: 32},
): TooltipPositionOutput {
  const margin = 8;
  const gap = 8;
  const placeBelow = triggerRect.top < tooltipSize.height + gap + margin;
  const placement: 'top' | 'bottom' = placeBelow ? 'bottom' : 'top';

  const rawTop = placeBelow
    ? triggerRect.top + triggerRect.height + gap
    : triggerRect.top - tooltipSize.height - gap;

  const maxTop = Math.max(margin, viewport.height - tooltipSize.height - margin);
  const top = Math.min(Math.max(margin, rawTop), maxTop);

  const centerX = triggerRect.left + triggerRect.width / 2;
  const rawLeft = centerX - tooltipSize.width / 2;
  const maxLeft = Math.max(margin, viewport.width - tooltipSize.width - margin);
  const left = Math.min(Math.max(margin, rawLeft), maxLeft);

  return {
    top: Math.round(top),
    left: Math.round(left),
    placement,
  };
}
