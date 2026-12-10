const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { loadSettings, saveSettings, DEFAULTS, SIZES } = require('../src/core/settings');

const tmpFile = (content) => {
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'chiko-settings-')), 'settings.json');
  if (content !== undefined) fs.writeFileSync(file, content);
  return file;
};

test('sizes are 64, 96 and 128 px', () => {
  assert.deepEqual(SIZES, { small: 64, medium: 96, large: 128 });
});

test('a missing file gives the defaults', () => {
  assert.deepEqual(loadSettings(tmpFile()), DEFAULTS);
  assert.deepEqual(DEFAULTS, { size: 'medium', stayPut: false, hideFromCapture: true, startWithWindows: false, displayId: null });
});

test('a corrupt file gives the defaults', () => {
  assert.deepEqual(loadSettings(tmpFile('{nope')), DEFAULTS);
});

test('a partial file is merged with the defaults', () => {
  assert.deepEqual(loadSettings(tmpFile('{"size":"large"}')), { ...DEFAULTS, size: 'large' });
});

test('invalid fields fall back one by one', () => {
  assert.deepEqual(loadSettings(tmpFile('{"size":"huge","stayPut":"yes","displayId":7}')), { ...DEFAULTS, displayId: 7 });
});

test('a JSON value that is not an object gives the defaults', () => {
  assert.deepEqual(loadSettings(tmpFile('[1,2]')), DEFAULTS);
  assert.deepEqual(loadSettings(tmpFile('null')), DEFAULTS);
});

test('save then load round-trips, creating the directory', () => {
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'chiko-settings-')), 'nested', 'dir', 'settings.json');
  const s = { size: 'small', stayPut: true, hideFromCapture: false, startWithWindows: true, displayId: 3 };
  saveSettings(file, s);
  assert.deepEqual(loadSettings(file), s);
  assert.equal(fs.existsSync(file + '.tmp'), false);
});

test('a file saved with a byte-order mark still loads (PowerShell, old Notepad)', () => {
  assert.deepEqual(loadSettings(tmpFile('\uFEFF{"size":"large","stayPut":true}')), { ...DEFAULTS, size: 'large', stayPut: true });
});

test('saving reports true, and a save that cannot be written reports false instead of throwing', () => {
  const ok = tmpFile();
  assert.equal(saveSettings(ok, DEFAULTS), true);
  const blocked = tmpFile();
  fs.mkdirSync(blocked); // a folder sits where the file should go
  assert.equal(saveSettings(blocked, DEFAULTS), false);
  assert.equal(fs.existsSync(blocked + '.tmp'), false);
});
