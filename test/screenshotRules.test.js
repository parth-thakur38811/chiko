const test = require('node:test');
const assert = require('node:assert/strict');
const { isScreenshotClipboard, isScreenshotFile, createDeduper, createClipboardTracker } = require('../src/core/screenshotRules');

test('a clipboard holding only an image counts as a screenshot', () => {
  assert.equal(isScreenshotClipboard(['image/png']), true);
});

test('an image copied from a web page (with HTML) does not count', () => {
  assert.equal(isScreenshotClipboard(['text/html', 'image/png']), false);
});

test('an image with text alongside does not count', () => {
  assert.equal(isScreenshotClipboard(['image/png', 'text/plain']), false);
});

test('an empty clipboard does not count', () => {
  assert.equal(isScreenshotClipboard([]), false);
});

test('png and jpg files count as screenshots, case-insensitively', () => {
  assert.equal(isScreenshotFile('Screenshot 2026-12-10 101500.png'), true);
  assert.equal(isScreenshotFile('a.JPG'), true);
  assert.equal(isScreenshotFile('b.jpeg'), true);
});

test('non-images and temp files do not count', () => {
  assert.equal(isScreenshotFile('notes.txt'), false);
  assert.equal(isScreenshotFile('~tmp123.png'), false);
  assert.equal(isScreenshotFile('.hidden.png'), false);
});

test('two events within 3s count as one', () => {
  const dd = createDeduper();
  assert.equal(dd.shouldFire(0), true);
  assert.equal(dd.shouldFire(2999), false);
  assert.equal(dd.shouldFire(3000), true);
});

test('clipboard tracker fires only for a new image-only clipboard after the baseline', () => {
  const seqs = [5, 5, 6, 7];
  const fmts = [['image/png'], ['image/png'], ['image/png'], ['text/html', 'image/png']];
  let i = 0;
  const t = createClipboardTracker({ getSequence: () => seqs[i], getFormats: () => fmts[i] });
  const results = seqs.map((_, k) => { i = k; return t.poll(); });
  assert.deepEqual(results, [false, false, true, false]);
});

test('clipboard tracker never fires when the sequence number is unsupported (0)', () => {
  const t = createClipboardTracker({ getSequence: () => 0, getFormats: () => ['image/png'] });
  assert.deepEqual([t.poll(), t.poll()], [false, false]);
});
