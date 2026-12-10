const test = require('node:test');
const assert = require('node:assert/strict');
const { createWin32 } = require('../src/main/win32');

test('off Windows every detector is a harmless stub', () => {
  const w = createWin32({ platform: 'linux', log: () => {} });
  assert.equal(w.isCursorBusy(), false);
  assert.equal(w.isFullscreenAppActive(), false);
  assert.equal(w.getClipboardSequence(), 0);
  assert.deepEqual(w.getClipboardFormats(), []);
});

test('on Windows the real detectors answer without throwing', { skip: process.platform !== 'win32' }, () => {
  const w = createWin32();
  assert.equal(typeof w.isCursorBusy(), 'boolean');
  assert.equal(typeof w.isFullscreenAppActive(), 'boolean');
  const seq = w.getClipboardSequence();
  assert.equal(typeof seq, 'number');
  assert.ok(seq > 0, 'Windows always has a clipboard sequence number');
  const formats = w.getClipboardFormats();
  assert.ok(Array.isArray(formats));
  for (const name of formats) assert.ok(['image/png', 'text/plain', 'text/html', 'text/rtf'].includes(name), name);
});

const { judgeFullscreen } = require('../src/main/win32');
const monitor = { left: 0, top: 0, right: 1920, bottom: 1080 };
const app = (rect, className = 'Chrome_WidgetWin_1', maximized = false) => ({ rect, monitor, className, maximized });

test('a foreground window covering its whole monitor is full screen', () => {
  assert.equal(judgeFullscreen({ quns: 2, foreground: app({ left: 0, top: 0, right: 1920, bottom: 1080 }) }), true);
  // borderless "maximized" games sit exactly on the monitor edges
  assert.equal(judgeFullscreen({ quns: 1, foreground: app({ left: 0, top: 0, right: 1920, bottom: 1080 }, 'UnityWndClass', true) }), true);
});

test('a maximized window with an auto-hidden taskbar is not full screen', () => {
  // its frame hangs 8-9 px past every edge of the monitor
  assert.equal(judgeFullscreen({ quns: 1, foreground: app({ left: -9, top: -9, right: 1929, bottom: 1089 }, 'Notepad', true) }), false);
});

test('"busy" alone is not full screen: a topmost overlay elsewhere must not hide the pet', () => {
  assert.equal(judgeFullscreen({ quns: 2, foreground: app({ left: 9, top: 183, right: 1159, bottom: 775 }, 'Notepad') }), false);
  assert.equal(judgeFullscreen({ quns: 2, foreground: app({ left: 0, top: 0, right: 1920, bottom: 1032 }) }), false); // maximized, taskbar visible
});

test('the desktop itself is never full screen', () => {
  for (const className of ['Progman', 'WorkerW']) {
    assert.equal(judgeFullscreen({ quns: 2, foreground: app({ ...monitor }, className) }), false);
  }
});

test('exclusive D3D full screen and presentation mode count whatever is in front', () => {
  assert.equal(judgeFullscreen({ quns: 3, foreground: null }), true);
  assert.equal(judgeFullscreen({ quns: 4, foreground: null }), true);
  assert.equal(judgeFullscreen({ quns: 5, foreground: null }), false);
});
