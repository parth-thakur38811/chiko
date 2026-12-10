'use strict';

const path = require('node:path');
const { BrowserWindow } = require('electron');
const { windowSizeFor } = require('../core/motion');
const { hardenWindow } = require('./hardenWindow');

// A small, frameless, transparent, always-on-top window that never takes focus.
// It ignores the mouse (but still gets mouse-move events) until the pointer is
// over the pet's own shape; the renderer toggles that.
function createPetWindow(sizePx) {
  const win = new BrowserWindow({
    ...windowSizeFor(sizePx),
    show: false,
    frame: false,
    transparent: true,
    backgroundColor: '#00000000',
    type: 'toolbar',
    alwaysOnTop: true,
    focusable: false,
    skipTaskbar: true,
    hasShadow: false,
    resizable: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    webPreferences: {
      preload: path.join(__dirname, '..', 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });
  win.setAlwaysOnTop(true, 'screen-saver');
  win.setIgnoreMouseEvents(true, { forward: true });
  hardenWindow(win);
  win.loadFile(path.join(__dirname, '..', 'renderer', 'index.html'));
  return win;
}

module.exports = { createPetWindow };
