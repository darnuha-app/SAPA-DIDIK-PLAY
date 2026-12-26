/**
 * Asset manifest, atmosphere presets, and offline-first SVG/CSS fallbacks
 * for Puncak Juara Ilmu Pro (`millionaire_quiz_premium`).
 *
 * Constitutional rules enforced:
 * - Kebab-case `.webp` filenames with zero spaces/parentheses.
 * - Transparent assets (`requiresAlpha: true`) are strictly visual icons/layers;
 *   never overlay interactive quiz text with static UI mockups.
 * - Offline-first: every asset resolves to an inline 2.5D SVG/CSS fallback if
 *   network/cache loading fails.
 */

export const MILLIONAIRE_PRO_GAME_ID = 'millionaire_quiz_premium' as const;
export const MILLIONAIRE_PRO_ASSET_BASE = '/assets/millionaire-quiz-premium' as const;
export const MAX_ASSET_BUDGET_BYTES = 150 * 1024;
export const KEBAB_CASE_WEBP_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*\.webp$/;
export const MILLIONAIRE_PRO_ATMOSPHERE_CROSSFADE_MS = 650;

export type MillionaireProAssetKey =
  | 'bgPagi'
  | 'bgSenja'
  | 'crestRed'
  | 'crestBlue'
  | 'logoPro'
  | 'mascotDuo'
  | 'thumbPro'
  | 'trailMahameru';

export type MillionaireProFallbackKey = MillionaireProAssetKey | 'bgSiang';

export type MillionaireProAssetUsage =
  | 'arena-background'
  | 'team-crest'
  | 'brand-logo'
  | 'lobby-mascot'
  | 'catalog-thumbnail'
  | 'mountain-trail';

export interface MillionaireProAssetSpec {
  readonly key: MillionaireProAssetKey;
  readonly fileName: string;
  readonly path: string;
  readonly width: number;
  readonly height: number;
  readonly aspectRatio: '16:9' | '1:1';
  readonly requiresAlpha: boolean;
  readonly maxBytes: number;
  readonly usage: MillionaireProAssetUsage;
  readonly alt: string;
  readonly fallbackDataUri: string;
}

export type AtmospherePresetId = 'pagi' | 'siang' | 'senja';
export type AtmospherePreference = AtmospherePresetId | 'auto';

export interface AtmospherePresetSpec {
  readonly id: AtmospherePresetId;
  readonly label: string;
  readonly shortLabel: string;
  readonly description: string;
  readonly assetKey: 'bgPagi' | 'bgSenja';
  readonly imageFilter: string;
  readonly skyScrimGradient: string;
  readonly fallbackGradient: string;
  readonly fallbackSvgDataUri: string;
  readonly surfaceTone: 'light' | 'warm-dark';
  readonly accentHex: string;
  readonly ridgeColors: readonly [string, string, string];
  readonly crossfadeDurationMs: number;
}

export interface AssetPreloadReport {
  readonly loaded: readonly MillionaireProAssetKey[];
  readonly failed: readonly MillionaireProAssetKey[];
  readonly allLoaded: boolean;
  readonly skippedInHeadless: boolean;
}

