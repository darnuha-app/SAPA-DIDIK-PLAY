import {
  clampReferenceNotes,
  normalizePromptBuilderConfig,
  PROMPT_CONTRACT_VERSION,
  type PromptBuilderConfig,
} from './promptBuilder';

export const MAX_TEMPLATE_NAME_CHARS = 160;
export const MAX_CUSTOM_BLOCK_A_CHARS = 12_000;

export interface PromptTemplateRecord {
  id: string;
  name: string;
  contractVersion: string;
  config: PromptBuilderConfig;
  customBlockA: string | null;
  createdAt: number;
  updatedAt: number;
  deletedAt: number | null;
}

export type PromptTemplateSyncAction = 'upsert' | 'soft_delete';

export interface PromptTemplateSyncQueueEntry {
  templateId: string;
  action: PromptTemplateSyncAction;
  updatedAt: number;
  attempts: number;
  lastError?: string;
}

export type PromptTemplateSyncPhase =
  | 'synced'
  | 'local_only'
  | 'waiting_signal'
  | 'syncing'
  | 'error';

export type PromptTemplateConflictResolution =
  | 'push_local'
  | 'pull_remote'
  | 'push_delete'
  | 'delete_local'
  | 'in_sync';

export interface SavePromptTemplateInput {
  id?: string;
  name: string;
  config: PromptBuilderConfig;
  customBlockA?: string | null;
  contractVersion?: string;
}

export function validateTemplateName(rawName: string): {
  valid: boolean;
  name: string;
  error?: string;
} {
  const trimmed = rawName.trim();
  if (trimmed.length < 2) {
    return {
      valid: false,
      name: trimmed,
      error: 'Nama template minimal 2 karakter (misal: "MTK Pecahan Kls 4").',
    };
  }
  if (trimmed.length > MAX_TEMPLATE_NAME_CHARS) {
    return {
      valid: false,
      name: trimmed.slice(0, MAX_TEMPLATE_NAME_CHARS),
      error: `Nama template maksimal ${MAX_TEMPLATE_NAME_CHARS} karakter.`,
    };
  }
  return {valid: true, name: trimmed};
}

export function createPromptTemplateId(
  name: string,
  existingIds: ReadonlySet<string>,
  nowMs = Date.now(),
): string {
  const slug =
    name
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 32) || 'template';
  const suffix = nowMs.toString(36).slice(-6);
  let candidate = `pt_${slug}_${suffix}`;
  let counter = 2;
  while (existingIds.has(candidate)) {
    candidate = `pt_${slug}_${suffix}_${counter}`;
    counter += 1;
  }
  return candidate.slice(0, 64);
}

export function clampCustomBlockA(raw: string | null | undefined): string | null {
  if (raw === null || raw === undefined) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  return trimmed.length > MAX_CUSTOM_BLOCK_A_CHARS
    ? trimmed.slice(0, MAX_CUSTOM_BLOCK_A_CHARS)
    : trimmed;
}

export function normalizePromptTemplateRecord(
  raw: Partial<PromptTemplateRecord> & {id: string; name: string},
): PromptTemplateRecord {
  const normalizedConfig = normalizePromptBuilderConfig(raw.config);
  normalizedConfig.referenceNotes = clampReferenceNotes(
    normalizedConfig.referenceNotes ?? '',
  );
  const now = Date.now();
  const createdAt =
    typeof raw.createdAt === 'number' && Number.isFinite(raw.createdAt)
      ? raw.createdAt
      : now;
  const updatedAt =
    typeof raw.updatedAt === 'number' && Number.isFinite(raw.updatedAt)
      ? raw.updatedAt
      : createdAt;
  const deletedAt =
    typeof raw.deletedAt === 'number' && Number.isFinite(raw.deletedAt)
      ? raw.deletedAt
      : null;

  return {
    id: raw.id.trim(),
    name: raw.name.trim().slice(0, MAX_TEMPLATE_NAME_CHARS) || 'Template Tanpa Nama',
    contractVersion: (raw.contractVersion ?? PROMPT_CONTRACT_VERSION).trim() || PROMPT_CONTRACT_VERSION,
    config: normalizedConfig,
    customBlockA: clampCustomBlockA(raw.customBlockA),
    createdAt,
    updatedAt,
    deletedAt,
  };
}

