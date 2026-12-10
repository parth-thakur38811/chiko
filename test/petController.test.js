const test = require('node:test');
const assert = require('node:assert/strict');
const { createPetController } = require('../src/main/petController');

const d = (id, x, y, w, h, wa) => ({ id, bounds: { x, y, width: w, height: h }, workArea: wa ?? { x, y, width: w, height: h } });
const D1 = d(1, 0, 0, 1920, 1080, { x: 0, y: 0, width: 1920, height: 1032 });
const D2 = d(2, 1920, 0, 1920, 1080, { x: 1920, y: 0, width: 1920, height: 1040 });
const sig = { thinking: false, idleSec: 0, hidden: false, hovered: false };

function fakeBrain(state) {
  const b = { state, since: 0, turnAround: false, inputs: [], events: [] };
  b.update = (now, inputs) => {
    b.inputs.push(inputs);
    const snap = { state: b.state, since: b.since, turnAround: b.turnAround, flash: false };
    b.turnAround = false;
    return snap;
  };
  b.event = (now, type) => b.events.push(type);
  return b;
}

function fakeScreen(displays, primaryId = 1) {
  const s = { displays, cursor: { x: 0, y: 0 } };
  s.getAllDisplays = () => s.displays;
  s.getPrimaryDisplay = () => s.displays.find((x) => x.id === primaryId) || s.displays[0];
  s.getCursorScreenPoint = () => s.cursor;
  return s;
}

function setup({ state = 'pause', displays = [D1], displayId = null, sizePx = 96 } = {}) {
  const brain = fakeBrain(state);
  const screen = fakeScreen(displays);
  const bounds = [];
  const visible = [];
  const sent = [];
  const c = createPetController({
    brain, screen, sizePx, displayId,
    setBounds: (b) => bounds.push(b),
    setVisible: (v) => visible.push(v),
    send: (ch, p) => sent.push([ch, p]),
  });
  return { c, brain, screen, bounds, visible, sent };
}

function ticks(c, from, to, step = 20) {
  let r;
  for (let t = from; t <= to; t += step) r = c.tick(t, sig);
  return r;
}

test('starts on the ground at the center of the saved display', () => {
  const { c, bounds } = setup();
  c.tick(0, sig);
  assert.deepEqual(bounds.at(-1), { x: 864, y: 782, width: 192, height: 250 });
});

test('walk moves right about 40 px/s at 96 px', () => {
  const { c, bounds } = setup({ state: 'walk' });
  ticks(c, 0, 1000);
  assert.ok(Math.abs(bounds.at(-1).x - 904) <= 1, `x was ${bounds.at(-1).x}`);
});

test('speed scales with size', () => {
  const { c, bounds } = setup({ state: 'walk', sizePx: 128 });
  ticks(c, 0, 1000);
  assert.ok(Math.abs(bounds.at(-1).x - 885) <= 1, `x was ${bounds.at(-1).x}`);
});

test('turnAround flips facing and sends pet:config', () => {
  const { c, brain, bounds, sent } = setup({ state: 'walk' });
  c.tick(0, sig);
  brain.turnAround = true;
  ticks(c, 20, 1020);
  assert.deepEqual(sent.filter(([ch]) => ch === 'pet:config').at(-1), ['pet:config', { sizePx: 96, facing: 'left' }]);
  assert.ok(bounds.at(-1).x < 864, 'walked left');
});

test('drag follows the cursor with the grab offset; release in the air falls and lands on the ground', () => {
  const { c, brain, screen, bounds } = setup();
  c.tick(0, sig);
  screen.cursor = { x: 960, y: 1000 };
  c.startDrag();
  screen.cursor = { x: 700, y: 500 };
  c.tick(20, sig);
  assert.equal(brain.inputs.at(-1).held, true);
  assert.deepEqual(bounds.at(-1), { x: 604, y: 282, width: 192, height: 250 });
  c.endDrag();
  c.tick(40, sig);
  assert.equal(brain.inputs.at(-1).held, false);
  assert.equal(brain.inputs.at(-1).onGround, false);
  ticks(c, 60, 2000);
  assert.equal(brain.inputs.at(-1).onGround, true);
  assert.equal(bounds.at(-1).y, 782);
});

test('release over the taskbar snaps to the ground', () => {
  const { c, brain, screen, bounds } = setup();
  c.tick(0, sig);
  screen.cursor = { x: 960, y: 1000 };
  c.startDrag();
  screen.cursor = { x: 960, y: 1070 };
  c.tick(20, sig);
  c.endDrag();
  c.tick(40, sig);
  assert.equal(brain.inputs.at(-1).onGround, true);
  assert.equal(bounds.at(-1).y, 782);
});

test('release on another display adopts it', () => {
  const { c, screen, bounds } = setup({ displays: [D1, D2] });
  c.tick(0, sig);
  screen.cursor = { x: 960, y: 1000 };
  c.startDrag();
  screen.cursor = { x: 2500, y: 900 };
  c.tick(20, sig);
  c.endDrag();
  ticks(c, 40, 2000);
  assert.equal(c.getDisplayId(), 2);
  assert.equal(bounds.at(-1).y, 1040 - 250);
});

