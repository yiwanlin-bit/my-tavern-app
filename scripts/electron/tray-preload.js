const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('mellowTray', {
  onState: (cb) => ipcRenderer.on('tray-state', (_e, data) => cb(data)),
  action: (name) => ipcRenderer.send('tray-action', name)
});
