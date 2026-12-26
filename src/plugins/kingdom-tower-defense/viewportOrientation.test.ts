import assert from 'node:assert/strict';
import test from 'node:test';
import {
  exitKtdLandscapeFullscreenSafely,
  isKtdCompactTouchViewport,
  isKtdMobileLandscape,
  isKtdMobilePortrait,
  isKtdPortraitViewport,
  shouldActivateKtdLandscapeGuard,
  shouldAutoRequestKtdLandscapeOnStart,
  tryEnterKtdLandscapeFullscreen,
} from './viewportOrientation';

test('TAHAP 1 KTD MOBILE: LandscapeGuard protects active battle in portrait but keeps Lobby & Victory freely usable', () => {
  const phonePortrait = {width: 390, height: 844, isCoarsePointer: true};

  assert.equal(isKtdPortraitViewport(phonePortrait.width, phonePortrait.height), true);
  // Lobby / Victory screen (isArenaActive = false) must NOT be blocked in portrait
  assert.equal(shouldActivateKtdLandscapeGuard(phonePortrait, false), false);
  // Active Prep/Wave battle (isArenaActive = true) MUST activate LandscapeGuard in portrait
  assert.equal(shouldActivateKtdLandscapeGuard(phonePortrait, true), true);
  assert.equal(shouldAutoRequestKtdLandscapeOnStart(phonePortrait), true);

  // Mobile landscape phones (640x360 & 844x390) never trigger LandscapeGuard
  const androidLandscape = {width: 640, height: 360, isCoarsePointer: true};
  assert.equal(shouldActivateKtdLandscapeGuard(androidLandscape, true), false);
  assert.equal(isKtdMobileLandscape(androidLandscape), true);
  assert.equal(isKtdCompactTouchViewport(androidLandscape), true);
  assert.equal(shouldAutoRequestKtdLandscapeOnStart(androidLandscape), true);
});

test('TAHAP 1 KTD MOBILE: Desktop & IFP screens never trigger mobile landscape lock or portrait guard', () => {
  const laptop = {width: 1280, height: 720, isCoarsePointer: false};
  const ifp4k = {width: 1920, height: 1080, isCoarsePointer: true};

  assert.equal(shouldActivateKtdLandscapeGuard(laptop, true), false);
  assert.equal(isKtdMobileLandscape(laptop), false);
  assert.equal(shouldAutoRequestKtdLandscapeOnStart(laptop), false);

  assert.equal(shouldActivateKtdLandscapeGuard(ifp4k, true), false);
  assert.equal(isKtdMobileLandscape(ifp4k), false);
  assert.equal(shouldAutoRequestKtdLandscapeOnStart(ifp4k), false);
});

test('TAHAP 1 KTD MOBILE: fullscreen & orientation helpers degrade safely in headless/iOS environments', async () => {
  const res = await tryEnterKtdLandscapeFullscreen(null);
  assert.equal(res.enteredFullscreen, false);
  assert.equal(res.lockedOrientation, false);
  assert.equal(res.note, null);

  await assert.doesNotReject(async () => {
    await exitKtdLandscapeFullscreenSafely(true);
  });
});

test('TAHAP 4 KTD MOBILE: compactLandscape & mobilePortrait flags cleanly separate phone orientations from Desktop/IFP', () => {
  const iphonePortrait = {width: 390, height: 844, isCoarsePointer: true};
  const iphoneLandscape = {width: 844, height: 390, isCoarsePointer: true};
  const smallAndroidLandscape = {width: 640, height: 360, isCoarsePointer: true};
  const tabletLandscape = {width: 1024, height: 768, isCoarsePointer: true};
  const desktop = {width: 1440, height: 900, isCoarsePointer: false};

  assert.equal(isKtdMobilePortrait(iphonePortrait), true);
  assert.equal(isKtdMobileLandscape(iphonePortrait), false);

  assert.equal(isKtdMobilePortrait(iphoneLandscape), false);
  assert.equal(isKtdMobileLandscape(iphoneLandscape), true);

  assert.equal(isKtdMobilePortrait(smallAndroidLandscape), false);
  assert.equal(isKtdMobileLandscape(smallAndroidLandscape), true);

  assert.equal(isKtdMobilePortrait(tabletLandscape), false);
  assert.equal(isKtdMobileLandscape(tabletLandscape), false);

  assert.equal(isKtdMobilePortrait(desktop), false);
  assert.equal(isKtdMobileLandscape(desktop), false);
});
