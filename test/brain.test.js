const test = require('node:test');
const assert = require('node:assert/strict');
const { createBrain, DURATIONS, CAMERA_FLASH_AT, SLEEP_AFTER_SEC, TRICKS } = require('../src/core/brain');

const base = { thinking: false, idleSec: 0, hidden: false, held: false, onGround: true, stayPut: false, hovered: false };
const brain = () => createBrain({ random: () => 0 });

function runAll(b, from, to, inputs = base, step = 100) {
  const out = [];
  for (let t = from; t <= to; t += step) out.push({ t, ...b.update(t, inputs) });
  return out;
}
const run = (...args) => runAll(...args).at(-1);

test('exports the agreed constants', () => {
  assert.deepEqual(DURATIONS, { wave: 1800, jump: 1000, spin: 1400, happy: 1000, dizzy: 2000, camera: 2500, gotIt: 800, landing: 600 });
  assert.equal(CAMERA_FLASH_AT, 1200);
  assert.equal(SLEEP_AFTER_SEC, 300);
  assert.deepEqual(TRICKS, ['wave', 'jump', 'spin']);
});

test('starts in pause, walks at 2000ms, pauses again at 5000ms', () => {
  const b = brain();
  assert.equal(b.update(0, base).state, 'pause');
  const walk = run(b, 100, 2000);
  assert.equal(walk.state, 'walk');
  assert.equal(walk.turnAround, true);
  assert.equal(run(b, 2100, 4900).turnAround, false);
  assert.equal(run(b, 5000, 5000).state, 'pause');
});

test('does a wave at 30000ms that lasts 1800ms then pauses', () => {
  const b = brain();
  assert.equal(run(b, 0, 30000).state, 'wave');
  assert.equal(run(b, 30100, 31700).state, 'wave');
  assert.equal(run(b, 31800, 31800).state, 'pause');
});

test('thinking beats walking; gotIt for 800ms afterwards', () => {
  const b = brain();
  assert.equal(run(b, 0, 2100).state, 'walk');
  assert.equal(b.update(2200, { ...base, thinking: true }).state, 'think');
  assert.equal(b.update(2300, base).state, 'gotIt');
  assert.equal(b.update(3099, base).state, 'gotIt');
  assert.equal(b.update(3100, base).state, 'pause');
});

test('screenshot during think shows camera, then returns to think if still thinking', () => {
  const b = brain();
  const thinking = { ...base, thinking: true };
  assert.equal(b.update(0, thinking).state, 'think');
  b.event(100, 'screenshot');
  assert.equal(b.update(100, thinking).state, 'camera');
  assert.equal(run(b, 200, 2500, thinking).state, 'camera');
  assert.equal(b.update(2600, thinking).state, 'think');
});

test('flash is true exactly once, at >=1200ms into camera', () => {
  const b = brain();
  b.update(0, base);
  b.event(100, 'screenshot');
  const flashes = runAll(b, 100, 2600).filter((s) => s.flash);
  assert.equal(flashes.length, 1);
  assert.equal(flashes[0].t, 1300);
  assert.equal(flashes[0].state, 'camera');
});

test('held → falling when released in air → landing for 600ms when on ground → pause', () => {
  const b = brain();
  assert.equal(b.update(0, { ...base, held: true }).state, 'held');
  assert.equal(b.update(100, { ...base, onGround: false }).state, 'falling');
  assert.equal(b.update(500, base).state, 'landing');
  assert.equal(b.update(1099, base).state, 'landing');
  assert.equal(b.update(1100, base).state, 'pause');
});

test('click → happy for 1000ms', () => {
  const b = brain();
  b.update(0, base);
  b.event(100, 'click');
  assert.equal(b.update(100, base).state, 'happy');
  assert.equal(b.update(1099, base).state, 'happy');
  assert.equal(b.update(1100, base).state, 'pause');
});

test('three clicks within 2s → dizzy', () => {
  const b = brain();
  b.update(0, base);
  for (const t of [3000, 3200, 3400]) {
    b.event(t, 'click');
    b.update(t, base);
  }
  const s = b.update(3500, base);
  assert.equal(s.state, 'dizzy');
  assert.equal(run(b, 3600, 5300).state, 'dizzy');
  assert.equal(b.update(5400, base).state, 'pause');
});

