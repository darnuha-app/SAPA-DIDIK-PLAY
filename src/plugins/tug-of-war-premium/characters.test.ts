import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import {deriveTeamPose, type StudentPose} from './animationState';
import {
  getNusantaraStudentProfile,
  type NusantaraStudentVariant,
} from './IndonesianStudentSvg';
import {
  createSharedCharacterAssets,
  createStudentRig3D,
  updateStudentRigPose,
} from './stadium3dCharacters';
import {computeProceduralLimbAngles} from './stadium3dMath';

function withMockCanvasDocument(run: () => void): void {
  const prevDocument = (globalThis as {document?: unknown}).document;
  const noop = () => {};
  const mockCtx = {
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    textAlign: 'center',
    textBaseline: 'middle',
    font: '',
    fillRect: noop,
    beginPath: noop,
    arc: noop,
    fill: noop,
    fillText: noop,
  };
  (globalThis as {document?: unknown}).document = {
    createElement: (tag: string) => {
      if (tag === 'canvas') {
        return {
          width: 128,
          height: 128,
          getContext: () => mockCtx,
        };
      }
      return {};
    },
  };
  try {
    run();
  } finally {
    if (prevDocument === undefined) {
      delete (globalThis as {document?: unknown}).document;
    } else {
      (globalThis as {document?: unknown}).document = prevDocument;
    }
  }
}

test('getNusantaraStudentProfile covers Kapten #1 and Slot 4 Nusantara roster variations', () => {
  const leftCap = getNusantaraStudentProfile('left', 1);
  const rightCap = getNusantaraStudentProfile('right', 1);

  assert.equal(leftCap.variant, 'captain_headband');
  assert.equal(leftCap.isCaptain, true);
  assert.equal(leftCap.modestSportwear, false);
  assert.equal(rightCap.variant, 'captain_headband');
  assert.equal(rightCap.isCaptain, true);

  const seenLeft = new Set<NusantaraStudentVariant>();
  for (let num = 1; num <= 7; num++) {
    const profile = getNusantaraStudentProfile('left', num);
    seenLeft.add(profile.variant);
    assert.ok(profile.skinFill.startsWith('#'));
    assert.ok(profile.hairColor.startsWith('#'));
    if (profile.variant === 'hijab_sport') {
      assert.equal(profile.modestSportwear, true);
    } else {
      assert.equal(profile.modestSportwear, false);
    }
  }

  assert.equal(seenLeft.has('captain_headband'), true);
  assert.equal(seenLeft.has('hijab_sport'), true);
  assert.equal(seenLeft.has('sd_cap'), true);
  assert.equal(seenLeft.has('twintails'), true);
  assert.equal(seenLeft.has('short_hair'), true);
  assert.equal(seenLeft.has('ponytail'), true);
  assert.equal(seenLeft.has('bob_clip'), true);
});

