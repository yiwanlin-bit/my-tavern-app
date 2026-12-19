const { app, BrowserWindow, WebContentsView, ipcMain, dialog, nativeImage, Tray, globalShortcut, protocol, shell, screen, safeStorage } = require('electron');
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
const SIDEBAR_WIDTHS = { closed: 0, compact: 56, full: 260 };

const configPath = path.join(app.getPath('userData'), 'mellow-config.json');
const assetsDir = path.join(__dirname, '..', 'assets');
const homeFile = path.join(__dirname, '..', 'www', 'index.html');
const shellFile = path.join(__dirname, 'shell.html');
const modalFile = path.join(__dirname, 'modal.html');
const trayMenuFile = path.join(__dirname, 'tray-menu.html');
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
    themeMode: 'auto',
    closeAction: 'ask', // 'ask' | 'tray' | 'quit'
    updateTokenEnc: null,
    lastReleasePublishedAt: null,
    customAppIcon: null
  };
}

function saveConfig(data) {
  try {
    const current = loadConfig();
    fs.writeFileSync(configPath, JSON.stringify({ ...current, ...data }, null, 2));
  } catch (e) {}
}

function saveUpdateToken(token) {
  if (!token) {
    saveConfig({ updateTokenEnc: null });
    return;
  }
  try {
    if (safeStorage && safeStorage.isEncryptionAvailable()) {
      const enc = safeStorage.encryptString(token).toString('base64');
      saveConfig({ updateTokenEnc: 'enc:' + enc });
      return;
    }
  } catch (e) {}
  saveConfig({ updateTokenEnc: 'b64:' + Buffer.from(token, 'utf8').toString('base64') });
}

function loadUpdateToken() {
  const cfg = loadConfig();
  const raw = cfg.updateTokenEnc;
  if (!raw || typeof raw !== 'string') return '';
  try {
    if (raw.startsWith('enc:') && safeStorage && safeStorage.isEncryptionAvailable()) {
      return safeStorage.decryptString(Buffer.from(raw.slice(4), 'base64'));
    }
    if (raw.startsWith('b64:')) {
      return Buffer.from(raw.slice(4), 'base64').toString('utf8');
    }
  } catch (e) {}
  return '';
}

let mainWindow = null;
let homeView = null;
let tavernView = null;
let activeViewMode = 'home'; // 'home' | 'tavern'
let activeTavern = null; // { id: string, name: string, url: string }
let tavernLoadFailed = false;
let lastTavernTheme = null;
let tray = null;
let trayMenuWin = null;
let activeModalWin = null;
let isQuitting = false;
let sidebarMode = 'closed';

let currentShellTheme = {
  bgHex: '#ffffff',
  textHex: '#1f1f1f',
  border: 'rgba(0, 0, 0, 0.07)',
  hover: 'rgba(0, 0, 0, 0.06)',
  isDark: false
};

function hasLiveTavern() {
  return Boolean(
    tavernView &&
    tavernView.webContents &&
    !tavernView.webContents.isDestroyed() &&
    activeTavern &&
    activeTavern.url
  );
}

function getActiveContentView() {
  if (activeViewMode === 'tavern' && hasLiveTavern()) {
    return tavernView;
  }
  return homeView;
}

function normalizeTavernUrl(raw) {
  try {
    const u = new URL(String(raw || '').trim());
    u.hash = '';
    return u.toString().replace(/\/$/, '');
  } catch {
    return String(raw || '').trim().replace(/\/$/, '');
  }
}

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

function sendToHome(channel, payload) {
  if (homeView && homeView.webContents && !homeView.webContents.isDestroyed()) {
    homeView.webContents.send(channel, payload);
  }
}

function sendToContent(channel, payload) {
  const target = getActiveContentView();
  if (target && target.webContents && !target.webContents.isDestroyed()) {
    target.webContents.send(channel, payload);
  }
}

function syncRunningViewState() {
  const running = hasLiveTavern() ? { ...activeTavern } : null;
  sendToShell('view-state-changed', {
    viewMode: activeViewMode,
    runningTavern: running
  });
  sendToHome('running-tavern-state', running);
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
  if (!mainWindow || mainWindow.isDestroyed()) return;
  const [width, height] = mainWindow.getContentSize();
  const isFs = mainWindow.isFullScreen();
  const top = isFs ? 0 : TITLEBAR_HEIGHT;
  const left = SIDEBAR_WIDTHS[sidebarMode] || 0;
  const rect = {
    x: left,
    y: top,
    width: Math.max(0, width - left),
    height: Math.max(0, height - top)
  };
  if (homeView) homeView.setBounds(rect);
  if (tavernView) tavernView.setBounds(rect);
}

