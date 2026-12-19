import {getSupabaseClient, isSupabaseConfigured} from '../auth/supabaseClient';
import {
  cloudItemRowToUniversal,
  type CloudPackRow,
  type CloudQuestionItemRow,
} from '../cloud/cloudSyncService';
import {getActiveMediaStorageAdapter} from '../cloud/storageAdapter';
import {extractSupportedTypes} from '../questions/universalSchema';
import {
  getCacheEntry,
  setCacheEntry,
  upsertRemotePackToIndexedDb,
} from '../storage/indexedDb';
import {
  CACHE_KEYS,
  PACK_SCHEMA_VERSION,
  type EducationLevel,
  type EducationPhase,
  type QuestionPackRecord,
} from '../storage/schema';
import {
  DEFAULT_REMOTE_CONFIG,
  mergeRemoteConfigWithDefaults,
  serializeRemoteConfigForRpc,
  validateBrandingLogoFile,
  validateSecurityGuardrails,
  type AppRemoteConfig,
} from './remoteConfig';

/**
 * Reads cached Remote Config from existing IndexedDB session_license_cache store.
 * Falls back cleanly to DEFAULT_REMOTE_CONFIG on first offline use or restricted storage.
 */
export async function loadCachedRemoteConfig(): Promise<AppRemoteConfig> {
  try {
    const cached = await getCacheEntry<Partial<AppRemoteConfig>>(
      CACHE_KEYS.REMOTE_CONFIG,
    );
    return mergeRemoteConfigWithDefaults(cached ?? null);
  } catch {
    return {...DEFAULT_REMOTE_CONFIG};
  }
}

export async function saveCachedRemoteConfig(
  config: AppRemoteConfig,
): Promise<AppRemoteConfig> {
  const normalized = mergeRemoteConfigWithDefaults(
    config as unknown as Record<string, unknown>,
  );
  try {
    await setCacheEntry(CACHE_KEYS.REMOTE_CONFIG, normalized);
  } catch {
    // Graceful fallback in restricted storage environments
  }
  return normalized;
}

/**
 * Fetches latest Remote Config from Supabase when online, caches it in IndexedDB,
 * and falls back seamlessly to IndexedDB cache / safe defaults when offline or unconfigured.
 */
export async function fetchAndCacheRemoteConfig(
  isOnline: boolean,
): Promise<{config: AppRemoteConfig; fromServer: boolean}> {
  const cached = await loadCachedRemoteConfig();
  if (!isOnline || !isSupabaseConfigured) {
    return {config: cached, fromServer: false};
  }

  const client = getSupabaseClient();
  if (!client) {
    return {config: cached, fromServer: false};
  }

  try {
    const {data, error} = await client.rpc('get_remote_config');
    if (error || !data || data.ok === false || !data.config) {
      return {config: cached, fromServer: false};
    }

    const merged = mergeRemoteConfigWithDefaults(
      data.config as Record<string, unknown>,
    );
    await saveCachedRemoteConfig(merged);
    return {config: merged, fromServer: true};
  } catch {
    return {config: cached, fromServer: false};
  }
}

/**
 * Saves Remote Config from Root Admin Dashboard.
 * Enforces strict security guardrails (1-30 grace days, 15-480 min idle timeout) before persisting.
 */
export async function saveRemoteConfigAsAdmin(
  nextConfig: AppRemoteConfig,
  isOnline: boolean,
): Promise<{
  ok: boolean;
  config?: AppRemoteConfig;
  error?: string;
  savedToServer?: boolean;
}> {
  const guardrailCheck = validateSecurityGuardrails({
    offlineGraceDays: nextConfig.offlineGraceDays,
    ifpIdleTimeoutMinutes: nextConfig.ifpIdleTimeoutMinutes,
  });

  if (!guardrailCheck.valid) {
    return {ok: false, error: guardrailCheck.errors.join(' ')};
  }

  const normalized = mergeRemoteConfigWithDefaults({
    ...(nextConfig as unknown as Record<string, unknown>),
    updatedAt: new Date().toISOString(),
  });

  if (isSupabaseConfigured) {
    if (!isOnline) {
      return {
        ok: false,
        error:
          'Perangkat sedang offline. Sambungkan internet untuk menyimpan Remote Config ke server.',
      };
    }

    const client = getSupabaseClient();
    if (!client) {
      return {ok: false, error: 'Klien Supabase tidak tersedia.'};
    }

    try {
      const {data, error} = await client.rpc('admin_upsert_remote_config', {
        p_config: serializeRemoteConfigForRpc(normalized),
      });

      if (error) {
        return {ok: false, error: error.message};
      }
      if (!data?.ok) {
        return {
          ok: false,
          error:
            data?.error ?? 'Gagal menyimpan Remote Config ke server Supabase.',
        };
      }

      const saved = mergeRemoteConfigWithDefaults(
        (data.config as Record<string, unknown>) ??
          (normalized as unknown as Record<string, unknown>),
      );
      await saveCachedRemoteConfig(saved);
      return {ok: true, config: saved, savedToServer: true};
    } catch (err) {
      return {
        ok: false,
        error:
          err instanceof Error
            ? err.message
            : 'Gagal menghubungi server Supabase.',
      };
    }
  }

  // Local preview mode (before Supabase .env keys are set): persist cleanly to IndexedDB
  await saveCachedRemoteConfig(normalized);
  return {ok: true, config: normalized, savedToServer: false};
}

