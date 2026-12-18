const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('mellowTitlebar', {
  onThemeUpdate: (cb) => {
    ipcRenderer.on('titlebar-theme', (_e, theme) => cb(theme));
  },
  toggleSidebar: () => ipcRenderer.invoke('titlebar-toggle-sidebar'),
  getInitialTheme: () => ipcRenderer.invoke('get-titlebar-theme')
});