function encodeSvgDataUri(svg: string): string {
  const compact = svg.replace(/\s+/g, ' ').replace(/>\s+</g, '><').trim();
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(compact)}`;
}

function buildMountainBackdropFallbackSvg(palette: {
  skyTop: string;
  skyMid: string;
  skyBottom: string;
  sunColor: string;
  sunOpacity: string;
  farRidge: string;
  midRidge: string;
  peakBase: string;
  peakLit: string;
  snowCap: string;
  meadowLeft: string;
  meadowRight: string;
}): string {
  return encodeSvgDataUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1344 756" width="1344" height="756" role="img" aria-label="Latar Ekspedisi Mahameru 3.676 MDPL">
      <defs>
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="${palette.skyTop}"/>
          <stop offset="56%" stop-color="${palette.skyMid}"/>
          <stop offset="100%" stop-color="${palette.skyBottom}"/>
        </linearGradient>
        <radialGradient id="sun" cx="24%" cy="32%" r="28%">
          <stop offset="0%" stop-color="${palette.sunColor}" stop-opacity="${palette.sunOpacity}"/>
          <stop offset="100%" stop-color="${palette.sunColor}" stop-opacity="0"/>
        </radialGradient>
        <linearGradient id="peakShade" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="${palette.peakLit}"/>
          <stop offset="100%" stop-color="${palette.peakBase}"/>
        </linearGradient>
      </defs>
      <rect width="1344" height="756" fill="url(#sky)"/>
      <rect width="1344" height="756" fill="url(#sun)"/>
      <path d="M0 470 L240 375 L460 445 L710 350 L980 430 L1344 370 L1344 756 L0 756 Z" fill="${palette.farRidge}" opacity="0.72"/>
      <path d="M470 500 L820 185 L895 190 L1255 510 Z" fill="url(#peakShade)"/>
      <path d="M820 185 L895 190 L942 262 L878 242 L846 276 L798 246 Z" fill="${palette.snowCap}" opacity="0.88"/>
      <path d="M0 535 Q280 430 570 545 T1344 505 L1344 756 L0 756 Z" fill="${palette.midRidge}"/>
      <path d="M0 600 Q340 505 690 618 T1344 578 L1344 756 L0 756 Z" fill="${palette.meadowLeft}"/>
      <path d="M560 756 Q900 570 1344 625 L1344 756 Z" fill="${palette.meadowRight}"/>
    </svg>
  `);
}

function buildTeamCrestFallbackSvg(theme: {
  label: string;
  outer: string;
  inner: string;
  accent: string;
  flame: string;
}): string {
  return encodeSvgDataUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" width="256" height="256" role="img" aria-label="${theme.label}">
      <defs>
        <linearGradient id="shield" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="${theme.inner}"/>
          <stop offset="100%" stop-color="${theme.outer}"/>
        </linearGradient>
      </defs>
      <path d="M128 16 C168 48 214 114 222 174 C226 206 184 226 128 240 C72 226 30 206 34 174 C42 114 88 48 128 16 Z" fill="url(#shield)" stroke="#f59e0b" stroke-width="10"/>
      <path d="M88 122 L128 66 L168 122 Z" fill="${theme.flame}" opacity="0.92"/>
      <path d="M111 90 L128 66 L145 90 L136 86 L128 94 L120 86 Z" fill="#ffffff"/>
      <circle cx="128" cy="144" r="44" fill="none" stroke="#fbbf24" stroke-width="8"/>
      <polygon points="128,104 139,134 168,144 139,154 128,184 117,154 88,144 117,134" fill="${theme.accent}"/>
      <circle cx="128" cy="144" r="9" fill="#fffbeb"/>
    </svg>
  `);
}

function buildLogoProFallbackSvg(): string {
  return encodeSvgDataUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" width="256" height="256" role="img" aria-label="Logo Puncak Juara Ilmu Pro">
      <defs>
        <linearGradient id="emblemBg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#1e3a8a"/>
          <stop offset="100%" stop-color="#0f172a"/>
        </linearGradient>
        <linearGradient id="goldRibbon" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stop-color="#d97706"/>
          <stop offset="50%" stop-color="#fde68a"/>
          <stop offset="100%" stop-color="#b45309"/>
        </linearGradient>
      </defs>
      <path d="M128 14 C174 52 220 116 226 176 C228 206 184 230 128 242 C72 230 28 206 30 176 C36 116 82 52 128 14 Z" fill="url(#emblemBg)" stroke="#f59e0b" stroke-width="10"/>
      <path d="M68 156 L128 62 L188 156 Z" fill="#64748b"/>
      <path d="M107 95 L128 62 L149 95 L138 89 L128 99 L118 89 Z" fill="#f8fafc"/>
      <rect x="126" y="34" width="4" height="32" fill="#e2e8f0"/>
      <rect x="130" y="36" width="24" height="9" fill="#dc2626"/>
      <rect x="130" y="45" width="24" height="9" fill="#ffffff"/>
      <circle cx="128" cy="146" r="24" fill="#fef3c7" stroke="#d97706" stroke-width="5"/>
      <polygon points="128,126 134,142 148,146 134,150 128,166 122,150 108,146 122,142" fill="#dc2626"/>
      <rect x="34" y="174" width="188" height="32" rx="12" fill="url(#goldRibbon)" stroke="#78350f" stroke-width="3"/>
    </svg>
  `);
}

