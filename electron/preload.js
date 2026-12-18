const { ipcRenderer } = require('electron');

window.addEventListener('wheel', (e) => {
  if (e.ctrlKey) {
    e.preventDefault();
    const delta = e.deltaY < 0 ? 0.1 : -0.1;
    ipcRenderer.invoke('zoom-delta', delta).then(updateZoomLabel);
  }
}, { passive: false });

let zoomValEl = null;
function updateZoomLabel(factor) {
  if (zoomValEl && typeof factor === 'number') {
    zoomValEl.textContent = Math.round(factor * 100) + '%';
  }
}

function parseRgb(str) {
  if (!str) return null;
  const m = str.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/);
  if (!m) return null;
  const a = m[4] === undefined ? 1 : parseFloat(m[4]);
  if (a < 0.1) return null;
  return { r: parseInt(m[1], 10), g: parseInt(m[2], 10), b: parseInt(m[3], 10) };
}

function rgbToHex({ r, g, b }) {
  return '#' + [r, g, b].map(v => v.toString(16).padStart(2, '0')).join('');
}

function detectPageTheme() {
  const bodyBg = parseRgb(getComputedStyle(document.body).backgroundColor);
  const htmlBg = parseRgb(getComputedStyle(document.documentElement).backgroundColor);
  const bg = bodyBg || htmlBg || { r: 250, g: 248, b: 244 };
  const lum = (0.299 * bg.r + 0.587 * bg.g + 0.114 * bg.b) / 255;
  const isDark = lum < 0.5;

  return {
    isDark,
    bgHex: rgbToHex(bg),
    panelBg: isDark ? `rgba(${bg.r}, ${bg.g}, ${bg.b}, 0.94)` : `rgba(${bg.r}, ${bg.g}, ${bg.b}, 0.96)`,
    text: isDark ? '#E6E4E0' : '#2C2A28',
    muted: isDark ? '#9A9690' : '#8C857B',
    border: isDark ? 'rgba(255, 255, 255, 0.12)' : 'rgba(180, 172, 160, 0.45)',
    hover: isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(44, 42, 40, 0.06)'
  };
}

