const { ipcRenderer, contextBridge } = require('electron');

if (window.location.protocol === 'file:') {
  contextBridge.exposeInMainWorld('mellowHome', {
    openTavern: (srv) => ipcRenderer.invoke('open-tavern', srv),
    resumeTavern: () => ipcRenderer.invoke('resume-tavern'),
    getRunningTavern: () => ipcRenderer.invoke('get-running-tavern'),
    closeTavernIfMatches: (srv) => ipcRenderer.invoke('close-tavern-if-matches', srv),
    updateTavernMeta: (srv) => ipcRenderer.invoke('update-tavern-meta', srv),
    onRunningTavernState: (cb) => ipcRenderer.on('running-tavern-state', (_e, data) => cb(data))
  });
}

// Ctrl + 滚轮缩放
window.addEventListener('wheel', (e) => {
  if (e.ctrlKey) {
    e.preventDefault();
    const delta = e.deltaY < 0 ? 0.1 : -0.1;
    ipcRenderer.invoke('zoom-delta', delta);
  }
}, { passive: false });

function injectGlobalFont() {
  if (document.getElementById('mellow-global-font')) return;
  const style = document.createElement('style');
  style.id = 'mellow-global-font';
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

// 轻量级事件驱动主题感知：监听样式表注入、背景/加载遮罩变化，平时零开销，不扫描聊天内容
let notifyTimer = null;
function notifyThemeChange(delay = 500) {
  if (notifyTimer) clearTimeout(notifyTimer);
  notifyTimer = setTimeout(() => {
    notifyTimer = null;
    ipcRenderer.send('page-visual-changed');
  }, delay);
}

function setupThemeObservers() {
  const attrOpt = { attributes: true, attributeFilter: ['class', 'style'] };

  // 1. 监听 <head> 内样式表和自定义 CSS 的注入或修改（酒馆 UI 美化核心入口）
  if (document.head) {
    new MutationObserver(() => notifyThemeChange(450)).observe(document.head, {
      childList: true,
      subtree: true,
      characterData: true
    });
  }

  // 2. 监听 <html> 与 <body> 的主题 class/style 变化，以及顶层遮罩（如 #preloader）移除
  if (document.documentElement) {
    new MutationObserver(() => notifyThemeChange(400)).observe(document.documentElement, attrOpt);
  }

  const watchedSpecialIds = new Set();
  const watchSpecialEl = (id) => {
    if (watchedSpecialIds.has(id)) return;
    const el = document.getElementById(id);
    if (!el) return;
    watchedSpecialIds.add(id);
    new MutationObserver(() => notifyThemeChange(350)).observe(el, attrOpt);
  };

  if (document.body) {
    new MutationObserver((mutations) => {
      for (const m of mutations) {
        if (m.type === 'attributes') {
          notifyThemeChange(400);
          return;
        }
        if (m.type === 'childList') {
          for (const node of [...m.addedNodes, ...m.removedNodes]) {
            if (node.nodeType === 1) {
              const id = node.id || '';
              if (id === 'preloader' || id === 'bg1' || id === 'bg_custom' || node.tagName === 'STYLE' || node.tagName === 'LINK') {
                notifyThemeChange(350);
                if (id) watchSpecialEl(id);
              }
            }
          }
        }
      }
    }).observe(document.body, { childList: true, attributes: true, attributeFilter: ['class', 'style'] });

    ['preloader', 'bg1', 'bg_custom'].forEach(watchSpecialEl);
  }

  // 页面完全 load 后通知一次
  window.addEventListener('load', () => notifyThemeChange(500), { once: true });
}

let toastEl = null;
let toastTimer = null;

function ensureToast() {
  if (toastEl) return toastEl;
  const host = document.createElement('div');
  host.id = 'mellow-toast-host';
  host.style.cssText = 'position:fixed;inset:0;z-index:2147483647;pointer-events:none;';
  const shadow = host.attachShadow({ mode: 'open' });
  shadow.innerHTML = `
    <style>
      .toast {
        position: fixed;
        left: 50%;
        bottom: 24px;
        transform: translateX(-50%) translateY(12px);
        background: rgba(32, 33, 36, 0.92);
        color: #f1f3f4;
        padding: 8px 16px;
        border-radius: 20px;
        font-family: 'HarmonyOS Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
        font-size: 12.5px;
        letter-spacing: 0.2px;
        box-shadow: 0 8px 24px rgba(0, 0, 0, 0.25);
        opacity: 0;
        transition: opacity 0.2s ease, transform 0.2s ease;
        white-space: nowrap;
      }
      .toast.show {
        opacity: 1;
        transform: translateX(-50%) translateY(0);
      }
    </style>
    <div class="toast" id="toast"></div>
  `;
  document.documentElement.appendChild(host);
  toastEl = shadow.getElementById('toast');
  return toastEl;
}

function showToast(msg) {
  if (!msg) return;
  const el = ensureToast();
  el.textContent = msg;
  el.classList.add('show');
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2000);
}

ipcRenderer.on('toast', (_e, msg) => showToast(msg));

function boot() {
  injectGlobalFont();
  setupThemeObservers();
}

if (document.readyState === 'loading') {
  window.addEventListener('DOMContentLoaded', boot);
} else {
  boot();
}
