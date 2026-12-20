import type {UserRole} from '../auth/licenseGrace';
import {canAccessTeacherWorkspace, isRootAdminRole} from '../auth/roleLogic';
import {
  hasTierAccess,
  TIER_LABELS,
  type EducationLevel,
  type ResolvedGameCatalogItem,
  type SubscriptionTier,
} from './tierLogic';

export const DEFAULT_HOME_POPULAR_LIMIT = 6;

export const GAME_CATALOG_SORT_FILTERS = [
  'popular',
  'newest',
  'free',
  'plus',
  'pro',
  'platinum',
  'all',
] as const;

export type GameCatalogSortFilter = (typeof GAME_CATALOG_SORT_FILTERS)[number];

export const GAME_CATALOG_FILTER_LABELS: Record<GameCatalogSortFilter, string> =
  {
    popular: 'Terpopuler',
    newest: 'Terbaru',
    free: 'Gratis',
    plus: 'Plus',
    pro: 'Pro',
    platinum: 'Platinum',
    all: 'Semua Game',
  };

export type PackAudienceScope = 'teacher_only' | 'public_all';
export type PackSourceKind = 'bundled' | 'user_custom' | 'library';

export interface GamePlayStatEntry {
  gameId: string;
  playCount: number;
  lastPlayedAt: string | null;
}

export type GamePlayStatsMap = Record<string, GamePlayStatEntry>;

const GAME_STAT_ID_REGEX = /^[a-z0-9_-]{2,64}$/;

export function isValidGameStatId(gameId: string): boolean {
  return GAME_STAT_ID_REGEX.test(gameId.trim().toLowerCase());
}

export function normalizeGameStatId(gameId: string): string {
  return gameId.trim().toLowerCase();
}

export function getPlayCountForGame(
  stats: GamePlayStatsMap | null | undefined,
  gameId: string,
): number {
  if (!stats) return 0;
  const key = normalizeGameStatId(gameId);
  const raw = stats[key]?.playCount ?? stats[gameId]?.playCount ?? 0;
  return Number.isFinite(raw) && raw > 0 ? Math.floor(raw) : 0;
}

/**
 * Merges server stats with local optimistic counts without losing offline increments.
 */
export function mergePlayStatsMaps(
  serverStats: GamePlayStatsMap | null | undefined,
  localStats: GamePlayStatsMap | null | undefined,
): GamePlayStatsMap {
  const merged: GamePlayStatsMap = {};
  const keys = new Set<string>([
    ...Object.keys(serverStats ?? {}),
    ...Object.keys(localStats ?? {}),
  ]);

  for (const rawKey of keys) {
    const key = normalizeGameStatId(rawKey);
    if (!isValidGameStatId(key)) continue;

    const srv = serverStats?.[rawKey] ?? serverStats?.[key];
    const loc = localStats?.[rawKey] ?? localStats?.[key];
    const srvCount =
      srv && Number.isFinite(srv.playCount) && srv.playCount > 0
        ? Math.floor(srv.playCount)
        : 0;
    const locCount =
      loc && Number.isFinite(loc.playCount) && loc.playCount > 0
        ? Math.floor(loc.playCount)
        : 0;

    const srvTime = srv?.lastPlayedAt ? Date.parse(srv.lastPlayedAt) : 0;
    const locTime = loc?.lastPlayedAt ? Date.parse(loc.lastPlayedAt) : 0;
    const lastPlayedAt =
      locTime > srvTime
        ? (loc?.lastPlayedAt ?? null)
        : (srv?.lastPlayedAt ?? loc?.lastPlayedAt ?? null);

    merged[key] = {
      gameId: key,
      playCount: Math.max(srvCount, locCount),
      lastPlayedAt,
    };
  }

  return merged;
}

export function incrementLocalPlayStatsMap(
  current: GamePlayStatsMap | null | undefined,
  gameId: string,
  nowIso: string = new Date().toISOString(),
): GamePlayStatsMap {
  const key = normalizeGameStatId(gameId);
  if (!isValidGameStatId(key)) {
    return {...(current ?? {})};
  }
  const prevCount = getPlayCountForGame(current, key);
  return {
    ...(current ?? {}),
    [key]: {
      gameId: key,
      playCount: prevCount + 1,
      lastPlayedAt: nowIso,
    },
  };
}

function getPublishedTimestampMs(item: ResolvedGameCatalogItem): number {
  if (!item.publishedAt) return 0;
  const parsed = Date.parse(item.publishedAt);
  return Number.isNaN(parsed) ? 0 : parsed;
}

function compareByPopularityThenOrder(
  a: ResolvedGameCatalogItem,
  b: ResolvedGameCatalogItem,
  playStats: GamePlayStatsMap,
): number {
  const countDiff =
    getPlayCountForGame(playStats, b.plugin.id) -
    getPlayCountForGame(playStats, a.plugin.id);
  if (countDiff !== 0) return countDiff;

  const orderDiff = a.displayOrder - b.displayOrder;
  if (orderDiff !== 0) return orderDiff;

  return a.title.localeCompare(b.title, 'id');
}

export interface HomeGamesFilterResult {
  visibleGames: ResolvedGameCatalogItem[];
  totalMatchingCount: number;
  isCappedByPopularLimit: boolean;
  hasMoreToShow: boolean;
}

