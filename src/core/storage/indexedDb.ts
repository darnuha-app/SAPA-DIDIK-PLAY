import {BUNDLED_STARTER_PACKS} from '../questions/starterPacks';
import {
  extractSupportedTypes,
  recordToUniversalItem,
  universalItemToRecord,
  type UniversalPackMetadata,
  type UniversalQuestionItem,
} from '../questions/universalSchema';
import {canDeletePack, evaluatePackWritePermission} from './packProtection';
import {
  CACHE_KEYS,
  DB_NAME,
  DB_VERSION,
  DEFAULT_DEVICE_PREFERENCES,
  DEFAULT_TEACHER_PROFILE,
  PACK_SCHEMA_VERSION,
  SESSION_SCORES_STORE,
  STORE_NAMES,
  type DevicePreferences,
  type LocalScoreHistoryRecord,
  type LocalTeacherProfile,
  type MediaBlobRecord,
  type QuestionItemRecord,
  type QuestionPackRecord,
  type SessionLicenseCacheRecord,
  type SessionScoreRecord,
  type StoreCounts,
  type StoreName,
} from './schema';

let dbPromise: Promise<IDBDatabase> | null = null;

function wrapRequest<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(request.error ?? new Error('Operasi IndexedDB gagal.'));
  });
}

function wrapTransaction(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () =>
      reject(tx.error ?? new Error('Transaksi IndexedDB gagal.'));
    tx.onabort = () =>
      reject(tx.error ?? new Error('Transaksi IndexedDB dibatalkan.'));
  });
}

function applyMigrations(
  db: IDBDatabase,
  oldVersion: number,
  _newVersion: number | null,
): void {
  if (oldVersion < 1) {
    // 1. Metadata Paket Soal
    if (!db.objectStoreNames.contains(STORE_NAMES.QUESTION_PACKS)) {
      const packsStore = db.createObjectStore(STORE_NAMES.QUESTION_PACKS, {
        keyPath: 'id',
      });
      packsStore.createIndex('by_phase', 'phase', {unique: false});
      packsStore.createIndex('by_source', 'source', {unique: false});
      packsStore.createIndex('by_level', 'level', {unique: false});
    }

    // 2. Item Soal (terhubung ke packId, tanpa binary media inline)
    if (!db.objectStoreNames.contains(STORE_NAMES.QUESTION_ITEMS)) {
      const itemsStore = db.createObjectStore(STORE_NAMES.QUESTION_ITEMS, {
        keyPath: 'id',
      });
      itemsStore.createIndex('by_packId', 'packId', {unique: false});
      itemsStore.createIndex('by_questionType', 'questionType', {unique: false});
    }

    // 3. Media / Audio Blobs (terpisah mutlak dari item soal)
    if (!db.objectStoreNames.contains(STORE_NAMES.MEDIA_BLOBS)) {
      const mediaStore = db.createObjectStore(STORE_NAMES.MEDIA_BLOBS, {
        keyPath: 'id',
      });
      mediaStore.createIndex('by_packId', 'packId', {unique: false});
      mediaStore.createIndex('by_kind', 'kind', {unique: false});
    }

    // 4. Cache Sesi & Lisensi
    if (!db.objectStoreNames.contains(STORE_NAMES.SESSION_LICENSE_CACHE)) {
      db.createObjectStore(STORE_NAMES.SESSION_LICENSE_CACHE, {
        keyPath: 'key',
      });
    }

    // 5. Riwayat & Skor Lokal
    if (!db.objectStoreNames.contains(STORE_NAMES.LOCAL_SCORES_HISTORY)) {
      const scoresStore = db.createObjectStore(STORE_NAMES.LOCAL_SCORES_HISTORY, {
        keyPath: 'id',
      });
      scoresStore.createIndex('by_gameId', 'gameId', {unique: false});
      scoresStore.createIndex('by_packId', 'packId', {unique: false});
      scoresStore.createIndex('by_completedAt', 'completedAt', {unique: false});
    }
  }

  if (oldVersion < 2) {
    // 6. Riwayat Sesi Permainan Terstruktur (Fase 2+ untuk 20+ game)
    if (!db.objectStoreNames.contains(SESSION_SCORES_STORE)) {
      const sessionScoresStore = db.createObjectStore(SESSION_SCORES_STORE, {
        keyPath: 'id',
      });
      sessionScoresStore.createIndex('by_game_id', 'game_id', {unique: false});
      sessionScoresStore.createIndex('by_package_id', 'package_id', {
        unique: false,
      });
      sessionScoresStore.createIndex('by_completed_at', 'completed_at', {
        unique: false,
      });
    }
  }
}

