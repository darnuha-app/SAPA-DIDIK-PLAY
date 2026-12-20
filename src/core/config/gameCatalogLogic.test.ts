import assert from 'node:assert/strict';
import test from 'node:test';
import {
  canRoleAccessPack,
  DEFAULT_HOME_POPULAR_LIMIT,
  filterAndSortHomeGames,
  incrementLocalPlayStatsMap,
  isValidGameStatId,
  mergePlayStatsMaps,
  type GamePlayStatsMap,
} from './gameCatalogLogic';
import {
  deriveDefaultEducationLevels,
  resolveGameCatalogItem,
  type EducationLevel,
  type SubscriptionTier,
} from './tierLogic';
import type {GamePluginDefinition} from '../registry/types';

function makeResolvedItem(params: {
  id: string;
  title: string;
  displayOrder: number;
  minTier?: SubscriptionTier;
  status?: 'active' | 'coming_soon' | 'maintenance';
  isNew?: boolean;
  publishedAt?: string;
  supportedPhases?: ('A' | 'B' | 'C' | 'D' | 'E' | 'F')[];
  educationLevels?: EducationLevel[];
}) {
  const plugin: GamePluginDefinition = {
    id: params.id,
    name: params.title,
    description: `Deskripsi ${params.title}`,
    category: 'kuis',
    iconEmoji: '🎮',
    supportedPhases: params.supportedPhases ?? ['A', 'B', 'C'],
    supportedQuestionTypes: ['pilihan_ganda'],
    minTier: params.minTier ?? 'free',
    displayOrder: params.displayOrder,
    component: () => null,
  };

  return resolveGameCatalogItem({
    plugin,
    override: {
      status: params.status ?? 'active',
      isNew: params.isNew,
      publishedAt: params.publishedAt,
      educationLevels: params.educationLevels,
    },
    userTier: 'free',
    isPackCompatible: true,
    fallbackOrder: params.displayOrder,
  });
}

test('filterAndSortHomeGames caps popular view to 6 games by default, ranks by playCount DESC with displayOrder tie-breaker, and excludes maintenance games', () => {
  const items = [
    makeResolvedItem({id: 'game_1', title: 'Game 1', displayOrder: 1}),
    makeResolvedItem({id: 'game_2', title: 'Game 2', displayOrder: 2}),
    makeResolvedItem({id: 'game_3', title: 'Game 3', displayOrder: 3}),
    makeResolvedItem({id: 'game_4', title: 'Game 4', displayOrder: 4}),
    makeResolvedItem({id: 'game_5', title: 'Game 5', displayOrder: 5}),
    makeResolvedItem({id: 'game_6', title: 'Game 6', displayOrder: 6}),
    makeResolvedItem({id: 'game_7', title: 'Game 7', displayOrder: 7}),
    makeResolvedItem({id: 'game_8', title: 'Game 8', displayOrder: 8}),
    makeResolvedItem({
      id: 'game_hidden',
      title: 'Hidden',
      displayOrder: 0,
      status: 'maintenance',
    }),
  ];

  const playStats: GamePlayStatsMap = {
    game_7: {gameId: 'game_7', playCount: 150, lastPlayedAt: null},
    game_3: {gameId: 'game_3', playCount: 90, lastPlayedAt: null},
    game_8: {gameId: 'game_8', playCount: 40, lastPlayedAt: null},
  };

  const popularDefault = filterAndSortHomeGames({
    items,
    filter: 'popular',
    playStats,
  });

  assert.equal(DEFAULT_HOME_POPULAR_LIMIT, 6);
  assert.equal(popularDefault.visibleGames.length, 6);
  assert.equal(popularDefault.totalMatchingCount, 8);
  assert.equal(popularDefault.isCappedByPopularLimit, true);
  assert.equal(popularDefault.hasMoreToShow, true);
  assert.deepEqual(
    popularDefault.visibleGames.map((g) => g.plugin.id),
    ['game_7', 'game_3', 'game_8', 'game_1', 'game_2', 'game_4'],
  );

  // Expand via showAll or filter='all'
  const expanded = filterAndSortHomeGames({
    items,
    filter: 'popular',
    playStats,
    showAll: true,
  });
  assert.equal(expanded.visibleGames.length, 8);
  assert.equal(expanded.hasMoreToShow, false);

  const allView = filterAndSortHomeGames({
    items,
    filter: 'all',
    playStats,
  });
  assert.equal(allView.visibleGames.length, 8);
  assert.equal(allView.isCappedByPopularLimit, false);
});

