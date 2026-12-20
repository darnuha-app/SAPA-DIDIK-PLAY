import type {ActiveIFPSessionInfo} from '../auth/authService';
import {getSupabaseClient, isSupabaseConfigured} from '../auth/supabaseClient';
import {
  extractSupportedTypes,
  type UniversalQuestionItem,
} from '../questions/universalSchema';
import {
  copyLibraryPackToUserCustom,
  getCacheEntry,
  getMediaBlobsByPack,
  getPackWithUniversalItems,
  setCacheEntry,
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
  cloudItemRowToUniversal,
  queuePackForCloudSync,
  type CloudPackRow,
  type CloudQuestionItemRow,
} from './cloudSyncService';
import {getActiveMediaStorageAdapter} from './storageAdapter';

export interface SharedLibraryCatalogEntry {
  id: string;
  title: string;
  level: EducationLevel;
  phase: EducationPhase;
  kelas: string;
  subject: string;
  bahasa: string;
  visibility: Extract<PackVisibility, 'official' | 'community_curated'>;
  authorLabel: string;
  voiceLabel: string;
  supportedTypes: QuestionType[];
  itemCount: number;
  updatedAt: number;
  /** True when served from Supabase live; false when shown as built-in preview catalog prior to Supabase setup */
  fromCloudServer: boolean;
  items: UniversalQuestionItem[];
  rawCloudItems?: CloudQuestionItemRow[];
}

/**
 * Curated offline-preview catalog illustrating Perpustakaan Bersama (including multiple
 * voice/Qari choices for the same topic) when Supabase credentials are not configured yet.
 * Replaced automatically by live Supabase query as soon as VITE_SUPABASE_URL/KEY are set.
 */
