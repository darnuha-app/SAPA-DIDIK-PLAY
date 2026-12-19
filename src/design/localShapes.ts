export type LocalSvgCategory = 'geometri' | 'pecahan' | 'waktu_sains';

export interface LocalGeometricAsset {
  id: string;
  name: string;
  sidesLabel: string;
  svgPath: string;
  accentHex: string;
  category?: LocalSvgCategory;
}

/**
 * Core Stage 1A geometric shapes (preserved intact for backward compatibility).
 */
export const LOCAL_GEOMETRIC_SHAPES: readonly LocalGeometricAsset[] = [
  {
    id: 'circle',
    name: 'Lingkaran',
    sidesLabel: '1 sisi lengkung',
    svgPath: '/assets/svg/circle.svg',
    accentHex: '#1D4ED8',
    category: 'geometri',
  },
  {
    id: 'square',
    name: 'Persegi',
    sidesLabel: '4 sisi sama',
    svgPath: '/assets/svg/square.svg',
    accentHex: '#047857',
    category: 'geometri',
  },
  {
    id: 'triangle',
    name: 'Segitiga',
    sidesLabel: '3 sisi lurus',
    svgPath: '/assets/svg/triangle.svg',
    accentHex: '#D97706',
    category: 'geometri',
  },
  {
    id: 'star',
    name: 'Bintang',
    sidesLabel: '5 sudut luar',
    svgPath: '/assets/svg/star.svg',
    accentHex: '#7C3AED',
    category: 'geometri',
  },
  {
    id: 'hexagon',
    name: 'Heksagon',
    sidesLabel: '6 sisi sama',
    svgPath: '/assets/svg/hexagon.svg',
    accentHex: '#0369A1',
    category: 'geometri',
  },
  {
    id: 'trapezoid',
    name: 'Trapesium',
    sidesLabel: '4 sisi sejajar',
    svgPath: '/assets/svg/trapezoid.svg',
    accentHex: '#BE123C',
    category: 'geometri',
  },
];

/**
 * Expanded Stage 1C-2 SD educational SVG assets (fractions, clocks, balance scale, compass).
 * Stored in /public/assets/svg/ and pre-cached by Workbox for 100% offline display.
 */
export const LOCAL_SD_EDUCATIONAL_SVGS: readonly LocalGeometricAsset[] = [
  {
    id: 'fraction-half',
    name: 'Pecahan 1/2',
    sidesLabel: '1 dari 2 bagian',
    svgPath: '/assets/svg/fraction-half.svg',
    accentHex: '#1D4ED8',
    category: 'pecahan',
  },
  {
    id: 'fraction-third',
    name: 'Pecahan 1/3',
    sidesLabel: '1 dari 3 bagian',
    svgPath: '/assets/svg/fraction-third.svg',
    accentHex: '#047857',
    category: 'pecahan',
  },
  {
    id: 'fraction-quarter',
    name: 'Pecahan 1/4',
    sidesLabel: '1 dari 4 bagian',
    svgPath: '/assets/svg/fraction-quarter.svg',
    accentHex: '#D97706',
    category: 'pecahan',
  },
  {
    id: 'fraction-three-quarters',
    name: 'Pecahan 3/4',
    sidesLabel: '3 dari 4 bagian',
    svgPath: '/assets/svg/fraction-three-quarters.svg',
    accentHex: '#7C3AED',
    category: 'pecahan',
  },
  {
    id: 'clock-3',
    name: 'Jam 03.00',
    sidesLabel: 'Sudut siku-siku 90°',
    svgPath: '/assets/svg/clock-3.svg',
    accentHex: '#1D4ED8',
    category: 'waktu_sains',
  },
  {
    id: 'clock-9-30',
    name: 'Jam 09.30',
    sidesLabel: 'Setengah sepuluh',
    svgPath: '/assets/svg/clock-9-30.svg',
    accentHex: '#0369A1',
    category: 'waktu_sains',
  },
  {
    id: 'balance-scale',
    name: 'Neraca Timbangan',
    sidesLabel: 'Perbandingan massa',
    svgPath: '/assets/svg/balance-scale.svg',
    accentHex: '#047857',
    category: 'waktu_sains',
  },
  {
    id: 'compass-rose',
    name: 'Arah Mata Angin',
    sidesLabel: 'Utara · Timur · Selatan · Barat',
    svgPath: '/assets/svg/compass-rose.svg',
    accentHex: '#B91C1C',
    category: 'waktu_sains',
  },
];

export const ALL_LOCAL_SVG_ASSETS: readonly LocalGeometricAsset[] = [
  ...LOCAL_GEOMETRIC_SHAPES,
  ...LOCAL_SD_EDUCATIONAL_SVGS,
];

/**
 * Resolves either a local SVG ID ("fraction-half") or path ("/assets/svg/fraction-half.svg")
 * into a safe, pre-cached local SVG asset path.
 */
export function resolveLocalSvgAsset(
  rawValue: string,
): LocalGeometricAsset | null {
  const cleaned = rawValue.trim();
  if (!cleaned) return null;

  const exact = ALL_LOCAL_SVG_ASSETS.find(
    (asset) =>
      asset.id === cleaned ||
      asset.svgPath === cleaned ||
      asset.svgPath.endsWith(`/${cleaned}.svg`),
  );
  if (exact) return exact;

  if (/^\/assets\/svg\/[a-z0-9_-]+\.svg$/i.test(cleaned)) {
    return {
      id: cleaned,
      name: cleaned.split('/').pop()?.replace('.svg', '') ?? 'Aset SVG',
      sidesLabel: 'SVG Lokal',
      svgPath: cleaned,
      accentHex: '#1D4ED8',
    };
  }

  return null;
}
