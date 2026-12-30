import assert from 'node:assert/strict';
import test from 'node:test';
import {resolveGameCatalogItem} from '../core/config/tierLogic';
import {gamePluginRegistry} from '../core/registry/pluginRegistry';
import type {GamePluginDefinition} from '../core/registry/types';
import {registerAllGamePlugins} from '../plugins';
import {
  SANDBOX_PLUGIN_ID,
  SHOWCASE_ROADMAP_GAMES,
  excludeSandboxCatalogItems,
  filterShowcaseCatalog,
  getVisibleShowcaseComingSoonGames,
  isSandboxPlugin,
} from './showcaseGamesCatalog';

function makeResolvedActivePlugin(params: {
  id: string;
  name: string;
  displayOrder: number;
  isSandbox?: boolean;
  minTier?: 'free' | 'plus' | 'pro' | 'platinum';
  supportedPhases?: ('A' | 'B' | 'C' | 'D' | 'E' | 'F')[];
}) {
  const plugin: GamePluginDefinition = {
    id: params.id,
    name: params.name,
    description: `Deskripsi lengkap permainan ${params.name}.`,
    category: 'kuis',
    supportedPhases: params.supportedPhases ?? ['A', 'B', 'C', 'D', 'E', 'F'],
    supportedQuestionTypes: ['pilihan_ganda'],
    minTier: params.minTier ?? 'free',
    displayOrder: params.displayOrder,
    isSandbox: Boolean(params.isSandbox),
    component: () => null,
  };

  return resolveGameCatalogItem({
    plugin,
    userTier: 'free',
    isPackCompatible: true,
    fallbackOrder: params.displayOrder,
  });
}

test('Showcase Roadmap manifest auto-promotes calistung_wonderland, monopoly_quiz_tour, hole_absorb_quiz & sky_climb_platformer while supporting additional registered games like lcc_champion_stage', () => {
  registerAllGamePlugins();
  const registeredPlugins = gamePluginRegistry.getAll();
  const nonSandboxRegistered = registeredPlugins.filter(
    (p) => !isSandboxPlugin(p),
  );
  const nonSandboxIds = new Set(nonSandboxRegistered.map((p) => p.id));

  // At least 11 active real games (including Game 16, 18, 19, 20 & Game 28 LCC) + 11 visible roadmap
  assert.ok(
    nonSandboxRegistered.length >= 11,
    `Expected at least 11 active non-sandbox games, got ${nonSandboxRegistered.length}`,
  );
  assert.equal(
    nonSandboxIds.has('lcc_champion_stage'),
    true,
    'Game 28 (lcc_champion_stage) harus terdaftar di Plugin Registry',
  );
  assert.equal(SHOWCASE_ROADMAP_GAMES.length, 15);

  const roadmapIds = new Set(SHOWCASE_ROADMAP_GAMES.map((g) => g.gameId));
  assert.equal(roadmapIds.size, 15);

  const visibleRoadmap = getVisibleShowcaseComingSoonGames({
    registeredPluginIds: registeredPlugins.map((p) => p.id),
  });
  assert.equal(visibleRoadmap.length, 9);
  assert.equal(
    visibleRoadmap.some((g) => g.gameId === 'kingdom_tower_defense'),
    false,
    'Game 8 (kingdom_tower_defense) harus otomatis naik kelas dari Segera Hadir saat terdaftar di Plugin Registry',
  );
  assert.equal(
    visibleRoadmap.some((g) => g.gameId === 'quiz_kart_grandprix'),
    false,
    'Game 15 (quiz_kart_grandprix) harus otomatis naik kelas dari Segera Hadir saat terdaftar di Plugin Registry',
  );
  assert.equal(
    visibleRoadmap.some((g) => g.gameId === 'calistung_wonderland'),
    false,
    'Game 16 (calistung_wonderland) harus otomatis naik kelas dari Segera Hadir saat terdaftar di Plugin Registry',
  );
  assert.equal(
    visibleRoadmap.some((g) => g.gameId === 'monopoly_quiz_tour'),
    false,
    'Game 18 (monopoly_quiz_tour) harus otomatis naik kelas dari Segera Hadir saat terdaftar di Plugin Registry',
  );
  assert.equal(
    visibleRoadmap.some((g) => g.gameId === 'hole_absorb_quiz'),
    false,
    'Game 19 (hole_absorb_quiz) harus otomatis naik kelas dari Segera Hadir saat terdaftar di Plugin Registry',
  );
  assert.equal(
    visibleRoadmap.some((g) => g.gameId === 'sky_climb_platformer'),
    false,
    'Game 20 (sky_climb_platformer) harus otomatis naik kelas dari Segera Hadir saat terdaftar di Plugin Registry',
  );

  // Ensure the 4 explicit "Tanpa Paket Soal" games are tagged accurately
  const noPackIds = SHOWCASE_ROADMAP_GAMES.filter(
    (g) => !g.needsQuestionPack,
  ).map((g) => g.gameId);
  assert.deepEqual(noPackIds, [
    'charades_party',
    'ifp_finger_clash',
    'hot_potato_wheel',
    'calistung_wonderland',
  ]);
});

