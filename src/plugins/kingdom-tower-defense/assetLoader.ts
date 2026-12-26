import type {
  KtdAssetKey,
  KtdAssetLoadProgress,
  KtdAssetManifestItem,
  KtdLoadedAssets,
} from './types';

/**
 * Exact 19-file offline-first visual asset manifest stored at:
 * `public/assets/games/kingdom-tower-defense/`
 * Zero Base64 encoding, zero external CDN dependencies.
 */
export const KTD_ASSET_MANIFEST: readonly KtdAssetManifestItem[] = [
  // Branding & Katalog (3)
  {
    key: 'logo',
    fileName: 'logo-benteng-penjaga.webp',
    label: 'Logo Benteng Penjaga!',
    fallbackColor: '#F59E0B',
    category: 'branding',
  },
  {
    key: 'icon',
    fileName: 'icon-benteng-penjaga.webp',
    label: 'Ikon Benteng Penjaga!',
    fallbackColor: '#F59E0B',
    category: 'branding',
  },
  {
    key: 'thumb',
    fileName: 'thumb-benteng-penjaga.webp',
    label: 'Thumbnail Katalog Benteng Penjaga!',
    fallbackColor: '#1E3A5F',
    category: 'branding',
  },
  // Peta Arena 16:9 (3)
  {
    key: 'mapEmerald',
    fileName: 'map-emerald.webp',
    label: 'Peta Lembah Zamrud',
    fallbackColor: '#2E7D32',
    category: 'map',
  },
  {
    key: 'mapDesert',
    fileName: 'map-desert.webp',
    label: 'Peta Gurun Piramida',
    fallbackColor: '#D97706',
    category: 'map',
  },
  {
    key: 'mapSnow',
    fileName: 'map-snow.webp',
    label: 'Peta Puncak Salju',
    fallbackColor: '#3B82F6',
    category: 'map',
  },
  // Kastil & Menara (5)
  {
    key: 'propCastle',
    fileName: 'prop-castle.webp',
    label: 'Kastil Utama Benteng',
    fallbackColor: '#94A3B8',
    category: 'structure',
  },
  {
    key: 'towerArrow',
    fileName: 'tower-arrow.webp',
    label: 'Menara Panah Angin',
    fallbackColor: '#38BDF8',
    category: 'structure',
  },
  {
    key: 'towerIce',
    fileName: 'tower-ice.webp',
    label: 'Menara Kristal Es',
    fallbackColor: '#22D3EE',
    category: 'structure',
  },
  {
    key: 'towerCannon',
    fileName: 'tower-cannon.webp',
    label: 'Meriam Api Naga',
    fallbackColor: '#FB923C',
    category: 'structure',
  },
  {
    key: 'towerLightning',
    fileName: 'tower-lightning.webp',
    label: 'Menara Petir Cakrawala',
    fallbackColor: '#C084FC',
    category: 'structure',
  },
  // Jurus, Lencana & HUD (4)
  {
    key: 'pwrMeteor',
    fileName: 'pwr-meteor.webp',
    label: 'Hujan Meteor Cahaya',
    fallbackColor: '#F97316',
    category: 'hud',
  },
  {
    key: 'badgeVictory',
    fileName: 'badge-victory.webp',
    label: 'Lencana Kemenangan Benteng',
    fallbackColor: '#FACC15',
    category: 'hud',
  },
  {
    key: 'hudCrystal',
    fileName: 'hud-crystal.webp',
    label: 'Ikon Mana Kristal',
    fallbackColor: '#38BDF8',
    category: 'hud',
  },
  {
    key: 'hudShield',
    fileName: 'hud-shield.webp',
    label: 'Ikon Perisai Benteng',
    fallbackColor: '#EF4444',
    category: 'hud',
  },
  // Musuh (4)
  {
    key: 'enemySlime',
    fileName: 'enemy-slime.webp',
    label: 'Slime Awan',
    fallbackColor: '#38BDF8',
    category: 'enemy',
  },
  {
    key: 'enemyRobot',
    fileName: 'enemy-robot.webp',
    label: 'Robot Roda',
    fallbackColor: '#F59E0B',
    category: 'enemy',
  },
  {
    key: 'enemyBat',
    fileName: 'enemy-bat.webp',
    label: 'Kelelawar Ungu',
    fallbackColor: '#A855F7',
    category: 'enemy',
  },
  {
    key: 'enemyGolem',
    fileName: 'enemy-golem.webp',
    label: 'Golem Batu',
    fallbackColor: '#EF4444',
    category: 'enemy',
  },
] as const;

const MANIFEST_BY_KEY: Readonly<Record<KtdAssetKey, KtdAssetManifestItem>> =
  KTD_ASSET_MANIFEST.reduce(
    (acc, item) => {
      acc[item.key] = item;
      return acc;
    },
    {} as Record<KtdAssetKey, KtdAssetManifestItem>,
  );