export function getVisiblePromptTemplates(
  templates: readonly PromptTemplateRecord[],
): PromptTemplateRecord[] {
  return templates
    .filter((item) => item.deletedAt === null)
    .sort((a, b) => b.updatedAt - a.updatedAt);
}

export function upsertLocalPromptTemplate(
  currentList: readonly PromptTemplateRecord[],
  input: SavePromptTemplateInput,
  nowMs = Date.now(),
): {
  ok: boolean;
  error?: string;
  saved?: PromptTemplateRecord;
  nextList?: PromptTemplateRecord[];
} {
  const nameCheck = validateTemplateName(input.name);
  if (!nameCheck.valid) {
    return {ok: false, error: nameCheck.error};
  }

  const existingIds = new Set(currentList.map((item) => item.id));
  const requestedId = input.id?.trim();
  const existing = requestedId
    ? currentList.find((item) => item.id === requestedId)
    : undefined;

  const targetId = existing
    ? existing.id
    : requestedId && !existingIds.has(requestedId)
      ? requestedId
      : createPromptTemplateId(nameCheck.name, existingIds, nowMs);

  const normalizedConfig = normalizePromptBuilderConfig(input.config);
  normalizedConfig.referenceNotes = clampReferenceNotes(
    normalizedConfig.referenceNotes ?? '',
  );

  const saved: PromptTemplateRecord = {
    id: targetId,
    name: nameCheck.name,
    contractVersion: input.contractVersion || PROMPT_CONTRACT_VERSION,
    config: normalizedConfig,
    customBlockA: clampCustomBlockA(input.customBlockA),
    createdAt: existing?.createdAt ?? nowMs,
    updatedAt: nowMs,
    deletedAt: null,
  };

  const filtered = currentList.filter((item) => item.id !== targetId);
  return {
    ok: true,
    saved,
    nextList: [saved, ...filtered],
  };
}

export function duplicatePromptTemplate(
  currentList: readonly PromptTemplateRecord[],
  sourceId: string,
  nowMs = Date.now(),
): {
  ok: boolean;
  error?: string;
  duplicated?: PromptTemplateRecord;
  nextList?: PromptTemplateRecord[];
} {
  const source = currentList.find(
    (item) => item.id === sourceId && item.deletedAt === null,
  );
  if (!source) {
    return {ok: false, error: 'Template sumber tidak ditemukan.'};
  }

  const copyName = `${source.name.slice(0, MAX_TEMPLATE_NAME_CHARS - 10)} (Salinan)`;
  const res = upsertLocalPromptTemplate(
    currentList,
    {
      name: copyName,
      config: source.config,
      customBlockA: source.customBlockA,
      contractVersion: source.contractVersion,
    },
    nowMs,
  );
  if (!res.ok || !res.saved || !res.nextList) {
    return {ok: false, error: res.error ?? 'Gagal menduplikasi template.'};
  }
  return {
    ok: true,
    duplicated: res.saved,
    nextList: res.nextList,
  };
}

/**
 * Soft-deletes a template by stamping `deletedAt` tombstone so deleted items
 * NEVER resurrect across HP <-> Laptop cloud sync.
 */
export function softDeletePromptTemplate(
  currentList: readonly PromptTemplateRecord[],
  templateId: string,
  nowMs = Date.now(),
): {
  ok: boolean;
  deleted?: PromptTemplateRecord;
  nextList: PromptTemplateRecord[];
} {
  const target = currentList.find((item) => item.id === templateId);
  if (!target) {
    return {ok: false, nextList: [...currentList]};
  }

  const tombstone: PromptTemplateRecord = {
    ...target,
    updatedAt: Math.max(nowMs, target.updatedAt + 1),
    deletedAt: Math.max(nowMs, target.updatedAt + 1),
  };

  return {
    ok: true,
    deleted: tombstone,
    nextList: currentList.map((item) =>
      item.id === templateId ? tombstone : item,
    ),
  };
}

