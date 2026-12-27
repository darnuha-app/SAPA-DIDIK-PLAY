import type {AssetLoadProgress, BiomeId, GrandPrixAssetKey} from './types';

/**
 * Resolves the Vite base-aware asset directory for Quiz Kart Grand Prix.
 * Physical `.webp` files live in `public/assets/grandprix/`.
 */
export function resolveGrandPrixAssetBasePath(): string {
  const metaEnv = (
    import.meta as ImportMeta & {env?: {BASE_URL?: string}}
  ).env;
  const rawBase = typeof metaEnv?.BASE_URL === 'string' ? metaEnv.BASE_URL : '/';
  const normalizedBase = rawBase.endsWith('/') ? rawBase : `${rawBase}/`;
  return `${normalizedBase}assets/grandprix`;
}

export const GRAND_PRIX_ASSET_FILES: Record<GrandPrixAssetKey, string> = {
  // Backgrounds (4)
  bgBeachSky: 'bg-beach-sky.webp',
  bgGarageLobby: 'bg-garage-lobby.webp',
  bgNeonSky: 'bg-neon-sky.webp',
  bgRainbowSky: 'bg-rainbow-sky.webp',

  // Identity (3)
  iconGrandprix: 'icon-grandprix.webp',
  logoGrandprix: 'logo-grandprix.webp',
  thumbGrandprix: 'thumb-grandprix.webp',

  // Items (4)
  itemMagnet: 'item-magnet.webp',
  itemNitroBoost: 'item-nitro-boost.webp',
  itemShield: 'item-shield.webp',
  itemStarCoin: 'item-star-coin.webp',

  // Karts (6)
  kartBuggyHero: 'kart-buggy-hero.webp',
  kartBuggyRear: 'kart-buggy-rear.webp',
  kartFormulaHero: 'kart-formula-hero.webp',
  kartFormulaRear: 'kart-formula-rear.webp',
  kartScooterHero: 'kart-scooter-hero.webp',
  kartScooterRear: 'kart-scooter-rear.webp',

  // Obstacles (3)
  obsBarrier: 'obs-barrier.webp',
  obsOilSlick: 'obs-oil-slick.webp',
  obsTrafficCone: 'obs-traffic-cone.webp',

  // Props & Gates (9)
  propBeachUmbrella: 'prop-beach-umbrella.webp',
  propChevronSign: 'prop-chevron-sign.webp',
  propHoloArch: 'prop-holo-arch.webp',
  propNeonLamp: 'prop-neon-lamp.webp',
  propPalmTree: 'prop-palm-tree.webp',
  propQuizGate: 'prop-quiz-gate.webp',
  propRainbowCrystal: 'prop-rainbow-crystal.webp',
  propStarPillar: 'prop-star-pillar.webp',
  propStartGate: 'prop-start-gate.webp',

  // UI, HUD & Podium (13)
  uiHeartLife: 'ui-heart-life.webp',
  uiHome: 'ui-home.webp',
  uiLock: 'ui-lock.webp',
  uiPause: 'ui-pause.webp',
  uiPlay: 'ui-play.webp',
  uiPodiumStand: 'ui-podium-stand.webp',
  uiRestart: 'ui-restart.webp',
  uiSoundOff: 'ui-sound-off.webp',
  uiSoundOn: 'ui-sound-on.webp',
  uiStarRating: 'ui-star-rating.webp',
  uiTrophyBronze: 'ui-trophy-bronze.webp',
  uiTrophyGold: 'ui-trophy-gold.webp',
  uiTrophySilver: 'ui-trophy-silver.webp',
};

export function getGrandPrixAssetUrl(key: GrandPrixAssetKey): string {
  return `${resolveGrandPrixAssetBasePath()}/${GRAND_PRIX_ASSET_FILES[key]}`;
}

export const GRAND_PRIX_ASSET_MANIFEST: Record<GrandPrixAssetKey, string> = (
  Object.keys(GRAND_PRIX_ASSET_FILES) as GrandPrixAssetKey[]
).reduce(
  (acc, key) => {
    acc[key] = getGrandPrixAssetUrl(key);
    return acc;
  },
  {} as Record<GrandPrixAssetKey, string>,
);

/**
 * Lazy-loading partition groups so initial startup stays ultra light (~420–550 KB):
 * 1) Lobby essentials (garage background, logo, 3 Hero karts, UI controls)
 * 2) Core race assets (3 Rear karts, items, obstacles, universal gates & chevron)
 * 3) Biome-specific pack (loaded lazily when that biome is selected/started)
 * 4) Podium pack (podium stand & 3 trophies, loaded lazily before/at finish)
 */
export const LOBBY_ASSET_KEYS: readonly GrandPrixAssetKey[] = [
  'bgGarageLobby',
  'logoGrandprix',
  'iconGrandprix',
  'thumbGrandprix',
  'kartFormulaHero',
  'kartBuggyHero',
  'kartScooterHero',
  'uiPlay',
  'uiLock',
  'uiSoundOn',
  'uiSoundOff',
  'uiHome',
];

export const CORE_RACE_ASSET_KEYS: readonly GrandPrixAssetKey[] = [
  'kartFormulaRear',
  'kartBuggyRear',
  'kartScooterRear',
  'propStartGate',
  'propQuizGate',
  'propChevronSign',
  'itemStarCoin',
  'itemNitroBoost',
  'itemShield',
  'itemMagnet',
  'obsTrafficCone',
  'obsBarrier',
  'obsOilSlick',
  'uiHeartLife',
  'uiStarRating',
  'uiPause',
  'uiPlay',
  'uiRestart',
  'uiSoundOn',
  'uiSoundOff',
  'uiHome',
];

