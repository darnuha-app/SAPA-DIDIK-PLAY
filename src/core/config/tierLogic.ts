import type {GamePluginDefinition} from '../registry/types';
import type {EducationPhase} from '../storage/schema';

export const SUBSCRIPTION_TIERS = ['free', 'plus', 'pro', 'platinum'] as const;

export type SubscriptionTier = (typeof SUBSCRIPTION_TIERS)[number];

export const PAID_SUBSCRIPTION_TIERS = ['plus', 'pro', 'platinum'] as const;

export type PaidSubscriptionTier = (typeof PAID_SUBSCRIPTION_TIERS)[number];

export const TIER_RANK: Record<SubscriptionTier, number> = {
  free: 0,
  plus: 1,
  pro: 2,
  platinum: 3,
};

export const TIER_LABELS: Record<SubscriptionTier, string> = {
  free: 'Dasar (Free)',
  plus: 'Plus',
  pro: 'Pro',
  platinum: 'Platinum',
};

export const TIER_SHORT_LABELS: Record<SubscriptionTier, string> = {
  free: 'FREE',
  plus: 'PLUS',
  pro: 'PRO',
  platinum: 'PLATINUM',
};

export type GameAvailabilityStatus = 'active' | 'coming_soon' | 'maintenance';

export const GAME_STATUS_LABELS: Record<GameAvailabilityStatus, string> = {
  active: 'Aktif',
  coming_soon: 'Segera Hadir',
  maintenance: 'Pemeliharaan (Sembunyi)',
};

export const EDUCATION_LEVELS = ['paud', 'sd', 'smp', 'sma'] as const;

export type EducationLevel = (typeof EDUCATION_LEVELS)[number];

export const EDUCATION_LEVEL_LABELS: Record<EducationLevel, string> = {
  paud: 'PAUD',
  sd: 'SD',
  smp: 'SMP',
  sma: 'SMA',
};

/**
 * Derives default education levels from Curriculum Merdeka phases (A-C -> SD, D -> SMP, E-F -> SMA).
 * PAUD is intentionally opt-in via Root Admin override so reading/formula-heavy games do not leak into PAUD.
 */
export function deriveDefaultEducationLevels(
  phases: readonly EducationPhase[],
): EducationLevel[] {
  const levels: EducationLevel[] = [];
  if (phases.includes('A') || phases.includes('B') || phases.includes('C')) {
    levels.push('sd');
  }
  if (phases.includes('D')) {
    levels.push('smp');
  }
  if (phases.includes('E') || phases.includes('F')) {
    levels.push('sma');
  }
  return levels.length > 0 ? levels : ['sd'];
}

export interface GameCatalogOverride {
  title?: string;
  description?: string;
  iconType?: 'emoji' | 'svg' | 'url';
  iconValue?: string;
  supportedPhases?: EducationPhase[];
  educationLevels?: EducationLevel[];
  displayOrder?: number;
  status?: GameAvailabilityStatus;
  minTier?: SubscriptionTier;
  isNew?: boolean;
  publishedAt?: string;
}

export interface ResolvedGameCatalogItem {
  plugin: GamePluginDefinition;
  title: string;
  description: string;
  iconType: 'emoji' | 'svg' | 'url';
  iconValue: string;
  supportedPhases: EducationPhase[];
  educationLevels: EducationLevel[];
  displayOrder: number;
  status: GameAvailabilityStatus;
  minTier: SubscriptionTier;
  isNew: boolean;
  publishedAt: string | null;
  isTierLocked: boolean;
  isVisibleToTeacher: boolean;
  canLaunch: boolean;
  lockReason: string | null;
}

export function normalizeTier(raw: unknown): SubscriptionTier {
  if (raw === 'plus' || raw === 'pro' || raw === 'platinum' || raw === 'free') {
    return raw;
  }
  return 'free';
}

export function getTierRank(tier: SubscriptionTier): number {
  return TIER_RANK[tier];
}

/**
 * Checks whether an account's current tier meets or exceeds the required tier.
 * Hierarchy: free (0) < plus (1) < pro (2) < platinum (3).
 */
export function hasTierAccess(
  userTier: SubscriptionTier,
  requiredTier: SubscriptionTier,
): boolean {
  return TIER_RANK[userTier] >= TIER_RANK[requiredTier];
}

/**
 * Pure mirror of the server-side redeem_license_code upgrade/downgrade rule:
 * - Allows upgrading mid-subscription (e.g., plus -> pro or pro -> platinum).
 * - Blocks accidental downgrade when an active higher tier is still valid (e.g., active platinum redeeming plus).
 */