export function openSapaDidikDB(): Promise<IDBDatabase> {
  if (dbPromise) {
    return dbPromise;
  }

  dbPromise = new Promise((resolve, reject) => {
    try {
      if (typeof indexedDB === 'undefined') {
        dbPromise = null;
        reject(new Error('IndexedDB tidak tersedia pada peramban ini.'));
        return;
      }

      const request = indexedDB.open(DB_NAME, DB_VERSION);

      request.onupgradeneeded = (event) => {
        const db = request.result;
        applyMigrations(db, event.oldVersion, event.newVersion);
      };

      request.onsuccess = () => {
        const db = request.result;
        db.onversionchange = () => {
          db.close();
          dbPromise = null;
        };
        resolve(db);
      };

      request.onerror = () => {
        dbPromise = null;
        reject(request.error ?? new Error('Gagal membuka database lokal.'));
      };

      request.onblocked = () => {
        // Another tab is holding an older connection; wait gracefully.
      };
    } catch (err) {
      dbPromise = null;
      reject(err);
    }
  });

  return dbPromise;
}

/**
 * Seeds bundled SD starter packs (Fase A, B, C) idempotently and upgrades
 * older bundled schema versions without ever touching user_custom packs.
 */
export async function ensureSeedData(): Promise<void> {
  const db = await openSapaDidikDB();
  const tx = db.transaction(
    [
      STORE_NAMES.QUESTION_PACKS,
      STORE_NAMES.QUESTION_ITEMS,
      STORE_NAMES.SESSION_LICENSE_CACHE,
    ],
    'readwrite',
  );

  const packsStore = tx.objectStore(STORE_NAMES.QUESTION_PACKS);
  const itemsStore = tx.objectStore(STORE_NAMES.QUESTION_ITEMS);
  const cacheStore = tx.objectStore(STORE_NAMES.SESSION_LICENSE_CACHE);

  const currentBundledIds = new Set(
    BUNDLED_STARTER_PACKS.map((entry) => entry.pack.id),
  );

  // Clean up retired v1 bundled-only placeholder packs during bundled upgrade (never touches user_custom)
  const existingPacks = (await wrapRequest(
    packsStore.getAll(),
  )) as QuestionPackRecord[];
  for (const existing of existingPacks) {
    if (
      existing.source === 'bundled' &&
      existing.schemaVersion < PACK_SCHEMA_VERSION &&
      !currentBundledIds.has(existing.id)
    ) {
      packsStore.delete(existing.id);
      const oldKeys = (await wrapRequest(
        itemsStore.index('by_packId').getAllKeys(existing.id),
      )) as IDBValidKey[];
      for (const key of oldKeys) {
        itemsStore.delete(key);
      }
    }
  }

  for (const {pack, items} of BUNDLED_STARTER_PACKS) {
    const existing = (await wrapRequest(packsStore.get(pack.id))) as
      | QuestionPackRecord
      | undefined;
    const permission = evaluatePackWritePermission(existing, pack);
    const shouldWrite =
      permission.allowed &&
      (!existing || existing.schemaVersion < pack.schemaVersion);

    if (shouldWrite) {
      packsStore.put(pack);
      for (const item of items) {
        itemsStore.put(item);
      }
    }
  }

  const existingProfile = await wrapRequest(
    cacheStore.get(CACHE_KEYS.TEACHER_PROFILE),
  );
  if (!existingProfile) {
    const record: SessionLicenseCacheRecord<LocalTeacherProfile> = {
      key: CACHE_KEYS.TEACHER_PROFILE,
      value: DEFAULT_TEACHER_PROFILE,
      updatedAt: Date.now(),
      expiresAt: null,
    };
    cacheStore.put(record);
  }

  const existingPrefs = await wrapRequest(
    cacheStore.get(CACHE_KEYS.DEVICE_PREFERENCES),
  );
  if (!existingPrefs) {
    const record: SessionLicenseCacheRecord<DevicePreferences> = {
      key: CACHE_KEYS.DEVICE_PREFERENCES,
      value: DEFAULT_DEVICE_PREFERENCES,
      updatedAt: Date.now(),
      expiresAt: null,
    };
    cacheStore.put(record);
  }

  await wrapTransaction(tx);
}

