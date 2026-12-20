import {getSupabaseClient, isSupabaseConfigured} from '../auth/supabaseClient';
import {getCacheEntry, setCacheEntry} from '../storage/indexedDb';
import {CACHE_KEYS} from '../storage/schema';
import {
  applyPromptSave,
  isPromptVaultCategory,
  mergePromptVaultWithDefaults,
  removeCustomPrompt,
  resetSystemPromptToDefault,
  type PromptDraftInput,
  type PromptVaultItem,
  type PromptVaultStoredRecord,
} from './promptVaultLogic';

interface PromptVaultSyncResult {
  items: PromptVaultItem[];
  source: 'server' | 'cache';
  notice?: string;
}

function normalizeRemoteRow(raw: unknown): PromptVaultStoredRecord | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const id = typeof r.id === 'string' ? r.id.trim() : '';
  const title = typeof r.title === 'string' ? r.title.trim() : '';
  const content = typeof r.content === 'string' ? r.content : '';
  if (!id || !title || !content) return null;

  return {
    id,
    title,
    category: isPromptVaultCategory(r.category) ? r.category : 'custom',
    summary: typeof r.summary === 'string' ? r.summary : '',
    content,
    isSystem: Boolean(r.is_system),
    sortOrder: typeof r.sort_order === 'number' ? r.sort_order : 100,
    updatedAt:
      typeof r.updated_at === 'string'
        ? r.updated_at
        : new Date().toISOString(),
  };
}

async function readCachedStoredRecords(): Promise<PromptVaultStoredRecord[]> {
  try {
    const cached = await getCacheEntry<PromptVaultStoredRecord[]>(
      CACHE_KEYS.ADMIN_PROMPT_VAULT,
    );
    return Array.isArray(cached) ? cached : [];
  } catch {
    return [];
  }
}

async function writeCachedStoredRecords(
  records: PromptVaultStoredRecord[],
): Promise<void> {
  try {
    await setCacheEntry(CACHE_KEYS.ADMIN_PROMPT_VAULT, records, null);
  } catch {
    // Never block UI if local cache is temporarily unavailable
  }
}

/**
 * Loads the Root Admin Prompt Vault offline-first:
 * 1. Immediately readable from IndexedDB cache merged with built-in repo defaults.
 * 2. When online + Supabase configured, syncs from private `admin_prompt_vault` RPC.
 */
export async function loadAdminPromptVault(
  isOnline: boolean,
): Promise<PromptVaultSyncResult> {
  const cached = await readCachedStoredRecords();

  if (!isOnline || !isSupabaseConfigured) {
    return {
      items: mergePromptVaultWithDefaults(cached),
      source: 'cache',
    };
  }

  const client = getSupabaseClient();
  if (!client) {
    return {
      items: mergePromptVaultWithDefaults(cached),
      source: 'cache',
    };
  }

  try {
    const {data, error} = await client.rpc('admin_list_prompt_vault');
    if (error || !data || data.ok !== true) {
      // Graceful fallback if SQL Section 24 is not yet run or network hiccups
      return {
        items: mergePromptVaultWithDefaults(cached),
        source: 'cache',
        notice:
          error?.message?.includes('admin_list_prompt_vault')
            ? 'Tabel privat Pusat Prompt belum dijalankan di Supabase. Menampilkan cache perangkat & bawaan repo.'
            : undefined,
      };
    }

    const mappedRows: Array<PromptVaultStoredRecord | null> = Array.isArray(
      data.items,
    )
      ? data.items.map((row: unknown) => normalizeRemoteRow(row))
      : [];
    const remoteRecords: PromptVaultStoredRecord[] = mappedRows.filter(
      (item): item is PromptVaultStoredRecord => item !== null,
    );

    await writeCachedStoredRecords(remoteRecords);
    return {
      items: mergePromptVaultWithDefaults(remoteRecords),
      source: 'server',
    };
  } catch {
    return {
      items: mergePromptVaultWithDefaults(cached),
      source: 'cache',
    };
  }
}

export async function saveAdminPromptVaultItem(
  draft: PromptDraftInput,
  isOnline: boolean,
): Promise<{
  ok: boolean;
  error?: string;
  savedToServer?: boolean;
  savedId?: string;
  items?: PromptVaultItem[];
}> {
  const cached = await readCachedStoredRecords();
  const applied = applyPromptSave(cached, draft);
  if (!applied.ok || !applied.saved || !applied.nextStored) {
    return {ok: false, error: applied.error ?? 'Prompt tidak valid.'};
  }

  // Persist immediately to IndexedDB cache for instant offline reliability
  await writeCachedStoredRecords(applied.nextStored);

  let savedToServer = false;
  if (isOnline && isSupabaseConfigured) {
    const client = getSupabaseClient();
    if (client) {
      try {
        const {data, error} = await client.rpc('admin_upsert_prompt_vault', {
          p_id: applied.saved.id,
          p_title: applied.saved.title,
          p_category: applied.saved.category,
          p_summary: applied.saved.summary,
          p_content: applied.saved.content,
          p_is_system: applied.saved.isSystem,
          p_sort_order: applied.saved.sortOrder,
        });
        if (!error && data?.ok === true) {
          savedToServer = true;
        }
      } catch {
        // Keep local cache saved cleanly
      }
    }
  }

  return {
    ok: true,
    savedToServer,
    savedId: applied.saved.id,
    items: mergePromptVaultWithDefaults(applied.nextStored),
  };
}

export async function resetAdminSystemPrompt(
  systemPromptId: string,
  isOnline: boolean,
): Promise<{
  ok: boolean;
  error?: string;
  syncedToServer?: boolean;
  items?: PromptVaultItem[];
}> {
  const cached = await readCachedStoredRecords();
  const reset = resetSystemPromptToDefault(cached, systemPromptId);
  if (!reset.ok || !reset.nextStored) {
    return {ok: false, error: reset.error ?? 'Gagal mereset prompt.'};
  }

  await writeCachedStoredRecords(reset.nextStored);

  let syncedToServer = false;
  if (isOnline && isSupabaseConfigured) {
    const client = getSupabaseClient();
    if (client) {
      try {
        const {data, error} = await client.rpc('admin_delete_prompt_vault', {
          p_id: systemPromptId,
        });
        if (!error && data?.ok === true) {
          syncedToServer = true;
        }
      } catch {
        // Local cache is already cleanly reset
      }
    }
  }

  return {
    ok: true,
    syncedToServer,
    items: mergePromptVaultWithDefaults(reset.nextStored),
  };
}

export async function deleteAdminCustomPrompt(
  promptId: string,
  isOnline: boolean,
): Promise<{
  ok: boolean;
  error?: string;
  syncedToServer?: boolean;
  items?: PromptVaultItem[];
}> {
  const cached = await readCachedStoredRecords();
  const removed = removeCustomPrompt(cached, promptId);
  if (!removed.ok || !removed.nextStored) {
    return {ok: false, error: removed.error ?? 'Gagal menghapus prompt.'};
  }

  await writeCachedStoredRecords(removed.nextStored);

  let syncedToServer = false;
  if (isOnline && isSupabaseConfigured) {
    const client = getSupabaseClient();
    if (client) {
      try {
        const {data, error} = await client.rpc('admin_delete_prompt_vault', {
          p_id: promptId,
        });
        if (!error && data?.ok === true) {
          syncedToServer = true;
        }
      } catch {
        // Local cache is already cleanly updated
      }
    }
  }

  return {
    ok: true,
    syncedToServer,
    items: mergePromptVaultWithDefaults(removed.nextStored),
  };
}