export const PREVIEW_SHARED_LIBRARY_CATALOG: SharedLibraryCatalogEntry[] = [
  {
    id: 'lib-official-juz30-ust-ahmad',
    title: 'Sambung Ayat Juz 30: Al-Ikhlas & Al-Falaq',
    level: 'SD',
    phase: 'A',
    kelas: '1-2',
    subject: 'PAI & Al-Quran',
    bahasa: 'ar-SA',
    visibility: 'official',
    authorLabel: 'Tim Kurikulum PAI SapaDidik',
    voiceLabel: 'Suara Ust. Ahmad Fauzi (Murattal Lambat · Anak)',
    supportedTypes: ['pilihan_ganda', 'sequence'],
    itemCount: 2,
    updatedAt: 1735689600000,
    fromCloudServer: false,
    items: [
      {
        id: 'lib-juz30-a1',
        tipe: 'pilihan_ganda',
        pertanyaan:
          'Dengarkan lafal ayat pertama QS. Al-Ikhlas. Lanjutan ayat berikutnya adalah...',
        visual_type: 'emoji',
        visual_content: '📖',
        audio_type: 'tts',
        audio_content: '',
        enable_tts: true,
        opsi: [
          'Allahu Shamad',
          'Lam yalid wa lam yulad',
          'Qul audzu birabbil falaq',
          'Malikinnas',
        ],
        kunci: 'Allahu Shamad',
        pembahasan: 'Ayat ke-2 QS. Al-Ikhlas berbunyi "Allahu Shamad".',
      },
      {
        id: 'lib-juz30-a2',
        tipe: 'sequence',
        pertanyaan: 'Urutkan 3 ayat pertama QS. Al-Ikhlas dengan benar.',
        visual_type: 'emoji',
        visual_content: '🌙',
        audio_type: 'tts',
        audio_content: '',
        enable_tts: true,
        urutan: [
          'Qul huwallahu ahad',
          'Allahu shamad',
          'Lam yalid wa lam yulad',
        ],
        pembahasan: 'Urutan ayat 1 hingga 3 QS. Al-Ikhlas.',
      },
    ],
  },
  {
    id: 'lib-curated-juz30-ustdz-aminah',
    title: 'Sambung Ayat Juz 30: Al-Ikhlas & Al-Falaq',
    level: 'SD',
    phase: 'A',
    kelas: '1-2',
    subject: 'PAI & Al-Quran',
    bahasa: 'ar-SA',
    visibility: 'community_curated',
    authorLabel: 'Ustdz. Aminah · SDN 02 Bandung',
    voiceLabel: 'Suara Ustdz. Aminah (Tartil Jelas · Fase A)',
    supportedTypes: ['pilihan_ganda', 'sequence'],
    itemCount: 2,
    updatedAt: 1735776000000,
    fromCloudServer: false,
    items: [
      {
        id: 'lib-juz30-b1',
        tipe: 'pilihan_ganda',
        pertanyaan:
          'Simak bacaan tartil QS. Al-Falaq ayat 1. Arti kata "Al-Falaq" adalah...',
        visual_type: 'emoji',
        visual_content: '🌅',
        audio_type: 'tts',
        audio_content: '',
        enable_tts: true,
        opsi: ['Waktu Subuh', 'Malam Gelap', 'Bintang Terang', 'Langit Biru'],
        kunci: 'Waktu Subuh',
        pembahasan: 'Al-Falaq bermakna waktu subuh / fajar yang menyingsing.',
      },
      {
        id: 'lib-juz30-b2',
        tipe: 'sequence',
        pertanyaan: 'Susun urutan surat pendek dari yang jumlah ayatnya paling sedikit.',
        visual_type: 'emoji',
        visual_content: '✨',
        audio_type: 'tts',
        audio_content: '',
        enable_tts: true,
        urutan: ['Al-Kautsar (3 ayat)', 'Al-Ikhlas (4 ayat)', 'Al-Falaq (5 ayat)'],
        pembahasan: 'Al-Kautsar 3 ayat, Al-Ikhlas 4 ayat, Al-Falaq 5 ayat.',
      },
    ],
  },
  {
    id: 'lib-official-pecahan-jam-fase-b',
    title: 'Pecahan Visual & Membaca Jam Analog',
    level: 'SD',
    phase: 'B',
    kelas: '3-4',
    subject: 'Matematika',
    bahasa: 'id-ID',
    visibility: 'official',
    authorLabel: 'Tim Kurikulum Matematika SapaDidik',
    voiceLabel: 'Narasi Ibu Rina (Bahasa Indonesia Baku)',
    supportedTypes: ['pilihan_ganda', 'boolean'],
    itemCount: 2,
    updatedAt: 1735862400000,
    fromCloudServer: false,
    items: [
      {
        id: 'lib-mat-b1',
        tipe: 'pilihan_ganda',
        pertanyaan:
          'Perhatikan gambar pecahan di samping. Nilai pecahan yang diarsir adalah...',
        visual_type: 'svg',
        visual_content: 'fraction-three-quarters',
        audio_type: 'tts',
        audio_content: '',
        enable_tts: true,
        opsi: ['$\\frac{1}{4}$', '$\\frac{1}{2}$', '$\\frac{3}{4}$', '$\\frac{2}{3}$'],
        kunci: '$\\frac{3}{4}$',
        pembahasan: 'Tiga dari empat bagian sama besar diarsir, sehingga bernilai $\\frac{3}{4}$.',
      },
      {
        id: 'lib-mat-b2',
        tipe: 'boolean',
        pertanyaan:
          'Jarum pendek di angka 3 dan jarum panjang di angka 12 menunjukkan pukul $03.00$.',
        visual_type: 'svg',
        visual_content: 'clock-3',
        audio_type: 'tts',
        audio_content: '',
        enable_tts: true,
        label_benar: 'Benar',
        label_salah: 'Salah',
        kunci: 'Benar',
        pembahasan: 'Jarum panjang tepat di angka 12 menandakan tepat jam 3 ($03.00$).',
      },
    ],
  },
  {
    id: 'lib-curated-bahasa-daerah-jawa',
    title: 'Krama Alus Anggota Tubuh & Sapaan (Fase B)',
    level: 'SD',
    phase: 'B',
    kelas: '3-4',
    subject: 'Bahasa Daerah',
    bahasa: 'jv-ID',
    visibility: 'community_curated',
    authorLabel: 'Pak Budi Santoso · SDN 05 Sleman',
    voiceLabel: 'Suara Pak Budi (Logat Mataraman Asli)',
    supportedTypes: ['pair', 'pilihan_ganda'],
    itemCount: 2,
    updatedAt: 1735948800000,
    fromCloudServer: false,
    items: [
      {
        id: 'lib-jawa-1',
        tipe: 'pair',
        pertanyaan: 'Pasangkan kata Ngoko dengan Bahasa Krama Inggil yang tepat.',
        visual_type: 'emoji',
        visual_content: '🙏',
        audio_type: 'tts',
        audio_content: '',
        enable_tts: true,
        pasangan: [
          {kiri: 'Mripat (Mata)', kanan: 'Soca'},
          {kiri: 'Tangan', kanan: 'Asta'},
          {kiri: 'Sirah (Kepala)', kanan: 'Mustaka'},
        ],
        pembahasan: 'Soca = mata, Asta = tangan, Mustaka = kepala dalam Krama Inggil.',
      },
      {
        id: 'lib-jawa-2',
        tipe: 'pilihan_ganda',
        pertanyaan:
          'Jika melewati depan guru atau orang tua, sapaan sopan dalam Bahasa Jawa adalah...',
        visual_type: 'emoji',
        visual_content: '🏫',
        audio_type: 'tts',
        audio_content: '',
        enable_tts: true,
        opsi: ['Ndherek langkung', 'Ayo dolan', 'Wis rampung', 'Ora ngerti'],
        kunci: 'Ndherek langkung',
        pembahasan: '"Ndherek langkung" artinya permisi / numpang lewat dengan sopan.',
      },
    ],
  },
];

