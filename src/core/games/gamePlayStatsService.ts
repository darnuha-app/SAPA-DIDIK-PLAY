import {getSupabaseClient, isSupabaseConfigured} from '../auth/supabaseClient';
import {
  incrementLocalPlayStatsMap,
  isValidGameStatId,
  mergePlayStatsMaps,
  normalizeGameStatId,
  type GamePlayStatsMap,
} from '../config/gameCatalogLogic';
import {getCacheEntry, setCacheEntry} from '../storage/indexedDb';
import {CACHE_KEYS} from '../storage/schema';

interface RawPlayStatRow {
  game_id?: unknown;
  play_count?: unknown;
  last_played_at?: unknown;
}

function parseServerPlayStats(raw: unknown): GamePlayStatsMap {
  if (!raw || typeof raw !== 'object') return {};
  const obj = raw as {ok?: boolean; stats?: unknown};
  if (!Array.isArray(obj.stats)) return {};

  const parsed: GamePlayStatsMap = {};
  for (const item of obj.stats as RawPlayStatRow[]) {
    if (!item || typeof item !== 'object') continue;
    const rawId = typeof item.game_id === 'string' ? item.game_id : '';
    const key = normalizeGameStatId(rawId);
    if (!isValidGameStatId(key)) continue;

    const countNum = Number(item.play_count);
    const playCount =
      Number.isFinite(countNum) && countNum > 0 ? Math.floor(countNum) : 0;
    const lastPlayedAt =
      typeof item.last_played_at === 'string' ? item.last_played_at : null;

    parsed[key] = {
      gameId: key,
      playCount,
      lastPlayedAt,
    };
  }

  return parsed;
}

/**
 * Loads cached game play stats from IndexedDB (offline-safe).
 */
export async function loadCachedGamePlayStats(): Promise<GamePlayStatsMap> {
  try {
    const cached = await getCacheEntry<GamePlayStatsMap>(
      CACHE_KEYS.GAME_PLAY_STATS,
    );
    return mergePlayStatsMaps(null, cached ?? null);
  } catch {
    return {};
  }
}

export async function saveCachedGamePlayStats(
  stats: GamePlayStatsMap,
): Promise<void> {
  try {
    await setCacheEntry(CACHE_KEYS.GAME_PLAY_STATS, stats);
  } catch {
    // Non-fatal in restricted storage environments
  }
}

/**
 * Fetches global game popularity stats from Supabase when online, merges with local cache,
 * and falls back gracefully to IndexedDB cache when offline or unconfigured.
 */
export async function fetchAndMergeGamePlayStats(
  isOnline: boolean,
): Promise<{stats: GamePlayStatsMap; fromServer: boolean}> {
  const cached = await loadCachedGamePlayStats();
  if (!isOnline || !isSupabaseConfigured) {
    return {stats: cached, fromServer: false};
  }

  const client = getSupabaseClient();
  if (!client) {
    return {stats: cached, fromServer: false};
  }

  try {
    const {data, error} = await client.rpc('get_game_play_stats');
    if (error || !data) {
      return {stats: cached, fromServer: false};
    }

    const serverStats = parseServerPlayStats(data);
    const merged = mergePlayStatsMaps(serverStats, cached);
    await saveCachedGamePlayStats(merged);
    return {stats: merged, fromServer: true};
  } catch {
    return {stats: cached, fromServer: false};
  }
}

/**
 * Records a game launch optimistically in IndexedDB and increments the global counter via RPC when online.
 * Never throws so game startup stays instant and 100% offline-resilient.
 */
export async function recordGamePlayLaunch(
  gameId: string,
  isOnline: boolean,
): Promise<{stats: GamePlayStatsMap; syncedToServer: boolean}> {
  const normalized = normalizeGameStatId(gameId);
  const current = await loadCachedGamePlayStats();

  if (!isValidGameStatId(normalized)) {
    return {stats: current, syncedToServer: false};
  }

  const updatedLocal = incrementLocalPlayStatsMap(current, normalized);
  await saveCachedGamePlayStats(updatedLocal);

  if (!isOnline || !isSupabaseConfigured) {
    return {stats: updatedLocal, syncedToServer: false};
  }

  const client = getSupabaseClient();
  if (!client) {
    return {stats: updatedLocal, syncedToServer: false};
  }

  try {
    const {data, error} = await client.rpc('increment_game_play_count', {
      p_game_id: normalized,
    });
    if (error || !data || typeof data !== 'object') {
      return {stats: updatedLocal, syncedToServer: false};
    }

    const result = data as {ok?: boolean; play_count?: unknown};
    const serverCount = Number(result.play_count);
    if (result.ok && Number.isFinite(serverCount) && serverCount > 0) {
      const merged = mergePlayStatsMaps(
        {
          [normalized]: {
            gameId: normalized,
            playCount: Math.floor(serverCount),
            lastPlayedAt: new Date().toISOString(),
          },
        },
        updatedLocal,
      );
      await saveCachedGamePlayStats(merged);
      return {stats: merged, syncedToServer: true};
    }

    return {stats: updatedLocal, syncedToServer: false};
  } catch {
    return {stats: updatedLocal, syncedToServer: false};
  }
}
