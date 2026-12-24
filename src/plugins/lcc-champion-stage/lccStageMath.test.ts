import assert from 'node:assert/strict';
import test from 'node:test';
import {
  STUDIO_THEME_IDS,
  STUDIO_THEME_PALETTES,
  computeAvatarPoseAngles,
  computeAvatarSlotOffsets,
  computeCameraFrustumYBoundsAtZ,
  computePodiumLayouts,
  computeStageCameraRig,
} from './lccStageMath';

test('STUDIO_THEME_PALETTES defines all 3 distinct broadcast studio themes', () => {
  assert.deepEqual(STUDIO_THEME_IDS, [
    'cyber_cyan_gold',
    'merah_putih_gala',
    'emerald_arena',
  ]);
  const backgrounds = new Set(
    STUDIO_THEME_IDS.map((id) => STUDIO_THEME_PALETTES[id].backgroundHex),
  );
  const accents = new Set(
    STUDIO_THEME_IDS.map((id) => STUDIO_THEME_PALETTES[id].primaryNeonHex),
  );
  assert.equal(backgrounds.size, 3);
  assert.equal(accents.size, 3);
});

test('computePodiumLayouts handles 1..7 teams in wide arc and triggers 2-row 4+3 layout on narrow viewports', () => {
  // Solo (1 team) centered at x=0, grounded at y=0
  const solo = computePodiumLayouts({teamCount: 1, viewportWidth: 1280});
  assert.equal(solo.isTwoRowNarrow, false);
  assert.equal(solo.slots.length, 1);
  assert.equal(solo.slots[0].x, 0);
  assert.equal(solo.slots[0].y, 0);

  // 2-team duel symmetric
  const duel = computePodiumLayouts({teamCount: 2, viewportWidth: 1280});
  assert.equal(duel.slots.length, 2);
  assert.equal(duel.slots[0].x, -duel.slots[1].x);
  assert.equal(duel.slots[0].yaw, -duel.slots[1].yaw);

  // 7-team wide screen: single curved arc, strictly increasing X left-to-right
  const wide7 = computePodiumLayouts({teamCount: 7, viewportWidth: 1440});
  assert.equal(wide7.isTwoRowNarrow, false);
  assert.equal(wide7.slots.length, 7);
  for (let i = 1; i < wide7.slots.length; i++) {
    assert.ok(wide7.slots[i].x > wide7.slots[i - 1].x);
    assert.equal(wide7.slots[i].y, 0);
  }

  // 7-team narrow screen (< 760px): automatic 2-row 4+3 with elevated back riser
  const narrow7 = computePodiumLayouts({teamCount: 7, viewportWidth: 390});
  assert.equal(narrow7.isTwoRowNarrow, true);
  assert.ok(narrow7.backRiserHeight > 0.4);
  const backRow = narrow7.slots.filter((s) => s.row === 1);
  const frontRow = narrow7.slots.filter((s) => s.row === 0);
  assert.equal(backRow.length, 4);
  assert.equal(frontRow.length, 3);
  assert.ok(backRow.every((s) => s.y === narrow7.backRiserHeight));
  assert.ok(frontRow.every((s) => s.y === 0));

  // 4-team narrow screen stays single arc
  const narrow4 = computePodiumLayouts({teamCount: 4, viewportWidth: 390});
  assert.equal(narrow4.isTwoRowNarrow, false);
  assert.equal(narrow4.slots.length, 4);
});

test('computeAvatarSlotOffsets symmetrically places 1, 2, or 3 contestants per podium', () => {
  const one = computeAvatarSlotOffsets(1);
  assert.equal(one.length, 1);
  assert.equal(one[0].x, 0);
  assert.equal(one[0].scale, 1.0);
  assert.equal(one[0].isCaptain, true);

  const two = computeAvatarSlotOffsets(2);
  assert.equal(two.length, 2);
  assert.equal(two[0].x, -two[1].x);

  const three = computeAvatarSlotOffsets(3);
  assert.equal(three.length, 3);
  assert.equal(three[0].x, 0);
  assert.equal(three[0].isCaptain, true);
  assert.equal(three[1].x, -three[2].x);
  assert.ok(three[0].scale > three[1].scale);
});

