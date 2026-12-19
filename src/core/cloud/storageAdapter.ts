import {getSupabaseClient} from '../auth/supabaseClient';
import {
  MAX_AUDIO_UPLOAD_BYTES,
  validateAudioFileForUpload,
} from '../media/audioEngine';
import type {StorageProviderId} from '../storage/schema';

export const SAPADIDIK_AUDIO_BUCKET = 'sapadidik-audio';

export interface UploadAudioParams {
  ownerId: string;
  packId: string;
  blobId: string;
  blob: Blob;
  mimeType: string;
  fileName?: string;
}

export interface UploadAudioResult {
  ok: boolean;
  provider: StorageProviderId;
  storagePath?: string;
  sizeBytes?: number;
  friendlyError?: string;
}

export interface DownloadAudioParams {
  storagePath: string;
  provider?: StorageProviderId;
}

export interface DownloadAudioResult {
  ok: boolean;
  blob?: Blob;
  friendlyError?: string;
}

/**
 * Zero-Lock-In Cloud Media Storage Adapter Contract.
 * Bank Soal, Auto-Sync Engine, and Game Hub ONLY interact with this interface —
 * making future migration or multi-provider support (e.g. Cloudflare R2) a single adapter swap.
 */
export interface CloudMediaStorageAdapter {
  readonly provider: StorageProviderId;
  buildObjectPath(params: {
    ownerId: string;
    packId: string;
    blobId: string;
    mimeType: string;
  }): string;
  uploadAudio(params: UploadAudioParams): Promise<UploadAudioResult>;
  downloadAudio(params: DownloadAudioParams): Promise<DownloadAudioResult>;
  getAudioAccessUrl(params: DownloadAudioParams): Promise<string | null>;
  deleteAudio(storagePath: string): Promise<boolean>;
  uploadBrandingLogo?(
    file: File,
  ): Promise<{ok: boolean; publicUrl?: string; friendlyError?: string}>;
}

function extFromAudioMime(mimeType: string): string {
  const lower = (mimeType || '').toLowerCase();
  if (lower.includes('mpeg') || lower.includes('mp3')) return 'mp3';
  if (lower.includes('ogg')) return 'ogg';
  if (lower.includes('mp4') || lower.includes('m4a') || lower.includes('aac')) {
    return 'm4a';
  }
  if (lower.includes('wav')) return 'wav';
  return 'webm';
}

function sanitizePathSegment(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 80) || 'item';
}

function generateUnguessableToken(): string {
  if (
    typeof crypto !== 'undefined' &&
    typeof crypto.randomUUID === 'function'
  ) {
    return crypto.randomUUID();
  }
  const rand = Math.random().toString(36).slice(2, 12);
  const ts = Date.now().toString(36);
  return `${ts}-${rand}`;
}

export function buildCanonicalAudioObjectPath(params: {
  ownerId: string;
  packId: string;
  blobId: string;
  mimeType: string;
  /** Optional random UUID token for unguessable IFP direct-download paths (Stage 1D fix) */
  randomToken?: string;
}): string {
  const safeOwner = sanitizePathSegment(params.ownerId);
  const safePack = sanitizePathSegment(params.packId);
  const safeBlob = sanitizePathSegment(params.blobId);
  const ext = extFromAudioMime(params.mimeType);
  if (params.randomToken && params.randomToken.trim()) {
    const safeToken = sanitizePathSegment(params.randomToken);
    return `${safeOwner}/${safePack}/${safeToken}-${safeBlob}.${ext}`;
  }
  return `${safeOwner}/${safePack}/${safeBlob}.${ext}`;
}

