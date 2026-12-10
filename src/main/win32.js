'use strict';

// Three small Windows questions, asked through koffi (no native build step):
//   - is the mouse cursor the "busy" or "app starting" cursor?   -> thinking
//   - is a full-screen app (game, video, presentation) in front? -> hide
//   - has the clipboard changed, and what kinds of data are on it? -> screenshot check
//     (only which formats are available: the clipboard is never opened or read)
// Anywhere else, or if koffi will not load, every answer is a harmless "no".

const IDC_WAIT = 32514;
const IDC_APPSTARTING = 32650;
// SHQueryUserNotificationState: QUNS_RUNNING_D3D_FULL_SCREEN, QUNS_PRESENTATION_MODE.
// QUNS_BUSY (2) is not enough on its own: Windows also reports it while any topmost
// full-screen overlay exists (screen recorders, GPU overlays), even with Notepad in front.
const SURE_FULLSCREEN_STATES = new Set([3, 4]);
const DESKTOP_CLASSES = new Set(['Progman', 'WorkerW']);

// quns: SHQueryUserNotificationState value. foreground: { rect, monitor, className,
// maximized } for the foreground window (rects as { left, top, right, bottom }), or null.
function judgeFullscreen({ quns, foreground }) {
  if (SURE_FULLSCREEN_STATES.has(quns)) return true;
  if (!foreground || DESKTOP_CLASSES.has(foreground.className)) return false;
  const { rect, monitor, maximized } = foreground;
  const covers = rect.left <= monitor.left && rect.top <= monitor.top && rect.right >= monitor.right && rect.bottom >= monitor.bottom;
  if (!covers) return false;
  // With an auto-hidden taskbar a maximized window covers the monitor too, but its frame
  // hangs past the edges; a full-screen one (or a borderless maximized game) sits on them.
  const overhangs = rect.left < monitor.left || rect.top < monitor.top || rect.right > monitor.right || rect.bottom > monitor.bottom;
  return !(maximized && overhangs);
}

const stubs = () => ({
  isCursorBusy: () => false,
  isFullscreenAppActive: () => false,
  getClipboardSequence: () => 0,
  getClipboardFormats: () => [],
});

function createWin32({ platform = process.platform, log = console.warn } = {}) {
  if (platform !== 'win32') {
    log('[blip] not on Windows: thinking, full-screen hiding and clipboard detection are off');
    return stubs();
  }
  try {
    const koffi = require('koffi');
    const user32 = koffi.load('user32.dll');
    const shell32 = koffi.load('shell32.dll');

    // Anonymous structs, so a second createWin32() in one process cannot clash on type names.
    const POINT = koffi.struct({ x: 'long', y: 'long' });
    const CURSORINFO = koffi.struct({ cbSize: 'uint32', flags: 'uint32', hCursor: 'uintptr', ptScreenPos: POINT });
    const RECT = koffi.struct({ left: 'long', top: 'long', right: 'long', bottom: 'long' });
    const MONITORINFO = koffi.struct({ cbSize: 'uint32', rcMonitor: RECT, rcWork: RECT, dwFlags: 'uint32' });

    const GetCursorInfo = user32.func('__stdcall', 'GetCursorInfo', 'bool', [koffi.inout(koffi.pointer(CURSORINFO))]);
    const LoadCursorW = user32.func('__stdcall', 'LoadCursorW', 'uintptr', ['uintptr', 'uintptr']);
    const GetClipboardSequenceNumber = user32.func('__stdcall', 'GetClipboardSequenceNumber', 'uint32', []);
    const IsClipboardFormatAvailable = user32.func('__stdcall', 'IsClipboardFormatAvailable', 'bool', ['uint32']);
    const RegisterClipboardFormatW = user32.func('__stdcall', 'RegisterClipboardFormatW', 'uint32', ['str16']);
    // Clipboard formats, named the way isScreenshotClipboard() expects.
    const CF_BITMAP = 2, CF_DIB = 8, CF_DIBV5 = 17, CF_TEXT = 1, CF_UNICODETEXT = 13;
    const clipboardKinds = [
      ['image/png', [CF_BITMAP, CF_DIB, CF_DIBV5, RegisterClipboardFormatW('PNG')]],
      ['text/plain', [CF_TEXT, CF_UNICODETEXT]],
      ['text/html', [RegisterClipboardFormatW('HTML Format')]],
      ['text/rtf', [RegisterClipboardFormatW('Rich Text Format')]],
    ];
    const SHQueryUserNotificationState = shell32.func('__stdcall', 'SHQueryUserNotificationState', 'long', [koffi.out(koffi.pointer('int'))]);
    const GetForegroundWindow = user32.func('__stdcall', 'GetForegroundWindow', 'uintptr', []);
    const GetWindowRect = user32.func('__stdcall', 'GetWindowRect', 'bool', ['uintptr', koffi.out(koffi.pointer(RECT))]);
    const MonitorFromWindow = user32.func('__stdcall', 'MonitorFromWindow', 'uintptr', ['uintptr', 'uint32']);
    const GetMonitorInfoW = user32.func('__stdcall', 'GetMonitorInfoW', 'bool', ['uintptr', koffi.inout(koffi.pointer(MONITORINFO))]);
    const GetClassNameW = user32.func('__stdcall', 'GetClassNameW', 'int', ['uintptr', 'char16_t *', 'int']);
    const IsZoomed = user32.func('__stdcall', 'IsZoomed', 'bool', ['uintptr']);
    const MONITOR_DEFAULTTONEAREST = 2;
    const monitorInfoSize = koffi.sizeof(MONITORINFO);

    function foregroundWindow() {
      const hwnd = GetForegroundWindow();
      if (!hwnd) return null;
      const rect = {};
      if (!GetWindowRect(hwnd, rect)) return null;
      const info = { cbSize: monitorInfoSize, rcMonitor: {}, rcWork: {}, dwFlags: 0 };
      if (!GetMonitorInfoW(MonitorFromWindow(hwnd, MONITOR_DEFAULTTONEAREST), info)) return null;
      const name = Buffer.alloc(512);
      const length = GetClassNameW(hwnd, name, 256);
      return { rect, monitor: info.rcMonitor, className: name.toString('utf16le', 0, length * 2), maximized: !!IsZoomed(hwnd) };
    }

    // Shared system cursors: an app showing the hourglass uses exactly these handles.
    const busyCursors = new Set([LoadCursorW(0, IDC_WAIT), LoadCursorW(0, IDC_APPSTARTING)].map(String));
    const cbSize = koffi.sizeof(CURSORINFO);

    return {
      isCursorBusy() {
        const info = { cbSize, flags: 0, hCursor: 0, ptScreenPos: { x: 0, y: 0 } };
        if (!GetCursorInfo(info)) return false;
        return busyCursors.has(String(info.hCursor));
      },
      isFullscreenAppActive() {
        const state = [0];
        const quns = SHQueryUserNotificationState(state) === 0 ? state[0] : 0; // S_OK only
        return judgeFullscreen({ quns, foreground: foregroundWindow() });
      },
      getClipboardSequence: () => GetClipboardSequenceNumber(),
      getClipboardFormats: () => clipboardKinds
        .filter(([, ids]) => ids.some((id) => id && IsClipboardFormatAvailable(id)))
        .map(([name]) => name),
    };
  } catch (err) {
    log('[blip] Windows detectors unavailable:', err.message);
    return stubs();
  }
}

module.exports = { createWin32, judgeFullscreen };
