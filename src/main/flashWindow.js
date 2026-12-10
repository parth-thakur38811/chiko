'use strict';

const path = require('node:path');
const { BrowserWindow } = require('electron');
const { hardenWindow } = require('./hardenWindow');

// The page says when its 150 ms fade has ended; this is only the fallback if it never does.
const FLASH_TIMEOUT_MS = 1000;
// Parked far outside every monitor between flashes. A window that is shown and then
// moved on-screen appears in the very next frame; a hidden window that is shown takes
// about 80 ms to come up to strength, which would swallow most of a 150 ms flash.
// Parked, it covers no monitor, so Windows does not take it for a full-screen app.
const PARK = { x: -32000, y: -32000 };

// One click-through, never-focused, transparent overlay, reused for every camera flash.
function createFlashWindow() {
  const win = new BrowserWindow({
    ...PARK,
    width: 800,
    height: 600,
    show: false,
    frame: false,
    transparent: true,
    resizable: false,
    movable: false,
    focusable: false,
    skipTaskbar: true,
    hasShadow: false,
    type: 'toolbar',
    backgroundColor: '#00000000',
    webPreferences: {
      preload: path.join(__dirname, '..', 'flashPreload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      backgroundThrottling: false, // keep rendering while parked off-screen
    },
  });
  win.setAlwaysOnTop(true, 'screen-saver');
  win.setIgnoreMouseEvents(true);
  hardenWindow(win);
  win.loadFile(path.join(__dirname, '..', 'renderer', 'flash.html'));
  win.once('ready-to-show', () => win.showInactive());

  let hideTimer = null;
  let showing = false;
  let size = { width: 800, height: 600 };
  // setBounds, not setPosition: at 125% scaling setPosition grows the window a little
  // on every call (an Electron rounding bug).
  const park = () => {
    clearTimeout(hideTimer);
    showing = false;
    if (!win.isDestroyed()) win.setBounds({ ...PARK, ...size });
  };
  win.webContents.ipc.on('flash:done', park);
  // If Windows ever rescues the parked window onto a monitor (display changes), put it
  // back. (Reads can be a pixel off at 125% scaling, so only a real move counts.)
  const keepParked = setInterval(() => {
    if (showing || win.isDestroyed()) return;
    const [x, y] = win.getPosition();
    if (x > PARK.x / 2 || y > PARK.y / 2) park();
  }, 5000);
  win.on('closed', () => clearInterval(keepParked));

  return {
    flash(display) {
      if (win.isDestroyed()) return;
      clearTimeout(hideTimer);
      showing = true;
      size = { width: display.bounds.width, height: display.bounds.height };
      win.setBounds(display.bounds);
      win.setAlwaysOnTop(true, 'screen-saver');
      win.webContents.send('flash:go');
      hideTimer = setTimeout(park, FLASH_TIMEOUT_MS);
    },
    setHideFromCapture(on) {
      if (!win.isDestroyed()) win.setContentProtection(on);
    },
    isShowing: () => showing,
  };
}

module.exports = { createFlashWindow };
