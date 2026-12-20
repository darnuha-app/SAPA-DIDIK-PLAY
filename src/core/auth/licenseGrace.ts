import {
  normalizeTier,
  TIER_SHORT_LABELS,
  type SubscriptionTier,
} from '../config/tierLogic';

export const OFFLINE_GRACE_DAYS = 14;
export const OFFLINE_GRACE_MS = OFFLINE_GRACE_DAYS * 24 * 60 * 60 * 1000;
export const CLOCK_ROLLBACK_TOLERANCE_MS = 5 * 60 * 1000; // 5 minutes tolerance for minor clock drift
export const IFP_IDLE_TIMEOUT_MS = 2 * 60 * 60 * 1000; // 2 hours auto-logout idle
export const IFP_PIN_TTL_MS = 2 * 60 * 1000; // 2 minutes PIN/QR validity

export const LICENSE_CODE_REGEX = /^SPD-[A-Z0-9]{4}-[A-Z0-9]{4}$/;

export type UserRole = 'student' | 'general' | 'teacher' | 'root_admin';
export type ServerLicenseStatus = 'free' | 'active' | 'expired';

export interface SignedLicensePayload {
  user_id: string;
  email?: string | null;
  username?: string | null;
  teacher_name: string;
  school_name: string;
  active_class_name: string;
  role: UserRole;
  license_status: ServerLicenseStatus;
  /** Stage 1D Multi-Tier ('free' | 'plus' | 'pro' | 'platinum'); falls back cleanly for 1B payloads */
  license_tier?: SubscriptionTier;
  plan_code: string;
  expires_at: string | null;
  verified_at: string;
  grace_days: number;
  server_signature: string;
}

export type LicenseAccessState =
  | 'pro_active'
  | 'grace_expired'
  | 'clock_anomaly'
  | 'license_expired'
  | 'tampered'
  | 'free';

export interface LicenseEvaluation {
  state: LicenseAccessState;
  isProAllowed: boolean;
  effectiveTier: SubscriptionTier;
  daysUntilExpiry: number | null;
  graceDaysRemaining: number | null;
  message: string;
}

export function normalizeLicenseCode(raw: string): string {
  const cleaned = raw.toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (cleaned.startsWith('SPD') && cleaned.length === 11) {
    return `SPD-${cleaned.slice(3, 7)}-${cleaned.slice(7, 11)}`;
  }
  return raw.trim().toUpperCase();
}

export function isValidLicenseCodeFormat(raw: string): boolean {
  return LICENSE_CODE_REGEX.test(normalizeLicenseCode(raw));
}

function resolveActivePayloadTier(payload: SignedLicensePayload): SubscriptionTier {
  if (payload.license_tier) {
    const norm = normalizeTier(payload.license_tier);
    if (norm !== 'free') return norm;
  }
  if (payload.plan_code === 'plus') return 'plus';
  if (payload.plan_code === 'platinum') return 'platinum';
  return 'pro';
}

/**
 * Evaluates offline Multi-Tier license access strictly against:
 * 1) Server-signed payload presence & signature format
 * 2) Clock rollback / system clock manipulation guard (watermark + verified_at)
 * 3) Subscription expiry timestamp
 * 4) Configurable Offline Grace Period (default 14 days, clamped 1–30 days via Remote Config)
 */