test('filterAndSortHomeGames supports newest sorting and strict license tier filters (free, plus, pro, platinum)', () => {
  const items = [
    makeResolvedItem({
      id: 'old_free',
      title: 'Old Free',
      displayOrder: 1,
      minTier: 'free',
      publishedAt: '2025-01-01T00:00:00Z',
    }),
    makeResolvedItem({
      id: 'new_plus',
      title: 'New Plus',
      displayOrder: 2,
      minTier: 'plus',
      isNew: true,
      publishedAt: '2026-03-01T00:00:00Z',
    }),
    makeResolvedItem({
      id: 'newer_pro',
      title: 'Newer Pro',
      displayOrder: 3,
      minTier: 'pro',
      isNew: true,
      publishedAt: '2026-06-15T00:00:00Z',
    }),
    makeResolvedItem({
      id: 'plat_game',
      title: 'Platinum Arena',
      displayOrder: 4,
      minTier: 'platinum',
      publishedAt: '2026-04-01T00:00:00Z',
    }),
  ];

  const newest = filterAndSortHomeGames({items, filter: 'newest'});
  assert.deepEqual(
    newest.visibleGames.map((g) => g.plugin.id),
    ['newer_pro', 'new_plus', 'plat_game', 'old_free'],
  );

  assert.deepEqual(
    filterAndSortHomeGames({items, filter: 'free'}).visibleGames.map(
      (g) => g.plugin.id,
    ),
    ['old_free'],
  );
  assert.deepEqual(
    filterAndSortHomeGames({items, filter: 'plus'}).visibleGames.map(
      (g) => g.plugin.id,
    ),
    ['new_plus'],
  );
  assert.deepEqual(
    filterAndSortHomeGames({items, filter: 'pro'}).visibleGames.map(
      (g) => g.plugin.id,
    ),
    ['newer_pro'],
  );
  assert.deepEqual(
    filterAndSortHomeGames({items, filter: 'platinum'}).visibleGames.map(
      (g) => g.plugin.id,
    ),
    ['plat_game'],
  );
});

test('mergePlayStatsMaps and incrementLocalPlayStatsMap keep highest count offline and validate game IDs', () => {
  assert.equal(isValidGameStatId('tug_of_war'), true);
  assert.equal(isValidGameStatId('quiz-arena-2'), true);
  assert.equal(isValidGameStatId('bad id!'), false);
  assert.equal(isValidGameStatId('a'), false);

  const localAfterClick = incrementLocalPlayStatsMap(
    {tug_of_war: {gameId: 'tug_of_war', playCount: 10, lastPlayedAt: null}},
    'tug_of_war',
    '2026-05-01T10:00:00Z',
  );
  assert.equal(localAfterClick.tug_of_war.playCount, 11);

  const merged = mergePlayStatsMaps(
    {
      tug_of_war: {
        gameId: 'tug_of_war',
        playCount: 9,
        lastPlayedAt: '2026-05-01T09:00:00Z',
      },
      math_dash: {
        gameId: 'math_dash',
        playCount: 25,
        lastPlayedAt: '2026-05-01T08:00:00Z',
      },
    },
    localAfterClick,
  );
  assert.equal(merged.tug_of_war.playCount, 11);
  assert.equal(merged.math_dash.playCount, 25);
});

