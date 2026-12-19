import test from 'node:test';
import assert from 'node:assert/strict';
import {
  OFFLINE_GRACE_MS,
  IFP_IDLE_TIMEOUT_MS,
  evaluateOfflineLicenseAccess,
  isIdleExpired,
  isValidLicenseCodeFormat,
  normalizeLicenseCode,
  type SignedLicensePayload,
} from './licenseGrace';

const DAY_MS = 24 * 60 * 60 * 1000;
const BASE_TIME = Date.parse('2026-12-01T00:00:00.000Z');

function makePayload(overrides?: Partial<SignedLicensePayload>): SignedLicensePayload {
  return {
    user_id: 'user-123',
    email: 'guru@sekolah.sch.id',
    teacher_name: 'Ibu Sari',
    school_name: 'SDN 04 Nusantara',
    active_class_name: 'Kelas 2A',
    role: 'teacher',
    license_status: 'active',
    plan_code: 'semester',
    expires_at: new Date(BASE_TIME + 90 * DAY_MS).toISOString(),
    verified_at: new Date(BASE_TIME).toISOString(),
    grace_days: 14,
    server_signature: 'a'.repeat(64),
    ...overrides,
  };
}

test('license code normalization and strict SPD-XXXX-XXXX validation', () => {
  assert.equal(normalizeLicenseCode('spdtril0014'), 'SPD-TRIL-0014');
  assert.equal(normalizeLicenseCode('  spd-smst-0180 '), 'SPD-SMST-0180');
  assert.equal(isValidLicenseCodeFormat('SPD-TRIL-0014'), true);
  assert.equal(isValidLicenseCodeFormat('INVALID-123'), false);
});

test('allows offline PRO within 14-day grace period and active expiry', () => {
  const res = evaluateOfflineLicenseAccess({
    payload: makePayload(),
    integrityValid: true,
    lastSeenLocalMs: BASE_TIME + 5 * DAY_MS,
    nowMs: BASE_TIME + 10 * DAY_MS,
    isOnline: false,
  });
  assert.equal(res.state, 'pro_active');
  assert.equal(res.isProAllowed, true);
  assert.equal(res.graceDaysRemaining, 4);
});

test('locks offline PRO after 14-day grace period expires', () => {
  const res = evaluateOfflineLicenseAccess({
    payload: makePayload(),
    integrityValid: true,
    lastSeenLocalMs: BASE_TIME + 14 * DAY_MS,
    nowMs: BASE_TIME + OFFLINE_GRACE_MS + 60_000,
    isOnline: false,
  });
  assert.equal(res.state, 'grace_expired');
  assert.equal(res.isProAllowed, false);
});

test('detects system clock rollback manipulation offline', () => {
  const res = evaluateOfflineLicenseAccess({
    payload: makePayload(),
    integrityValid: true,
    lastSeenLocalMs: BASE_TIME + 5 * DAY_MS,
    nowMs: BASE_TIME + 2 * DAY_MS,
    isOnline: false,
  });
  assert.equal(res.state, 'clock_anomaly');
  assert.equal(res.isProAllowed, false);
});

test('rejects tampered local cache payload', () => {
  const res = evaluateOfflineLicenseAccess({
    payload: makePayload(),
    integrityValid: false,
    lastSeenLocalMs: BASE_TIME + DAY_MS,
    nowMs: BASE_TIME + 2 * DAY_MS,
    isOnline: false,
  });
  assert.equal(res.state, 'tampered');
  assert.equal(res.isProAllowed, false);
});

test('2-hour IFP idle timeout triggers accurately', () => {
  assert.equal(isIdleExpired(BASE_TIME, BASE_TIME + IFP_IDLE_TIMEOUT_MS - 1000), false);
  assert.equal(isIdleExpired(BASE_TIME, BASE_TIME + IFP_IDLE_TIMEOUT_MS), true);
});