export function evaluateOfflineLicenseAccess(params: {
  payload: SignedLicensePayload | null;
  integrityValid: boolean;
  lastSeenLocalMs: number | null;
  nowMs: number;
  isOnline: boolean;
  graceDaysOverride?: number;
}): LicenseEvaluation {
  const {
    payload,
    integrityValid,
    lastSeenLocalMs,
    nowMs,
    isOnline,
    graceDaysOverride,
  } = params;

  if (!payload) {
    return {
      state: 'free',
      isProAllowed: false,
      effectiveTier: 'free',
      daysUntilExpiry: null,
      graceDaysRemaining: null,
      message:
        'Akun saat ini berada pada paket Dasar (Free). Masukkan kode lisensi untuk membuka paket Plus, Pro, atau Platinum.',
    };
  }

  if (
    !integrityValid ||
    !payload.server_signature ||
    payload.server_signature.length < 32
  ) {
    return {
      state: 'tampered',
      isProAllowed: false,
      effectiveTier: 'free',
      daysUntilExpiry: null,
      graceDaysRemaining: null,
      message:
        'Data lisensi lokal tidak konsisten. Sambungkan ke internet sebentar untuk memverifikasi ulang lisensi Anda.',
    };
  }

  if (payload.license_status === 'free' || !payload.expires_at) {
    const adminTier: SubscriptionTier =
      payload.role === 'root_admin' ? 'platinum' : 'free';
    return {
      state: 'free',
      isProAllowed: payload.role === 'root_admin',
      effectiveTier: adminTier,
      daysUntilExpiry: null,
      graceDaysRemaining: null,
      message:
        payload.role === 'root_admin'
          ? 'Akun Root Admin aktif dengan akses penuh evaluasi lintas tier.'
          : 'Belum ada lisensi berbayar aktif pada akun ini (Paket Dasar / Free).',
    };
  }

  const verifiedAtMs = Date.parse(payload.verified_at);
  const expiresAtMs = Date.parse(payload.expires_at);

  if (Number.isNaN(verifiedAtMs) || Number.isNaN(expiresAtMs)) {
    return {
      state: 'tampered',
      isProAllowed: false,
      effectiveTier: 'free',
      daysUntilExpiry: null,
      graceDaysRemaining: null,
      message:
        'Tanda waktu lisensi tidak valid. Hubungkan perangkat ke internet untuk sinkronisasi ulang.',
    };
  }

  // Detect backward system clock manipulation when offline
  if (!isOnline) {
    const rolledBackBeforeVerify =
      nowMs < verifiedAtMs - CLOCK_ROLLBACK_TOLERANCE_MS;
    const rolledBackBeforeWatermark =
      lastSeenLocalMs !== null &&
      nowMs < lastSeenLocalMs - CLOCK_ROLLBACK_TOLERANCE_MS;

    if (rolledBackBeforeVerify || rolledBackBeforeWatermark) {
      return {
        state: 'clock_anomaly',
        isProAllowed: false,
        effectiveTier: 'free',
        daysUntilExpiry: null,
        graceDaysRemaining: 0,
        message:
          'Terdeteksi perbedaan jam perangkat (waktu mundur). Sambungkan internet sebentar untuk menyegarkan lisensi Anda.',
      };
    }
  }

  // Check license expiration date
  if (payload.license_status === 'expired' || expiresAtMs <= nowMs) {
    return {
      state: 'license_expired',
      isProAllowed: false,
      effectiveTier: 'free',
      daysUntilExpiry: 0,
      graceDaysRemaining: 0,
      message:
        'Masa aktif lisensi Anda telah berakhir. Masukkan kode lisensi baru untuk memperpanjang.',
    };
  }

  const configuredGraceDays = Math.min(
    30,
    Math.max(
      1,
      Math.round(graceDaysOverride ?? payload.grace_days ?? OFFLINE_GRACE_DAYS),
    ),
  );
  const graceLimitMs = configuredGraceDays * 24 * 60 * 60 * 1000;
  const elapsedSinceVerify = Math.max(0, nowMs - verifiedAtMs);
  const graceRemainingMs = Math.max(0, graceLimitMs - elapsedSinceVerify);
  const graceDaysRemaining = Math.ceil(graceRemainingMs / (24 * 60 * 60 * 1000));
  const daysUntilExpiry = Math.max(
    1,
    Math.ceil((expiresAtMs - nowMs) / (24 * 60 * 60 * 1000)),
  );

  // Enforce Offline Grace Period (default 14 days, configurable 1-30 days via Remote Config)
  if (!isOnline && elapsedSinceVerify > graceLimitMs) {
    return {
      state: 'grace_expired',
      isProAllowed: false,
      effectiveTier: 'free',
      daysUntilExpiry,
      graceDaysRemaining: 0,
      message: `Perangkat telah offline lebih dari ${configuredGraceDays} hari sejak verifikasi terakhir. Sambungkan ke internet sebentar untuk menyegarkan lisensi Anda.`,
    };
  }

  const activeTier = resolveActivePayloadTier(payload);
  const tierLabel = TIER_SHORT_LABELS[activeTier];

  return {
    state: 'pro_active',
    isProAllowed: true,
    effectiveTier: activeTier,
    daysUntilExpiry,
    graceDaysRemaining,
    message: isOnline
      ? `Lisensi ${tierLabel} aktif (${daysUntilExpiry} hari tersisa).`
      : `Lisensi ${tierLabel} aktif offline (masa tenggang sinkronisasi ${graceDaysRemaining} hari lagi).`,
  };
}

export function isIdleExpired(
  lastActivityMs: number,
  nowMs: number,
  timeoutMs: number = IFP_IDLE_TIMEOUT_MS,
): boolean {
  return nowMs - lastActivityMs >= timeoutMs;
}
