import test from 'node:test';
import assert from 'node:assert/strict';
import {
  EXIT_LONG_PRESS_MS,
  computeHoldProgress,
  exceededSwipeTolerance,
  isHoldCompleted,
} from './longPressMath';

test('hold progress clamps smoothly between 0 and 1 across 2000ms', () => {
  assert.equal(EXIT_LONG_PRESS_MS, 2000);
  assert.equal(computeHoldProgress(-100), 0);
  assert.equal(computeHoldProgress(0), 0);
  assert.equal(computeHoldProgress(1000), 0.5);
  assert.equal(computeHoldProgress(1999) < 1, true);
  assert.equal(computeHoldProgress(2000), 1);
  assert.equal(computeHoldProgress(3500), 1);
});

test('brief rapid taps do not trigger exit completion', () => {
  assert.equal(isHoldCompleted(80), false);
  assert.equal(isHoldCompleted(1200), false);
  assert.equal(isHoldCompleted(1999), false);
  assert.equal(isHoldCompleted(2000), true);
});

test('accidental swipe beyond 18px cancels hold gesture', () => {
  assert.equal(exceededSwipeTolerance({x: 100, y: 100}, {x: 108, y: 105}), false);
  assert.equal(exceededSwipeTolerance({x: 100, y: 100}, {x: 125, y: 100}), true);
  assert.equal(exceededSwipeTolerance({x: 100, y: 100}, {x: 100, y: 122}), true);
});
