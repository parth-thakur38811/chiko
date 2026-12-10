const test = require('node:test');
const assert = require('node:assert/strict');
const { createThinkingGate } = require('../src/core/thinkingGate');

const at = (g, t, busy) => g.update(t, busy);

test('a short busy blip does not start thinking', () => {
  const g = createThinkingGate();
  at(g, 0, true);
  assert.equal(at(g, 300, true), false);
});

test('starts thinking after 400ms of busy cursor', () => {
  const g = createThinkingGate();
  at(g, 0, true);
  assert.equal(at(g, 400, true), true);
});

test('a brief normal blip does not stop thinking', () => {
  const g = createThinkingGate();
  at(g, 0, true);
  at(g, 400, true);
  at(g, 2000, false);
  assert.equal(at(g, 2200, true), true);
});

test('stops 500ms after the cursor is normal again', () => {
  const g = createThinkingGate();
  at(g, 0, true);
  at(g, 400, true);
  at(g, 2000, false);
  assert.equal(at(g, 2400, false), true);
  assert.equal(at(g, 2500, false), false);
});

test('thinks for at least 1.5s', () => {
  const g = createThinkingGate();
  at(g, 0, true);
  at(g, 400, true);
  at(g, 500, false);
  assert.equal(at(g, 1000, false), true);
  assert.equal(at(g, 1900, false), false);
});

test('gives up after 20s of a stuck busy cursor until the cursor is normal again', () => {
  const g = createThinkingGate();
  at(g, 0, true);
  at(g, 400, true);
  assert.equal(at(g, 20400, true), false);
  assert.equal(at(g, 60000, true), false);
  at(g, 60100, false);
  at(g, 61000, true);
  assert.equal(at(g, 61400, true), true);
});

test('says when it gave up on a stuck busy cursor, until the cursor is normal again', () => {
  const g = createThinkingGate();
  at(g, 0, true);
  at(g, 400, true);
  assert.equal(g.gaveUp(), false);
  assert.equal(at(g, 20400, true), false);
  assert.equal(g.gaveUp(), true);
  at(g, 20600, false);
  assert.equal(g.gaveUp(), false);
});
