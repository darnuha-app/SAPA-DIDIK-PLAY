import {
  EDUCATION_LEVELS,
  normalizeTier,
  type EducationLevel,
  type GameCatalogOverride,
  type SubscriptionTier,
} from './tierLogic';
import type {EducationPhase} from '../storage/schema';

export const MIN_OFFLINE_GRACE_DAYS = 1;
export const MAX_OFFLINE_GRACE_DAYS = 30;
export const DEFAULT_OFFLINE_GRACE_DAYS = 14;

export const MIN_IFP_IDLE_MINUTES = 15;
export const MAX_IFP_IDLE_MINUTES = 480;
export const DEFAULT_IFP_IDLE_MINUTES = 120;

export const MAX_BRANDING_LOGO_BYTES = 200 * 1024; // 200 KB max for lightweight offline caching

export type AnnouncementTone = 'info' | 'success' | 'warning';
export type BrandLogoType = 'emoji' | 'svg' | 'url';

export interface AppRemoteConfig {
  appName: string;
  tagline: string;
  welcomeText: string;
  logoType: BrandLogoType;
  logoValue: string;
  announcementEnabled: boolean;
  announcementTitle: string;
  announcementMessage: string;
  announcementTone: AnnouncementTone;
  /** Default false: hide 4-card showcase summary strip until enabled by Root Admin. */
  showcaseStatsStripEnabled: boolean;
  /** Default false: hide category & PAUD-SMA filter toolbar until enabled by Root Admin. */
  showcaseFiltersEnabled: boolean;
  /** Default true: show developer credit & WhatsApp footnote in public showcase footer (toggleable by Root Admin). */
  showcaseFootnoteEnabled: boolean;
  whatsappCsUrl: string;
  communityGroupUrl: string;
  checkoutUrl: string;
  /** Optional Root Admin override for Blok B (Locked System Contract). Empty string = use Blueprint 3.1 default. */
  promptBlockBOverride: string;
  offlineGraceDays: number;
  ifpIdleTimeoutMinutes: number;
  gameOverrides: Record<string, GameCatalogOverride>;
  updatedAt: string | null;
}

export const DEFAULT_REMOTE_CONFIG: AppRemoteConfig = {
  appName: 'SapaDidik Play',
  tagline: 'Siapkan Soal & Mulai Mengajar Interaktif',
  welcomeText:
    'Susun paket soal dari HP atau laptop Anda, lalu tampilkan ke layar sentuh kelas untuk belajar bersama siswa—tetap lancar meski tanpa internet.',
  logoType: 'emoji',
  logoValue: '🎓',
  announcementEnabled: false,
  announcementTitle: '',
  announcementMessage: '',
  announcementTone: 'info',
  showcaseStatsStripEnabled: false,
  showcaseFiltersEnabled: false,
  showcaseFootnoteEnabled: true,
  whatsappCsUrl: '',
  communityGroupUrl: '',
  checkoutUrl: '',
  promptBlockBOverride: '',
  offlineGraceDays: DEFAULT_OFFLINE_GRACE_DAYS,
  ifpIdleTimeoutMinutes: DEFAULT_IFP_IDLE_MINUTES,
  gameOverrides: {},
  updatedAt: null,
};

/**
 * Validates security guardrail parameters (strictly mirrored on PostgreSQL RPC).
 * Rejects extreme values so Admin cannot accidentally lock out teachers or break anti-sharing.
 */
export function validateSecurityGuardrails(params: {
  offlineGraceDays: number;
  ifpIdleTimeoutMinutes: number;
}): {valid: boolean; errors: string[]} {
  const errors: string[] = [];
  const grace = Number(params.offlineGraceDays);
  const idle = Number(params.ifpIdleTimeoutMinutes);

  if (
    !Number.isInteger(grace) ||
    grace < MIN_OFFLINE_GRACE_DAYS ||
    grace > MAX_OFFLINE_GRACE_DAYS
  ) {
    errors.push(
      `Durasi Offline Grace Period harus bilangan bulat antara ${MIN_OFFLINE_GRACE_DAYS} hingga ${MAX_OFFLINE_GRACE_DAYS} hari.`,
    );
  }

  if (
    !Number.isInteger(idle) ||
    idle < MIN_IFP_IDLE_MINUTES ||
    idle > MAX_IFP_IDLE_MINUTES
  ) {
    errors.push(
      `Durasi Auto-Logout Idle IFP harus bilangan bulat antara ${MIN_IFP_IDLE_MINUTES} hingga ${MAX_IFP_IDLE_MINUTES} menit.`,
    );
  }

  return {valid: errors.length === 0, errors};
}

