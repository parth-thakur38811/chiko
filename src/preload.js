'use strict';

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('petAPI', {
  onState: (cb) => ipcRenderer.on('pet:state', (_e, payload) => cb(payload)),
  onConfig: (cb) => ipcRenderer.on('pet:config', (_e, payload) => cb(payload)),
  ready: () => ipcRenderer.send('pet:ready'),
  setIgnoreMouse: (ignore) => ipcRenderer.send('pet:set-ignore', !!ignore),
  hover: (isOver) => ipcRenderer.send('pet:hover', !!isOver),
  dragStart: () => ipcRenderer.send('pet:drag-start'),
  dragEnd: () => ipcRenderer.send('pet:drag-end'),
  click: () => ipcRenderer.send('pet:click'),
  contextMenu: () => ipcRenderer.send('pet:context-menu'),
});
