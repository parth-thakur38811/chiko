'use strict';

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('flashAPI', {
  onGo: (fn) => ipcRenderer.on('flash:go', () => fn()),
  done: () => ipcRenderer.send('flash:done'),
});