function buildMascotDuoFallbackSvg(): string {
  return encodeSvgDataUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" width="256" height="256" role="img" aria-label="Maskot Pendaki Cilik Ekspedisi">
      <g>
        <circle cx="88" cy="86" r="30" fill="#fde68a" stroke="#92400e" stroke-width="4"/>
        <path d="M54 78 Q88 46 122 78 Z" fill="#d6b484" stroke="#78350f" stroke-width="4"/>
        <circle cx="78" cy="86" r="5" fill="#1e293b"/>
        <circle cx="98" cy="86" r="5" fill="#1e293b"/>
        <path d="M78 100 Q88 109 98 100" fill="none" stroke="#92400e" stroke-width="4" stroke-linecap="round"/>
        <rect x="64" y="122" width="48" height="62" rx="16" fill="#dc2626" stroke="#7f1d1d" stroke-width="4"/>
        <rect x="70" y="184" width="14" height="44" rx="6" fill="#475569"/>
        <rect x="92" y="184" width="14" height="44" rx="6" fill="#475569"/>
      </g>
      <g>
        <circle cx="168" cy="92" r="28" fill="#fde68a" stroke="#92400e" stroke-width="4"/>
        <path d="M138 84 Q168 56 198 84 Z" fill="#dc2626" stroke="#7f1d1d" stroke-width="4"/>
        <circle cx="159" cy="92" r="5" fill="#1e293b"/>
        <circle cx="177" cy="92" r="5" fill="#1e293b"/>
        <path d="M159 105 Q168 113 177 105" fill="none" stroke="#92400e" stroke-width="4" stroke-linecap="round"/>
        <rect x="146" y="126" width="44" height="58" rx="16" fill="#2563eb" stroke="#1e3a8a" stroke-width="4"/>
        <rect x="152" y="184" width="13" height="44" rx="6" fill="#78716c"/>
        <rect x="171" y="184" width="13" height="44" rx="6" fill="#78716c"/>
      </g>
    </svg>
  `);
}

function buildThumbFallbackSvg(): string {
  return encodeSvgDataUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1344 756" width="1344" height="756" role="img" aria-label="Thumbnail Puncak Juara Ilmu Pro">
      <defs>
        <linearGradient id="thumbSky" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#0ea5e9"/>
          <stop offset="55%" stop-color="#bae6fd"/>
          <stop offset="100%" stop-color="#fef3c7"/>
        </linearGradient>
      </defs>
      <rect width="1344" height="756" fill="url(#thumbSky)"/>
      <path d="M0 540 Q320 430 670 530 T1344 470 L1344 756 L0 756 Z" fill="#22c55e" opacity="0.72"/>
      <path d="M620 580 L980 140 L1050 146 L1344 590 Z" fill="#475569"/>
      <path d="M980 140 L1050 146 L1100 230 L1022 208 L992 246 L944 212 Z" fill="#f8fafc"/>
      <rect x="1012" y="70" width="8" height="74" fill="#cbd5e1"/>
      <rect x="1020" y="74" width="58" height="22" fill="#dc2626"/>
      <rect x="1020" y="96" width="58" height="22" fill="#ffffff"/>
      <path d="M290 756 Q560 560 760 470 T1010 205" fill="none" stroke="#f59e0b" stroke-width="18" stroke-dasharray="28 18" stroke-linecap="round"/>
    </svg>
  `);
}