export function mapStorageErrorToIndonesian(rawMessage: string): string {
  const msg = (rawMessage || '').toLowerCase();
  if (msg.includes('payload too large') || msg.includes('exceeded the maximum')) {
    return 'Ukuran audio melebihi batas maksimal 500 KB di server. Mohon kompres atau persingkat rekaman.';
  }
  if (msg.includes('row-level security') || msg.includes('403') || msg.includes('unauthorized')) {
    return 'Akses penyimpanan cloud ditolak (RLS). Pastikan Anda masuk dengan akun guru pemilik paket ini.';
  }
  if (msg.includes('quota') || msg.includes('storage limit') || msg.includes('insufficient')) {
    return 'Kuota penyimpanan audio cloud sedang penuh. Soal teks dan rekaman lokal Anda tetap aman di perangkat.';
  }
  if (msg.includes('network') || msg.includes('failed to fetch')) {
    return 'Koneksi terputus saat mengunggah audio. Antrean akan otomatis diulang saat sinyal kembali.';
  }
  return 'Unggahan audio ke cloud tertunda sementara. Data lokal Anda tetap aman tersimpan di perangkat.';
}

/**
 * Active Storage Adapter: Supabase Storage Bucket (`sapadidik-audio`).
 * Stage 1D Upgrade:
 * - Audio objects are stored with an unguessable UUID token in the path so verified anonymous IFP browsers
 *   can download directly by exact RPC-supplied path while directory listing (.list()) stays 100% blocked by RLS!
 * - Strictly enforces <= 500 KB client-side before network calls and bypasses Service Worker cache.
 */
export class SupabaseMediaStorageAdapter implements CloudMediaStorageAdapter {
  readonly provider: StorageProviderId = 'supabase';
  private readonly bucket: string;

  constructor(bucket = SAPADIDIK_AUDIO_BUCKET) {
    this.bucket = bucket;
  }

  buildObjectPath(params: {
    ownerId: string;
    packId: string;
    blobId: string;
    mimeType: string;
  }): string {
    return buildCanonicalAudioObjectPath({
      ...params,
      randomToken: generateUnguessableToken(),
    });
  }

  async uploadAudio(params: UploadAudioParams): Promise<UploadAudioResult> {
    const ext = extFromAudioMime(params.mimeType);
    const validation = validateAudioFileForUpload({
      name: params.fileName ?? `${params.blobId}.${ext}`,
      size: params.blob.size,
      type: params.mimeType,
    });
    if (!validation.valid) {
      return {
        ok: false,
        provider: this.provider,
        friendlyError:
          validation.reason ??
          `Ukuran file audio tidak boleh melebihi ${Math.round(MAX_AUDIO_UPLOAD_BYTES / 1024)} KB.`,
      };
    }

    const client = getSupabaseClient();
    if (!client) {
      return {
        ok: false,
        provider: this.provider,
        friendlyError:
          'Penyimpanan cloud Supabase belum dikonfigurasi. Audio tetap aman di penyimpanan lokal.',
      };
    }

    const storagePath = this.buildObjectPath({
      ownerId: params.ownerId,
      packId: params.packId,
      blobId: params.blobId,
      mimeType: params.mimeType,
    });

    try {
      const {error} = await client.storage
        .from(this.bucket)
        .upload(storagePath, params.blob, {
          contentType: params.mimeType || 'audio/webm',
          upsert: true,
          cacheControl: '3600',
        });

      if (error) {
        return {
          ok: false,
          provider: this.provider,
          friendlyError: mapStorageErrorToIndonesian(error.message),
        };
      }

      return {
        ok: true,
        provider: this.provider,
        storagePath,
        sizeBytes: params.blob.size,
      };
    } catch (err) {
      return {
        ok: false,
        provider: this.provider,
        friendlyError: mapStorageErrorToIndonesian(
          err instanceof Error ? err.message : 'network error',
        ),
      };
    }
  }

