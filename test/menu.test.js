const test = require('node:test');
const assert = require('node:assert/strict');
const { buildMenuTemplate } = require('../src/main/menu');

const settings = { size: 'large', stayPut: true, hideFromCapture: false, startWithWindows: false, displayId: null };
const build = () => {
  const calls = [];
  const items = buildMenuTemplate(settings, (action, value) => calls.push([action, value]));
  return { items, calls, byLabel: (label) => items.find((i) => i.label === label) };
};

test('items come out in order', () => {
  const { items } = build();
  assert.deepEqual(items.map((i) => i.label || i.type), ['Wave', 'Jump', 'Spin', 'separator', 'Size', 'Stay put', 'Hide from screenshots', 'Start with Windows', 'separator', 'Quit Chiko']);
});

test('the size submenu marks the current size', () => {
  const { byLabel } = build();
  const sizes = byLabel('Size').submenu;
  assert.deepEqual(sizes.map((s) => [s.label, s.type, s.checked]), [['Small', 'radio', false], ['Medium', 'radio', false], ['Large', 'radio', true]]);
});

test('checkboxes reflect the settings', () => {
  const { byLabel } = build();
  assert.deepEqual(['Stay put', 'Hide from screenshots', 'Start with Windows'].map((l) => [byLabel(l).type, byLabel(l).checked]), [['checkbox', true], ['checkbox', false], ['checkbox', false]]);
});

test('clicking items reports the action and the new value', () => {
  const { byLabel, calls } = build();
  byLabel('Wave').click();
  byLabel('Jump').click();
  byLabel('Spin').click();
  byLabel('Size').submenu[0].click();
  byLabel('Stay put').click();
  byLabel('Hide from screenshots').click();
  byLabel('Start with Windows').click();
  byLabel('Quit Chiko').click();
  assert.deepEqual(calls, [
    ['wave', undefined], ['jump', undefined], ['spin', undefined], ['size', 'small'],
    ['stayPut', false], ['hideFromCapture', true], ['startWithWindows', true], ['quit', undefined],
  ]);
});