test('deriveTeamPose + computeProceduralLimbAngles cover all 7 Slot 4 poses consistently', () => {
  // 1. Paused: both teams paused and frozen across phaseTime
  assert.equal(deriveTeamPose('paused', 'left', 'left', null), 'paused');
  assert.equal(deriveTeamPose('paused', 'right', 'left', null), 'paused');
  const p0 = computeProceduralLimbAngles({
    pose: 'paused',
    side: 'left',
    phaseTime: 0,
    playerNumber: 1,
    isHighlighted: true,
    reducedMotion: false,
  });
  const pLater = computeProceduralLimbAngles({
    pose: 'paused',
    side: 'left',
    phaseTime: 4.5,
    playerNumber: 1,
    isHighlighted: true,
    reducedMotion: false,
  });
  assert.deepEqual(p0, pLater);

  // 2. Pulling: pull_strong leans backward, pulled_forward leans toward center
  assert.equal(deriveTeamPose('pulling', 'left', 'left', null), 'pull_strong');
  assert.equal(deriveTeamPose('pulling', 'right', 'left', null), 'pulled_forward');
  const leftPull = computeProceduralLimbAngles({
    pose: 'pull_strong',
    side: 'left',
    phaseTime: 0.4,
    playerNumber: 1,
    isHighlighted: true,
    reducedMotion: false,
  });
  const rightPulled = computeProceduralLimbAngles({
    pose: 'pulled_forward',
    side: 'right',
    phaseTime: 0.4,
    playerNumber: 1,
    isHighlighted: false,
    reducedMotion: false,
  });
  assert.ok(leftPull.leanZ > 0.3);
  assert.ok(rightPulled.leanZ > 0.15);

  // 3. Stumble: stumble_mild vs idle_tense
  assert.equal(deriveTeamPose('stumble', 'left', 'left', null), 'stumble_mild');
  assert.equal(deriveTeamPose('stumble', 'right', 'left', null), 'idle_tense');

  // 4. Victory: winner cheers with raised arms, loser/draw claps sportively
  assert.equal(deriveTeamPose('victory', 'left', 'left', 'left'), 'victory_cheer');
  assert.equal(deriveTeamPose('victory', 'right', 'left', 'left'), 'victory_clap');
  assert.equal(deriveTeamPose('victory', 'left', 'left', 'draw'), 'victory_clap');

  const cheerFull = computeProceduralLimbAngles({
    pose: 'victory_cheer',
    side: 'left',
    phaseTime: 0.25,
    playerNumber: 1,
    isHighlighted: false,
    reducedMotion: false,
  });
  const cheerReduced = computeProceduralLimbAngles({
    pose: 'victory_cheer',
    side: 'left',
    phaseTime: 0.25,
    playerNumber: 1,
    isHighlighted: false,
    reducedMotion: true,
  });
  assert.ok(cheerFull.leftArmZ > 2.0);
  assert.ok(cheerFull.rightArmZ > 2.0);
  assert.ok(cheerReduced.bodyBobY < cheerFull.bodyBobY);

  const clapPose = computeProceduralLimbAngles({
    pose: 'victory_clap',
    side: 'right',
    phaseTime: 0.2,
    playerNumber: 2,
    isHighlighted: false,
    reducedMotion: false,
  });
  assert.ok(clapPose.clapPhase >= 0 && clapPose.clapPhase <= 1);
  assert.ok(clapPose.leftArmZ > 0.5 && clapPose.leftArmZ < 1.2);
});

test('createStudentRig3D builds composite 10+ part Nusantara rigs and updateStudentRigPose transitions all 7 poses cleanly', () => {
  withMockCanvasDocument(() => {
    const tex = new THREE.Texture();
    const assets = createSharedCharacterAssets(tex);
    try {
      const rigs = [1, 2, 3, 4, 5, 6, 7].map((playerNumber) =>
        createStudentRig3D({
          assets,
          side: 'left',
          playerNumber,
          isAnchor: playerNumber === 7,
          scale: 0.94,
          maxAnisotropy: 4,
          castShadow: true,
        }),
      );
      const rightTwo = createStudentRig3D({
        assets,
        side: 'right',
        playerNumber: 2,
        isAnchor: false,
        scale: 0.94,
        maxAnisotropy: 4,
        castShadow: true,
      });

      assert.equal(rigs[0].variant, 'captain_headband');
      assert.equal(rigs[1].variant, 'hijab_sport');
      assert.equal(rigs[2].variant, 'sd_cap');
      assert.equal(rigs[3].variant, 'twintails');
      assert.equal(rightTwo.variant, 'sd_cap');
      rightTwo.dispose();

      for (const rig of rigs) {
        let meshCount = 0;
        rig.root.traverse((obj) => {
          if ((obj as THREE.Mesh).isMesh) meshCount++;
        });
        assert.ok(
          meshCount >= 14,
          `Expected >=14 meshes on ${rig.variant}, got ${meshCount}`,
        );
      }

      const poses: StudentPose[] = [
        'idle_tense',
        'pull_strong',
        'pulled_forward',
        'stumble_mild',
        'victory_cheer',
        'victory_clap',
        'paused',
      ];

      for (const pose of poses) {
        updateStudentRigPose(rigs[0], {
          pose,
          phaseTime: 0.6,
          dt: 0.016,
          isHighlighted: pose === 'idle_tense',
          reducedMotion: false,
        });
        assert.equal(rigs[0].spotlightRing.visible, pose === 'idle_tense');
        assert.equal(rigs[0].spotlightMarker.visible, pose === 'idle_tense');
        assert.ok(Number.isFinite(rigs[0].bodyPivot.position.y));
        assert.ok(Number.isFinite(rigs[0].torsoGroup.rotation.z));
      }

      rigs.forEach((r) => r.dispose());
    } finally {
      assets.dispose();
      tex.dispose();
    }
  });
});
