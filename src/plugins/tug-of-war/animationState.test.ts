import test from 'node:test';
import assert from 'node:assert/strict';
import {
  FIELD_VIEWBOX_WIDTH,
  ROPE_BASE_Y,
  ROPE_MAX_OFFSET_X,
  VICTORY_CELEBRATION_MS,
  VICTORY_CELEBRATION_REDUCED_MS,
  computeTeamFormationLayout,
  deriveArenaAnimationState,
  deriveTeamPose,
  getVictoryCelebrationDurationMs,
} from './animationState';
import type {TeamSize} from './engine';

test('deriveArenaAnimationState resolves all 5 states cleanly including pause during victory', () => {
  assert.equal(
    deriveArenaAnimationState(
      {phase: 'playing', lastOutcome: null},
      {celebratingVictory: false, victoryPaused: false},
    ),
    'idle',
  );

  assert.equal(
    deriveArenaAnimationState(
      {
        phase: 'feedback_lock',
        lastOutcome: {
          isCorrect: true,
          team: 'left',
          selectedValue: '42',
          correctValue: '42',
          feedbackText: 'Hebat!',
        },
      },
      {celebratingVictory: false, victoryPaused: false},
    ),
    'pulling',
  );

  assert.equal(
    deriveArenaAnimationState(
      {
        phase: 'feedback_lock',
        lastOutcome: {
          isCorrect: false,
          team: 'right',
          selectedValue: '36',
          correctValue: '42',
          feedbackText: 'Belum tepat',
        },
      },
      {celebratingVictory: false, victoryPaused: false},
    ),
    'stumble',
  );

  assert.equal(
    deriveArenaAnimationState(
      {phase: 'finished', lastOutcome: null},
      {celebratingVictory: true, victoryPaused: false},
    ),
    'victory',
  );

  assert.equal(
    deriveArenaAnimationState(
      {phase: 'finished', lastOutcome: null},
      {celebratingVictory: true, victoryPaused: true},
    ),
    'paused',
  );

  assert.equal(
    deriveArenaAnimationState(
      {phase: 'paused', lastOutcome: null},
      {celebratingVictory: false, victoryPaused: false},
    ),
    'paused',
  );
});

test('deriveTeamPose gives winning side cheer and opposing side sportsmanlike applause', () => {
  // Left wins -> Left cheers, Right claps sportingly
  assert.equal(deriveTeamPose('victory', 'left', 'left', 'left'), 'victory_cheer');
  assert.equal(deriveTeamPose('victory', 'right', 'left', 'left'), 'victory_clap');

  // Right wins -> Right cheers, Left claps sportingly
  assert.equal(deriveTeamPose('victory', 'right', 'right', 'right'), 'victory_cheer');
  assert.equal(deriveTeamPose('victory', 'left', 'right', 'right'), 'victory_clap');

  // Pulling -> acting team pulls strongly, opponent braces forward
  assert.equal(deriveTeamPose('pulling', 'left', 'left', null), 'pull_strong');
  assert.equal(deriveTeamPose('pulling', 'right', 'left', null), 'pulled_forward');

  // Stumble -> acting team has gentle stumble, opponent stays idle_tense
  assert.equal(deriveTeamPose('stumble', 'right', 'right', null), 'stumble_mild');
  assert.equal(deriveTeamPose('stumble', 'left', 'right', null), 'idle_tense');

  // Paused -> both freeze
  assert.equal(deriveTeamPose('paused', 'left', 'left', null), 'paused');
  assert.equal(deriveTeamPose('paused', 'right', 'left', null), 'paused');
});

test('computeTeamFormationLayout keeps 3v3..7v7 symmetric, scaled, and zero-clipping at extreme +/-T', () => {
  const sizes: TeamSize[] = [3, 4, 5, 6, 7];
  let prevScale = Infinity;

  for (const size of sizes) {
    const left = computeTeamFormationLayout('left', size);
    const right = computeTeamFormationLayout('right', size);

    assert.equal(left.slots.length, size);
    assert.equal(right.slots.length, size);
    assert.equal(left.scale, right.scale);
    assert.ok(
      left.scale < prevScale,
      `Scale should decrease proportionally as teamSize grows (${size}v${size})`,
    );
    prevScale = left.scale;

    // Exact horizontal mirror symmetry around center x = 600
    for (let i = 0; i < size; i++) {
      assert.equal(left.slots[i].playerNumber, i + 1);
      assert.equal(right.slots[i].playerNumber, i + 1);
      assert.equal(left.slots[i].y, ROPE_BASE_Y);
      assert.equal(right.slots[i].y, ROPE_BASE_Y);
      assert.ok(
        Math.abs(left.slots[i].x + right.slots[i].x - FIELD_VIEWBOX_WIDTH) < 0.2,
        'Left and Right slots must be symmetric across x = 600',
      );
    }

    // Extreme shift boundary check: even at +/-140 max rope shift, anchor student stays well inside [28..1172]
    const leftAnchorAtMaxPull = left.slots[size - 1].x - ROPE_MAX_OFFSET_X;
    const rightAnchorAtMaxPull = right.slots[size - 1].x + ROPE_MAX_OFFSET_X;
    const charHalfWidth = 26 * left.scale;
    assert.ok(
      leftAnchorAtMaxPull - charHalfWidth >= 40,
      `Left anchor must not clip on ${size}v${size} at -T (got ${leftAnchorAtMaxPull - charHalfWidth})`,
    );
    assert.ok(
      rightAnchorAtMaxPull + charHalfWidth <= FIELD_VIEWBOX_WIDTH - 40,
      `Right anchor must not clip on ${size}v${size} at +T (got ${rightAnchorAtMaxPull + charHalfWidth})`,
    );
  }
});

test('victory celebration duration sits within 1.5s-2.5s normally and shortens cleanly on reduced motion', () => {
  assert.ok(VICTORY_CELEBRATION_MS >= 1500 && VICTORY_CELEBRATION_MS <= 2500);
  assert.equal(getVictoryCelebrationDurationMs(false), VICTORY_CELEBRATION_MS);
  assert.equal(getVictoryCelebrationDurationMs(true), VICTORY_CELEBRATION_REDUCED_MS);
  assert.ok(VICTORY_CELEBRATION_REDUCED_MS < VICTORY_CELEBRATION_MS);
});
