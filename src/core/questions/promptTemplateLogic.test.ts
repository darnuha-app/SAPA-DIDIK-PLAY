import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildFullAiPrompt,
  DEFAULT_PROMPT_CONFIG,
  PROMPT_CONTRACT_VERSION,
} from './promptBuilder';
import {
  deriveTemplateSyncBadge,
  duplicatePromptTemplate,
  enqueueTemplateSoftDelete,
  enqueueTemplateUpsert,
  getVisiblePromptTemplates,
  planPromptTemplateReconciliation,
  resolvePromptTemplateConflict,
  softDeletePromptTemplate,
  upsertLocalPromptTemplate,
  type PromptTemplateRecord,
  type PromptTemplateSyncQueueEntry,
} from './promptTemplateLogic';

test('Multi-Template CRUD supports save, edit, duplicate, soft-delete, and name validation', () => {
  let list: PromptTemplateRecord[] = [];

  // Reject too-short name
  const invalid = upsertLocalPromptTemplate(
    list,
    {name: 'A', config: DEFAULT_PROMPT_CONFIG},
    1000,
  );
  assert.equal(invalid.ok, false);

  // Create first template
  const created = upsertLocalPromptTemplate(
    list,
    {
      name: 'MTK Pecahan Kls 4',
      config: {...DEFAULT_PROMPT_CONFIG, fase: 'B', kelas: '4'},
    },
    2000,
  );
  assert.equal(created.ok, true);
  assert.ok(created.saved && created.nextList);
  assert.equal(created.saved.contractVersion, PROMPT_CONTRACT_VERSION);
  list = created.nextList;

  // Update same template
  const updated = upsertLocalPromptTemplate(
    list,
    {
      id: created.saved.id,
      name: 'MTK Pecahan Kls 4 (Revisi)',
      config: {...DEFAULT_PROMPT_CONFIG, fase: 'B', kelas: '4'},
    },
    3000,
  );
  assert.equal(updated.ok, true);
  list = updated.nextList!;
  assert.equal(getVisiblePromptTemplates(list).length, 1);
  assert.equal(getVisiblePromptTemplates(list)[0].name, 'MTK Pecahan Kls 4 (Revisi)');

  // Duplicate template
  const dup = duplicatePromptTemplate(list, created.saved.id, 4000);
  assert.equal(dup.ok, true);
  assert.ok(dup.duplicated && dup.nextList);
  list = dup.nextList;
  assert.equal(getVisiblePromptTemplates(list).length, 2);
  assert.match(dup.duplicated.name, /\(Salinan\)/);

  // Soft-delete preserves tombstone while hiding from visible list
  const deleted = softDeletePromptTemplate(list, created.saved.id, 5000);
  assert.equal(deleted.ok, true);
  list = deleted.nextList;
  assert.equal(getVisiblePromptTemplates(list).length, 1);
  assert.equal(list.length, 2); // tombstone kept for cross-device sync
  assert.ok(list.find((item) => item.id === created.saved!.id)?.deletedAt);
});

