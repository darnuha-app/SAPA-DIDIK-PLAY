import {GHOST_ROSTER} from './ghostRoster';
import {HUNTER_AVATARS} from './playersRoster';
import type {
  BackdropAssetId,
  GhostId,
  HunterAvatarId,
  PropAssetId,
  SpriteAssetSpec,
} from './types';

export const PROP_ASSETS: Record<PropAssetId, SpriteAssetSpec> = {
  senter: {
    id: 'senter',
    src: '/assets/pemburu-hantu-angka/props/senter.svg',
    width: 512,
    height: 256,
    pivotX: 0.15,
    pivotY: 0.5,
  },
  segel_cahaya: {
    id: 'segel_cahaya',
    src: '/assets/pemburu-hantu-angka/props/segel-cahaya.svg',
    width: 512,
    height: 512,
    pivotX: 0.5,
    pivotY: 0.5,
  },
  lentera: {
    id: 'lentera',
    src: '/assets/pemburu-hantu-angka/props/lentera.svg',
    width: 256,
    height: 384,
    pivotX: 0.5,
    pivotY: 0.12,
  },
};

export const BACKDROP_ASSETS: Record<BackdropAssetId, SpriteAssetSpec> = {
  forest_corridor: {
    id: 'forest_corridor',
    src: '/assets/pemburu-hantu-angka/props/forest-corridor-bg.jpg',
    width: 1376,
    height: 768,
    pivotX: 0.5,
    pivotY: 0.5,
  },
  forest_sky_canopy: {
    id: 'forest_sky_canopy',
    src: '/assets/pemburu-hantu-angka/props/forest-sky-canopy.jpg',
    width: 1376,
    height: 768,
    pivotX: 0.5,
    pivotY: 0.5,
  },
};

export interface LoadedGhostHunterAssets {
  avatars: Partial<Record<HunterAvatarId, HTMLImageElement>>;
  ghosts: Partial<Record<GhostId, HTMLImageElement>>;
  props: Partial<Record<PropAssetId, HTMLImageElement>>;
  backdrops: Partial<Record<BackdropAssetId, HTMLImageElement>>;
  loadedCount: number;
  totalCount: number;
  failedKeys: string[];
}

export function listAllManifestSpecs(): SpriteAssetSpec[] {
  return [
    ...HUNTER_AVATARS.map((a) => a.sprite),
    ...GHOST_ROSTER.map((g) => g.sprite),
    ...Object.values(PROP_ASSETS),
    ...Object.values(BACKDROP_ASSETS),
  ];
}

function loadSingleImage(src: string): Promise<HTMLImageElement | null> {
  if (typeof Image === 'undefined') {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

let cachedAssetsPromise: Promise<LoadedGhostHunterAssets> | null = null;

/**
 * Lazy-preloads all 18 studio assets once per session and caches them in memory
 * for zero-jank 60fps Canvas 2D rendering (Spec TEMUAN-05).
 */
export function preloadGhostHunterAssets(
  onProgress?: (loaded: number, total: number) => void,
): Promise<LoadedGhostHunterAssets> {
  if (cachedAssetsPromise) {
    return cachedAssetsPromise;
  }

  const jobs: Array<{
    group: 'avatars' | 'ghosts' | 'props' | 'backdrops';
    key: string;
    src: string;
  }> = [
    ...HUNTER_AVATARS.map((a) => ({
      group: 'avatars' as const,
      key: a.id,
      src: a.sprite.src,
    })),
    ...GHOST_ROSTER.map((g) => ({
      group: 'ghosts' as const,
      key: g.id,
      src: g.sprite.src,
    })),
    ...(Object.entries(PROP_ASSETS) as [PropAssetId, SpriteAssetSpec][]).map(
      ([key, spec]) => ({
        group: 'props' as const,
        key,
        src: spec.src,
      }),
    ),
    ...(
      Object.entries(BACKDROP_ASSETS) as [BackdropAssetId, SpriteAssetSpec][]
    ).map(([key, spec]) => ({
      group: 'backdrops' as const,
      key,
      src: spec.src,
    })),
  ];

  const totalCount = jobs.length;
  let completed = 0;

  cachedAssetsPromise = Promise.all(
    jobs.map(async (job) => {
      const img = await loadSingleImage(job.src);
      completed += 1;
      onProgress?.(completed, totalCount);
      return {job, img};
    }),
  ).then((results) => {
    const loaded: LoadedGhostHunterAssets = {
      avatars: {},
      ghosts: {},
      props: {},
      backdrops: {},
      loadedCount: 0,
      totalCount,
      failedKeys: [],
    };

    for (const {job, img} of results) {
      if (img) {
        loaded.loadedCount += 1;
        if (job.group === 'avatars') {
          loaded.avatars[job.key as HunterAvatarId] = img;
        } else if (job.group === 'ghosts') {
          loaded.ghosts[job.key as GhostId] = img;
        } else if (job.group === 'props') {
          loaded.props[job.key as PropAssetId] = img;
        } else {
          loaded.backdrops[job.key as BackdropAssetId] = img;
        }
      } else {
        loaded.failedKeys.push(`${job.group}:${job.key}`);
      }
    }

    return loaded;
  });

  return cachedAssetsPromise;
}