export function enqueueTemplateUpsert(
  queue: readonly PromptTemplateSyncQueueEntry[],
  templateId: string,
  updatedAt: number,
): PromptTemplateSyncQueueEntry[] {
  const filtered = queue.filter((entry) => entry.templateId !== templateId);
  return [
    ...filtered,
    {
      templateId,
      action: 'upsert',
      updatedAt,
      attempts: 0,
    },
  ];
}

export function enqueueTemplateSoftDelete(
  queue: readonly PromptTemplateSyncQueueEntry[],
  templateId: string,
  deletedAt: number,
): PromptTemplateSyncQueueEntry[] {
  const filtered = queue.filter((entry) => entry.templateId !== templateId);
  return [
    ...filtered,
    {
      templateId,
      action: 'soft_delete',
      updatedAt: deletedAt,
      attempts: 0,
    },
  ];
}

export function removeTemplateQueueEntry(
  queue: readonly PromptTemplateSyncQueueEntry[],
  templateId: string,
): PromptTemplateSyncQueueEntry[] {
  return queue.filter((entry) => entry.templateId !== templateId);
}

/**
 * Deterministic Last-Write (`updatedAt`) + Tombstone (`deletedAt`) conflict resolver
 * for multi-device HP <-> Laptop Prompt Template sync.
 */
export function resolvePromptTemplateConflict(params: {
  local?: Pick<PromptTemplateRecord, 'updatedAt' | 'deletedAt'> | null;
  remote?: Pick<PromptTemplateRecord, 'updatedAt' | 'deletedAt'> | null;
  pendingLocalDeleteAt?: number | null;
}): PromptTemplateConflictResolution {
  const {local, remote, pendingLocalDeleteAt} = params;

  const localDeleteTs = Math.max(
    pendingLocalDeleteAt ?? 0,
    local?.deletedAt ?? 0,
  );
  const remoteDeleteTs = remote?.deletedAt ?? 0;

  // Case 1: Local has a soft-delete tombstone
  if (localDeleteTs > 0) {
    if (!remote) {
      return 'push_delete';
    }
    if (remoteDeleteTs > 0) {
      return 'in_sync';
    }
    // Only resurrect if remote was edited strictly AFTER local deletion
    return remote.updatedAt > localDeleteTs ? 'pull_remote' : 'push_delete';
  }

  // Case 2: Only exists locally (active)
  if (local && !remote) {
    return 'push_local';
  }

  // Case 3: Only exists remotely
  if (!local && remote) {
    return remoteDeleteTs > 0 ? 'in_sync' : 'pull_remote';
  }

  // Case 4: Both local (active) and remote exist
  if (local && remote) {
    if (remoteDeleteTs > 0 && remoteDeleteTs >= local.updatedAt) {
      return 'delete_local';
    }
    if (remote.updatedAt > local.updatedAt) {
      return 'pull_remote';
    }
    if (local.updatedAt > remote.updatedAt) {
      return 'push_local';
    }
    return 'in_sync';
  }

  return 'in_sync';
}

export interface PromptTemplateReconciliationPlan {
  toPushUpsert: PromptTemplateRecord[];
  toPushDelete: PromptTemplateRecord[];
  mergedLocal: PromptTemplateRecord[];
  pulledCount: number;
  deletedLocalCount: number;
}

/**
 * Pure two-way sync planner between local IndexedDB templates and remote Supabase rows.
 */