test('computeStageCameraRig adapts framing across Desktop, HP Landscape, and Portrait and honors reducedMotion', () => {
  const wide = computeStageCameraRig({
    teamCount: 5,
    viewportWidth: 1440,
    viewportHeight: 420,
    phase: 'question_active',
    roundId: 'wajib',
    activeTeamIndex: null,
    winnerTeamIndex: null,
    elapsedSeconds: 3,
    reducedMotion: false,
  });

  const portrait = computeStageCameraRig({
    teamCount: 7,
    viewportWidth: 390,
    viewportHeight: 215,
    phase: 'question_active',
    roundId: 'rebutan',
    activeTeamIndex: null,
    winnerTeamIndex: null,
    elapsedSeconds: 3,
    reducedMotion: false,
  });

  // Narrow/tall ratio pulls camera up onto 2-row riser height
  assert.ok(portrait.posY > wide.posY);

  // Focusing on rightmost team pans camera lookX positively
  const focusRight = computeStageCameraRig({
    teamCount: 5,
    viewportWidth: 1280,
    viewportHeight: 420,
    phase: 'question_active',
    roundId: 'rebutan',
    activeTeamIndex: 4,
    winnerTeamIndex: null,
    elapsedSeconds: 1,
    reducedMotion: true,
  });
  assert.ok(focusRight.lookX > 1.5);

  // Reduced motion eliminates time-based camera drift
  const rmA = computeStageCameraRig({
    teamCount: 3,
    viewportWidth: 1280,
    viewportHeight: 420,
    phase: 'question_active',
    roundId: 'wajib',
    activeTeamIndex: null,
    winnerTeamIndex: null,
    elapsedSeconds: 0.5,
    reducedMotion: true,
  });
  const rmB = computeStageCameraRig({
    teamCount: 3,
    viewportWidth: 1280,
    viewportHeight: 420,
    phase: 'question_active',
    roundId: 'wajib',
    activeTeamIndex: null,
    winnerTeamIndex: null,
    elapsedSeconds: 7.5,
    reducedMotion: true,
  });
  assert.deepEqual(rmA, rmB);
});

test('computeAvatarPoseAngles differentiates buzzed, correct celebration, wrong gentle nod, and reducedMotion', () => {
  const buzzed = computeAvatarPoseAngles({
    status: 'buzzed',
    elapsedSeconds: 1.2,
    phaseOffset: 0,
    isCaptain: true,
    reducedMotion: false,
  });
  const correct = computeAvatarPoseAngles({
    status: 'correct',
    elapsedSeconds: 1.2,
    phaseOffset: 0,
    isCaptain: true,
    reducedMotion: false,
  });
  const wrong = computeAvatarPoseAngles({
    status: 'wrong',
    elapsedSeconds: 1.2,
    phaseOffset: 0,
    isCaptain: true,
    reducedMotion: false,
  });

  // Celebration raises both arms high overhead (< -2.0 rad)
  assert.ok(correct.leftArmPitch < -2.0);
  assert.ok(correct.rightArmPitch < -2.0);
  // Buzzed slams right hand forward toward buzzer
  assert.ok(buzzed.rightArmPitch < -1.0);
  assert.ok(buzzed.torsoLeanX > 0.15);
  // Wrong is gentle, never raising arms
  assert.ok(wrong.leftArmPitch > -0.5);

  // Reduced motion zeros out dynamic bounce
  const correctCalm = computeAvatarPoseAngles({
    status: 'correct',
    elapsedSeconds: 1.2,
    phaseOffset: 0,
    isCaptain: true,
    reducedMotion: true,
  });
  assert.equal(correctCalm.torsoBounceY, 0);
});

test('computeStageCameraRig keeps giant LED header unclipped and podiums grounded across all stage strips', () => {
  const viewports = [
    {label: 'Desktop wide focus', width: 1280, height: 245, activeTeamIndex: 2},
    {label: 'Desktop wide overview', width: 1440, height: 280, activeTeamIndex: null},
    {label: 'HP Landscape strip', width: 640, height: 148, activeTeamIndex: 0},
    {label: 'HP Portrait', width: 390, height: 215, activeTeamIndex: 1},
  ];

  for (const vp of viewports) {
    const cam = computeStageCameraRig({
      teamCount: 3,
      viewportWidth: vp.width,
      viewportHeight: vp.height,
      phase: 'question_active',
      roundId: 'lemparan',
      activeTeamIndex: vp.activeTeamIndex,
      winnerTeamIndex: null,
      elapsedSeconds: 1,
      reducedMotion: true,
    });
    const ledWallBounds = computeCameraFrustumYBoundsAtZ(cam, -6.0);
    const podiumBounds = computeCameraFrustumYBoundsAtZ(cam, 0.5);
    assert.ok(
      ledWallBounds.topY >= 4.75,
      `${vp.label}: expected topY >= 4.75, got ${ledWallBounds.topY.toFixed(2)}`,
    );
    assert.ok(
      podiumBounds.bottomY <= 0.0,
      `${vp.label}: expected bottomY <= 0.0, got ${podiumBounds.bottomY.toFixed(2)}`,
    );
  }
});
