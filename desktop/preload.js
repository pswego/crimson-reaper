'use strict';
// what the page may ask of the app: PC in game/src/01_core.js
const { contextBridge, ipcRenderer } = require('electron');
let full = ipcRenderer.sendSync('isFull');
ipcRenderer.on('full', (e, on) => { full = on; });
contextBridge.exposeInMainWorld('desktop', {
  isFull: () => full,
  setFull: on => ipcRenderer.send('setFull', !!on),
  quit: () => ipcRenderer.send('quit'),
  login: () => ipcRenderer.invoke('login'),
});