export async function getAllQuestionPacks(): Promise<QuestionPackRecord[]> {
  const db = await openSapaDidikDB();
  const tx = db.transaction(STORE_NAMES.QUESTION_PACKS, 'readonly');
  const packs = (await wrapRequest(
    tx.objectStore(STORE_NAMES.QUESTION_PACKS).getAll(),
  )) as QuestionPackRecord[];
  return packs.sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function saveQuestionPack(pack: QuestionPackRecord): Promise<void> {
  const db = await openSapaDidikDB();
  const tx = db.transaction(STORE_NAMES.QUESTION_PACKS, 'readwrite');
  const store = tx.objectStore(STORE_NAMES.QUESTION_PACKS);
  const existing = (await wrapRequest(store.get(pack.id))) as
    | QuestionPackRecord
    | undefined;

  const decision = evaluatePackWritePermission(existing, pack);
  if (!decision.allowed) {
    tx.abort();
    throw new Error(decision.reason ?? 'Gagal menyimpan paket soal.');
  }

  store.put(pack);
  await wrapTransaction(tx);
}

export async function saveQuestionItem(item: QuestionItemRecord): Promise<void> {
  const db = await openSapaDidikDB();
  const tx = db.transaction(STORE_NAMES.QUESTION_ITEMS, 'readwrite');
  tx.objectStore(STORE_NAMES.QUESTION_ITEMS).put(item);
  await wrapTransaction(tx);
}

export async function getQuestionItemsByPack(
  packId: string,
): Promise<QuestionItemRecord[]> {
  const db = await openSapaDidikDB();
  const tx = db.transaction(STORE_NAMES.QUESTION_ITEMS, 'readonly');
  const index = tx.objectStore(STORE_NAMES.QUESTION_ITEMS).index('by_packId');
  const items = (await wrapRequest(index.getAll(packId))) as QuestionItemRecord[];
  return items.sort((a, b) => a.order - b.order);
}

/**
 * Atomically saves a user_custom pack, replaces its linked question items,
 * persists any newly attached audio blobs, and deletes orphaned media_blobs
 * no longer referenced by any question in this pack.
 */
export async function savePackWithUniversalItems(params: {
  packId?: string;
  metadata: UniversalPackMetadata;
  items: UniversalQuestionItem[];
  stagedBlobs?: Array<{
    id: string;
    kind: 'audio' | 'svg' | 'image';
    mimeType: string;
    label: string;
    blob: Blob;
  }>;
}): Promise<QuestionPackRecord> {
  const db = await openSapaDidikDB();
  const now = Date.now();
  const packId =
    params.packId ??
    `custom-pack-${now}-${Math.random().toString(36).slice(2, 6)}`;

  const tx = db.transaction(
    [
      STORE_NAMES.QUESTION_PACKS,
      STORE_NAMES.QUESTION_ITEMS,
      STORE_NAMES.MEDIA_BLOBS,
    ],
    'readwrite',
  );
  const packsStore = tx.objectStore(STORE_NAMES.QUESTION_PACKS);
  const itemsStore = tx.objectStore(STORE_NAMES.QUESTION_ITEMS);
  const mediaStore = tx.objectStore(STORE_NAMES.MEDIA_BLOBS);

  const existing = (await wrapRequest(packsStore.get(packId))) as
    | QuestionPackRecord
    | undefined;

  const nextPack: QuestionPackRecord = {
    id: packId,
    title: params.metadata.judul_paket.trim() || 'Paket Soal Kustom',
    level: params.metadata.jenjang,
    phase: params.metadata.fase,
    kelas: params.metadata.kelas,
    subject: params.metadata.mapel.trim() || 'Umum',
    bahasa: params.metadata.bahasa || 'id-ID',
    schemaVersion: PACK_SCHEMA_VERSION,
    source: 'user_custom',
    supportedTypes: extractSupportedTypes(params.items),
    itemCount: params.items.length,
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
  };

  const decision = evaluatePackWritePermission(existing, nextPack);
  if (!decision.allowed) {
    tx.abort();
    throw new Error(decision.reason ?? 'Paket bawaan tidak dapat ditimpa.');
  }

  packsStore.put(nextPack);

  const existingKeys = (await wrapRequest(
    itemsStore.index('by_packId').getAllKeys(packId),
  )) as IDBValidKey[];
  for (const key of existingKeys) {
    itemsStore.delete(key);
  }

  const activeBlobIds = new Set<string>();
  params.items.forEach((item, index) => {
    const normalizedId = item.id.startsWith(`${packId}-`)
      ? item.id
      : `${packId}-item-${index + 1}-${Math.random().toString(36).slice(2, 5)}`;
    if (item.audio_type === 'blob' && item.audio_content.trim()) {
      activeBlobIds.add(item.audio_content.trim());
    }
    const record = universalItemToRecord(
      {...item, id: normalizedId},
      packId,
      index + 1,
      now,
    );
    itemsStore.put(record);
  });

  // Save newly staged blobs that are actually referenced by active items
  if (params.stagedBlobs && params.stagedBlobs.length > 0) {
    for (const staged of params.stagedBlobs) {
      if (activeBlobIds.has(staged.id)) {
        const mediaRecord: MediaBlobRecord = {
          id: staged.id,
          packId,
          kind: staged.kind,
          mimeType: staged.mimeType,
          label: staged.label,
          sizeBytes: staged.blob.size,
          blob: staged.blob,
          createdAt: now,
        };
        mediaStore.put(mediaRecord);
      }
    }
  }

  // Automatic Orphan Blob Cleanup: remove blobs belonging to this pack no longer referenced by any item
  const existingBlobs = (await wrapRequest(
    mediaStore.index('by_packId').getAll(packId),
  )) as MediaBlobRecord[];
  for (const blobRecord of existingBlobs) {
    if (!activeBlobIds.has(blobRecord.id)) {
      mediaStore.delete(blobRecord.id);
    }
  }

  await wrapTransaction(tx);
  return nextPack;
}

/**
 * Clones any bundled or user_custom pack (including any attached audio blobs)
 * into a new editable user_custom pack without ever mutating protected seeds.
 */
export async function duplicatePackAsCustom(
  sourcePackId: string,
): Promise<QuestionPackRecord> {
  const db = await openSapaDidikDB();
  const readTx = db.transaction(
    [
      STORE_NAMES.QUESTION_PACKS,
      STORE_NAMES.QUESTION_ITEMS,
      STORE_NAMES.MEDIA_BLOBS,
    ],
    'readonly',
  );
  const sourcePack = (await wrapRequest(
    readTx.objectStore(STORE_NAMES.QUESTION_PACKS).get(sourcePackId),
  )) as QuestionPackRecord | undefined;

  if (!sourcePack) {
    throw new Error('Paket sumber tidak ditemukan.');
  }

  const sourceItems = (await wrapRequest(
    readTx
      .objectStore(STORE_NAMES.QUESTION_ITEMS)
      .index('by_packId')
      .getAll(sourcePackId),
  )) as QuestionItemRecord[];

  const sourceBlobs = (await wrapRequest(
    readTx
      .objectStore(STORE_NAMES.MEDIA_BLOBS)
      .index('by_packId')
      .getAll(sourcePackId),
  )) as MediaBlobRecord[];

  const blobMap = new Map<string, MediaBlobRecord>();
  for (const b of sourceBlobs) {
    blobMap.set(b.id, b);
  }

  const stagedBlobs: Array<{
    id: string;
    kind: 'audio' | 'svg' | 'image';
    mimeType: string;
    label: string;
    blob: Blob;
  }> = [];

  const orderedItems = sourceItems
    .sort((a, b) => a.order - b.order)
    .map((record, idx) => {
      const universal = recordToUniversalItem(record);
      if (universal.audio_type === 'blob' && universal.audio_content) {
        const originalBlob = blobMap.get(universal.audio_content);
        if (originalBlob) {
          const clonedBlobId = `audio-clone-${Date.now().toString(36)}-${idx}-${Math.random().toString(36).slice(2, 6)}`;
          stagedBlobs.push({
            id: clonedBlobId,
            kind: originalBlob.kind,
            mimeType: originalBlob.mimeType,
            label: originalBlob.label,
            blob: originalBlob.blob,
          });
          return {...universal, audio_content: clonedBlobId};
        }
      }
      return universal;
    });

  const cleanTitle = sourcePack.title.replace(/\s*\(Salinan\)$/i, '').trim();

  return savePackWithUniversalItems({
    metadata: {
      judul_paket: `${cleanTitle} (Salinan)`,
      jenjang: sourcePack.level,
      fase: sourcePack.phase,
      kelas: sourcePack.kelas ?? '',
      mapel: sourcePack.subject,
      bahasa: sourcePack.bahasa ?? 'id-ID',
    },
    items: orderedItems,
    stagedBlobs,
  });
}

export async function getPackWithUniversalItems(packId: string): Promise<{
  pack: QuestionPackRecord;
  items: UniversalQuestionItem[];
} | null> {
  const db = await openSapaDidikDB();
  const tx = db.transaction(
    [STORE_NAMES.QUESTION_PACKS, STORE_NAMES.QUESTION_ITEMS],
    'readonly',
  );
  const pack = (await wrapRequest(
    tx.objectStore(STORE_NAMES.QUESTION_PACKS).get(packId),
  )) as QuestionPackRecord | undefined;

  if (!pack) {
    return null;
  }

  const records = (await wrapRequest(
    tx.objectStore(STORE_NAMES.QUESTION_ITEMS).index('by_packId').getAll(packId),
  )) as QuestionItemRecord[];

  const items = records
    .sort((a, b) => a.order - b.order)
    .map((record) => recordToUniversalItem(record));

  return {pack, items};
}

export async function saveMediaBlob(record: MediaBlobRecord): Promise<void> {
  const db = await openSapaDidikDB();
  const tx = db.transaction(STORE_NAMES.MEDIA_BLOBS, 'readwrite');
  tx.objectStore(STORE_NAMES.MEDIA_BLOBS).put(record);
  await wrapTransaction(tx);
}

export async function getMediaBlobsByPack(
  packId: string,
): Promise<MediaBlobRecord[]> {
  const db = await openSapaDidikDB();
  const tx = db.transaction(STORE_NAMES.MEDIA_BLOBS, 'readonly');
  const index = tx.objectStore(STORE_NAMES.MEDIA_BLOBS).index('by_packId');
  return (await wrapRequest(index.getAll(packId))) as MediaBlobRecord[];
}

export async function getMediaBlobById(
  blobId: string,
): Promise<MediaBlobRecord | null> {
  const db = await openSapaDidikDB();
  const tx = db.transaction(STORE_NAMES.MEDIA_BLOBS, 'readonly');
  const record = (await wrapRequest(
    tx.objectStore(STORE_NAMES.MEDIA_BLOBS).get(blobId),
  )) as MediaBlobRecord | undefined;
  return record ?? null;
}

export async function deleteMediaBlobById(blobId: string): Promise<void> {
  const db = await openSapaDidikDB();
  const tx = db.transaction(STORE_NAMES.MEDIA_BLOBS, 'readwrite');
  tx.objectStore(STORE_NAMES.MEDIA_BLOBS).delete(blobId);
  await wrapTransaction(tx);
}

export async function saveLocalScore(
  record: LocalScoreHistoryRecord,
): Promise<void> {
  const db = await openSapaDidikDB();
  const tx = db.transaction(STORE_NAMES.LOCAL_SCORES_HISTORY, 'readwrite');
  tx.objectStore(STORE_NAMES.LOCAL_SCORES_HISTORY).put(record);
  await wrapTransaction(tx);
}

/**
 * Saves a structured classroom game session result to IndexedDB store `session_scores`
 * (and mirrors a concise summary into `local_scores_history` for backward compatibility).
 */
export async function saveSessionScore(
  record: SessionScoreRecord,
): Promise<void> {
  const db = await openSapaDidikDB();
  const hasSessionStore = db.objectStoreNames.contains(SESSION_SCORES_STORE);
  const storeList: string[] = hasSessionStore
    ? [SESSION_SCORES_STORE, STORE_NAMES.LOCAL_SCORES_HISTORY]
    : [STORE_NAMES.LOCAL_SCORES_HISTORY];

  const tx = db.transaction(storeList, 'readwrite');
  if (hasSessionStore) {
    tx.objectStore(SESSION_SCORES_STORE).put(record);
  }
  const totalAnswered =
    record.correct_count + record.incorrect_count + record.timeout_count;
  const legacySummary: LocalScoreHistoryRecord = {
    id: record.id,
    gameId: record.game_id,
    packId: record.package_id,
    phase: record.phase,
    score: record.correct_count,
    maxScore: Math.max(1, totalAnswered),
    completedAt: record.completed_at,
    synced: record.synced,
    notes: `${record.team_names[0]} vs ${record.team_names[1]} (${record.team_size}v${record.team_size}) · Pemenang: ${record.winner}`,
  };
  tx.objectStore(STORE_NAMES.LOCAL_SCORES_HISTORY).put(legacySummary);
  await wrapTransaction(tx);
}

export async function getSessionScoresByGame(
  gameId: string,
): Promise<SessionScoreRecord[]> {
  const db = await openSapaDidikDB();
  if (!db.objectStoreNames.contains(SESSION_SCORES_STORE)) {
    return [];
  }
  const tx = db.transaction(SESSION_SCORES_STORE, 'readonly');
  const index = tx.objectStore(SESSION_SCORES_STORE).index('by_game_id');
  const rows = (await wrapRequest(
    index.getAll(gameId),
  )) as SessionScoreRecord[];
  return rows.sort((a, b) => b.completed_at - a.completed_at);
}

export async function getRecentLocalScores(): Promise<LocalScoreHistoryRecord[]> {
  const db = await openSapaDidikDB();
  const tx = db.transaction(STORE_NAMES.LOCAL_SCORES_HISTORY, 'readonly');
  const all = (await wrapRequest(
    tx.objectStore(STORE_NAMES.LOCAL_SCORES_HISTORY).getAll(),
  )) as LocalScoreHistoryRecord[];
  return all.sort((a, b) => b.completedAt - a.completedAt);
}

export async function getCacheEntry<T>(key: string): Promise<T | null> {
  const db = await openSapaDidikDB();
  const tx = db.transaction(STORE_NAMES.SESSION_LICENSE_CACHE, 'readonly');
  const record = (await wrapRequest(
    tx.objectStore(STORE_NAMES.SESSION_LICENSE_CACHE).get(key),
  )) as SessionLicenseCacheRecord<T> | undefined;
  return record ? record.value : null;
}

export async function setCacheEntry<T>(
  key: string,
  value: T,
  expiresAt: number | null = null,
): Promise<void> {
  const db = await openSapaDidikDB();
  const tx = db.transaction(STORE_NAMES.SESSION_LICENSE_CACHE, 'readwrite');
  const record: SessionLicenseCacheRecord<T> = {
    key,
    value,
    updatedAt: Date.now(),
    expiresAt,
  };
  tx.objectStore(STORE_NAMES.SESSION_LICENSE_CACHE).put(record);
  await wrapTransaction(tx);
}

export async function getStoreCounts(): Promise<StoreCounts> {
  const db = await openSapaDidikDB();
  const storeNames: StoreName[] = [
    STORE_NAMES.QUESTION_PACKS,
    STORE_NAMES.QUESTION_ITEMS,
    STORE_NAMES.MEDIA_BLOBS,
    STORE_NAMES.SESSION_LICENSE_CACHE,
    STORE_NAMES.LOCAL_SCORES_HISTORY,
  ];

  const tx = db.transaction(storeNames, 'readonly');
  const [packs, items, media, cache, scores] = await Promise.all([
    wrapRequest(tx.objectStore(STORE_NAMES.QUESTION_PACKS).count()),
    wrapRequest(tx.objectStore(STORE_NAMES.QUESTION_ITEMS).count()),
    wrapRequest(tx.objectStore(STORE_NAMES.MEDIA_BLOBS).count()),
    wrapRequest(tx.objectStore(STORE_NAMES.SESSION_LICENSE_CACHE).count()),
    wrapRequest(tx.objectStore(STORE_NAMES.LOCAL_SCORES_HISTORY).count()),
  ]);

  return {
    question_packs: packs,
    question_items: items,
    media_blobs: media,
    session_license_cache: cache,
    local_scores_history: scores,
  };
}

/**
 * Deletes a user_custom pack together with its linked items, separated media blobs, and sandbox scores.
 * Bundled packs are strictly protected.
 */
export async function deleteCustomPackCascade(packId: string): Promise<void> {
  const db = await openSapaDidikDB();
  const tx = db.transaction(
    [
      STORE_NAMES.QUESTION_PACKS,
      STORE_NAMES.QUESTION_ITEMS,
      STORE_NAMES.MEDIA_BLOBS,
      STORE_NAMES.LOCAL_SCORES_HISTORY,
    ],
    'readwrite',
  );

  const packsStore = tx.objectStore(STORE_NAMES.QUESTION_PACKS);
  const pack = (await wrapRequest(packsStore.get(packId))) as
    | QuestionPackRecord
    | undefined;

  const permission = canDeletePack(pack);
  if (!permission.allowed) {
    tx.abort();
    throw new Error(permission.reason ?? 'Paket tidak dapat dihapus.');
  }

  packsStore.delete(packId);

  const itemsIndex = tx
    .objectStore(STORE_NAMES.QUESTION_ITEMS)
    .index('by_packId');
  const items = (await wrapRequest(
    itemsIndex.getAllKeys(packId),
  )) as IDBValidKey[];
  for (const key of items) {
    tx.objectStore(STORE_NAMES.QUESTION_ITEMS).delete(key);
  }

  const mediaIndex = tx.objectStore(STORE_NAMES.MEDIA_BLOBS).index('by_packId');
  const mediaKeys = (await wrapRequest(
    mediaIndex.getAllKeys(packId),
  )) as IDBValidKey[];
  for (const key of mediaKeys) {
    tx.objectStore(STORE_NAMES.MEDIA_BLOBS).delete(key);
  }

  const scoresIndex = tx
    .objectStore(STORE_NAMES.LOCAL_SCORES_HISTORY)
    .index('by_packId');
  const scoreKeys = (await wrapRequest(
    scoresIndex.getAllKeys(packId),
  )) as IDBValidKey[];
  for (const key of scoreKeys) {
    tx.objectStore(STORE_NAMES.LOCAL_SCORES_HISTORY).delete(key);
  }

  await wrapTransaction(tx);
}

/**
 * Writes a complete dummy record set across question_packs, question_items,
 * media_blobs (strictly separated!), and local_scores_history for offline verification.
 */
export async function writeSandboxDummyBundle(): Promise<{
  packId: string;
  itemId: string;
  mediaId: string;
  scoreId: string;
}> {
  const now = Date.now();
  const suffix = String(now).slice(-5);
  const packId = `sandbox-custom-pack-${now}`;
  const itemId = `sandbox-item-${now}`;
  const mediaId = `sandbox-blob-${now}`;
  const scoreId = `sandbox-score-${now}`;

  const dummySvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><circle cx="32" cy="32" r="26" fill="#1D4ED8"/></svg>`;
  const blob = new Blob([dummySvg], {type: 'image/svg+xml'});

  await saveQuestionPack({
    id: packId,
    title: `Paket Uji Offline #${suffix}`,
    level: 'SD',
    phase: 'A',
    subject: 'Uji Sandbox',
    schemaVersion: PACK_SCHEMA_VERSION,
    source: 'user_custom',
    supportedTypes: ['pilihan_ganda', 'media_clue'],
    itemCount: 1,
    createdAt: now,
    updatedAt: now,
  });

  await saveMediaBlob({
    id: mediaId,
    packId,
    kind: 'svg',
    mimeType: 'image/svg+xml',
    label: `Aset Blob Terpisah #${suffix}`,
    sizeBytes: blob.size,
    blob,
    createdAt: now,
  });

  await saveQuestionItem({
    id: itemId,
    packId,
    questionType: 'media_clue',
    order: 1,
    prompt: `Item uji offline #${suffix} dengan referensi media terpisah.`,
    payload: {
      sampleAnswer: 'Lingkaran Biru',
    },
    mediaRefs: [mediaId],
    updatedAt: now,
  });

  await saveLocalScore({
    id: scoreId,
    gameId: 'ergonomic-storage-sandbox',
    packId,
    phase: 'A',
    score: 100,
    maxScore: 100,
    completedAt: now,
    synced: false,
    notes: 'Uji simpan skor offline Tahap 1A',
  });

  return {packId, itemId, mediaId, scoreId};
}

