const { app, BrowserWindow, WebContentsView, ipcMain, dialog, nativeImage, Tray, Menu, globalShortcut, protocol, shell, screen } = require('electron');
const path = require('path');
const fs = require('fs');
const https = require('https');
const { spawn } = require('child_process');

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

app.commandLine.appendSwitch('disable-renderer-backgrounding');
app.commandLine.appendSwitch('disable-background-timer-throttling');

const pkg = require(path.join(__dirname, '..', 'package.json'));
const GITHUB_REPO = 'yiwanlin-bit/my-tavern-app';
const TITLEBAR_HEIGHT = 36;
const SIDEBAR_WIDTHS = {
  closed: 0,
  compact: 56,
  full: 260
};

const configPath = path.join(app.getPath('userData'), 'mellow-config.json');
const assetsDir = path.join(__dirname, '..', 'assets');
const homeFile = path.join(__dirname, '..', 'www', 'index.html');
const shellFile = path.join(__dirname, 'shell.html');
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
let contentView = null;
let tray = null;
let isQuitting = false;
let sidebarMode = 'closed'; // 'closed' | 'compact' | 'full'

let currentShellTheme = {
  bgHex: '#ffffff',
  textHex: '#1f1f1f',
  border: 'rgba(0, 0, 0, 0.07)',
  hover: 'rgba(0, 0, 0, 0.06)',
  isDark: false
};

function rgbToHex(r, g, b) {
  return '#' + [r, g, b].map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
}

function buildThemeFromRgb(r, g, b) {
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  const isDark = lum < 0.5;
  return {
    bgHex: rgbToHex(r, g, b),
    textHex: isDark ? '#e3e3e3' : '#1f1f1f',
    border: isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0, 0, 0, 0.07)',
    hover: isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0, 0, 0, 0.06)',
    isDark
  };
}

function sendToShell(channel, payload) {
  if (mainWindow && !mainWindow.isDestroyed() && mainWindow.webContents && !mainWindow.webContents.isDestroyed()) {
    mainWindow.webContents.send(channel, payload);
  }
}

function sendToContent(channel, payload) {
  if (contentView && contentView.webContents && !contentView.webContents.isDestroyed()) {
    contentView.webContents.send(channel, payload);
  }
}

function applyShellTheme(theme) {
  if (!theme || !mainWindow || mainWindow.isDestroyed()) return;
  const cfg = loadConfig();
  currentShellTheme = theme;
  sendToShell('shell-theme', { ...theme, themeMode: cfg.themeMode || 'auto' });
  if (typeof mainWindow.setTitleBarOverlay === 'function') {
    try {
      mainWindow.setTitleBarOverlay({
        color: theme.bgHex,
        symbolColor: theme.textHex,
        height: TITLEBAR_HEIGHT
      });
    } catch (e) {}
  }
}

function layoutContentView() {
  if (!mainWindow || mainWindow.isDestroyed() || !contentView) return;
  const [width, height] = mainWindow.getContentSize();
  const isFs = mainWindow.isFullScreen();
  const top = isFs ? 0 : TITLEBAR_HEIGHT;
  const left = SIDEBAR_WIDTHS[sidebarMode] || 0;
  contentView.setBounds({
    x: left,
    y: top,
    width: Math.max(0, width - left),
    height: Math.max(0, height - top)
  });
}

