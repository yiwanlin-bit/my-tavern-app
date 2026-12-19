const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('mellowShell', {
  getInitialState: () => ipcRenderer.invoke('get-ui-state'),
  setSidebarMode: (mode) => ipcRenderer.invoke('set-sidebar-mode', mode),
  goHome: () => ipcRenderer.invoke('go-home'),
  reloadPage: () => ipcRenderer.invoke('reload-page'),
  toggleImmersive: () => ipcRenderer.invoke('toggle-immersive'),
  cycleThemeMode: () => ipcRenderer.invoke('cycle-theme-mode'),
  toggleAlwaysOnTop: () => ipcRenderer.invoke('toggle-always-on-top'),
  zoomDelta: (delta) => ipcRenderer.invoke('zoom-delta', delta),
  zoomReset: () => ipcRenderer.invoke('zoom-reset'),
  setOpacity: (val) => ipcRenderer.invoke('set-opacity', val),
  selectAppIcon: () => ipcRenderer.invoke('select-app-icon'),
  clearCache: () => ipcRenderer.invoke('clear-cache'),
  checkUpdate: () => ipcRenderer.invoke('check-update'),
  hideToTray: () => ipcRenderer.invoke('hide-to-tray'),
  quitApp: () => ipcRenderer.invoke('quit-app'),

  onThemeUpdate: (cb) => ipcRenderer.on('shell-theme', (_e, data) => cb(data)),
  onSidebarModeChanged: (cb) => ipcRenderer.on('sidebar-mode-changed', (_e, mode) => cb(mode)),
  onImmersiveChanged: (cb) => ipcRenderer.on('immersive-changed', (_e, active) => cb(active)),
  onPinUpdated: (cb) => ipcRenderer.on('pin-updated', (_e, pinned) => cb(pinned)),
  onZoomUpdated: (cb) => ipcRenderer.on('zoom-updated', (_e, factor) => cb(factor)),
  onOpacityUpdated: (cb) => ipcRenderer.on('opacity-updated', (_e, val) => cb(val)),
  onViewStateChanged: (cb) => ipcRenderer.on('view-state-changed', (_e, data) => cb(data))
});
