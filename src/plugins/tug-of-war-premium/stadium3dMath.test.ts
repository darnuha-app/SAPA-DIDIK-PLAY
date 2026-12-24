import test from 'node:test';
import assert from 'node:assert/strict';
import {
  STADIUM_ATMOSPHERE_PRESETS as ATMOSPHERE_SOURCE_PRESETS,
} from './atmosphere';
import type {TeamSize} from './engine';
import {
  STADIUM_ATMOSPHERE_PRESETS,
  computeCinematicCameraTarget,
  nextStadiumAtmosphere,
} from './stadium3dCamera';
import {
  STADIUM_MAX_ROPE_OFFSET_M,
  STADIUM_ROPE_HEIGHT_M,
  STADIUM_ROPE_MIN_HEIGHT_M,
  computeCatenaryRopePoints,
  computeProceduralLimbAngles,
  computeStadiumRopeTransform,
  computeStudentWorldPositions,
  evaluateQualityStep,
} from './stadium3dMath';

test('computeStadiumRopeTransform maps position -T..+T symmetrically to world meters and detects near-win danger', () => {
  const center = computeStadiumRopeTransform(0, 5);
  assert.equal(center.worldOffsetX, 0);
  assert.equal(center.normalizedRatio, 0);
  assert.equal(center.nearWinSide, null);

  const leftNear = computeStadiumRopeTransform(-4, 5);
  assert.equal(leftNear.nearWinSide, 'left');
  assert.ok(leftNear.worldOffsetX < 0);

  const rightWin = computeStadiumRopeTransform(5, 5);
  assert.equal(rightWin.worldOffsetX, STADIUM_MAX_ROPE_OFFSET_M);
  assert.equal(rightWin.normalizedRatio, 1);
  assert.equal(rightWin.nearWinSide, 'right');

  const leftWin = computeStadiumRopeTransform(-5, 5);
  assert.equal(leftWin.worldOffsetX, -STADIUM_MAX_ROPE_OFFSET_M);
  assert.equal(leftWin.nearWinSide, 'left');
});

test('computeStudentWorldPositions maintains exact mirror symmetry across 3v3..7v7 inside arena bounds', () => {
  const sizes: TeamSize[] = [3, 4, 5, 6, 7];
  for (const size of sizes) {
    const left = computeStudentWorldPositions('left', size);
    const right = computeStudentWorldPositions('right', size);

    assert.equal(left.slots.length, size);
    assert.equal(right.slots.length, size);
    assert.equal(left.slots[size - 1].isAnchor, true);
    assert.equal(right.slots[0].isAnchor, false);

    for (let i = 0; i < size; i++) {
      assert.equal(
        Math.abs(left.slots[i].localX + right.slots[i].localX) < 0.001,
        true,
        `Slot ${i} must mirror cleanly around x = 0`,
      );
      const leftExtreme = left.slots[i].localX - STADIUM_MAX_ROPE_OFFSET_M;
      const rightExtreme = right.slots[i].localX + STADIUM_MAX_ROPE_OFFSET_M;
      assert.ok(leftExtreme > -10.5, `Left extreme ${leftExtreme} clipped`);
      assert.ok(rightExtreme < 10.5, `Right extreme ${rightExtreme} clipped`);
    }
  }
});

test('computeCatenaryRopePoints anchors endpoints cleanly and dips center safely onto grass when slack', () => {
  const taut = computeCatenaryRopePoints({
    startX: -4,
    endX: 4,
    sagMeters: 0.02,
    segmentCount: 16,
  });
  assert.equal(taut.length, 17);
  assert.ok(Math.abs(taut[0].y - STADIUM_ROPE_HEIGHT_M) < 0.001);
  assert.ok(Math.abs(taut[16].y - STADIUM_ROPE_HEIGHT_M) < 0.001);

  const slack = computeCatenaryRopePoints({
    startX: -4,
    endX: 4,
    sagMeters: 0.68,
    segmentCount: 24,
  });
  const mid = slack[12];
  assert.ok(mid.y < STADIUM_ROPE_HEIGHT_M - 0.5);
  assert.ok(mid.y >= STADIUM_ROPE_MIN_HEIGHT_M);
});

test('computeProceduralLimbAngles differentiates pulling, stumble, victory_cheer, and sportsmanlike victory_clap', () => {
  const pullLeft = computeProceduralLimbAngles({
    pose: 'pull_strong',
    side: 'left',
    phaseTime: 1.0,
    playerNumber: 1,
    isHighlighted: true,
    reducedMotion: false,
  });
  const pullRight = computeProceduralLimbAngles({
    pose: 'pull_strong',
    side: 'right',
    phaseTime: 1.0,
    playerNumber: 1,
    isHighlighted: true,
    reducedMotion: false,
  });

  assert.ok(pullLeft.leanZ > 0.25);
  assert.ok(pullRight.leanZ < -0.25);

  const cheer = computeProceduralLimbAngles({
    pose: 'victory_cheer',
    side: 'left',
    phaseTime: 1.2,
    playerNumber: 2,
    isHighlighted: false,
    reducedMotion: false,
  });
  assert.ok(cheer.leftArmZ > 2.0 && cheer.rightArmZ > 2.0);

  const clap = computeProceduralLimbAngles({
    pose: 'victory_clap',
    side: 'right',
    phaseTime: 1.2,
    playerNumber: 2,
    isHighlighted: false,
    reducedMotion: false,
  });
  assert.ok(clap.leftArmZ < 1.2 && clap.rightArmZ < 1.2);
});