test('Auto-Promote (Auto-Naik Kelas): registering a roadmap gameId in Plugin Registry automatically hides its Segera Hadir card', () => {
  registerAllGamePlugins();
  const baseIds = gamePluginRegistry.getAll().map((p) => p.id);

  const initialRoadmap = getVisibleShowcaseComingSoonGames({
    registeredPluginIds: baseIds,
  });
  assert.equal(initialRoadmap.length, 9);

  // Simulate future release where catch_and_tap and block_blast_quiz are registered
  const promotedRoadmap = getVisibleShowcaseComingSoonGames({
    registeredPluginIds: [...baseIds, 'catch_and_tap', 'block_blast_quiz'],
  });
  assert.equal(promotedRoadmap.length, 7);
  assert.equal(
    promotedRoadmap.some((g) => g.gameId === 'catch_and_tap'),
    false,
  );
  assert.equal(
    promotedRoadmap.some((g) => g.gameId === 'block_blast_quiz'),
    false,
  );
});

test('excludeSandboxCatalogItems hides ergonomic-storage-sandbox from public catalog while keeping 6 real active games', () => {
  const items = [
    makeResolvedActivePlugin({
      id: 'tug_of_war',
      name: 'Tarik Tambang',
      displayOrder: 1,
    }),
    makeResolvedActivePlugin({
      id: SANDBOX_PLUGIN_ID,
      name: 'Papan Uji Sentuh & Media Kelas',
      displayOrder: 10,
      isSandbox: true,
    }),
  ];

  const publicItems = excludeSandboxCatalogItems(items);
  assert.equal(publicItems.length, 1);
  assert.equal(publicItems[0].plugin.id, 'tug_of_war');
});

test('filterShowcaseCatalog combines status/license tabs, PAUD-SMA levels, and search across active & Segera Hadir sections', () => {
  const activeItems = [
    makeResolvedActivePlugin({
      id: 'tug_of_war',
      name: 'Tarik Tambang Edukasi',
      displayOrder: 1,
      minTier: 'free',
    }),
    makeResolvedActivePlugin({
      id: 'tka_quest_climb',
      name: 'Misi Puncak TKA!',
      displayOrder: 7,
      minTier: 'free',
      supportedPhases: ['B', 'C', 'D', 'E', 'F'],
    }),
    makeResolvedActivePlugin({
      id: SANDBOX_PLUGIN_ID,
      name: 'Papan Uji Sentuh & Media Kelas',
      displayOrder: 10,
      isSandbox: true,
    }),
  ];
  const regIds = activeItems.map((i) => i.plugin.id);

  // Ready tab excludes Segera Hadir and excludes Sandbox
  const readyOnly = filterShowcaseCatalog({
    activeCatalogItems: activeItems,
    registeredPluginIds: regIds,
    tabFilter: 'ready',
    educationLevel: 'all',
  });
  assert.equal(readyOnly.activeGames.length, 2);
  assert.equal(readyOnly.comingSoonGames.length, 0);

  // No-pack tab returns only the 4 "Tanpa Paket Soal" roadmap items
  const noPackOnly = filterShowcaseCatalog({
    activeCatalogItems: activeItems,
    registeredPluginIds: regIds,
    tabFilter: 'no_pack',
    educationLevel: 'all',
  });
  assert.equal(noPackOnly.activeGames.length, 0);
  assert.equal(noPackOnly.comingSoonGames.length, 4);

  // PAUD level filters roadmap items cleanly to PAUD-friendly games
  const paudView = filterShowcaseCatalog({
    activeCatalogItems: activeItems,
    registeredPluginIds: regIds,
    tabFilter: 'all',
    educationLevel: 'paud',
  });
  assert.equal(paudView.comingSoonGames.length, 7);
  assert.ok(
    paudView.comingSoonGames.every((g) => g.educationLevels.includes('paud')),
  );

  // Search query matches across roadmap titles (e.g. "Pizza")
  const pizzaSearch = filterShowcaseCatalog({
    activeCatalogItems: activeItems,
    registeredPluginIds: regIds,
    tabFilter: 'all',
    educationLevel: 'all',
    searchQuery: 'Pizza',
  });
  assert.equal(pizzaSearch.activeGames.length, 0);
  assert.equal(pizzaSearch.comingSoonGames.length, 1);
  assert.equal(pizzaSearch.comingSoonGames[0].gameId, 'pizza_tycoon_quiz');

  // License filter ('free') scopes strictly to matching active games without mixing unpriced roadmap cards
  const freeTier = filterShowcaseCatalog({
    activeCatalogItems: activeItems,
    registeredPluginIds: regIds,
    tabFilter: 'free',
    educationLevel: 'all',
  });
  assert.equal(freeTier.activeGames.length, 2);
  assert.equal(freeTier.comingSoonGames.length, 0);
});
