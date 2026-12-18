const { ipcRenderer } = require('electron');

// Ctrl + 滚轮缩放
window.addEventListener('wheel', (e) => {
  if (e.ctrlKey) {
    e.preventDefault();
    const delta = e.deltaY < 0 ? 0.1 : -0.1;
    ipcRenderer.invoke('zoom-delta', delta);
  }
}, { passive: false });

// 注入全局鸿蒙字体
function injectGlobalStyles() {
  if (document.getElementById('mellow-global-style')) return;
  const style = document.createElement('style');
  style.id = 'mellow-global-style';
  style.textContent = `
    @font-face {
      font-family: 'HarmonyOS Sans';
      src: url('mellow-asset://fonts/HarmonyOS_Sans_SC_Medium.ttf') format('truetype');
      font-weight: 400 700;
      font-style: normal;
      font-display: swap;
    }
    html, body, button, input, select, textarea {
      font-family: 'HarmonyOS Sans', -apple-system, BlinkMacSystemFont, 'SF Pro Text', 'Segoe UI', sans-serif !important;
      -webkit-font-smoothing: antialiased;
    }
  `;
  (document.head || document.documentElement).appendChild(style);
}

const ICONS = {
  menu: `<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><line x1="4" y1="7" x2="20" y2="7"/><line x1="4" y1="12" x2="20" y2="12"/><line x1="4" y1="17" x2="20" y2="17"/></svg>`,
  home: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10.5L12 3l9 7.5"/><path d="M5.5 9.5V20h13V9.5"/></svg>`,
  reload: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 1 1-2.64-6.36"/><polyline points="21 3 21 9 15 9"/></svg>`,
  immersive: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/><line x1="21" y1="3" x2="14" y2="10"/><line x1="3" y1="21" x2="10" y2="14"/></svg>`,
  autoTheme: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 3a9 9 0 0 0 0 18z" fill="currentColor" stroke="none"/></svg>`,
  sun: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41"/></svg>`,
  moon: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>`,
  pin: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 17v5"/><path d="M9 3h6l-1 7 3 3H7l3-3-1-7z"/></svg>`,
  zoom: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="7"/><line x1="21" y1="21" x2="16.65" y2="16.65"/><line x1="11" y1="8" x2="11" y2="14"/><line x1="8" y1="11" x2="14" y2="11"/></svg>`,
  opacity: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 3v18"/><path d="M12 7l5-2.5M12 12l7-3.5M12 17l6-3"/></svg>`,
  iconPicker: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="4"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="M21 15l-5-5L5 21"/></svg>`,
  cache: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/></svg>`,
  update: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12"/><polyline points="7 10 12 15 17 10"/><path d="M5 20h14"/></svg>`,
  tray: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M17.94 17.94A10.94 10.94 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94"/><path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19"/><line x1="1" y1="1" x2="23" y2="23"/></svg>`,
  quit: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M18.36 6.64a9 9 0 1 1-12.73 0"/><line x1="12" y1="2" x2="12" y2="12"/></svg>`
};