test('click is ignored while thinking', () => {
  const b = brain();
  const thinking = { ...base, thinking: true };
  assert.equal(run(b, 0, 1000, thinking).state, 'think');
  b.event(1000, 'click');
  assert.equal(b.update(1100, thinking).state, 'think');
  assert.equal(b.update(1200, base).state, 'gotIt');
  assert.equal(run(b, 1300, 2000).state, 'pause');
});

test('idleSec 300 → sleep; idleSec 0 → pause', () => {
  const b = brain();
  b.update(0, base);
  assert.equal(b.update(100, { ...base, idleSec: 299 }).state, 'pause');
  assert.equal(b.update(200, { ...base, idleSec: 300 }).state, 'sleep');
  assert.equal(b.update(5000, { ...base, idleSec: 304 }).state, 'sleep');
  assert.equal(b.update(5100, base).state, 'pause');
});

test('a screenshot while hidden shows the camera once the pet is back within 3 s', () => {
  // e.g. the Win+Shift+S overlay hid the pet; the snip lands as the overlay closes
  const b = brain();
  assert.equal(b.update(0, { ...base, hidden: true }).state, 'hidden');
  b.event(100, 'screenshot');
  assert.equal(b.update(2000, { ...base, hidden: true }).state, 'hidden');
  assert.equal(b.update(3000, base).state, 'camera');
  assert.equal(runAll(b, 3100, 5400).every((s) => s.state === 'camera'), true);
  assert.equal(runAll(b, 5500, 8000).some((s) => s.state === 'camera'), false);
});

test('a screenshot while hidden is dropped if the pet stays hidden over 3 s', () => {
  const b = brain();
  assert.equal(b.update(0, { ...base, hidden: true }).state, 'hidden');
  b.event(100, 'screenshot');
  assert.equal(b.update(3200, { ...base, hidden: true }).state, 'hidden');
  assert.equal(runAll(b, 3300, 9000).some((s) => s.state === 'camera'), false);
});

test('a screenshot while held shows the camera when the pet lands', () => {
  const b = brain();
  assert.equal(b.update(0, { ...base, held: true }).state, 'held');
  b.event(100, 'screenshot');
  assert.equal(b.update(500, { ...base, onGround: false }).state, 'falling');
  assert.equal(b.update(900, base).state, 'camera');
});

test('stayPut never walks', () => {
  const b = brain();
  assert.equal(runAll(b, 0, 20000, { ...base, stayPut: true }).some((s) => s.state === 'walk'), false);
});

test('turning stayPut on stops a walk in progress', () => {
  const b = brain();
  assert.equal(run(b, 0, 2100).state, 'walk');
  assert.equal(b.update(2200, { ...base, stayPut: true }).state, 'pause');
});

test('hover interrupts walk; leaving hover → pause', () => {
  const b = brain();
  assert.equal(run(b, 0, 2100).state, 'walk');
  assert.equal(b.update(2200, { ...base, hovered: true }).state, 'hover');
  assert.equal(b.update(2300, base).state, 'pause');
});

test('menu event spin → spin for 1400ms', () => {
  const b = brain();
  b.update(0, base);
  b.event(100, 'spin');
  assert.equal(b.update(100, base).state, 'spin');
  assert.equal(b.update(1499, base).state, 'spin');
  assert.equal(b.update(1500, base).state, 'pause');
});

test('repeating an action restarts it with a new since', () => {
  const b = brain();
  b.update(0, base);
  b.event(100, 'click');
  const first = b.update(100, base);
  b.event(2500, 'click');
  const second = b.update(2500, base);
  assert.equal(first.since, 100);
  assert.equal(second.state, 'happy');
  assert.equal(second.since, 2500);
});

test('no gotIt when thinking stops because the app is hung (the gate gave up)', () => {
  const b = brain();
  assert.equal(b.update(0, { ...base, thinking: true }).state, 'think');
  assert.equal(b.update(100, { ...base, thinkingGaveUp: true }).state, 'pause');
});
