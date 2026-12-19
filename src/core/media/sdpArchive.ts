import {strFromU8, strToU8, unzipSync, zipSync, type Zippable} from 'fflate';
import {
  sanitizeAndValidateAiJson,
  type SkippedItemReport,
} from '../questions/autoSanitizer';
import type {
  UniversalPackMetadata,
  UniversalQuestionItem,
} from '../questions/universalSchema';
import {
  getMediaBlobsByPack,
  getPackWithUniversalItems,
  savePackWithUniversalItems,
} from '../storage/indexedDb';
import type {QuestionPackRecord} from '../storage/schema';
import {MAX_AUDIO_UPLOAD_BYTES} from './audioEngine';

export const SDP_ARCHIVE_FORMAT = 'sapadidik-pack';
export const SDP_ARCHIVE_VERSION = 1;
const MAX_TOTAL_ARCHIVE_UNPACKED_BYTES = 15 * 1024 * 1024; // 15 MB safety ceiling

export interface SdpAudioManifestEntry {
  blobId: string;
  fileName: string;
  mimeType: string;
  label: string;
}

export interface SdpManifest {
  format: typeof SDP_ARCHIVE_FORMAT;
  archiveVersion: number;
  exportedAt: string;
  packTitle: string;
  audioFiles: SdpAudioManifestEntry[];
}

export interface SdpAudioBinaryInput {
  id: string;
  mimeType: string;
  label: string;
  bytes: Uint8Array;
}

export interface ParsedSdpImportSuccess {
  ok: true;
  metadata: UniversalPackMetadata;
  items: UniversalQuestionItem[];
  skippedItems: SkippedItemReport[];
  audioBlobs: Array<{
    id: string;
    mimeType: string;
    label: string;
    bytes: Uint8Array;
  }>;
  friendlyMessage: string;
}

export interface ParsedSdpImportFailure {
  ok: false;
  friendlyError: string;
}

export type ParsedSdpImportResult =
  | ParsedSdpImportSuccess
  | ParsedSdpImportFailure;

function extFromMimeType(mimeType: string): string {
  const lower = mimeType.toLowerCase();
  if (lower.includes('mpeg') || lower.includes('mp3')) return 'mp3';
  if (lower.includes('ogg')) return 'ogg';
  if (lower.includes('mp4') || lower.includes('m4a') || lower.includes('aac')) {
    return 'm4a';
  }
  if (lower.includes('wav')) return 'wav';
  if (lower.includes('webm')) return 'webm';
  return 'bin';
}

function isSafeArchiveEntryPath(entryPath: string): boolean {
  if (!entryPath || entryPath.startsWith('/') || entryPath.startsWith('\\')) {
    return false;
  }
  if (entryPath.includes('..') || entryPath.includes('\0')) {
    return false;
  }
  return true;
}

export function slugifyPackFileName(title: string): string {
  const cleaned = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return `${cleaned || 'paket-sapadidik'}.sdp`;
}

/**
 * Pure ZIP builder (works in both Browser and Node unit tests).
 * Bundles Blueprint 3.1 pack JSON + manifest + linked audio binaries into a portable .sdp (.zip) archive.
 */
export function buildSdpArchiveBytes(params: {
  metadata: UniversalPackMetadata;
  items: UniversalQuestionItem[];
  audioAssets: SdpAudioBinaryInput[];
}): Uint8Array {
  const audioEntries: SdpAudioManifestEntry[] = [];
  const files: Zippable = {};

  params.audioAssets.forEach((asset, idx) => {
    const ext = extFromMimeType(asset.mimeType);
    const safeId = asset.id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 40);
    const fileName = `media/${idx + 1}_${safeId}.${ext}`;
    audioEntries.push({
      blobId: asset.id,
      fileName,
      mimeType: asset.mimeType || 'audio/webm',
      label: asset.label || `Audio Soal ${idx + 1}`,
    });
    // Store audio uncompressed (level 0) since mp3/ogg/webm are already compressed
    files[fileName] = [asset.bytes, {level: 0}];
  });

  const manifest: SdpManifest = {
    format: SDP_ARCHIVE_FORMAT,
    archiveVersion: SDP_ARCHIVE_VERSION,
    exportedAt: new Date().toISOString(),
    packTitle: params.metadata.judul_paket,
    audioFiles: audioEntries,
  };

  const packPayload = {
    metadata: params.metadata,
    soal: params.items,
  };

  files['manifest.json'] = strToU8(JSON.stringify(manifest, null, 2));
  files['pack.json'] = strToU8(JSON.stringify(packPayload, null, 2));

  return zipSync(files, {level: 6});
}