test('evaluateQualityStep steps down gracefully when frame budget exceeds 30ms', () => {
  assert.equal(evaluateQualityStep(16.6, 'high'), 'high');
  assert.equal(evaluateQualityStep(34, 'high'), 'medium');
  assert.equal(evaluateQualityStep(34, 'medium'), 'lite');
  assert.equal(evaluateQualityStep(34, 'lite'), 'lite');
});

test('stadium3dCamera connects directly to STADIUM_ATMOSPHERE_PRESETS from ./atmosphere', () => {
  assert.equal(STADIUM_ATMOSPHERE_PRESETS, ATMOSPHERE_SOURCE_PRESETS);
  assert.equal(nextStadiumAtmosphere('siang'), 'sore');
  assert.equal(nextStadiumAtmosphere('sore'), 'malam');
  assert.equal(nextStadiumAtmosphere('malam'), 'siang');

  const {siang, sore, malam} = STADIUM_ATMOSPHERE_PRESETS;
  assert.notEqual(siang.skyHex, sore.skyHex);
  assert.notEqual(sore.skyHex, malam.skyHex);
  assert.equal(siang.beamOpacity, 0);
  assert.ok(sore.beamOpacity > 0);
  assert.ok(malam.beamOpacity > sore.beamOpacity);
});

test('computeCinematicCameraTarget tracks rope displacement, applies FOV punch, and sweeps on victory', () => {
  const idleCenter = computeCinematicCameraTarget({
    aspect: 1.8,
    teamSize: 4,
    ropeWorldX: 0,
    arenaState: 'idle',
    nearWinSide: null,
    winnerSide: null,
    elapsedTime: 0,
    reducedMotion: false,
  });

  const pullingRight = computeCinematicCameraTarget({
    aspect: 1.8,
    teamSize: 4,
    ropeWorldX: 2.5,
    arenaState: 'pulling',
    nearWinSide: 'right',
    winnerSide: null,
    elapsedTime: 1.0,
    reducedMotion: false,
  });

  assert.ok(pullingRight.posX > idleCenter.posX);
  assert.ok(pullingRight.lookX > idleCenter.lookX);
  assert.ok(pullingRight.posZ < idleCenter.posZ);
  assert.ok(pullingRight.fov < idleCenter.fov);
  assert.ok(pullingRight.fov >= 23);

  const wideVictory = computeCinematicCameraTarget({
    aspect: 4.5,
    teamSize: 7,
    ropeWorldX: -3.2,
    arenaState: 'victory',
    nearWinSide: 'left',
    winnerSide: 'left',
    elapsedTime: 0.5,
    reducedMotion: false,
  });

  assert.ok(wideVictory.posX < 0);
  assert.ok(wideVictory.fov >= 23);
});

test('computeCinematicCameraTarget pulls back up to 19.5m on narrow aspect < 1.15 (Buzz 3-column & HP Portrait) so 3v3..7v7 anchors never clip', () => {
  const aspects = [0.85, 1.0, 1.12, 1.4, 1.85, 3.8];
  const sizes: TeamSize[] = [3, 4, 5, 6, 7];

  for (const aspect of aspects) {
    for (const size of sizes) {
      const rightFormation = computeStudentWorldPositions('right', size);
      const outerAnchorX = rightFormation.slots[size - 1].localX;
      const cam = computeCinematicCameraTarget({
        aspect,
        teamSize: size,
        ropeWorldX: 0,
        arenaState: 'idle',
        nearWinSide: null,
        winnerSide: null,
        elapsedTime: 0,
        reducedMotion: false,
      });

      assert.ok(cam.posZ <= 19.5, `Camera Z ${cam.posZ} must not exceed 19.5m clamp`);
      if (aspect < 1.15 && size === 7) {
        assert.ok(cam.posZ > 15.2, 'Narrow aspect < 1.15 must pull back beyond 15.2m for 7v7');
      }

      const halfWidthAtOrigin =
        cam.posZ * Math.tan((cam.fov * Math.PI) / 360) * aspect;
      assert.ok(
        halfWidthAtOrigin >= outerAnchorX + 0.35,
        `Aspect ${aspect}, size ${size}v${size}: halfWidth ${halfWidthAtOrigin.toFixed(2)}m must exceed outer anchor ${outerAnchorX}m`,
      );
    }
  }
});
