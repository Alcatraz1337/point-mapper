const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('desktop', {
  openPicture: () => ipcRenderer.invoke('open-picture'),
  save: (kind, name, data) => ipcRenderer.invoke('save', kind, name, data),
  openInPhotoCraft: (name, svg) => ipcRenderer.invoke('open-in-photocraft', name, svg),
  readLooks: () => ipcRenderer.invoke('read-looks'),
  writeLooks: (looks) => ipcRenderer.invoke('write-looks', looks),
  onMenu: (fn) => ipcRenderer.on('menu', (_e, action) => fn(action)),
});