// 仿微信小程序：点击侧边栏按钮时，窗口向外扩展出侧边栏，不挤压酒馆内容宽度
function setSidebarMode(nextMode) {
  if (!mainWindow || mainWindow.isDestroyed()) return sidebarMode;
  if (!['closed', 'compact', 'full'].includes(nextMode)) return sidebarMode;
  if (nextMode === sidebarMode) return sidebarMode;

  const oldW = SIDEBAR_WIDTHS[sidebarMode] || 0;
  const newW = SIDEBAR_WIDTHS[nextMode] || 0;
  const delta = newW - oldW;
  sidebarMode = nextMode;

  if (!mainWindow.isMaximized() && !mainWindow.isFullScreen() && delta !== 0) {
    const b = mainWindow.getBounds();
    const display = screen.getDisplayMatching(b);
    const wa = display.workArea;

    let targetW = Math.min(wa.width, Math.max(420, b.width + delta));
    // 优先向左贴边扩展（和微信小程序一致），若左侧空间不足则自动向右扩展
    let targetX = b.x - delta;
    if (targetX < wa.x) targetX = wa.x;
    if (targetX + targetW > wa.x + wa.width) {
      targetX = Math.max(wa.x, wa.x + wa.width - targetW);
    }

    mainWindow.setBounds({
      x: Math.round(targetX),
      y: b.y,
      width: Math.round(targetW),
      height: b.height
    });
  }

  sendToShell('sidebar-mode-changed', sidebarMode);
  layoutContentView();
  return sidebarMode;
}

let sampleLock = false;
async function samplePageColorAndSync() {
  if (sampleLock || !mainWindow || mainWindow.isDestroyed() || !contentView) return;
  if (!mainWindow.isVisible() || mainWindow.isMinimized()) return;

  const cfg = loadConfig();
  if (cfg.themeMode === 'dark') {
    applyShellTheme(buildThemeFromRgb(30, 31, 32));
    return;
  }
  if (cfg.themeMode === 'light') {
    applyShellTheme(buildThemeFromRgb(255, 255, 255));
    return;
  }

  sampleLock = true;
  try {
    const bounds = contentView.getBounds();
    if (bounds.width < 120 || bounds.height < 40) return;

    const sampleX = Math.max(16, Math.floor(bounds.width * 0.28));
    const sampleW = Math.min(140, Math.max(40, bounds.width - sampleX - 16));
    const sampleH = 12;

    const img = await contentView.webContents.capturePage({
      x: sampleX,
      y: 4,
      width: sampleW,
      height: sampleH
    });

    const buf = img.toBitmap();
    if (!buf || buf.length < 16) return;

    const rs = [], gs = [], bs = [];
    for (let i = 0; i < buf.length; i += 4) {
      const a = buf[i + 3];
      if (a < 200) continue;
      bs.push(buf[i]);
      gs.push(buf[i + 1]);
      rs.push(buf[i + 2]);
    }
    if (rs.length < 10) return;

    rs.sort((a, b) => a - b);
    gs.sort((a, b) => a - b);
    bs.sort((a, b) => a - b);
    const mid = Math.floor(rs.length / 2);
    applyShellTheme(buildThemeFromRgb(rs[mid], gs[mid], bs[mid]));
  } catch (e) {
  } finally {
    sampleLock = false;
  }
}

function cycleThemeMode() {
  const cfg = loadConfig();
  const order = ['auto', 'dark', 'light'];
  const curr = cfg.themeMode || 'auto';
  const next = order[(order.indexOf(curr) + 1) % order.length];
  saveConfig({ themeMode: next });
  samplePageColorAndSync();
  const labelMap = {
    auto: '已切换：自适应 UI 配色',
    dark: '已切换：深色模式',
    light: '已切换：浅色模式'
  };
  sendToContent('toast', labelMap[next]);
  return next;
}

function applyZoom(wc, factor) {
  const clamped = Math.max(0.5, Math.min(3.0, Math.round(factor * 100) / 100));
  wc.setZoomFactor(clamped);
  saveConfig({ zoomFactor: clamped });
  sendToShell('zoom-updated', clamped);
  sendToContent('toast', '页面缩放：' + Math.round(clamped * 100) + '%');
  return clamped;
}