function setSidebarMode(nextMode) {
  if (!mainWindow || mainWindow.isDestroyed()) return sidebarMode;
  if (!['closed', 'compact', 'full'].includes(nextMode) || nextMode === sidebarMode) return sidebarMode;

  const oldW = SIDEBAR_WIDTHS[sidebarMode] || 0;
  const newW = SIDEBAR_WIDTHS[nextMode] || 0;
  const delta = newW - oldW;
  sidebarMode = nextMode;

  if (!mainWindow.isMaximized() && !mainWindow.isFullScreen() && delta !== 0) {
    const b = mainWindow.getBounds();
    const display = screen.getDisplayMatching(b);
    const wa = display.workArea;

    let targetW = Math.min(wa.width, Math.max(420, b.width + delta));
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
  if (sidebarMode !== 'closed') setTimeout(samplePageColorAndSync, 120);
  return sidebarMode;
}

// 仅在页面加载/切换时采样一次，不做定时轮询，省内存不掉帧
let sampleLock = false;
let sampleTimers = [];
let lastSampleTs = 0;
let visualDebounceTimer = null;

function scheduleThemeSampleBurst() {
  sampleTimers.forEach(t => clearTimeout(t));
  sampleTimers = [400, 1500, 3500, 6500, 10000].map(ms => setTimeout(samplePageColorAndSync, ms));
}

function requestThrottledSample() {
  if (visualDebounceTimer) clearTimeout(visualDebounceTimer);
  const elapsed = Date.now() - lastSampleTs;
  const wait = elapsed < 900 ? (900 - elapsed) : 120;
  visualDebounceTimer = setTimeout(() => {
    visualDebounceTimer = null;
    samplePageColorAndSync();
  }, wait);
}
async function samplePageColorAndSync() {
  const targetView = getActiveContentView();
  if (sampleLock || !mainWindow || mainWindow.isDestroyed() || !targetView) return;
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
  lastSampleTs = Date.now();
  try {
    const bounds = targetView.getBounds();
    if (bounds.width < 120 || bounds.height < 40) return;
    const sampleX = Math.max(16, Math.floor(bounds.width * 0.28));
    const sampleW = Math.min(120, Math.max(40, bounds.width - sampleX - 16));
    const img = await targetView.webContents.capturePage({ x: sampleX, y: 4, width: sampleW, height: 10 });
    const buf = img.toBitmap();
    if (!buf || buf.length < 16) return;

    const rs = [], gs = [], bs = [];
    for (let i = 0; i < buf.length; i += 4) {
      if (buf[i + 3] < 200) continue;
      bs.push(buf[i]); gs.push(buf[i + 1]); rs.push(buf[i + 2]);
    }
    if (rs.length < 10) return;
    rs.sort((a, b) => a - b); gs.sort((a, b) => a - b); bs.sort((a, b) => a - b);
    const mid = Math.floor(rs.length / 2);
    const sampled = buildThemeFromRgb(rs[mid], gs[mid], bs[mid]);
    if (targetView === tavernView && activeViewMode === 'tavern') {
      lastTavernTheme = sampled;
    }
    applyShellTheme(sampled);
  } catch (e) {
  } finally {
    sampleLock = false;
  }
}

function setActiveView(nextMode) {
  if (!mainWindow || mainWindow.isDestroyed()) return activeViewMode;
  const targetMode = (nextMode === 'tavern' && hasLiveTavern()) ? 'tavern' : 'home';
  activeViewMode = targetMode;

  const cfg = loadConfig();
  if (targetMode === 'tavern' && tavernView) {
    if (typeof tavernView.setVisible === 'function') tavernView.setVisible(true);
    mainWindow.contentView.addChildView(tavernView);
    if (homeView && typeof homeView.setVisible === 'function') homeView.setVisible(false);
    layoutContentView();
    if (!tavernView.webContents.isDestroyed()) tavernView.webContents.focus();
    if (cfg.themeMode === 'auto' && lastTavernTheme) {
      applyShellTheme(lastTavernTheme);
    }
    setTimeout(samplePageColorAndSync, 100);
    setTimeout(samplePageColorAndSync, 420);
  } else {
    if (homeView) {
      if (typeof homeView.setVisible === 'function') homeView.setVisible(true);
      mainWindow.contentView.addChildView(homeView);
    }
    if (tavernView && typeof tavernView.setVisible === 'function') tavernView.setVisible(false);
    layoutContentView();
    if (homeView && homeView.webContents && !homeView.webContents.isDestroyed()) {
      homeView.webContents.focus();
    }
    if (cfg.themeMode === 'auto') {
      applyShellTheme(buildThemeFromRgb(255, 255, 255));
    } else {
      samplePageColorAndSync();
    }
    setTimeout(samplePageColorAndSync, 120);
  }

  syncRunningViewState();
  return activeViewMode;
}

function ensureTavernView() {
  if (tavernView && tavernView.webContents && !tavernView.webContents.isDestroyed()) {
    return tavernView;
  }
  tavernView = new WebContentsView({
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      backgroundThrottling: false
    }
  });
  mainWindow.contentView.addChildView(tavernView);
  layoutContentView();

  const twc = tavernView.webContents;
  attachShortcuts(twc);
  const cfg = loadConfig();
  if (cfg.zoomFactor) twc.setZoomFactor(cfg.zoomFactor);

  twc.on('did-fail-load', (_e, errorCode, _desc, _url, isMainFrame) => {
    if (isMainFrame && errorCode !== -3) {
      tavernLoadFailed = true;
    }
  });

  twc.on('did-finish-load', () => {
    const latest = loadConfig();
    if (latest.zoomFactor) twc.setZoomFactor(latest.zoomFactor);
    const curUrl = String(twc.getURL() || '');
    if (curUrl && !curUrl.startsWith('chrome-error://')) {
      tavernLoadFailed = false;
    }
    if (activeViewMode === 'tavern') scheduleThemeSampleBurst();
  });

  twc.on('did-stop-loading', () => {
    if (activeViewMode === 'tavern') requestThrottledSample();
  });

  twc.on('did-navigate', (_e, url) => {
    if (url && !String(url).startsWith('chrome-error://')) {
      tavernLoadFailed = false;
    }
    if (activeViewMode === 'tavern') scheduleThemeSampleBurst();
  });

  return tavernView;
}

