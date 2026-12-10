const test = require('node:test');
const assert = require('node:assert/strict');
const { createFullscreenGate } = require('../src/core/fullscreenGate');

test('hides only after two full-screen checks in a row', () => {
  const gate = createFullscreenGate();
  assert.equal(gate.update(false), false);
  assert.equal(gate.update(true), false); // a brief overlay (Win+Shift+S) is ignored
  assert.equal(gate.update(true), true);
  assert.equal(gate.update(true), true);
});

test('comes back on the first check that is not full screen', () => {
  const gate = createFullscreenGate();
  gate.update(true);
  assert.equal(gate.update(true), true);
  assert.equal(gate.update(false), false);
});

test('a gap between full-screen checks starts the count again', () => {
  const gate = createFullscreenGate();
  gate.update(true);
  gate.update(false);
  assert.equal(gate.update(true), false);
  assert.equal(gate.update(true), true);
});
