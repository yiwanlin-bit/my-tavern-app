const { app, BrowserWindow, ipcMain, dialog, nativeImage, Tray, Menu, globalShortcut } = require('electron');
const path = require('path');
const fs = require('fs');

// 后台保活：禁止后台降频和休眠（不占音频，不占额外内存）
app.commandLine.appendSwitch('disable-renderer-backgrounding');
app.commandLine.appendSwitch('disable-background-timer-throttling');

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
    width: 680,
    height: 960,
    zoomFactor: 1.0,
    opacity: 1.0,
    alwaysOnTop: false,
    customAppIcon: null
  };
}

function saveConfig(data) {
  try {
    const current = loadConfig();
    fs.writeFileSync(configPath, JSON.stringify({ ...current, ...data }, null, 2));
  } catch (e) {}
}

let mainWindow = null;
let tray = null;
let isQuitting = false;

function applyZoom(wc, factor) {
  const clamped = Math.max(0.5, Math.min(3.0, Math.round(factor * 100) / 100));
  wc.setZoomFactor(clamped);
  saveConfig({ zoomFactor: clamped });
  return clamped;
}

function toggleWindowVisibility() {
  if (!mainWindow) return;
  if (mainWindow.isVisible()) {
    mainWindow.hide();
  } else {
    mainWindow.show();
    mainWindow.focus();
  }
}

function createTray() {
  const iconPath = fs.existsSync(defaultIconIco) ? defaultIconIco : defaultIconPng;
  tray = new Tray(iconPath);
  tray.setToolTip('柏宝阁 (Alt+Q 快速隐藏/显示)');

  const updateTrayMenu = () => {
    const cfg = loadConfig();
    const contextMenu = Menu.buildFromTemplate([
      { label: '显示 / 隐藏窗口 (Alt+Q)', click: () => toggleWindowVisibility() },
      { label: '返回主页', click: () => { if (mainWindow) { mainWindow.show(); mainWindow.loadFile(homeFile); } } },
      {
        label: '窗口置顶',
        type: 'checkbox',
        checked: !!cfg.alwaysOnTop,
        click: (item) => {
          if (mainWindow) {
            mainWindow.setAlwaysOnTop(item.checked);
            saveConfig({ alwaysOnTop: item.checked });
          }
        }
      },
      { type: 'separator' },
      { label: '退出柏宝阁', click: () => { isQuitting = true; app.quit(); } }
    ]);
    tray.setContextMenu(contextMenu);
  };

  updateTrayMenu();
  tray.on('click', () => toggleWindowVisibility());
  tray.on('right-click', () => updateTrayMenu());
}

function createWindow() {
  const cfg = loadConfig();
  const iconToUse = (cfg.customAppIcon && fs.existsSync(cfg.customAppIcon))
    ? cfg.customAppIcon
    : (fs.existsSync(defaultIconIco) ? defaultIconIco : defaultIconPng);

  mainWindow = new BrowserWindow({
    width: cfg.width || 680,
    height: cfg.height || 960,
    minWidth: 360,
    minHeight: 480,
    resizable: true,
    autoHideMenuBar: true,
    titleBarStyle: 'hidden',
    titleBarOverlay: {
      color: '#FAF8F4',
      symbolColor: '#2C2A28',
      height: 28
    },
    backgroundColor: '#FAF8F4',
    opacity: typeof cfg.opacity === 'number' ? cfg.opacity : 1.0,
    alwaysOnTop: !!cfg.alwaysOnTop,
    show: false,
    icon: iconToUse,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      backgroundThrottling: false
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

  mainWindow.on('close', (e) => {
    if (!isQuitting) {
      e.preventDefault();
      mainWindow.hide();
    }
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

ipcMain.handle('get-ui-state', () => {
  const cfg = loadConfig();
  return {
    zoomFactor: cfg.zoomFactor || 1.0,
    opacity: typeof cfg.opacity === 'number' ? cfg.opacity : 1.0,
    alwaysOnTop: !!cfg.alwaysOnTop
  };
});

ipcMain.handle('sync-titlebar-theme', (event, { bgColor, textColor }) => {
  if (mainWindow && typeof mainWindow.setTitleBarOverlay === 'function') {
    try {
      mainWindow.setTitleBarOverlay({
        color: bgColor,
        symbolColor: textColor,
        height: 28
      });
    } catch (e) {}
  }
});

ipcMain.handle('reload-page', () => {
  if (mainWindow) mainWindow.webContents.reload();
});

ipcMain.handle('go-home', () => {
  if (mainWindow) mainWindow.loadFile(homeFile);
});

ipcMain.handle('hide-to-tray', () => {
  if (mainWindow) mainWindow.hide();
});

ipcMain.handle('toggle-always-on-top', () => {
  if (!mainWindow) return false;
  const next = !mainWindow.isAlwaysOnTop();
  mainWindow.setAlwaysOnTop(next);
  saveConfig({ alwaysOnTop: next });
  return next;
});

ipcMain.handle('set-opacity', (event, val) => {
  if (!mainWindow) return 1.0;
  const clamped = Math.max(0.45, Math.min(1.0, Number(val) || 1.0));
  mainWindow.setOpacity(clamped);
  saveConfig({ opacity: clamped });
  return clamped;
});

ipcMain.handle('zoom-delta', (event, delta) => {
  if (!mainWindow) return 1.0;
  return applyZoom(mainWindow.webContents, mainWindow.webContents.getZoomFactor() + delta);
});

ipcMain.handle('zoom-reset', () => {
  if (!mainWindow) return 1.0;
  return applyZoom(mainWindow.webContents, 1.0);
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

app.whenReady().then(() => {
  createWindow();
  createTray();
  // 全局老板键：Alt+Q 瞬间隐藏/显示
  globalShortcut.register('Alt+Q', () => toggleWindowVisibility());
});

app.on('will-quit', () => {
  globalShortcut.unregisterAll();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) createWindow();
  else if (mainWindow) mainWindow.show();
});
