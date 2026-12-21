import {getSupabaseClient, isSupabaseConfigured} from '../auth/supabaseClient';
import {getCacheEntry, setCacheEntry} from '../storage/indexedDb';
import {CACHE_KEYS} from '../storage/schema';
import {
  duplicatePromptTemplate,
  enqueueTemplateSoftDelete,
  enqueueTemplateUpsert,
  normalizePromptTemplateRecord,
  planPromptTemplateReconciliation,
  removeTemplateQueueEntry,
  softDeletePromptTemplate,
  upsertLocalPromptTemplate,
  type PromptTemplateRecord,
  type PromptTemplateSyncQueueEntry,
  type SavePromptTemplateInput,
} from './promptTemplateLogic';

interface CloudPromptTemplateRow {
  id: string;
  owner_id: string;
  name: string;
  contract_version: string;
  config: Record<string, unknown> | null;
  custom_block_a: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

export interface PromptTemplateSyncResult {
  ok: boolean;
  isAuthenticated: boolean;
  templates: PromptTemplateRecord[];
  pendingCount: number;
  pushed: number;
  pulled: number;
  deletedRemote: number;
  deletedLocal: number;
  friendlyError: string | null;
}

function parseIsoMs(iso: string | null | undefined, fallback: number): number {
  if (!iso) return fallback;
  const parsed = Date.parse(iso);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function mapCloudRowToTemplate(
  row: CloudPromptTemplateRow,
): PromptTemplateRecord {
  const now = Date.now();
  const createdAt = parseIsoMs(row.created_at, now);
  const updatedAt = parseIsoMs(row.updated_at, createdAt);
  const deletedAt = row.deleted_at ? parseIsoMs(row.deleted_at, updatedAt) : null;

  return normalizePromptTemplateRecord({
    id: row.id,
    name: row.name,
    contractVersion: row.contract_version,
    config: (row.config ?? {}) as unknown as PromptTemplateRecord['config'],
    customBlockA: row.custom_block_a,
    createdAt,
    updatedAt,
    deletedAt,
  });
}

function mapTemplateToCloudRow(
  record: PromptTemplateRecord,
  ownerId: string,
): CloudPromptTemplateRow {
  return {
    id: record.id,
    owner_id: ownerId,
    name: record.name,
    contract_version: record.contractVersion,
    config: record.config as unknown as Record<string, unknown>,
    custom_block_a: record.customBlockA,
    created_at: new Date(record.createdAt).toISOString(),
    updated_at: new Date(record.updatedAt).toISOString(),
    deleted_at: record.deletedAt ? new Date(record.deletedAt).toISOString() : null,
  };
}

export async function loadLocalPromptTemplates(): Promise<
  PromptTemplateRecord[]
> {
  try {
    const raw = await getCacheEntry<PromptTemplateRecord[]>(
      CACHE_KEYS.PROMPT_TEMPLATES,
    );
    if (!Array.isArray(raw)) return [];
    return raw
      .filter((item) => item && typeof item.id === 'string' && typeof item.name === 'string')
      .map((item) => normalizePromptTemplateRecord(item));
  } catch {
    return [];
  }
}

export async function saveLocalPromptTemplates(
  templates: PromptTemplateRecord[],
): Promise<void> {
  await setCacheEntry(CACHE_KEYS.PROMPT_TEMPLATES, templates);
}

export async function loadPromptTemplateSyncQueue(): Promise<
  PromptTemplateSyncQueueEntry[]
> {
  try {
    const raw = await getCacheEntry<PromptTemplateSyncQueueEntry[]>(
      CACHE_KEYS.PROMPT_TEMPLATE_SYNC_QUEUE,
    );
    return Array.isArray(raw) ? raw : [];
  } catch {
    return [];
  }
}

export async function savePromptTemplateSyncQueue(
  queue: PromptTemplateSyncQueueEntry[],
): Promise<void> {
  await setCacheEntry(CACHE_KEYS.PROMPT_TEMPLATE_SYNC_QUEUE, queue);
}

export async function getActivePromptSyncUserId(): Promise<string | null> {
  if (!isSupabaseConfigured) return null;
  const client = getSupabaseClient();
  if (!client) return null;
  try {
    const {data} = await client.auth.getSession();
    return data.session?.user?.id ?? null;
  } catch {
    return null;
  }
}

export async function savePromptTemplateLocally(
  input: SavePromptTemplateInput,
): Promise<{
  ok: boolean;
  error?: string;
  saved?: PromptTemplateRecord;
  templates: PromptTemplateRecord[];
  pendingCount: number;
}> {
  const current = await loadLocalPromptTemplates();
  const queue = await loadPromptTemplateSyncQueue();
  const res = upsertLocalPromptTemplate(current, input, Date.now());
  if (!res.ok || !res.saved || !res.nextList) {
    return {
      ok: false,
      error: res.error,
      templates: current,
      pendingCount: queue.length,
    };
  }

  const nextQueue = enqueueTemplateUpsert(queue, res.saved.id, res.saved.updatedAt);
  await saveLocalPromptTemplates(res.nextList);
  await savePromptTemplateSyncQueue(nextQueue);

  return {
    ok: true,
    saved: res.saved,
    templates: res.nextList,
    pendingCount: nextQueue.length,
  };
}

export async function duplicatePromptTemplateLocally(
  sourceId: string,
): Promise<{
  ok: boolean;
  error?: string;
  duplicated?: PromptTemplateRecord;
  templates: PromptTemplateRecord[];
  pendingCount: number;
}> {
  const current = await loadLocalPromptTemplates();
  const queue = await loadPromptTemplateSyncQueue();
  const res = duplicatePromptTemplate(current, sourceId, Date.now());
  if (!res.ok || !res.duplicated || !res.nextList) {
    return {
      ok: false,
      error: res.error,
      templates: current,
      pendingCount: queue.length,
    };
  }

  const nextQueue = enqueueTemplateUpsert(
    queue,
    res.duplicated.id,
    res.duplicated.updatedAt,
  );
  await saveLocalPromptTemplates(res.nextList);
  await savePromptTemplateSyncQueue(nextQueue);

  return {
    ok: true,
    duplicated: res.duplicated,
    templates: res.nextList,
    pendingCount: nextQueue.length,
  };
}

export async function deletePromptTemplateLocally(
  templateId: string,
): Promise<{
  ok: boolean;
  templates: PromptTemplateRecord[];
  pendingCount: number;
}> {
  const current = await loadLocalPromptTemplates();
  const queue = await loadPromptTemplateSyncQueue();
  const res = softDeletePromptTemplate(current, templateId, Date.now());
  if (!res.ok || !res.deleted) {
    return {
      ok: false,
      templates: current,
      pendingCount: queue.length,
    };
  }

  const nextQueue = enqueueTemplateSoftDelete(
    queue,
    res.deleted.id,
    res.deleted.deletedAt ?? res.deleted.updatedAt,
  );
  await saveLocalPromptTemplates(res.nextList);
  await savePromptTemplateSyncQueue(nextQueue);

  return {
    ok: true,
    templates: res.nextList,
    pendingCount: nextQueue.length,
  };
}

/**
 * Bidirectional offline-first sync for teacher/admin personal Prompt Templates
 * against `public.prompt_templates` (owner-only RLS).
 * - Guest mode (not logged in) stays 100% local with zero network requests.
 * - Offline mode queues changes cleanly in IndexedDB without errors.
 */
export async function syncPromptTemplatesWithCloud(
  isOnline: boolean,
): Promise<PromptTemplateSyncResult> {
  const localTemplates = await loadLocalPromptTemplates();
  let queue = await loadPromptTemplateSyncQueue();

  const userId = await getActivePromptSyncUserId();
  if (!userId) {
    return {
      ok: true,
      isAuthenticated: false,
      templates: localTemplates,
      pendingCount: 0,
      pushed: 0,
      pulled: 0,
      deletedRemote: 0,
      deletedLocal: 0,
      friendlyError: null,
    };
  }

  if (!isOnline) {
    return {
      ok: true,
      isAuthenticated: true,
      templates: localTemplates,
      pendingCount: queue.length,
      pushed: 0,
      pulled: 0,
      deletedRemote: 0,
      deletedLocal: 0,
      friendlyError: null,
    };
  }

  const client = getSupabaseClient();
  if (!client) {
    return {
      ok: true,
      isAuthenticated: false,
      templates: localTemplates,
      pendingCount: 0,
      pushed: 0,
      pulled: 0,
      deletedRemote: 0,
      deletedLocal: 0,
      friendlyError: null,
    };
  }

  try {
    const {data: remoteData, error: fetchError} = await client
      .from('prompt_templates')
      .select(
        'id, owner_id, name, contract_version, config, custom_block_a, created_at, updated_at, deleted_at',
      )
      .eq('owner_id', userId);

    if (fetchError) {
      const msg = fetchError.message ?? '';
      const isMissingTable =
        fetchError.code === '42P01' ||
        fetchError.code === 'PGRST205' ||
        /prompt_templates/i.test(msg);
      const isPermissionDenied = fetchError.code === '42501';

      return {
        ok: false,
        isAuthenticated: true,
        templates: localTemplates,
        pendingCount: queue.length,
        pushed: 0,
        pulled: 0,
        deletedRemote: 0,
        deletedLocal: 0,
        friendlyError: isPermissionDenied
          ? 'Hak akses tabel prompt_templates belum diberikan (GRANT authenticated). Template tetap aman tersimpan lokal.'
          : isMissingTable
            ? 'Tabel cloud prompt_templates belum diaktifkan di Supabase. Template tetap aman tersimpan lokal.'
            : 'Sinkronisasi cloud tertunda sementara. Template tetap aman tersimpan lokal.',
      };
    }

    const remoteTemplates = Array.isArray(remoteData)
      ? (remoteData as CloudPromptTemplateRow[]).map(mapCloudRowToTemplate)
      : [];

    const plan = planPromptTemplateReconciliation({
      localTemplates,
      remoteTemplates,
      queue,
    });

    let pushed = 0;
    let deletedRemote = 0;
    let firstPushError: string | null = null;

    for (const item of plan.toPushUpsert) {
      const {error} = await client
        .from('prompt_templates')
        .upsert(mapTemplateToCloudRow(item, userId), {onConflict: 'id'});
      if (error) {
        firstPushError =
          firstPushError ??
          'Sebagian template belum terkirim ke cloud dan tetap berada di antrean lokal.';
      } else {
        pushed += 1;
        queue = removeTemplateQueueEntry(queue, item.id);
      }
    }

    for (const tombstone of plan.toPushDelete) {
      const {error} = await client
        .from('prompt_templates')
        .upsert(mapTemplateToCloudRow(tombstone, userId), {onConflict: 'id'});
      if (error) {
        firstPushError =
          firstPushError ??
          'Sebagian penghapusan template menunggu sinkron ulang.';
      } else {
        deletedRemote += 1;
        queue = removeTemplateQueueEntry(queue, tombstone.id);
      }
    }

    // Clear queue entries for items already in sync or pulled from remote
    const remainingPendingIds = new Set<string>();
    if (firstPushError) {
      for (const q of queue) {
        remainingPendingIds.add(q.templateId);
      }
    } else {
      queue = [];
    }

    await saveLocalPromptTemplates(plan.mergedLocal);
    await savePromptTemplateSyncQueue(queue);

    return {
      ok: firstPushError === null,
      isAuthenticated: true,
      templates: plan.mergedLocal,
      pendingCount: remainingPendingIds.size,
      pushed,
      pulled: plan.pulledCount,
      deletedRemote,
      deletedLocal: plan.deletedLocalCount,
      friendlyError: firstPushError,
    };
  } catch {
    return {
      ok: false,
      isAuthenticated: true,
      templates: localTemplates,
      pendingCount: queue.length,
      pushed: 0,
      pulled: 0,
      deletedRemote: 0,
      deletedLocal: 0,
      friendlyError:
        'Koneksi ke server cloud terputus sementara. Template tetap tersimpan aman secara lokal.',
    };
  }
}
