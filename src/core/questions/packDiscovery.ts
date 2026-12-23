import type {EducationPhase, QuestionType} from '../storage/schema';

export const PACK_DISCOVERY_STORAGE_KEY = 'sapadidik_pack_discovery_v1';
export const MAX_RECENT_PACK_ENTRIES = 50;
export const BANK_SOAL_PAGE_SIZE = 15;
export const LIBRARY_PAGE_SIZE = 15;
export const IFP_HUB_PAGE_SIZE = 12;

export type PackSortOrder =
  | 'recommended'
  | 'recent'
  | 'newest'
  | 'title_asc'
  | 'items_desc';

export const PACK_SORT_LABELS: Record<PackSortOrder, string> = {
  recommended: 'Rekomendasi (Pin & Terbaru)',
  recent: 'Terakhir Dipakai',
  newest: 'Paling Baru Diubah',
  title_asc: 'Judul A–Z',
  items_desc: 'Soal Terbanyak',
};

export interface PackDiscoveryPrefs {
  pinnedIds: string[];
  recentUses: Record<string, number>;
}

export interface DiscoverablePackLike {
  id: string;
  title: string;
  subject: string;
  phase: EducationPhase;
  level?: string;
  kelas?: string;
  authorLabel?: string;
  voiceLabel?: string;
  supportedTypes: QuestionType[];
  itemCount: number;
  updatedAt?: number;
  isDownloaded?: boolean;
}

export interface FilterAndSortPacksOptions {
  searchQuery?: string;
  phaseFilter?: EducationPhase | 'ALL';
  subjectFilter?: string;
  typeFilter?: QuestionType | 'ALL';
  compatibleWithTypes?: QuestionType[] | null;
  compatibleWithPhases?: EducationPhase[] | null;
  pinnedOnly?: boolean;
  downloadedOnly?: boolean;
  sortBy?: PackSortOrder;
  prefs?: PackDiscoveryPrefs;
}

export interface PaginatedResult<T> {
  visibleItems: T[];
  totalCount: number;
  visibleCount: number;
  remainingCount: number;
  hasMore: boolean;
  nextVisibleCount: number;
}

const EMPTY_PREFS: PackDiscoveryPrefs = {
  pinnedIds: [],
  recentUses: {},
};

const listeners = new Set<() => void>();

function notifyListeners(): void {
  for (const listener of listeners) {
    try {
      listener();
    } catch {
      // Ignore individual subscriber errors
    }
  }
}

export function subscribePackDiscoveryChanges(
  listener: () => void,
): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function sanitizeDiscoveryPrefs(raw: unknown): PackDiscoveryPrefs {
  if (!raw || typeof raw !== 'object') {
    return {pinnedIds: [], recentUses: {}};
  }
  const obj = raw as Record<string, unknown>;
  const pinnedRaw = Array.isArray(obj.pinnedIds) ? obj.pinnedIds : [];
  const pinnedSet = new Set<string>();
  for (const id of pinnedRaw) {
    if (typeof id === 'string' && id.trim()) {
      pinnedSet.add(id.trim());
    }
  }

  const recentUses: Record<string, number> = {};
  if (obj.recentUses && typeof obj.recentUses === 'object') {
    const entries = Object.entries(obj.recentUses as Record<string, unknown>)
      .filter(
        ([key, val]) =>
          Boolean(key.trim()) &&
          typeof val === 'number' &&
          Number.isFinite(val) &&
          val > 0,
      )
      .sort((a, b) => Number(b[1]) - Number(a[1]))
      .slice(0, MAX_RECENT_PACK_ENTRIES);

    for (const [key, val] of entries) {
      recentUses[key] = Number(val);
    }
  }

  return {
    pinnedIds: Array.from(pinnedSet),
    recentUses,
  };
}

export function loadPackDiscoveryPrefs(): PackDiscoveryPrefs {
  if (typeof window === 'undefined') {
    return {pinnedIds: [], recentUses: {}};
  }
  try {
    const storage = window.localStorage;
    if (!storage) return {pinnedIds: [], recentUses: {}};
    const raw = storage.getItem(PACK_DISCOVERY_STORAGE_KEY);
    if (!raw) return {pinnedIds: [], recentUses: {}};
    return sanitizeDiscoveryPrefs(JSON.parse(raw));
  } catch {
    return {pinnedIds: [], recentUses: {}};
  }
}