const FALLBACK_DATA_URIS: Readonly<Record<MillionaireProFallbackKey, string>> = {
  bgPagi: buildMountainBackdropFallbackSvg({
    skyTop: '#bae6fd',
    skyMid: '#e0f2fe',
    skyBottom: '#fef9c3',
    sunColor: '#fde047',
    sunOpacity: '0.55',
    farRidge: '#94a3b8',
    midRidge: '#65a30d',
    peakBase: '#475569',
    peakLit: '#94a3b8',
    snowCap: '#f8fafc',
    meadowLeft: '#4d7c0f',
    meadowRight: '#3f6212',
  }),
  bgSiang: buildMountainBackdropFallbackSvg({
    skyTop: '#38bdf8',
    skyMid: '#bae6fd',
    skyBottom: '#e0f2fe',
    sunColor: '#ffffff',
    sunOpacity: '0.65',
    farRidge: '#64748b',
    midRidge: '#4ade80',
    peakBase: '#334155',
    peakLit: '#cbd5e1',
    snowCap: '#ffffff',
    meadowLeft: '#16a34a',
    meadowRight: '#15803d',
  }),
  bgSenja: buildMountainBackdropFallbackSvg({
    skyTop: '#4c1d95',
    skyMid: '#ea580c',
    skyBottom: '#fde68a',
    sunColor: '#fbbf24',
    sunOpacity: '0.78',
    farRidge: '#7c2d12',
    midRidge: '#4d7c0f',
    peakBase: '#451a03',
    peakLit: '#fb923c',
    snowCap: '#ffedd5',
    meadowLeft: '#365314',
    meadowRight: '#1a2e05',
  }),
  crestRed: buildTeamCrestFallbackSvg({
    label: 'Lencana Tim Merah',
    outer: '#991b1b',
    inner: '#ef4444',
    accent: '#fde047',
    flame: '#fb923c',
  }),
  crestBlue: buildTeamCrestFallbackSvg({
    label: 'Lencana Tim Biru',
    outer: '#1e3a8a',
    inner: '#3b82f6',
    accent: '#fde047',
    flame: '#7dd3fc',
  }),
  logoPro: buildLogoProFallbackSvg(),
  mascotDuo: buildMascotDuoFallbackSvg(),
  thumbPro: buildThumbFallbackSvg(),
  trailMahameru: buildThumbFallbackSvg(),
};

export function resolveMillionaireAssetUrl(assetPath: string): string {
  if (!assetPath.startsWith('/')) {
    return assetPath;
  }
  const rawBase =
    typeof import.meta !== 'undefined' &&
    typeof (import.meta as {env?: {BASE_URL?: string}}).env?.BASE_URL === 'string'
      ? (import.meta as {env?: {BASE_URL?: string}}).env?.BASE_URL ?? '/'
      : '/';
  const normalizedBase = rawBase.endsWith('/') ? rawBase : `${rawBase}/`;
  if (normalizedBase === '/') {
    return assetPath;
  }
  return `${normalizedBase}${assetPath.slice(1)}`;
}

export function buildFallbackSvgDataUri(key: MillionaireProFallbackKey): string {
  return FALLBACK_DATA_URIS[key];
}

export const MILLIONAIRE_PRO_ASSETS: Readonly<
  Record<MillionaireProAssetKey, MillionaireProAssetSpec>