export interface FetchSharedLibraryResult {
  entries: SharedLibraryCatalogEntry[];
  source: 'supabase_live' | 'offline_cache' | 'preview_catalog';
  offlineNotice: string | null;
}

/**
 * Fetches Perpustakaan Bersama (`official` & `community_curated` packs).
 * - Online + Supabase configured: queries live Supabase via RPC/table and refreshes local catalog metadata cache.
 * - Offline: returns cached catalog metadata + clearly flags an Indonesian offline notice (while downloaded packs stay playable!).
 * - Online without Supabase env vars: returns built-in curated preview catalog so all UI flows can be exercised cleanly.
 */
export async function fetchSharedLibraryCatalog(params: {
  isOnline: boolean;
  ifpSession?: ActiveIFPSessionInfo | null;
}): Promise<FetchSharedLibraryResult> {
  if (!params.isOnline) {
    const cached = await getCacheEntry<SharedLibraryCatalogEntry[]>(
      CACHE_KEYS.LIBRARY_CATALOG_CACHE,
    ).catch(() => null);

    return {
      entries: Array.isArray(cached) ? cached : [],
      source: 'offline_cache',
      offlineNotice:
        'Jelajah katalog online Perpustakaan Bersama membutuhkan koneksi internet. Paket yang sudah Anda unduh tetap bisa dibuka dan dimainkan 100% offline.',
    };
  }

  const client = getSupabaseClient();
  if (!isSupabaseConfigured || !client) {
    await setCacheEntry(
      CACHE_KEYS.LIBRARY_CATALOG_CACHE,
      PREVIEW_SHARED_LIBRARY_CATALOG,
    ).catch(() => {});
    return {
      entries: PREVIEW_SHARED_LIBRARY_CATALOG,
      source: 'preview_catalog',
      offlineNotice: null,
    };
  }

  try {
    const {data, error} = await client.rpc('get_public_library_packs', {
      p_session_id:
        params.ifpSession && !params.ifpSession.isLocalPreview
          ? params.ifpSession.sessionId
          : null,
      p_pairing_secret:
        params.ifpSession && !params.ifpSession.isLocalPreview
          ? params.ifpSession.pairingSecret
          : null,
    });

    if (error || !data || !data.ok) {
      // Fallback to preview catalog if user is not signed in yet, or cached metadata
      const cached = await getCacheEntry<SharedLibraryCatalogEntry[]>(
        CACHE_KEYS.LIBRARY_CATALOG_CACHE,
      ).catch(() => null);
      return {
        entries:
          Array.isArray(cached) && cached.length > 0
            ? cached
            : PREVIEW_SHARED_LIBRARY_CATALOG,
        source: 'preview_catalog',
        offlineNotice:
          data?.error ??
          'Masuk akun guru untuk memuat katalog terbaru dari server Supabase. Menampilkan contoh katalog kurasi.',
      };
    }

    const rawList = (data.packs ?? []) as Array<{
      pack: CloudPackRow;
      items: CloudQuestionItemRow[];
    }>;

    const entries: SharedLibraryCatalogEntry[] = rawList.map(({pack, items}) => {
      const safeItems = Array.isArray(items) ? items : [];
      const universalItems = safeItems.map(cloudItemRowToUniversal);
      return {
        id: pack.id,
        title: pack.title,
        level: pack.level,
        phase: pack.phase,
        kelas: pack.kelas,
        subject: pack.subject,
        bahasa: pack.bahasa || 'id-ID',
        visibility:
          pack.visibility === 'official' ? 'official' : 'community_curated',
        authorLabel: pack.author_label || 'Kontributor SapaDidik',
        voiceLabel: pack.voice_label || 'Suara Bawaan / TTS',
        supportedTypes:
          pack.supported_types?.length > 0
            ? pack.supported_types
            : extractSupportedTypes(universalItems),
        itemCount: universalItems.length,
        updatedAt: Date.parse(pack.updated_at) || Date.now(),
        fromCloudServer: true,
        items: universalItems,
        rawCloudItems: safeItems,
      };
    });

    await setCacheEntry(CACHE_KEYS.LIBRARY_CATALOG_CACHE, entries).catch(
      () => {},
    );

    return {
      entries: entries.length > 0 ? entries : PREVIEW_SHARED_LIBRARY_CATALOG,
      source: entries.length > 0 ? 'supabase_live' : 'preview_catalog',
      offlineNotice: null,
    };
  } catch {
    const cached = await getCacheEntry<SharedLibraryCatalogEntry[]>(
      CACHE_KEYS.LIBRARY_CATALOG_CACHE,
    ).catch(() => null);
    return {
      entries: Array.isArray(cached) ? cached : [],
      source: 'offline_cache',
      offlineNotice:
        'Koneksi ke Perpustakaan Bersama sedang terganggu. Paket yang sudah diunduh tetap siap digunakan offline.',
    };
  }
}