/**
 * Uploads White-Label logo file (PNG/SVG/WebP <= 200 KB) via Storage Adapter when Supabase is configured,
 * or converts to a compact preview data/object URL when testing locally without Supabase.
 */
export async function uploadBrandingLogoAsset(
  file: File,
): Promise<{ok: boolean; url?: string; error?: string}> {
  const check = validateBrandingLogoFile({
    name: file.name,
    type: file.type,
    size: file.size,
  });
  if (!check.valid) {
    return {ok: false, error: check.reason};
  }

  if (isSupabaseConfigured) {
    try {
      const adapter = getActiveMediaStorageAdapter();
      if (adapter.uploadBrandingLogo) {
        const uploaded = await adapter.uploadBrandingLogo(file);
        if (!uploaded.ok || !uploaded.publicUrl) {
          return {
            ok: false,
            error:
              uploaded.friendlyError ??
              'Gagal mengunggah logo ke Supabase Storage.',
          };
        }
        return {ok: true, url: uploaded.publicUrl};
      }
      return {
        ok: false,
        error: 'Storage Adapter aktif belum mendukung unggah logo branding.',
      };
    } catch (err) {
      return {
        ok: false,
        error:
          err instanceof Error
            ? err.message
            : 'Gagal mengunggah logo ke Supabase Storage.',
      };
    }
  }

  // Preview mode fallback: safe data URL only for verified raster PNG/WebP (never raw unsanitized SVG script)
  if (file.type === 'image/png' || file.type === 'image/webp') {
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result ?? ''));
      reader.onerror = () => reject(new Error('Gagal membaca file gambar.'));
      reader.readAsDataURL(file);
    }).catch(() => '');
    if (dataUrl) {
      return {ok: true, url: dataUrl};
    }
  }

  return {
    ok: true,
    url: '/assets/svg/star.svg',
  };
}

/**
 * Syncs Starter Free curated packs marked by Root Admin into local IndexedDB
 * so new teachers automatically receive curated starter content online & offline.
 */
export async function syncStarterFreePacksToIndexedDb(
  isOnline: boolean,
): Promise<number> {
  if (!isOnline || !isSupabaseConfigured) return 0;
  const client = getSupabaseClient();
  if (!client) return 0;

  try {
    const {data, error} = await client.rpc('get_starter_free_packs');
    if (error || !data?.ok || !Array.isArray(data.packs)) {
      return 0;
    }

    let syncedCount = 0;
    for (const bundle of data.packs as Array<{
      pack: CloudPackRow & {is_starter_free?: boolean};
      items: CloudQuestionItemRow[];
    }>) {
      const row = bundle.pack;
      if (!row?.id) continue;
      const universalItems = (bundle.items ?? []).map(cloudItemRowToUniversal);
      if (universalItems.length === 0) continue;

      const packRecord: QuestionPackRecord = {
        id: row.id,
        title: row.title,
        level: row.level as EducationLevel,
        phase: row.phase as EducationPhase,
        kelas: row.kelas ?? '',
        subject: row.subject ?? 'Umum',
        bahasa: row.bahasa ?? 'id-ID',
        schemaVersion: row.schema_version ?? PACK_SCHEMA_VERSION,
        source: 'library_cached',
        visibility:
          row.visibility === 'official' ? 'official' : 'community_curated',
        authorLabel: row.author_label ?? 'Tim SapaDidik',
        voiceLabel: row.voice_label ?? '',
        supportedTypes: extractSupportedTypes(universalItems),
        itemCount: universalItems.length,
        syncStatus: 'synced',
        isStarterFree: true,
        createdAt: Date.parse(row.created_at) || Date.now(),
        updatedAt: Date.parse(row.updated_at) || Date.now(),
      };

      await upsertRemotePackToIndexedDb({
        pack: packRecord,
        items: universalItems,
      });
      syncedCount += 1;
    }

    return syncedCount;
  } catch {
    return 0;
  }
}
