export const MAX_ICON_ASSET_BYTES = 50 * 1024;
export const MAX_BANNER_ASSET_BYTES = 150 * 1024;
export const MAX_CATALOG_COMBINED_BYTES = 200 * 1024;

export interface PwaAssetSpec {
  id: 'thumb_card' | 'thumb_banner' | 'arena_fallback';
  fileName: string;
  relativePath: string;
  width: number;
  height: number;
  aspectRatio: '1:1' | '16:9';
  maxBytes: number;
  purpose: string;
}

/**
 * Bundled PWA Asset Manifest inside `src/plugins/tug-of-war-premium/assets-pwa/`.
 * Strictly conforms to checklist budgets:
 * - Icon/Card 512x512 WebP < 50 KB
 * - Banner/Fallback 1280x720 WebP < 150 KB
 * - Combined Catalog Card + Banner < 200 KB
 */
export const TUG_PREMIUM_PWA_ASSETS: readonly PwaAssetSpec[] = [
  {
    id: 'thumb_card',
    fileName: 'thumb-card-512.webp',
    relativePath: 'src/plugins/tug-of-war-premium/assets-pwa/thumb-card-512.webp',
    width: 512,
    height: 512,
    aspectRatio: '1:1',
    maxBytes: MAX_ICON_ASSET_BYTES,
    purpose: 'Ikon lobi & kartu katalog Tarik Tambang Premium',
  },
  {
    id: 'thumb_banner',
    fileName: 'thumb-banner-1280.webp',
    relativePath: 'src/plugins/tug-of-war-premium/assets-pwa/thumb-banner-1280.webp',
    width: 1280,
    height: 720,
    aspectRatio: '16:9',
    maxBytes: MAX_BANNER_ASSET_BYTES,
    purpose: 'Banner showcase 16:9 mode duel 5v5 stadion Nusantara',
  },
  {
    id: 'arena_fallback',
    fileName: 'arena-bg-fallback.webp',
    relativePath: 'src/plugins/tug-of-war-premium/assets-pwa/arena-bg-fallback.webp',
    width: 1280,
    height: 720,
    aspectRatio: '16:9',
    maxBytes: MAX_BANNER_ASSET_BYTES,
    purpose: 'Clean plate latar stadion 16:9 bebas teks sponsor mikro',
  },
] as const;
