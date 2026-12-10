const test = require('node:test');
const assert = require('node:assert/strict');
const { computeGround, displayAt, displayById } = require('../src/core/ground');

const d = (id, x, y, w, h, wa) => ({ id, bounds: { x, y, width: w, height: h }, workArea: wa ?? { x, y, width: w, height: h } });

test('bottom taskbar: ground is the top edge of the taskbar', () => {
  assert.deepEqual(computeGround(d(1, 0, 0, 1920, 1080, { x: 0, y: 0, width: 1920, height: 1032 })), { groundY: 1032, minX: 0, maxX: 1920 });
});

test('left taskbar: ground is the bottom of the screen', () => {
  assert.equal(computeGround(d(1, 0, 0, 1920, 1080, { x: 48, y: 0, width: 1872, height: 1080 })).groundY, 1080);
});

test('top taskbar: ground is the bottom of the screen', () => {
  assert.equal(computeGround(d(1, 0, 0, 1920, 1080, { x: 0, y: 48, width: 1920, height: 1032 })).groundY, 1080);
});

test('auto-hidden taskbar: ground is the bottom of the screen', () => {
  assert.equal(computeGround(d(1, 0, 0, 1920, 1080)).groundY, 1080);
});

test('secondary monitor at negative coordinates', () => {
  assert.deepEqual(computeGround(d(2, -1920, -200, 1920, 1080, { x: -1920, y: -200, width: 1920, height: 1040 })), { groundY: 840, minX: -1920, maxX: 0 });
});

test('125% scaled display uses DIP values', () => {
  assert.equal(computeGround(d(1, 0, 0, 1536, 864, { x: 0, y: 0, width: 1536, height: 816 })).groundY, 816);
});

const ds = [d(1, 0, 0, 1920, 1080), d(2, -1920, 0, 1920, 1080)];

test('displayAt picks the display containing the point', () => {
  assert.equal(displayAt(ds, { x: -100, y: 300 }).id, 2);
});

test('displayAt picks the nearest display for an off-screen point', () => {
  assert.equal(displayAt(ds, { x: 500, y: -400 }).id, 1);
});

test('displayById falls back to the primary display when the id is missing', () => {
  assert.equal(displayById(ds, 99, 1).id, 1);
  assert.equal(displayById(ds, null, 1).id, 1);
});

test('displayById finds the saved display', () => {
  assert.equal(displayById(ds, 2, 1).id, 2);
});
