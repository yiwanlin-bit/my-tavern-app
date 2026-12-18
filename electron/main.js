const { app, BrowserWindow, ipcMain, dialog, nativeImage, Tray, Menu, globalShortcut, protocol, shell } = require('electron');
const path = require('path');
const fs = require('fs');
const https = require('https');
const { spawn } = require('child_process');

// 注册自定义协议，确保本地与远程网页都能稳定加载鸿蒙字体等本地资源
protocol.registerSchemesAsPrivileged([
  {
    scheme: 'mellow-asset',
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      corsEnabled: true,
      bypassCSP: true
    }
  }
]);

// 后台保活：禁止后台降频和休眠
app.commandLine.appendSwitch('disable-renderer-backgrounding');
app.commandLine.appendSwitch('disable-background-timer-throttling');

const pkg = require(path.join(__dirname, '..', 'package.json'));
const GITHUB_REPO = 'yiwanlin-bit/my-tavern-app';

const configPath = path.join(app.getPath('userData'), 'mellow-config.json');
const assetsDir = path.join(__dirname, '..', 'assets');
const homeFile = path.join(__dirname, '..', 'www', 'index.html');
const defaultIconPng = path.join(assetsDir, 'icon.png');
const defaultIconIco = path.join(assetsDir, 'icon.ico');

function loadConfig() {
  try {
    if (fs.existsSync(configPath)) {
      return JSON.parse(fs.readFileSync(configPath, 'utf8'));
    }
  } catch (e) {}
  return {
    width: 960,
    height: 860,
    zoomFactor: 1.0,
    opacity: 1.0,
    alwaysOnTop: false,
    sidebarExpanded: false,
    themeMode: 'auto', // 'auto' | 'dark' | 'light'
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

function sendToRenderer(channel, payload) {
  if (mainWindow && !mainWindow.isDestroyed() && mainWindow.webContents) {
    mainWindow.webContents.send(channel, payload);
  }
}

function applyZoom(wc, factor) {
  const clamped = Math.max(0.5, Math.min(3.0, Math.round(factor * 100) / 100));
  wc.setZoomFactor(clamped);
  saveConfig({ zoomFactor: clamped });
  sendToRenderer('zoom-updated', clamped);
  return clamped;
}

function applyOpacity(val) {
  if (!mainWindow) return 1.0;
  const clamped = Math.max(0.45, Math.min(1.0, Math.round(Number(val) * 100) / 100));
  mainWindow.setOpacity(clamped);
  saveConfig({ opacity: clamped });
  sendToRenderer('opacity-updated', clamped);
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

function toggleImmersive() {
  if (!mainWindow) return false;
  const next = !mainWindow.isFullScreen();
  mainWindow.setFullScreen(next);
  return next;
}

function toggleAlwaysOnTop() {
  if (!mainWindow) return false;
  const next = !mainWindow.isAlwaysOnTop();
  mainWindow.setAlwaysOnTop(next);
  saveConfig({ alwaysOnTop: next });
  sendToRenderer('pin-updated', next);
  return next;
}

async function clearCacheAndReload() {
  if (!mainWindow) return { success: false };
  try {
    await mainWindow.webContents.session.clearCache();
    mainWindow.webContents.reloadIgnoringCache();
    return { success: true };
  } catch (e) {
    return { success: false, error: e.message };
  }
}

function fetchJson(url) {
  return new Promise((resolve, reject) => {
    const req = https.get(url, {
      headers: {
        'User-Agent': `Mellow-Desktop/${pkg.version}`,
        'Accept': 'application/vnd.github+json'
      }
    }, (res) => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        return resolve(fetchJson(res.headers.location));
      }
      if (res.statusCode !== 200) {
        return reject(new Error(`HTTP ${res.statusCode}`));
      }
      let raw = '';
      res.on('data', chunk => { raw += chunk; });
      res.on('end', () => {
        try { resolve(JSON.parse(raw)); } catch (err) { reject(err); }
      });
    });
    req.on('error', reject);
    req.setTimeout(12000, () => {
      req.destroy(new Error('请求超时'));
    });
  });
}

function downloadFile(url, destPath) {
  return new Promise((resolve, reject) => {
    const req = https.get(url, {
      headers: { 'User-Agent': `Mellow-Desktop/${pkg.version}` }
    }, (res) => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        return resolve(downloadFile(res.headers.location, destPath));
      }
      if (res.statusCode !== 200) {
        return reject(new Error(`下载失败 HTTP ${res.statusCode}`));
      }
      const file = fs.createWriteStream(destPath);
      res.pipe(file);
      file.on('finish', () => {
        file.close(() => resolve(destPath));
      });
      file.on('error', (err) => {
        try { fs.unlinkSync(destPath); } catch (_) {}
        reject(err);
      });
    });
    req.on('error', reject);
  });
}

