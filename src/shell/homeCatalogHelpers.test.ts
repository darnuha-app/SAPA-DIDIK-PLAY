import assert from 'node:assert/strict';
import test from 'node:test';
import {
  resolveGameCatalogItem,
  type ResolvedGameCatalogItem,
} from '../core/config/tierLogic';
import type {GamePluginDefinition} from '../core/registry/types';
import {
  filterHomeGamesWithSearch,
  getGameCategoryMeta,
} from './homeCatalogHelpers';

function makePlugin(
  id: string,
  name: string,
  description: string,
  category: GamePluginDefinition['category'],
  displayOrder: number,
): GamePluginDefinition {
  return {
    id,
    name,
    description,
    supportedPhases: ['A', 'B', 'C'],
    supportedQuestionTypes: ['pilihan_ganda'],
    category,
    minTier: 'free',
    displayOrder,
    component: () => null,
  };
}

function makeResolved(
  plugin: GamePluginDefinition,
  minTier: 'free' | 'plus' | 'pro' = 'free',
): ResolvedGameCatalogItem {
  return resolveGameCatalogItem({
    plugin: {...plugin, minTier},
    userTier: 'free',
    isPackCompatible: true,
    fallbackOrder: plugin.displayOrder ?? 10,
  });
}

test('getGameCategoryMeta assigns clean short labels for core games and future plugins', () => {
  assert.equal(
    getGameCategoryMeta({id: 'tug_of_war', category: 'kolaborasi'}).label,
    'Kuis Beregu',
  );
  assert.equal(
    getGameCategoryMeta({id: 'match_and_connect', category: 'kuis'}).label,
    'Jodohkan',
  );
  assert.equal(
    getGameCategoryMeta({
      id: 'ergonomic-storage-sandbox',
      category: 'diagnostik',
    }).label,
    'Media Kelas',
  );
  assert.equal(
    getGameCategoryMeta({id: 'future_atlas_game', category: 'eksplorasi'})
      .label,
    'Eksplorasi',
  );
});

test('filterHomeGamesWithSearch filters by title, description, or category label case-insensitively', () => {
  const items = [
    makeResolved(
      makePlugin(
        'tug_of_war',
        'Tarik Tambang Edukasi',
        'Kuis beregu tarik tambang.',
        'kolaborasi',
        1,
      ),
    ),
    makeResolved(
      makePlugin(
        'match_and_connect',
        'Tarik Garis: Match & Connect',
        'Hubungkan pasangan kartu dengan garis.',
        'kuis',
        2,
      ),
    ),
    makeResolved(
      makePlugin(
        'ergonomic-storage-sandbox',
        'Papan Uji Sentuh',
        'Uji soal, audio, dan tombol sentuh.',
        'diagnostik',
        3,
      ),
    ),
  ];

  // Match title
  const byTitle = filterHomeGamesWithSearch({
    items,
    filter: 'popular',
    searchQuery: 'garis',
  });
  assert.equal(byTitle.visibleGames.length, 1);
  assert.equal(byTitle.visibleGames[0].plugin.id, 'match_and_connect');

  // Match category label
  const byCategory = filterHomeGamesWithSearch({
    items,
    filter: 'popular',
    searchQuery: 'Jodohkan',
  });
  assert.equal(byCategory.visibleGames.length, 1);
  assert.equal(byCategory.visibleGames[0].plugin.id, 'match_and_connect');

  // Match description
  const byDesc = filterHomeGamesWithSearch({
    items,
    filter: 'popular',
    searchQuery: 'audio',
  });
  assert.equal(byDesc.visibleGames.length, 1);
  assert.equal(byDesc.visibleGames[0].plugin.id, 'ergonomic-storage-sandbox');
});

test('filterHomeGamesWithSearch bypasses popular-6 cap while searching so hidden items remain discoverable', () => {
  const items: ResolvedGameCatalogItem[] = [];
  for (let i = 1; i <= 8; i++) {
    items.push(
      makeResolved(
        makePlugin(
          `game_${i}`,
          i === 8 ? 'Pecahan Ceria' : `Permainan Nomor ${i}`,
          'Latihan kelas interaktif.',
          'kuis',
          i,
        ),
      ),
    );
  }

  const uncappedSearch = filterHomeGamesWithSearch({
    items,
    filter: 'popular',
    popularLimit: 6,
    searchQuery: 'Pecahan',
  });
  assert.equal(uncappedSearch.visibleGames.length, 1);
  assert.equal(uncappedSearch.visibleGames[0].plugin.id, 'game_8');
  assert.equal(uncappedSearch.isCappedByPopularLimit, false);
});
