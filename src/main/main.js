'use strict';

const path = require('node:path');
const { app, screen, ipcMain, powerMonitor, Menu, Tray, nativeImage } = require('electron');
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

const args = parseArgs(process.argv);
const now = () => performance.now();
const log = (...parts) => {
  if (args.verbose) console.log(new Date().toISOString().slice(11, 23), ...parts);
};

// Only one Blip at a time: a second launch just exits.
// A polling loop that fails must not raise Electron's blocking error box (which would
// freeze the pet): log the first failure of each loop and keep going.
function every(ms, name, fn) {
  let reported = false;
  return setInterval(() => {
    try {
      fn();
    } catch (err) {
      if (!reported) console.error('[blip]', name, 'failed:', err);
      reported = true;
    }
  }, ms);
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.whenReady().then(start);
}

function start() {
  const settingsFile = path.join(app.getPath('userData'), 'settings.json');
  const settings = loadSettings(settingsFile);
  const save = () => saveSettings(settingsFile, settings);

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
  let hidden = false;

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
  tray.setToolTip('Blip');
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
        // Unpackaged (npm start), Windows must launch electron.exe with this app's folder.
        app.setLoginItemSettings({ openAtLogin: value, args: app.isPackaged ? [] : [app.getAppPath()] });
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

  // ---- Renderer messages ----
  win.once('ready-to-show', () => win.showInactive());
  ipcMain.on('pet:ready', () => controller.resend());
  ipcMain.on('pet:set-ignore', (_e, ignore) => win.setIgnoreMouseEvents(ignore, { forward: true }));
  ipcMain.on('pet:hover', (_e, isOver) => { hovered = isOver; });
  ipcMain.on('pet:drag-start', () => controller.startDrag());
  ipcMain.on('pet:drag-end', () => {
    controller.endDrag();
    if (settings.displayId !== controller.getDisplayId()) {
      settings.displayId = controller.getDisplayId();
      save();
    }
  });
  ipcMain.on('pet:click', () => controller.event(now(), 'click'));
  ipcMain.on('pet:context-menu', () => menu.popup({ window: win }));

  // ---- Windows detectors ----
  const gate = createThinkingGate();
  every(200, 'busy-cursor check', () => { thinking = gate.update(now(), win32.isCursorBusy()); });
  // Our own full-screen flash must not count as "a full-screen app is running".
  every(2000, 'full-screen check', () => {
    if (!flashWindow.isShowing()) hidden = win32.isFullscreenAppActive();
  });

  // ---- Screenshots: a new file in the Screenshots folder, or a bare image on the clipboard ----
  const dedupe = createDeduper();
  const onScreenshot = (source) => {
    const t = now();
    if (!dedupe.shouldFire(t)) return;
    log('screenshot via', source);
    controller.event(t, 'screenshot');
  };
  const clipboardTracker = createClipboardTracker({
    getSequence: win32.getClipboardSequence,
    getFormats: win32.getClipboardFormats,
  });
  every(500, 'clipboard check', () => { if (clipboardTracker.poll()) onScreenshot('clipboard'); });
  const screenshotsDir = args.screenshotsDir ?? path.join(app.getPath('pictures'), 'Screenshots');
  const stopWatching = watchScreenshotFolder({ folder: screenshotsDir, onShot: () => onScreenshot('file') });
  app.on('will-quit', stopWatching);
  log('watching', screenshotsDir);

  // ---- Loops ----
  every(1000, 'idle check', () => { idleSec = powerMonitor.getSystemIdleTime(); });
  every(16, 'tick', () => {
    const { snapshot, display } = controller.tick(now(), { thinking, idleSec, hidden, hovered });
    if (snapshot.flash) {
      log('flash on display', display.id);
      flashWindow.flash(display);
    }
  });
  setInterval(() => {
    if (!win.isDestroyed()) win.setAlwaysOnTop(true, 'screen-saver');
  }, 5000);
  if (args.verbose) setInterval(() => log('bounds', JSON.stringify(win.getBounds())), 5000);
}

app.on('window-all-closed', () => app.quit());