async function checkForUpdates() {
  if (!mainWindow) return { status: 'no-window' };
  try {
    sendToRenderer('toast', '正在检查 Mellow 更新...');
    const release = await fetchJson(`https://api.github.com/repos/${GITHUB_REPO}/releases/latest`);
    const exeAsset = (release.assets || []).find(a => a.name && a.name.toLowerCase().endsWith('.exe'));
    const publishedAt = release.published_at ? new Date(release.published_at).toLocaleString('zh-CN') : '未知时间';

    const buttons = exeAsset
      ? ['下载并覆盖安装', '前往发布页', '稍后再说']
      : ['前往发布页', '关闭'];

    const choice = await dialog.showMessageBox(mainWindow, {
      type: 'info',
      title: 'Mellow 检查更新',
      message: `当前版本：v${pkg.version}`,
      detail: `远程最新构建：${release.name || release.tag_name}\n更新时间：${publishedAt}\n\n${exeAsset ? `检测到安装包：${exeAsset.name}` : '未检测到 .exe 安装包，可前往发布页查看。'}`,
      buttons,
      defaultId: 0,
      cancelId: buttons.length - 1
    });

    if (exeAsset && choice.response === 0) {
      sendToRenderer('toast', '正在后台下载安装包，请稍候...');
      const dest = path.join(app.getPath('temp'), exeAsset.name);
      await downloadFile(exeAsset.browser_download_url, dest);
      const child = spawn(dest, [], { detached: true, stdio: 'ignore' });
      child.unref();
      isQuitting = true;
      app.quit();
      return { status: 'installing' };
    } else if ((exeAsset && choice.response === 1) || (!exeAsset && choice.response === 0)) {
      if (release.html_url) shell.openExternal(release.html_url);
      return { status: 'opened-page' };
    }
    return { status: 'cancelled' };
  } catch (err) {
    dialog.showMessageBox(mainWindow, {
      type: 'warning',
      title: '检查更新失败',
      message: '暂时无法连接到 GitHub Releases',
      detail: String(err.message || err)
    });
    return { status: 'error', error: err.message };
  }
}

