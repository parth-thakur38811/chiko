const test = require('node:test');
const assert = require('node:assert/strict');
const { parseArgs } = require('../src/main/cliArgs');

test('no flags: everything off', () => {
  assert.deepEqual(parseArgs(['electron.exe', '.']), { verbose: false, capturable: false, stayPut: false, screenshotsDir: null });
});

test('reads --verbose, --capturable and --screenshots-dir', () => {
  assert.deepEqual(parseArgs(['electron.exe', '.', '--verbose', '--capturable', '--screenshots-dir=C:\\x']), { verbose: true, capturable: true, stayPut: false, screenshotsDir: 'C:\\x' });
});

test('an empty --screenshots-dir is ignored', () => {
  assert.equal(parseArgs(['--screenshots-dir=']).screenshotsDir, null);
});

test('reads --stay-put', () => {
  assert.equal(parseArgs(['electron.exe', '.', '--stay-put']).stayPut, true);
});
