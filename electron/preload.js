const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  isElectron: true,
  selectCustomIcon: () => ipcRenderer.invoke('select-custom-icon')
});