function createTray() {
  const iconPath = fs.existsSync(defaultIconIco) ? defaultIconIco : defaultIconPng;
  tray = new Tray(iconPath);
  tray.setToolTip('Mellow (Alt+Q 快速隐藏/显示)');

  const updateTrayMenu = () => {
    const cfg = loadConfig();
    const contextMenu = Menu.buildFromTemplate([
      { label: '显示 / 隐藏窗口 (Alt+Q)', click: () => toggleWindowVisibility() },
      { label: '返回主页 (Alt+Home)', click: () => { if (mainWindow) { mainWindow.show(); mainWindow.loadFile(homeFile); } } },
      { label: '全屏沉浸 (F11)', click: () => { if (mainWindow) { mainWindow.show(); toggleImmersive(); } } },
      {
        label: '窗口置顶 (Ctrl+Shift+T)',
        type: 'checkbox',
        checked: !!cfg.alwaysOnTop,
        click: () => toggleAlwaysOnTop()
      },
      { type: 'separator' },
      { label: '检查更新 (Ctrl+Shift+U)', click: () => checkForUpdates() },
      { label: '退出 Mellow (Ctrl+Q)', click: () => { isQuitting = true; app.quit(); } }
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
    width: cfg.width || 960,
    height: cfg.height || 860,
    minWidth: 420,
    minHeight: 520,
    title: 'Mellow',
    resizable: true,
    autoHideMenuBar: true,
    titleBarStyle: 'hidden',
    titleBarOverlay: {
      color: '#1e1f20',
      symbolColor: '#e3e3e3',
      height: 28
    },
    backgroundColor: '#131314',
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

  mainWindow.on('enter-full-screen', () => {
    sendToRenderer('immersive-changed', true);
  });

  mainWindow.on('leave-full-screen', () => {
    sendToRenderer('immersive-changed', false);
  });

  mainWindow.loadFile(homeFile);

  const wc = mainWindow.webContents;

  wc.on('did-finish-load', () => {
    const latest = loadConfig();
    if (latest.zoomFactor) {
      wc.setZoomFactor(latest.zoomFactor);
    }
    sendToRenderer('immersive-changed', mainWindow.isFullScreen());
  });

  // 统一快捷键监听（支持本地主页与任意远程酒馆页面）
  wc.on('before-input-event', (event, input) => {
    if (input.type !== 'keyDown') return;
    const key = input.key.toLowerCase();
    const ctrl = input.control || input.meta;
    const shift = input.shift;
    const alt = input.alt;

    if (input.key === 'F11') {
      event.preventDefault();
      toggleImmersive();
    } else if (ctrl && shift && key === 'r') {
      event.preventDefault();
      clearCacheAndReload();
    } else if (input.key === 'F5' || (ctrl && !shift && !alt && key === 'r')) {
      event.preventDefault();
      wc.reload();
    } else if (ctrl && !shift && !alt && key === 'b') {
      event.preventDefault();
      sendToRenderer('toggle-sidebar');
    } else if (ctrl && shift && key === 'l') {
      event.preventDefault();
      sendToRenderer('toggle-theme');
    } else if (ctrl && shift && key === 't') {
      event.preventDefault();
      toggleAlwaysOnTop();
    } else if (ctrl && shift && key === 'u') {
      event.preventDefault();
      checkForUpdates();
    } else if (ctrl && !alt && (input.key === '=' || input.key === '+')) {
      event.preventDefault();
      applyZoom(wc, wc.getZoomFactor() + 0.1);
    } else if (ctrl && !alt && input.key === '-') {
      event.preventDefault();
      applyZoom(wc, wc.getZoomFactor() - 0.1);
    } else if (ctrl && !alt && input.key === '0') {
      event.preventDefault();
      applyZoom(wc, 1.0);
    } else if (ctrl && alt && input.key === 'ArrowUp') {
      event.preventDefault();
      applyOpacity(mainWindow.getOpacity() + 0.05);
    } else if (ctrl && alt && input.key === 'ArrowDown') {
      event.preventDefault();
      applyOpacity(mainWindow.getOpacity() - 0.05);
    } else if (alt && input.key === 'Home') {
      event.preventDefault();
      mainWindow.loadFile(homeFile);
    } else if (ctrl && !shift && !alt && key === 'q') {
      event.preventDefault();
      isQuitting = true;
      app.quit();
    }
  });

  mainWindow.on('resize', () => {
    if (!mainWindow.isFullScreen() && !mainWindow.isMaximized()) {
      const [width, height] = mainWindow.getSize();
      saveConfig({ width, height });
    }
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

// IPC 接口
ipcMain.handle('get-ui-state', () => {
  const cfg = loadConfig();
  return {
    zoomFactor: cfg.zoomFactor || 1.0,
    opacity: typeof cfg.opacity === 'number' ? cfg.opacity : 1.0,
    alwaysOnTop: !!cfg.alwaysOnTop,
    sidebarExpanded: !!cfg.sidebarExpanded,
    themeMode: cfg.themeMode || 'auto',
    isFullScreen: mainWindow ? mainWindow.isFullScreen() : false,
    appVersion: pkg.version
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

ipcMain.handle('save-sidebar-state', (event, expanded) => {
  saveConfig({ sidebarExpanded: !!expanded });
});

ipcMain.handle('save-theme-mode', (event, mode) => {
  saveConfig({ themeMode: mode });
});

ipcMain.handle('toggle-immersive', () => toggleImmersive());
ipcMain.handle('reload-page', () => { if (mainWindow) mainWindow.webContents.reload(); });
ipcMain.handle('clear-cache', () => clearCacheAndReload());
ipcMain.handle('go-home', () => { if (mainWindow) mainWindow.loadFile(homeFile); });
ipcMain.handle('hide-to-tray', () => { if (mainWindow) mainWindow.hide(); });
ipcMain.handle('quit-app', () => { isQuitting = true; app.quit(); });
ipcMain.handle('toggle-always-on-top', () => toggleAlwaysOnTop());
ipcMain.handle('set-opacity', (event, val) => applyOpacity(val));
ipcMain.handle('zoom-delta', (event, delta) => {
  if (!mainWindow) return 1.0;
  return applyZoom(mainWindow.webContents, mainWindow.webContents.getZoomFactor() + delta);
});
ipcMain.handle('zoom-reset', () => {
  if (!mainWindow) return 1.0;
  return applyZoom(mainWindow.webContents, 1.0);
});
ipcMain.handle('check-update', () => checkForUpdates());

ipcMain.handle('select-app-icon', async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    title: '选择 Mellow 窗口图标',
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
  // 处理 mellow-asset:// 协议，加载 assets 目录中的鸿蒙字体等资源
  protocol.handle('mellow-asset', (request) => {
    try {
      const url = new URL(request.url);
      const relPath = decodeURIComponent(path.join(url.hostname, url.pathname));
      const fullPath = path.normalize(path.join(assetsDir, relPath));
      if (!fullPath.startsWith(assetsDir) || !fs.existsSync(fullPath)) {
        return new Response('Not Found', { status: 404 });
      }
      const ext = path.extname(fullPath).toLowerCase();
      const mimeMap = {
        '.ttf': 'font/ttf',
        '.otf': 'font/otf',
        '.woff2': 'font/woff2',
        '.png': 'image/png',
        '.ico': 'image/x-icon',
        '.svg': 'image/svg+xml'
      };
      const data = fs.readFileSync(fullPath);
      return new Response(data, {
        status: 200,
        headers: {
          'Content-Type': mimeMap[ext] || 'application/octet-stream',
          'Access-Control-Allow-Origin': '*'
        }
      });
    } catch (e) {
      return new Response('Error', { status: 500 });
    }
  });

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