  async downloadAudio(params: DownloadAudioParams): Promise<DownloadAudioResult> {
    const client = getSupabaseClient();
    if (!client) {
      return {
        ok: false,
        friendlyError: 'Klien cloud belum dikonfigurasi.',
      };
    }

    try {
      // Check if browser has an authenticated teacher session or is an anonymous IFP screen
      const {
        data: {session},
      } = await client.auth.getSession();

      if (session?.user) {
        const {data, error} = await client.storage
          .from(this.bucket)
          .download(params.storagePath);

        if (!error && data) {
          return {ok: true, blob: data};
        }
      }

      // Stage 1D IFP Anonymous Direct-Path Download:
      // Fetches the exact unguessable UUID path returned by verified get_ifp_synced_packs / get_public_library_packs RPC
      // without requiring an Edge Function and without allowing directory listing via RLS.
      const {data: pub} = client.storage
        .from(this.bucket)
        .getPublicUrl(params.storagePath);

      if (pub?.publicUrl) {
        const response = await fetch(pub.publicUrl, {cache: 'no-store'});
        if (response.ok) {
          const blob = await response.blob();
          return {ok: true, blob};
        }
      }

      return {
        ok: false,
        friendlyError: 'Gagal mengunduh file audio dari cloud.',
      };
    } catch (err) {
      return {
        ok: false,
        friendlyError: mapStorageErrorToIndonesian(
          err instanceof Error ? err.message : 'network error',
        ),
      };
    }
  }

  async getAudioAccessUrl(params: DownloadAudioParams): Promise<string | null> {
    const client = getSupabaseClient();
    if (!client) return null;
    try {
      const {
        data: {session},
      } = await client.auth.getSession();
      if (session?.user) {
        const {data, error} = await client.storage
          .from(this.bucket)
          .createSignedUrl(params.storagePath, 300);
        if (!error && data?.signedUrl) {
          return data.signedUrl;
        }
      }
      const {data: pub} = client.storage
        .from(this.bucket)
        .getPublicUrl(params.storagePath);
      return pub?.publicUrl ?? null;
    } catch {
      return null;
    }
  }

  async deleteAudio(storagePath: string): Promise<boolean> {
    const client = getSupabaseClient();
    if (!client || !storagePath.trim()) return false;
    try {
      const {error} = await client.storage
        .from(this.bucket)
        .remove([storagePath]);
      return !error;
    } catch {
      return false;
    }
  }

  async uploadBrandingLogo(file: File): Promise<{
    ok: boolean;
    publicUrl?: string;
    friendlyError?: string;
  }> {
    const client = getSupabaseClient();
    if (!client) {
      return {
        ok: false,
        friendlyError: 'Supabase belum dikonfigurasi untuk unggah logo cloud.',
      };
    }
    const ext = file.name.toLowerCase().endsWith('.svg')
      ? 'svg'
      : file.name.toLowerCase().endsWith('.webp')
        ? 'webp'
        : 'png';
    const path = `branding/logo-${generateUnguessableToken()}.${ext}`;
    try {
      const {error} = await client.storage.from(this.bucket).upload(path, file, {
        contentType: file.type || 'image/png',
        upsert: true,
        cacheControl: '86400',
      });
      if (error) {
        return {
          ok: false,
          friendlyError: mapStorageErrorToIndonesian(error.message),
        };
      }
      const {data: pub} = client.storage.from(this.bucket).getPublicUrl(path);
      return {ok: true, publicUrl: pub?.publicUrl};
    } catch (err) {
      return {
        ok: false,
        friendlyError: mapStorageErrorToIndonesian(
          err instanceof Error ? err.message : 'network error',
        ),
      };
    }
  }
}

/**
 * Future Cloudflare R2 Storage Adapter Plug (Zero-Lock-In Architecture).
 * Ready to be activated via presigned worker endpoint without modifying Bank Soal, Sync Engine, or Game Hub.
 */
export class CloudflareR2MediaStorageAdapter implements CloudMediaStorageAdapter {
  readonly provider: StorageProviderId = 'r2';
  private readonly endpointBaseUrl: string;

  constructor(endpointBaseUrl: string) {
    this.endpointBaseUrl = endpointBaseUrl.replace(/\/+$/, '');
  }

  buildObjectPath(params: {
    ownerId: string;
    packId: string;
    blobId: string;
    mimeType: string;
  }): string {
    return buildCanonicalAudioObjectPath(params);
  }