export function clampGraceDays(raw: unknown): number {
  const n = Math.round(Number(raw));
  if (!Number.isFinite(n)) return DEFAULT_OFFLINE_GRACE_DAYS;
  return Math.min(MAX_OFFLINE_GRACE_DAYS, Math.max(MIN_OFFLINE_GRACE_DAYS, n));
}

export function clampIfpIdleMinutes(raw: unknown): number {
  const n = Math.round(Number(raw));
  if (!Number.isFinite(n)) return DEFAULT_IFP_IDLE_MINUTES;
  return Math.min(MAX_IFP_IDLE_MINUTES, Math.max(MIN_IFP_IDLE_MINUTES, n));
}

/**
 * Sanitizes external or local links to block javascript:/data:/vbscript: schemes.
 * Allows https://, http://, or local /assets/ paths; returns empty string for invalid/unsafe inputs.
 */
export function sanitizeSafeUrl(raw: unknown): string {
  const trimmed = typeof raw === 'string' ? raw.trim() : '';
  if (!trimmed) return '';
  if (trimmed.startsWith('/assets/')) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return '';
  } catch {
    return '';
  }
}

export const GATEWAY_UI_OVERRIDES_KEY = '__gateway_ui__' as const;

function sanitizeGameOverrides(
  raw: unknown,
): Record<string, GameCatalogOverride> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return {};
  }

  const validPhases: EducationPhase[] = ['A', 'B', 'C', 'D', 'E', 'F'];
  const result: Record<string, GameCatalogOverride> = {};

  for (const [gameId, value] of Object.entries(
    raw as Record<string, unknown>,
  )) {
    if (
      !gameId.trim() ||
      gameId === GATEWAY_UI_OVERRIDES_KEY ||
      !value ||
      typeof value !== 'object'
    ) {
      continue;
    }
    const obj = value as Record<string, unknown>;
    const status =
      obj.status === 'active' ||
      obj.status === 'coming_soon' ||
      obj.status === 'maintenance'
        ? obj.status
        : undefined;

    const iconType =
      obj.iconType === 'emoji' ||
      obj.iconType === 'svg' ||
      obj.iconType === 'url'
        ? obj.iconType
        : undefined;

    const iconValueRaw =
      typeof obj.iconValue === 'string' ? obj.iconValue.trim() : undefined;
    const iconValue =
      iconType === 'url'
        ? sanitizeSafeUrl(iconValueRaw)
        : iconValueRaw;

    const supportedPhases = Array.isArray(obj.supportedPhases)
      ? (obj.supportedPhases.filter((p) =>
          validPhases.includes(p as EducationPhase),
        ) as EducationPhase[])
      : undefined;

    const educationLevels = Array.isArray(obj.educationLevels)
      ? Array.from(
          new Set(
            obj.educationLevels.filter((lvl) =>
              EDUCATION_LEVELS.includes(lvl as EducationLevel),
            ) as EducationLevel[],
          ),
        )
      : undefined;

    const minTier: SubscriptionTier | undefined =
      typeof obj.minTier === 'string' ? normalizeTier(obj.minTier) : undefined;

    const publishedAtRaw =
      typeof obj.publishedAt === 'string' ? obj.publishedAt.trim() : '';
    const publishedAt =
      publishedAtRaw &&
      publishedAtRaw.length <= 40 &&
      !Number.isNaN(Date.parse(publishedAtRaw))
        ? publishedAtRaw
        : undefined;

    result[gameId] = {
      title: typeof obj.title === 'string' ? obj.title.trim() : undefined,
      description:
        typeof obj.description === 'string'
          ? obj.description.trim()
          : undefined,
      iconType,
      iconValue,
      supportedPhases:
        supportedPhases && supportedPhases.length > 0
          ? supportedPhases
          : undefined,
      educationLevels:
        educationLevels && educationLevels.length > 0
          ? educationLevels
          : undefined,
      displayOrder:
        typeof obj.displayOrder === 'number' &&
        Number.isFinite(obj.displayOrder)
          ? Math.round(obj.displayOrder)
          : undefined,
      status,
      minTier,
      isNew: typeof obj.isNew === 'boolean' ? obj.isNew : undefined,
      publishedAt,
    };
  }

  return result;
}

