const { ipcRenderer } = require('electron');

window.addEventListener('wheel', (e) => {
  if (e.ctrlKey) {
    e.preventDefault();
    const delta = e.deltaY < 0 ? 0.1 : -0.1;
    ipcRenderer.invoke('zoom-delta', delta).then(updateZoomLabel);
  }
}, { passive: false });

let zoomResetBtnRef = null;
function updateZoomLabel(factor) {
  if (zoomResetBtnRef && typeof factor === 'number') {
    zoomResetBtnRef.textContent = Math.round(factor * 100) + '%';
  }
}

async function mountFloatingBall() {
  if (document.getElementById('bbg-float-host')) return;

  const state = await ipcRenderer.invoke('get-ui-state');
  const host = document.createElement('div');
  host.id = 'bbg-float-host';
  host.style.cssText = `position:fixed;right:0;top:${state.floatTopPercent}%;z-index:2147483647;pointer-events:none;`;
  const shadow = host.attachShadow({ mode: 'open' });

  shadow.innerHTML = `
    <style>
      .wrap {
        position: relative;
        display: flex;
        align-items: center;
        pointer-events: auto;
        font-family: "Songti SC", "Noto Serif SC", "Source Han Serif SC", "Microsoft YaHei", serif;
        user-select: none;
      }
      /* 平时缩一半在右侧边缘，柔和日间质感 */
      .ball {
        width: 44px;
        height: 44px;
        border-radius: 50%;
        border: 1.5px solid rgba(196, 188, 176, 0.75);
        box-shadow: 0 3px 12px rgba(44, 40, 35, 0.12);
        background: #FAF8F4;
        overflow: hidden;
        cursor: pointer;
        transform: translateX(22px);
        opacity: 0.78;
        transition: transform 0.22s ease, opacity 0.22s ease, box-shadow 0.22s ease;
        display: flex;
        align-items: center;
        justify-content: center;
      }
      .ball:hover, .wrap.open .ball {
        transform: translateX(-8px);
        opacity: 1;
        box-shadow: 0 6px 18px rgba(44, 40, 35, 0.16);
      }
      .ball img {
        width: 100%;
        height: 100%;
        object-fit: cover;
        pointer-events: none;
      }
      /* 日间简约纯文字菜单（呼应 POÉSIE 杂志纸张风格） */
      .menu {
        display: none;
        flex-direction: column;
        margin-right: 10px;
        background: rgba(250, 248, 244, 0.96);
        backdrop-filter: blur(12px);
        border: 1px solid rgba(206, 198, 186, 0.7);
        border-radius: 10px;
        padding: 6px 0;
        box-shadow: 0 10px 30px rgba(44, 40, 35, 0.11);
        min-width: 136px;
      }
      .wrap.open .menu {
        display: flex;
      }
      .btn {
        background: transparent;
        color: #2C2A28;
        border: none;
        padding: 8px 14px;
        font-family: inherit;
        font-size: 13px;
        letter-spacing: 0.04em;
        cursor: pointer;
        display: flex;
        align-items: center;
        justify-content: space-between;
        transition: background 0.15s ease, color 0.15s ease;
      }
      .btn:hover {
        background: rgba(44, 42, 40, 0.055);
      }
      .hint {
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
        font-size: 10.5px;
        color: #9C948A;
        letter-spacing: 0.02em;
      }
      .divider {
        height: 1px;
        background: rgba(206, 198, 186, 0.45);
        margin: 4px 12px;
      }
      .zoom-row {
        display: flex;
        align-items: center;
        padding: 2px 8px;
      }
      .zoom-btn {
        flex: 1;
        background: transparent;
        color: #2C2A28;
        border: none;
        border-radius: 6px;
        padding: 6px 0;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
        font-size: 12px;
        cursor: pointer;
        text-align: center;
        transition: background 0.15s ease;
      }
      .zoom-btn:hover {
        background: rgba(44, 42, 40, 0.06);
      }
      .zoom-val {
        color: #7A736A;
        font-size: 11.5px;
      }
    </style>
    <div class="wrap" id="wrap">
      <div class="menu" id="menu">
        <button class="btn" id="btn-reload"><span>刷新页面</span><span class="hint">F5</span></button>
        <button class="btn" id="btn-home"><span>返回主页</span></button>
        <div class="divider"></div>
        <div class="zoom-row">
          <button class="zoom-btn" id="btn-z-out" title="缩小">A-</button>
          <button class="zoom-btn zoom-val" id="btn-z-reset" title="重置比例">${Math.round((state.zoomFactor || 1) * 100)}%</button>
          <button class="zoom-btn" id="btn-z-in" title="放大">A+</button>
        </div>
        <div class="divider"></div>
        <button class="btn" id="btn-float-icon"><span>更换悬浮图标</span></button>
        <button class="btn" id="btn-app-icon"><span>更换应用图标</span></button>
      </div>
      <div class="ball" id="ball" title="点击展开 / 上下拖动">
        <img id="ball-img" src="${state.floatIconDataUrl || ''}" alt="menu" />
      </div>
    </div>
  `;

  document.documentElement.appendChild(host);

  const wrap = shadow.getElementById('wrap');
  const ball = shadow.getElementById('ball');
  const ballImg = shadow.getElementById('ball-img');
  zoomResetBtnRef = shadow.getElementById('btn-z-reset');

  let dragging = false, moved = false, startY = 0, origTop = 0;

  ball.addEventListener('mousedown', (e) => {
    dragging = true;
    moved = false;
    startY = e.clientY;
    origTop = host.getBoundingClientRect().top;
  });

  window.addEventListener('mousemove', (e) => {
    if (!dragging) return;
    if (Math.abs(e.clientY - startY) > 4) moved = true;
    if (moved) {
      const nextTop = Math.max(16, Math.min(window.innerHeight - 64, origTop + (e.clientY - startY)));
      host.style.top = nextTop + 'px';
    }
  });

  window.addEventListener('mouseup', () => {
    if (dragging) {
      if (!moved) {
        wrap.classList.toggle('open');
      } else {
        const pct = Math.round((host.getBoundingClientRect().top / window.innerHeight) * 100);
        ipcRenderer.invoke('save-float-pos', Math.max(5, Math.min(90, pct)));
      }
    }
    dragging = false;
  });

  document.addEventListener('mousedown', (e) => {
    if (!host.contains(e.target)) {
      wrap.classList.remove('open');
    }
  });

  shadow.getElementById('btn-reload').onclick = () => {
    wrap.classList.remove('open');
    ipcRenderer.invoke('reload-page');
  };
  shadow.getElementById('btn-home').onclick = () => {
    wrap.classList.remove('open');
    ipcRenderer.invoke('go-home');
  };
  shadow.getElementById('btn-z-in').onclick = () => ipcRenderer.invoke('zoom-delta', 0.1).then(updateZoomLabel);
  shadow.getElementById('btn-z-out').onclick = () => ipcRenderer.invoke('zoom-delta', -0.1).then(updateZoomLabel);
  shadow.getElementById('btn-z-reset').onclick = () => ipcRenderer.invoke('zoom-reset').then(updateZoomLabel);
  shadow.getElementById('btn-float-icon').onclick = async () => {
    const res = await ipcRenderer.invoke('select-float-icon');
    if (res && res.success && res.dataUrl) ballImg.src = res.dataUrl;
  };
  shadow.getElementById('btn-app-icon').onclick = async () => {
    await ipcRenderer.invoke('select-app-icon');
  };
}

if (document.readyState === 'loading') {
  window.addEventListener('DOMContentLoaded', mountFloatingBall);
} else {
  mountFloatingBall();
}