/**
 * Pure filtering & dynamic ranking engine for the Game-First Home catalog:
 * - 'popular' (default): sorted by real playCount DESC, fallback Admin displayOrder ASC, capped at 6 unless showAll=true.
 * - 'newest': prioritizes Admin isNew flag, then publishedAt DESC, then displayOrder DESC.
 * - 'free' | 'plus' | 'pro' | 'platinum': filters strictly by game minTier, ranked by popularity.
 * - 'all': shows all visible games uncapped, ranked by popularity.
 */
export function filterAndSortHomeGames(params: {
  items: readonly ResolvedGameCatalogItem[];
  filter: GameCatalogSortFilter;
  educationLevel?: EducationLevel | 'all';
  playStats?: GamePlayStatsMap | null;
  showAll?: boolean;
  popularLimit?: number;
}): HomeGamesFilterResult {
  const {
    items,
    filter,
    educationLevel = 'all',
    playStats = {},
    showAll = false,
    popularLimit = DEFAULT_HOME_POPULAR_LIMIT,
  } = params;

  const safeStats = playStats ?? {};
  const visiblePool = items.filter((item) => {
    if (!item.isVisibleToTeacher) return false;
    if (
      educationLevel !== 'all' &&
      !item.educationLevels.includes(educationLevel)
    ) {
      return false;
    }
    return true;
  });

  let filtered: ResolvedGameCatalogItem[];

  if (
    filter === 'free' ||
    filter === 'plus' ||
    filter === 'pro' ||
    filter === 'platinum'
  ) {
    filtered = visiblePool
      .filter((item) => item.minTier === filter)
      .sort((a, b) => compareByPopularityThenOrder(a, b, safeStats));
  } else if (filter === 'newest') {
    filtered = [...visiblePool].sort((a, b) => {
      if (a.isNew !== b.isNew) return a.isNew ? -1 : 1;
      const pubDiff = getPublishedTimestampMs(b) - getPublishedTimestampMs(a);
      if (pubDiff !== 0) return pubDiff;
      const orderDiff = b.displayOrder - a.displayOrder;
      if (orderDiff !== 0) return orderDiff;
      return compareByPopularityThenOrder(a, b, safeStats);
    });
  } else {
    // 'popular' and 'all'
    filtered = [...visiblePool].sort((a, b) =>
      compareByPopularityThenOrder(a, b, safeStats),
    );
  }

  const totalMatchingCount = filtered.length;
  const shouldCap =
    filter === 'popular' &&
    !showAll &&
    popularLimit > 0 &&
    totalMatchingCount > popularLimit;

  const visibleGames = shouldCap ? filtered.slice(0, popularLimit) : filtered;

  return {
    visibleGames,
    totalMatchingCount,
    isCappedByPopularLimit: shouldCap,
    hasMoreToShow: shouldCap,
  };
}

export interface PackRoleAccessDecision {
  visible: boolean;
  unlocked: boolean;
  requiredTier: SubscriptionTier;
  reason: string | null;
}

/**
 * Pure access control matrix for Question Packs across Guest, Siswa, Umum, Guru, and Root Admin.
 * Mirrors the server-side `get_public_student_packs` and `guard_cloud_pack_visibility` rules.
 */
export function canRoleAccessPack(params: {
  role: UserRole | null | undefined;
  userTier: SubscriptionTier;
  packSource: PackSourceKind;
  audienceScope?: PackAudienceScope | null;
  packMinTier?: SubscriptionTier | null;
}): PackRoleAccessDecision {
  const {
    role,
    userTier,
    packSource,
    audienceScope = 'teacher_only',
    packMinTier = 'free',
  } = params;

  const requiredTier: SubscriptionTier = packMinTier ?? 'free';

  if (isRootAdminRole(role)) {
    return {
      visible: true,
      unlocked: true,
      requiredTier: 'free',
      reason: null,
    };
  }

  // Bundled starter packs are always visible and playable for everyone (including offline guests)
  if (packSource === 'bundled') {
    return {
      visible: true,
      unlocked: true,
      requiredTier: 'free',
      reason: null,
    };
  }

  // Teacher workspace role
  if (canAccessTeacherWorkspace(role)) {
    if (packSource === 'user_custom') {
      return {
        visible: true,
        unlocked: true,
        requiredTier: 'free',
        reason: null,
      };
    }

    const tierOk = hasTierAccess(userTier, requiredTier);
    return {
      visible: true,
      unlocked: tierOk,
      requiredTier,
      reason: tierOk
        ? null
        : `Paket soal ini membutuhkan lisensi ${TIER_LABELS[requiredTier]} atau lebih tinggi.`,
    };
  }

  // Guest / Siswa / Umum (player-only roles)
  if (packSource === 'user_custom') {
    return {
      visible: false,
      unlocked: false,
      requiredTier,
      reason: 'Paket pribadi hanya dapat dikelola melalui akun Guru.',
    };
  }

  // Shared / Admin-curated library pack: only visible to Siswa/Umum/Guest if Admin opened audienceScope = 'public_all'
  if (audienceScope !== 'public_all') {
    return {
      visible: false,
      unlocked: false,
      requiredTier,
      reason: 'Paket soal ini khusus untuk Ruang Guru.',
    };
  }

  const tierOk = hasTierAccess(userTier, requiredTier);
  return {
    visible: true,
    unlocked: tierOk,
    requiredTier,
    reason: tierOk
      ? null
      : `Membutuhkan lisensi ${TIER_LABELS[requiredTier]} untuk memainkan paket soal ini.`,
  };
}
