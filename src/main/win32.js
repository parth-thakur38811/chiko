'use strict';

// A few small Windows questions, asked through koffi (no native build step):
//   - is the mouse cursor the "busy" or "app starting" cursor?   -> thinking
//   - is a full-screen app (game, video, presentation) in front? -> hide
//   - has the clipboard changed, and what kinds of data are on it? -> screenshot check
//     (only which formats are available: the clipboard is never opened or read)
//   - where is the Screenshots folder? (it can be moved apart from Pictures)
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
// petMonitor: the rect of the monitor the pet is on, if known; a full-screen app on
// another monitor leaves the pet alone. (QUNS states can't say which monitor.)
function judgeFullscreen({ quns, foreground, petMonitor = null }) {
  if (SURE_FULLSCREEN_STATES.has(quns)) return true;
  if (!foreground || DESKTOP_CLASSES.has(foreground.className)) return false;
  const { rect, monitor, maximized } = foreground;
  if (petMonitor && !sameRect(monitor, petMonitor)) return false;
  const covers = rect.left <= monitor.left && rect.top <= monitor.top && rect.right >= monitor.right && rect.bottom >= monitor.bottom;
  if (!covers) return false;
  // With an auto-hidden taskbar a maximized window covers the monitor too, but its frame
  // hangs past the edges; a full-screen one (or a borderless maximized game) sits on them.
  const overhangs = rect.left < monitor.left || rect.top < monitor.top || rect.right > monitor.right || rect.bottom > monitor.bottom;
  return !(maximized && overhangs);
}

const sameRect = (a, b) => a.left === b.left && a.top === b.top && a.right === b.right && a.bottom === b.bottom;

const stubs = () => ({
  isCursorBusy: () => false,
  isFullscreenAppActive: () => false,
  getClipboardSequence: () => 0,
  getClipboardFormats: () => [],
  getScreenshotsFolder: () => null,
});

function createWin32({ platform = process.platform, log = console.warn } = {}) {
  if (platform !== 'win32') {
    log('[chiko] not on Windows: thinking, full-screen hiding and clipboard detection are off');
    return stubs();
  }
  try {
    const koffi = require('koffi');
    const user32 = koffi.load('user32.dll');
    const shell32 = koffi.load('shell32.dll');
    const ole32 = koffi.load('ole32.dll');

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

    // The known-folder API hands back a string we must free with CoTaskMemFree.
    const GUID = koffi.struct({ Data1: 'uint32', Data2: 'uint16', Data3: 'uint16', Data4: koffi.array('uint8', 8) });
    const CoTaskMemFree = ole32.func('__stdcall', 'CoTaskMemFree', 'void', ['void *']);
    const TaskMemStr16 = koffi.disposable('str16', (ptr) => CoTaskMemFree(ptr));
    const SHGetKnownFolderPath = shell32.func('__stdcall', 'SHGetKnownFolderPath', 'long',
      [koffi.pointer(GUID), 'uint32', 'uintptr', koffi.out(koffi.pointer(TaskMemStr16))]);
    const FOLDERID_Screenshots = { Data1: 0xb7bede81, Data2: 0xdf94, Data3: 0x4682, Data4: [0xa7, 0xd8, 0x57, 0xa5, 0x26, 0x20, 0xb8, 0x6f] };
    const KF_FLAG_DONT_VERIFY = 0x4000; // the path even if the folder doesn't exist yet

    function monitorOf(hwnd) {
      const info = { cbSize: monitorInfoSize, rcMonitor: {}, rcWork: {}, dwFlags: 0 };
      return GetMonitorInfoW(MonitorFromWindow(hwnd, MONITOR_DEFAULTTONEAREST), info) ? info.rcMonitor : null;
    }

    function foregroundWindow() {
      const hwnd = GetForegroundWindow();
      if (!hwnd) return null;
      const rect = {};
      if (!GetWindowRect(hwnd, rect)) return null;
      const monitor = monitorOf(hwnd);
      if (!monitor) return null;
      const name = Buffer.alloc(512);
      const length = GetClassNameW(hwnd, name, 256);
      return { rect, monitor, className: name.toString('utf16le', 0, length * 2), maximized: !!IsZoomed(hwnd) };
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
      // petHwnd: the pet window's handle (a number), so only its own monitor counts.
      isFullscreenAppActive(petHwnd = 0) {
        const state = [0];
        const quns = SHQueryUserNotificationState(state) === 0 ? state[0] : 0; // S_OK only
        const petMonitor = petHwnd ? monitorOf(petHwnd) : null;
        return judgeFullscreen({ quns, foreground: foregroundWindow(), petMonitor });
      },
      getClipboardSequence: () => GetClipboardSequenceNumber(),
      getClipboardFormats: () => clipboardKinds
        .filter(([, ids]) => ids.some((id) => id && IsClipboardFormatAvailable(id)))
        .map(([name]) => name),
      getScreenshotsFolder() {
        const out = [null];
        return SHGetKnownFolderPath(FOLDERID_Screenshots, KF_FLAG_DONT_VERIFY, 0, out) === 0 && out[0] ? out[0] : null;
      },
    };
  } catch (err) {
    log('[chiko] Windows detectors unavailable:', err.message);
    return stubs();
  }
}

module.exports = { createWin32, judgeFullscreen };
