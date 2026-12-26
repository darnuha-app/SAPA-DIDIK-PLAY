import test from 'node:test';
import assert from 'node:assert/strict';
import {resolveInitialMobileGpuBudget} from './stadium3dCamera';
import {
  TUG_LONG_PRESS_DELAY_MS,
  TUG_QUICK_GUIDE_MOBILE_TIPS,
  TUG_QUICK_GUIDE_PLAY_RULES,
  TUG_TOOLTIP_CATALOG,
  getTugTooltipContent,
  triggerTugHaptic,
  type TugTooltipId,
} from './touchTooltip';

test('resolveInitialMobileGpuBudget: SoftwareGL always starts in lite tier without shadows', () => {
  const budget = resolveInitialMobileGpuBudget({
    viewportShortSide: 720,
    devicePixelRatio: 2,
    isSoftwareGl: true,
    isCoarsePointer: false,
  });

  assert.equal(budget.initialQualityTier, 'lite');
  assert.equal(budget.shadowMapEnabled, false);
  assert.equal(budget.shadowMapSize, 512);
  assert.equal(budget.antialias, false);
  assert.ok(budget.pixelRatio <= 1);
  assert.ok(budget.pullDustCount <= 8);
});

test('resolveInitialMobileGpuBudget: Mobile phones start at mobile-safe GPU budget from frame 1', () => {
  const portraitPhone = resolveInitialMobileGpuBudget({
    viewportShortSide: 390,
    devicePixelRatio: 3,
    isSoftwareGl: false,
    isCoarsePointer: true,
  });

  assert.equal(portraitPhone.isCompactMobileGpu, true);
  assert.equal(portraitPhone.initialQualityTier, 'medium');
  assert.equal(portraitPhone.pixelRatio, 1.5);
  assert.equal(portraitPhone.shadowMapEnabled, true);
  assert.equal(portraitPhone.shadowMapSize, 512);
  assert.equal(portraitPhone.qualitySampleWindow, 30);
  assert.equal(portraitPhone.pullDustCount, 10);

  const landscapePhone = resolveInitialMobileGpuBudget({
    viewportShortSide: 390,
    devicePixelRatio: 3,
    isSoftwareGl: false,
    isCoarsePointer: true,
  });

  assert.equal(landscapePhone.isCompactMobileGpu, true);
  assert.equal(landscapePhone.initialQualityTier, 'medium');
  assert.equal(landscapePhone.pixelRatio, 1.5);
  assert.equal(landscapePhone.shadowMapSize, 512);
});

test('resolveInitialMobileGpuBudget: Desktop and IFP screens preserve full high-fidelity budget', () => {
  const desktop = resolveInitialMobileGpuBudget({
    viewportShortSide: 1080,
    devicePixelRatio: 2,
    isSoftwareGl: false,
    isCoarsePointer: false,
  });

  assert.equal(desktop.isCompactMobileGpu, false);
  assert.equal(desktop.initialQualityTier, 'high');
  assert.equal(desktop.pixelRatio, 2);
  assert.equal(desktop.shadowMapEnabled, true);
  assert.equal(desktop.shadowMapSize, 1024);
  assert.equal(desktop.antialias, true);
  assert.equal(desktop.qualitySampleWindow, 45);
  assert.equal(desktop.pullDustCount, 15);
});

test('TUG_TOOLTIP_CATALOG covers all Lobby & Arena touch controls with non-empty Indonesian copy', () => {
  const expectedIds: TugTooltipId[] = [
    'lobby_mode_alternating',
    'lobby_mode_buzz',
    'lobby_mode_teacher',
    'lobby_atmosphere',
    'lobby_explanation',
    'lobby_reduce_motion',
    'lobby_sfx',
    'arena_spotlight',
    'arena_extend_timer',
    'arena_pause',
    'arena_skip',
    'arena_fullscreen',
    'arena_more',
    'arena_sfx_mute',
  ];

  assert.ok(TUG_LONG_PRESS_DELAY_MS >= 300 && TUG_LONG_PRESS_DELAY_MS <= 500);
  for (const id of expectedIds) {
    const entry = getTugTooltipContent(id);
    assert.equal(entry.id, id);
    assert.ok(entry.title.trim().length >= 4, `Title missing for ${id}`);
    assert.ok(entry.body.trim().length >= 20, `Body too short for ${id}`);
    assert.equal(TUG_TOOLTIP_CATALOG[id], entry);
  }
});

test('Quick Guide rules and mobile tips are populated and concise', () => {
  assert.ok(TUG_QUICK_GUIDE_PLAY_RULES.length >= 3);
  assert.ok(TUG_QUICK_GUIDE_MOBILE_TIPS.length >= 3);

  for (const item of [
    ...TUG_QUICK_GUIDE_PLAY_RULES,
    ...TUG_QUICK_GUIDE_MOBILE_TIPS,
  ]) {
    assert.ok(item.badge.trim().length > 0);
    assert.ok(item.title.trim().length >= 5);
    assert.ok(item.description.trim().length >= 20);
  }
});

test('triggerTugHaptic safely returns false when reducedMotion, muted, or Vibration API is unavailable', () => {
  assert.equal(
    triggerTugHaptic('pull', {reducedMotion: true, muted: false}),
    false,
  );
  assert.equal(
    triggerTugHaptic('match_point', {reducedMotion: false, muted: true}),
    false,
  );
  // Headless Node environment has no navigator.vibrate
  assert.equal(
    triggerTugHaptic('victory', {reducedMotion: false, muted: false}),
    false,
  );
});
