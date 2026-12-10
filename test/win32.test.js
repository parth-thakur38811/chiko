const test = require('node:test');
const assert = require('node:assert/strict');
const { createWin32 } = require('../src/main/win32');

test('off Windows every detector is a harmless stub', () => {
  const w = createWin32({ platform: 'linux', log: () => {} });
  assert.equal(w.isCursorBusy(), false);
  assert.equal(w.isFullscreenAppActive(), false);
  assert.equal(w.getClipboardSequence(), 0);
  assert.deepEqual(w.getClipboardFormats(), []);
  assert.equal(w.getScreenshotsFolder(), null);
});

test('on Windows the real detectors answer without throwing', { skip: process.platform !== 'win32' }, () => {
  const w = createWin32();
  assert.equal(typeof w.isCursorBusy(), 'boolean');
  assert.equal(typeof w.isFullscreenAppActive(), 'boolean');
  const seq = w.getClipboardSequence();
  assert.ok(Number.isInteger(seq) && seq >= 0, String(seq)); // 0 in a session with no clipboard (CI, services)
  const formats = w.getClipboardFormats();
  assert.ok(Array.isArray(formats));
  for (const name of formats) assert.ok(['image/png', 'text/plain', 'text/html', 'text/rtf'].includes(name), name);
  const shots = w.getScreenshotsFolder();
  assert.ok(typeof shots === 'string' && /^[A-Za-z]:\\/.test(shots), String(shots));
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

test('a full-screen app on another monitor does not hide the pet', () => {
  const other = { left: 1920, top: 0, right: 3840, bottom: 1080 };
  const onOther = { rect: other, monitor: other, className: 'Chrome_WidgetWin_1', maximized: false };
  assert.equal(judgeFullscreen({ quns: 1, foreground: onOther, petMonitor: monitor }), false);
  assert.equal(judgeFullscreen({ quns: 1, foreground: app({ left: 0, top: 0, right: 1920, bottom: 1080 }), petMonitor: monitor }), true);
});
