import {
  DEFAULT_HOME_POPULAR_LIMIT,
  filterAndSortHomeGames,
  type GameCatalogSortFilter,
  type GamePlayStatsMap,
} from '../core/config/gameCatalogLogic';
import type {
  EducationLevel,
  ResolvedGameCatalogItem,
} from '../core/config/tierLogic';
import type {GamePluginDefinition} from '../core/registry/types';
import {getGameCategoryMeta} from './homeCatalogHelpers';

export const SANDBOX_PLUGIN_ID = 'ergonomic-storage-sandbox';

export type ShowcaseFilterTab =
  | 'all'
  | 'ready'
  | 'coming_soon'
  | 'no_pack'
  | 'newest'
  | 'free'
  | 'plus'
  | 'pro'
  | 'platinum';

export const SHOWCASE_FILTER_TABS: readonly ShowcaseFilterTab[] = [
  'all',
  'ready',
  'coming_soon',
  'no_pack',
  'newest',
  'free',
  'plus',
  'pro',
  'platinum',
] as const;

export const SHOWCASE_FILTER_LABELS: Record<ShowcaseFilterTab, string> = {
  all: 'Semua',
  ready: 'Siap Dimainkan',
  coming_soon: 'Segera Hadir',
  no_pack: 'Tanpa Paket Soal',
  newest: 'Terbaru',
  free: 'Gratis',
  plus: 'Plus',
  pro: 'Pro',
  platinum: 'Platinum',
};

export interface ShowcaseRoadmapGame {
  gameId: string;
  order: number;
  title: string;
  tagline: string;
  categoryLabel: string;
  badgeBgHex: string;
  badgeTextHex: string;
  educationLevels: readonly EducationLevel[];
  needsQuestionPack: boolean;
  questionFormatHint?: string;
}

/**
 * Declarative Showcase Manifest for the 15 Upcoming Roadmap Games (06, 08–21).
 * STRICT ARCHITECTURAL BOUNDARY:
 * - These entries NEVER enter `gamePluginRegistry` (`Plugin Registry`) so
 *   `pluginContractGuard.test.ts` and gameplay engines remain 100% pure.
 * - Whenever a real plugin with matching `gameId` is registered in `Plugin Registry`,
 *   `getVisibleShowcaseComingSoonGames` automatically promotes/hides its roadmap card.
 */
