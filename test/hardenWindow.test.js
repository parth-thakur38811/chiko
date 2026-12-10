const test = require('node:test');
const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');
const { hardenWindow } = require('../src/main/hardenWindow');

function fakeWindow() {
  const wc = new EventEmitter();
  wc.reloads = 0;
  wc.reload = () => { wc.reloads += 1; };
  wc.setWindowOpenHandler = (fn) => { wc.openHandler = fn; };
  return { webContents: wc, isDestroyed: () => false };
}

test('the page can neither navigate away nor open new windows', () => {
  const win = fakeWindow();
  hardenWindow(win);
  let prevented = false;
  win.webContents.emit('will-navigate', { preventDefault: () => { prevented = true; } }, 'https://example.com');
  assert.equal(prevented, true);
  assert.deepEqual(win.webContents.openHandler({ url: 'https://example.com' }), { action: 'deny' });
});

test('a crashed page reloads, but a page that keeps crashing is left alone', () => {
  let t = 0;
  const win = fakeWindow();
  hardenWindow(win, { now: () => t });
  for (let i = 0; i < 5; i++) { t += 1000; win.webContents.emit('render-process-gone', {}, { reason: 'crashed' }); }
  assert.equal(win.webContents.reloads, 3);
  t += 120000;
  win.webContents.emit('render-process-gone', {}, { reason: 'crashed' });
  assert.equal(win.webContents.reloads, 4);
});
