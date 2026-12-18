const { app, BrowserWindow, ipcMain, dialog, nativeImage } = require('electron');
const path = require('path');
const fs = require('fs');

const configPath = path.join(app.getPath('userData'), 'baibaoge-config.json');
const homeFile = path.join(__dirname, '..', 'www', 'index.html');
const defaultIconPng = path.join(__dirname, '..', 'assets', 'icon.png');
const defaultIconIco = path.join(__dirname, '..', 'assets', 'icon.ico');

function loadConfig() {
  try {
    if (fs.existsSync(configPath)) {
      return JSON.parse(fs.readFileSync(configPath, 'utf8'));
    }
  } catch (e) {}
  return {
    width: 1100,
    height: 780,
    zoomFactor: 1.0,
    floatTopPercent: 22,
    customAppIcon: null,
    customFloatIcon: null
  };
}

function saveConfig(data) {
  try {
    const current = loadConfig();
    fs.writeFileSync(configPath, JSON.stringify({ ...current, ...data }, null, 2));
  } catch (e) {}
}

function fileToDataUrl(filePath) {
  try {
    if (filePath && fs.existsSync(filePath)) {
      const img = nativeImage.createFromPath(filePath);
      if (!img.isEmpty()) return img.toDataURL();
    }
  } catch (e) {}
  return null;
}

let mainWindow;

function applyZoom(wc, factor) {
  const clamped = Math.max(0.5, Math.min(3.0, Math.round(factor * 100) / 100));
  wc.setZoomFactor(clamped);
  saveConfig({ zoomFactor: clamped });
  return clamped;
}

function createWindow() {
  const cfg = loadConfig();
  const iconToUse = (cfg.customAppIcon && fs.existsSync(cfg.customAppIcon))
    ? cfg.customAppIcon
    : (fs.existsSync(defaultIconIco) ? defaultIconIco : defaultIconPng);

  mainWindow = new BrowserWindow({
    width: cfg.width || 1100,
    height: cfg.height || 780,
    minWidth: 360,
    minHeight: 480,
    resizable: true,
    autoHideMenuBar: true,
    backgroundColor: '#FAF8F4',
    show: false,
    icon: iconToUse,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
  });

  mainWindow.loadFile(homeFile);

  const wc = mainWindow.webContents;

  wc.on('did-finish-load', () => {
    const latest = loadConfig();
    if (latest.zoomFactor) {
      wc.setZoomFactor(latest.zoomFactor);
    }
  });

  wc.on('before-input-event', (event, input) => {
    if (input.type !== 'keyDown') return;
    if (input.key === 'F5' || (input.control && input.key.toLowerCase() === 'r')) {
      event.preventDefault();
      wc.reload();
    } else if (input.control && (input.key === '=' || input.key === '+')) {
      event.preventDefault();
      applyZoom(wc, wc.getZoomFactor() + 0.1);
    } else if (input.control && input.key === '-') {
      event.preventDefault();
      applyZoom(wc, wc.getZoomFactor() - 0.1);
    } else if (input.control && input.key === '0') {
      event.preventDefault();
      applyZoom(wc, 1.0);
    }
  });

  mainWindow.on('resize', () => {
    const [width, height] = mainWindow.getSize();
    saveConfig({ width, height });
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

ipcMain.handle('get-ui-state', () => {
  const cfg = loadConfig();
  const floatIconPath = (cfg.customFloatIcon && fs.existsSync(cfg.customFloatIcon))
    ? cfg.customFloatIcon
    : defaultIconPng;
  return {
    zoomFactor: cfg.zoomFactor || 1.0,
    floatTopPercent: typeof cfg.floatTopPercent === 'number' ? cfg.floatTopPercent : 22,
    floatIconDataUrl: fileToDataUrl(floatIconPath)
  };
});

ipcMain.handle('save-float-pos', (event, topPercent) => {
  saveConfig({ floatTopPercent: topPercent });
});

ipcMain.handle('reload-page', () => {
  if (mainWindow) mainWindow.webContents.reload();
});

ipcMain.handle('go-home', () => {
  if (mainWindow) mainWindow.loadFile(homeFile);
});

ipcMain.handle('zoom-delta', (event, delta) => {
  if (!mainWindow) return 1.0;
  const wc = mainWindow.webContents;
  return applyZoom(wc, wc.getZoomFactor() + delta);
});

ipcMain.handle('zoom-reset', () => {
  if (!mainWindow) return 1.0;
  return applyZoom(mainWindow.webContents, 1.0);
});

ipcMain.handle('select-float-icon', async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    title: '选择悬浮按钮图标',
    filters: [{ name: 'Images', extensions: ['png', 'jpg', 'jpeg', 'webp', 'gif'] }],
    properties: ['openFile']
  });
  if (result.canceled || !result.filePaths.length) return { success: false };
  const chosen = result.filePaths[0];
  const dataUrl = fileToDataUrl(chosen);
  if (!dataUrl) return { success: false };
  saveConfig({ customFloatIcon: chosen });
  return { success: true, dataUrl };
});

ipcMain.handle('select-app-icon', async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    title: '选择应用窗口图标',
    filters: [{ name: 'Images', extensions: ['png', 'jpg', 'jpeg', 'ico'] }],
    properties: ['openFile']
  });
  if (result.canceled || !result.filePaths.length) return { success: false };
  const chosen = result.filePaths[0];
  try {
    const img = nativeImage.createFromPath(chosen);
    if (img.isEmpty()) return { success: false };
    mainWindow.setIcon(img);
    saveConfig({ customAppIcon: chosen });
    return { success: true };
  } catch (e) {
    return { success: false };
  }
});

app.whenReady().then(createWindow);
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