/**
 * Downloads/caches a Perpustakaan Bersama pack + any linked cloud audio into IndexedDB
 * with `source: 'library_cached'` so it runs 100% offline on HP/Laptop/IFP without
 * altering the teacher's own custom packs.
 */
export async function downloadSharedLibraryPackForOffline(
  entry: SharedLibraryCatalogEntry,
): Promise<{pack: QuestionPackRecord; audioDownloaded: number}> {
  const audioBlobs: Array<{
    id: string;
    mimeType: string;
    label: string;
    blob: Blob;
    storageProvider?: StorageProviderId;
    storagePath?: string;
  }> = [];

  if (entry.rawCloudItems && entry.rawCloudItems.length > 0) {
    for (const row of entry.rawCloudItems) {
      if (
        row.audio_type !== 'blob' ||
        !row.audio_content ||
        !row.media_storage_path
      ) {
        continue;
      }
      const adapter = getActiveMediaStorageAdapter(
        row.media_storage_provider ?? 'supabase',
      );
      const res = await adapter.downloadAudio({
        storagePath: row.media_storage_path,
        provider: row.media_storage_provider ?? adapter.provider,
      });
      if (res.ok && res.blob) {
        audioBlobs.push({
          id: row.audio_content,
          mimeType: row.media_mime_type || res.blob.type || 'audio/webm',
          label: row.media_label || entry.voiceLabel || 'Audio Perpustakaan',
          blob: res.blob,
          storageProvider: row.media_storage_provider ?? adapter.provider,
          storagePath: row.media_storage_path,
        });
      }
    }
  }

  const record: QuestionPackRecord = {
    id: entry.id,
    title: entry.title,
    level: entry.level,
    phase: entry.phase,
    kelas: entry.kelas,
    subject: entry.subject,
    bahasa: entry.bahasa || 'id-ID',
    schemaVersion: PACK_SCHEMA_VERSION,
    source: 'library_cached',
    supportedTypes:
      entry.supportedTypes.length > 0
        ? entry.supportedTypes
        : extractSupportedTypes(entry.items),
    itemCount: entry.items.length,
    createdAt: entry.updatedAt,
    updatedAt: entry.updatedAt,
    visibility: entry.visibility,
    authorLabel: entry.authorLabel,
    voiceLabel: entry.voiceLabel,
    syncStatus: 'synced',
    lastSyncedAt: Date.now(),
  };

  await upsertRemotePackToIndexedDb({
    pack: record,
    items: entry.items,
    audioBlobs,
  });

  return {pack: record, audioDownloaded: audioBlobs.length};
}