test('canRoleAccessPack enforces audience_scope and license tier gating for Guest, Siswa, Umum, Guru, and Root Admin', () => {
  // Bundled starter packs are always unlocked for everyone
  assert.equal(
    canRoleAccessPack({
      role: 'student',
      userTier: 'free',
      packSource: 'bundled',
    }).unlocked,
    true,
  );

  // Teacher-only library packs are hidden from Siswa, Umum, and Guest
  for (const role of ['student', 'general', null] as const) {
    const decision = canRoleAccessPack({
      role,
      userTier: 'platinum',
      packSource: 'library',
      audienceScope: 'teacher_only',
      packMinTier: 'free',
    });
    assert.equal(decision.visible, false);
    assert.equal(decision.unlocked, false);
  }

  // Public student packs: visible to Siswa/Umum/Guest, unlocked iff userTier >= packMinTier
  const lockedForFreeStudent = canRoleAccessPack({
    role: 'student',
    userTier: 'free',
    packSource: 'library',
    audienceScope: 'public_all',
    packMinTier: 'pro',
  });
  assert.equal(lockedForFreeStudent.visible, true);
  assert.equal(lockedForFreeStudent.unlocked, false);
  assert.equal(lockedForFreeStudent.requiredTier, 'pro');

  const unlockedForProStudent = canRoleAccessPack({
    role: 'student',
    userTier: 'pro',
    packSource: 'library',
    audienceScope: 'public_all',
    packMinTier: 'pro',
  });
  assert.equal(unlockedForProStudent.visible, true);
  assert.equal(unlockedForProStudent.unlocked, true);

  // User custom packs are hidden from Siswa/Umum but unlocked for Guru
  assert.equal(
    canRoleAccessPack({
      role: 'general',
      userTier: 'platinum',
      packSource: 'user_custom',
    }).visible,
    false,
  );
  assert.equal(
    canRoleAccessPack({
      role: 'teacher',
      userTier: 'free',
      packSource: 'user_custom',
    }).unlocked,
    true,
  );

  // Root Admin always has full visibility & unlock
  const adminAccess = canRoleAccessPack({
    role: 'root_admin',
    userTier: 'free',
    packSource: 'library',
    audienceScope: 'teacher_only',
    packMinTier: 'platinum',
  });
  assert.equal(adminAccess.visible, true);
  assert.equal(adminAccess.unlocked, true);
});

test('deriveDefaultEducationLevels and filterAndSortHomeGames support PAUD/SD/SMP/SMA combined with license filters', () => {
  assert.deepEqual(deriveDefaultEducationLevels(['A', 'B', 'C']), ['sd']);
  assert.deepEqual(deriveDefaultEducationLevels(['A', 'D', 'E']), [
    'sd',
    'smp',
    'sma',
  ]);
  // PAUD is opt-in via Admin override, never auto-derived from SD phases
  assert.equal(deriveDefaultEducationLevels(['A']).includes('paud'), false);

  const items = [
    makeResolvedItem({
      id: 'paud_warna',
      title: 'Tebak Warna PAUD',
      displayOrder: 1,
      minTier: 'free',
      educationLevels: ['paud', 'sd'],
    }),
    makeResolvedItem({
      id: 'sd_tambang',
      title: 'Tarik Tambang',
      displayOrder: 2,
      minTier: 'free',
      supportedPhases: ['A', 'B', 'C', 'D'],
    }),
    makeResolvedItem({
      id: 'sma_fisika',
      title: 'Lab Fisika SMA',
      displayOrder: 3,
      minTier: 'pro',
      supportedPhases: ['E', 'F'],
    }),
  ];

  // PAUD filter returns only Admin-tagged PAUD games
  const paudFree = filterAndSortHomeGames({
    items,
    filter: 'free',
    educationLevel: 'paud',
  });
  assert.deepEqual(
    paudFree.visibleGames.map((g) => g.plugin.id),
    ['paud_warna'],
  );

  // SMP auto-derived from Phase D
  const smpAll = filterAndSortHomeGames({
    items,
    filter: 'popular',
    educationLevel: 'smp',
  });
  assert.deepEqual(
    smpAll.visibleGames.map((g) => g.plugin.id),
    ['sd_tambang'],
  );

  // SMA + Free returns empty cleanly
  const smaFree = filterAndSortHomeGames({
    items,
    filter: 'free',
    educationLevel: 'sma',
  });
  assert.equal(smaFree.visibleGames.length, 0);

  // SMA + Pro returns Lab Fisika
  const smaPro = filterAndSortHomeGames({
    items,
    filter: 'pro',
    educationLevel: 'sma',
  });
  assert.deepEqual(
    smaPro.visibleGames.map((g) => g.plugin.id),
    ['sma_fisika'],
  );
});
