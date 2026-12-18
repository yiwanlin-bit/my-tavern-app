const { app, BrowserWindow, ipcMain, dialog, nativeImage } = require('electron');
const path = require('path');
const fs = require('fs');

const configPath = path.join(app.getPath('userData'), 'window-config.json');

function loadConfig() {
  try {
    if (fs.existsSync(configPath)) {
      return JSON.parse(fs.readFileSync(configPath, 'utf8'));
    }
  } catch (e) {}
  return { width: 1100, height: 780, customIcon: null };
}

function saveConfig(data) {
  try {
    const current = loadConfig();
    fs.writeFileSync(configPath, JSON.stringify({ ...current, ...data }, null, 2));
  } catch (e) {}
}

let mainWindow;

function createWindow() {
  const cfg = loadConfig();
  const defaultIcon = path.join(__dirname, '..', 'assets', 'icon.png');
  const iconToUse = (cfg.customIcon && fs.existsSync(cfg.customIcon)) ? cfg.customIcon : defaultIcon;

  mainWindow = new BrowserWindow({
    width: cfg.width || 1100,
    height: cfg.height || 780,
    minWidth: 360,
    minHeight: 480,
    resizable: true,
    autoHideMenuBar: true,
    icon: iconToUse,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      webviewTag: true
    }
  });

  mainWindow.loadFile(path.join(__dirname, '..', 'www', 'index.html'));

  mainWindow.on('resize', () => {
    const [width, height] = mainWindow.getSize();
    saveConfig({ width, height });
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

ipcMain.handle('select-custom-icon', async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    title: '选择自定义应用图标',
    filters: [{ name: 'Images', extensions: ['png', 'jpg', 'jpeg', 'ico'] }],
    properties: ['openFile']
  });

  if (result.canceled || !result.filePaths.length) {
    return { success: false };
  }

  const chosenPath = result.filePaths[0];
  try {
    const img = nativeImage.createFromPath(chosenPath);
    if (img.isEmpty()) return { success: false, error: '无法读取图片' };
    mainWindow.setIcon(img);
    saveConfig({ customIcon: chosenPath });
    return { success: true, dataUrl: img.toDataURL() };
  } catch (err) {
    return { success: false, error: err.message };
  }
});

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) createWindow();
});