> = {
  bgPagi: {
    key: 'bgPagi',
    fileName: 'bg-arena-pagi-16x9.webp',
    path: `${MILLIONAIRE_PRO_ASSET_BASE}/bg-arena-pagi-16x9.webp`,
    width: 1344,
    height: 756,
    aspectRatio: '16:9',
    requiresAlpha: false,
    maxBytes: MAX_ASSET_BUDGET_BYTES,
    usage: 'arena-background',
    alt: 'Latar Arena Pagi Gunung Mahameru 3.676 MDPL',
    fallbackDataUri: FALLBACK_DATA_URIS.bgPagi,
  },
  bgSenja: {
    key: 'bgSenja',
    fileName: 'bg-arena-senja-16x9.webp',
    path: `${MILLIONAIRE_PRO_ASSET_BASE}/bg-arena-senja-16x9.webp`,
    width: 1344,
    height: 756,
    aspectRatio: '16:9',
    requiresAlpha: false,
    maxBytes: MAX_ASSET_BUDGET_BYTES,
    usage: 'arena-background',
    alt: 'Latar Arena Senja Gunung Mahameru 3.676 MDPL',
    fallbackDataUri: FALLBACK_DATA_URIS.bgSenja,
  },
  crestRed: {
    key: 'crestRed',
    fileName: 'crest-tim-merah-1x1.webp',
    path: `${MILLIONAIRE_PRO_ASSET_BASE}/crest-tim-merah-1x1.webp`,
    width: 512,
    height: 512,
    aspectRatio: '1:1',
    requiresAlpha: true,
    maxBytes: MAX_ASSET_BUDGET_BYTES,
    usage: 'team-crest',
    alt: 'Lencana Tim Merah',
    fallbackDataUri: FALLBACK_DATA_URIS.crestRed,
  },
  crestBlue: {
    key: 'crestBlue',
    fileName: 'crest-tim-biru-1x1.webp',
    path: `${MILLIONAIRE_PRO_ASSET_BASE}/crest-tim-biru-1x1.webp`,
    width: 512,
    height: 512,
    aspectRatio: '1:1',
    requiresAlpha: true,
    maxBytes: MAX_ASSET_BUDGET_BYTES,
    usage: 'team-crest',
    alt: 'Lencana Tim Biru',
    fallbackDataUri: FALLBACK_DATA_URIS.crestBlue,
  },
  logoPro: {
    key: 'logoPro',
    fileName: 'logo-pro-1x1.webp',
    path: `${MILLIONAIRE_PRO_ASSET_BASE}/logo-pro-1x1.webp`,
    width: 512,
    height: 512,
    aspectRatio: '1:1',
    requiresAlpha: true,
    maxBytes: MAX_ASSET_BUDGET_BYTES,
    usage: 'brand-logo',
    alt: 'Logo Puncak Juara Ilmu Pro',
    fallbackDataUri: FALLBACK_DATA_URIS.logoPro,
  },
  mascotDuo: {
    key: 'mascotDuo',
    fileName: 'mascot-duo-climbers-1x1.webp',
    path: `${MILLIONAIRE_PRO_ASSET_BASE}/mascot-duo-climbers-1x1.webp`,
    width: 512,
    height: 512,
    aspectRatio: '1:1',
    requiresAlpha: true,
    maxBytes: MAX_ASSET_BUDGET_BYTES,
    usage: 'lobby-mascot',
    alt: 'Maskot Duo Pendaki Cilik Puncak Juara Ilmu Pro',
    fallbackDataUri: FALLBACK_DATA_URIS.mascotDuo,
  },
  thumbPro: {
    key: 'thumbPro',
    fileName: 'thumb-pro-16x9.webp',
    path: `${MILLIONAIRE_PRO_ASSET_BASE}/thumb-pro-16x9.webp`,
    width: 1344,
    height: 756,
    aspectRatio: '16:9',
    requiresAlpha: false,
    maxBytes: MAX_ASSET_BUDGET_BYTES,
    usage: 'catalog-thumbnail',
    alt: 'Thumbnail Puncak Juara Ilmu Pro',
    fallbackDataUri: FALLBACK_DATA_URIS.thumbPro,
  },
  trailMahameru: {
    key: 'trailMahameru',
    fileName: 'trail-mahameru-16x9.webp',
    path: `${MILLIONAIRE_PRO_ASSET_BASE}/trail-mahameru-16x9.webp`,
    width: 1344,
    height: 756,
    aspectRatio: '16:9',
    requiresAlpha: false,
    maxBytes: MAX_ASSET_BUDGET_BYTES,
    usage: 'mountain-trail',
    alt: 'Peta Jalur Pendakian Gunung Mahameru 3.676 MDPL',
    fallbackDataUri: FALLBACK_DATA_URIS.trailMahameru,
  },
};

