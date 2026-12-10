const test = require('node:test');
const assert = require('node:assert/strict');
const { stepWalk, stepFall, windowBoundsFor, windowSizeFor } = require('../src/core/motion');

const range = { speed: 40, dtMs: 1000, minX: 0, maxX: 1920, halfWidth: 58 };

test('walking right moves by speed x time', () => {
  assert.deepEqual(stepWalk({ x: 500, dir: 1 }, range), { x: 540, dir: 1 });
});

test('walking into the right edge clamps and turns around', () => {
  assert.deepEqual(stepWalk({ x: 1850, dir: 1 }, range), { x: 1862, dir: -1 });
});

test('walking into the left edge clamps and turns around', () => {
  assert.deepEqual(stepWalk({ x: 70, dir: -1 }, range), { x: 58, dir: 1 });
});

test('falling accelerates with gravity', () => {
  assert.deepEqual(stepFall({ y: 100, vy: 0 }, { dtMs: 100, groundY: 1032 }), { y: 124, vy: 240, landed: false });
});

test('falling past the ground lands on it', () => {
  assert.deepEqual(stepFall({ y: 1030, vy: 500 }, { dtMs: 16, groundY: 1032 }), { y: 1032, vy: 0, landed: true });
});

test('window bounds put the feet at the bottom center, rounded to integers', () => {
  assert.deepEqual(windowBoundsFor({ x: 960.4, feetY: 1032 }, { width: 192, height: 250 }), { x: 864, y: 782, width: 192, height: 250 });
});

test('the window is 2x the pet height wide and 2.6x tall: room for the jump and the camera, no more', () => {
  assert.deepEqual(windowSizeFor(64), { width: 128, height: 166 });
  assert.deepEqual(windowSizeFor(96), { width: 192, height: 250 });
  assert.deepEqual(windowSizeFor(128), { width: 256, height: 333 });
});