function applyOpacity(val) {
  if (!mainWindow) return 1.0;
  const clamped = Math.max(0.45, Math.min(1.0, Math.round(Number(val) * 100) / 100));
  mainWindow.setOpacity(clamped);
  saveConfig({ opacity: clamped });
  sendToShell('opacity-updated', clamped);
  sendToContent('toast', '窗口透明度：' + Math.round(clamped * 100) + '%');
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
  sendToShell('pin-updated', next);
  sendToContent('toast', next ? '已开启窗口置顶' : '已取消窗口置顶');
  return next;
}

async function clearCacheAndReload() {
  if (!contentView) return { success: false };
  try {
    sendToContent('toast', '正在清除缓存...');
    await contentView.webContents.session.clearCache();
    contentView.webContents.reloadIgnoringCache();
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
    req.setTimeout(12000, () => req.destroy(new Error('请求超时')));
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
      file.on('finish', () => file.close(() => resolve(destPath)));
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
    sendToContent('toast', '正在检查 Mellow 更新...');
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
      sendToContent('toast', '正在后台下载安装包，请稍候...');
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

function attachShortcuts(wc) {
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
      if (contentView) contentView.webContents.reload();
    } else if (ctrl && !shift && !alt && key === 'b') {
      event.preventDefault();
      setSidebarMode(sidebarMode === 'closed' ? 'compact' : 'closed');
    } else if (ctrl && shift && key === 'l') {
      event.preventDefault();
      cycleThemeMode();
    } else if (ctrl && shift && key === 't') {
      event.preventDefault();
      toggleAlwaysOnTop();
    } else if (ctrl && shift && key === 'u') {
      event.preventDefault();
      checkForUpdates();
    } else if (ctrl && !alt && (input.key === '=' || input.key === '+')) {
      event.preventDefault();
      if (contentView) applyZoom(contentView.webContents, contentView.webContents.getZoomFactor() + 0.1);
    } else if (ctrl && !alt && input.key === '-') {
      event.preventDefault();
      if (contentView) applyZoom(contentView.webContents, contentView.webContents.getZoomFactor() - 0.1);
    } else if (ctrl && !alt && input.key === '0') {
      event.preventDefault();
      if (contentView) applyZoom(contentView.webContents, 1.0);
    } else if (ctrl && alt && input.key === 'ArrowUp') {
      event.preventDefault();
      applyOpacity(mainWindow.getOpacity() + 0.05);
    } else if (ctrl && alt && input.key === 'ArrowDown') {
      event.preventDefault();
      applyOpacity(mainWindow.getOpacity() - 0.05);
    } else if (alt && input.key === 'Home') {
      event.preventDefault();
      if (contentView) contentView.webContents.loadFile(homeFile);
    } else if (ctrl && !shift && !alt && key === 'q') {
      event.preventDefault();
      isQuitting = true;
      app.quit();
    }
  });
}