async function mountDesktopUI() {
  if (document.getElementById('mellow-desktop-host')) return;
  injectGlobalStyles();

  const state = await ipcRenderer.invoke('get-ui-state');
  let themeMode = state.themeMode || 'auto'; // 'auto' | 'dark' | 'light'
  let sampledTheme = state.sampledTheme || { bgHex: '#ffffff', textHex: '#1f1f1f', isDark: false };
  let isImmersive = !!state.isFullScreen;
  let isVisible = false;
  let isExpanded = false;
  let isPinned = !!state.alwaysOnTop;

  const host = document.createElement('div');
  host.id = 'mellow-desktop-host';
  host.style.cssText = 'position:fixed;inset:0;z-index:2147483647;pointer-events:none;';
  const shadow = host.attachShadow({ mode: 'open' });

  shadow.innerHTML = `
    <style>
      @font-face {
        font-family: 'HarmonyOS Sans';
        src: url('mellow-asset://fonts/HarmonyOS_Sans_SC_Medium.ttf') format('truetype');
        font-weight: 400 700;
        font-style: normal;
        font-display: swap;
      }
      :host {
        --rail-w: 56px;
        --expanded-w: 264px;
        --sidebar-bg: #f4f3ef;
        --sidebar-border: rgba(0, 0, 0, 0.08);
        --hover-bg: rgba(0, 0, 0, 0.06);
        --active-bg: rgba(26, 115, 232, 0.12);
        --active-color: #1a73e8;
        --text: #1f1f1f;
        --muted: #6e6d68;
        --kbd-bg: rgba(0, 0, 0, 0.06);
        --shadow: 8px 0 28px rgba(0, 0, 0, 0.14);
        --toast-bg: rgba(32, 33, 36, 0.92);
        --toast-text: #f1f3f4;
        font-family: 'HarmonyOS Sans', -apple-system, BlinkMacSystemFont, 'SF Pro Text', 'Segoe UI', sans-serif;
      }
      * {
        box-sizing: border-box;
      }

      .edge-zone {
        position: fixed;
        top: 0;
        left: 0;
        bottom: 0;
        width: 8px;
        pointer-events: auto;
      }

      .sidebar {
        position: fixed;
        top: 0;
        left: 0;
        bottom: 0;
        width: var(--rail-w);
        background: var(--sidebar-bg);
        border-right: 1px solid var(--sidebar-border);
        color: var(--text);
        display: flex;
        flex-direction: column;
        padding: 10px 8px 12px;
        overflow: hidden;
        user-select: none;
        pointer-events: auto;
        transform: translateX(-100%);
        transition:
          transform 0.22s cubic-bezier(0.2, 0, 0, 1),
          width 0.25s cubic-bezier(0.2, 0, 0, 1),
          box-shadow 0.22s ease,
          background-color 0.25s ease;
      }
      .sidebar.visible {
        transform: translateX(0);
        box-shadow: var(--shadow);
      }
      .sidebar.expanded {
        width: var(--expanded-w);
      }

      .sidebar-header {
        display: flex;
        align-items: center;
        gap: 10px;
        height: 40px;
        padding: 0 2px;
        margin-bottom: 8px;
        flex-shrink: 0;
      }
      .icon-btn {
        width: 36px;
        height: 36px;
        border-radius: 50%;
        border: none;
        background: transparent;
        color: var(--text);
        cursor: pointer;
        display: flex;
        align-items: center;
        justify-content: center;
        flex-shrink: 0;
        transition: background-color 0.15s ease;
      }
      .icon-btn:hover {
        background: var(--hover-bg);
      }

      .brand-wrap {
        display: flex;
        align-items: baseline;
        gap: 6px;
        opacity: 0;
        pointer-events: none;
        transition: opacity 0.18s ease;
        white-space: nowrap;
      }
      .brand-name {
        font-size: 18px;
        font-weight: 600;
        letter-spacing: 0.4px;
        color: var(--text);
      }
      .brand-ver {
        font-size: 10.5px;
        color: var(--muted);
      }

      .sidebar-scroll {
        flex: 1;
        overflow-y: auto;
        overflow-x: hidden;
        scrollbar-width: none;
      }
      .sidebar-scroll::-webkit-scrollbar {
        display: none;
      }

      .group-title {
        font-size: 11px;
        color: var(--muted);
        padding: 0 12px;
        margin: 0;
        height: 0;
        opacity: 0;
        overflow: hidden;
        white-space: nowrap;
        letter-spacing: 0.06em;
        transition: opacity 0.18s ease, height 0.2s ease, margin 0.2s ease;
      }

      .menu-item {
        width: 100%;
        height: 38px;
        padding: 0 10px;
        margin-bottom: 3px;
        border: none;
        border-radius: 19px;
        background: transparent;
        color: var(--text);
        font-family: inherit;
        font-size: 13.5px;
        cursor: pointer;
        display: flex;
        align-items: center;
        justify-content: space-between;
        transition: background-color 0.15s ease, color 0.15s ease;
        text-align: left;
      }
      .menu-item:hover {
        background: var(--hover-bg);
      }
      .menu-item.active {
        background: var(--active-bg);
        color: var(--active-color);
      }

      .item-left {
        display: flex;
        align-items: center;
        gap: 13px;
        white-space: nowrap;
        min-width: 0;
      }
      .item-icon {
        width: 20px;
        height: 20px;
        display: flex;
        align-items: center;
        justify-content: center;
        flex-shrink: 0;
      }
      .item-label {
        opacity: 0;
        pointer-events: none;
        transition: opacity 0.15s ease;
        overflow: hidden;
        text-overflow: ellipsis;
      }

      .shortcut {
        font-family: inherit;
        font-size: 10.5px;
        color: var(--muted);
        background: var(--kbd-bg);
        padding: 2px 6px;
        border-radius: 6px;
        white-space: nowrap;
        opacity: 0;
        pointer-events: none;
        transition: opacity 0.15s ease;
        flex-shrink: 0;
      }

      .inline-panel {
        height: 0;
        opacity: 0;
        overflow: hidden;
        padding: 0 12px;
        transition: opacity 0.18s ease, height 0.2s ease, margin 0.2s ease;
      }
      .zoom-pill {
        display: flex;
        align-items: center;
        justify-content: space-between;
        background: var(--kbd-bg);
        border-radius: 12px;
        padding: 3px;
        margin-top: 2px;
      }
      .zoom-btn {
        flex: 1;
        height: 26px;
        border: none;
        border-radius: 9px;
        background: transparent;
        color: var(--text);
        font-family: inherit;
        font-size: 12px;
        cursor: pointer;
        transition: background-color 0.15s;
      }
      .zoom-btn:hover {
        background: var(--hover-bg);
      }
      .zoom-val {
        color: var(--muted);
        font-size: 11.5px;
      }

      .opacity-slider-wrap {
        display: flex;
        align-items: center;
        gap: 8px;
        padding: 4px 2px;
      }
      .opacity-slider-wrap input[type="range"] {
        flex: 1;
        height: 3px;
        accent-color: var(--active-color);
        cursor: pointer;
      }
      .opacity-pct {
        font-size: 11px;
        color: var(--muted);
        min-width: 32px;
        text-align: right;
      }

      .divider {
        height: 1px;
        background: var(--sidebar-border);
        margin: 8px 6px;
        flex-shrink: 0;
      }

      .sidebar-footer {
        flex-shrink: 0;
        padding-top: 4px;
      }

      .sidebar.expanded .brand-wrap,
      .sidebar.expanded .item-label,
      .sidebar.expanded .shortcut {
        opacity: 1;
      }
      .sidebar.expanded .group-title {
        opacity: 1;
        height: 20px;
        margin: 10px 0 4px;
      }
      .sidebar.expanded .inline-panel {
        opacity: 1;
        height: 36px;
        margin-bottom: 4px;
      }

      .toast {
        position: fixed;
        left: 50%;
        bottom: 24px;
        transform: translateX(-50%) translateY(14px);
        background: var(--toast-bg);
        color: var(--toast-text);
        padding: 8px 16px;
        border-radius: 20px;
        font-size: 12.5px;
        letter-spacing: 0.2px;
        box-shadow: 0 8px 24px rgba(0, 0, 0, 0.25);
        opacity: 0;
        pointer-events: none;
        transition: opacity 0.2s ease, transform 0.2s ease;
        white-space: nowrap;
      }
      .toast.show {
        opacity: 1;
        transform: translateX(-50%) translateY(0);
      }
    </style>

    <div class="edge-zone" id="edge-zone"></div>

    <aside class="sidebar" id="sidebar">
      <div class="sidebar-header">
        <button class="icon-btn" id="btn-toggle" title="展开/收起侧边栏 (Ctrl+B)">${ICONS.menu}</button>
        <div class="brand-wrap">
          <span class="brand-name">Mellow</span>
          <span class="brand-ver">v${state.appVersion || '1.4.3'}</span>
        </div>
      </div>

      <div class="sidebar-scroll">
        <div class="group-title">导航</div>
        <button class="menu-item" id="btn-home" title="返回主页 (Alt+Home)">
          <span class="item-left"><span class="item-icon">${ICONS.home}</span><span class="item-label">返回主页</span></span>
          <kbd class="shortcut">Alt+Home</kbd>
        </button>
        <button class="menu-item" id="btn-reload" title="刷新页面 (F5)">
          <span class="item-left"><span class="item-icon">${ICONS.reload}</span><span class="item-label">刷新页面</span></span>
          <kbd class="shortcut">F5</kbd>
        </button>

        <div class="group-title">界面</div>
        <button class="menu-item ${isImmersive ? 'active' : ''}" id="btn-immersive" title="全屏沉浸 (F11)">
          <span class="item-left"><span class="item-icon">${ICONS.immersive}</span><span class="item-label">全屏沉浸</span></span>
          <kbd class="shortcut">F11</kbd>
        </button>
        <button class="menu-item" id="btn-theme" title="切换配色模式：自适应 / 深色 / 浅色 (Ctrl+Shift+L)">
          <span class="item-left"><span class="item-icon" id="theme-icon">${ICONS.autoTheme}</span><span class="item-label" id="theme-label">自适应配色</span></span>
          <kbd class="shortcut">Ctrl+Shift+L</kbd>
        </button>
        <button class="menu-item ${isPinned ? 'active' : ''}" id="btn-pin" title="窗口置顶 (Ctrl+Shift+T)">
          <span class="item-left"><span class="item-icon">${ICONS.pin}</span><span class="item-label">窗口置顶</span></span>
          <kbd class="shortcut">Ctrl+Shift+T</kbd>
        </button>

        <div class="group-title">外观</div>
        <button class="menu-item" id="btn-zoom-row" title="调整缩放 (Ctrl+± / Ctrl+滚轮)">
          <span class="item-left"><span class="item-icon">${ICONS.zoom}</span><span class="item-label">页面缩放</span></span>
          <kbd class="shortcut">Ctrl+±</kbd>
        </button>
        <div class="inline-panel">
          <div class="zoom-pill">
            <button class="zoom-btn" id="btn-z-out" title="缩小 (Ctrl+-)">−</button>
            <button class="zoom-btn zoom-val" id="btn-z-reset" title="重置缩放 (Ctrl+0)">${Math.round((state.zoomFactor || 1) * 100)}%</button>
            <button class="zoom-btn" id="btn-z-in" title="放大 (Ctrl+=)">+</button>
          </div>
        </div>

        <button class="menu-item" id="btn-opacity-row" title="窗口透明度 (Ctrl+Alt+↑↓)">
          <span class="item-left"><span class="item-icon">${ICONS.opacity}</span><span class="item-label">窗口透明</span></span>
          <kbd class="shortcut">Ctrl+Alt+↑↓</kbd>
        </button>
        <div class="inline-panel">
          <div class="opacity-slider-wrap">
            <input id="opacity-range" type="range" min="45" max="100" step="1" value="${Math.round((state.opacity || 1) * 100)}" />
            <span class="opacity-pct" id="opacity-val">${Math.round((state.opacity || 1) * 100)}%</span>
          </div>
        </div>

        <button class="menu-item" id="btn-app-icon" title="更换窗口图标">
          <span class="item-left"><span class="item-icon">${ICONS.iconPicker}</span><span class="item-label">更换图标</span></span>
        </button>

        <div class="group-title">系统</div>
        <button class="menu-item" id="btn-cache" title="清除缓存并刷新 (Ctrl+Shift+R)">
          <span class="item-left"><span class="item-icon">${ICONS.cache}</span><span class="item-label">清除缓存</span></span>
          <kbd class="shortcut">Ctrl+Shift+R</kbd>
        </button>
        <button class="menu-item" id="btn-update" title="检查更新 (Ctrl+Shift+U)">
          <span class="item-left"><span class="item-icon">${ICONS.update}</span><span class="item-label">检查更新</span></span>
          <kbd class="shortcut">Ctrl+Shift+U</kbd>
        </button>
      </div>

      <div class="divider"></div>
      <div class="sidebar-footer">
        <button class="menu-item" id="btn-hide" title="隐藏到托盘 (Alt+Q)">
          <span class="item-left"><span class="item-icon">${ICONS.tray}</span><span class="item-label">隐藏托盘</span></span>
          <kbd class="shortcut">Alt+Q</kbd>
        </button>
        <button class="menu-item" id="btn-quit" title="退出 Mellow (Ctrl+Q)">
          <span class="item-left"><span class="item-icon">${ICONS.quit}</span><span class="item-label">退出</span></span>
          <kbd class="shortcut">Ctrl+Q</kbd>
        </button>
      </div>
    </aside>

    <div class="toast" id="toast"></div>
  `;

  document.documentElement.appendChild(host);

  const sidebar = shadow.getElementById('sidebar');
  const edgeZone = shadow.getElementById('edge-zone');
  const toastEl = shadow.getElementById('toast');
  const zoomValEl = shadow.getElementById('btn-z-reset');
  const opacityRange = shadow.getElementById('opacity-range');
  const opacityVal = shadow.getElementById('opacity-val');
  const pinBtn = shadow.getElementById('btn-pin');
  const immersiveBtn = shadow.getElementById('btn-immersive');
  const themeIconEl = shadow.getElementById('theme-icon');
  const themeLabelEl = shadow.getElementById('theme-label');

  let toastTimer = null;
  function showToast(msg) {
    if (!msg) return;
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2000);
  }

  function applyThemeVisuals() {
    let bg = '#ffffff';
    let isDark = false;

    if (themeMode === 'dark') {
      bg = '#1e1f20';
      isDark = true;
      themeIconEl.innerHTML = ICONS.moon;
      themeLabelEl.textContent = '深色模式';
    } else if (themeMode === 'light') {
      bg = '#f8f9fa';
      isDark = false;
      themeIconEl.innerHTML = ICONS.sun;
      themeLabelEl.textContent = '浅色模式';
    } else {
      bg = (sampledTheme && sampledTheme.bgHex) ? sampledTheme.bgHex : '#f4f3ef';
      isDark = !!(sampledTheme && sampledTheme.isDark);
      themeIconEl.innerHTML = ICONS.autoTheme;
      themeLabelEl.textContent = '自适应配色';
    }

    host.style.setProperty('--sidebar-bg', bg);
    if (isDark) {
      host.style.setProperty('--sidebar-border', 'rgba(255, 255, 255, 0.08)');
      host.style.setProperty('--hover-bg', 'rgba(255, 255, 255, 0.08)');
      host.style.setProperty('--active-bg', 'rgba(138, 180, 248, 0.16)');
      host.style.setProperty('--active-color', '#8ab4f8');
      host.style.setProperty('--text', '#e3e3e3');
      host.style.setProperty('--muted', '#9aa0a6');
      host.style.setProperty('--kbd-bg', 'rgba(255, 255, 255, 0.08)');
      host.style.setProperty('--shadow', '8px 0 28px rgba(0, 0, 0, 0.35)');
    } else {
      host.style.setProperty('--sidebar-border', 'rgba(0, 0, 0, 0.08)');
      host.style.setProperty('--hover-bg', 'rgba(0, 0, 0, 0.06)');
      host.style.setProperty('--active-bg', 'rgba(26, 115, 232, 0.12)');
      host.style.setProperty('--active-color', '#1a73e8');
      host.style.setProperty('--text', '#1f1f1f');
      host.style.setProperty('--muted', '#6e6d68');
      host.style.setProperty('--kbd-bg', 'rgba(0, 0, 0, 0.06)');
      host.style.setProperty('--shadow', '8px 0 28px rgba(0, 0, 0, 0.14)');
    }
  }

  let hideTimer = null;
  let hoverTimer = null;

  function clearTimers() {
    if (hideTimer) { clearTimeout(hideTimer); hideTimer = null; }
    if (hoverTimer) { clearTimeout(hoverTimer); hoverTimer = null; }
  }

  function showSidebar(expand = false) {
    clearTimers();
    applyThemeVisuals();
    isVisible = true;
    sidebar.classList.add('visible');
    if (expand) {
      isExpanded = true;
      sidebar.classList.add('expanded');
    }
  }

  function hideSidebar() {
    clearTimers();
    isVisible = false;
    isExpanded = false;
    sidebar.classList.remove('visible');
    sidebar.classList.remove('expanded');
  }

  function scheduleHide(delay = 220) {
    if (hoverTimer) { clearTimeout(hoverTimer); hoverTimer = null; }
    if (hideTimer) clearTimeout(hideTimer);
    hideTimer = setTimeout(() => {
      hideSidebar();
    }, delay);
  }

  // 防误触：鼠标在左边缘停留 180ms 才唤出，划过切窗口不会触发
  edgeZone.addEventListener('mouseenter', () => {
    if (hideTimer) { clearTimeout(hideTimer); hideTimer = null; }
    if (isVisible) return;
    hoverTimer = setTimeout(() => {
      showSidebar(false);
    }, 180);
  });

  edgeZone.addEventListener('mouseleave', () => {
    if (hoverTimer) { clearTimeout(hoverTimer); hoverTimer = null; }
    if (isVisible) scheduleHide(220);
  });

  sidebar.addEventListener('mouseenter', () => {
    if (hideTimer) { clearTimeout(hideTimer); hideTimer = null; }
  });

  sidebar.addEventListener('mouseleave', () => scheduleHide(220));

  // 切窗口、鼠标离开窗口、或点击页面内容区时自动收起侧边栏
  window.addEventListener('blur', hideSidebar);
  document.addEventListener('mouseleave', () => {
    if (isVisible || hoverTimer) hideSidebar();
  });
  document.addEventListener('mousedown', (e) => {
    if (isVisible && e.target !== host) hideSidebar();
  });

  function applyImmersiveUI(active, notify = false) {
    isImmersive = !!active;
    immersiveBtn.classList.toggle('active', isImmersive);
    if (notify) {
      showToast(isImmersive ? '已进入全屏沉浸（按 F11 退出）' : '已退出全屏沉浸');
    }
  }

  function cycleThemeMode() {
    const order = ['auto', 'dark', 'light'];
    const next = order[(order.indexOf(themeMode) + 1) % order.length];
    themeMode = next;
    ipcRenderer.invoke('save-theme-mode', themeMode);
    applyThemeVisuals();
    const labelMap = {
      auto: '已切换：自适应 UI 配色',
      dark: '已切换：深色模式',
      light: '已切换：浅色模式'
    };
    showToast(labelMap[themeMode]);
  }

  // 按钮点击事件
  shadow.getElementById('btn-toggle').onclick = () => {
    if (!isVisible) {
      showSidebar(true);
    } else {
      isExpanded = !isExpanded;
      sidebar.classList.toggle('expanded', isExpanded);
    }
  };
  shadow.getElementById('btn-home').onclick = () => { hideSidebar(); ipcRenderer.invoke('go-home'); };
  shadow.getElementById('btn-reload').onclick = () => { hideSidebar(); ipcRenderer.invoke('reload-page'); };
  immersiveBtn.onclick = () => { hideSidebar(); ipcRenderer.invoke('toggle-immersive'); };
  shadow.getElementById('btn-theme').onclick = () => cycleThemeMode();
  pinBtn.onclick = () => ipcRenderer.invoke('toggle-always-on-top');

  shadow.getElementById('btn-zoom-row').onclick = () => {
    if (!isExpanded) {
      isExpanded = true;
      sidebar.classList.add('expanded');
    }
  };
  shadow.getElementById('btn-opacity-row').onclick = () => {
    if (!isExpanded) {
      isExpanded = true;
      sidebar.classList.add('expanded');
    }
  };

  shadow.getElementById('btn-z-in').onclick = () => ipcRenderer.invoke('zoom-delta', 0.1);
  shadow.getElementById('btn-z-out').onclick = () => ipcRenderer.invoke('zoom-delta', -0.1);
  shadow.getElementById('btn-z-reset').onclick = () => ipcRenderer.invoke('zoom-reset');

  opacityRange.addEventListener('input', () => {
    const v = Number(opacityRange.value);
    opacityVal.textContent = v + '%';
    ipcRenderer.invoke('set-opacity', v / 100);
  });

  shadow.getElementById('btn-app-icon').onclick = async () => {
    const res = await ipcRenderer.invoke('select-app-icon');
    if (res && res.success) showToast('窗口图标已更新');
  };

  shadow.getElementById('btn-cache').onclick = async () => {
    hideSidebar();
    showToast('正在清除缓存...');
    await ipcRenderer.invoke('clear-cache');
  };

  shadow.getElementById('btn-update').onclick = () => { hideSidebar(); ipcRenderer.invoke('check-update'); };
  shadow.getElementById('btn-hide').onclick = () => { hideSidebar(); ipcRenderer.invoke('hide-to-tray'); };
  shadow.getElementById('btn-quit').onclick = () => ipcRenderer.invoke('quit-app');

  // 监听主进程广播
  ipcRenderer.on('toggle-sidebar', () => {
    if (isVisible && isExpanded) {
      hideSidebar();
    } else {
      showSidebar(true);
    }
  });
  ipcRenderer.on('force-hide-sidebar', () => hideSidebar());
  ipcRenderer.on('toggle-theme', () => cycleThemeMode());
  ipcRenderer.on('sampled-page-theme', (_e, t) => {
    sampledTheme = t;
    if (themeMode === 'auto') applyThemeVisuals();
  });
  ipcRenderer.on('immersive-changed', (_e, active) => applyImmersiveUI(active, true));
  ipcRenderer.on('pin-updated', (_e, pinned) => {
    isPinned = !!pinned;
    pinBtn.classList.toggle('active', isPinned);
    showToast(isPinned ? '已开启窗口置顶' : '已取消窗口置顶');
  });
  ipcRenderer.on('zoom-updated', (_e, factor) => {
    const pct = Math.round(factor * 100) + '%';
    zoomValEl.textContent = pct;
    showToast('页面缩放：' + pct);
  });
  ipcRenderer.on('opacity-updated', (_e, val) => {
    const pct = Math.round(val * 100);
    opacityRange.value = pct;
    opacityVal.textContent = pct + '%';
    showToast('窗口透明度：' + pct + '%');
  });
  ipcRenderer.on('toast', (_e, msg) => showToast(msg));

  applyImmersiveUI(isImmersive, false);
  applyThemeVisuals();
  setTimeout(() => ipcRenderer.invoke('request-theme-sample'), 200);
}

if (document.readyState === 'loading') {
  window.addEventListener('DOMContentLoaded', mountDesktopUI);
} else {
  mountDesktopUI();
}
