import test from 'node:test';
import assert from 'node:assert/strict';
import {GHOST_ROSTER} from './ghostRoster';
import {
  GhostHunterParticlePool,
  MAX_ACTIVE_PARTICLES,
} from './particlePool';
import {computeGhostScreenPose, computeLaneViewports} from './renderer';
import type {ActiveGhostEntity} from './types';

function makeGhost(
  ghostId: ActiveGhostEntity['ghostId'],
  overrides: Partial<ActiveGhostEntity> = {},
): ActiveGhostEntity {
  return {
    instanceId: `test-${ghostId}`,
    ghostId,
    laneIndex: 0,
    isBoss: false,
    animState: 'idle_patrol',
    progress: 0.45,
    lateralOffset: 0.1,
    animTimeSec: 1.2,
    hp: 1,
    maxHp: 1,
    telegraphTotalMs: 7000,
    telegraphElapsedMs: 2500,
    resolveRemainingMs: 0,
    mistVeilRemainingMs: 0,
    mistOptionIndex: null,
    visibilityFlickerActive: false,
    hitFlashSec: 0,
    knockbackOffset: 0,
    ...overrides,
  };
}

test('ParticlePool: enforces <= 120 active particle cap under heavy burst load and expires cleanly', () => {
  const pool = new GhostHunterParticlePool();
  assert.equal(pool.capacity, MAX_ACTIVE_PARTICLES);
  assert.equal(pool.activeCount, 0);

  // Hammer pool with 30 bursts (~600 particles) -> must never exceed 120!
  for (let i = 0; i < 30; i++) {
    pool.spawnSealBurst(200 + i, 180, '#FEF08A', 24);
  }
  assert.ok(
    pool.activeCount <= MAX_ACTIVE_PARTICLES,
    `activeCount (${pool.activeCount}) tidak boleh melebihi ${MAX_ACTIVE_PARTICLES}`,
  );
  assert.equal(pool.activeCount, MAX_ACTIVE_PARTICLES);

  // Advance 2 full seconds in 0.05s steps -> all short sparks expire to 0
  for (let s = 0; s < 40; s++) {
    pool.update(0.05);
  }
  assert.equal(pool.activeCount, 0);

  // Ambient fireflies refill cleanly
  pool.ensureAmbientFireflies(800, 400, 16, 1);
  assert.ok(pool.activeCount > 0 && pool.activeCount <= 16);

  // Popups ring buffer never throws and expires cleanly
  for (let i = 0; i < 24; i++) {
    pool.spawnPopup({x: 100, y: 120, text: `+${i * 10}`});
  }
  for (let s = 0; s < 30; s++) {
    pool.update(0.05);
  }
  assert.equal(pool.popups.every((p) => !p.active), true);
});

test('Renderer Lane Projection: splits 1-4 corridors cleanly across viewport without gaps or overlap', () => {
  for (const count of [1, 2, 3, 4]) {
    const lanes = computeLaneViewports(1200, 420, count);
    assert.equal(lanes.length, count);
    const totalW = lanes.reduce((sum, l) => sum + l.width, 0);
    assert.ok(Math.abs(totalW - 1200) < 0.01);
    for (let i = 0; i < lanes.length; i++) {
      assert.equal(lanes[i].laneIndex, i);
      assert.ok(lanes[i].horizonY < lanes[i].dangerY);
      if (i > 0) {
        assert.ok(Math.abs(lanes[i].x - (lanes[i - 1].x + lanes[i - 1].width)) < 0.01);
      }
    }
  }
});

test('Renderer Ghost Poses: all 7 archetypes compute valid poses, SD Friendly disables flicker, and sealed dissolves', () => {
  const lane = computeLaneViewports(960, 420, 1)[0];

  for (const profile of GHOST_ROSTER) {
    const ghost = makeGhost(profile.id, {animTimeSec: 0.75});
    const pose = computeGhostScreenPose(ghost, lane, false, false);
    assert.ok(Number.isFinite(pose.x) && Number.isFinite(pose.y));
    assert.ok(pose.scale > 0.3 && pose.scale < 2.2);
    assert.ok(pose.alpha > 0 && pose.alpha <= 1);
  }

  // Kuntilanak flicker stays opaque in Mode Ramah SD
  const kunti = makeGhost('kuntilanak', {
    animTimeSec: 0.5,
    visibilityFlickerActive: true,
  });
  const poseSd = computeGhostScreenPose(kunti, lane, true, false);
  assert.equal(poseSd.alpha, 1);

  // Reduced motion freezes hop/rotation calmly
  const pocong = makeGhost('pocong', {animTimeSec: 0.25});
  const poseCalm = computeGhostScreenPose(pocong, lane, true, true);
  assert.equal(poseCalm.hopHeightPx, 0);
  assert.equal(poseCalm.rotationRad, 0);

  // Sealed ghost dissolves cleanly as resolveRemainingMs approaches 0
  const sealed = makeGhost('pocong', {
    animState: 'sealed',
    resolveRemainingMs: 10,
  });
  const poseSealed = computeGhostScreenPose(sealed, lane, false, false);
  assert.ok(poseSealed.alpha < 0.15);
});
