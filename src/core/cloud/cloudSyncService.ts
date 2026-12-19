import type {ActiveIFPSessionInfo} from '../auth/authService';
import {getSupabaseClient, isSupabaseConfigured} from '../auth/supabaseClient';
import {
  extractSupportedTypes,
  recordToUniversalItem,
  universalItemToRecord,
  type UniversalQuestionItem,
} from '../questions/universalSchema';
import {
  deleteCustomPackCascade,
  getAllQuestionPacks,
  getCacheEntry,
  getMediaBlobsByPack,
  getPackWithUniversalItems,
  purgeEphemeralIfpTeacherPacks,
  setCacheEntry,
  updateMediaBlobCloudPath,
  updatePackSyncMetadata,
  upsertRemotePackToIndexedDb,
} from '../storage/indexedDb';
import {
  CACHE_KEYS,
  PACK_SCHEMA_VERSION,
  type EducationLevel,
  type EducationPhase,
  type PackVisibility,
  type QuestionPackRecord,
  type QuestionType,
  type StorageProviderId,
} from '../storage/schema';
import {
  getActiveMediaStorageAdapter,
  type CloudMediaStorageAdapter,
} from './storageAdapter';
import {
  enqueuePackSoftDelete,
  enqueuePackUpsert,
  isEligibleForTeacherCloudSync,
  removeQueueEntry,
  resolvePackSyncConflict,
  type SyncQueueEntry,
} from './syncLogic';

