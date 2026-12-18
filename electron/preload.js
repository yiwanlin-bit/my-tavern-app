const { ipcRenderer } = require('electron');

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

if (document.readyState === 'loading') {
  window.addEventListener('DOMContentLoaded', injectGlobalFont);
} else {
  injectGlobalFont();
}