async function mountDesktopUI() {
  if (document.getElementById('bbg-desktop-host')) return;

  const state = await ipcRenderer.invoke('get-ui-state');
  const host = document.createElement('div');
  host.id = 'bbg-desktop-host';
  host.style.cssText = 'position:fixed;inset:0;z-index:2147483647;pointer-events:none;';
  const shadow = host.attachShadow({ mode: 'open' });

  shadow.innerHTML = `
    <style>
      :host {
        --bg: rgba(250, 248, 244, 0.96);
        --text: #2C2A28;
        --muted: #8C857B;
        --border: rgba(180, 172, 160, 0.45);
        --hover: rgba(44, 42, 40, 0.06);
      }
      /* 顶部极简可拖拽区域（配合原生极细标题栏） */
      .drag-bar {
        position: fixed;
        top: 0;
        left: 0;
        right: 138px;
        height: 28px;
        -webkit-app-region: drag;
        pointer-events: auto;
      }
      /* 左侧隐形感应区（8px 宽，不挡阅读也不影响左边缘拖拽缩放） */
      .edge-zone {
        position: fixed;
        top: 28px;
        left: 0;
        bottom: 0;
        width: 8px;
        pointer-events: auto;
      }
      /* 左侧滑出式极简纯文字侧边栏 */
      .sidebar {
        position: fixed;
        top: 28px;
        left: 0;
        bottom: 0;
        width: 148px;
        background: var(--bg);
        backdrop-filter: blur(14px);
        border-right: 1px solid var(--border);
        box-shadow: 6px 0 24px rgba(0, 0, 0, 0.08);
        transform: translateX(-100%);
        transition: transform 0.22s cubic-bezier(0.22, 1, 0.36, 1);
        pointer-events: auto;
        display: flex;
        flex-direction: column;
        padding: 14px 0 16px;
        font-family: "Songti SC", "Noto Serif SC", "Source Han Serif SC", "Microsoft YaHei", serif;
        color: var(--text);
        user-select: none;
      }
      .sidebar.open {
        transform: translateX(0);
      }
      .brand {
        padding: 4px 16px 12px;
        font-size: 13px;
        letter-spacing: 0.16em;
        color: var(--muted);
        border-bottom: 1px solid var(--border);
        margin-bottom: 8px;
      }
      .btn {
        background: transparent;
        color: var(--text);
        border: none;
        padding: 9px 16px;
        font-family: inherit;
        font-size: 13px;
        letter-spacing: 0.05em;
        cursor: pointer;
        display: flex;
        align-items: center;
        justify-content: space-between;
        transition: background 0.15s ease;
        text-align: left;
      }
      .btn:hover {
        background: var(--hover);
      }
      .btn.active {
        font-weight: 700;
      }
      .hint {
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
        font-size: 10.5px;
        color: var(--muted);
      }
      .divider {
        height: 1px;
        background: var(--border);
        margin: 8px 14px;
      }
      .section-label {
        padding: 4px 16px 4px;
        font-size: 11px;
        color: var(--muted);
        letter-spacing: 0.06em;
      }
      .zoom-row {
        display: flex;
        align-items: center;
        padding: 2px 10px;
      }
      .zoom-btn {
        flex: 1;
        background: transparent;
        color: var(--text);
        border: none;
        border-radius: 6px;
        padding: 6px 0;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
        font-size: 12px;
        cursor: pointer;
        text-align: center;
      }
      .zoom-btn:hover { background: var(--hover); }
      .zoom-val { color: var(--muted); font-size: 11.5px; }

      .opacity-box {
        padding: 4px 16px 6px;
        display: flex;
        flex-direction: column;
        gap: 6px;
      }
      .opacity-head {
        display: flex;
        justify-content: space-between;
        font-size: 11px;
        color: var(--muted);
      }
      input[type="range"] {
        width: 100%;
        height: 3px;
        accent-color: var(--text);
        cursor: pointer;
      }
      .spacer { flex: 1; }
    </style>

    <div class="drag-bar"></div>
    <div class="edge-zone" id="edge-zone"></div>
    <aside class="sidebar" id="sidebar">
      <div class="brand">柏宝阁</div>
      <button class="btn" id="btn-home"><span>返回主页</span></button>
      <button class="btn" id="btn-reload"><span>刷新页面</span><span class="hint">F5</span></button>
      <div class="divider"></div>

      <div class="section-label">页面缩放</div>
      <div class="zoom-row">
        <button class="zoom-btn" id="btn-z-out">A-</button>
        <button class="zoom-btn zoom-val" id="btn-z-reset">${Math.round((state.zoomFactor || 1) * 100)}%</button>
        <button class="zoom-btn" id="btn-z-in">A+</button>
      </div>

      <div class="opacity-box">
        <div class="opacity-head">
          <span>窗口透明</span>
          <span id="opacity-val">${Math.round((state.opacity || 1) * 100)}%</span>
        </div>
        <input id="opacity-range" type="range" min="45" max="100" step="1" value="${Math.round((state.opacity || 1) * 100)}" />
      </div>

      <div class="divider"></div>
      <button class="btn ${state.alwaysOnTop ? 'active' : ''}" id="btn-pin">
        <span>窗口置顶</span>
        <span class="hint" id="pin-state">${state.alwaysOnTop ? '已开' : '关'}</span>
      </button>
      <button class="btn" id="btn-app-icon"><span>更换图标</span></button>

      <div class="spacer"></div>
      <div class="divider"></div>
      <button class="btn" id="btn-hide"><span>隐藏托盘</span><span class="hint">Alt+Q</span></button>
    </aside>
  `;

  document.documentElement.appendChild(host);

  const edgeZone = shadow.getElementById('edge-zone');
  const sidebar = shadow.getElementById('sidebar');
  zoomValEl = shadow.getElementById('btn-z-reset');
  const pinBtn = shadow.getElementById('btn-pin');
  const pinState = shadow.getElementById('pin-state');
  const opacityRange = shadow.getElementById('opacity-range');
  const opacityVal = shadow.getElementById('opacity-val');

  let closeTimer = null;
  const openBar = () => {
    if (closeTimer) clearTimeout(closeTimer);
    applyTheme();
    sidebar.classList.add('open');
  };
  const scheduleClose = () => {
    closeTimer = setTimeout(() => sidebar.classList.remove('open'), 180);
  };

  edgeZone.addEventListener('mouseenter', openBar);
  sidebar.addEventListener('mouseenter', openBar);
  sidebar.addEventListener('mouseleave', scheduleClose);

  function applyTheme() {
    const t = detectPageTheme();
    host.style.setProperty('--bg', t.panelBg);
    host.style.setProperty('--text', t.text);
    host.style.setProperty('--muted', t.muted);
    host.style.setProperty('--border', t.border);
    host.style.setProperty('--hover', t.hover);
    ipcRenderer.invoke('sync-titlebar-theme', { bgColor: t.bgHex, textColor: t.text });
  }

  // 初次加载与后续主题切换自动同步配色
  setTimeout(applyTheme, 120);
  setTimeout(applyTheme, 1200);

  shadow.getElementById('btn-home').onclick = () => {
    sidebar.classList.remove('open');
    ipcRenderer.invoke('go-home');
  };
  shadow.getElementById('btn-reload').onclick = () => {
    sidebar.classList.remove('open');
    ipcRenderer.invoke('reload-page');
  };
  shadow.getElementById('btn-z-in').onclick = () => ipcRenderer.invoke('zoom-delta', 0.1).then(updateZoomLabel);
  shadow.getElementById('btn-z-out').onclick = () => ipcRenderer.invoke('zoom-delta', -0.1).then(updateZoomLabel);
  shadow.getElementById('btn-z-reset').onclick = () => ipcRenderer.invoke('zoom-reset').then(updateZoomLabel);

  opacityRange.addEventListener('input', () => {
    const v = Number(opacityRange.value);
    opacityVal.textContent = v + '%';
    ipcRenderer.invoke('set-opacity', v / 100);
  });

  pinBtn.onclick = async () => {
    const pinned = await ipcRenderer.invoke('toggle-always-on-top');
    pinBtn.classList.toggle('active', pinned);
    pinState.textContent = pinned ? '已开' : '关';
  };

  shadow.getElementById('btn-app-icon').onclick = async () => {
    await ipcRenderer.invoke('select-app-icon');
  };

  shadow.getElementById('btn-hide').onclick = () => {
    sidebar.classList.remove('open');
    ipcRenderer.invoke('hide-to-tray');
  };
}

if (document.readyState === 'loading') {
  window.addEventListener('DOMContentLoaded', mountDesktopUI);
} else {
  mountDesktopUI();
}