test('Last-Write updatedAt and soft-delete deletedAt tombstones prevent template resurrection across HP <-> Laptop', () => {
  // Laptop edited newer than HP -> HP pulls remote
  assert.equal(
    resolvePromptTemplateConflict({
      local: {updatedAt: 1000, deletedAt: null},
      remote: {updatedAt: 2000, deletedAt: null},
    }),
    'pull_remote',
  );

  // HP edited newer than Laptop -> HP pushes local
  assert.equal(
    resolvePromptTemplateConflict({
      local: {updatedAt: 3000, deletedAt: null},
      remote: {updatedAt: 2000, deletedAt: null},
    }),
    'push_local',
  );

  // HP deleted while offline -> pushes delete to cloud instead of resurrecting stale remote
  assert.equal(
    resolvePromptTemplateConflict({
      local: {updatedAt: 4000, deletedAt: 4000},
      remote: {updatedAt: 2000, deletedAt: null},
      pendingLocalDeleteAt: 4000,
    }),
    'push_delete',
  );

  // Remote deleted after HP's stale local copy -> HP deletes local copy
  assert.equal(
    resolvePromptTemplateConflict({
      local: {updatedAt: 2000, deletedAt: null},
      remote: {updatedAt: 5000, deletedAt: 5000},
    }),
    'delete_local',
  );

  // Full reconciliation plan test
  const localRes = upsertLocalPromptTemplate(
    [],
    {id: 'tpl-1', name: 'PAI Tajwid Fase A', config: DEFAULT_PROMPT_CONFIG},
    1000,
  );
  const localDeleted = softDeletePromptTemplate(
    localRes.nextList!,
    'tpl-1',
    3000,
  );
  const remoteActive: PromptTemplateRecord = {
    ...localRes.saved!,
    updatedAt: 2000,
    deletedAt: null,
  };
  const remoteNewOnLaptop: PromptTemplateRecord = {
    ...localRes.saved!,
    id: 'tpl-2',
    name: 'IPA Tata Surya SMP',
    updatedAt: 2500,
    deletedAt: null,
  };

  let queue: PromptTemplateSyncQueueEntry[] = [];
  queue = enqueueTemplateUpsert(queue, 'tpl-1', 1000);
  queue = enqueueTemplateSoftDelete(queue, 'tpl-1', 3000);
  assert.equal(queue.length, 1);
  assert.equal(queue[0].action, 'soft_delete');

  const plan = planPromptTemplateReconciliation({
    localTemplates: localDeleted.nextList,
    remoteTemplates: [remoteActive, remoteNewOnLaptop],
    queue,
  });

  assert.equal(plan.toPushDelete.length, 1);
  assert.equal(plan.toPushDelete[0].id, 'tpl-1');
  assert.equal(plan.pulledCount, 1);
  assert.deepEqual(
    getVisiblePromptTemplates(plan.mergedLocal).map((item) => item.id),
    ['tpl-2'],
  );
});

test('deriveTemplateSyncBadge renders clear Indonesian sync status for Guest, Offline, Synced, and Syncing', () => {
  assert.equal(
    deriveTemplateSyncBadge({
      isOnline: true,
      isAuthenticated: false,
      isSyncing: false,
      pendingCount: 0,
      lastError: null,
    }).label,
    'Tersimpan Lokal',
  );

  assert.equal(
    deriveTemplateSyncBadge({
      isOnline: false,
      isAuthenticated: true,
      isSyncing: false,
      pendingCount: 2,
      lastError: null,
    }).label,
    'Menunggu Sinyal (2)',
  );

  assert.equal(
    deriveTemplateSyncBadge({
      isOnline: true,
      isAuthenticated: true,
      isSyncing: false,
      pendingCount: 0,
      lastError: null,
    }).label,
    'Tersinkron',
  );
});

test('Legacy v1.0 saved templates remain loadable and automatically compile against latest Kontrak Soal v1.2', () => {
  const legacyTemplate: PromptTemplateRecord = {
    id: 'legacy-v10',
    name: 'Template Lama v1.0',
    config: {...DEFAULT_PROMPT_CONFIG, fase: 'D', mapel: 'IPA'},
    customBlockA: null,
    contractVersion: 'v1.0',
    createdAt: 1000,
    updatedAt: 1000,
    deletedAt: null,
  };

  const visible = getVisiblePromptTemplates([legacyTemplate]);
  assert.equal(visible.length, 1);
  assert.equal(visible[0].contractVersion, 'v1.0');

  const compiledPrompt = buildFullAiPrompt(visible[0].config, visible[0].customBlockA ?? undefined);
  assert.equal(PROMPT_CONTRACT_VERSION, 'v1.2');
  assert.match(compiledPrompt, /KONTRAK SOAL v1\.2/);
  assert.ok(compiledPrompt.includes('```json'));
});

