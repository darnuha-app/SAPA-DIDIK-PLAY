import {
  DEFAULT_HOME_POPULAR_LIMIT,
  filterAndSortHomeGames,
  type GameCatalogSortFilter,
  type GamePlayStatsMap,
  type HomeGamesFilterResult,
} from '../core/config/gameCatalogLogic';
import type {
  EducationLevel,
  ResolvedGameCatalogItem,
} from '../core/config/tierLogic';
import type {GamePluginDefinition} from '../core/registry/types';

export interface HomeGameCategoryMeta {
  label: string;
  bgHex: string;
  textHex: string;
  iconKind: 'teams' | 'link' | 'monitor' | 'compass';
}

const KNOWN_GAME_CATEGORY_META: Record<string, HomeGameCategoryMeta> = {
  tug_of_war: {
    label: 'Kuis Beregu',
    bgHex: '#EEF3FF',
    textHex: '#1B4FD8',
    iconKind: 'teams',
  },
  tug_of_war_premium: {
    label: 'Kuis Beregu Premium',
    bgHex: '#FFFBEB',
    textHex: '#B45309',
    iconKind: 'teams',
  },
  match_and_connect: {
    label: 'Jodohkan',
    bgHex: '#FFF1EC',
    textHex: '#C2410C',
    iconKind: 'link',
  },
  millionaire_quiz: {
    label: 'Kuis Pendakian',
    bgHex: '#EEF2FF',
    textHex: '#3730A3',
    iconKind: 'compass',
  },
  millionaire_quiz_premium: {
    label: 'Kuis Pendakian Pro',
    bgHex: '#FFFBEB',
    textHex: '#B45309',
    iconKind: 'compass',
  },
  sort_and_classify: {
    label: 'Pilah Cepat',
    bgHex: '#ECFAF8',
    textHex: '#0F766E',
    iconKind: 'teams',
  },
  mystery_reveal: {
    label: 'Kotak Misteri',
    bgHex: '#FEF7E6',
    textHex: '#B45309',
    iconKind: 'compass',
  },
  tka_quest_climb: {
    label: 'Simulasi TKA',
    bgHex: '#EEF3FF',
    textHex: '#1B4FD8',
    iconKind: 'compass',
  },
  calistung_wonderland: {
    label: 'PAUD & Calistung',
    bgHex: '#ECFAF8',
    textHex: '#0F766E',
    iconKind: 'compass',
  },
  number_ghost_hunter: {
    label: 'Tantangan Belajar',
    bgHex: '#FEF7E6',
    textHex: '#B45309',
    iconKind: 'compass',
  },
  'ergonomic-storage-sandbox': {
    label: 'Media Kelas',
    bgHex: '#FEF7E6',
    textHex: '#B45309',
    iconKind: 'monitor',
  },
};

const PLUGIN_CATEGORY_FALLBACK: Record<
  GamePluginDefinition['category'],
  HomeGameCategoryMeta
> = {
  kolaborasi: {
    label: 'Kolaborasi',
    bgHex: '#EEF3FF',
    textHex: '#1B4FD8',
    iconKind: 'teams',
  },
  kuis: {
    label: 'Kuis Interaktif',
    bgHex: '#FFF1EC',
    textHex: '#C2410C',
    iconKind: 'link',
  },
  eksplorasi: {
    label: 'Eksplorasi',
    bgHex: '#ECFAF8',
    textHex: '#0F766E',
    iconKind: 'compass',
  },
  diagnostik: {
    label: 'Media Kelas',
    bgHex: '#FEF7E6',
    textHex: '#B45309',
    iconKind: 'monitor',
  },
};

/**
 * Returns a single short, clean category label and accent palette for Home catalog cards
 * without modifying any Core plugin registry schemas.
 */
export function getGameCategoryMeta(
  plugin: Pick<GamePluginDefinition, 'id' | 'category'>,
): HomeGameCategoryMeta {
  const exact = KNOWN_GAME_CATEGORY_META[plugin.id];
  if (exact) return exact;
  return PLUGIN_CATEGORY_FALLBACK[plugin.category] ?? PLUGIN_CATEGORY_FALLBACK.kuis;
}

/**
 * Pure search + sort/tier/level filtering wrapper over Core's `filterAndSortHomeGames`.
 * When `searchQuery` is non-empty, matches title, description, or category label
 * and lifts the popular-6 cap so users find any matching game across the catalog.
 */
export function filterHomeGamesWithSearch(params: {
  items: readonly ResolvedGameCatalogItem[];
  filter: GameCatalogSortFilter;
  educationLevel?: EducationLevel | 'all';
  playStats?: GamePlayStatsMap | null;
  showAll?: boolean;
  popularLimit?: number;
  searchQuery?: string;
}): HomeGamesFilterResult {
  const normalizedQuery = (params.searchQuery ?? '').trim().toLowerCase();

  const searchedItems =
    normalizedQuery.length === 0
      ? params.items
      : params.items.filter((item) => {
          const categoryLabel = getGameCategoryMeta(item.plugin).label.toLowerCase();
          return (
            item.title.toLowerCase().includes(normalizedQuery) ||
            item.description.toLowerCase().includes(normalizedQuery) ||
            categoryLabel.includes(normalizedQuery)
          );
        });

  return filterAndSortHomeGames({
    items: searchedItems,
    filter: params.filter,
    educationLevel: params.educationLevel ?? 'all',
    playStats: params.playStats ?? {},
    showAll: Boolean(params.showAll) || normalizedQuery.length > 0,
    popularLimit: params.popularLimit ?? DEFAULT_HOME_POPULAR_LIMIT,
  });
}
