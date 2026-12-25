// Puente de la pantalla de inicio: sólo lista y abre los programas de la suite.
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('blacklineSuite', Object.freeze({ list: () => ipcRenderer.invoke('suite:list'), open: (id) => ipcRenderer.invoke('suite:open', String(id)), update: () => ipcRenderer.invoke('suite:update'), onChange: (f) => ipcRenderer.on('suite:changed', () => f()), startCad: (on) => ipcRenderer.invoke('suite:start', !!on) }));