export function savePackDiscoveryPrefs(prefs: PackDiscoveryPrefs): void {
  const clean = sanitizeDiscoveryPrefs(prefs);
  if (typeof window !== 'undefined') {
    try {
      const storage = window.localStorage;
      if (storage) {
        storage.setItem(PACK_DISCOVERY_STORAGE_KEY, JSON.stringify(clean));
      }
    } catch {
      // Ignore storage quota or iframe SecurityError gracefully
    }
  }
  notifyListeners();
}

export function togglePinnedPackPure(
  prefs: PackDiscoveryPrefs,
  packId: string,
): PackDiscoveryPrefs {
  const cleanId = packId.trim();
  if (!cleanId) return prefs;
  const exists = prefs.pinnedIds.includes(cleanId);
  const nextPinned = exists
    ? prefs.pinnedIds.filter((id) => id !== cleanId)
    : [cleanId, ...prefs.pinnedIds];
  return {
    pinnedIds: nextPinned,
    recentUses: {...prefs.recentUses},
  };
}

export function recordPackUsedPure(
  prefs: PackDiscoveryPrefs,
  packId: string,
  nowMs = Date.now(),
): PackDiscoveryPrefs {
  const cleanId = packId.trim();
  if (!cleanId) return prefs;
  const merged: Record<string, number> = {
    ...prefs.recentUses,
    [cleanId]: nowMs,
  };
  return sanitizeDiscoveryPrefs({
    pinnedIds: prefs.pinnedIds,
    recentUses: merged,
  });
}

export function togglePinnedPack(packId: string): PackDiscoveryPrefs {
  const next = togglePinnedPackPure(loadPackDiscoveryPrefs(), packId);
  savePackDiscoveryPrefs(next);
  return next;
}

export function recordPackUsed(
  packId: string,
  nowMs = Date.now(),
): PackDiscoveryPrefs {
  const next = recordPackUsedPure(loadPackDiscoveryPrefs(), packId, nowMs);
  savePackDiscoveryPrefs(next);
  return next;
}

/**
 * Cascading subject list: narrows Mapel options to the active Phase filter
 * (and optional game compatibility) so teachers never see irrelevant subjects.
 */
export function extractCascadingSubjects<T extends DiscoverablePackLike>(
  items: T[],
  phaseFilter: EducationPhase | 'ALL' = 'ALL',
  compatibleWithTypes?: QuestionType[] | null,
): string[] {
  const set = new Set<string>();
  for (const item of items) {
    if (phaseFilter !== 'ALL' && item.phase !== phaseFilter) continue;
    if (
      compatibleWithTypes &&
      compatibleWithTypes.length > 0 &&
      !item.supportedTypes.some((t) => compatibleWithTypes.includes(t))
    ) {
      continue;
    }
    const subject = item.subject.trim();
    if (subject) set.add(subject);
  }
  return Array.from(set).sort((a, b) => a.localeCompare(b, 'id-ID'));
}

function matchesMultiTokenQuery(
  item: DiscoverablePackLike,
  query: string,
): boolean {
  const tokens = query
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean);
  if (tokens.length === 0) return true;

  const haystack = [
    item.title,
    item.subject,
    item.level ?? '',
    `fase ${item.phase}`,
    item.kelas ? `kelas ${item.kelas}` : '',
    item.authorLabel ?? '',
    item.voiceLabel ?? '',
  ]
    .join(' ')
    .toLowerCase();

  return tokens.every((token) => haystack.includes(token));
}