function resolveViteBaseUrl(): string {
  const envBase =
    typeof import.meta !== 'undefined' &&
    import.meta.env &&
    typeof import.meta.env.BASE_URL === 'string'
      ? import.meta.env.BASE_URL
      : '/';
  return envBase.endsWith('/') ? envBase : `${envBase}/`;
}

/**
 * Resolves the Vite-safe local path for any Benteng Penjaga! `.webp` asset:
 * `${import.meta.env.BASE_URL}assets/games/kingdom-tower-defense/<fileName>`
 */
export function getKtdAssetUrl(key: KtdAssetKey): string {
  const item = MANIFEST_BY_KEY[key];
  return `${resolveViteBaseUrl()}assets/games/kingdom-tower-defense/${item.fileName}`;
}

export function buildKtdAssetUrlMap(): Readonly<Record<KtdAssetKey, string>> {
  const urls = {} as Record<KtdAssetKey, string>;
  for (const item of KTD_ASSET_MANIFEST) {
    urls[item.key] = getKtdAssetUrl(item.key);
  }
  return urls;
}

let cachedAssetsPromise: Promise<KtdLoadedAssets> | null = null;
let cachedAssetsResult: KtdLoadedAssets | null = null;

function loadSingleImage(url: string): Promise<HTMLImageElement | null> {
  if (typeof Image === 'undefined') {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

/**
 * Preloads all 19 `.webp` assets with live progress reporting and graceful per-asset failure fallback.
 * Cached across remounts so re-entering the game is instantaneous.
 */
export async function loadKtdAssets(
  onProgress?: (progress: KtdAssetLoadProgress) => void,
): Promise<KtdLoadedAssets> {
  const total = KTD_ASSET_MANIFEST.length;

  if (cachedAssetsResult) {
    onProgress?.({
      loaded: total,
      total,
      percent: 100,
      ready: true,
      failedKeys: Array.from(cachedAssetsResult.failedKeys),
    });
    return cachedAssetsResult;
  }

  if (cachedAssetsPromise) {
    const existing = await cachedAssetsPromise;
    onProgress?.({
      loaded: total,
      total,
      percent: 100,
      ready: true,
      failedKeys: Array.from(existing.failedKeys),
    });
    return existing;
  }

  const urls = buildKtdAssetUrlMap();
  const images: Partial<Record<KtdAssetKey, HTMLImageElement>> = {};
  const failedKeys = new Set<KtdAssetKey>();
  let loadedCount = 0;

  onProgress?.({
    loaded: 0,
    total,
    percent: 0,
    ready: false,
    failedKeys: [],
  });

  cachedAssetsPromise = Promise.all(
    KTD_ASSET_MANIFEST.map(async (item) => {
      const img = await loadSingleImage(urls[item.key]);
      if (img && img.naturalWidth > 0) {
        images[item.key] = img;
      } else {
        failedKeys.add(item.key);
      }
      loadedCount += 1;
      onProgress?.({
        loaded: loadedCount,
        total,
        percent: Math.round((loadedCount / total) * 100),
        ready: loadedCount >= total,
        failedKeys: Array.from(failedKeys),
      });
    }),
  ).then(() => {
    const result: KtdLoadedAssets = {
      images,
      failedKeys,
      urls,
    };
    cachedAssetsResult = result;
    return result;
  });

  return cachedAssetsPromise;
}

export function resetKtdAssetCacheForTest(): void {
  cachedAssetsPromise = null;
  cachedAssetsResult = null;
}

/**
 * Draws a crisp royal-fantasy Canvas fallback shape when a `.webp` sprite is unavailable.
 * Keeps gameplay 100% playable even if an individual asset fails to load.
 */
export function drawKtdAssetFallback(
  ctx: CanvasRenderingContext2D,
  key: KtdAssetKey,
  centerX: number,
  centerY: number,
  width: number,
  height: number,
): void {
  const meta = MANIFEST_BY_KEY[key];
  const color = meta?.fallbackColor ?? '#F59E0B';
  const r = Math.min(width, height) * 0.4;

  ctx.save();
  ctx.translate(centerX, centerY);

  if (meta?.category === 'structure') {
    // Stylized castle/tower silhouette
    ctx.fillStyle = color;
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(-r * 0.72, -r * 0.9, r * 1.44, r * 1.5, 8);
    ctx.fill();
    ctx.stroke();

    // Battlement crown
    ctx.fillStyle = '#0F1B2D';
    ctx.fillRect(-r * 0.35, -r * 0.35, r * 0.7, r * 0.55);
  } else if (meta?.category === 'enemy') {
    // Distinct enemy silhouette circle with eyes
    ctx.fillStyle = color;
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.82, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#0F1B2D';
    ctx.beginPath();
    ctx.arc(-r * 0.28, -r * 0.1, r * 0.14, 0, Math.PI * 2);
    ctx.arc(r * 0.14, -r * 0.1, r * 0.14, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Generic emblem badge
    ctx.fillStyle = color;
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.75, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();
}