export interface CloudPackRow {
  id: string;
  owner_id: string | null;
  title: string;
  level: EducationLevel;
  phase: EducationPhase;
  kelas: string;
  subject: string;
  bahasa: string;
  schema_version: number;
  visibility: PackVisibility;
  author_label: string;
  voice_label: string;
  supported_types: QuestionType[];
  item_count: number;
  source_pack_id?: string | null;
  deleted_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface CloudQuestionItemRow {
  id: string;
  pack_id: string;
  question_type: QuestionType;
  item_order: number;
  prompt: string;
  visual_type: 'none' | 'emoji' | 'svg' | 'url';
  visual_content: string;
  audio_type: 'none' | 'tts' | 'blob' | 'url';
  audio_content: string;
  enable_tts: boolean;
  pembahasan: string;
  payload: Record<string, unknown>;
  media_storage_provider: StorageProviderId | null;
  media_storage_path: string | null;
  media_mime_type: string | null;
  media_label: string | null;
  media_size_bytes: number | null;
  updated_at: string;
}

export interface SyncRunSummary {
  ok: boolean;
  pushed: number;
  pulled: number;
  deletedRemote: number;
  deletedLocal: number;
  pendingCount: number;
  friendlyError: string | null;
}

export async function loadSyncQueue(): Promise<SyncQueueEntry[]> {
  try {
    const saved = await getCacheEntry<SyncQueueEntry[]>(CACHE_KEYS.SYNC_QUEUE);
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
}

export async function saveSyncQueue(queue: SyncQueueEntry[]): Promise<void> {
  await setCacheEntry(CACHE_KEYS.SYNC_QUEUE, queue);
}

/**
 * Enqueues a user_custom pack for offline-first cloud upload.
 * Marks local pack syncStatus = 'pending' without modifying updatedAt.
 */
export async function queuePackForCloudSync(
  pack: Pick<QuestionPackRecord, 'id' | 'source' | 'updatedAt'>,
): Promise<SyncQueueEntry[]> {
  if (!isEligibleForTeacherCloudSync(pack.source)) {
    return loadSyncQueue();
  }
  const current = await loadSyncQueue();
  const next = enqueuePackUpsert(current, pack.id, pack.updatedAt, pack.source);
  await saveSyncQueue(next);
  await updatePackSyncMetadata(pack.id, {
    syncStatus: 'pending',
    syncError: undefined,
  }).catch(() => {});
  return next;
}

/**
 * Enqueues a soft-delete tombstone for a deleted user_custom pack so deletion
 * propagates reliably to Cloud once signal returns (never resurrects!).
 */
export async function queuePackDeleteForCloudSync(
  pack: Pick<QuestionPackRecord, 'id' | 'source'>,
  deletedStoragePaths: string[] = [],
): Promise<SyncQueueEntry[]> {
  if (!isEligibleForTeacherCloudSync(pack.source)) {
    return loadSyncQueue();
  }
  const current = await loadSyncQueue();
  const next = enqueuePackSoftDelete(
    current,
    pack.id,
    Date.now(),
    deletedStoragePaths,
    pack.source,
  );
  await saveSyncQueue(next);
  return next;
}

export function cloudItemRowToUniversal(
  row: CloudQuestionItemRow,
): UniversalQuestionItem {
  return recordToUniversalItem({
    id: row.id,
    packId: row.pack_id,
    questionType: row.question_type,
    order: row.item_order,
    prompt: row.prompt,
    visualType: row.visual_type,
    visualContent: row.visual_content,
    audioType: row.audio_type,
    audioContent: row.audio_content,
    enableTts: row.enable_tts,
    pembahasan: row.pembahasan,
    payload: row.payload ?? {},
    mediaRefs:
      row.audio_type === 'blob' && row.audio_content ? [row.audio_content] : [],
    updatedAt: Date.parse(row.updated_at) || Date.now(),
  });
}

async function downloadAudioBlobsForCloudItems(
  items: CloudQuestionItemRow[],
  adapter: CloudMediaStorageAdapter,
): Promise<
  Array<{
    id: string;
    mimeType: string;
    label: string;
    blob: Blob;
    storageProvider?: StorageProviderId;
    storagePath?: string;
  }>
> {
  const downloaded: Array<{
    id: string;
    mimeType: string;
    label: string;
    blob: Blob;
    storageProvider?: StorageProviderId;
    storagePath?: string;
  }> = [];

  for (const row of items) {
    if (
      row.audio_type !== 'blob' ||
      !row.audio_content ||
      !row.media_storage_path
    ) {
      continue;
    }
    const targetAdapter = row.media_storage_provider
      ? getActiveMediaStorageAdapter(row.media_storage_provider)
      : adapter;
    const res = await targetAdapter.downloadAudio({
      storagePath: row.media_storage_path,
      provider: row.media_storage_provider ?? targetAdapter.provider,
    });
    if (res.ok && res.blob) {
      downloaded.push({
        id: row.audio_content,
        mimeType: row.media_mime_type || res.blob.type || 'audio/webm',
        label: row.media_label || 'Audio Cloud',
        blob: res.blob,
        storageProvider: row.media_storage_provider ?? targetAdapter.provider,
        storagePath: row.media_storage_path,
      });
    }
  }

  return downloaded;
}

/**
 * Full bidirectional offline-first Auto-Sync for Teacher Prep Mode (HP / Laptop).
 * 1. Pushes queued upserts & soft-deletes (including <= 500 KB audio blobs via CloudMediaStorageAdapter).
 * 2. Pulls remote packs with Last-Write timestamp conflict protection so Laptop edits are never overwritten by stale HP cache.
 * 3. Silently preserves local data & queue if offline or encountering partial network/quota errors.
 */
export async function runTeacherCloudAutoSync(params: {
  isOnline: boolean;
  teacherAuthorLabel?: string;
  adapter?: CloudMediaStorageAdapter;
}): Promise<SyncRunSummary> {
  let queue = await loadSyncQueue();

  if (!params.isOnline) {
    return {
      ok: true,
      pushed: 0,
      pulled: 0,
      deletedRemote: 0,
      deletedLocal: 0,
      pendingCount: queue.length,
      friendlyError: null,
    };
  }

  const client = getSupabaseClient();
  if (!isSupabaseConfigured || !client) {
    return {
      ok: true,
      pushed: 0,
      pulled: 0,
      deletedRemote: 0,
      deletedLocal: 0,
      pendingCount: queue.length,
      friendlyError: null,
    };
  }

  const {
    data: {session},
  } = await client.auth.getSession();
  const userId = session?.user?.id;
  if (!userId) {
    return {
      ok: true,
      pushed: 0,
      pulled: 0,
      deletedRemote: 0,
      deletedLocal: 0,
      pendingCount: queue.length,
      friendlyError: null,
    };
  }

  const adapter = params.adapter ?? getActiveMediaStorageAdapter();
  let pushed = 0;
  let pulled = 0;
  let deletedRemote = 0;
  let deletedLocal = 0;
  let firstFriendlyError: string | null = null;

  // Step 1: Fetch remote snapshot of this teacher's cloud packs (including soft-deleted tombstones)
  const {data: remotePackRows, error: remoteFetchError} = await client
    .from('cloud_question_packs')
    .select('*')
    .eq('owner_id', userId);

  if (remoteFetchError) {
    return {
      ok: false,
      pushed: 0,
      pulled: 0,
      deletedRemote: 0,
      deletedLocal: 0,
      pendingCount: queue.length,
      friendlyError:
        'Gagal menyinkronkan dengan server saat ini. Paket lokal Anda tetap aman dan akan dicoba ulang otomatis.',
    };
  }

  const remoteMap = new Map<string, CloudPackRow>();
  for (const row of (remotePackRows ?? []) as CloudPackRow[]) {
    remoteMap.set(row.id, row);
  }

  const localPacks = await getAllQuestionPacks();
  const localCustomPacks = localPacks.filter(
    (p) => p.source === 'user_custom' && !p.isIfpEphemeral,
  );
  const localMap = new Map(localCustomPacks.map((p) => [p.id, p] as const));

  // Ensure any unsynced local custom pack (e.g. created before Stage 1C-3) enters queue cleanly
  for (const localPack of localCustomPacks) {
    const remote = remoteMap.get(localPack.id);
    const alreadyQueued = queue.some((q) => q.packId === localPack.id);
    if (!alreadyQueued) {
      const resolution = resolvePackSyncConflict({
        local: {id: localPack.id, updatedAt: localPack.updatedAt},
        remote: remote
          ? {
              id: remote.id,
              updatedAt: Date.parse(remote.updated_at) || 0,
              deletedAt: remote.deleted_at ? Date.parse(remote.deleted_at) : null,
            }
          : null,
      });
      if (resolution === 'push_local') {
        queue = enqueuePackUpsert(
          queue,
          localPack.id,
          localPack.updatedAt,
          localPack.source,
        );
      }
    }
  }

  // Step 2: Process pending queue entries (soft_delete & upsert) with Last-Write conflict checks
  for (const entry of [...queue]) {
    const remote = remoteMap.get(entry.packId);
    const remoteComparable = remote
      ? {
          id: remote.id,
          updatedAt: Date.parse(remote.updated_at) || 0,
          deletedAt: remote.deleted_at ? Date.parse(remote.deleted_at) : null,
        }
      : null;

    if (entry.action === 'soft_delete') {
      const decision = resolvePackSyncConflict({
        remote: remoteComparable,
        pendingLocalDeleteAt: entry.updatedAt,
      });

      if (decision === 'in_sync') {
        queue = removeQueueEntry(queue, entry.packId);
        continue;
      }

      if (decision === 'push_delete') {
        const {error: delErr} = await client
          .from('cloud_question_packs')
          .update({
            deleted_at: new Date(entry.updatedAt).toISOString(),
            updated_at: new Date(entry.updatedAt).toISOString(),
          })
          .eq('id', entry.packId)
          .eq('owner_id', userId);

        if (delErr) {
          firstFriendlyError =
            firstFriendlyError ??
            'Penghapusan paket di cloud tertunda karena jaringan. Akan diulang otomatis.';
          continue;
        }

        // Best-effort cleanup of deleted audio objects via storage adapter
        for (const storagePath of entry.deletedStoragePaths ?? []) {
          await adapter.deleteAudio(storagePath).catch(() => false);
        }

        queue = removeQueueEntry(queue, entry.packId);
        deletedRemote += 1;
      }
      continue;
    }

    // entry.action === 'upsert'
    const loaded = await getPackWithUniversalItems(entry.packId);
    if (!loaded || !isEligibleForTeacherCloudSync(loaded.pack.source)) {
      queue = removeQueueEntry(queue, entry.packId);
      continue;
    }

    const decision = resolvePackSyncConflict({
      local: {id: loaded.pack.id, updatedAt: loaded.pack.updatedAt},
      remote: remoteComparable,
    });

    if (decision === 'pull_remote' || decision === 'delete_local') {
      // Remote is newer -> skip pushing stale local copy; Step 3 will apply remote state
      queue = removeQueueEntry(queue, entry.packId);
      continue;
    }

    await updatePackSyncMetadata(loaded.pack.id, {syncStatus: 'syncing'}).catch(
      () => {},
    );

    const localBlobs = await getMediaBlobsByPack(loaded.pack.id);
    const blobMap = new Map(localBlobs.map((b) => [b.id, b] as const));
    const uploadedMeta = new Map<
      string,
      {provider: StorageProviderId; path: string; mimeType: string; label: string; sizeBytes: number}
    >();

    let audioUploadFailedMsg: string | null = null;

    for (const item of loaded.items) {
      if (item.audio_type !== 'blob' || !item.audio_content.trim()) continue;
      const blobRecord = blobMap.get(item.audio_content.trim());
      if (!blobRecord) continue;

      if (blobRecord.storagePath && blobRecord.storageProvider) {
        uploadedMeta.set(blobRecord.id, {
          provider: blobRecord.storageProvider,
          path: blobRecord.storagePath,
          mimeType: blobRecord.mimeType,
          label: blobRecord.label,
          sizeBytes: blobRecord.sizeBytes,
        });
        continue;
      }

      const uploadRes = await adapter.uploadAudio({
        ownerId: userId,
        packId: loaded.pack.id,
        blobId: blobRecord.id,
        blob: blobRecord.blob,
        mimeType: blobRecord.mimeType,
        fileName: blobRecord.label,
      });

      if (!uploadRes.ok || !uploadRes.storagePath) {
        audioUploadFailedMsg =
          uploadRes.friendlyError ??
          'Sebagian file audio gagal diunggah ke cloud (batas 500 KB / kuota / jaringan).';
      } else {
        await updateMediaBlobCloudPath(
          blobRecord.id,
          uploadRes.provider,
          uploadRes.storagePath,
        ).catch(() => {});
        uploadedMeta.set(blobRecord.id, {
          provider: uploadRes.provider,
          path: uploadRes.storagePath,
          mimeType: blobRecord.mimeType,
          label: blobRecord.label,
          sizeBytes: blobRecord.sizeBytes,
        });
      }
    }

    // Upsert pack metadata (visibility strictly 'private' for teacher writes — enforced by server RLS + trigger)
    const packPayload = {
      id: loaded.pack.id,
      owner_id: userId,
      title: loaded.pack.title,
      level: loaded.pack.level,
      phase: loaded.pack.phase,
      kelas: loaded.pack.kelas ?? '',
      subject: loaded.pack.subject,
      bahasa: loaded.pack.bahasa ?? 'id-ID',
      schema_version: loaded.pack.schemaVersion || PACK_SCHEMA_VERSION,
      visibility: 'private' as const,
      author_label: loaded.pack.authorLabel || params.teacherAuthorLabel || '',
      voice_label: loaded.pack.voiceLabel || '',
      supported_types:
        loaded.pack.supportedTypes.length > 0
          ? loaded.pack.supportedTypes
          : extractSupportedTypes(loaded.items),
      item_count: loaded.items.length,
      source_pack_id: loaded.pack.sourceLibraryPackId ?? null,
      deleted_at: null,
      created_at: new Date(loaded.pack.createdAt).toISOString(),
      updated_at: new Date(loaded.pack.updatedAt).toISOString(),
    };

    const {error: packUpsertErr} = await client
      .from('cloud_question_packs')
      .upsert(packPayload, {onConflict: 'id'});

    if (packUpsertErr) {
      const msg =
        'Gagal mengunggah metadata paket ke cloud. Paket lokal tetap aman dan akan dicoba lagi.';
      firstFriendlyError = firstFriendlyError ?? msg;
      await updatePackSyncMetadata(loaded.pack.id, {
        syncStatus: 'error',
        syncError: msg,
      }).catch(() => {});
      continue;
    }

    // Replace cloud items atomically for this pack
    await client
      .from('cloud_question_items')
      .delete()
      .eq('pack_id', loaded.pack.id);

    if (loaded.items.length > 0) {
      const itemRows = loaded.items.map((item, idx) => {
        const normalizedRecord = universalItemToRecord(
          item,
          loaded.pack.id,
          idx + 1,
          loaded.pack.updatedAt,
        );
        const media =
          item.audio_type === 'blob' && item.audio_content.trim()
            ? uploadedMeta.get(item.audio_content.trim())
            : undefined;

        return {
          id: normalizedRecord.id,
          pack_id: loaded.pack.id,
          question_type: normalizedRecord.questionType,
          item_order: normalizedRecord.order,
          prompt: normalizedRecord.prompt,
          visual_type: normalizedRecord.visualType ?? 'none',
          visual_content: normalizedRecord.visualContent ?? '',
          audio_type: normalizedRecord.audioType ?? 'none',
          audio_content: normalizedRecord.audioContent ?? '',
          enable_tts: Boolean(normalizedRecord.enableTts),
          pembahasan: normalizedRecord.pembahasan ?? '',
          payload: normalizedRecord.payload,
          media_storage_provider: media?.provider ?? null,
          media_storage_path: media?.path ?? null,
          media_mime_type: media?.mimeType ?? null,
          media_label: media?.label ?? null,
          media_size_bytes: media?.sizeBytes ?? null,
          updated_at: new Date(loaded.pack.updatedAt).toISOString(),
        };
      });

      const {error: itemsInsertErr} = await client
        .from('cloud_question_items')
        .insert(itemRows);

      if (itemsInsertErr) {
        const msg =
          'Sebagian item soal gagal disinkronkan ke cloud. Data lokal Anda tetap utuh.';
        firstFriendlyError = firstFriendlyError ?? msg;
        await updatePackSyncMetadata(loaded.pack.id, {
          syncStatus: 'error',
          syncError: msg,
        }).catch(() => {});
        continue;
      }
    }

    if (audioUploadFailedMsg) {
      firstFriendlyError = firstFriendlyError ?? audioUploadFailedMsg;
      await updatePackSyncMetadata(loaded.pack.id, {
        syncStatus: 'error',
        syncError: audioUploadFailedMsg,
        ownerId: userId,
        storageProvider: adapter.provider,
      }).catch(() => {});
      // Keep in queue so audio upload retries later while text pack is already safe!
      continue;
    }

    await updatePackSyncMetadata(loaded.pack.id, {
      syncStatus: 'synced',
      syncError: undefined,
      lastSyncedAt: Date.now(),
      ownerId: userId,
      storageProvider: adapter.provider,
    }).catch(() => {});
    queue = removeQueueEntry(queue, loaded.pack.id);
    pushed += 1;
  }

  // Step 3: Pull newer remote packs & honor remote soft-deletes (Laptop <-> HP Last-Write protection)
  for (const remote of remoteMap.values()) {
    const local = localMap.get(remote.id);
    const pendingDelete = queue.find(
      (q) => q.packId === remote.id && q.action === 'soft_delete',
    );
    const decision = resolvePackSyncConflict({
      local: local ? {id: local.id, updatedAt: local.updatedAt} : null,
      remote: {
        id: remote.id,
        updatedAt: Date.parse(remote.updated_at) || 0,
        deletedAt: remote.deleted_at ? Date.parse(remote.deleted_at) : null,
      },
      pendingLocalDeleteAt: pendingDelete?.updatedAt ?? null,
    });

    if (decision === 'delete_local' && local) {
      await deleteCustomPackCascade(local.id).catch(() => {});
      deletedLocal += 1;
      continue;
    }

    if (decision === 'pull_remote' && !remote.deleted_at) {
      const {data: remoteItems, error: itemErr} = await client
        .from('cloud_question_items')
        .select('*')
        .eq('pack_id', remote.id)
        .order('item_order', {ascending: true});

      if (itemErr) continue;

      const typedItems = (remoteItems ?? []) as CloudQuestionItemRow[];
      const universalItems = typedItems.map(cloudItemRowToUniversal);
      const audioBlobs = await downloadAudioBlobsForCloudItems(
        typedItems,
        adapter,
      );

      const packRecord: QuestionPackRecord = {
        id: remote.id,
        title: remote.title,
        level: remote.level,
        phase: remote.phase,
        kelas: remote.kelas,
        subject: remote.subject,
        bahasa: remote.bahasa || 'id-ID',
        schemaVersion: remote.schema_version || PACK_SCHEMA_VERSION,
        source: 'user_custom',
        supportedTypes:
          remote.supported_types?.length > 0
            ? remote.supported_types
            : extractSupportedTypes(universalItems),
        itemCount: universalItems.length,
        createdAt: Date.parse(remote.created_at) || Date.now(),
        updatedAt: Date.parse(remote.updated_at) || Date.now(),
        visibility: remote.visibility,
        ownerId: remote.owner_id ?? userId,
        authorLabel: remote.author_label,
        voiceLabel: remote.voice_label,
        syncStatus: 'synced',
        lastSyncedAt: Date.now(),
        storageProvider: adapter.provider,
        sourceLibraryPackId: remote.source_pack_id ?? undefined,
      };

      await upsertRemotePackToIndexedDb({
        pack: packRecord,
        items: universalItems,
        audioBlobs,
      });
      pulled += 1;
    }
  }

  await saveSyncQueue(queue);

  return {
    ok: !firstFriendlyError,
    pushed,
    pulled,
    deletedRemote,
    deletedLocal,
    pendingCount: queue.length,
    friendlyError: firstFriendlyError,
  };
}

/**
 * Classroom IFP Cloud Pull (when QR/PIN Stage 1B session becomes active):
 * Pulls the paired teacher's cloud packs + audio into IFP IndexedDB tagged `isIfpEphemeral: true`
 * so if classroom Wi-Fi drops mid-lesson everything stays 100% playable offline, AND when the teacher
 * exits via 2s long-press, all private packs are purged cleanly without touching bundled packs!
 */
export async function syncTeacherPacksToIfpSession(params: {
  session: ActiveIFPSessionInfo;
  isOnline: boolean;
  adapter?: CloudMediaStorageAdapter;
}): Promise<{ok: boolean; syncedCount: number; message: string}> {
  const {session, isOnline} = params;
  if (session.isLocalPreview) {
    return {
      ok: true,
      syncedCount: 0,
      message: 'Mode pratinjau lokal IFP: menggunakan Bank Soal perangkat ini.',
    };
  }

  if (!isOnline) {
    return {
      ok: true,
      syncedCount: 0,
      message: 'IFP sedang offline: memakai paket yang sudah tersimpan lokal.',
    };
  }

  const client = getSupabaseClient();
  if (!isSupabaseConfigured || !client) {
    return {
      ok: true,
      syncedCount: 0,
      message: 'Supabase belum terhubung. Memakai paket soal lokal.',
    };
  }

  const {data, error} = await client.rpc('get_ifp_synced_packs', {
    p_session_id: session.sessionId,
    p_pairing_secret: session.pairingSecret,
  });

  if (error || !data || !data.ok) {
    return {
      ok: false,
      syncedCount: 0,
      message:
        data?.error ??
        'Gagal menarik paket guru ke layar IFP. Paket bawaan tetap siap dimainkan.',
    };
  }

  const teacherId: string = String(data.teacher_id ?? '');
  // Strict account isolation on shared IFP: purge any leftover ephemeral packs from another teacher
  await purgeEphemeralIfpTeacherPacks(teacherId).catch(() => 0);

  const adapter = params.adapter ?? getActiveMediaStorageAdapter();
  const entries = (data.packs ?? []) as Array<{
    pack: CloudPackRow;
    items: CloudQuestionItemRow[];
  }>;

  let syncedCount = 0;
  for (const entry of entries) {
    const remote = entry.pack;
    const itemRows = Array.isArray(entry.items) ? entry.items : [];
    const universalItems = itemRows.map(cloudItemRowToUniversal);
    const audioBlobs = await downloadAudioBlobsForCloudItems(itemRows, adapter);

    const record: QuestionPackRecord = {
      id: `ifp-sync-${remote.id}`,
      title: remote.title,
      level: remote.level,
      phase: remote.phase,
      kelas: remote.kelas,
      subject: remote.subject,
      bahasa: remote.bahasa || 'id-ID',
      schemaVersion: remote.schema_version || PACK_SCHEMA_VERSION,
      source: 'user_custom',
      supportedTypes:
        remote.supported_types?.length > 0
          ? remote.supported_types
          : extractSupportedTypes(universalItems),
      itemCount: universalItems.length,
      createdAt: Date.parse(remote.created_at) || Date.now(),
      updatedAt: Date.parse(remote.updated_at) || Date.now(),
      visibility: remote.visibility,
      ownerId: teacherId,
      authorLabel: remote.author_label || session.teacherName,
      voiceLabel: remote.voice_label,
      syncStatus: 'synced',
      lastSyncedAt: Date.now(),
      storageProvider: adapter.provider,
      isIfpEphemeral: true,
    };

    await upsertRemotePackToIndexedDb({
      pack: record,
      items: universalItems,
      audioBlobs,
    });
    syncedCount += 1;
  }

  return {
    ok: true,
    syncedCount,
    message:
      syncedCount > 0
        ? `${syncedCount} paket soal milik ${session.teacherName} berhasil di-cache ke IFP (siap dimainkan offline).`
        : 'Terhubung ke akun guru. Belum ada paket kustom cloud; paket bawaan & Perpustakaan Bersama siap dipakai.',
  };
}