export function filterAndSortPacks<T extends DiscoverablePackLike>(
  items: T[],
  options: FilterAndSortPacksOptions = {},
): T[] {
  const {
    searchQuery = '',
    phaseFilter = 'ALL',
    subjectFilter = 'ALL',
    typeFilter = 'ALL',
    compatibleWithTypes = null,
    compatibleWithPhases = null,
    pinnedOnly = false,
    downloadedOnly = false,
    sortBy = 'recommended',
    prefs = EMPTY_PREFS,
  } = options;

  const pinnedSet = new Set(prefs.pinnedIds);
  const recentMap = prefs.recentUses;

  const filtered = items.filter((item) => {
    if (pinnedOnly && !pinnedSet.has(item.id)) return false;
    if (downloadedOnly && !item.isDownloaded) return false;
    if (phaseFilter !== 'ALL' && item.phase !== phaseFilter) return false;
    if (subjectFilter !== 'ALL' && item.subject.trim() !== subjectFilter) {
      return false;
    }
    if (typeFilter !== 'ALL' && !item.supportedTypes.includes(typeFilter)) {
      return false;
    }
    if (
      compatibleWithTypes &&
      compatibleWithTypes.length > 0 &&
      !item.supportedTypes.some((t) => compatibleWithTypes.includes(t))
    ) {
      return false;
    }
    if (
      compatibleWithPhases &&
      compatibleWithPhases.length > 0 &&
      !compatibleWithPhases.includes(item.phase)
    ) {
      return false;
    }
    if (searchQuery && !matchesMultiTokenQuery(item, searchQuery)) {
      return false;
    }
    return true;
  });

  const sorted = [...filtered];
  sorted.sort((a, b) => {
    const aPinned = pinnedSet.has(a.id) ? 1 : 0;
    const bPinned = pinnedSet.has(b.id) ? 1 : 0;
    const aRecent = recentMap[a.id] ?? 0;
    const bRecent = recentMap[b.id] ?? 0;
    const aUpdated = a.updatedAt ?? 0;
    const bUpdated = b.updatedAt ?? 0;

    if (sortBy === 'title_asc') {
      return a.title.localeCompare(b.title, 'id-ID');
    }
    if (sortBy === 'items_desc') {
      if (b.itemCount !== a.itemCount) return b.itemCount - a.itemCount;
      return a.title.localeCompare(b.title, 'id-ID');
    }
    if (sortBy === 'newest') {
      if (bUpdated !== aUpdated) return bUpdated - aUpdated;
      return a.title.localeCompare(b.title, 'id-ID');
    }
    if (sortBy === 'recent') {
      if (bRecent !== aRecent) return bRecent - aRecent;
      if (bPinned !== aPinned) return bPinned - aPinned;
      if (bUpdated !== aUpdated) return bUpdated - aUpdated;
      return a.title.localeCompare(b.title, 'id-ID');
    }

    // Default 'recommended': Pinned first -> Recently Used -> Downloaded (if applicable) -> Newest -> Title A-Z
    if (bPinned !== aPinned) return bPinned - aPinned;
    if (bRecent !== aRecent) return bRecent - aRecent;
    if (Boolean(b.isDownloaded) !== Boolean(a.isDownloaded)) {
      return b.isDownloaded ? 1 : -1;
    }
    if (bUpdated !== aUpdated) return bUpdated - aUpdated;
    return a.title.localeCompare(b.title, 'id-ID');
  });

  return sorted;
}

/**
 * Returns up to `limit` pinned or recently-used packs for quick 1-tap teacher access.
 */
export function getQuickAccessPacks<T extends DiscoverablePackLike>(
  items: T[],
  prefs: PackDiscoveryPrefs,
  limit = 4,
): Array<{item: T; reason: 'pinned' | 'recent'}> {
  const pinnedSet = new Set(prefs.pinnedIds);
  const candidates: Array<{
    item: T;
    reason: 'pinned' | 'recent';
    priority: number;
    timestamp: number;
  }> = [];

  for (const item of items) {
    const isPinned = pinnedSet.has(item.id);
    const recentTs = prefs.recentUses[item.id] ?? 0;
    if (isPinned) {
      candidates.push({
        item,
        reason: 'pinned',
        priority: 2,
        timestamp: recentTs || (item.updatedAt ?? 0),
      });
    } else if (recentTs > 0) {
      candidates.push({
        item,
        reason: 'recent',
        priority: 1,
        timestamp: recentTs,
      });
    }
  }

  candidates.sort((a, b) => {
    if (b.priority !== a.priority) return b.priority - a.priority;
    if (b.timestamp !== a.timestamp) return b.timestamp - a.timestamp;
    return a.item.title.localeCompare(b.item.title, 'id-ID');
  });

  return candidates.slice(0, limit).map(({item, reason}) => ({item, reason}));
}

export function paginateItems<T>(
  items: T[],
  pageSize: number,
  currentVisibleCount: number,
): PaginatedResult<T> {
  const safePageSize = Math.max(1, Math.floor(pageSize));
  const safeVisible = Math.max(safePageSize, Math.floor(currentVisibleCount));
  const totalCount = items.length;
  const visibleItems = items.slice(0, safeVisible);
  const remainingCount = Math.max(0, totalCount - visibleItems.length);
  return {
    visibleItems,
    totalCount,
    visibleCount: visibleItems.length,
    remainingCount,
    hasMore: remainingCount > 0,
    nextVisibleCount: Math.min(totalCount, visibleItems.length + safePageSize),
  };
}