/**
 * Pure ZIP parser & validator for .sdp/.zip files.
 * Strictly validates ZIP integrity, prevents zip-slip, validates every question item
 * through Stage 1C-1 schema rules, remaps audio blob IDs cleanly, and returns friendly Indonesian errors.
 */
export function parseSdpArchiveBytes(bytes: Uint8Array): ParsedSdpImportResult {
  if (!bytes || bytes.byteLength < 22) {
    return {
      ok: false,
      friendlyError:
        'File yang dipilih tidak valid atau terlalu kecil untuk menjadi paket SapaDidik (.sdp / .zip).',
    };
  }

  let entries: Record<string, Uint8Array>;
  try {
    entries = unzipSync(bytes);
  } catch {
    return {
      ok: false,
      friendlyError:
        'File rusak atau bukan arsip paket SapaDidik (.sdp / .zip) yang valid. Data Bank Soal Anda tetap aman.',
    };
  }

  // Zip-slip & decompression bomb guardrails
  let totalUnpacked = 0;
  for (const [entryPath, content] of Object.entries(entries)) {
    if (!isSafeArchiveEntryPath(entryPath)) {
      return {
        ok: false,
        friendlyError:
          'Arsip paket ditolak karena memuat jalur file yang tidak aman.',
      };
    }
    totalUnpacked += content.byteLength;
    if (totalUnpacked > MAX_TOTAL_ARCHIVE_UNPACKED_BYTES) {
      return {
        ok: false,
        friendlyError:
          'Ukuran isi arsip terlalu besar (maksimal 15 MB). Periksa kembali file audio di dalamnya.',
      };
    }
  }

  const manifestBytes = entries['manifest.json'];
  const packBytes = entries['pack.json'];

  if (!manifestBytes || !packBytes) {
    return {
      ok: false,
      friendlyError:
        'Arsip ini bukan paket soal SapaDidik yang lengkap (tidak ditemukan manifest.json dan pack.json).',
    };
  }

  let manifest: SdpManifest;
  try {
    manifest = JSON.parse(strFromU8(manifestBytes)) as SdpManifest;
  } catch {
    return {
      ok: false,
      friendlyError:
        'Informasi paket (manifest.json) di dalam arsip rusak dan tidak dapat dibaca.',
    };
  }

  if (manifest.format !== SDP_ARCHIVE_FORMAT) {
    return {
      ok: false,
      friendlyError:
        'Arsip ZIP ini bukan paket resmi SapaDidik Play (.sdp).',
    };
  }

  // Validate pack.json through Stage 1C-1 schema & sanitizer
  const packText = strFromU8(packBytes);
  const validated = sanitizeAndValidateAiJson(packText);
  if (validated.status === 'failed' || validated.validItems.length === 0) {
    return {
      ok: false,
      friendlyError:
        'Isi soal di dalam arsip tidak valid atau kosong. Bank Soal yang sudah tersimpan tidak diubah.',
    };
  }

  // Extract & remap custom audio blobs safely (enforcing <= 500 KB per audio file)
  const blobIdRemap = new Map<string, string>();
  const audioBlobs: Array<{
    id: string;
    mimeType: string;
    label: string;
    bytes: Uint8Array;
  }> = [];

  const manifestAudioList = Array.isArray(manifest.audioFiles)
    ? manifest.audioFiles
    : [];

  manifestAudioList.forEach((entry, idx) => {
    if (
      !entry ||
      typeof entry.fileName !== 'string' ||
      typeof entry.blobId !== 'string'
    ) {
      return;
    }
    const rawAudio = entries[entry.fileName];
    if (!rawAudio || rawAudio.byteLength === 0) return;
    if (rawAudio.byteLength > MAX_AUDIO_UPLOAD_BYTES) return;

    const freshBlobId = `audio-imp-${Date.now().toString(36)}-${idx}-${Math.random().toString(36).slice(2, 6)}`;
    blobIdRemap.set(entry.blobId, freshBlobId);
    audioBlobs.push({
      id: freshBlobId,
      mimeType: entry.mimeType || 'audio/webm',
      label: entry.label || `Audio Impor ${idx + 1}`,
      bytes: rawAudio,
    });
  });

  // Re-link items to remapped blob IDs cleanly
  const remappedItems: UniversalQuestionItem[] = validated.validItems.map(
    (item) => {
      if (item.audio_type === 'blob' && item.audio_content) {
        const mappedId = blobIdRemap.get(item.audio_content);
        if (mappedId) {
          return {...item, audio_content: mappedId};
        }
        // If referenced blob was missing from archive, fall back safely without broken blob pointer
        return {
          ...item,
          audio_type: item.enable_tts ? 'tts' : 'none',
          audio_content: '',
        };
      }
      return item;
    },
  );

  const audioNote =
    audioBlobs.length > 0
      ? ` beserta ${audioBlobs.length} file audio lokal`
      : '';
  const skippedNote =
    validated.skippedItems.length > 0
      ? ` (${validated.skippedItems.length} butir tidak lengkap dilewati)`
      : '';

  return {
    ok: true,
    metadata: validated.metadata,
    items: remappedItems,
    skippedItems: validated.skippedItems,
    audioBlobs,
    friendlyMessage: `Paket "${validated.metadata.judul_paket}" (${remappedItems.length} soal${audioNote}) berhasil diimpor sebagai paket kustom${skippedNote}.`,
  };
}

