import assert from 'node:assert/strict';
import test from 'node:test';
import {
  clientToVirtualPoint,
  computeCanvasViewport,
  virtualToCssPoint,
} from './canvasRenderer';
import {computeSafeBuildMenuPosition} from './BuildActionMenu';
import {startNewMatch} from './engine';
import {computeAdaptivePadHitPadding, SHARED_BUILD_PADS} from './maps';
import {isDebugMapModeEnabled, shouldSyncUiSnapshot} from './useGameLoop';

test('Benteng Penjaga Viewport: aspect-fit 1280x720 presisi untuk HP 640x360, Tablet 4:3, Ultrawide & DPR cap <= 2', () => {
  // 1) HP landscape exact 16:9 (640x360) with DPR 3 -> DPR capped at 2
  const phone = computeCanvasViewport(640, 360, 3);
  assert.equal(phone.scale, 0.5);
  assert.equal(phone.offsetX, 0);
  assert.equal(phone.offsetY, 0);
  assert.equal(phone.dpr, 2);

  // 2) Tablet 4:3 (1024x768) -> letterbox top/bottom
  const tablet = computeCanvasViewport(1024, 768, 2);
  assert.equal(tablet.scale, 0.8);
  assert.equal(tablet.stageWidth, 1024);
  assert.equal(tablet.stageHeight, 576);
  assert.equal(tablet.offsetX, 0);
  assert.equal(tablet.offsetY, 96);

  // 3) Ultrawide (2000x720) -> letterbox left/right
  const wide = computeCanvasViewport(2000, 720, 1);
  assert.equal(wide.scale, 1);
  assert.equal(wide.offsetX, 360);
  assert.equal(wide.offsetY, 0);
});

test('Benteng Penjaga Viewport: konversi bolak-balik pointer <-> koordinat virtual 1280x720 dan deteksi margin letterbox', () => {
  const tablet = computeCanvasViewport(1024, 768, 2);
  const rect = {left: 0, top: 0};

  // Click in top letterbox bar (y=40 < offsetY=96) returns null when unclamped
  const outside = clientToVirtualPoint(512, 40, rect, tablet, false);
  assert.equal(outside, null);

  // Round-trip pad-5 coordinate (735, 631)
  const cssPt = virtualToCssPoint(735, 631, tablet);
  const back = clientToVirtualPoint(cssPt.x, cssPt.y, rect, tablet, false);
  assert.ok(back !== null);
  assert.ok(Math.abs(back.x - 735) < 0.01);
  assert.ok(Math.abs(back.y - 631) < 0.01);
});

test('Benteng Penjaga Game Loop: deteksi ?debugMap=1 & throttling sinkronisasi HUD', () => {
  assert.equal(isDebugMapModeEnabled('?debugMap=1'), true);
  assert.equal(isDebugMapModeEnabled('?foo=bar&debugMap=1'), true);
  assert.equal(isDebugMapModeEnabled('?debugMap=0'), false);
  assert.equal(isDebugMapModeEnabled(''), false);

  const base = startNewMatch('emerald', 'standard', 1000);
  // Cosmetic-only pulse update should NOT trigger React HUD re-render
  const cosmeticOnly = {...base, castleShieldPulseTime: base.castleShieldPulseTime + 0.016};
  assert.equal(shouldSyncUiSnapshot(base, cosmeticOnly), false);

  // Mana or cooldown integer second change MUST sync HUD
  const manaChanged = {...base, mana: base.mana + 2};
  assert.equal(shouldSyncUiSnapshot(base, manaChanged), true);

  const cooldownTick = {...base, quizCooldownSec: 19.8};
  assert.equal(shouldSyncUiSnapshot(base, cooldownTick), true);
});

test('TAHAP 2 KTD MOBILE: adaptive pad hit-padding scales for compact phones without altering Desktop/IFP', () => {
  assert.equal(computeAdaptivePadHitPadding(0.5, true), 24);
  assert.equal(computeAdaptivePadHitPadding(0.65, false), 24);
  assert.equal(computeAdaptivePadHitPadding(0.8, true), 20);
  assert.equal(computeAdaptivePadHitPadding(1.0, false), 14);
  assert.equal(computeAdaptivePadHitPadding(1.5, true), 14);
});

test('TAHAP 2 KTD MOBILE: BuildActionMenu stays strictly inside viewport and avoids FloatingControls across all 9 pads', () => {
  const viewports = [
    computeCanvasViewport(640, 360, 2),
    computeCanvasViewport(844, 390, 2),
  ];

  for (const vp of viewports) {
    for (const isPrepPhase of [true, false]) {
      for (const isBuildMode of [true, false]) {
        for (const pad of SHARED_BUILD_PADS) {
          const placed = computeSafeBuildMenuPosition({
            pad,
            isBuildMode,
            viewport: vp,
            compactLandscape: true,
            isPrepPhase,
          });
          assert.ok(placed.left >= 8, `pad ${pad.id} left out of bounds`);
          assert.ok(placed.top >= 50, `pad ${pad.id} top overlaps HUD`);
          assert.ok(
            placed.left + placed.width <= vp.cssWidth - 8,
            `pad ${pad.id} right out of bounds`,
          );
          assert.ok(
            placed.top + placed.height <= vp.cssHeight - 8,
            `pad ${pad.id} bottom out of bounds`,
          );
          assert.equal(
            placed.overlapsFloatingControls,
            false,
            `pad ${pad.id} (${vp.cssWidth}x${vp.cssHeight}, prep=${isPrepPhase}, build=${isBuildMode}) must not overlap FloatingControls`,
          );
        }
      }
    }
  }
});
