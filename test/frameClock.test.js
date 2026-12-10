const test = require('node:test');
const assert = require('node:assert/strict');
const { createFrameClock } = require('../src/renderer/frameClock');

const fakeAnimation = (currentTime, endTime = Infinity) => ({
  currentTime,
  playState: 'running',
  effect: { getComputedTiming: () => ({ endTime }) },
  pause() { this.playState = 'paused'; },
});

function setup({ animations, paused = false }) {
  let t = 1000;
  let isPaused = paused;
  const clock = createFrameClock({ getAnimations: () => animations, isPaused: () => isPaused, now: () => t });
  return { clock, advance: (ms) => { t += ms; }, setPaused: (p) => { isPaused = p; } };
}

test('each tick pauses running animations and moves them on by the time since the last tick', () => {
  const a = fakeAnimation(10);
  const b = fakeAnimation(0);
  const { clock, advance } = setup({ animations: [a, b] });
  advance(33);
  clock.tick();
  assert.deepEqual([a.playState, a.currentTime, b.playState, b.currentTime], ['paused', 43, 'paused', 33]);
  advance(34);
  clock.tick();
  assert.deepEqual([a.currentTime, b.currentTime], [77, 67]);
});

test('an animation that has reached its end is left alone', () => {
  const done = fakeAnimation(1800, 1800);
  const { clock, advance } = setup({ animations: [done] });
  advance(33);
  clock.tick();
  assert.equal(done.currentTime, 1800);
});

test('while paused nothing moves, and resuming does not jump ahead', () => {
  const a = fakeAnimation(100);
  const { clock, advance, setPaused } = setup({ animations: [a], paused: true });
  advance(5000);
  clock.tick();
  assert.equal(a.currentTime, 100);
  setPaused(false);
  advance(33);
  clock.tick();
  assert.equal(a.currentTime, 133);
});

test('an animation with no current time yet starts from zero', () => {
  const fresh = fakeAnimation(null);
  const { clock, advance } = setup({ animations: [fresh] });
  advance(20);
  clock.tick();
  assert.equal(fresh.currentTime, 20);
});

test('a minimum frame time skips ticks that come too soon (slow frames while asleep)', () => {
  const a = fakeAnimation(0);
  let t = 1000;
  const clock = createFrameClock({ getAnimations: () => [a], now: () => t, minFrameMs: () => 125 });
  t += 42; clock.tick();
  t += 42; clock.tick();
  assert.equal(a.currentTime, 0);
  t += 42; clock.tick();
  assert.equal(a.currentTime, 126);
});