test('display removed: the pet moves to the primary display ground', () => {
  const { c, screen, bounds } = setup({ displays: [D1, D2], displayId: 2 });
  c.tick(0, sig);
  assert.equal(bounds.at(-1).x, 2880 - 96);
  screen.displays = [D1];
  c.tick(20, sig);
  assert.equal(c.getDisplayId(), 1);
  assert.deepEqual(bounds.at(-1), { x: 864, y: 782, width: 192, height: 250 });
});

test('taskbar height change moves the ground', () => {
  const { c, screen, bounds } = setup();
  c.tick(0, sig);
  screen.displays = [d(1, 0, 0, 1920, 1080, { x: 0, y: 0, width: 1920, height: 1000 })];
  c.tick(20, sig);
  assert.equal(bounds.at(-1).y, 1000 - 250);
});

test('setBounds always gets integer x/y and the same width/height', () => {
  const { c, bounds } = setup({ state: 'walk' });
  ticks(c, 0, 3000, 16);
  assert.ok(bounds.length > 50);
  for (const b of bounds) {
    assert.ok(Number.isInteger(b.x) && Number.isInteger(b.y), JSON.stringify(b));
    assert.equal(b.width, 192);
    assert.equal(b.height, 250);
  }
});

test('setBounds is only called when the rectangle changes', () => {
  const { c, bounds } = setup();
  ticks(c, 0, 1000);
  assert.equal(bounds.length, 1);
});

test('pet:state is sent only on a state/since change', () => {
  const { c, brain, sent } = setup();
  const states = () => sent.filter(([ch]) => ch === 'pet:state').length;
  ticks(c, 0, 500);
  assert.equal(states(), 1);
  brain.state = 'happy';
  brain.since = 600;
  c.tick(600, sig);
  c.tick(620, sig);
  assert.equal(states(), 2);
  brain.since = 700;
  c.tick(700, sig);
  assert.equal(states(), 3);
  assert.deepEqual(sent.filter(([ch]) => ch === 'pet:state').at(-1), ['pet:state', { state: 'happy', since: 700 }]);
});

test('hidden calls setVisible(false) once and setVisible(true) when it ends', () => {
  const { c, brain, visible } = setup();
  c.tick(0, sig);
  brain.state = 'hidden';
  c.tick(20, sig);
  c.tick(40, sig);
  assert.deepEqual(visible, [false]);
  brain.state = 'pause';
  c.tick(60, sig);
  assert.deepEqual(visible, [false, true]);
});

test('events go to the brain', () => {
  const { c, brain } = setup();
  c.event(0, 'click');
  assert.deepEqual(brain.events, ['click']);
});

test('stayPut and hovered reach the brain', () => {
  const { c, brain } = setup();
  c.setStayPut(true);
  c.tick(0, { ...sig, hovered: true });
  assert.equal(brain.inputs.at(-1).stayPut, true);
  assert.equal(brain.inputs.at(-1).hovered, true);
});

test('resend repeats the current state and config (for a renderer that just loaded)', () => {
  const { c, sent } = setup();
  c.tick(0, sig);
  sent.length = 0;
  c.resend();
  assert.deepEqual(sent, [['pet:config', { sizePx: 96, facing: 'right' }], ['pet:state', { state: 'pause', since: 0 }]]);
});

test('passes thinkingGaveUp through to the brain', () => {
  const { c, brain } = setup();
  c.tick(0, { ...sig, thinkingGaveUp: true });
  assert.equal(brain.inputs.at(-1).thinkingGaveUp, true);
});

test('hiding while held drops the pet, so it is not stuck to the cursor afterwards', () => {
  const { c, brain, screen } = setup();
  c.tick(0, sig);
  screen.cursor = { x: 960, y: 900 };
  c.startDrag();
  c.tick(20, sig);
  assert.equal(brain.inputs.at(-1).held, true);
  c.tick(40, { ...sig, hidden: true });
  screen.cursor = { x: 200, y: 300 };
  c.tick(60, sig);
  assert.equal(brain.inputs.at(-1).held, false);
});

// 1920x1080 at 125% is 1536x864 DIP; this one sits left of and above the primary.
const NEG = d(3, -1536, -200, 1536, 864, { x: -1536, y: -200, width: 1536, height: 816 });

test('on a 125% monitor at negative coordinates the pet stands on its taskbar', () => {
  const { c, bounds } = setup({ displays: [D1, NEG], displayId: 3 });
  c.tick(0, sig);
  assert.deepEqual(bounds.at(-1), { x: -864, y: 366, width: 192, height: 250 });
});

test('walking with uneven frame times keeps bounds whole numbers and the size fixed', () => {
  const { c, bounds } = setup({ state: 'walk', displays: [D1, NEG], displayId: 3 });
  for (let t = 0; t <= 4000; t += 7.3) c.tick(t, sig);
  assert.ok(bounds.length > 100);
  for (const b of bounds) {
    assert.ok([b.x, b.y].every(Number.isInteger), JSON.stringify(b));
    assert.deepEqual([b.width, b.height], [192, 250]);
  }
});