/**
 * Anti-Conflict Copy ("Salin ke Bank Soal Saya"):
 * Duplicates a Perpustakaan Bersama pack (from online catalog or local offline cache)
 * into a brand-new `user_custom` pack ID owned by the teacher so re-recording voice
 * NEVER overwrites the official/curated original. Automatically queues for cloud sync!
 */
export async function copySharedLibraryEntryToMyBankSoal(params: {
  entry?: SharedLibraryCatalogEntry;
  cachedPackId?: string;
  teacherAuthorLabel?: string;
}): Promise<QuestionPackRecord> {
  if (params.cachedPackId) {
    const loaded = await getPackWithUniversalItems(params.cachedPackId);
    if (loaded) {
      const blobs = await getMediaBlobsByPack(params.cachedPackId);
      const copied = await copyLibraryPackToUserCustom({
        sourcePack: loaded.pack,
        items: loaded.items,
        audioBlobs: blobs.map((b) => ({
          id: b.id,
          mimeType: b.mimeType,
          label: b.label,
          blob: b.blob,
        })),
        teacherAuthorLabel: params.teacherAuthorLabel,
      });
      await queuePackForCloudSync(copied);
      return copied;
    }
  }

  if (!params.entry) {
    throw new Error('Paket sumber Perpustakaan Bersama tidak ditemukan.');
  }

  // Download audio first if entry has remote cloud audio paths
  const audioBlobs: Array<{
    id: string;
    mimeType: string;
    label: string;
    blob: Blob;
  }> = [];

  if (params.entry.rawCloudItems && params.entry.rawCloudItems.length > 0) {
    for (const row of params.entry.rawCloudItems) {
      if (
        row.audio_type !== 'blob' ||
        !row.audio_content ||
        !row.media_storage_path
      ) {
        continue;
      }
      const adapter = getActiveMediaStorageAdapter(
        row.media_storage_provider ?? 'supabase',
      );
      const res = await adapter.downloadAudio({
        storagePath: row.media_storage_path,
        provider: row.media_storage_provider ?? adapter.provider,
      });
      if (res.ok && res.blob) {
        audioBlobs.push({
          id: row.audio_content,
          mimeType: row.media_mime_type || res.blob.type || 'audio/webm',
          label: row.media_label || 'Audio Salinan',
          blob: res.blob,
        });
      }
    }
  }

  const copied = await copyLibraryPackToUserCustom({
    sourcePack: {
      id: params.entry.id,
      title: params.entry.title,
      level: params.entry.level,
      phase: params.entry.phase,
      kelas: params.entry.kelas,
      subject: params.entry.subject,
      bahasa: params.entry.bahasa,
    },
    items: params.entry.items,
    audioBlobs,
    teacherAuthorLabel: params.teacherAuthorLabel,
  });

  await queuePackForCloudSync(copied);
  return copied;
}

export interface PublicStudentPackEntry extends SharedLibraryCatalogEntry {
  audienceScope: 'public_all';
  minTier: 'free' | 'plus' | 'pro' | 'platinum';
  unlocked: boolean;
}

/**
 * Fetches curated packs that Root Admin opened for Siswa & Umum (`audience_scope = 'public_all'`),
 * along with server-enforced `unlocked` status against the caller's license tier.
 */