/**
 * Browser helper: exports a stored pack + its linked media_blobs from IndexedDB
 * and triggers an offline .sdp file download.
 */
export async function exportPackToSdpFile(packId: string): Promise<{
  fileName: string;
  audioCount: number;
  sizeBytes: number;
}> {
  const loaded = await getPackWithUniversalItems(packId);
  if (!loaded) {
    throw new Error('Paket soal tidak ditemukan di penyimpanan lokal.');
  }

  const storedBlobs = await getMediaBlobsByPack(packId);
  const referencedIds = new Set(
    loaded.items
      .filter((it) => it.audio_type === 'blob' && it.audio_content.trim())
      .map((it) => it.audio_content.trim()),
  );

  const audioAssets: SdpAudioBinaryInput[] = [];
  for (const record of storedBlobs) {
    if (!referencedIds.has(record.id)) continue;
    const buffer = await record.blob.arrayBuffer();
    audioAssets.push({
      id: record.id,
      mimeType: record.mimeType,
      label: record.label,
      bytes: new Uint8Array(buffer),
    });
  }

  const archiveBytes = buildSdpArchiveBytes({
    metadata: {
      judul_paket: loaded.pack.title,
      jenjang: loaded.pack.level,
      fase: loaded.pack.phase,
      kelas: loaded.pack.kelas ?? '',
      mapel: loaded.pack.subject,
      bahasa: loaded.pack.bahasa ?? 'id-ID',
    },
    items: loaded.items,
    audioAssets,
  });

  const fileName = slugifyPackFileName(loaded.pack.title);
  const blobCopy = new Uint8Array(archiveBytes);
  const downloadBlob = new Blob([blobCopy], {
    type: 'application/octet-stream',
  });
  const url = URL.createObjectURL(downloadBlob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);

  return {
    fileName,
    audioCount: audioAssets.length,
    sizeBytes: archiveBytes.byteLength,
  };
}

/**
 * Browser helper: imports a .sdp or .zip File directly into IndexedDB as a NEW user_custom pack
 * (never overwrites bundled packs) together with its extracted audio blobs.
 */
export async function importSdpFileToIndexedDb(file: File): Promise<
  | {ok: true; pack: QuestionPackRecord; message: string; audioCount: number}
  | {ok: false; error: string}
> {
  try {
    const buffer = await file.arrayBuffer();
    const parsed = parseSdpArchiveBytes(new Uint8Array(buffer));
    if (!parsed.ok) {
      return {ok: false, error: parsed.friendlyError};
    }

    const stagedBlobs = parsed.audioBlobs.map((a) => ({
      id: a.id,
      kind: 'audio' as const,
      mimeType: a.mimeType,
      label: a.label,
      blob: new Blob([new Uint8Array(a.bytes)], {type: a.mimeType}),
    }));

    // Always saves with a brand-new custom pack ID (source: 'user_custom') — NEVER touches bundled packs!
    const savedPack = await savePackWithUniversalItems({
      metadata: parsed.metadata,
      items: parsed.items,
      stagedBlobs,
    });

    return {
      ok: true,
      pack: savedPack,
      message: parsed.friendlyMessage,
      audioCount: stagedBlobs.length,
    };
  } catch {
    return {
      ok: false,
      error:
        'Gagal membaca file paket. Pastikan file berformat .sdp atau .zip SapaDidik yang utuh.',
    };
  }
}