export const MILLIONAIRE_PRO_ASSET_LIST: readonly MillionaireProAssetSpec[] = Object.values(
  MILLIONAIRE_PRO_ASSETS,
);

export const ATMOSPHERE_PRESET_ORDER: readonly AtmospherePresetId[] = [
  'pagi',
  'siang',
  'senja',
];

export const MILLIONAIRE_PRO_ATMOSPHERES: Readonly<
  Record<AtmospherePresetId, AtmospherePresetSpec>
> = {
  pagi: {
    id: 'pagi',
    label: 'Pagi Cerah',
    shortLabel: 'Pagi',
    description: 'Kabut tipis lembah dan cahaya pagi lembut di kaki Mahameru.',
    assetKey: 'bgPagi',
    imageFilter: 'saturate(1.03) brightness(1.0)',
    skyScrimGradient:
      'linear-gradient(180deg, rgba(15, 23, 42, 0.20) 0%, rgba(255, 255, 255, 0.04) 48%, rgba(15, 23, 42, 0.30) 100%)',
    fallbackGradient:
      'linear-gradient(180deg, #bae6fd 0%, #e0f2fe 52%, #d9f99d 78%, #3f6212 100%)',
    fallbackSvgDataUri: FALLBACK_DATA_URIS.bgPagi,
    surfaceTone: 'light',
    accentHex: '#0284c7',
    ridgeColors: ['#93c5fd', '#60a5fa', '#2563eb'],
    crossfadeDurationMs: MILLIONAIRE_PRO_ATMOSPHERE_CROSSFADE_MS,
  },
  siang: {
    id: 'siang',
    label: 'Siang Terang',
    shortLabel: 'Siang',
    description: 'Langit pegunungan cerah berkontras tinggi untuk visibilitas maksimal di kelas.',
    assetKey: 'bgPagi',
    imageFilter: 'brightness(1.07) contrast(1.06) saturate(1.12) hue-rotate(-4deg)',
    skyScrimGradient:
      'linear-gradient(180deg, rgba(14, 116, 144, 0.24) 0%, rgba(224, 242, 254, 0.06) 46%, rgba(15, 23, 42, 0.26) 100%)',
    fallbackGradient:
      'linear-gradient(180deg, #38bdf8 0%, #bae6fd 50%, #86efac 78%, #15803d 100%)',
    fallbackSvgDataUri: FALLBACK_DATA_URIS.bgSiang,
    surfaceTone: 'light',
    accentHex: '#0ea5e9',
    ridgeColors: ['#7dd3fc', '#38bdf8', '#0284c7'],
    crossfadeDurationMs: MILLIONAIRE_PRO_ATMOSPHERE_CROSSFADE_MS,
  },
  senja: {
    id: 'senja',
    label: 'Senja Mahameru',
    shortLabel: 'Senja',
    description: 'Cahaya emas jingga dramatis menjelang Puncak Mahameru 3.676 MDPL.',
    assetKey: 'bgSenja',
    imageFilter: 'saturate(1.06) contrast(1.03)',
    skyScrimGradient:
      'linear-gradient(180deg, rgba(49, 17, 74, 0.34) 0%, rgba(251, 146, 60, 0.08) 48%, rgba(15, 23, 42, 0.42) 100%)',
    fallbackGradient:
      'linear-gradient(180deg, #4c1d95 0%, #ea580c 52%, #fde68a 76%, #365314 100%)',
    fallbackSvgDataUri: FALLBACK_DATA_URIS.bgSenja,
    surfaceTone: 'warm-dark',
    accentHex: '#f59e0b',
    ridgeColors: ['#fdba74', '#fb923c', '#7c2d12'],
    crossfadeDurationMs: MILLIONAIRE_PRO_ATMOSPHERE_CROSSFADE_MS,
  },
};

