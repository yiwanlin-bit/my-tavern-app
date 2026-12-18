(function(){let e=document.createElement(`link`).relList;if(e&&e.supports&&e.supports(`modulepreload`))return;for(let e of document.querySelectorAll(`link[rel="modulepreload"]`))n(e);new MutationObserver(e=>{for(let t of e)if(t.type===`childList`)for(let e of t.addedNodes)e.tagName===`LINK`&&e.rel===`modulepreload`&&n(e)}).observe(document,{childList:!0,subtree:!0});function t(e){let t={};return e.integrity&&(t.integrity=e.integrity),e.referrerPolicy&&(t.referrerPolicy=e.referrerPolicy),e.crossOrigin===`use-credentials`?t.credentials=`include`:e.crossOrigin===`anonymous`?t.credentials=`omit`:t.credentials=`same-origin`,t}function n(e){if(e.ep)return;e.ep=!0;let n=t(e);fetch(e.href,n)}})();var e;(function(e){e.Unimplemented=`UNIMPLEMENTED`,e.Unavailable=`UNAVAILABLE`})(e||={});var t=class extends Error{constructor(e,t,n){super(e),this.message=e,this.code=t,this.data=n}},n=e=>e?.androidBridge?`android`:e?.webkit?.messageHandlers?.bridge?`ios`:`web`,r=r=>{let i=r.CapacitorCustomPlatform||null,a=r.Capacitor||{},o=a.Plugins=a.Plugins||{},s=()=>i===null?n(r):i.name,c=()=>s()!==`web`,l=e=>!!(f.get(e)?.platforms.has(s())||u(e)),u=e=>a.PluginHeaders?.find(t=>t.name===e),d=e=>r.console.error(e),f=new Map;return a.convertFileSrc||=e=>e,a.getPlatform=s,a.handleError=d,a.isNativePlatform=c,a.isPluginAvailable=l,a.registerPlugin=(n,r={})=>{let c=f.get(n);if(c)return console.warn(`Capacitor plugin "${n}" already registered. Cannot register plugins twice.`),c.proxy;let l=s(),d=u(n),p,ee=async()=>(!p&&l in r?p=p=typeof r[l]==`function`?await r[l]():r[l]:i!==null&&!p&&`web`in r&&(p=p=typeof r.web==`function`?await r.web():r.web),p),te=(r,i)=>{if(d){let e=d?.methods.find(e=>i===e.name);if(e)return e.rtype===`promise`?e=>a.nativePromise(n,i.toString(),e):(e,t)=>a.nativeCallback(n,i.toString(),e,t);if(r)return r[i]?.bind(r)}else if(r)return r[i]?.bind(r);else throw new t(`"${n}" plugin is not implemented on ${l}`,e.Unimplemented)},m=r=>{let i,a=(...a)=>{let o=ee().then(o=>{let s=te(o,r);if(s){let e=s(...a);return i=e?.remove,e}else throw new t(`"${n}.${r}()" is not implemented on ${l}`,e.Unimplemented)});return r===`addListener`&&(o.remove=async()=>i()),o};return a.toString=()=>`${r.toString()}() { [capacitor code] }`,Object.defineProperty(a,"name",{value:r,writable:!1,configurable:!1}),a},ne=m(`addListener`),h=m(`removeListener`),re=(e,t)=>{let n=ne({eventName:e},t),r=async()=>{let r=await n;h({eventName:e,callbackId:r},t)},i=new Promise(e=>n.then(()=>e({remove:r})));return i.remove=async()=>{console.warn(`Using addListener() without 'await' is deprecated.`),await r()},i},g=new Proxy({},{get(e,t){switch(t){case`$$typeof`:return;case`toJSON`:return()=>({});case`addListener`:return d?re:ne;case`removeListener`:return h;default:return m(t)}}});return o[n]=g,f.set(n,{name:n,proxy:g,platforms:new Set([...Object.keys(r),...d?[l]:[]])}),g},a.Exception=t,a.DEBUG=!!a.DEBUG,a.isLoggingEnabled=!!a.isLoggingEnabled,a},i=(e=>e.Capacitor=r(e))(typeof globalThis<`u`?globalThis:typeof self<`u`?self:typeof window<`u`?window:typeof global<`u`?global:{}),a=i.registerPlugin,o=class{constructor(){this.listeners={},this.retainedEventArguments={},this.windowListeners={}}addListener(e,t){let n=!1;this.listeners[e]||(this.listeners[e]=[],n=!0),this.listeners[e].push(t);let r=this.windowListeners[e];return r&&!r.registered&&this.addWindowListener(r),n&&this.sendRetainedArgumentsForEvent(e),Promise.resolve({remove:async()=>this.removeListener(e,t)})}async removeAllListeners(){this.listeners={};for(let e in this.windowListeners)this.removeWindowListener(this.windowListeners[e]);this.windowListeners={}}notifyListeners(e,t,n){let r=this.listeners[e];if(!r){if(n){let n=this.retainedEventArguments[e];n||=[],n.push(t),this.retainedEventArguments[e]=n}return}r.forEach(e=>e(t))}hasListeners(e){return!!this.listeners[e]?.length}registerWindowListener(e,t){this.windowListeners[t]={registered:!1,windowEventName:e,pluginEventName:t,handler:e=>{this.notifyListeners(t,e)}}}unimplemented(t=`not implemented`){return new i.Exception(t,e.Unimplemented)}unavailable(t=`not available`){return new i.Exception(t,e.Unavailable)}async removeListener(e,t){let n=this.listeners[e];if(!n)return;let r=n.indexOf(t);this.listeners[e].splice(r,1),this.listeners[e].length||this.removeWindowListener(this.windowListeners[e])}addWindowListener(e){window.addEventListener(e.windowEventName,e.handler),e.registered=!0}removeWindowListener(e){e&&(window.removeEventListener(e.windowEventName,e.handler),e.registered=!1)}sendRetainedArgumentsForEvent(e){let t=this.retainedEventArguments[e];t&&(delete this.retainedEventArguments[e],t.forEach(t=>{this.notifyListeners(e,t)}))}},s=e=>encodeURIComponent(e).replace(/%(2[346B]|5E|60|7C)/g,decodeURIComponent).replace(/[()]/g,escape),c=e=>e.replace(/(%[\dA-F]{2})+/gi,decodeURIComponent),l=class extends o{async getCookies(){let e=document.cookie,t={};return e.split(`;`).forEach(e=>{if(e.length<=0)return;let[n,r]=e.replace(/=/,`CAP_COOKIE`).split(`CAP_COOKIE`);n=c(n).trim(),r=c(r).trim(),t[n]=r}),t}async setCookie(e){try{let t=s(e.key),n=s(e.value),r=e.expires?`; expires=${e.expires.replace(`expires=`,``)}`:``,i=(e.path||`/`).replace(`path=`,``),a=e.url!=null&&e.url.length>0?`domain=${e.url}`:``;document.cookie=`${t}=${n||``}${r}; path=${i}; ${a};`}catch(e){return Promise.reject(e)}}async deleteCookie(e){try{document.cookie=`${e.key}=; Max-Age=0`}catch(e){return Promise.reject(e)}}async clearCookies(){try{let e=document.cookie.split(`;`)||[];for(let t of e)document.cookie=t.replace(/^ +/,``).replace(/=.*/,`=;expires=${new Date().toUTCString()};path=/`)}catch(e){return Promise.reject(e)}}async clearAllCookies(){try{await this.clearCookies()}catch(e){return Promise.reject(e)}}};a(`CapacitorCookies`,{web:()=>new l});var u=async e=>new Promise((t,n)=>{let r=new FileReader;r.onload=()=>{let e=r.result;t(e.indexOf(`,`)>=0?e.split(`,`)[1]:e)},r.onerror=e=>n(e),r.readAsDataURL(e)}),d=(e={})=>{let t=Object.keys(e);return Object.keys(e).map(e=>e.toLocaleLowerCase()).reduce((n,r,i)=>(n[r]=e[t[i]],n),{})},f=(e,t=!0)=>e?Object.entries(e).reduce((e,n)=>{let[r,i]=n,a,o;return Array.isArray(i)?(o=``,i.forEach(e=>{a=t?encodeURIComponent(e):e,o+=`${r}=${a}&`}),o.slice(0,-1)):(a=t?encodeURIComponent(i):i,o=`${r}=${a}`),`${e}&${o}`},``).substr(1):null,p=(e,t={})=>{let n=Object.assign({method:e.method||`GET`,headers:e.headers},t),r=d(e.headers)[`content-type`]||``;if(typeof e.data==`string`)n.body=e.data;else if(r.includes(`application/x-www-form-urlencoded`)){let t=new URLSearchParams;for(let[n,r]of Object.entries(e.data||{}))t.set(n,r);n.body=t.toString()}else if(r.includes(`multipart/form-data`)||e.data instanceof FormData){let t=new FormData;if(e.data instanceof FormData)e.data.forEach((e,n)=>{t.append(n,e)});else for(let n of Object.keys(e.data))t.append(n,e.data[n]);n.body=t;let r=new Headers(n.headers);r.delete(`content-type`),n.headers=r}else(r.includes(`application/json`)||typeof e.data==`object`)&&(n.body=JSON.stringify(e.data));return n},ee=class extends o{async request(e){let t=p(e,e.webFetchExtra),n=f(e.params,e.shouldEncodeUrlParams),r=n?`${e.url}?${n}`:e.url,i=await fetch(r,t),a=i.headers.get(`content-type`)||``,{responseType:o=`text`}=i.ok?e:{};a.includes(`application/json`)&&(o=`json`);let s,c;switch(o){case`arraybuffer`:case`blob`:c=await i.blob(),s=await u(c);break;case`json`:s=await i.json();break;default:s=await i.text()}let l={};return i.headers.forEach((e,t)=>{l[t]=e}),{data:s,headers:l,status:i.status,url:i.url}}async get(e){return this.request(Object.assign(Object.assign({},e),{method:`GET`}))}async post(e){return this.request(Object.assign(Object.assign({},e),{method:`POST`}))}async put(e){return this.request(Object.assign(Object.assign({},e),{method:`PUT`}))}async patch(e){return this.request(Object.assign(Object.assign({},e),{method:`PATCH`}))}async delete(e){return this.request(Object.assign(Object.assign({},e),{method:`DELETE`}))}};a(`CapacitorHttp`,{web:()=>new ee});var te;(function(e){e.Dark=`DARK`,e.Light=`LIGHT`,e.Default=`DEFAULT`})(te||={});var m;(function(e){e.StatusBar=`StatusBar`,e.NavigationBar=`NavigationBar`})(m||={});var ne=class extends o{async setStyle(){this.unavailable(`not available for web`)}async setAnimation(){this.unavailable(`not available for web`)}async show(){this.unavailable(`not available for web`)}async hide(){this.unavailable(`not available for web`)}};a(`SystemBars`,{web:()=>new ne});var h=(e,t,n=[])=>{let r=document.createElementNS(`http://www.w3.org/2000/svg`,e);return Object.keys(t).forEach(e=>{r.setAttribute(e,String(t[e]))}),n.length&&n.forEach(e=>{let t=h(...e);r.appendChild(t)}),r},re=([e,t,n])=>h(e,t,n),g=e=>Array.from(e.attributes).reduce((e,t)=>(e[t.name]=t.value,e),{}),ie=e=>typeof e==`string`?e:!e||!e.class?``:e.class&&typeof e.class==`string`?e.class.split(` `):e.class&&Array.isArray(e.class)?e.class:``,ae=e=>e.flatMap(ie).map(e=>e.trim()).filter(Boolean).filter((e,t,n)=>n.indexOf(e)===t).join(` `),oe=e=>e.replace(/(\w)(\w*)(_|-|\s*)/g,(e,t,n)=>t.toUpperCase()+n.toLowerCase()),se=(e,{nameAttr:t,icons:n,attrs:r})=>{let i=e.getAttribute(t);if(i==null)return;let a=n[oe(i)];if(!a)return console.warn(`${e.outerHTML} icon name was not found in the provided icons object.`);let o=g(e),[s,c,l]=a,u={...c,"data-lucide":i,...r,...o},d=ae([`lucide`,`lucide-${i}`,o,r]);d&&Object.assign(u,{class:d});let f=re([s,u,l]);return e.parentNode?.replaceChild(f,e)},_={xmlns:`http://www.w3.org/2000/svg`,width:24,height:24,viewBox:`0 0 24 24`,fill:`none`,stroke:`currentColor`,"stroke-width":2,"stroke-linecap":`round`,"stroke-linejoin":`round`},ce=[`svg`,_,[[`path`,{d:`m9 18 6-6-6-6`}]]],le=[`svg`,_,[[`ellipse`,{cx:`12`,cy:`5`,rx:`9`,ry:`3`}],[`path`,{d:`M3 5V19A9 3 0 0 0 21 19V5`}],[`path`,{d:`M3 12A9 3 0 0 0 21 12`}]]],ue=[`svg`,_,[[`circle`,{cx:`12`,cy:`12`,r:`1`}],[`circle`,{cx:`12`,cy:`5`,r:`1`}],[`circle`,{cx:`12`,cy:`19`,r:`1`}]]],de=[`svg`,_,[[`rect`,{width:`18`,height:`18`,x:`3`,y:`3`,rx:`2`,ry:`2`}],[`circle`,{cx:`9`,cy:`9`,r:`2`}],[`path`,{d:`m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21`}]]],fe=[`svg`,_,[[`path`,{d:`M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z`}],[`path`,{d:`m15 5 4 4`}]]],pe=[`svg`,_,[[`path`,{d:`M5 12h14`}],[`path`,{d:`M12 5v14`}]]],me=[`svg`,_,[[`path`,{d:`M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8`}],[`path`,{d:`M21 3v5h-5`}],[`path`,{d:`M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16`}],[`path`,{d:`M8 16H3v5`}]]],he=[`svg`,_,[[`path`,{d:`M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8`}],[`path`,{d:`M3 3v5h5`}]]],ge=[`svg`,_,[[`rect`,{width:`20`,height:`8`,x:`2`,y:`2`,rx:`2`,ry:`2`}],[`rect`,{width:`20`,height:`8`,x:`2`,y:`14`,rx:`2`,ry:`2`}],[`line`,{x1:`6`,x2:`6.01`,y1:`6`,y2:`6`}],[`line`,{x1:`6`,x2:`6.01`,y1:`18`,y2:`18`}]]],_e=[`svg`,_,[[`path`,{d:`M3 6h18`}],[`path`,{d:`M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6`}],[`path`,{d:`M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2`}],[`line`,{x1:`10`,x2:`10`,y1:`11`,y2:`17`}],[`line`,{x1:`14`,x2:`14`,y1:`11`,y2:`17`}]]],ve=[`svg`,_,[[`path`,{d:`M18 6 6 18`}],[`path`,{d:`m6 6 12 12`}]]],ye=({icons:e={},nameAttr:t=`data-lucide`,attrs:n={}}={})=>{if(!Object.values(e).length)throw Error(`Please provide an icons object.
If you want to use all the icons you can import it like:
 \`import { createIcons, icons } from 'lucide';
lucide.createIcons({icons});\``);if(typeof document>`u`)throw Error("`createIcons()` only works in a browser environment.");let r=document.querySelectorAll(`[${t}]`);if(Array.from(r).forEach(r=>se(r,{nameAttr:t,icons:e,attrs:n})),t===`data-lucide`){let t=document.querySelectorAll(`[icon-name]`);t.length>0&&(console.warn(`[Lucide] Some icons were found with the now deprecated icon-name attribute. These will still be replaced for backwards compatibility, but will no longer be supported in v1.0 and you should switch to data-lucide`),Array.from(t).forEach(t=>se(t,{nameAttr:`icon-name`,icons:e,attrs:n})))}},v=a(`ServerNavigator`),be=`st-mobile-servers`,xe=`st-mobile-auto-connect`,Se=`st-mobile-top-inset-dp`,Ce=`st-mobile-status-bar-hidden`,we=`st-mobile-ad-block`,Te=`st-mobile-overlay-keep-alive`,Ee=`st-mobile-overlay-bubble-style`,De=`st-mobile-update-checks`,Oe=`st-mobile-last-server`,y={iconType:`default`,shape:`circle`,size:48,snapHorizontally:!0,snapVertically:!1,customIconDataUrl:``},b={servers:[],lastServerId:``,activeServerId:``,launcherIcon:`default`,autoConnectEnabled:!0,topInsetDp:0,recommendedTopInsetDp:0,maxTopInsetDp:48,statusBarHidden:!1,adBlockEnabled:!0,overlayKeepAliveEnabled:!0,overlayKeepAliveSetupRequired:!1,overlayBubbleStyle:{...y},autoConnectServerId:``,lastError:``,profileIsolationSupported:!1,updateChecksEnabled:!0,currentVersionName:`0.4`,updateError:``},x=``,S=``,ke=!1,C=!1,w=null,Ae=!1,T={...y},E=!1,je;document.querySelector(`#app`).innerHTML=`
  <main class="shell">
    <section class="manager" aria-labelledby="page-title">
      <div class="toolbar">
        <h1 id="page-title">Mellow</h1>
        <button id="add-server" class="command" type="button" aria-label="添加酒馆">
          <i data-lucide="plus" aria-hidden="true"></i>
          <span>添加</span>
        </button>
      </div>

      <p id="message" class="message" role="status" aria-live="polite"></p>
      <div id="server-list" class="server-list"></div>

      <div class="preferences">
        <section class="pref-group" aria-labelledby="group-enter">
          <h2 id="group-enter" class="pref-group-title">进入酒馆</h2>
          <div class="pref-card">
            <div class="preference">
              <div>
                <strong>自动进入</strong>
                <span>启动时打开上次使用的酒馆</span>
              </div>
              <label class="switch">
                <input id="auto-connect" type="checkbox" />
                <span aria-hidden="true"></span>
                <span class="sr-only">启动时自动进入上次使用的酒馆</span>
              </label>
            </div>

            <div class="preference">
              <div>
                <strong>隐藏手机状态栏</strong>
                <span>进入酒馆时隐藏顶部时间和电量</span>
              </div>
              <label class="switch">
                <input id="status-bar-hidden" type="checkbox" />
                <span aria-hidden="true"></span>
                <span class="sr-only">进入酒馆时隐藏手机状态栏</span>
              </label>
            </div>

            <div class="preference">
              <div>
                <strong>广告过滤</strong>
                <span>拦截广告和追踪域名，规则每 8 小时自动更新</span>
              </div>
              <label class="switch">
                <input id="ad-block" type="checkbox" />
                <span aria-hidden="true"></span>
                <span class="sr-only">拦截广告和追踪域名</span>
              </label>
            </div>

            <div class="preference top-inset-preference">
              <div class="top-inset-heading">
                <div>
                  <strong>顶部留空</strong>
                  <span>系统推荐值会避开刘海和挖孔</span>
                </div>
                <output id="top-inset-value" for="top-inset-range">系统推荐</output>
              </div>
              <div class="top-inset-track">
                <input
                  id="top-inset-range"
                  class="top-inset-range"
                  type="range"
                  min="0"
                  max="48"
                  value="0"
                  step="1"
                  aria-label="酒馆页面顶部留空"
                />
                <span id="top-inset-recommended-mark" aria-hidden="true"></span>
              </div>
              <div class="top-inset-scale" aria-hidden="true">
                <span>贴顶 0</span>
                <span id="top-inset-max-label">最大 48</span>
              </div>
            </div>
          </div>
        </section>

        <section class="pref-group" aria-labelledby="group-bubble">
          <h2 id="group-bubble" class="pref-group-title">悬浮球</h2>
          <div class="pref-card">
            <div class="preference">
              <div>
                <strong>悬浮窗后台保活</strong>
                <span>切到后台后显示悬浮球并持续运行网页</span>
              </div>
              <label class="switch">
                <input id="overlay-keep-alive" type="checkbox" />
                <span aria-hidden="true"></span>
                <span class="sr-only">切到后台后使用悬浮球持续运行酒馆网页</span>
              </label>
            </div>

            <div class="preference">
              <div>
                <strong>悬浮球样式</strong>
                <span>自定义图标、形状和大小</span>
              </div>
              <button
                id="open-bubble-style"
                class="bubble-style-entry"
                type="button"
                aria-label="设置悬浮球样式"
              >
                <span id="bubble-style-mini-preview" class="bubble-visual bubble-mini" aria-hidden="true"></span>
                <i data-lucide="chevron-right" aria-hidden="true"></i>
              </button>
            </div>
          </div>
        </section>

        <section class="pref-group" aria-labelledby="group-launcher-icon">
          <h2 id="group-launcher-icon" class="pref-group-title">桌面图标</h2>
          <div class="pref-card launcher-icon-card">
            <div
              id="launcher-icon-options"
              class="launcher-icon-options"
              role="radiogroup"
              aria-label="选择Mellow桌面图标"
            >
              <button
                type="button"
                class="launcher-icon-option"
                data-launcher-icon="default"
                aria-label="切换为抱猫图标"
              >
                <img src="./app-icons/ic_launcher.png" alt="" />
              </button>
              <button
                type="button"
                class="launcher-icon-option"
                data-launcher-icon="sleepy"
                aria-label="切换为困困图标"
              >
                <img src="./app-icons/ic_launcher_sleepy.png" alt="" />
              </button>
            </div>
          </div>
        </section>

        <section class="pref-group" aria-labelledby="group-update">
          <h2 id="group-update" class="pref-group-title">更新</h2>
          <div class="pref-card">
            <div class="preference">
              <div>
                <strong>自动检查更新</strong>
                <span>启动时检查，运行期间每 6 小时一次</span>
              </div>
              <label class="switch">
                <input id="update-checks" type="checkbox" />
                <span aria-hidden="true"></span>
                <span class="sr-only">打开应用时自动检查新版本</span>
              </label>
            </div>

            <div class="preference update-preference">
              <div>
                <strong id="current-version">当前版本 0.4</strong>
                <span>有新版本时会提示下载安装</span>
              </div>
              <button id="check-update" class="inline-action" type="button">
                <i data-lucide="refresh-cw" aria-hidden="true"></i>
                <span>立即检查</span>
              </button>
            </div>
          </div>
        </section>
      </div>

      <footer>
        <span id="storage-status">不同酒馆的登录信息会分开保存</span>
      </footer>
    </section>
  </main>

  <dialog id="server-dialog">
    <form id="server-form" method="dialog" novalidate>
      <header class="dialog-header">
        <h2 id="dialog-title">添加酒馆</h2>
        <button id="close-dialog" class="icon-button" type="button" aria-label="关闭" title="关闭">
          <i data-lucide="x" aria-hidden="true"></i>
        </button>
      </header>

      <div class="dialog-fields">
        <label for="server-name">显示名称（选填）</label>
        <input
          id="server-name"
          name="server-name"
          type="text"
          autocomplete="off"
          maxlength="60"
          placeholder="例如：我的酒馆"
        />

        <label for="server-url">酒馆链接</label>
        <input
          id="server-url"
          name="server-url"
          type="url"
          inputmode="url"
          autocomplete="url"
          autocapitalize="none"
          spellcheck="false"
          placeholder="粘贴浏览器里使用的链接"
          enterkeyhint="done"
          required
        />
        <p class="field-hint">粘贴你平时在浏览器中打开酒馆时使用的完整链接。</p>
        <p id="dialog-message" class="dialog-message" role="alert"></p>
      </div>

      <div class="dialog-actions">
        <button id="cancel-dialog" class="secondary" type="button">取消</button>
        <button id="save-server" class="primary" type="submit">保存</button>
      </div>
    </form>
  </dialog>

  <dialog id="confirm-dialog">
    <div class="dialog-header">
      <h2 id="confirm-title"></h2>
    </div>
    <p id="confirm-text" class="confirm-text"></p>
    <div class="dialog-actions">
      <button id="confirm-cancel" class="secondary" type="button">取消</button>
      <button id="confirm-ok" class="primary danger" type="button"></button>
    </div>
  </dialog>

  <dialog id="update-dialog">
    <div class="dialog-header">
      <h2>发现新版本</h2>
    </div>
    <div class="update-content">
      <strong id="update-version"></strong>
      <p id="update-size"></p>
      <ul id="update-notes"></ul>
    </div>
    <div class="dialog-actions">
      <button id="update-later" class="secondary" type="button">稍后</button>
      <button id="update-now" class="primary" type="button">下载更新</button>
    </div>
  </dialog>

  <dialog id="bubble-style-dialog" class="bubble-style-dialog">
    <header class="dialog-header">
      <h2>悬浮球样式</h2>
      <button id="close-bubble-style" class="icon-button" type="button" aria-label="关闭" title="关闭">
        <i data-lucide="x" aria-hidden="true"></i>
      </button>
    </header>

    <div class="bubble-style-content">
      <div class="bubble-preview-stage" aria-label="悬浮球预览">
        <div class="preview-page" aria-hidden="true">
          <span class="preview-line-title"></span>
          <span></span>
          <span class="preview-line-short"></span>
        </div>
        <span id="bubble-style-preview" class="bubble-visual bubble-preview" aria-hidden="true"></span>
      </div>

      <section class="bubble-control bubble-snap-control" aria-labelledby="bubble-snap-label">
        <strong id="bubble-snap-label">边缘吸附</strong>
        <div class="bubble-snap-row">
          <div>
            <strong>左右吸附</strong>
            <span>靠近左侧或右侧时触发</span>
          </div>
          <label class="switch">
            <input id="bubble-snap-horizontal" type="checkbox" checked />
            <span aria-hidden="true"></span>
            <span class="sr-only">悬浮球靠近左右边缘时自动吸附并部分隐藏</span>
          </label>
        </div>
        <div class="bubble-snap-row">
          <div>
            <strong>上下吸附</strong>
            <span>靠近顶部或底部时触发</span>
          </div>
          <label class="switch">
            <input id="bubble-snap-vertical" type="checkbox" />
            <span aria-hidden="true"></span>
            <span class="sr-only">悬浮球靠近上下边缘时自动吸附并部分隐藏</span>
          </label>
        </div>
        <span class="bubble-snap-hint">未开启的方向可自由停留</span>
      </section>

      <section class="bubble-control" aria-labelledby="bubble-icon-label">
        <div class="control-heading">
          <strong id="bubble-icon-label">图标</strong>
          <button id="choose-bubble-icon" class="text-action" type="button">选择图片</button>
        </div>
        <div id="bubble-icon-options" class="choice-grid">
          <button type="button" data-bubble-icon="default">
            <span class="choice-icon" aria-hidden="true">
              <img src="./app-icons/ic_launcher.png" alt="" />
            </span>
            <span>抱猫</span>
          </button>
          <button type="button" data-bubble-icon="sleepy">
            <span class="choice-icon" aria-hidden="true">
              <img src="./app-icons/ic_launcher_sleepy.png" alt="" />
            </span>
            <span>困困</span>
          </button>
          <button type="button" data-bubble-icon="custom">
            <span id="custom-icon-choice" class="choice-icon" aria-hidden="true">
              <i data-lucide="image"></i>
            </span>
            <span>自定义</span>
          </button>
        </div>
      </section>

      <section class="bubble-control" aria-labelledby="bubble-shape-label">
        <strong id="bubble-shape-label">形状</strong>
        <div id="bubble-shape-options" class="shape-grid">
          <button type="button" data-bubble-shape="circle">
            <span class="shape-swatch" data-shape-preview="circle" aria-hidden="true"></span>
            <span>圆形</span>
          </button>
          <button type="button" data-bubble-shape="rounded">
            <span class="shape-swatch" data-shape-preview="rounded" aria-hidden="true"></span>
            <span>圆角</span>
          </button>
          <button type="button" data-bubble-shape="square">
            <span class="shape-swatch" data-shape-preview="square" aria-hidden="true"></span>
            <span>方形</span>
          </button>
          <button type="button" data-bubble-shape="bookmark">
            <span class="shape-swatch" data-shape-preview="bookmark" aria-hidden="true"></span>
            <span>书签</span>
          </button>
          <button type="button" data-bubble-shape="teardrop">
            <span class="shape-swatch" data-shape-preview="teardrop" aria-hidden="true"></span>
            <span>水滴</span>
          </button>
          <button type="button" data-bubble-shape="chat">
            <span class="shape-swatch" data-shape-preview="chat" aria-hidden="true"></span>
            <span>对话气泡</span>
          </button>
        </div>
      </section>

      <section class="bubble-control" aria-labelledby="bubble-size-label">
        <div class="control-heading">
          <strong id="bubble-size-label">大小</strong>
          <output id="bubble-size-value" for="bubble-size">48</output>
        </div>
        <input id="bubble-size" type="range" min="28" max="96" step="1" value="48" />
        <div class="range-labels" aria-hidden="true"><span>小</span><span>大</span></div>
      </section>

      <p id="bubble-style-message" class="dialog-message bubble-style-message" role="alert"></p>
    </div>

    <div class="dialog-actions bubble-style-actions">
      <button id="reset-bubble-style" class="text-action reset-style" type="button">
        <i data-lucide="rotate-ccw" aria-hidden="true"></i>
        <span>恢复默认</span>
      </button>
      <button id="cancel-bubble-style" class="secondary" type="button">取消</button>
      <button id="save-bubble-style" class="primary" type="button">保存</button>
    </div>
  </dialog>
`;var Me=document.querySelector(`#server-list`),Ne=document.querySelector(`#message`),Pe=document.querySelector(`#auto-connect`),Fe=document.querySelector(`#status-bar-hidden`),Ie=document.querySelector(`#ad-block`),D=document.querySelector(`#top-inset-range`),O=document.querySelector(`#top-inset-value`),Le=document.querySelector(`#top-inset-recommended-mark`),Re=document.querySelector(`#top-inset-max-label`),k=document.querySelector(`#overlay-keep-alive`),ze=document.querySelector(`#open-bubble-style`),Be=document.querySelector(`#bubble-style-mini-preview`),Ve=document.querySelector(`#launcher-icon-options`),A=document.querySelector(`#update-checks`),j=document.querySelector(`#check-update`),He=document.querySelector(`#current-version`),Ue=document.querySelector(`#add-server`),We=document.querySelector(`#storage-status`),M=document.querySelector(`#server-dialog`),Ge=document.querySelector(`#server-form`),Ke=document.querySelector(`#dialog-title`),qe=document.querySelector(`#server-name`),N=document.querySelector(`#server-url`),P=document.querySelector(`#dialog-message`),Je=document.querySelector(`#close-dialog`),Ye=document.querySelector(`#cancel-dialog`),F=document.querySelector(`#confirm-dialog`),Xe=document.querySelector(`#confirm-title`),Ze=document.querySelector(`#confirm-text`),Qe=document.querySelector(`#confirm-ok`),$e=document.querySelector(`#confirm-cancel`),I=document.querySelector(`#update-dialog`),et=document.querySelector(`#update-version`),tt=document.querySelector(`#update-size`),nt=document.querySelector(`#update-notes`),rt=document.querySelector(`#update-later`),L=document.querySelector(`#update-now`),R=document.querySelector(`#bubble-style-dialog`),it=document.querySelector(`#close-bubble-style`),at=document.querySelector(`#bubble-style-preview`),ot=document.querySelector(`#bubble-icon-options`),st=document.querySelector(`#bubble-shape-options`),z=document.querySelector(`#choose-bubble-icon`),ct=document.querySelector(`#custom-icon-choice`),lt=document.querySelector(`#bubble-size`),ut=document.querySelector(`#bubble-size-value`),dt=document.querySelector(`#bubble-snap-horizontal`),ft=document.querySelector(`#bubble-snap-vertical`),B=document.querySelector(`#bubble-style-message`),pt=document.querySelector(`#reset-bubble-style`),mt=document.querySelector(`#cancel-bubble-style`),ht=document.querySelector(`#save-bubble-style`),V=null;function gt(e,t,n){return new Promise(r=>{V=r,Xe.textContent=e,Ze.textContent=t,Qe.textContent=n,typeof F.showModal==`function`?F.showModal():F.setAttribute(`open`,``),$e.focus()})}function H(e){if(!V)return;let t=V;V=null,F.open&&F.close(),t(e),queueMicrotask(Y)}Qe.addEventListener(`click`,()=>H(!0)),$e.addEventListener(`click`,()=>H(!1)),F.addEventListener(`cancel`,()=>H(!1)),F.addEventListener(`click`,e=>{e.target===F&&H(!1)}),F.addEventListener(`close`,()=>H(!1));function U(){ye({icons:{ChevronRight:ce,Database:le,Image:de,MoreVertical:ue,Pencil:fe,Plus:pe,RefreshCw:me,RotateCcw:he,Server:ge,Trash2:_e,X:ve}})}function W(e){let t=[`default`,`sleepy`,`custom`].includes(e?.iconType??``)?e.iconType:`default`,n=[`circle`,`rounded`,`square`,`bookmark`,`teardrop`,`chat`].includes(e?.shape??``)?e.shape:`circle`,r=Math.max(28,Math.min(96,Math.round(Number(e?.size)||48))),i=e?.snapToEdge!==!1,a=e?.snapHorizontally??i,o=e?.snapVertically??!1,s=typeof e?.customIconDataUrl==`string`?e.customIconDataUrl:``;return{iconType:t===`custom`&&!s?`default`:t,shape:n,size:r,snapHorizontally:a,snapVertically:o,customIconDataUrl:s}}function _t(e,t){let n=e=>Math.round(e*t*100)/100;switch(e){case`bookmark`:return`path('M ${n(.23)},0 H ${n(.77)} Q ${n(.82)},0 ${n(.82)},${n(.05)} V ${t} L ${n(.5)},${n(.86)} L ${n(.18)},${t} V ${n(.05)} Q ${n(.18)},0 ${n(.23)},0 Z')`;case`teardrop`:return`path('M ${t},0 L ${t},${n(.5)} A ${n(.5)},${n(.5)} 0 1 1 ${n(.5)},0 Z')`;case`chat`:return`path('M ${n(.26)},0 H ${n(.74)} Q ${t},0 ${t},${n(.26)} V ${n(.6)} Q ${t},${n(.86)} ${n(.74)},${n(.86)} H ${n(.58)} L ${n(.5)},${t} L ${n(.42)},${n(.86)} H ${n(.26)} Q 0,${n(.86)} 0,${n(.6)} V ${n(.26)} Q 0,0 ${n(.26)},0 Z')`;default:return``}}function vt(e,t,n){e.dataset.shape=t.shape,e.dataset.iconType=t.iconType;let r;n?(e.style.width=`${t.size}px`,e.style.height=`${t.size}px`,r=t.size):(e.style.removeProperty(`width`),e.style.removeProperty(`height`),r=e.clientWidth||34);let i=_t(t.shape,r);i?e.style.clipPath=i:e.style.removeProperty(`clip-path`),e.replaceChildren();let a=document.createElement(`img`);a.alt=``,a.src=t.iconType===`custom`&&t.customIconDataUrl?t.customIconDataUrl:t.iconType===`sleepy`?`./app-icons/ic_launcher_sleepy.png`:`./app-icons/ic_launcher.png`,e.append(a)}function yt(e){if(ct.replaceChildren(),e.customIconDataUrl){let t=document.createElement(`img`);t.alt=``,t.src=e.customIconDataUrl,ct.append(t);return}let t=document.createElement(`i`);t.dataset.lucide=`image`,t.setAttribute(`aria-hidden`,`true`),ct.append(t),U()}function G(){T=W(T),vt(at,T,!0),yt(T),lt.value=String(T.size),ut.value=`${T.size} dp`,dt.checked=T.snapHorizontally,ft.checked=T.snapVertically,z.textContent=T.customIconDataUrl?`更换图片`:`选择图片`;for(let e of ot.querySelectorAll(`[data-bubble-icon]`)){let t=e.dataset.bubbleIcon===T.iconType;e.classList.toggle(`is-selected`,t),e.setAttribute(`aria-pressed`,String(t))}for(let e of st.querySelectorAll(`[data-bubble-shape]`)){let t=e.dataset.bubbleShape===T.shape;e.classList.toggle(`is-selected`,t),e.setAttribute(`aria-pressed`,String(t))}}function bt(){T=W(b.overlayBubbleStyle),E=!1,B.textContent=``,G(),typeof R.showModal==`function`?R.showModal():R.setAttribute(`open`,``),it.focus()}function K(){E=!1,B.textContent=``,R.open?R.close():R.removeAttribute(`open`),queueMicrotask(Y)}async function xt(){if(!i.isNativePlatform()){B.textContent=`请在 Android 应用中选择自定义图片`;return}z.disabled=!0,B.textContent=``;try{let e=await v.chooseOverlayBubbleIcon();if(e.cancelled||!e.customIconDataUrl)return;T={...T,iconType:`custom`,customIconDataUrl:e.customIconDataUrl},E=!0,G()}catch(e){B.textContent=e instanceof Error?e.message:`无法读取这张图片`}finally{z.disabled=!1}}async function St(){ht.disabled=!0,B.textContent=``;try{let e;i.isNativePlatform()?e=await v.setOverlayBubbleStyle({...T,commitPendingIcon:E&&T.iconType===`custom`}):(e=W(T),localStorage.setItem(Ee,JSON.stringify(e))),b.overlayBubbleStyle=W(e),Z(),K(),J(`已保存悬浮球样式`,`success`)}catch(e){B.textContent=e instanceof Error?e.message:`无法保存悬浮球样式`}finally{ht.disabled=!1}}function q(e){return e.replaceAll(`&`,`&amp;`).replaceAll(`<`,`&lt;`).replaceAll(`>`,`&gt;`).replaceAll(`"`,`&quot;`).replaceAll(`'`,`&#039;`)}function Ct(e){let t=e.trim();if(!t)throw Error(`请粘贴酒馆链接`);let n=/^[a-z][a-z\d+.-]*:\/\//i.test(t)?t:/^(localhost|127\.0\.0\.1|\[::1\]|\d{1,3}(?:\.\d{1,3}){3})(?::|\/|$)/i.test(t)?`http://${t}`:`https://${t}`,r;try{r=new URL(n)}catch{throw Error(`这个链接格式不正确`)}if(![`http:`,`https:`].includes(r.protocol)||!r.hostname)throw Error(`请输入以 HTTP 或 HTTPS 开头的链接`);return r.hash=``,r.toString().replace(/\/$/,``)}function J(e=``,t=`error`){Ne.textContent=e,Ne.dataset.tone=t,Ne.classList.toggle(`is-visible`,!!e)}function wt(e){if(!Number.isFinite(e)||e<=0)return``;let t=e/(1024*1024);return`${t>=10?t.toFixed(0):t.toFixed(1)} MB`}function Y(){let e=w;if(!e||!Ae||S||M.open||F.open||I.open||R.open)return;et.textContent=`Mellow ${e.versionName}`;let t=wt(e.fileSize);tt.textContent=e.downloadReady?`更新已经下载完成，可以开始安装。`:t?`安装包大小约 ${t}`:`可以直接下载并安装这个版本。`,nt.replaceChildren(...e.notes.map(e=>{let t=document.createElement(`li`);return t.textContent=e,t})),nt.hidden=e.notes.length===0,L.textContent=e.downloadReady?`安装更新`:`下载更新`,L.disabled=!1,typeof I.showModal==`function`?I.showModal():I.setAttribute(`open`,``)}function Tt(){I.open?I.close():I.removeAttribute(`open`)}async function Et(){let e=w;if(w=null,Tt(),e&&i.isNativePlatform())try{await v.postponeUpdate({versionCode:e.versionCode})}catch(e){console.warn(`Unable to postpone update reminder`,e)}}async function Dt(){let e=w;if(!(!e||!i.isNativePlatform())){L.disabled=!0;try{if(!e.downloadReady){if((await v.downloadUpdate()).status===`downloading`){w=null,Tt(),J(`正在下载更新，完成后会提示安装`,`success`);return}e.downloadReady=!0}await v.installUpdate(),w=null,Tt()}catch(e){L.disabled=!1,J(e instanceof Error?e.message:`无法安装更新`)}}}async function Ot(){if(!ke){if(!i.isNativePlatform()){J(`请在 Android 应用中检查更新`);return}ke=!0,j.disabled=!0,j.classList.add(`is-checking`),j.querySelector(`span`).textContent=`检查中…`,J();try{let e=await v.checkForUpdate();if(e.status===`current`||!e.update){J(`当前已是最新版本`,`success`);return}w=e.update,Y()}catch(e){J(e instanceof Error?e.message:`暂时无法检查更新`)}finally{ke=!1,j.disabled=!1,j.classList.remove(`is-checking`),j.querySelector(`span`).textContent=`立即检查`}}}function kt(e){return e?`上次打开 ${new Intl.DateTimeFormat(`zh-CN`,{month:`numeric`,day:`numeric`,hour:`2-digit`,minute:`2-digit`}).format(new Date(e))}`:`尚未打开`}function At(){return[...b.servers].sort((e,t)=>e.id===b.lastServerId?-1:t.id===b.lastServerId?1:t.lastUsed-e.lastUsed)}function jt(e){try{return new URL(e).host}catch{return e}}function Mt(){b.recommendedTopInsetDp=Math.max(0,Math.round(b.recommendedTopInsetDp||0)),b.maxTopInsetDp=Math.max(b.recommendedTopInsetDp,Math.round(b.maxTopInsetDp||b.recommendedTopInsetDp+48)),b.topInsetDp=Math.max(0,Math.min(b.maxTopInsetDp,Math.round(b.topInsetDp||0)))}function Nt(e){b.topInsetDp=e.topInsetDp,b.recommendedTopInsetDp=e.recommendedTopInsetDp,b.maxTopInsetDp=e.maxTopInsetDp,Mt(),X()}var Pt=3,Ft=6,It=20,Lt=!1;function Rt(e){let t=Math.max(0,Math.min(b.maxTopInsetDp,Math.round(e))),n=Math.abs(t-b.recommendedTopInsetDp);return Lt=Lt?n<=Ft:n<=Pt,Lt?b.recommendedTopInsetDp:t}function X(e=b.topInsetDp,t=!0){let n=Math.max(0,Math.min(b.maxTopInsetDp,Math.round(e))),r=Rt(n),i=t?r:n,a=Math.max(1,b.maxTopInsetDp),o=r-b.recommendedTopInsetDp,s=e=>{let t=e/a*100;return`calc(${t}% + ${(50-t)*It/100}px)`};D.min=`0`,D.max=String(b.maxTopInsetDp),Re.textContent=`最大 ${b.maxTopInsetDp}`,t&&(D.value=String(i)),D.style.setProperty(`--range-progress`,s(i)),Le.style.left=s(b.recommendedTopInsetDp),o===0?O.textContent=`系统推荐 · ${r} dp`:r===0?O.textContent=`完全贴顶 · 0 dp`:O.textContent=`${o>0?`推荐值 +`:`推荐值 `}${o} dp`,D.setAttribute(`aria-valuetext`,O.textContent)}function Z(){Mt(),Pe.checked=b.autoConnectEnabled,Fe.checked=b.statusBarHidden,Ie.checked=b.adBlockEnabled,X(),k.checked=b.overlayKeepAliveEnabled,b.overlayBubbleStyle=W(b.overlayBubbleStyle),vt(Be,b.overlayBubbleStyle,!1);for(let e of Ve.querySelectorAll(`[data-launcher-icon]`)){let t=e.dataset.launcherIcon===b.launcherIcon;e.classList.toggle(`is-selected`,t),e.setAttribute(`aria-checked`,String(t)),e.disabled=C}A.checked=b.updateChecksEnabled,He.textContent=`当前版本 ${b.currentVersionName||`0.4`}`,We.textContent=b.profileIsolationSupported?`不同酒馆的登录信息会分开保存`:`不同酒馆可能会共用登录信息`;let e=At();if(e.length===0){Me.innerHTML=`
      <section class="empty-state">
        <span class="empty-icon" aria-hidden="true"><i data-lucide="server"></i></span>
        <h2>还没有添加酒馆</h2>
        <p>把平时在浏览器打开酒馆的链接粘贴进来</p>
        <button class="command" type="button" data-action="add">
          <i data-lucide="plus" aria-hidden="true"></i>
          <span>添加酒馆</span>
        </button>
      </section>
    `,U();return}Me.innerHTML=e.map(e=>{let t=S===e.id,n=b.lastServerId===e.id,r=b.activeServerId===e.id,i=!b.profileIsolationSupported,a=e.name!==jt(e.url);return`
        <article class="server-row${n?` is-last`:``}${r?` is-active`:``}" data-server-id="${q(e.id)}">
          <button class="server-open" type="button" data-action="connect" ${t?`disabled`:``}>
            <span class="server-copy">
              <span class="server-name">
                <strong>${q(e.name)}</strong>
                ${r?`<span class="server-badge active">正在运行</span>`:n?`<span class="server-badge">最近使用</span>`:``}
              </span>
              ${a?`<span class="server-url">${q(e.url)}</span>`:``}
              <span class="server-meta">${t?`正在打开…`:r?`点击继续当前会话`:kt(e.lastUsed)}</span>
            </span>
          </button>

          <details class="server-menu">
            <summary class="icon-button" aria-label="管理 ${q(e.name)}" title="管理酒馆">
              <i data-lucide="more-vertical" aria-hidden="true"></i>
            </summary>
            <div class="menu-panel">
              <button type="button" data-action="edit">
                <i data-lucide="pencil" aria-hidden="true"></i>
                <span>编辑</span>
              </button>
              <button type="button" data-action="clear" ${i?`disabled`:``}>
                <i data-lucide="database" aria-hidden="true"></i>
                <span>清除数据</span>
              </button>
              <button class="danger-action" type="button" data-action="delete">
                <i data-lucide="trash-2" aria-hidden="true"></i>
                <span>删除酒馆</span>
              </button>
            </div>
          </details>
        </article>
      `}).join(``),U()}function Q(e){x=e?.id??``,Ke.textContent=e?`编辑酒馆`:`添加酒馆`,qe.value=e?.name??``,N.value=e?.url??``,P.textContent=``,typeof M.showModal==`function`?M.showModal():M.setAttribute(`open`,``),(e?qe:N).focus()}function $(){x=``,Ge.reset(),P.textContent=``,M.close(),queueMicrotask(Y)}async function zt(){if(i.isNativePlatform())return v.getState();let e=JSON.parse(localStorage.getItem(be)??`[]`),t=localStorage.getItem(xe)!==`false`,n=Math.max(0,Math.min(48,Number(localStorage.getItem(Se))||0)),r=localStorage.getItem(Ce)===`true`,a=localStorage.getItem(we)!==`false`,o=localStorage.getItem(Te)!==`false`,s={...y};try{s=W(JSON.parse(localStorage.getItem(Ee)??`null`))}catch{}let c=localStorage.getItem(De)!==`false`;return{servers:e,lastServerId:localStorage.getItem(Oe)??``,activeServerId:``,launcherIcon:`default`,autoConnectEnabled:t,topInsetDp:n,recommendedTopInsetDp:0,maxTopInsetDp:48,statusBarHidden:r,adBlockEnabled:a,overlayKeepAliveEnabled:o,overlayKeepAliveSetupRequired:!1,overlayBubbleStyle:s,autoConnectServerId:``,lastError:``,profileIsolationSupported:!1,updateChecksEnabled:c,currentVersionName:`0.4`,updateError:``}}async function Bt(e,t){let n=Ct(t),r={id:x||void 0,name:e.trim(),url:n},a;if(i.isNativePlatform())a=await v.saveServer(r);else{let t=b.servers.find(e=>e.id===x);a={id:t?.id??crypto.randomUUID(),name:e.trim()||new URL(n).host,url:n,profileName:t?.profileName??``,lastUsed:t?.lastUsed??0},b.servers=b.servers.filter(e=>e.id!==a.id).concat(a),localStorage.setItem(be,JSON.stringify(b.servers))}b.servers=b.servers.filter(e=>e.id!==a.id).concat(a),$(),Z()}async function Vt(e){if(!S){J(),S=e,Z();try{if(i.isNativePlatform()){let t=await v.connect({id:e});b.lastServerId=t.id}else{let t=b.servers.find(t=>t.id===e);if(!t)throw Error(`找不到这个酒馆，请返回列表重试`);localStorage.setItem(Oe,t.id),window.location.assign(t.url)}}catch(e){S=``,Z(),J(e instanceof Error?e.message:`无法打开酒馆`),Y()}}}async function Ht(e){if(await gt(`清除“${e.name}”的数据？`,`将删除这个酒馆在此应用中保存的所有数据，包括登录信息、缓存和网页设置。酒馆仍会保留在列表中。`,`清除`))try{J((await v.clearServerData({id:e.id})).siteDataCleanupPending?`已安排清除“${e.name}”的数据，重新打开应用后生效`:`已清除“${e.name}”的数据`,`success`)}catch(e){J(e instanceof Error?e.message:`无法清除数据`)}}async function Ut(e){if(await gt(`删除“${e.name}”？`,`酒馆将从列表中移除，此应用中保存的所有数据也会一并清除。`,`删除`))try{let t=``,n=!1;if(i.isNativePlatform()){let r=await v.deleteServer({id:e.id});n=r.siteDataCleanupPending,!r.siteDataCleared&&!n&&(t=r.siteDataError||`未能清除这个酒馆的网页数据`)}else b.servers=b.servers.filter(t=>t.id!==e.id),localStorage.setItem(be,JSON.stringify(b.servers));b.servers=b.servers.filter(t=>t.id!==e.id),b.lastServerId===e.id&&(b.lastServerId=``),Z(),n?J(`已删除，网页数据将在下次启动时清理`,`success`):t&&J(`已删除“${e.name}”，但${t}`)}catch(e){J(e instanceof Error?e.message:`无法删除酒馆`)}}Ue.addEventListener(`click`,()=>Q()),Je.addEventListener(`click`,$),Ye.addEventListener(`click`,$),M.addEventListener(`click`,e=>{e.target===M&&$()}),Ge.addEventListener(`submit`,e=>{e.preventDefault(),P.textContent=``,Bt(qe.value,N.value).catch(e=>{P.textContent=e instanceof Error?e.message:`无法保存酒馆`,N.focus()})}),Pe.addEventListener(`change`,()=>{let e=Pe.checked;b.autoConnectEnabled=e,i.isNativePlatform()?v.setAutoConnect({enabled:e}).catch(()=>{b.autoConnectEnabled=!e,Z(),J(`无法保存自动进入设置`)}):localStorage.setItem(xe,String(e))}),Fe.addEventListener(`change`,()=>{let e=Fe.checked;b.statusBarHidden=e,i.isNativePlatform()?v.setStatusBarHidden({hidden:e}).catch(()=>{b.statusBarHidden=!e,Z(),J(`无法保存状态栏设置`)}):localStorage.setItem(Ce,String(e))}),Ie.addEventListener(`change`,()=>{let e=Ie.checked;b.adBlockEnabled=e,i.isNativePlatform()?v.setAdBlockEnabled({enabled:e}).catch(()=>{b.adBlockEnabled=!e,Z(),J(`无法保存广告过滤设置`)}):localStorage.setItem(we,String(e))});async function Wt(e){if(!(C||e===b.launcherIcon)){if(!i.isNativePlatform()){J(`请在 Android 应用中切换桌面图标`);return}C=!0,J(),Z();try{let t=await v.setLauncherIcon({icon:e});b.launcherIcon=t.icon,J(`桌面图标已切换，部分桌面可能需要片刻刷新`,`success`)}catch(e){J(e instanceof Error?e.message:`无法切换桌面图标`)}finally{C=!1,Z()}}}Ve.addEventListener(`click`,e=>{let t=e.target.closest(`[data-launcher-icon]`);t&&Wt(t.dataset.launcherIcon)}),D.addEventListener(`input`,()=>{X(Number(D.value),!1)}),D.addEventListener(`change`,()=>{let e=b.topInsetDp,t=Rt(Number(D.value));b.topInsetDp=t,X(),i.isNativePlatform()?v.setTopInsetDp({topInsetDp:t}).then(Nt).catch(()=>{b.topInsetDp=e,Z(),J(`无法保存顶部留空数值`)}):localStorage.setItem(Se,String(t))}),window.addEventListener(`resize`,()=>{i.isNativePlatform()&&(window.clearTimeout(je),je=window.setTimeout(()=>{v.getTopInsetState().then(Nt).catch(()=>{})},160))});async function Gt(e,t=!0){if(k.disabled=!0,J(),i.isNativePlatform()){try{let n=await v.setOverlayKeepAliveEnabled({enabled:e});b.overlayKeepAliveEnabled=n.enabled,Z(),n.enabled&&t&&J(`已开启，切到后台后会显示悬浮球`,`success`)}catch(e){b.overlayKeepAliveEnabled=!1,Z(),J(e instanceof Error?e.message:`无法开启悬浮窗后台保活`)}finally{k.disabled=!1}return}b.overlayKeepAliveEnabled=e,localStorage.setItem(Te,String(e)),k.disabled=!1}k.addEventListener(`change`,()=>{Gt(k.checked)}),ze.addEventListener(`click`,bt),it.addEventListener(`click`,K),mt.addEventListener(`click`,K),R.addEventListener(`cancel`,e=>{e.preventDefault(),K()}),R.addEventListener(`click`,e=>{e.target===R&&K()}),ot.addEventListener(`click`,e=>{let t=e.target.closest(`[data-bubble-icon]`);if(!t)return;let n=t.dataset.bubbleIcon;if(n===`custom`&&!T.customIconDataUrl){xt();return}T={...T,iconType:n},G()}),z.addEventListener(`click`,()=>{xt()}),st.addEventListener(`click`,e=>{let t=e.target.closest(`[data-bubble-shape]`);t&&(T={...T,shape:t.dataset.bubbleShape},G())}),lt.addEventListener(`input`,()=>{T={...T,size:Number(lt.value)},G()}),dt.addEventListener(`change`,()=>{T={...T,snapHorizontally:dt.checked}}),ft.addEventListener(`change`,()=>{T={...T,snapVertically:ft.checked}}),pt.addEventListener(`click`,()=>{T={...y,customIconDataUrl:T.customIconDataUrl},E=!1,G()}),ht.addEventListener(`click`,()=>{St()}),A.addEventListener(`change`,()=>{let e=A.checked;b.updateChecksEnabled=e,i.isNativePlatform()?v.setUpdateChecksEnabled({enabled:e}).catch(()=>{b.updateChecksEnabled=!e,Z(),J(`无法保存自动检查更新设置`)}):localStorage.setItem(De,String(e))}),j.addEventListener(`click`,()=>{Ot()}),rt.addEventListener(`click`,()=>{Et()}),L.addEventListener(`click`,()=>{Dt()}),I.addEventListener(`cancel`,e=>{e.preventDefault(),Et()}),I.addEventListener(`click`,e=>{e.target===I&&Et()}),window.addEventListener(`baibaogeUpdateAvailable`,e=>{let t=e.detail;try{let e=typeof t==`string`?JSON.parse(t):t;if(!e||!Number.isFinite(e.versionCode)||!e.versionName)return;w=e,Y()}catch{}}),window.addEventListener(`baibaogeUpdateError`,e=>{let t=e.detail;try{let e=typeof t==`string`?JSON.parse(t):t;e?.message&&J(e.message)}catch{J(`更新下载失败，请稍后重试`)}}),Me.addEventListener(`click`,e=>{let t=e.target,n=t.closest(`[data-action]`);if(!n)return;let r=n.dataset.action;if(r===`add`){Q();return}let i=t.closest(`[data-server-id]`),a=b.servers.find(e=>e.id===i?.dataset.serverId);a&&(i?.querySelector(`details`)?.removeAttribute(`open`),r===`connect`?Vt(a.id):r===`edit`?Q(a):r===`clear`?Ht(a):r===`delete`&&Ut(a))}),document.addEventListener(`click`,e=>{let t=e.target;for(let e of document.querySelectorAll(`.server-menu[open]`))e.contains(t)||e.removeAttribute(`open`)}),U(),zt().then(async e=>{if(b=e,Ae=!0,w=b.pendingUpdate??null,Z(),b.lastError?J(b.lastError):b.updateError&&J(b.updateError),b.overlayKeepAliveSetupRequired&&(b.overlayKeepAliveSetupRequired=!1,await Gt(!0,!1)),b.autoConnectServerId)return Vt(b.autoConnectServerId);Y()}).catch(()=>{Ae=!0,Z(),J(`无法读取已保存的酒馆`)});