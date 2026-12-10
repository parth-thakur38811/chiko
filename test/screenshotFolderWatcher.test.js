const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { watchScreenshotFolder } = require('../src/main/screenshotFolderWatcher');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'blip-shots-'));

async function waitFor(cond, ms = 1500) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    if (cond()) return true;
    await sleep(25);
  }
  return cond();
}

function start(folder) {
  const calls = [];
  const stop = watchScreenshotFolder({ folder, onShot: (p) => calls.push(p), pollMs: 50 });
  return { calls, stop };
}

test('does not fire for files that already existed', async () => {
  const dir = tmp();
  fs.writeFileSync(path.join(dir, 'old.png'), 'x');
  const w = start(dir);
  await sleep(400);
  w.stop();
  assert.equal(w.calls.length, 0);
});

test('fires once for a new png, even if it is written twice', async () => {
  const dir = tmp();
  const w = start(dir);
  await sleep(150);
  fs.writeFileSync(path.join(dir, 'shot.png'), 'x');
  await sleep(100);
  fs.appendFileSync(path.join(dir, 'shot.png'), 'y');
  await waitFor(() => w.calls.length > 0);
  await sleep(300);
  w.stop();
  assert.equal(w.calls.length, 1);
  assert.equal(path.basename(w.calls[0]), 'shot.png');
});

test('ignores non-image files and deletions', async () => {
  const dir = tmp();
  fs.writeFileSync(path.join(dir, 'pre.png'), 'x');
  const w = start(dir);
  await sleep(150);
  fs.writeFileSync(path.join(dir, 'notes.txt'), 'x');
  fs.unlinkSync(path.join(dir, 'pre.png'));
  await sleep(500);
  w.stop();
  assert.equal(w.calls.length, 0);
});

test('ignores an old image moved into the folder', async () => {
  const dir = tmp();
  const outside = tmp();
  const src = path.join(outside, 'vacation.png');
  fs.writeFileSync(src, 'x');
  const old = new Date(Date.now() - 60 * 60 * 1000);
  fs.utimesSync(src, old, old);
  const w = start(dir);
  await sleep(150);
  fs.renameSync(src, path.join(dir, 'vacation.png'));
  await sleep(500);
  w.stop();
  assert.equal(w.calls.length, 0);
});

test('waits for a missing folder to appear, then fires for a new png', async () => {
  const dir = path.join(tmp(), 'Screenshots');
  const w = start(dir);
  await sleep(150);
  fs.mkdirSync(dir);
  await sleep(250);
  fs.writeFileSync(path.join(dir, 'first.png'), 'x');
  const fired = await waitFor(() => w.calls.length > 0);
  w.stop();
  assert.equal(fired, true);
});

test('stop() prevents further calls', async () => {
  const dir = tmp();
  const w = start(dir);
  await sleep(150);
  w.stop();
  fs.writeFileSync(path.join(dir, 'late.png'), 'x');
  await sleep(400);
  assert.equal(w.calls.length, 0);
});
