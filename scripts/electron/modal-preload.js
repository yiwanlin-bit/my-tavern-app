const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('mellowModal', {
  onInit: (cb) => ipcRenderer.on('modal-init', (_e, data) => cb(data)),
  resolve: (result) => ipcRenderer.send('modal-resolve', result)
});