function destroyTavernView() {
  if (tavernView) {
    try {
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.contentView.removeChildView(tavernView);
      }
    } catch (_) {}
    try {
      if (tavernView.webContents && !tavernView.webContents.isDestroyed()) {
        tavernView.webContents.close();
      }
    } catch (_) {}
  }
  tavernView = null;
  activeTavern = null;
  tavernLoadFailed = false;
  lastTavernTheme = null;
  if (activeViewMode !== 'home') {
    setActiveView('home');
  } else {
    syncRunningViewState();
  }
}

function openOrResumeTavern(payload) {
  if (!mainWindow || mainWindow.isDestroyed()) return { success: false };
  const targetUrl = normalizeTavernUrl(payload && payload.url);
  if (!targetUrl) return { success: false };

  if (hasLiveTavern() && activeTavern.url === targetUrl) {
    const curUrl = String(tavernView.webContents.getURL() || '');
    const isErrorPage = tavernLoadFailed || !curUrl || curUrl === 'about:blank' || curUrl.startsWith('chrome-error://');
    activeTavern = {
      id: (payload && payload.id) || activeTavern.id || '',
      name: (payload && payload.name) || activeTavern.name || targetUrl,
      url: targetUrl
    };
    if (!isErrorPage) {
      setActiveView('tavern');
      return { success: true, resumed: true };
    }
    tavernLoadFailed = false;
    setActiveView('tavern');
    tavernView.webContents.loadURL(targetUrl);
    return { success: true, resumed: false };
  }

  ensureTavernView();
  tavernLoadFailed = false;
  lastTavernTheme = null;
  activeTavern = {
    id: (payload && payload.id) || '',
    name: (payload && payload.name) || targetUrl,
    url: targetUrl
  };
  setActiveView('tavern');
  tavernView.webContents.loadURL(targetUrl);
  return { success: true, resumed: false };
}