function createTray() {
  const iconPath = fs.existsSync(defaultIconIco) ? defaultIconIco : defaultIconPng;
  tray = new Tray(iconPath);
  tray.setToolTip('Mellow (Alt+Q 快速隐藏/显示)');

  const updateTrayMenu = () => {
    const cfg = loadConfig();
    const contextMenu = Menu.buildFromTemplate([
      { label: '显示 / 隐藏窗口 (Alt+Q)', click: () => toggleWindowVisibility() },
      { label: '返回主页 (Alt+Home)', click: () => { if (mainWindow && contentView) { mainWindow.show(); contentView.webContents.loadFile(homeFile); } } },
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
      color: '#ffffff',
      symbolColor: '#1f1f1f',
      height: TITLEBAR_HEIGHT
    },
    backgroundColor: '#ffffff',
    opacity: typeof cfg.opacity === 'number' ? cfg.opacity : 1.0,
    alwaysOnTop: !!cfg.alwaysOnTop,
    show: false,
    icon: iconToUse,
    webPreferences: {
      preload: path.join(__dirname, 'shell-preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  contentView = new WebContentsView({
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      backgroundThrottling: false
    }
  });

  mainWindow.contentView.addChildView(contentView);

  mainWindow.loadFile(shellFile);
  contentView.webContents.loadFile(homeFile);

  attachShortcuts(mainWindow.webContents);
  attachShortcuts(contentView.webContents);

  mainWindow.once('ready-to-show', () => {
    layoutContentView();
    mainWindow.show();
    setTimeout(samplePageColorAndSync, 260);
  });

  const relayout = () => {
    layoutContentView();
    setTimeout(layoutContentView, 50);
  };

  mainWindow.on('resize', () => {
    layoutContentView();
    if (!mainWindow.isFullScreen() && !mainWindow.isMaximized()) {
      const [width, height] = mainWindow.getSize();
      const baseWidth = Math.max(420, width - (SIDEBAR_WIDTHS[sidebarMode] || 0));
      saveConfig({ width: baseWidth, height });
    }
  });
  mainWindow.on('maximize', relayout);
  mainWindow.on('unmaximize', relayout);

  mainWindow.on('enter-full-screen', () => {
    relayout();
    sendToShell('immersive-changed', true);
    sendToContent('toast', '已进入全屏沉浸（按 F11 退出）');
  });

  mainWindow.on('leave-full-screen', () => {
    relayout();
    sendToShell('immersive-changed', false);
    sendToContent('toast', '已退出全屏沉浸');
    setTimeout(samplePageColorAndSync, 180);
  });

  const cwc = contentView.webContents;
  cwc.on('did-finish-load', () => {
    const latest = loadConfig();
    if (latest.zoomFactor) {
      cwc.setZoomFactor(latest.zoomFactor);
    }
    setTimeout(samplePageColorAndSync, 180);
    setTimeout(samplePageColorAndSync, 900);
    setTimeout(samplePageColorAndSync, 2200);
  });

  cwc.on('did-navigate', () => {
    setTimeout(samplePageColorAndSync, 350);
  });

  const themePoll = setInterval(() => {
    if (mainWindow && !mainWindow.isDestroyed() && mainWindow.isVisible() && !mainWindow.isMinimized()) {
      samplePageColorAndSync();
    }
  }, 2500);

  mainWindow.on('close', (e) => {
    if (!isQuitting) {
      e.preventDefault();
      mainWindow.hide();
    }
  });

  mainWindow.on('closed', () => {
    clearInterval(themePoll);
    contentView = null;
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
    themeMode: cfg.themeMode || 'auto',
    sidebarMode,
    isFullScreen: mainWindow ? mainWindow.isFullScreen() : false,
    appVersion: pkg.version,
    sampledTheme: currentShellTheme
  };
});

ipcMain.handle('set-sidebar-mode', (_e, mode) => setSidebarMode(mode));
ipcMain.handle('cycle-theme-mode', () => cycleThemeMode());
ipcMain.handle('toggle-immersive', () => toggleImmersive());
ipcMain.handle('reload-page', () => { if (contentView) contentView.webContents.reload(); });
ipcMain.handle('clear-cache', () => clearCacheAndReload());
ipcMain.handle('go-home', () => { if (contentView) contentView.webContents.loadFile(homeFile); });
ipcMain.handle('hide-to-tray', () => { if (mainWindow) mainWindow.hide(); });
ipcMain.handle('quit-app', () => { isQuitting = true; app.quit(); });
ipcMain.handle('toggle-always-on-top', () => toggleAlwaysOnTop());
ipcMain.handle('set-opacity', (_e, val) => applyOpacity(val));
ipcMain.handle('zoom-delta', (_e, delta) => {
  if (!contentView) return 1.0;
  return applyZoom(contentView.webContents, contentView.webContents.getZoomFactor() + delta);
});
ipcMain.handle('zoom-reset', () => {
  if (!contentView) return 1.0;
  return applyZoom(contentView.webContents, 1.0);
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
    sendToContent('toast', '窗口图标已更新');
    return { success: true };
  } catch (e) {
    return { success: false };
  }
});

app.whenReady().then(() => {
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