/**
 * Merges a raw server snake_case row OR cached camelCase object safely with DEFAULT_REMOTE_CONFIG.
 * Guarantees first-time offline users NEVER see blank branding or crash on partial payloads.
 */
export function mergeRemoteConfigWithDefaults(
  raw: Record<string, unknown> | null | undefined,
): AppRemoteConfig {
  if (!raw || typeof raw !== 'object') {
    return {...DEFAULT_REMOTE_CONFIG};
  }

  const logoTypeRaw = raw.logoType ?? raw.logo_type;
  const logoType: BrandLogoType =
    logoTypeRaw === 'svg' || logoTypeRaw === 'url' || logoTypeRaw === 'emoji'
      ? logoTypeRaw
      : DEFAULT_REMOTE_CONFIG.logoType;

  const rawLogoVal = String(raw.logoValue ?? raw.logo_value ?? '').trim();
  const logoValue =
    logoType === 'url'
      ? sanitizeSafeUrl(rawLogoVal) || DEFAULT_REMOTE_CONFIG.logoValue
      : rawLogoVal || DEFAULT_REMOTE_CONFIG.logoValue;

  const toneRaw = raw.announcementTone ?? raw.announcement_tone;
  const announcementTone: AnnouncementTone =
    toneRaw === 'success' || toneRaw === 'warning' || toneRaw === 'info'
      ? toneRaw
      : 'info';

  const rawGameOverridesObj =
    raw.gameOverrides && typeof raw.gameOverrides === 'object'
      ? (raw.gameOverrides as Record<string, unknown>)
      : raw.game_overrides && typeof raw.game_overrides === 'object'
        ? (raw.game_overrides as Record<string, unknown>)
        : {};
  const rawGatewayUi =
    rawGameOverridesObj[GATEWAY_UI_OVERRIDES_KEY] &&
    typeof rawGameOverridesObj[GATEWAY_UI_OVERRIDES_KEY] === 'object'
      ? (rawGameOverridesObj[GATEWAY_UI_OVERRIDES_KEY] as Record<
          string,
          unknown
        >)
      : {};

  const showcaseStatsStripEnabled = Boolean(
    raw.showcaseStatsStripEnabled ??
      raw.showcase_stats_strip_enabled ??
      rawGatewayUi.showcaseStatsStripEnabled ??
      false,
  );
  const showcaseFiltersEnabled = Boolean(
    raw.showcaseFiltersEnabled ??
      raw.showcase_filters_enabled ??
      rawGatewayUi.showcaseFiltersEnabled ??
      false,
  );
  const showcaseFootnoteEnabled = Boolean(
    raw.showcaseFootnoteEnabled ??
      raw.showcase_footnote_enabled ??
      rawGatewayUi.showcaseFootnoteEnabled ??
      DEFAULT_REMOTE_CONFIG.showcaseFootnoteEnabled,
  );

  return {
    appName:
      String(raw.appName ?? raw.app_name ?? '').trim() ||
      DEFAULT_REMOTE_CONFIG.appName,
    tagline:
      String(raw.tagline ?? '').trim() || DEFAULT_REMOTE_CONFIG.tagline,
    welcomeText:
      String(raw.welcomeText ?? raw.welcome_text ?? '').trim() ||
      DEFAULT_REMOTE_CONFIG.welcomeText,
    logoType: logoType === 'url' && !sanitizeSafeUrl(rawLogoVal) ? 'emoji' : logoType,
    logoValue,
    announcementEnabled: Boolean(
      raw.announcementEnabled ?? raw.announcement_enabled ?? false,
    ),
    announcementTitle: String(
      raw.announcementTitle ?? raw.announcement_title ?? '',
    ).trim(),
    announcementMessage: String(
      raw.announcementMessage ?? raw.announcement_message ?? '',
    ).trim(),
    announcementTone,
    showcaseStatsStripEnabled,
    showcaseFiltersEnabled,
    showcaseFootnoteEnabled,
    whatsappCsUrl: sanitizeSafeUrl(
      raw.whatsappCsUrl ?? raw.whatsapp_cs_url ?? '',
    ),
    communityGroupUrl: sanitizeSafeUrl(
      raw.communityGroupUrl ?? raw.community_group_url ?? '',
    ),
    checkoutUrl: sanitizeSafeUrl(raw.checkoutUrl ?? raw.checkout_url ?? ''),
    promptBlockBOverride: String(
      raw.promptBlockBOverride ?? raw.prompt_block_b_override ?? '',
    ),
    offlineGraceDays: clampGraceDays(
      raw.offlineGraceDays ?? raw.offline_grace_days ?? DEFAULT_OFFLINE_GRACE_DAYS,
    ),
    ifpIdleTimeoutMinutes: clampIfpIdleMinutes(
      raw.ifpIdleTimeoutMinutes ??
        raw.ifp_idle_timeout_minutes ??
        DEFAULT_IFP_IDLE_MINUTES,
    ),
    gameOverrides: sanitizeGameOverrides(
      raw.gameOverrides ?? raw.game_overrides ?? {},
    ),
    updatedAt:
      typeof (raw.updatedAt ?? raw.updated_at) === 'string'
        ? String(raw.updatedAt ?? raw.updated_at)
        : null,
  };
}