export async function clearAllSandboxDummyBundles(): Promise<number> {
  const packs = await getAllQuestionPacks();
  const sandboxPacks = packs.filter(
    (pack) =>
      pack.source === 'user_custom' && pack.id.startsWith('sandbox-custom-pack-'),
  );

  for (const pack of sandboxPacks) {
    await deleteCustomPackCascade(pack.id);
  }
  return sandboxPacks.length;
}

/**
 * Updates cloud sync metadata on a pack without altering its business updatedAt timestamp
 * so Last-Write conflict comparison remains strictly accurate.
 */
export async function updatePackSyncMetadata(
  packId: string,
  patch: Partial<
    Pick<
      QuestionPackRecord,
      'syncStatus' | 'syncError' | 'lastSyncedAt' | 'ownerId' | 'storageProvider'
    >
  >,
): Promise<void> {
  const db = await openSapaDidikDB();
  const tx = db.transaction(STORE_NAMES.QUESTION_PACKS, 'readwrite');
  const store = tx.objectStore(STORE_NAMES.QUESTION_PACKS);
  const existing = (await wrapRequest(store.get(packId))) as
    | QuestionPackRecord
    | undefined;
  if (!existing) {
    return;
  }
  store.put({
    ...existing,
    ...patch,
  });
  await wrapTransaction(tx);
}