export function getAtmospherePreset(id: AtmospherePresetId): AtmospherePresetSpec {
  return MILLIONAIRE_PRO_ATMOSPHERES[id];
}

/**
 * Resolves the active atmosphere preset based on expedition step progress (`0..N-1`)
 * or an explicit teacher/player override (`pagi` | `siang` | `senja`).
 */
export function resolveAtmosphereForProgress(
  stepIndex: number,
  totalSteps: number,
  override?: AtmospherePreference,
): AtmospherePresetId {
  if (override === 'pagi' || override === 'siang' || override === 'senja') {
    return override;
  }

  const safeTotal = Number.isFinite(totalSteps) ? Math.max(1, Math.floor(totalSteps)) : 1;
  if (safeTotal <= 1) {
    return 'pagi';
  }

  const safeStep = Number.isFinite(stepIndex)
    ? Math.min(safeTotal - 1, Math.max(0, Math.floor(stepIndex)))
    : 0;
  const progressRatio = safeStep / (safeTotal - 1);

  if (progressRatio < 0.4) {
    return 'pagi';
  }
  if (progressRatio < 0.75) {
    return 'siang';
  }
  return 'senja';
}

export function getAssetSrcWithFallback(
  key: MillionaireProAssetKey,
  failedKeys?: ReadonlySet<MillionaireProAssetKey> | readonly MillionaireProAssetKey[],
): string {
  const spec = MILLIONAIRE_PRO_ASSETS[key];
  if (!failedKeys) {
    return resolveMillionaireAssetUrl(spec.path);
  }

  const hasFailed = 'has' in failedKeys
    ? failedKeys.has(key)
    : failedKeys.includes(key);

  return hasFailed ? spec.fallbackDataUri : resolveMillionaireAssetUrl(spec.path);
}

const DEFAULT_PRELOAD_KEYS: readonly MillionaireProAssetKey[] = [
  'bgPagi',
  'bgSenja',
  'crestRed',
  'crestBlue',
  'logoPro',
  'mascotDuo',
  'trailMahameru',
];

/**
 * Preloads canonical assets safely in browser environments and resolves cleanly
 * without throwing in offline/headless/Node test environments.
 */
export async function preloadMillionaireProAssets(
  keys: readonly MillionaireProAssetKey[] = DEFAULT_PRELOAD_KEYS,
): Promise<AssetPreloadReport> {
  const uniqueKeys = Array.from(new Set(keys));

  if (typeof Image === 'undefined') {
    return {
      loaded: [],
      failed: [],
      allLoaded: true,
      skippedInHeadless: true,
    };
  }

  const results = await Promise.all(
    uniqueKeys.map(
      (key) =>
        new Promise<{ key: MillionaireProAssetKey; ok: boolean }>((resolve) => {
          const img = new Image();
          img.decoding = 'async';
          img.onload = () => resolve({ key, ok: true });
          img.onerror = () => resolve({ key, ok: false });
          img.src = resolveMillionaireAssetUrl(MILLIONAIRE_PRO_ASSETS[key].path);
        }),
    ),
  );

  const loaded: MillionaireProAssetKey[] = [];
  const failed: MillionaireProAssetKey[] = [];

  for (const item of results) {
    if (item.ok) {
      loaded.push(item.key);
    } else {
      failed.push(item.key);
    }
  }

  return {
    loaded,
    failed,
    allLoaded: failed.length === 0,
    skippedInHeadless: false,
  };
}
