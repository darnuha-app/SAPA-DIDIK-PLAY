import test from 'node:test';
import assert from 'node:assert/strict';
import {resolveGameCatalogItem} from '../../core/config/tierLogic';
import {tugOfWarPremiumPlugin} from './index';
import {
  evaluateTugOrientationPrompt,
  isTugCompactPhone,
  isTugMobileLandscape,
  isTugMobilePortrait,
  isTugPortraitViewport,
  shouldAutoRequestTugFullscreenOnStart,
} from './viewportOrientation';

test('tugOfWarPremiumPlugin defaults to free tier and stays admin-overridable to pro', () => {
  assert.equal(tugOfWarPremiumPlugin.minTier, 'free');

  const freeDefault = resolveGameCatalogItem({
    plugin: tugOfWarPremiumPlugin,
    override: null,
    userTier: 'free',
    isPackCompatible: true,
    fallbackOrder: 1,
  });
  assert.equal(freeDefault.minTier, 'free');
  assert.equal(freeDefault.isTierLocked, false);
  assert.equal(freeDefault.canLaunch, true);

  const adminOverriddenProForFreeUser = resolveGameCatalogItem({
    plugin: tugOfWarPremiumPlugin,
    override: {minTier: 'pro'},
    userTier: 'free',
    isPackCompatible: true,
    fallbackOrder: 1,
  });
  assert.equal(adminOverriddenProForFreeUser.minTier, 'pro');
  assert.equal(adminOverriddenProForFreeUser.isTierLocked, true);
  assert.equal(adminOverriddenProForFreeUser.canLaunch, false);

  const adminOverriddenProForProUser = resolveGameCatalogItem({
    plugin: tugOfWarPremiumPlugin,
    override: {minTier: 'pro'},
    userTier: 'pro',
    isPackCompatible: true,
    fallbackOrder: 1,
  });
  assert.equal(adminOverriddenProForProUser.minTier, 'pro');
  assert.equal(adminOverriddenProForProUser.isTierLocked, false);
  assert.equal(adminOverriddenProForProUser.canLaunch, true);
});

test('viewport classifiers accurately distinguish phone portrait, phone landscape, tablet, and desktop/IFP', () => {
  assert.equal(isTugPortraitViewport(390, 844), true);
  assert.equal(isTugPortraitViewport(844, 390), false);
  assert.equal(isTugPortraitViewport(0, 640), false);
  assert.equal(isTugPortraitViewport(Number.NaN, 640), false);

  const phonePortrait = {width: 390, height: 844, isCoarsePointer: true};
  const phoneLandscapeSmall = {width: 640, height: 360, isCoarsePointer: true};
  const phoneLandscapeWide = {width: 844, height: 390, isCoarsePointer: true};
  const tabletLandscape = {width: 1024, height: 768, isCoarsePointer: true};
  const desktop = {width: 1440, height: 900, isCoarsePointer: false};

  assert.equal(isTugCompactPhone(phonePortrait), true);
  assert.equal(isTugMobilePortrait(phonePortrait), true);
  assert.equal(isTugMobileLandscape(phonePortrait), false);
  assert.equal(shouldAutoRequestTugFullscreenOnStart(phonePortrait), true);

  assert.equal(isTugCompactPhone(phoneLandscapeSmall), true);
  assert.equal(isTugMobileLandscape(phoneLandscapeSmall), true);
  assert.equal(isTugMobilePortrait(phoneLandscapeSmall), false);

  assert.equal(isTugCompactPhone(phoneLandscapeWide), true);
  assert.equal(isTugMobileLandscape(phoneLandscapeWide), true);

  assert.equal(isTugCompactPhone(tabletLandscape), false);
  assert.equal(isTugMobileLandscape(tabletLandscape), false);
  assert.equal(shouldAutoRequestTugFullscreenOnStart(tabletLandscape), false);

  assert.equal(isTugCompactPhone(desktop), false);
  assert.equal(isTugMobileLandscape(desktop), false);
  assert.equal(isTugMobilePortrait(desktop), false);
  assert.equal(shouldAutoRequestTugFullscreenOnStart(desktop), false);
});

test('evaluateTugOrientationPrompt follows Adaptive Landscape-First policy without blocking Lobby or Portrait fallback', () => {
  const phonePortrait = {width: 390, height: 844, isCoarsePointer: true};
  const phoneLandscape = {width: 844, height: 390, isCoarsePointer: true};
  const desktop = {width: 1440, height: 900, isCoarsePointer: false};

  // Never activates in Lobby or Podium
  const inLobby = evaluateTugOrientationPrompt({
    metrics: phonePortrait,
    isArenaActive: false,
    turnMode: 'buzz',
    portraitDismissed: false,
  });
  assert.equal(inLobby.visible, false);

  // Strong prompt on Phone Portrait during Buzz match
  const buzzPortrait = evaluateTugOrientationPrompt({
    metrics: phonePortrait,
    isArenaActive: true,
    turnMode: 'buzz',
    portraitDismissed: false,
  });
  assert.equal(buzzPortrait.visible, true);
  assert.equal(buzzPortrait.urgency, 'strong');
  assert.ok(buzzPortrait.headline.length > 0);

  // Soft prompt on Phone Portrait during Alternating match
  const alternatingPortrait = evaluateTugOrientationPrompt({
    metrics: phonePortrait,
    isArenaActive: true,
    turnMode: 'alternating',
    portraitDismissed: false,
  });
  assert.equal(alternatingPortrait.visible, true);
  assert.equal(alternatingPortrait.urgency, 'soft');

  // Respects user choosing "Tetap di Portrait"
  const dismissed = evaluateTugOrientationPrompt({
    metrics: phonePortrait,
    isArenaActive: true,
    turnMode: 'buzz',
    portraitDismissed: true,
  });
  assert.equal(dismissed.visible, false);

  // Never activates in Phone Landscape or Desktop
  assert.equal(
    evaluateTugOrientationPrompt({
      metrics: phoneLandscape,
      isArenaActive: true,
      turnMode: 'buzz',
      portraitDismissed: false,
    }).visible,
    false,
  );
  assert.equal(
    evaluateTugOrientationPrompt({
      metrics: desktop,
      isArenaActive: true,
      turnMode: 'buzz',
      portraitDismissed: false,
    }).visible,
    false,
  );
});