/**
 * Records the remote cloud storage path/provider onto an existing local MediaBlobRecord
 * so subsequent syncs avoid re-uploading unchanged audio files.
 */
export async function updateMediaBlobCloudPath(
  blobId: string,
  storageProvider: 'supabase' | 'r2',
  storagePath: string,
): Promise<void> {
  const db = await openSapaDidikDB();
  const tx = db.transaction(STORE_NAMES.MEDIA_BLOBS, 'readwrite');
  const store = tx.objectStore(STORE_NAMES.MEDIA_BLOBS);
  const existing = (await wrapRequest(store.get(blobId))) as
    | MediaBlobRecord
    | undefined;
  if (!existing) {
    return;
  }
  store.put({
    ...existing,
    storageProvider,
    storagePath,
  });
  await wrapTransaction(tx);
}

/**
 * Saves a cloud-pulled pack (either a teacher's synced pack on HP/Laptop/IFP or a
 * downloaded Perpustakaan Bersama pack) together with its items and separated audio blobs.
 * Strictly respects bundled pack protection and preserves exact remote updatedAt timestamps.
 */
export async function upsertRemotePackToIndexedDb(params: {
  pack: QuestionPackRecord;
  items: UniversalQuestionItem[];
  audioBlobs?: Array<{
    id: string;
    mimeType: string;
    label: string;
    blob: Blob;
    storageProvider?: 'supabase' | 'r2';
    storagePath?: string;
  }>;
}): Promise<QuestionPackRecord> {
  const db = await openSapaDidikDB();
  const tx = db.transaction(
    [
      STORE_NAMES.QUESTION_PACKS,
      STORE_NAMES.QUESTION_ITEMS,
      STORE_NAMES.MEDIA_BLOBS,
    ],
    'readwrite',
  );
  const packsStore = tx.objectStore(STORE_NAMES.QUESTION_PACKS);
  const itemsStore = tx.objectStore(STORE_NAMES.QUESTION_ITEMS);
  const mediaStore = tx.objectStore(STORE_NAMES.MEDIA_BLOBS);

  const existing = (await wrapRequest(packsStore.get(params.pack.id))) as
    | QuestionPackRecord
    | undefined;
  const decision = evaluatePackWritePermission(existing, params.pack);
  if (!decision.allowed) {
    tx.abort();
    throw new Error(decision.reason ?? 'Paket dilindungi dan tidak dapat ditimpa.');
  }

  packsStore.put(params.pack);

  const oldKeys = (await wrapRequest(
    itemsStore.index('by_packId').getAllKeys(params.pack.id),
  )) as IDBValidKey[];
  for (const key of oldKeys) {
    itemsStore.delete(key);
  }

  const activeBlobIds = new Set<string>();
  params.items.forEach((item, index) => {
    if (item.audio_type === 'blob' && item.audio_content.trim()) {
      activeBlobIds.add(item.audio_content.trim());
    }
    const record = universalItemToRecord(
      item,
      params.pack.id,
      index + 1,
      params.pack.updatedAt,
    );
    itemsStore.put(record);
  });

  if (params.audioBlobs && params.audioBlobs.length > 0) {
    for (const audio of params.audioBlobs) {
      if (!activeBlobIds.has(audio.id)) continue;
      const mediaRecord: MediaBlobRecord = {
        id: audio.id,
        packId: params.pack.id,
        kind: 'audio',
        mimeType: audio.mimeType,
        label: audio.label,
        sizeBytes: audio.blob.size,
        blob: audio.blob,
        createdAt: params.pack.updatedAt,
        storageProvider: audio.storageProvider,
        storagePath: audio.storagePath,
      };
      mediaStore.put(mediaRecord);
    }
  }

  // Clean up orphan blobs for this pack
  const existingBlobs = (await wrapRequest(
    mediaStore.index('by_packId').getAll(params.pack.id),
  )) as MediaBlobRecord[];
  for (const blobRecord of existingBlobs) {
    if (!activeBlobIds.has(blobRecord.id)) {
      mediaStore.delete(blobRecord.id);
    }
  }

  await wrapTransaction(tx);
  return params.pack;
}

