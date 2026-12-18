const { ipcRenderer } = require('electron');

// 支持 Ctrl + 鼠标滚轮缩放页面比例
window.addEventListener('wheel', (e) => {
  if (e.ctrlKey) {
    e.preventDefault();
    const delta = e.deltaY < 0 ? 0.1 : -0.1;
    ipcRenderer.invoke('zoom-delta', delta);
  }
}, { passive: false });

async function mountFloatingBall() {
  if (document.getElementById('bbg-float-host')) return;

  const state = await ipcRenderer.invoke('get-ui-state');
  const host = document.createElement('div');
  host.id = 'bbg-float-host';
  host.style.cssText = 'position:fixed;right:0;top:55%;z-index:2147483647;pointer-events:none;';
  const shadow = host.attachShadow({ mode: 'open' });

  shadow.innerHTML = `
    <style>
      .wrap {
        position: relative;
        display: flex;
        align-items: center;
        pointer-events: auto;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
        user-select: none;
      }
      /* 平时缩一半在右侧边缘 */
      .ball {
        width: 48px;
        height: 48px;
        border-radius: 50%;
        border: 2px solid rgba(255,255,255,0.85);
        box-shadow: 0 4px 14px rgba(0,0,0,0.35);
        background: #ffffff;
        overflow: hidden;
        cursor: pointer;
        transform: translateX(24px);
        opacity: 0.72;
        transition: transform 0.22s ease, opacity 0.22s ease;
        display: flex;
        align-items: center;
        justify-content: center;
      }
      .ball:hover, .wrap.open .ball {
        transform: translateX(-8px);
        opacity: 1;
      }
      .ball img {
        width: 100%;
        height: 100%;
        object-fit: cover;
        pointer-events: none;
      }
      .menu {
        display: none;
        flex-direction: column;
        gap: 6px;
        margin-right: 12px;
        background: rgba(24, 24, 34, 0.92);
        backdrop-filter: blur(10px);
        border: 1px solid rgba(255,255,255,0.15);
        border-radius: 14px;
        padding: 8px;
        box-shadow: 0 8px 24px rgba(0,0,0,0.45);
        min-width: 138px;
      }
      .wrap.open .menu {
        display: flex;
      }
      .btn {
        background: rgba(255,255,255,0.08);
        color: #f1f5f9;
        border: none;
        border-radius: 8px;
        padding: 7px 10px;
        font-size: 13px;
        cursor: pointer;
        text-align: left;
        transition: background 0.15s;
      }
      .btn:hover { background: rgba(255,255,255,0.2); }
      .zoom-row {
        display: flex;
        gap: 4px;
      }
      .zoom-row .btn {
        flex: 1;
        text-align: center;
        padding: 6px 4px;
      }
    </style>
    <div class="wrap" id="wrap">
      <div class="menu" id="menu">
        <button class="btn" id="btn-reload">🔄 刷新页面 (F5)</button>
        <button class="btn" id="btn-home">🏠 返回主页</button>
        <div class="zoom-row">
          <button class="btn" id="btn-z-out" title="缩小">A-</button>
          <button class="btn" id="btn-z-reset" title="重置100%">100%</button>
          <button class="btn" id="btn-z-in" title="放大">A+</button>
        </div>
        <button class="btn" id="btn-float-icon">🖼️ 换悬浮图标</button>
        <button class="btn" id="btn-app-icon">🎨 换应用图标</button>
      </div>
      <div class="ball" id="ball" title="点击展开菜单 / 上下拖动">
        <img id="ball-img" src="${state.floatIconDataUrl || ''}" alt="menu" />
      </div>
    </div>
  `;

  document.documentElement.appendChild(host);

  const wrap = shadow.getElementById('wrap');
  const ball = shadow.getElementById('ball');
  const ballImg = shadow.getElementById('ball-img');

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
      const nextTop = Math.max(20, Math.min(window.innerHeight - 70, origTop + (e.clientY - startY)));
      host.style.top = nextTop + 'px';
    }
  });

  window.addEventListener('mouseup', () => {
    if (dragging && !moved) {
      wrap.classList.toggle('open');
    }
    dragging = false;
  });

  // 点击页面其他地方自动收起，缩回边缘一半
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
  shadow.getElementById('btn-z-in').onclick = () => ipcRenderer.invoke('zoom-delta', 0.1);
  shadow.getElementById('btn-z-out').onclick = () => ipcRenderer.invoke('zoom-delta', -0.1);
  shadow.getElementById('btn-z-reset').onclick = () => ipcRenderer.invoke('zoom-reset');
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
