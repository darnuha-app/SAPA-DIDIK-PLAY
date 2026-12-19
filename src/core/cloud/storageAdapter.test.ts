import assert from 'node:assert/strict';
import {describe, it} from 'node:test';
import {MAX_AUDIO_UPLOAD_BYTES} from '../media/audioEngine';
import {
  buildCanonicalAudioObjectPath,
  getActiveMediaStorageAdapter,
  mapStorageErrorToIndonesian,
  registerCloudMediaStorageAdapter,
  SupabaseMediaStorageAdapter,
  type CloudMediaStorageAdapter,
} from './storageAdapter';

describe('Stage 1C-3 Zero-Lock-In Media Storage Adapter', () => {
  it('builds sanitized canonical object paths scoped by ownerId/packId/blobId.ext', () => {
    const path = buildCanonicalAudioObjectPath({
      ownerId: 'user-123/../../hack',
      packId: 'pack bahasa arab 01',
      blobId: 'blob-01',
      mimeType: 'audio/mpeg',
    });

    assert.equal(path, 'user-123_______hack/pack_bahasa_arab_01/blob-01.mp3');
    assert.equal(path.split('/').length, 3);

    const tokenPath = buildCanonicalAudioObjectPath({
      ownerId: 'teacher-01',
      packId: 'pack-01',
      blobId: 'blob-01',
      mimeType: 'audio/webm',
      randomToken: 'a1b2c3d4e5f6',
    });
    assert.equal(tokenPath, 'teacher-01/pack-01/a1b2c3d4e5f6-blob-01.webm');
    assert.equal(tokenPath.split('/').length, 3);
  });

  it('rejects audio blobs exceeding 500 KB client-side before touching network', async () => {
    const adapter = new SupabaseMediaStorageAdapter();
    const oversizedBytes = new Uint8Array(MAX_AUDIO_UPLOAD_BYTES + 2048);
    const oversizedBlob = new Blob([oversizedBytes], {type: 'audio/webm'});

    const result = await adapter.uploadAudio({
      ownerId: 'teacher-1',
      packId: 'pack-1',
      blobId: 'blob-big',
      blob: oversizedBlob,
      mimeType: 'audio/webm',
      fileName: 'rekaman-terlalu-besar.webm',
    });

    assert.equal(result.ok, false);
    assert.equal(result.provider, 'supabase');
    assert.ok(result.friendlyError && /500\s*KB/i.test(result.friendlyError));
  });

  it('maps server storage errors (payload, RLS, quota, network) to calm Indonesian messages', () => {
    assert.match(
      mapStorageErrorToIndonesian('Payload too large'),
      /500 KB/i,
    );
    assert.match(
      mapStorageErrorToIndonesian('new row violates row-level security policy'),
      /RLS/i,
    );
    assert.match(
      mapStorageErrorToIndonesian('storage quota exceeded'),
      /Kuota/i,
    );
    assert.match(
      mapStorageErrorToIndonesian('TypeError: Failed to fetch'),
      /Koneksi terputus/i,
    );
  });

  it('supports zero-lock-in adapter registration and lookup for Cloudflare R2 without touching callers', async () => {
    const mockR2Adapter: CloudMediaStorageAdapter = {
      provider: 'r2',
      buildObjectPath: (p) => buildCanonicalAudioObjectPath(p),
      async uploadAudio(p) {
        return {
          ok: true,
          provider: 'r2',
          storagePath: buildCanonicalAudioObjectPath(p),
          sizeBytes: p.blob.size,
        };
      },
      async downloadAudio() {
        return {ok: true, blob: new Blob(['ok'], {type: 'audio/webm'})};
      },
      async getAudioAccessUrl(p) {
        return `https://cdn.example.r2.dev/${p.storagePath}`;
      },
      async deleteAudio() {
        return true;
      },
    };

    registerCloudMediaStorageAdapter(mockR2Adapter);
    const resolved = getActiveMediaStorageAdapter('r2');
    assert.equal(resolved.provider, 'r2');

    const uploadRes = await resolved.uploadAudio({
      ownerId: 'teacher-r2',
      packId: 'pack-r2',
      blobId: 'b1',
      blob: new Blob(['hello'], {type: 'audio/ogg'}),
      mimeType: 'audio/ogg',
    });
    assert.equal(uploadRes.ok, true);
    assert.equal(uploadRes.storagePath, 'teacher-r2/pack-r2/b1.ogg');

    // Default remains supabase when unspecified
    const defaultAdapter = getActiveMediaStorageAdapter();
    assert.equal(defaultAdapter.provider, 'supabase');
  });
});