function toggleHomeAndTavern() {
  if (activeViewMode === 'tavern') {
    setActiveView('home');
  } else if (hasLiveTavern()) {
    setActiveView('tavern');
  }
}

function reloadActivePage() {
  const target = getActiveContentView();
  if (target && target.webContents && !target.webContents.isDestroyed()) {
    target.webContents.reload();
  }
}

// 统一 Gemini 温柔风弹窗（按需创建，关闭即销毁，不占常驻内存）
function showGentleModal(options) {
  return new Promise((resolve) => {
    if (!mainWindow || mainWindow.isDestroyed()) {
      resolve({ action: 'cancel' });
      return;
    }
    if (activeModalWin && !activeModalWin.isDestroyed()) {
      try { activeModalWin.close(); } catch (_) {}
    }

    const b = mainWindow.getBounds();
    const modalWin = new BrowserWindow({
      parent: mainWindow,
      modal: true,
      frame: false,
      transparent: true,
      resizable: false,
      movable: false,
      minimizable: false,
      maximizable: false,
      skipTaskbar: true,
      show: false,
      x: b.x,
      y: b.y,
      width: b.width,
      height: b.height,
      webPreferences: {
        preload: path.join(__dirname, 'modal-preload.js'),
        contextIsolation: true,
        nodeIntegration: false
      }
    });

    activeModalWin = modalWin;
    let settled = false;

    const cleanupAndResolve = (res) => {
      if (settled) return;
      settled = true;
      ipcMain.removeListener('modal-resolve', onResolve);
      if (!modalWin.isDestroyed()) modalWin.close();
      activeModalWin = null;
      resolve(res || { action: 'cancel' });
    };

    const onResolve = (_e, res) => cleanupAndResolve(res);
    ipcMain.once('modal-resolve', onResolve);

    modalWin.on('closed', () => {
      if (!settled) {
        settled = true;
        ipcMain.removeListener('modal-resolve', onResolve);
        activeModalWin = null;
        resolve({ action: 'cancel' });
      }
    });

    modalWin.loadFile(modalFile);
    modalWin.once('ready-to-show', () => {
      modalWin.webContents.send('modal-init', {
        ...options,
        isDark: !!currentShellTheme.isDark
      });
      modalWin.show();
    });
  });
}

