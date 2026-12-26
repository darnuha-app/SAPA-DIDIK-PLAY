import assert from 'node:assert/strict';
import test from 'node:test';
import {
  exitLandscapeFullscreenSafely,
  isCompactTouchViewport,
  isMobileLandscapeArena,
  isPortraitViewport,
  shouldActivateLandscapeGuard,
  shouldAutoRequestLandscapeOnStart,
  shouldFreezeArenaTimers,
  tryEnterLandscapeFullscreen,
} from './viewportOrientation';

test('TAHAP 1 MOBILE: portrait & landscape classifiers accurately separate phones from desktop/IFP', () => {
  // Phone portrait (e.g. 390x844 iPhone, 360x800 Android)
  assert.equal(isPortraitViewport(390, 844), true);
  assert.equal(
    shouldActivateLandscapeGuard({width: 390, height: 844, isCoarsePointer: true}, true),
    true,
  );
  // Lobby stays usable in portrait (isArenaActive = false)
  assert.equal(
    shouldActivateLandscapeGuard({width: 390, height: 844, isCoarsePointer: true}, false),
    false,
  );
  assert.equal(
    shouldAutoRequestLandscapeOnStart({width: 390, height: 844, isCoarsePointer: true}),
    true,
  );

  // Phone landscape (640x360, 844x390, 932x430)
  assert.equal(isPortraitViewport(844, 390), false);
  assert.equal(
    shouldActivateLandscapeGuard({width: 844, height: 390, isCoarsePointer: true}, true),
    false,
  );
  assert.equal(
    isMobileLandscapeArena({width: 640, height: 360, isCoarsePointer: true}),
    true,
  );
  assert.equal(
    isMobileLandscapeArena({width: 932, height: 430, isCoarsePointer: true}),
    true,
  );
  assert.equal(
    isCompactTouchViewport({width: 844, height: 390, isCoarsePointer: true}),
    true,
  );

  // Laptop & IFP screens never trigger portrait guard or mobile landscape overrides
  assert.equal(
    shouldActivateLandscapeGuard({width: 1280, height: 720, isCoarsePointer: false}, true),
    false,
  );
  assert.equal(
    isMobileLandscapeArena({width: 1280, height: 720, isCoarsePointer: false}),
    false,
  );
  assert.equal(
    shouldAutoRequestLandscapeOnStart({
      width: 1920,
      height: 1080,
      isCoarsePointer: true,
    }),
    false,
  );
});

test('TAHAP 1 MOBILE: timers freeze strictly when LandscapeGuard, Pause, AskClass, or WalkAway is active', () => {
  assert.equal(
    shouldFreezeArenaTimers({
      phase: 'playing',
      askClassOpen: false,
      walkAwayDialogOpen: false,
      portraitGuardActive: false,
    }),
    false,
  );
  assert.equal(
    shouldFreezeArenaTimers({
      phase: 'playing',
      askClassOpen: false,
      walkAwayDialogOpen: false,
      portraitGuardActive: true,
    }),
    true,
  );
  assert.equal(
    shouldFreezeArenaTimers({
      phase: 'paused',
      askClassOpen: false,
      walkAwayDialogOpen: false,
      portraitGuardActive: false,
    }),
    true,
  );
  assert.equal(
    shouldFreezeArenaTimers({
      phase: 'playing',
      askClassOpen: true,
      walkAwayDialogOpen: false,
      portraitGuardActive: false,
    }),
    true,
  );
});

test('TAHAP 1 MOBILE: fullscreen & orientation helpers degrade safely in headless/iOS environments without throwing', async () => {
  const res = await tryEnterLandscapeFullscreen(null);
  assert.equal(res.enteredFullscreen, false);
  assert.equal(res.lockedOrientation, false);
  assert.equal(res.note, null);

  await assert.doesNotReject(async () => {
    await exitLandscapeFullscreenSafely(true);
  });
});

test('TAHAP 4 MOBILE POLISH: lobby sticky CTA, compact landscape modals, and podium boundaries never affect Desktop/IFP', () => {
  // Small Android portrait phone: gets sticky lobby CTA, no compact landscape grid, no PortraitGuard in lobby/podium
  const androidPortrait = {width: 360, height: 800, isCoarsePointer: true};
  assert.equal(isCompactTouchViewport(androidPortrait), true);
  assert.equal(isMobileLandscapeArena(androidPortrait), false);
  assert.equal(shouldActivateLandscapeGuard(androidPortrait, false), false);

  // Compact landscape phone (667x375 iPhone SE / 844x390): gets 2-col AskClass, compact Pause/WalkAway, 2-col Podium
  const iphoneLandscape = {width: 667, height: 375, isCoarsePointer: true};
  assert.equal(isCompactTouchViewport(iphoneLandscape), true);
  assert.equal(isMobileLandscapeArena(iphoneLandscape), true);
  assert.equal(shouldActivateLandscapeGuard(iphoneLandscape, true), false);

  // Desktop / IFP touch display (1366x768 & 1920x1080): never gets mobile sticky lobby or compact landscape modals
  const ifpTouch = {width: 1366, height: 768, isCoarsePointer: true};
  assert.equal(isCompactTouchViewport(ifpTouch), false);
  assert.equal(isMobileLandscapeArena(ifpTouch), false);
  assert.equal(shouldActivateLandscapeGuard(ifpTouch, true), false);
});