export async function fetchPublicStudentPacks(
  isOnline: boolean,
): Promise<{packs: PublicStudentPackEntry[]; fromServer: boolean}> {
  if (!isOnline || !isSupabaseConfigured) {
    const fallback: PublicStudentPackEntry[] = PREVIEW_SHARED_LIBRARY_CATALOG.filter(
      (entry) => entry.visibility === 'official',
    ).map((entry) => ({
      ...entry,
      audienceScope: 'public_all',
      minTier: 'free',
      unlocked: true,
    }));
    return {packs: fallback, fromServer: false};
  }

  const client = getSupabaseClient();
  if (!client) {
    return {packs: [], fromServer: false};
  }

  try {
    const {data, error} = await client.rpc('get_public_student_packs');
    if (error || !data || !data.ok || !Array.isArray(data.packs)) {
      return {packs: [], fromServer: false};
    }

    const mapped: PublicStudentPackEntry[] = (
      data.packs as Array<{
        pack: CloudPackRow & {min_tier?: string};
        unlocked?: boolean;
        required_tier?: string;
        items?: CloudQuestionItemRow[];
      }>
    ).map((bundle) => {
      const rawTier = bundle.required_tier ?? bundle.pack.min_tier;
      const minTier: PublicStudentPackEntry['minTier'] =
        rawTier === 'plus' || rawTier === 'pro' || rawTier === 'platinum'
          ? rawTier
          : 'free';
      const items = (bundle.items ?? []).map(cloudItemRowToUniversal);
      return {
        id: bundle.pack.id,
        title: bundle.pack.title,
        level: bundle.pack.level as EducationLevel,
        phase: bundle.pack.phase as EducationPhase,
        kelas: bundle.pack.kelas ?? '',
        subject: bundle.pack.subject ?? 'Umum',
        bahasa: bundle.pack.bahasa ?? 'id-ID',
        visibility:
          bundle.pack.visibility === 'official'
            ? 'official'
            : 'community_curated',
        authorLabel: bundle.pack.author_label ?? 'SapaDidik',
        voiceLabel: bundle.pack.voice_label ?? '',
        supportedTypes:
          (bundle.pack.supported_types as QuestionType[])?.length > 0
            ? (bundle.pack.supported_types as QuestionType[])
            : extractSupportedTypes(items),
        itemCount: Number(bundle.pack.item_count ?? items.length),
        updatedAt: Date.parse(bundle.pack.updated_at) || Date.now(),
        fromCloudServer: true,
        items,
        rawCloudItems: bundle.items,
        audienceScope: 'public_all',
        minTier,
        unlocked: Boolean(bundle.unlocked),
      };
    });

    return {packs: mapped, fromServer: true};
  } catch {
    return {packs: [], fromServer: false};
  }
}

/**
 * Caches an unlocked Admin-curated public pack into local IndexedDB (`source: 'library'`, `readOnly: true`)
 * so any game plugin (Game 01 and 20+ future plugins) can immediately read its questions offline.
 */
export async function cachePublicStudentPackToLocal(
  entry: PublicStudentPackEntry,
): Promise<QuestionPackRecord> {
  const audioBlobs: Array<{
    id: string;
    mimeType: string;
    label: string;
    blob: Blob;
    storageProvider?: 'supabase' | 'r2';
    storagePath?: string;
  }> = [];

  if (entry.rawCloudItems && entry.rawCloudItems.length > 0) {
    for (const row of entry.rawCloudItems) {
      if (
        row.audio_type !== 'blob' ||
        !row.audio_content ||
        !row.media_storage_path
      ) {
        continue;
      }
      const adapter = getActiveMediaStorageAdapter(
        row.media_storage_provider ?? 'supabase',
      );
      const res = await adapter.downloadAudio({
        storagePath: row.media_storage_path,
        provider: row.media_storage_provider ?? adapter.provider,
      });
      if (res.ok && res.blob) {
        audioBlobs.push({
          id: row.audio_content,
          mimeType: row.media_mime_type || res.blob.type || 'audio/webm',
          label: row.media_label || 'Audio Paket Publik',
          blob: res.blob,
          storageProvider: row.media_storage_provider ?? adapter.provider,
          storagePath: row.media_storage_path,
        });
      }
    }
  }

  const record: QuestionPackRecord = {
    id: entry.id,
    title: entry.title,
    level: entry.level,
    phase: entry.phase,
    kelas: entry.kelas,
    subject: entry.subject,
    bahasa: entry.bahasa,
    schemaVersion: PACK_SCHEMA_VERSION,
    source: 'library_cached',
    supportedTypes: entry.supportedTypes,
    itemCount: entry.items.length || entry.itemCount,
    createdAt: entry.updatedAt,
    updatedAt: entry.updatedAt,
    visibility: entry.visibility,
    authorLabel: entry.authorLabel,
    voiceLabel: entry.voiceLabel,
    syncStatus: 'synced',
  };

  return upsertRemotePackToIndexedDb({
    pack: record,
    items: entry.items,
    audioBlobs,
  });
}