  async uploadAudio(params: UploadAudioParams): Promise<UploadAudioResult> {
    const validation = validateAudioFileForUpload({
      name: params.fileName ?? `${params.blobId}.webm`,
      size: params.blob.size,
      type: params.mimeType,
    });
    if (!validation.valid) {
      return {
        ok: false,
        provider: this.provider,
        friendlyError: validation.reason,
      };
    }
    if (!this.endpointBaseUrl) {
      return {
        ok: false,
        provider: this.provider,
        friendlyError: 'Endpoint presigned Cloudflare R2 belum dikonfigurasi.',
      };
    }
    const storagePath = this.buildObjectPath(params);
    try {
      const response = await fetch(
        `${this.endpointBaseUrl}/upload?key=${encodeURIComponent(storagePath)}`,
        {
          method: 'PUT',
          body: params.blob,
          headers: {'Content-Type': params.mimeType || 'audio/webm'},
          cache: 'no-store',
        },
      );
      if (!response.ok) {
        return {
          ok: false,
          provider: this.provider,
          friendlyError: mapStorageErrorToIndonesian(String(response.status)),
        };
      }
      return {
        ok: true,
        provider: this.provider,
        storagePath,
        sizeBytes: params.blob.size,
      };
    } catch (err) {
      return {
        ok: false,
        provider: this.provider,
        friendlyError: mapStorageErrorToIndonesian(
          err instanceof Error ? err.message : 'network error',
        ),
      };
    }
  }

  async downloadAudio(params: DownloadAudioParams): Promise<DownloadAudioResult> {
    if (!this.endpointBaseUrl) {
      return {
        ok: false,
        friendlyError: 'Endpoint Cloudflare R2 belum dikonfigurasi.',
      };
    }
    try {
      const res = await fetch(
        `${this.endpointBaseUrl}/object/${encodeURIComponent(params.storagePath)}`,
        {cache: 'no-store'},
      );
      if (!res.ok) {
        return {
          ok: false,
          friendlyError: 'Gagal mengunduh audio dari Cloudflare R2.',
        };
      }
      return {ok: true, blob: await res.blob()};
    } catch {
      return {
        ok: false,
        friendlyError: 'Koneksi terputus saat mengunduh audio dari R2.',
      };
    }
  }

  async getAudioAccessUrl(params: DownloadAudioParams): Promise<string | null> {
    if (!this.endpointBaseUrl) return null;
    return `${this.endpointBaseUrl}/object/${encodeURIComponent(params.storagePath)}`;
  }

  async deleteAudio(storagePath: string): Promise<boolean> {
    if (!this.endpointBaseUrl) return false;
    try {
      const res = await fetch(
        `${this.endpointBaseUrl}/object/${encodeURIComponent(storagePath)}`,
        {method: 'DELETE', cache: 'no-store'},
      );
      return res.ok;
    } catch {
      return false;
    }
  }
}

const adapterRegistry = new Map<StorageProviderId, CloudMediaStorageAdapter>();
adapterRegistry.set('supabase', new SupabaseMediaStorageAdapter());

const r2Endpoint =
  typeof import.meta !== 'undefined' &&
  (import.meta as {env?: Record<string, string | undefined>}).env
    ?.VITE_R2_MEDIA_ENDPOINT
    ? String(
        (import.meta as {env?: Record<string, string | undefined>}).env
          ?.VITE_R2_MEDIA_ENDPOINT,
      ).trim()
    : '';

if (r2Endpoint) {
  adapterRegistry.set('r2', new CloudflareR2MediaStorageAdapter(r2Endpoint));
}

export function registerCloudMediaStorageAdapter(
  adapter: CloudMediaStorageAdapter,
): void {
  adapterRegistry.set(adapter.provider, adapter);
}

export function getActiveMediaStorageAdapter(
  preferredProvider?: StorageProviderId,
): CloudMediaStorageAdapter {
  if (preferredProvider && adapterRegistry.has(preferredProvider)) {
    return adapterRegistry.get(preferredProvider)!;
  }
  const configuredProvider =
    typeof import.meta !== 'undefined' &&
    (import.meta as {env?: Record<string, string | undefined>}).env
      ?.VITE_MEDIA_STORAGE_PROVIDER === 'r2'
      ? 'r2'
      : 'supabase';

  return (
    adapterRegistry.get(configuredProvider) ??
    adapterRegistry.get('supabase')!
  );
}