export function planPromptTemplateReconciliation(params: {
  localTemplates: readonly PromptTemplateRecord[];
  remoteTemplates: readonly PromptTemplateRecord[];
  queue: readonly PromptTemplateSyncQueueEntry[];
}): PromptTemplateReconciliationPlan {
  const localById = new Map<string, PromptTemplateRecord>();
  for (const item of params.localTemplates) {
    localById.set(item.id, item);
  }

  const remoteById = new Map<string, PromptTemplateRecord>();
  for (const item of params.remoteTemplates) {
    remoteById.set(item.id, item);
  }

  const pendingDeleteMap = new Map<string, number>();
  for (const entry of params.queue) {
    if (entry.action === 'soft_delete') {
      pendingDeleteMap.set(entry.templateId, entry.updatedAt);
    }
  }

  const allIds = new Set<string>([
    ...localById.keys(),
    ...remoteById.keys(),
    ...pendingDeleteMap.keys(),
  ]);

  const toPushUpsert: PromptTemplateRecord[] = [];
  const toPushDelete: PromptTemplateRecord[] = [];
  const mergedLocal: PromptTemplateRecord[] = [];
  let pulledCount = 0;
  let deletedLocalCount = 0;

  for (const id of allIds) {
    const local = localById.get(id) ?? null;
    const remote = remoteById.get(id) ?? null;
    const pendingLocalDeleteAt = pendingDeleteMap.get(id) ?? null;

    const decision = resolvePromptTemplateConflict({
      local,
      remote,
      pendingLocalDeleteAt,
    });

    switch (decision) {
      case 'push_local':
        if (local) {
          toPushUpsert.push(local);
          mergedLocal.push(local);
        }
        break;
      case 'pull_remote':
        if (remote) {
          mergedLocal.push(remote);
          pulledCount += 1;
        }
        break;
      case 'push_delete':
        if (local) {
          const deleteTs = Math.max(
            local.deletedAt ?? 0,
            pendingLocalDeleteAt ?? 0,
            local.updatedAt,
          );
          const tombstone: PromptTemplateRecord = {
            ...local,
            updatedAt: deleteTs,
            deletedAt: deleteTs,
          };
          toPushDelete.push(tombstone);
          mergedLocal.push(tombstone);
        } else if (remote && pendingLocalDeleteAt) {
          const tombstone: PromptTemplateRecord = {
            ...remote,
            updatedAt: pendingLocalDeleteAt,
            deletedAt: pendingLocalDeleteAt,
          };
          toPushDelete.push(tombstone);
          mergedLocal.push(tombstone);
        }
        break;
      case 'delete_local':
        if (remote) {
          mergedLocal.push(remote);
          deletedLocalCount += 1;
        }
        break;
      case 'in_sync':
        if (local && local.deletedAt === null) {
          mergedLocal.push(local);
        } else if (remote && remote.deletedAt !== null) {
          mergedLocal.push(remote);
        } else if (local) {
          mergedLocal.push(local);
        }
        break;
    }
  }

  mergedLocal.sort((a, b) => b.updatedAt - a.updatedAt);

  return {
    toPushUpsert,
    toPushDelete,
    mergedLocal,
    pulledCount,
    deletedLocalCount,
  };
}

export function deriveTemplateSyncBadge(params: {
  isOnline: boolean;
  isAuthenticated: boolean;
  isSyncing: boolean;
  pendingCount: number;
  lastError: string | null;
}): {
  phase: PromptTemplateSyncPhase;
  label: string;
  detail: string;
} {
  if (params.isSyncing) {
    return {
      phase: 'syncing',
      label: 'Menyinkron...',
      detail: 'Menyelaraskan template prompt lintas perangkat (HP ↔ Laptop).',
    };
  }

  if (!params.isAuthenticated) {
    return {
      phase: 'local_only',
      label: 'Tersimpan Lokal',
      detail:
        'Mode Tamu aktif — seluruh template tersimpan aman di perangkat ini. Masuk akun untuk sinkron otomatis HP ↔ Laptop.',
    };
  }

  if (!params.isOnline) {
    return {
      phase: 'waiting_signal',
      label:
        params.pendingCount > 0
          ? `Menunggu Sinyal (${params.pendingCount})`
          : 'Menunggu Sinyal',
      detail:
        'Offline — template baru & perubahan disimpan lokal dan otomatis tersinkron saat terhubung internet.',
    };
  }

  if (params.lastError) {
    return {
      phase: 'error',
      label: 'Tersimpan Lokal',
      detail: params.lastError,
    };
  }

  if (params.pendingCount > 0) {
    return {
      phase: 'waiting_signal',
      label: `Menunggu Sinkron (${params.pendingCount})`,
      detail: 'Perubahan template siap diunggah ke cloud.',
    };
  }

  return {
    phase: 'synced',
    label: 'Tersinkron',
    detail: 'Template prompt Anda selaras otomatis antara HP, Tablet, dan Laptop.',
  };
}
