'use strict';

const path = require('node:path');
const { app, screen, ipcMain, powerMonitor, Menu, Tray, nativeImage } = require('electron');
const { parseArgs } = require('./cliArgs');
const { createBrain } = require('../core/brain');
const { SIZES, loadSettings, saveSettings } = require('../core/settings');
const { createPetController } = require('./petController');
const { createPetWindow } = require('./petWindow');
const { buildMenuTemplate } = require('./menu');

const args = parseArgs(process.argv);
const now = () => performance.now();
const log = (...parts) => {
  if (args.verbose) console.log(new Date().toISOString().slice(11, 23), ...parts);
};

// Only one Blip at a time: a second launch just exits.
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
  const applyCaptureProtection = () => win.setContentProtection(settings.hideFromCapture && !args.capturable);
  applyCaptureProtection();

  let hovered = false;
  let idleSec = 0;

  const controller = createPetController({
    brain: createBrain(),
    screen,
    sizePx: SIZES[settings.size],
    displayId: settings.displayId,
    stayPut: settings.stayPut || args.stayPut,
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

  // ---- Loops ----
  setInterval(() => { idleSec = powerMonitor.getSystemIdleTime(); }, 1000);
  setInterval(() => {
    controller.tick(now(), { thinking: false, idleSec, hidden: false, hovered });
  }, 16);
  setInterval(() => {
    if (!win.isDestroyed()) win.setAlwaysOnTop(true, 'screen-saver');
  }, 5000);
  if (args.verbose) setInterval(() => log('bounds', JSON.stringify(win.getBounds())), 5000);
}

app.on('window-all-closed', () => app.quit());
