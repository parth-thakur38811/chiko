'use strict';

const { app, screen, ipcMain, powerMonitor } = require('electron');
const { parseArgs } = require('./cliArgs');
const { createBrain } = require('../core/brain');
const { SIZES } = require('../core/settings');
const { createPetController } = require('./petController');
const { createPetWindow } = require('./petWindow');

const args = parseArgs(process.argv);
const now = () => performance.now();
const log = (...parts) => {
  if (args.verbose) console.log(new Date().toISOString().slice(11, 23), ...parts);
};

app.whenReady().then(() => {
  const sizePx = SIZES.medium;
  const win = createPetWindow(sizePx);
  win.setContentProtection(!args.capturable);

  let hovered = false;
  let idleSec = 0;

  const controller = createPetController({
    brain: createBrain(),
    screen,
    sizePx,
    stayPut: args.stayPut,
    setBounds: (bounds) => win.setBounds(bounds),
    setVisible: (visible) => (visible ? win.showInactive() : win.hide()),
    send: (channel, payload) => {
      if (!win.isDestroyed()) win.webContents.send(channel, payload);
      if (channel === 'pet:state') log('state', payload.state);
    },
  });

  win.once('ready-to-show', () => win.showInactive());
  ipcMain.on('pet:ready', () => controller.resend());
  ipcMain.on('pet:set-ignore', (_e, ignore) => win.setIgnoreMouseEvents(ignore, { forward: true }));
  ipcMain.on('pet:hover', (_e, isOver) => { hovered = isOver; });
  ipcMain.on('pet:drag-start', () => controller.startDrag());
  ipcMain.on('pet:drag-end', () => controller.endDrag());
  ipcMain.on('pet:click', () => controller.event(now(), 'click'));

  setInterval(() => { idleSec = powerMonitor.getSystemIdleTime(); }, 1000);
  setInterval(() => {
    controller.tick(now(), { thinking: false, idleSec, hidden: false, hovered });
  }, 16);
  setInterval(() => {
    if (!win.isDestroyed()) win.setAlwaysOnTop(true, 'screen-saver');
  }, 5000);
  if (args.verbose) setInterval(() => log('bounds', JSON.stringify(win.getBounds())), 5000);
});

app.on('window-all-closed', () => app.quit());