export function serializeRemoteConfigForRpc(
  config: AppRemoteConfig,
): Record<string, unknown> {
  const showStrip = Boolean(config.showcaseStatsStripEnabled);
  const showFilters = Boolean(config.showcaseFiltersEnabled);
  const showFootnote =
    typeof config.showcaseFootnoteEnabled === 'boolean'
      ? config.showcaseFootnoteEnabled
      : DEFAULT_REMOTE_CONFIG.showcaseFootnoteEnabled;
  const serializedOverrides: Record<string, unknown> = {
    ...config.gameOverrides,
  };
  if (showStrip || showFilters || !showFootnote) {
    serializedOverrides[GATEWAY_UI_OVERRIDES_KEY] = {
      showcaseStatsStripEnabled: showStrip,
      showcaseFiltersEnabled: showFilters,
      showcaseFootnoteEnabled: showFootnote,
    };
  } else {
    delete serializedOverrides[GATEWAY_UI_OVERRIDES_KEY];
  }

  return {
    app_name: config.appName.trim() || DEFAULT_REMOTE_CONFIG.appName,
    tagline: config.tagline.trim(),
    welcome_text: config.welcomeText.trim(),
    logo_type: config.logoType,
    logo_value:
      config.logoType === 'url'
        ? sanitizeSafeUrl(config.logoValue)
        : config.logoValue.trim() || '🎓',
    announcement_enabled: Boolean(config.announcementEnabled),
    announcement_title: config.announcementTitle.trim(),
    announcement_message: config.announcementMessage.trim(),
    announcement_tone: config.announcementTone,
    showcase_stats_strip_enabled: showStrip,
    showcase_filters_enabled: showFilters,
    showcase_footnote_enabled: showFootnote,
    whatsapp_cs_url: sanitizeSafeUrl(config.whatsappCsUrl),
    community_group_url: sanitizeSafeUrl(config.communityGroupUrl),
    checkout_url: sanitizeSafeUrl(config.checkoutUrl),
    prompt_block_b_override: config.promptBlockBOverride,
    offline_grace_days: Math.round(config.offlineGraceDays),
    ifp_idle_timeout_minutes: Math.round(config.ifpIdleTimeoutMinutes),
    game_overrides: serializedOverrides,
  };
}

export function validateBrandingLogoFile(file: {
  name: string;
  size: number;
  type: string;
}): {valid: boolean; reason?: string} {
  if (file.size <= 0) {
    return {valid: false, reason: 'File logo kosong.'};
  }
  if (file.size > MAX_BRANDING_LOGO_BYTES) {
    return {
      valid: false,
      reason: `Ukuran logo maksimal 200 KB agar ringan di-cache offline (file Anda ${Math.ceil(file.size / 1024)} KB).`,
    };
  }
  const lowerType = (file.type || '').toLowerCase();
  const lowerName = (file.name || '').toLowerCase();
  const allowed =
    lowerType === 'image/png' ||
    lowerType === 'image/svg+xml' ||
    lowerType === 'image/webp' ||
    lowerName.endsWith('.png') ||
    lowerName.endsWith('.svg') ||
    lowerName.endsWith('.webp');

  if (!allowed) {
    return {
      valid: false,
      reason: 'Format logo yang didukung hanya PNG, SVG, atau WebP ringan.',
    };
  }
  return {valid: true};
}