export const SHOWCASE_ROADMAP_GAMES: readonly ShowcaseRoadmapGame[] = [
  {
    gameId: 'catch_and_tap',
    order: 6,
    title: 'Tangkap Bintang!',
    tagline:
      'Tangkap bintang jawaban benar yang berjatuhan dari langit sebelum menyentuh tanah sambil menghindari pengecoh.',
    categoryLabel: 'Kuis Arcade',
    badgeBgHex: '#FEF7E6',
    badgeTextHex: '#B45309',
    educationLevels: ['paud', 'sd', 'smp'],
    needsQuestionPack: true,
    questionFormatHint: 'Pilihan Ganda / Benar-Salah',
  },
  {
    gameId: 'kingdom_tower_defense',
    order: 8,
    title: 'Benteng Penjaga!',
    tagline:
      'Bangun dan tingkatkan menara pertahanan dengan menjawab soal cepat untuk menjaga benteng kerajaan dari gelombang pasukan.',
    categoryLabel: 'Strategi',
    badgeBgHex: '#EEF3FF',
    badgeTextHex: '#1B4FD8',
    educationLevels: ['sd', 'smp', 'sma'],
    needsQuestionPack: true,
    questionFormatHint: 'Pilihan Ganda / Kompleks',
  },
  {
    gameId: 'cosmic_boss_raid',
    order: 9,
    title: 'Penjelajah Boss!',
    tagline:
      'Satukan serangan seluruh kelas dengan menjawab soal beruntun untuk meruntuhkan perisai bos kosmik.',
    categoryLabel: 'Aksi Kooperatif',
    badgeBgHex: '#EEF2FF',
    badgeTextHex: '#3730A3',
    educationLevels: ['sd', 'smp', 'sma'],
    needsQuestionPack: true,
    questionFormatHint: 'Pilihan Ganda / Benar-Salah',
  },
  {
    gameId: 'charades_party',
    order: 10,
    title: 'Tebak Gaya & Kata!',
    tagline:
      'Permainan tebak kata berhadapan atau berkelompok dengan peragaan gaya seru tanpa perlu menyiapkan paket soal.',
    categoryLabel: 'Hiburan Kelas',
    badgeBgHex: '#ECFAF8',
    badgeTextHex: '#0F766E',
    educationLevels: ['paud', 'sd', 'smp', 'sma'],
    needsQuestionPack: false,
  },
  {
    gameId: 'ifp_finger_clash',
    order: 11,
    title: 'Arena Rebutan!',
    tagline:
      'Adu kecepatan ketuk 2 hingga 4 sudut layar IFP sekaligus untuk ice-breaking kelas tanpa paket soal.',
    categoryLabel: 'Hiburan Kelas',
    badgeBgHex: '#FFF1EC',
    badgeTextHex: '#C2410C',
    educationLevels: ['paud', 'sd', 'smp', 'sma'],
    needsQuestionPack: false,
  },
  {
    gameId: 'hot_potato_wheel',
    order: 12,
    title: 'Bom Waktu & Roda!',
    tagline:
      'Putar roda acak atau oper bom waktu berdetak antar siswa untuk diskusi spontan dan tantangan kelas tanpa paket soal.',
    categoryLabel: 'Hiburan Kelas',
    badgeBgHex: '#FEF2F2',
    badgeTextHex: '#B91C1C',
    educationLevels: ['paud', 'sd', 'smp', 'sma'],
    needsQuestionPack: false,
  },
  {
    gameId: 'rail_sequence_express',
    order: 13,
    title: 'Ekspres Jembatan!',
    tagline:
      'Susun gerbong dan rel urutan langkah yang tepat agar kereta ekspres berhasil melintasi jurang.',
    categoryLabel: 'Urutan Logika',
    badgeBgHex: '#ECFAF8',
    badgeTextHex: '#0F766E',
    educationLevels: ['sd', 'smp', 'sma'],
    needsQuestionPack: true,
    questionFormatHint: 'Tipe Soal Urutan (Sequence)',
  },
  {
    gameId: 'lab_pair_brew',
    order: 14,
    title: 'Lab Racik Pintar!',
    tagline:
      'Padukan dua botol ramuan pasangan konsep yang cocok agar reaksi kimia di laboratorium berhasil menyala.',
    categoryLabel: 'Pasangan Konsep',
    badgeBgHex: '#EEF3FF',
    badgeTextHex: '#1B4FD8',
    educationLevels: ['sd', 'smp', 'sma'],
    needsQuestionPack: true,
    questionFormatHint: 'Tipe Soal Pasangan (Pair)',
  },
  {
    gameId: 'quiz_kart_grandprix',
    order: 15,
    title: 'Grand Prix Sirkuit!',
    tagline:
      'Balapan mobil multipemain real-time di mana setiap jawaban benar memberi dorongan turbo menuju garis finis.',
    categoryLabel: 'Room Daring',
    badgeBgHex: '#FFF1EC',
    badgeTextHex: '#C2410C',
    educationLevels: ['sd', 'smp', 'sma'],
    needsQuestionPack: true,
    questionFormatHint: 'Pilihan Ganda / Benar-Salah',
  },
  {
    gameId: 'calistung_wonderland',
    order: 16,
    title: 'Taman Pintar Calistung',
    tagline:
      'Taman bermain interaktif membaca, menulis, dan berhitung dasar dengan suara pelafalan ramah anak tanpa paket soal.',
    categoryLabel: 'PAUD & Awal',
    badgeBgHex: '#ECFAF8',
    badgeTextHex: '#0F766E',
    educationLevels: ['paud', 'sd'],
    needsQuestionPack: false,
  },
  {
    gameId: 'block_blast_quiz',
    order: 17,
    title: 'Block Blast Edukasi!',
    tagline:
      'Isi papan blok puzzle strategis dengan kepingan baru yang didapatkan setiap kali menjawab tantangan soal.',
    categoryLabel: 'Puzzle Grid',
    badgeBgHex: '#EEF2FF',
    badgeTextHex: '#3730A3',
    educationLevels: ['sd', 'smp', 'sma'],
    needsQuestionPack: true,
    questionFormatHint: 'Pilihan Ganda / Kelompok',
  },
  {
    gameId: 'monopoly_quiz_tour',
    order: 18,
    title: 'Monopoli Nusantara!',
    tagline:
      'Jelajahi kota-kota Nusantara lewat lemparan dadu virtual dan kuasai wilayah dengan menjawab kuis bersama kelas.',
    categoryLabel: 'Room Daring',
    badgeBgHex: '#FEF7E6',
    badgeTextHex: '#B45309',
    educationLevels: ['sd', 'smp', 'sma'],
    needsQuestionPack: true,
    questionFormatHint: 'Pilihan Ganda / Penjelajahan',
  },
  {
    gameId: 'hole_absorb_quiz',
    order: 19,
    title: 'Lubang Penyerap!',
    tagline:
      'Gerakkan lubang gravitasi di arena untuk menyedot jawaban yang benar dan memperbesar ukuran sebelum waktu habis.',
    categoryLabel: 'Aksi Arcade',
    badgeBgHex: '#EEF3FF',
    badgeTextHex: '#1B4FD8',
    educationLevels: ['paud', 'sd', 'smp'],
    needsQuestionPack: true,
    questionFormatHint: 'Pilihan Ganda / Kelompok',
  },
  {
    gameId: 'sky_climb_platformer',
    order: 20,
    title: 'Lompat Awan Ke Puncak!',
    tagline:
      'Daki 5 puncak pulau langit 2.5D-3D ber-air terjun, isi ulang Stamina Sayap lewat soal, dan raih Sayap Garuda.',
    categoryLabel: 'Platformer',
    badgeBgHex: '#ECFAF8',
    badgeTextHex: '#0F766E',
    educationLevels: ['paud', 'sd', 'smp', 'sma'],
    needsQuestionPack: true,
    questionFormatHint: 'PG / B-S / Kelompok / Pasangan / Urutan',
  },
  {
    gameId: 'pizza_tycoon_quiz',
    order: 21,
    title: 'Toko Pizza & Kafe!',
    tagline:
      'Sajikan pesanan pizza pelanggan dengan memilih topping sesuai jawaban benar untuk membangun kafe impian.',
    categoryLabel: 'Simulasi',
    badgeBgHex: '#FFF1EC',
    badgeTextHex: '#C2410C',
    educationLevels: ['sd', 'smp'],
    needsQuestionPack: true,
    questionFormatHint: 'Pilihan Ganda / Hitungan',
  },
] as const;