export const BIOME_ASSET_KEYS: Record<BiomeId, readonly GrandPrixAssetKey[]> = {
  beach: ['bgBeachSky', 'propPalmTree', 'propBeachUmbrella'],
  neon: ['bgNeonSky', 'propNeonLamp', 'propHoloArch'],
  rainbow: ['bgRainbowSky', 'propRainbowCrystal', 'propStarPillar'],
};

export const PODIUM_ASSET_KEYS: readonly GrandPrixAssetKey[] = [
  'uiPodiumStand',
  'uiTrophyGold',
  'uiTrophySilver',
  'uiTrophyBronze',
  'uiStarRating',
  'kartFormulaHero',
  'kartBuggyHero',
  'kartScooterHero',
];

export function getInitialRaceAssetKeys(biomeId: BiomeId): GrandPrixAssetKey[] {
  const unique = new Set<GrandPrixAssetKey>([
    ...CORE_RACE_ASSET_KEYS,
    ...BIOME_ASSET_KEYS[biomeId],
  ]);
  return Array.from(unique);
}

export interface GrandPrixAssetStore {
  getImage: (key: GrandPrixAssetKey) => HTMLImageElement | null;
  hasFailed: (key: GrandPrixAssetKey) => boolean;
  isLoaded: (key: GrandPrixAssetKey) => boolean;
  preloadKeys: (
    keys: readonly GrandPrixAssetKey[],
    onProgress?: (progress: AssetLoadProgress) => void,
  ) => Promise<AssetLoadProgress>;
  preloadLobby: (
    onProgress?: (progress: AssetLoadProgress) => void,
  ) => Promise<AssetLoadProgress>;
  preloadBiome: (
    biomeId: BiomeId,
    onProgress?: (progress: AssetLoadProgress) => void,
  ) => Promise<AssetLoadProgress>;
  preloadRaceBundle: (
    biomeId: BiomeId,
    onProgress?: (progress: AssetLoadProgress) => void,
  ) => Promise<AssetLoadProgress>;
  preloadPodium: (
    onProgress?: (progress: AssetLoadProgress) => void,
  ) => Promise<AssetLoadProgress>;
}

/**
 * Creates an in-memory image cache with deduplicated parallel preloading,
 * per-biome lazy loading, and safe geometric fallback signaling on error.
 */
export function createGrandPrixAssetStore(): GrandPrixAssetStore {
  const loadedImages = new Map<GrandPrixAssetKey, HTMLImageElement>();
  const pendingLoads = new Map<GrandPrixAssetKey, Promise<HTMLImageElement | null>>();
  const failedKeys = new Set<GrandPrixAssetKey>();

  const loadSingle = (key: GrandPrixAssetKey): Promise<HTMLImageElement | null> => {
    const cached = loadedImages.get(key);
    if (cached) {
      return Promise.resolve(cached);
    }
    const inFlight = pendingLoads.get(key);
    if (inFlight) {
      return inFlight;
    }

    if (typeof Image === 'undefined') {
      return Promise.resolve(null);
    }

    const promise = new Promise<HTMLImageElement | null>((resolve) => {
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => {
        loadedImages.set(key, img);
        failedKeys.delete(key);
        pendingLoads.delete(key);
        resolve(img);
      };
      img.onerror = () => {
        failedKeys.add(key);
        pendingLoads.delete(key);
        resolve(null);
      };
      img.src = getGrandPrixAssetUrl(key);
    });

    pendingLoads.set(key, promise);
    return promise;
  };

  const preloadKeys = async (
    keys: readonly GrandPrixAssetKey[],
    onProgress?: (progress: AssetLoadProgress) => void,
  ): Promise<AssetLoadProgress> => {
    const uniqueKeys = Array.from(new Set(keys));
    const total = uniqueKeys.length;
    if (total === 0) {
      const empty: AssetLoadProgress = {
        loaded: 0,
        total: 0,
        percent: 100,
        failedKeys: [],
      };
      onProgress?.(empty);
      return empty;
    }

    let completed = 0;
    const batchFailed: GrandPrixAssetKey[] = [];

    const emit = (): AssetLoadProgress => {
      const progress: AssetLoadProgress = {
        loaded: completed,
        total,
        percent: Math.round((completed / total) * 100),
        failedKeys: [...batchFailed],
      };
      onProgress?.(progress);
      return progress;
    };

    emit();

    await Promise.all(
      uniqueKeys.map(async (key) => {
        const result = await loadSingle(key);
        if (!result && typeof Image !== 'undefined') {
          batchFailed.push(key);
        }
        completed += 1;
        emit();
      }),
    );

    return {
      loaded: completed,
      total,
      percent: 100,
      failedKeys: [...batchFailed],
    };
  };

  return {
    getImage: (key) => loadedImages.get(key) ?? null,
    hasFailed: (key) => failedKeys.has(key),
    isLoaded: (key) => loadedImages.has(key),
    preloadKeys,
    preloadLobby: (onProgress) => preloadKeys(LOBBY_ASSET_KEYS, onProgress),
    preloadBiome: (biomeId, onProgress) =>
      preloadKeys(BIOME_ASSET_KEYS[biomeId], onProgress),
    preloadRaceBundle: (biomeId, onProgress) =>
      preloadKeys(getInitialRaceAssetKeys(biomeId), onProgress),
    preloadPodium: (onProgress) => preloadKeys(PODIUM_ASSET_KEYS, onProgress),
  };
}

/** Shared singleton cache for smooth instant transitions across Lobby -> Race -> Podium */
export const grandPrixAssetStore: GrandPrixAssetStore =
  createGrandPrixAssetStore();
