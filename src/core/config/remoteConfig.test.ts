import assert from 'node:assert/strict';
import {describe, it} from 'node:test';
import {evaluateOfflineLicenseAccess} from '../auth/licenseGrace';
import {
  buildLockedSystemContract,
  DEFAULT_BLOCK_B_RULES_TEMPLATE,
  DEFAULT_PROMPT_CONFIG,
} from '../questions/promptBuilder';
import {
  DEFAULT_REMOTE_CONFIG,
  mergeRemoteConfigWithDefaults,
  sanitizeSafeUrl,
  serializeRemoteConfigForRpc,
  validateBrandingLogoFile,
  validateSecurityGuardrails,
} from './remoteConfig';

describe('Stage 1D Remote Config, Security Guardrails & Prompt Blok B Override', () => {
  it('enforces strict security guardrails (grace 1..30 days, IFP idle 15..480 minutes)', () => {
    assert.equal(
      validateSecurityGuardrails({
        offlineGraceDays: 0,
        ifpIdleTimeoutMinutes: 120,
      }).valid,
      false,
    );
    assert.equal(
      validateSecurityGuardrails({
        offlineGraceDays: 31,
        ifpIdleTimeoutMinutes: 120,
      }).valid,
      false,
    );
    assert.equal(
      validateSecurityGuardrails({
        offlineGraceDays: 14,
        ifpIdleTimeoutMinutes: 14,
      }).valid,
      false,
    );
    assert.equal(
      validateSecurityGuardrails({
        offlineGraceDays: 14,
        ifpIdleTimeoutMinutes: 481,
      }).valid,
      false,
    );
    assert.equal(
      validateSecurityGuardrails({
        offlineGraceDays: 1,
        ifpIdleTimeoutMinutes: 15,
      }).valid,
      true,
    );
    assert.equal(
      validateSecurityGuardrails({
        offlineGraceDays: 30,
        ifpIdleTimeoutMinutes: 480,
      }).valid,
      true,
    );
  });

  it('blocks unsafe URL schemes (javascript:, data:, vbscript:) and allows https/http/local assets', () => {
    assert.equal(sanitizeSafeUrl('javascript:alert(1)'), '');
    assert.equal(
      sanitizeSafeUrl('data:text/html,<script>alert(1)</script>'),
      '',
    );
    assert.equal(
      sanitizeSafeUrl('https://wa.me/628123456789'),
      'https://wa.me/628123456789',
    );
    assert.equal(
      sanitizeSafeUrl('/assets/svg/star.svg'),
      '/assets/svg/star.svg',
    );
  });

  it('falls back gracefully to safe defaults when offline cache is null/empty', () => {
    const merged = mergeRemoteConfigWithDefaults(null);
    assert.equal(merged.appName, DEFAULT_REMOTE_CONFIG.appName);
    assert.equal(merged.offlineGraceDays, 14);
    assert.equal(merged.ifpIdleTimeoutMinutes, 120);
    assert.equal(merged.showcaseStatsStripEnabled, false);
    assert.equal(merged.showcaseFiltersEnabled, false);
    assert.equal(merged.showcaseFootnoteEnabled, true);
    assert.deepEqual(merged.gameOverrides, {});
  });

  it('persists Root Admin showcase visibility flags cleanly without polluting gameOverrides', () => {
    const serialized = serializeRemoteConfigForRpc({
      ...DEFAULT_REMOTE_CONFIG,
      showcaseStatsStripEnabled: true,
      showcaseFiltersEnabled: true,
      showcaseFootnoteEnabled: false,
    });
    const merged = mergeRemoteConfigWithDefaults(serialized);
    assert.equal(merged.showcaseStatsStripEnabled, true);
    assert.equal(merged.showcaseFiltersEnabled, true);
    assert.equal(merged.showcaseFootnoteEnabled, false);
    assert.deepEqual(merged.gameOverrides, {});

    // Verify toggling footnote OFF persists even when RPC only retains game_overrides JSONB
    const serializedOffOnly = serializeRemoteConfigForRpc({
      ...DEFAULT_REMOTE_CONFIG,
      showcaseStatsStripEnabled: false,
      showcaseFiltersEnabled: false,
      showcaseFootnoteEnabled: false,
    });
    const mergedFromOverridesOnly = mergeRemoteConfigWithDefaults({
      game_overrides: serializedOffOnly.game_overrides,
    });
    assert.equal(mergedFromOverridesOnly.showcaseFootnoteEnabled, false);
    assert.deepEqual(mergedFromOverridesOnly.gameOverrides, {});
  });

  it('validates branding logo uploads (<= 200 KB PNG/SVG/WebP)', () => {
    assert.equal(
      validateBrandingLogoFile({
        name: 'logo.png',
        type: 'image/png',
        size: 120 * 1024,
      }).valid,
      true,
    );
    assert.equal(
      validateBrandingLogoFile({
        name: 'logo-huge.png',
        type: 'image/png',
        size: 250 * 1024,
      }).valid,
      false,
    );
    assert.equal(
      validateBrandingLogoFile({
        name: 'malware.exe',
        type: 'application/octet-stream',
        size: 1024,
      }).valid,
      false,
    );
  });

  it('supports Blok B custom override while preserving JSON schema safety net & empty-string reset to Blueprint 3.1 default', () => {
    const customBlock = buildLockedSystemContract(
      DEFAULT_PROMPT_CONFIG,
      'ATURAN ADMIN KUSTOM: Gunakan Bahasa Indonesia baku.',
    );
    assert.match(customBlock, /ATURAN ADMIN KUSTOM/);
    assert.match(customBlock, /"metadata"/);
    assert.match(customBlock, /"soal"/);

    const resetBlock = buildLockedSystemContract(DEFAULT_PROMPT_CONFIG, '');
    assert.ok(resetBlock.includes(DEFAULT_BLOCK_B_RULES_TEMPLATE.slice(0, 40)));
  });

  it('applies custom offlineGraceDays override inside evaluateOfflineLicenseAccess', () => {
    const nowMs = Date.UTC(2026, 4, 20);
    const payload = {
      user_id: 'u1',
      email: 'guru@sekolah.sch.id',
      teacher_name: 'Ibu Guru',
      school_name: 'SDN 1',
      active_class_name: 'Kelas 2A',
      role: 'teacher' as const,
      license_status: 'active' as const,
      license_tier: 'pro' as const,
      plan_code: 'SPD-PROS-0180',
      expires_at: new Date(nowMs + 90 * 86400000).toISOString(),
      verified_at: new Date(nowMs - 5 * 86400000).toISOString(),
      issued_at: new Date(nowMs - 5 * 86400000).toISOString(),
      grace_days: 14,
      server_signature: 'a'.repeat(64),
    };

    // With custom 3-day grace, 5 days offline is expired
    const strictRes = evaluateOfflineLicenseAccess({
      payload,
      integrityValid: true,
      lastSeenLocalMs: nowMs - 3600000,
      nowMs,
      isOnline: false,
      graceDaysOverride: 3,
    });
    assert.equal(strictRes.state, 'grace_expired');
    assert.equal(strictRes.effectiveTier, 'free');

    // With custom 10-day grace, 5 days offline is active Pro
    const relaxedRes = evaluateOfflineLicenseAccess({
      payload,
      integrityValid: true,
      lastSeenLocalMs: nowMs - 3600000,
      nowMs,
      isOnline: false,
      graceDaysOverride: 10,
    });
    assert.equal(relaxedRes.state, 'pro_active');
    assert.equal(relaxedRes.effectiveTier, 'pro');
  });
});
