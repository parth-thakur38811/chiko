'use strict';

const path = require('node:path');
const { app, screen, powerMonitor, Menu, Tray, nativeImage } = require('electron');
const { parseArgs } = require('./cliArgs');
const { createBrain } = require('../core/brain');
const { SIZES, loadSettings, saveSettings } = require('../core/settings');
const { createPetController } = require('./petController');
const { createPetWindow } = require('./petWindow');
const { buildMenuTemplate } = require('./menu');
const { createWin32 } = require('./win32');
const { createFlashWindow } = require('./flashWindow');
const { watchScreenshotFolder } = require('./screenshotFolderWatcher');
const { createThinkingGate } = require('../core/thinkingGate');
const { createDeduper, createClipboardTracker } = require('../core/screenshotRules');
const { createFullscreenGate } = require('../core/fullscreenGate');
const { LOGIN_ITEM_NAME, loginItemFor } = require('./loginItem');

const args = parseArgs(process.argv);
const now = () => performance.now();
const log = (...parts) => {
  if (args.verbose) console.log(new Date().toISOString().slice(11, 23), ...parts);
};

// Runs fn over and over; fn returns how long to wait before its next run. A run that
// throws must not raise Electron's blocking error box (which would freeze the pet): log
// the first failure of each loop and keep going. Returns a function that runs it now.
function repeat(name, firstDelayMs, fn) {
  let reported = false;
  let timer = null;
  const run = () => {
    clearTimeout(timer);
    let next = firstDelayMs;
    try {
      next = fn();
    } catch (err) {
      if (!reported) console.error('[chiko]', name, 'failed:', err);
      reported = true;
    }
    timer = setTimeout(run, next);
  };
  timer = setTimeout(run, firstDelayMs);
  return run;
}
const every = (ms, name, fn) => repeat(name, ms, () => { fn(); return ms; });

// Only one Chiko at a time: a second launch just exits.
if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.whenReady().then(start);
}