/**
 * Privacy Isolation for Shared Classroom IFP Screens:
 * Deletes ONLY ephemeral teacher packs pulled during an IFP teaching session (isIfpEphemeral === true),
 * together with their items and media_blobs. NEVER deletes bundled packs or permanent personal packs.
 */
export async function purgeEphemeralIfpTeacherPacks(
  exceptOwnerId?: string,
): Promise<number> {
  const packs = await getAllQuestionPacks();
  const toPurge = packs.filter(
    (pack) =>
      pack.isIfpEphemeral === true &&
      pack.source !== 'bundled' &&
      (!exceptOwnerId || pack.ownerId !== exceptOwnerId),
  );

  for (const pack of toPurge) {
    await deleteCustomPackCascade(pack.id);
  }
  return toPurge.length;
}

/**
 * Copies a Perpustakaan Bersama pack (either cached locally or fetched online)
 * into a brand-new user_custom pack owned by the teacher so they can freely edit
 * or re-record audio with their own voice without ever mutating the original pack.
 */
export async function copyLibraryPackToUserCustom(params: {
  sourcePack: {
    id: string;
    title: string;
    level: QuestionPackRecord['level'];
    phase: QuestionPackRecord['phase'];
    kelas?: string;
    subject: string;
    bahasa?: string;
  };
  items: UniversalQuestionItem[];
  audioBlobs?: Array<{
    id: string;
    mimeType: string;
    label: string;
    blob: Blob;
  }>;
  teacherAuthorLabel?: string;
}): Promise<QuestionPackRecord> {
  const blobMap = new Map(
    (params.audioBlobs ?? []).map((b) => [b.id, b] as const),
  );
  const stagedBlobs: Array<{
    id: string;
    kind: 'audio';
    mimeType: string;
    label: string;
    blob: Blob;
  }> = [];

  const clonedItems: UniversalQuestionItem[] = params.items.map((item, idx) => {
    if (item.audio_type === 'blob' && item.audio_content.trim()) {
      const srcBlob = blobMap.get(item.audio_content.trim());
      if (srcBlob) {
        const freshBlobId = `audio-libcopy-${Date.now().toString(36)}-${idx}-${Math.random().toString(36).slice(2, 6)}`;
        stagedBlobs.push({
          id: freshBlobId,
          kind: 'audio',
          mimeType: srcBlob.mimeType,
          label: srcBlob.label,
          blob: srcBlob.blob,
        });
        return {
          ...item,
          id: `item-libcopy-${idx + 1}`,
          audio_content: freshBlobId,
        };
      }
      // If blob binary was not downloaded yet, gracefully preserve TTS without broken pointer
      return {
        ...item,
        id: `item-libcopy-${idx + 1}`,
        audio_type: item.enable_tts ? 'tts' : 'none',
        audio_content: '',
      };
    }
    return {
      ...item,
      id: `item-libcopy-${idx + 1}`,
    };
  });

  const saved = await savePackWithUniversalItems({
    metadata: {
      judul_paket: `${params.sourcePack.title} (Salinan Saya)`,
      jenjang: params.sourcePack.level,
      fase: params.sourcePack.phase,
      kelas: params.sourcePack.kelas ?? '',
      mapel: params.sourcePack.subject,
      bahasa: params.sourcePack.bahasa ?? 'id-ID',
    },
    items: clonedItems,
    stagedBlobs,
  });

  const db = await openSapaDidikDB();
  const tx = db.transaction(STORE_NAMES.QUESTION_PACKS, 'readwrite');
  const updated: QuestionPackRecord = {
    ...saved,
    visibility: 'private',
    authorLabel: params.teacherAuthorLabel ?? '',
    sourceLibraryPackId: params.sourcePack.id,
    syncStatus: 'pending',
  };
  tx.objectStore(STORE_NAMES.QUESTION_PACKS).put(updated);
  await wrapTransaction(tx);
  return updated;
}
