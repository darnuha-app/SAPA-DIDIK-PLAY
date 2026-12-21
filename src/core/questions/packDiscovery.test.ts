import assert from 'node:assert/strict';
import test from 'node:test';
import {
  BANK_SOAL_PAGE_SIZE,
  extractCascadingSubjects,
  filterAndSortPacks,
  getQuickAccessPacks,
  MAX_RECENT_PACK_ENTRIES,
  paginateItems,
  recordPackUsedPure,
  togglePinnedPackPure,
  type DiscoverablePackLike,
  type PackDiscoveryPrefs,
} from './packDiscovery';

function makeSyntheticPacks(count: number): DiscoverablePackLike[] {
  const phases = ['A', 'B', 'C', 'D', 'E', 'F'] as const;
  const subjectsByPhase: Record<string, string[]> = {
    A: ['Matematika', 'Bahasa Indonesia'],
    B: ['IPAS', 'PAI'],
    C: ['Matematika', 'IPAS'],
    D: ['IPA', 'IPS'],
    E: ['Fisika', 'Kimia'],
    F: ['Biologi', 'Ekonomi'],
  };
  const types = [
    ['pilihan_ganda'],
    ['pair'],
    ['pilihan_ganda', 'boolean'],
    ['sequence'],
  ] as const;

  const list: DiscoverablePackLike[] = [];
  for (let i = 0; i < count; i += 1) {
    const phase = phases[i % phases.length];
    const subjs = subjectsByPhase[phase];
    const subject = subjs[Math.floor(i / phases.length) % subjs.length];
    const supportedTypes = [...types[i % types.length]];
    list.push({
      id: `pack-${i + 1}`,
      title: `Paket Latihan ${subject} #${String(i + 1).padStart(3, '0')}`,
      subject,
      phase,
      level: phase === 'D' ? 'SMP' : phase === 'E' || phase === 'F' ? 'SMA' : 'SD',
      supportedTypes,
      itemCount: 5 + (i % 16),
      updatedAt: 1000 + i * 10,
      isDownloaded: i % 5 === 0,
    });
  }
  return list;
}

test('Pin/Unpin and recent usage recording maintain order and cap history at 50 entries', () => {
  let prefs: PackDiscoveryPrefs = {pinnedIds: [], recentUses: {}};

  prefs = togglePinnedPackPure(prefs, 'pack-7');
  prefs = togglePinnedPackPure(prefs, 'pack-2');
  assert.deepEqual(prefs.pinnedIds, ['pack-2', 'pack-7']);

  // Unpin pack-7
  prefs = togglePinnedPackPure(prefs, 'pack-7');
  assert.deepEqual(prefs.pinnedIds, ['pack-2']);

  // Record 65 distinct pack uses -> must cap to MAX_RECENT_PACK_ENTRIES (50) keeping the most recent ones
  for (let i = 1; i <= 65; i += 1) {
    prefs = recordPackUsedPure(prefs, `pack-${i}`, i * 1000);
  }
  const recentKeys = Object.keys(prefs.recentUses);
  assert.equal(recentKeys.length, MAX_RECENT_PACK_ENTRIES);
  assert.equal(prefs.recentUses['pack-65'], 65000);
  assert.equal(prefs.recentUses['pack-1'], undefined);
});

test('Cascading Mapel dropdown narrows cleanly to active Phase and compatible game question types', () => {
  const packs = makeSyntheticPacks(60);

  const faseBSubjects = extractCascadingSubjects(packs, 'B');
  assert.deepEqual(faseBSubjects, ['IPAS', 'PAI']);

  const faseESubjects = extractCascadingSubjects(packs, 'E');
  assert.deepEqual(faseESubjects, ['Fisika', 'Kimia']);

  // Auto-filter for pair-only game (Match & Connect)
  const pairOnlyPacks = filterAndSortPacks(packs, {
    compatibleWithTypes: ['pair'],
  });
  assert.ok(pairOnlyPacks.length > 0);
  assert.ok(
    pairOnlyPacks.every((p) => p.supportedTypes.includes('pair')),
  );
});

test('Recommended sort prioritizes Pinned -> Recently Used -> Newest across 300 packs and supports multi-token search', () => {
  const packs = makeSyntheticPacks(300);
  let prefs: PackDiscoveryPrefs = {pinnedIds: [], recentUses: {}};
  prefs = togglePinnedPackPure(prefs, 'pack-4'); // pinned
  prefs = recordPackUsedPure(prefs, 'pack-12', 999_999); // most recently used

  const sorted = filterAndSortPacks(packs, {
    sortBy: 'recommended',
    prefs,
  });

  assert.equal(sorted.length, 300);
  assert.equal(sorted[0].id, 'pack-4'); // Pinned first
  assert.equal(sorted[1].id, 'pack-12'); // Recently used second

  // Quick Access strip returns pinned first, then recent
  const quick = getQuickAccessPacks(packs, prefs, 4);
  assert.deepEqual(
    quick.map((q) => ({id: q.item.id, reason: q.reason})),
    [
      {id: 'pack-4', reason: 'pinned'},
      {id: 'pack-12', reason: 'recent'},
    ],
  );

  // Multi-token search ("pai fase b") matches accurately
  const multiSearch = filterAndSortPacks(packs, {
    searchQuery: 'pai fase b',
    prefs,
  });
  assert.ok(multiSearch.length > 0);
  assert.ok(
    multiSearch.every((p) => p.subject === 'PAI' && p.phase === 'B'),
  );

  // Pinned-only filter
  const pinnedOnly = filterAndSortPacks(packs, {
    pinnedOnly: true,
    prefs,
  });
  assert.deepEqual(
    pinnedOnly.map((p) => p.id),
    ['pack-4'],
  );
});

test('Pagination slices 250 packs cleanly without bounds overflow and computes exact remaining counts', () => {
  const packs = makeSyntheticPacks(250);

  const page1 = paginateItems(packs, BANK_SOAL_PAGE_SIZE, BANK_SOAL_PAGE_SIZE);
  assert.equal(page1.visibleItems.length, 15);
  assert.equal(page1.remainingCount, 235);
  assert.equal(page1.hasMore, true);
  assert.equal(page1.nextVisibleCount, 30);

  const pageLast = paginateItems(packs, BANK_SOAL_PAGE_SIZE, 255);
  assert.equal(pageLast.visibleItems.length, 250);
  assert.equal(pageLast.remainingCount, 0);
  assert.equal(pageLast.hasMore, false);
});