function start() {
  const settingsFile = path.join(app.getPath('userData'), 'settings.json');
  const settings = loadSettings(settingsFile);
  const save = () => {
    if (!saveSettings(settingsFile, settings)) console.error('[chiko] could not save', settingsFile);
  };
  // "Start with Windows" mirrors what Windows will really do (the entry may have been
  // removed in Task Manager, or point at another copy of Chiko).
  const loginItem = loginItemFor({
    isPackaged: app.isPackaged,
    execPath: process.execPath,
    appPath: app.getAppPath(),
    portableExe: process.env.PORTABLE_EXECUTABLE_FILE,
  });
  settings.startWithWindows = app.getLoginItemSettings(loginItem).executableWillLaunchAtLogin;

  const win = createPetWindow(SIZES[settings.size]);
  const win32 = createWin32();
  const flashWindow = createFlashWindow();
  const applyCaptureProtection = () => {
    const hide = settings.hideFromCapture && !args.capturable;
    win.setContentProtection(hide);
    flashWindow.setHideFromCapture(hide);
  };
  applyCaptureProtection();

  let hovered = false;
  let idleSec = 0;
  let thinking = false;
  let thinkingGaveUp = false;
  let hidden = false;
  const handle = win.getNativeWindowHandle();
  const petHwnd = Number(handle.length >= 8 ? handle.readBigUInt64LE(0) : handle.readUInt32LE(0));

  const controller = createPetController({
    brain: createBrain(),
    screen,
    sizePx: SIZES[settings.size],
    displayId: settings.displayId,
    stayPut: settings.stayPut || args.stayPut,
    // Always setBounds, never setPosition: at 125% scaling setPosition grows the window
    // by a pixel or two on every call (an Electron rounding bug).
    setBounds: (bounds) => win.setBounds(bounds),
    setVisible: (visible) => (visible ? win.showInactive() : win.hide()),
    send: (channel, payload) => {
      if (!win.isDestroyed()) win.webContents.send(channel, payload);
      if (channel === 'pet:state') log('state', payload.state);
    },
  });

  // ---- Menu (right-click on the pet, and the tray icon) ----
  const tray = new Tray(nativeImage.createFromPath(path.join(__dirname, '..', '..', 'assets', 'tray.png')));
  tray.setToolTip('Chiko');
  tray.on('click', () => tray.popUpContextMenu());
  let menu = null;

  function rebuildMenu() {
    menu = Menu.buildFromTemplate(buildMenuTemplate(settings, onMenuAction));
    tray.setContextMenu(menu);
  }

  function onMenuAction(action, value) {
    switch (action) {
      case 'wave':
      case 'jump':
      case 'spin':
        controller.event(now(), action);
        return;
      case 'size':
        settings.size = value;
        controller.setSize(SIZES[value]);
        break;
      case 'stayPut':
        settings.stayPut = value;
        controller.setStayPut(value || args.stayPut);
        break;
      case 'hideFromCapture':
        settings.hideFromCapture = value;
        applyCaptureProtection();
        break;
      case 'startWithWindows':
        settings.startWithWindows = value;
        app.setLoginItemSettings({ openAtLogin: value, name: LOGIN_ITEM_NAME, ...loginItem });
        break;
      case 'quit':
        app.quit();
        return;
      default:
        return;
    }
    save();
    rebuildMenu();
  }
  rebuildMenu();

  // ---- Renderer messages (only from the pet's own page) ----
  // Interactions tick at once: while asleep or hidden the tick loop runs slowly.
  win.once('ready-to-show', () => win.showInactive());
  const ipc = win.webContents.ipc;
  ipc.on('pet:ready', () => controller.resend());
  ipc.on('pet:set-ignore', (_e, ignore) => win.setIgnoreMouseEvents(ignore, { forward: true }));
  ipc.on('pet:hover', (_e, isOver) => {
    hovered = isOver;
    tickNow();
  });
  ipc.on('pet:drag-start', () => {
    controller.startDrag();
    tickNow();
  });
  ipc.on('pet:drag-end', () => {
    controller.endDrag();
    if (settings.displayId !== controller.getDisplayId()) {
      settings.displayId = controller.getDisplayId();
      save();
    }
  });
  ipc.on('pet:click', () => {
    controller.event(now(), 'click');
    tickNow();
  });
  ipc.on('pet:context-menu', () => menu.popup({ window: win }));

  // ---- Windows detectors ----
  const gate = createThinkingGate();
  every(200, 'busy-cursor check', () => {
    thinking = gate.update(now(), win32.isCursorBusy());
    thinkingGaveUp = gate.gaveUp();
  });
  // Full screen on the pet's monitor hides it, after two checks in a row (a snipping
  // overlay comes and goes). Our own full-screen flash doesn't count.
  const fullscreenGate = createFullscreenGate();
  every(1000, 'full-screen check', () => {
    if (flashWindow.isShowing()) return;
    hidden = fullscreenGate.update(win32.isFullscreenAppActive(petHwnd));
    if (hidden) hovered = false; // no mouseleave reaches a hidden window
  });

  // ---- Screenshots: a new file in the Screenshots folder, or a bare image on the clipboard ----
  const dedupe = createDeduper();
  const onScreenshot = (source) => {
    const t = now();
    if (!dedupe.shouldFire(t)) return;
    log('screenshot via', source);
    // A snip usually lands just as its full-screen overlay closes: look again now.
    if (hidden && !flashWindow.isShowing() && !win32.isFullscreenAppActive(petHwnd)) hidden = fullscreenGate.update(false);
    controller.event(t, 'screenshot');
  };
  const clipboardTracker = createClipboardTracker({
    getSequence: win32.getClipboardSequence,
    getFormats: win32.getClipboardFormats,
  });
  every(500, 'clipboard check', () => { if (clipboardTracker.poll()) onScreenshot('clipboard'); });
  const screenshotsDir = args.screenshotsDir ?? win32.getScreenshotsFolder() ?? path.join(app.getPath('pictures'), 'Screenshots');
  const stopWatching = watchScreenshotFolder({ folder: screenshotsDir, onShot: () => onScreenshot('file') });
  app.on('will-quit', stopWatching);
  log('watching', screenshotsDir);

  // ---- Loops ----
  every(1000, 'idle check', () => { idleSec = powerMonitor.getSystemIdleTime(); });
  // About 60 ticks a second; 4 while asleep or hidden, when nothing moves.
  const QUIET_STATES = new Set(['sleep', 'hidden']);
  const tickNow = repeat('tick', 16, () => {
    const { snapshot, display } = controller.tick(now(), { thinking, thinkingGaveUp, idleSec, hidden, hovered });
    if (snapshot.flash) {
      log('flash on display', display.id);
      flashWindow.flash(display);
    }
    return QUIET_STATES.has(snapshot.state) ? 250 : 16;
  });
  setInterval(() => {
    if (!win.isDestroyed()) win.setAlwaysOnTop(true, 'screen-saver');
  }, 5000);
  if (args.verbose) setInterval(() => log('bounds', JSON.stringify(win.getBounds())), 5000);
}

app.on('window-all-closed', () => app.quit());