export function isSandboxPlugin(
  plugin: Pick<GamePluginDefinition, 'id' | 'isSandbox'>,
): boolean {
  return Boolean(plugin.isSandbox) || plugin.id === SANDBOX_PLUGIN_ID;
}

export function excludeSandboxCatalogItems<
  T extends {plugin: Pick<GamePluginDefinition, 'id' | 'isSandbox'>},
>(items: readonly T[]): T[] {
  return items.filter((item) => !isSandboxPlugin(item.plugin));
}

export function getVisibleShowcaseComingSoonGames(params: {
  registeredPluginIds: Iterable<string>;
  searchQuery?: string;
  educationLevel?: EducationLevel | 'all';
  tabFilter?: ShowcaseFilterTab;
}): ShowcaseRoadmapGame[] {
  const registeredSet = new Set(params.registeredPluginIds);
  const query = (params.searchQuery ?? '').trim().toLowerCase();
  const level = params.educationLevel ?? 'all';
  const tabFilter = params.tabFilter ?? 'all';

  if (
    tabFilter === 'ready' ||
    tabFilter === 'free' ||
    tabFilter === 'plus' ||
    tabFilter === 'pro' ||
    tabFilter === 'platinum'
  ) {
    return [];
  }

  return SHOWCASE_ROADMAP_GAMES.filter((item) => {
    // Auto-Promote ("Auto-Naik Kelas"): once a real plugin with this gameId exists in Plugin Registry,
    // hide its "Segera Hadir" card automatically.
    if (registeredSet.has(item.gameId)) {
      return false;
    }

    if (tabFilter === 'no_pack' && item.needsQuestionPack) {
      return false;
    }

    if (level !== 'all' && !item.educationLevels.includes(level)) {
      return false;
    }

    if (query.length > 0) {
      const haystacks = [
        item.title,
        item.categoryLabel,
        item.tagline,
        item.needsQuestionPack ? '' : 'tanpa paket soal hiburan',
      ]
        .join(' ')
        .toLowerCase();
      if (!haystacks.includes(query)) {
        return false;
      }
    }

    return true;
  });
}

export function filterShowcaseCatalog(params: {
  activeCatalogItems: readonly ResolvedGameCatalogItem[];
  registeredPluginIds: Iterable<string>;
  tabFilter: ShowcaseFilterTab;
  educationLevel: EducationLevel | 'all';
  playStats?: GamePlayStatsMap | null;
  searchQuery?: string;
}): {
  activeGames: ResolvedGameCatalogItem[];
  comingSoonGames: ShowcaseRoadmapGame[];
  totalVisibleCount: number;
} {
  const nonSandboxItems = excludeSandboxCatalogItems(params.activeCatalogItems);
  const normalizedQuery = (params.searchQuery ?? '').trim().toLowerCase();

  let activeGames: ResolvedGameCatalogItem[] = [];
  if (params.tabFilter !== 'coming_soon' && params.tabFilter !== 'no_pack') {
    const coreFilter: GameCatalogSortFilter =
      params.tabFilter === 'all' || params.tabFilter === 'ready'
        ? 'all'
        : params.tabFilter;

    const searched =
      normalizedQuery.length === 0
        ? nonSandboxItems
        : nonSandboxItems.filter((item) => {
            const categoryLabel = getGameCategoryMeta(
              item.plugin,
            ).label.toLowerCase();
            return (
              item.title.toLowerCase().includes(normalizedQuery) ||
              item.description.toLowerCase().includes(normalizedQuery) ||
              categoryLabel.includes(normalizedQuery)
            );
          });

    activeGames = filterAndSortHomeGames({
      items: searched,
      filter: coreFilter,
      educationLevel: params.educationLevel,
      playStats: params.playStats ?? {},
      showAll: true,
      popularLimit: DEFAULT_HOME_POPULAR_LIMIT,
    }).visibleGames;
  }

  const comingSoonGames = getVisibleShowcaseComingSoonGames({
    registeredPluginIds: params.registeredPluginIds,
    searchQuery: params.searchQuery,
    educationLevel: params.educationLevel,
    tabFilter: params.tabFilter,
  });

  return {
    activeGames,
    comingSoonGames,
    totalVisibleCount: activeGames.length + comingSoonGames.length,
  };
}
