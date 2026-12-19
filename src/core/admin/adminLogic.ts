import type {SubscriptionTier} from '../config/tierLogic';

export type PaidLicenseTier = Exclude<SubscriptionTier, 'free'>;
export type LicensePlanType = 'trial' | 'semester' | 'annual' | 'custom';
export type LicenseCodeStatus = 'unused' | 'claimed' | 'revoked';

export interface AdminLicenseCodeRecord {
  id: string;
  code: string;
  license_tier: PaidLicenseTier;
  plan_type: LicensePlanType;
  plan_label: string;
  duration_days: number;
  status: LicenseCodeStatus;
  batch_label: string | null;
  claimed_by: string | null;
  claimed_by_email: string | null;
  claimed_by_name: string | null;
  claimed_at: string | null;
  created_at: string;
}

export interface StorageMeterSnapshot {
  usedBytes: number;
  quotaBytes: number;
  usedMB: number;
  quotaMB: number;
  percent: number;
  status: 'nominal' | 'warning' | 'critical';
}

const LICENSE_CHARSET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function randomSegment(length: number, rng: () => number = Math.random): string {
  let out = '';
  for (let i = 0; i < length; i += 1) {
    const idx = Math.floor(rng() * LICENSE_CHARSET.length);
    out += LICENSE_CHARSET[idx % LICENSE_CHARSET.length];
  }
  return out;
}

/**
 * Generates deterministic-format unique license codes (SPD-XXXX-XXXX)
 * using unambiguous characters (no O/0/I/1).
 */
export function generateLicenseCodeBatch(params: {
  count: number;
  existingCodes?: Iterable<string>;
  rng?: () => number;
}): string[] {
  const safeCount = Math.max(1, Math.min(200, Math.floor(params.count || 1)));
  const seen = new Set<string>(params.existingCodes ?? []);
  const generated: string[] = [];
  const rng = params.rng ?? Math.random;

  let guard = 0;
  while (generated.length < safeCount && guard < safeCount * 30) {
    guard += 1;
    const candidate = `SPD-${randomSegment(4, rng)}-${randomSegment(4, rng)}`;
    if (!seen.has(candidate)) {
      seen.add(candidate);
      generated.push(candidate);
    }
  }

  return generated;
}

/**
 * Formats generated license codes cleanly for WhatsApp message delivery.
 */
export function formatCodesForWhatsApp(
  codes: Pick<
    AdminLicenseCodeRecord,
    'code' | 'license_tier' | 'plan_label' | 'duration_days'
  >[],
): string {
  if (codes.length === 0) return '';
  const header = 'Kode Lisensi SapaDidik Play:';
  const lines = codes.map(
    (item, index) =>
      `${index + 1}. ${item.code} (${item.license_tier.toUpperCase()} · ${item.duration_days} hari)`,
  );
  return [header, ...lines].join('\n');
}

/**
 * Neutralizes spreadsheet formula injection (=, +, -, @, tab, CR) and quotes RFC 4180 CSV cells.
 */
export function escapeCsvCell(raw: string | number | null | undefined): string {
  const str = String(raw ?? '');
  const formulaSafe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  if (/[",\n\r]/.test(formulaSafe)) {
    return `"${formulaSafe.replace(/"/g, '""')}"`;
  }
  return formulaSafe;
}

/**
 * Builds Mayar / Lynk.id compatible CSV for batch license code uploads.
 */
export function buildLicenseCodesCsv(
  codes: Pick<
    AdminLicenseCodeRecord,
    | 'code'
    | 'license_tier'
    | 'plan_type'
    | 'plan_label'
    | 'duration_days'
    | 'status'
    | 'batch_label'
  >[],
): string {
  const headers = [
    'code',
    'tier',
    'plan_type',
    'plan_label',
    'duration_days',
    'status',
    'batch_label',
  ];
  const rows = codes.map((row) =>
    [
      escapeCsvCell(row.code),
      escapeCsvCell(row.license_tier),
      escapeCsvCell(row.plan_type),
      escapeCsvCell(row.plan_label),
      escapeCsvCell(row.duration_days),
      escapeCsvCell(row.status),
      escapeCsvCell(row.batch_label ?? ''),
    ].join(','),
  );
  return [headers.join(','), ...rows].join('\n');
}

/**
 * Computes audio storage usage metrics vs Supabase Free Tier 1 GB (1024 MB) quota.
 */
export function computeStorageMeter(
  usedBytes: number,
  quotaBytes = 1073741824,
): StorageMeterSnapshot {
  const safeUsed = Math.max(0, Number.isFinite(usedBytes) ? usedBytes : 0);
  const safeQuota = Math.max(1, Number.isFinite(quotaBytes) ? quotaBytes : 1073741824);
  const usedMB = Math.round((safeUsed / (1024 * 1024)) * 100) / 100;
  const quotaMB = Math.round((safeQuota / (1024 * 1024)) * 100) / 100;
  const percent = Math.min(100, Math.round((safeUsed / safeQuota) * 1000) / 10);

  let status: StorageMeterSnapshot['status'] = 'nominal';
  if (percent >= 85) {
    status = 'critical';
  } else if (percent >= 65) {
    status = 'warning';
  }

  return {
    usedBytes: safeUsed,
    quotaBytes: safeQuota,
    usedMB,
    quotaMB,
    percent,
    status,
  };
}

export function getPresetDurationDays(planType: LicensePlanType): number {
  switch (planType) {
    case 'trial':
      return 14;
    case 'semester':
      return 180;
    case 'annual':
      return 365;
    case 'custom':
    default:
      return 30;
  }
}