// 自绘 Gemini 质感 + 鸿蒙字体托盘菜单
function showCustomTrayMenu() {
  if (trayMenuWin && !trayMenuWin.isDestroyed()) {
    trayMenuWin.close();
    trayMenuWin = null;
    return;
  }

  const menuW = 224;
  const menuH = 264;
  const cursor = screen.getCursorScreenPoint();
  const display = screen.getDisplayNearestPoint(cursor);
  const wa = display.workArea;

  let x = Math.round(cursor.x - menuW / 2);
  let y = Math.round(cursor.y - menuH - 6);
  if (x < wa.x + 6) x = wa.x + 6;
  if (x + menuW > wa.x + wa.width - 6) x = wa.x + wa.width - menuW - 6;
  if (y < wa.y + 6) y = Math.min(wa.y + wa.height - menuH - 6, cursor.y + 8);

  trayMenuWin = new BrowserWindow({
    x,
    y,
    width: menuW,
    height: menuH,
    frame: false,
    transparent: true,
    resizable: false,
    movable: false,
    alwaysOnTop: true,
    skipTaskbar: true,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'tray-preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  trayMenuWin.loadFile(trayMenuFile);
  trayMenuWin.once('ready-to-show', () => {
    const cfg = loadConfig();
    trayMenuWin.webContents.send('tray-state', {
      isDark: !!currentShellTheme.isDark,
      isVisible: !!(mainWindow && mainWindow.isVisible()),
      alwaysOnTop: !!cfg.alwaysOnTop
    });
    trayMenuWin.show();
    trayMenuWin.focus();
  });

  trayMenuWin.on('blur', () => {
    if (trayMenuWin && !trayMenuWin.isDestroyed()) {
      trayMenuWin.close();
      trayMenuWin = null;
    }
  });
}

ipcMain.on('tray-action', (_e, act) => {
  if (trayMenuWin && !trayMenuWin.isDestroyed()) {
    trayMenuWin.close();
    trayMenuWin = null;
  }
  if (act === 'toggle-visible') toggleWindowVisibility();
  else if (act === 'go-home') {
    if (mainWindow) {
      mainWindow.show();
      mainWindow.focus();
      setActiveView('home');
    }
  } else if (act === 'toggle-immersive') {
    if (mainWindow) { mainWindow.show(); toggleImmersive(); }
  } else if (act === 'toggle-pin') toggleAlwaysOnTop();
  else if (act === 'check-update') {
    if (mainWindow) { mainWindow.show(); mainWindow.focus(); }
    checkForUpdates();
  } else if (act === 'quit') {
    isQuitting = true;
    app.quit();
  }
});

function cycleThemeMode() {
  const cfg = loadConfig();
  const order = ['auto', 'dark', 'light'];
  const next = order[(order.indexOf(cfg.themeMode || 'auto') + 1) % order.length];
  saveConfig({ themeMode: next });
  samplePageColorAndSync();
  const labelMap = { auto: '已切换：自适应 UI 配色', dark: '已切换：深色模式', light: '已切换：浅色模式' };
  sendToContent('toast', labelMap[next]);
  return next;
}

function getCurrentZoomFactor() {
  const target = getActiveContentView();
  if (target && target.webContents && !target.webContents.isDestroyed()) {
    return target.webContents.getZoomFactor();
  }
  const cfg = loadConfig();
  return cfg.zoomFactor || 1.0;
}

function applyZoom(factor) {
  const clamped = Math.max(0.5, Math.min(3.0, Math.round(factor * 100) / 100));
  if (homeView && homeView.webContents && !homeView.webContents.isDestroyed()) {
    homeView.webContents.setZoomFactor(clamped);
  }
  if (tavernView && tavernView.webContents && !tavernView.webContents.isDestroyed()) {
    tavernView.webContents.setZoomFactor(clamped);
  }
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
  if (mainWindow.isVisible()) mainWindow.hide();
  else { mainWindow.show(); mainWindow.focus(); }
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
  const active = getActiveContentView();
  if (!active || !active.webContents || active.webContents.isDestroyed()) return { success: false };
  try {
    sendToContent('toast', '正在清除缓存并刷新...');
    await active.webContents.session.clearCache();
    if (hasLiveTavern()) {
      tavernView.webContents.reloadIgnoringCache();
    }
    if (active === homeView && homeView && homeView.webContents && !homeView.webContents.isDestroyed()) {
      homeView.webContents.reloadIgnoringCache();
    }
    return { success: true };
  } catch (e) {
    return { success: false, error: e.message };
  }
}

function loadBuildMeta() {
  try {
    const metaPath = path.join(assetsDir, 'build-meta.json');
    if (fs.existsSync(metaPath)) {
      return JSON.parse(fs.readFileSync(metaPath, 'utf8'));
    }
  } catch (e) {}
  return {};
}

function compareSemver(a, b) {
  const pa = String(a || '').split('.').map(n => parseInt(n, 10) || 0);
  const pb = String(b || '').split('.').map(n => parseInt(n, 10) || 0);
  for (let i = 0; i < 3; i++) {
    if ((pa[i] || 0) > (pb[i] || 0)) return 1;
    if ((pa[i] || 0) < (pb[i] || 0)) return -1;
  }
  return 0;
}

function fetchJson(url, token) {
  return new Promise((resolve, reject) => {
    const headers = {
      'User-Agent': `Mellow-Desktop/${pkg.version}`,
      'Accept': 'application/vnd.github+json',
      'Cache-Control': 'no-cache'
    };
    if (token) headers['Authorization'] = `Bearer ${token}`;

    const req = https.get(url, { headers }, (res) => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        return resolve(fetchJson(res.headers.location, token));
      }
      if (res.statusCode !== 200) return reject(new Error(`HTTP ${res.statusCode}`));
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

function downloadPrivateAsset(assetApiUrl, destPath, token) {
  return new Promise((resolve, reject) => {
    const doGet = (targetUrl, useAuth) => {
      const headers = {
        'User-Agent': `Mellow-Desktop/${pkg.version}`,
        'Accept': 'application/octet-stream'
      };
      if (useAuth && token) headers['Authorization'] = `Bearer ${token}`;

      const req = https.get(targetUrl, { headers }, (res) => {
        if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
          // GitHub 重定向到 S3 临时直链时不能再带 Authorization 头
          return doGet(res.headers.location, false);
        }
        if (res.statusCode !== 200) return reject(new Error(`下载失败 HTTP ${res.statusCode}`));
        const file = fs.createWriteStream(destPath);
        res.pipe(file);
        file.on('finish', () => file.close(() => resolve(destPath)));
        file.on('error', (err) => {
          try { fs.unlinkSync(destPath); } catch (_) {}
          reject(err);
        });
      });
      req.on('error', reject);
    };
    doGet(assetApiUrl, true);
  });
}

async function promptForUpdateToken() {
  const res = await showGentleModal({
    title: '输入更新密码',
    desc: '这是你的专属私有更新通道，请输入 GitHub Token（验证通过后会在本机加密记住）。',
    showInput: true,
    placeholder: '粘贴 github_pat_... 或 ghp_...',
    primaryText: '保存并检查',
    secondaryText: '取消'
  });
  if (res.action === 'primary' && res.token) {
    saveUpdateToken(res.token);
    return res.token;
  }
  return null;
}

async function checkForUpdates(forceAskToken = false) {
  if (!mainWindow) return { status: 'no-window' };

  let token = loadUpdateToken();
  if (forceAskToken || !token) {
    const entered = await promptForUpdateToken();
    if (!entered) return { status: 'cancelled' };
    token = entered;
  }

  try {
    sendToContent('toast', '正在检查 Mellow 更新...');
    const release = await fetchJson(`https://api.github.com/repos/${GITHUB_REPO}/releases/latest`, token);
    const exeAssets = (release.assets || []).filter(a => a.name && a.name.toLowerCase().endsWith('.exe'));
    exeAssets.sort((a, b) => {
      const aMellow = a.name.toLowerCase().includes('mellow') ? 1 : 0;
      const bMellow = b.name.toLowerCase().includes('mellow') ? 1 : 0;
      if (aMellow !== bMellow) return bMellow - aMellow;
      return new Date(b.updated_at || b.created_at || 0) - new Date(a.updated_at || a.created_at || 0);
    });
    const exeAsset = exeAssets[0];

    // 优先读取 .exe 安装包本身的真实最新上传时间（避免固定 latest 标签复用导致 release.published_at 一直停留在昨天）
    const assetTime = exeAsset ? (exeAsset.updated_at || exeAsset.created_at || '') : '';
    const effectiveTime = assetTime || release.published_at || '';
    const publishedText = effectiveTime ? new Date(effectiveTime).toLocaleString('zh-CN') : '未知时间';
    const assetStamp = exeAsset
      ? `${exeAsset.id || ''}:${exeAsset.updated_at || ''}:${exeAsset.size || ''}`
      : effectiveTime;

    const cfg = loadConfig();
    const buildMeta = loadBuildMeta();
    const builtAtMs = buildMeta.builtAt ? Date.parse(buildMeta.builtAt) : 0;
    const effectiveMs = effectiveTime ? Date.parse(effectiveTime) : 0;

    const verSource = `${release.tag_name || ''} ${release.name || ''} ${exeAsset ? exeAsset.name : ''}`;
    const remoteVerMatch = verSource.match(/(\d+\.\d+\.\d+)/);
    const remoteVer = remoteVerMatch ? remoteVerMatch[1] : null;

    let isAlreadyLatest = false;
    if (remoteVer) {
      isAlreadyLatest = compareSemver(remoteVer, pkg.version) <= 0;
    } else {
      const sameSavedStamp = Boolean(
        (cfg.lastReleaseAssetStamp && cfg.lastReleaseAssetStamp === assetStamp) ||
        (cfg.lastReleasePublishedAt && effectiveTime && cfg.lastReleasePublishedAt === effectiveTime)
      );
      const builtFromSameOrNewerRun = Boolean(
        builtAtMs > 0 && effectiveMs > 0 && effectiveMs <= builtAtMs + 10 * 60 * 1000
      );
      isAlreadyLatest = sameSavedStamp || builtFromSameOrNewerRun;
    }

    if (!exeAsset || isAlreadyLatest) {
      const latestRes = await showGentleModal({
        title: '你已经是最新版本啦~~~',
        desc: `当前版本：v${pkg.version}\n最近检查时间：${new Date().toLocaleTimeString('zh-CN')}`,
        primaryText: '好哒',
        extraText: '修改更新密码'
      });
      if (latestRes.action === 'extra') return checkForUpdates(true);
      return { status: 'latest' };
    }

    const displayBuildName = remoteVer
      ? `Mellow v${remoteVer}`
      : (release.name || release.tag_name || '最新构建');

    const choice = await showGentleModal({
      title: '发现 Mellow 新版本',
      desc: `当前版本：v${pkg.version}\n最新构建：${displayBuildName}\n更新时间：${publishedText}\n安装包：${exeAsset.name}`,
      primaryText: '立即下载并安装',
      secondaryText: '稍后再说',
      extraText: '修改更新密码'
    });

    if (choice.action === 'extra') return checkForUpdates(true);

    if (choice.action === 'primary') {
      sendToContent('toast', '正在后台下载安装包，请稍候...');
      const safeFileName = `Mellow-Update-${Date.now()}.exe`;
      const dest = path.join(app.getPath('temp'), safeFileName);
      await downloadPrivateAsset(exeAsset.url, dest, token);
      saveConfig({
        lastReleasePublishedAt: effectiveTime,
        lastReleaseAssetStamp: assetStamp
      });
      const child = spawn(dest, [], { detached: true, stdio: 'ignore' });
      child.unref();
      isQuitting = true;
      app.quit();
      return { status: 'installing' };
    }
    return { status: 'cancelled' };
  } catch (err) {
    const errRes = await showGentleModal({
      title: '检查更新失败',
      desc: `暂时无法连接到私有更新通道（${err.message || err}）。\n如果密码失效或刚更换过 Token，可以点击左下角重新输入。`,
      primaryText: '知道了',
      extraText: '修改更新密码'
    });
    if (errRes.action === 'extra') return checkForUpdates(true);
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
      reloadActivePage();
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
      applyZoom(getCurrentZoomFactor() + 0.1);
    } else if (ctrl && !alt && input.key === '-') {
      event.preventDefault();
      applyZoom(getCurrentZoomFactor() - 0.1);
    } else if (ctrl && !alt && input.key === '0') {
      event.preventDefault();
      applyZoom(1.0);
    } else if (ctrl && alt && input.key === 'ArrowUp') {
      event.preventDefault();
      applyOpacity(mainWindow.getOpacity() + 0.05);
    } else if (ctrl && alt && input.key === 'ArrowDown') {
      event.preventDefault();
      applyOpacity(mainWindow.getOpacity() - 0.05);
    } else if (alt && input.key === 'Home') {
      event.preventDefault();
      toggleHomeAndTavern();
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
  tray.on('click', () => toggleWindowVisibility());
  tray.on('right-click', () => showCustomTrayMenu());
}

function createWindow() {
  const cfg = loadConfig();
  if (cfg.builtInIconRev !== '1.5.4') {
    cfg.customAppIcon = null;
    saveConfig({ customAppIcon: null, builtInIconRev: '1.5.4' });
  }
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

  homeView = new WebContentsView({
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      backgroundThrottling: true
    }
  });
  activeViewMode = 'home';

  mainWindow.contentView.addChildView(homeView);
  mainWindow.loadFile(shellFile);
  homeView.webContents.loadFile(homeFile);

  attachShortcuts(mainWindow.webContents);
  attachShortcuts(homeView.webContents);

  mainWindow.once('ready-to-show', () => {
    layoutContentView();
    mainWindow.show();
    setTimeout(samplePageColorAndSync, 240);
  });

  const relayout = () => {
    layoutContentView();
    setTimeout(layoutContentView, 50);
  };

  let resizeTimer = null;
  mainWindow.on('resize', () => {
    layoutContentView();
    if (!mainWindow.isFullScreen() && !mainWindow.isMaximized()) {
      if (resizeTimer) clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        if (!mainWindow || mainWindow.isDestroyed()) return;
        const [width, height] = mainWindow.getSize();
        const baseWidth = Math.max(420, width - (SIDEBAR_WIDTHS[sidebarMode] || 0));
        saveConfig({ width: baseWidth, height });
      }, 350);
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

  const hwc = homeView.webContents;
  hwc.on('did-finish-load', () => {
    const latest = loadConfig();
    if (latest.zoomFactor) hwc.setZoomFactor(latest.zoomFactor);
    syncRunningViewState();
    if (activeViewMode === 'home') scheduleThemeSampleBurst();
  });

  hwc.on('did-stop-loading', () => {
    if (activeViewMode === 'home') requestThrottledSample();
  });

  // 点击右上角 × 弹出 Gemini 温柔风确认框：最小化到系统托盘 / 直接退出
  mainWindow.on('close', async (e) => {
    if (isQuitting) return;
    e.preventDefault();

    const latestCfg = loadConfig();
    if (latestCfg.closeAction === 'tray') {
      mainWindow.hide();
      return;
    }
    if (latestCfg.closeAction === 'quit') {
      isQuitting = true;
      app.quit();
      return;
    }

    const res = await showGentleModal({
      title: '关闭 Mellow 窗口',
      desc: '要把 Mellow 最小化到右下角系统托盘继续在后台陪伴，还是直接退出呢？',
      showRemember: true,
      rememberLabel: '记住我的选择',
      primaryText: '最小化到系统托盘',
      secondaryText: '直接退出'
    });

    if (res.action === 'primary') {
      if (res.remember) saveConfig({ closeAction: 'tray' });
      mainWindow.hide();
    } else if (res.action === 'secondary') {
      if (res.remember) saveConfig({ closeAction: 'quit' });
      isQuitting = true;
      app.quit();
    }
  });

  mainWindow.on('closed', () => {
    homeView = null;
    tavernView = null;
    activeTavern = null;
    activeViewMode = 'home';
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
    sampledTheme: currentShellTheme,
    viewMode: activeViewMode,
    runningTavern: hasLiveTavern() ? { ...activeTavern } : null
  };
});

ipcMain.on('page-visual-changed', (event) => {
  const active = getActiveContentView();
  if (!active || event.sender !== active.webContents) return;
  requestThrottledSample();
});
ipcMain.handle('set-sidebar-mode', (_e, mode) => setSidebarMode(mode));
ipcMain.handle('cycle-theme-mode', () => cycleThemeMode());
ipcMain.handle('toggle-immersive', () => toggleImmersive());
ipcMain.handle('reload-page', () => reloadActivePage());
ipcMain.handle('clear-cache', () => clearCacheAndReload());
ipcMain.handle('go-home', () => toggleHomeAndTavern());
ipcMain.handle('open-tavern', (_e, srv) => openOrResumeTavern(srv));
ipcMain.handle('resume-tavern', () => {
  if (hasLiveTavern()) {
    setActiveView('tavern');
    return { success: true };
  }
  return { success: false };
});
ipcMain.handle('get-running-tavern', () => (hasLiveTavern() ? { ...activeTavern } : null));
ipcMain.handle('close-tavern-if-matches', (_e, srv) => {
  if (!hasLiveTavern() || !srv) return { closed: false };
  const targetUrl = normalizeTavernUrl(srv.url);
  if ((srv.id && activeTavern.id === srv.id) || (targetUrl && activeTavern.url === targetUrl)) {
    destroyTavernView();
    return { closed: true };
  }
  return { closed: false };
});
ipcMain.handle('update-tavern-meta', (_e, srv) => {
  if (!hasLiveTavern() || !srv) return { updated: false };
  const targetUrl = normalizeTavernUrl(srv.url);
  if (srv.id && activeTavern.id === srv.id) {
    if (targetUrl && targetUrl !== activeTavern.url) {
      // 用户修改了正在运行的酒馆链接，关闭旧地址后台会话以便下次加载新链接
      destroyTavernView();
      return { updated: true, closedOld: true };
    }
    activeTavern.name = srv.name || activeTavern.name;
    syncRunningViewState();
    return { updated: true };
  }
  return { updated: false };
});
ipcMain.handle('hide-to-tray', () => { if (mainWindow) mainWindow.hide(); });
ipcMain.handle('quit-app', () => { isQuitting = true; app.quit(); });
ipcMain.handle('toggle-always-on-top', () => toggleAlwaysOnTop());
ipcMain.handle('set-opacity', (_e, val) => applyOpacity(val));
ipcMain.handle('zoom-delta', (_e, delta) => applyZoom(getCurrentZoomFactor() + delta));
ipcMain.handle('zoom-reset', () => applyZoom(1.0));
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

app.on('will-quit', () => globalShortcut.unregisterAll());
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) createWindow();
  else if (mainWindow) mainWindow.show();
});