export function evaluateLicenseTierRedeem(params: {
  currentTier: SubscriptionTier;
  isCurrentLicenseActive: boolean;
  codeTier: PaidSubscriptionTier;
}): {
  allowed: boolean;
  outcome: 'activate' | 'extend' | 'upgrade' | 'blocked_downgrade';
  resultingTier: SubscriptionTier;
  message: string;
} {
  const effectiveCurrent: SubscriptionTier = params.isCurrentLicenseActive
    ? params.currentTier
    : 'free';

  const currRank = TIER_RANK[effectiveCurrent];
  const codeRank = TIER_RANK[params.codeTier];

  if (currRank > codeRank) {
    return {
      allowed: false,
      outcome: 'blocked_downgrade',
      resultingTier: effectiveCurrent,
      message: `Akun Anda masih aktif di paket ${TIER_SHORT_LABELS[effectiveCurrent]}. Kode paket ${TIER_SHORT_LABELS[params.codeTier]} ditolak agar tier Anda tidak turun secara tidak sengaja.`,
    };
  }

  if (currRank === 0) {
    return {
      allowed: true,
      outcome: 'activate',
      resultingTier: params.codeTier,
      message: `Mengaktifkan paket ${TIER_SHORT_LABELS[params.codeTier]}.`,
    };
  }

  if (codeRank > currRank) {
    return {
      allowed: true,
      outcome: 'upgrade',
      resultingTier: params.codeTier,
      message: `Upgrade paket dari ${TIER_SHORT_LABELS[effectiveCurrent]} ke ${TIER_SHORT_LABELS[params.codeTier]}.`,
    };
  }

  return {
    allowed: true,
    outcome: 'extend',
    resultingTier: params.codeTier,
    message: `Memperpanjang masa aktif paket ${TIER_SHORT_LABELS[params.codeTier]}.`,
  };
}

/**
 * Merges a declarative Plugin Registry entry with optional Remote Config overrides
 * and computes Multi-Tier + status visibility cleanly for Teacher/IFP hubs.
 */
export function resolveGameCatalogItem(params: {
  plugin: GamePluginDefinition;
  override?: GameCatalogOverride | null;
  userTier: SubscriptionTier;
  isRootAdmin?: boolean;
  isPackCompatible: boolean;
  fallbackOrder: number;
}): ResolvedGameCatalogItem {
  const {plugin, override, userTier, isRootAdmin = false, isPackCompatible} =
    params;

  const title = override?.title?.trim() || plugin.name;
  const description = override?.description?.trim() || plugin.description;
  const iconType = override?.iconType ?? (plugin.iconSvgId ? 'svg' : 'emoji');
  const iconValue =
    override?.iconValue?.trim() ||
    plugin.iconSvgId ||
    plugin.iconEmoji ||
    '🎮';
  const supportedPhases =
    override?.supportedPhases && override.supportedPhases.length > 0
      ? override.supportedPhases
      : plugin.supportedPhases;
  const educationLevels =
    override?.educationLevels && override.educationLevels.length > 0
      ? override.educationLevels
      : plugin.educationLevels && plugin.educationLevels.length > 0
        ? plugin.educationLevels
        : deriveDefaultEducationLevels(supportedPhases);
  const displayOrder =
    typeof override?.displayOrder === 'number' &&
    Number.isFinite(override.displayOrder)
      ? override.displayOrder
      : plugin.displayOrder ?? params.fallbackOrder;
  const status: GameAvailabilityStatus = override?.status ?? 'active';
  const minTier: SubscriptionTier = normalizeTier(
    override?.minTier ?? plugin.minTier ?? 'free',
  );

  // Maintenance games are hidden from regular teachers & IFP screens
  const isVisibleToTeacher = isRootAdmin || status !== 'maintenance';
  const isTierLocked = !isRootAdmin && !hasTierAccess(userTier, minTier);

  let lockReason: string | null = null;
  if (status === 'maintenance') {
    lockReason = 'Sedang dalam pemeliharaan oleh tim SapaDidik.';
  } else if (status === 'coming_soon') {
    lockReason = 'Segera hadir — modul permainan sedang disiapkan.';
  } else if (isTierLocked) {
    lockReason = `Terkunci · Membutuhkan paket ${TIER_LABELS[minTier]} atau lebih tinggi.`;
  }

  const canLaunch =
    status === 'active' && !isTierLocked && isPackCompatible;

  const isNew = Boolean(override?.isNew);
  const publishedAt =
    typeof override?.publishedAt === 'string' && override.publishedAt.trim()
      ? override.publishedAt.trim()
      : null;

  return {
    plugin: {
      ...plugin,
      name: title,
      description,
      supportedPhases,
      minTier,
      displayOrder,
    },
    title,
    description,
    iconType,
    iconValue,
    supportedPhases,
    educationLevels,
    displayOrder,
    status,
    minTier,
    isNew,
    publishedAt,
    isTierLocked,
    isVisibleToTeacher,
    canLaunch,
    lockReason,
  };
}
