// Puente mínimo y seguro: el sitio solo puede pedir un render a Blender instalado en esta computadora.
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('blacklineDesktop', Object.freeze({
  blender: Object.freeze({
    available: () => ipcRenderer.invoke('blender:available'),
    choose: () => ipcRenderer.invoke('blender:choose'),
    render: (job) => ipcRenderer.invoke('blender:render', job)
  })
}));
