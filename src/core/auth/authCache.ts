import {getCacheEntry, setCacheEntry} from '../storage/indexedDb';
import {CACHE_KEYS} from '../storage/schema';
import type {SignedLicensePayload} from './licenseGrace';

const DEVICE_FINGERPRINT_KEY = 'personal_device_fingerprint_v1';

export interface StoredAuthCacheSlot {
  payload: SignedLicensePayload;
  integrityDigest: string;
  lastSeenLocalMs: number;
  cachedAtMs: number;
}

export interface LoadedAuthCacheSlot {
  payload: SignedLicensePayload | null;
  integrityValid: boolean;
  lastSeenLocalMs: number | null;
}

function canonicalPayloadString(payload: SignedLicensePayload): string {
  return [
    payload.user_id,
    payload.role,
    payload.license_status,
    payload.plan_code,
    payload.expires_at ?? '',
    payload.verified_at,
    String(payload.grace_days),
    payload.server_signature,
  ].join('|');
}

async function computeLocalIntegrityDigest(
  payload: SignedLicensePayload,
): Promise<string> {
  const input = `sdp-auth-cache-v1::${canonicalPayloadString(payload)}`;
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    try {
      const encoded = new TextEncoder().encode(input);
      const digest = await crypto.subtle.digest('SHA-256', encoded);
      return Array.from(new Uint8Array(digest))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
    } catch {
      // Fallback below if SubtleCrypto is unavailable in non-secure context
    }
  }
  // Deterministic lightweight fallback hash (never replaces server HMAC signature)
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  return `${(h1 >>> 0).toString(16).padStart(8, '0')}${(h2 >>> 0).toString(16).padStart(8, '0')}`;
}

/**
 * Persists a server-signed license payload into the existing Tahap 1A IndexedDB
 * `session_license_cache` store under `license_offline_slot` (auth_cache facade)
 * together with a monotonic local clock watermark and integrity digest.
 */
export async function saveSignedLicenseToAuthCache(
  payload: SignedLicensePayload,
): Promise<void> {
  const now = Date.now();
  const integrityDigest = await computeLocalIntegrityDigest(payload);
  const existing = await getCacheEntry<StoredAuthCacheSlot>(
    CACHE_KEYS.LICENSE_OFFLINE_SLOT,
  );
  const monotonicWatermark = Math.max(
    now,
    existing?.lastSeenLocalMs ?? 0,
    Date.parse(payload.verified_at) || 0,
  );

  const slot: StoredAuthCacheSlot = {
    payload,
    integrityDigest,
    lastSeenLocalMs: monotonicWatermark,
    cachedAtMs: now,
  };

  await setCacheEntry(
    CACHE_KEYS.LICENSE_OFFLINE_SLOT,
    slot,
    payload.expires_at ? Date.parse(payload.expires_at) : null,
  );
}

/**
 * Loads the cached signed license payload, verifies local integrity digest,
 * and advances the monotonic local watermark whenever the clock moves forward.
 */
export async function loadSignedLicenseFromAuthCache(): Promise<LoadedAuthCacheSlot> {
  try {
    const slot = await getCacheEntry<StoredAuthCacheSlot>(
      CACHE_KEYS.LICENSE_OFFLINE_SLOT,
    );
    if (!slot || !slot.payload) {
      return {payload: null, integrityValid: true, lastSeenLocalMs: null};
    }

    const expectedDigest = await computeLocalIntegrityDigest(slot.payload);
    const integrityValid = expectedDigest === slot.integrityDigest;

    // Advance monotonic watermark forward only (never backward!)
    const now = Date.now();
    if (integrityValid && now > slot.lastSeenLocalMs + 60_000) {
      void setCacheEntry(
        CACHE_KEYS.LICENSE_OFFLINE_SLOT,
        {...slot, lastSeenLocalMs: now},
        slot.payload.expires_at ? Date.parse(slot.payload.expires_at) : null,
      );
    }

    return {
      payload: slot.payload,
      integrityValid,
      lastSeenLocalMs: slot.lastSeenLocalMs,
    };
  } catch {
    return {payload: null, integrityValid: true, lastSeenLocalMs: null};
  }
}

export async function clearAuthCacheSlot(): Promise<void> {
  try {
    await setCacheEntry(CACHE_KEYS.LICENSE_OFFLINE_SLOT, null, null);
  } catch {
    // Ignore storage unavailability on logout
  }
}

export type PersonalDeviceType = 'mobile' | 'desktop';

export function detectPersonalDeviceType(): PersonalDeviceType {
  if (typeof navigator === 'undefined') {
    return 'desktop';
  }
  const ua = navigator.userAgent.toLowerCase();
  const isMobileUa = /android|iphone|ipad|ipod|mobile|tablet/.test(ua);
  const isSmallScreen =
    typeof window !== 'undefined' && window.innerWidth <= 820 && 'ontouchstart' in window;
  return isMobileUa || isSmallScreen ? 'mobile' : 'desktop';
}

export function buildFriendlyDeviceLabel(deviceType: PersonalDeviceType): string {
  if (typeof navigator === 'undefined') {
    return deviceType === 'mobile' ? 'HP Guru' : 'Laptop Guru';
  }
  const ua = navigator.userAgent;
  let browser = 'Browser';
  if (/Edg\//i.test(ua)) browser = 'Edge';
  else if (/Chrome\//i.test(ua)) browser = 'Chrome';
  else if (/Safari\//i.test(ua) && !/Chrome\//i.test(ua)) browser = 'Safari';
  else if (/Firefox\//i.test(ua)) browser = 'Firefox';

  let os = deviceType === 'mobile' ? 'HP' : 'Laptop';
  if (/Android/i.test(ua)) os = 'HP Android';
  else if (/iPhone/i.test(ua)) os = 'iPhone';
  else if (/iPad/i.test(ua)) os = 'iPad';
  else if (/Windows/i.test(ua)) os = 'Laptop Windows';
  else if (/Macintosh/i.test(ua)) os = 'MacBook';
  else if (/Linux/i.test(ua)) os = 'Laptop Linux';

  return `${os} (${browser})`;
}

export async function getOrCreatePersonalDeviceFingerprint(): Promise<string> {
  try {
    const existing = await getCacheEntry<string>(DEVICE_FINGERPRINT_KEY);
    if (existing && existing.length >= 16) {
      return existing;
    }
    const generated =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `sdp-dev-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
    await setCacheEntry(DEVICE_FINGERPRINT_KEY, generated, null);
    return generated;
  } catch {
    return `sdp-ephemeral-${Date.now()}`;
  }
}
