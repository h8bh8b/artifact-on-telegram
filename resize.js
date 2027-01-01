// Menu bar for every content page: back, window size by ratio, full screen.
// Load it after telegram-web-app.js, at the end of <body>.
// Telegram itself only offers the normal window and full screen, so a ratio opens full screen
// and shows the page in a frame of that shape (the same page again, loaded with ?frame=1).
(() => {
  const back = document.querySelector('.back'); if (!back) return;
  const root = document.documentElement;
  back.style.display = 'none';
  if (back.nextElementSibling?.tagName === 'H1') back.nextElementSibling.style.marginTop = '20px';
  if (new URLSearchParams(location.search).has('frame')) return;

  const w = window.Telegram?.WebApp, inTg = !!w && w.platform !== 'unknown';
  const T = root.lang === 'ko'
    ? { menu: '창 크기', normal: '원래 크기', full: '전체 화면', bar: '창 메뉴', wide: '가로로 넓게', land: '가로', sq: '정사각형', port: '세로', tall: '휴대폰 세로', old: '텔레그램을 최신 버전으로 업데이트하면 전체 화면을 쓸 수 있어요.', no: '이 기기에서는 전체 화면을 쓸 수 없어요.' }
    : { menu: 'Window size', normal: 'Original size', full: 'Full screen', bar: 'Window menu', wide: 'Wide', land: 'Landscape', sq: 'Square', port: 'Portrait', tall: 'Phone', old: 'Update Telegram to use full screen.', no: 'Full screen is not available on this device.' };
  const RATIOS = [[16, 9, T.wide], [4, 3, T.land], [1, 1, T.sq], [3, 4, T.port], [9, 16, T.tall]];
  const BAR = 40;

  const css = document.createElement('style');
  css.textContent = `
:root{--wb-top:calc(var(--tg-safe-area-inset-top,0px) + var(--tg-content-safe-area-inset-top,0px));--wb-bg:var(--color-bg,var(--bg));--wb-fg:var(--color-fg,var(--ink))}
html{scroll-padding-top:calc(var(--wb-top) + ${BAR + 12}px)}
body{padding-top:calc(var(--wb-top) + ${BAR}px)}
.wb,.wb *{box-sizing:border-box}
.wb{position:fixed;inset:0 0 auto;z-index:1000;display:flex;align-items:stretch;height:calc(var(--wb-top) + ${BAR}px);padding:var(--wb-top) 8px 0;background:color-mix(in srgb,var(--wb-bg) 80%,transparent);-webkit-backdrop-filter:blur(20px) saturate(1.6);backdrop-filter:blur(20px) saturate(1.6);border-bottom:1px solid color-mix(in srgb,var(--wb-fg) 14%,transparent);color:var(--wb-fg);font:500 14px/1 system-ui,-apple-system,"Apple SD Gothic Neo","Noto Sans KR",sans-serif}
.wb a,.wb button{display:flex;align-items:center;min-height:0;margin:4px 0;padding:0 10px;border:0;border-radius:6px;background:none;color:inherit;font:inherit;text-decoration:none;white-space:nowrap;cursor:pointer}
.wb a{font-weight:700}
.wb>a:hover,.wb>button:hover,.wb>button[aria-expanded=true],.wb>button[aria-pressed=true]{background:color-mix(in srgb,var(--wb-fg) 14%,transparent)}
.wb a:focus-visible,.wb button:focus-visible{outline:2px solid #0a84ff;outline-offset:-2px}
.wb .wb-full{margin-left:auto;width:40px;padding:0;justify-content:center}
.wb svg{display:block;flex:none;width:20px;height:20px;margin:0}
.wb-menu{position:absolute;top:calc(100% + 4px);min-width:212px;padding:5px;border:1px solid color-mix(in srgb,var(--wb-fg) 18%,transparent);border-radius:10px;background:color-mix(in srgb,var(--wb-bg) 96%,var(--wb-fg));box-shadow:0 10px 34px #0006}
.wb-menu[hidden]{display:none}
.wb .wb-menu button{width:100%;height:36px;margin:0;padding:0 10px 0 6px;gap:6px;text-align:left}
.wb .wb-menu button:hover,.wb .wb-menu button:focus-visible{background:#0a6fe0;color:#fff;outline:0}
.wb-menu .ck{width:16px;text-align:center;visibility:hidden}.wb-menu [aria-checked=true] .ck{visibility:visible}
.wb-menu .nt{opacity:.65;font-size:13px}.wb-menu .sh{width:20px;margin-left:auto;display:flex;justify-content:center}.wb-menu .sh i{display:block;border:1.5px solid currentColor;border-radius:2px}
.wb-menu hr{height:1px;margin:5px 8px;border:0;background:color-mix(in srgb,var(--wb-fg) 16%,transparent)}
.wb-stage{position:fixed;inset:calc(var(--wb-top) + ${BAR}px) 0 0;z-index:999;display:grid;place-items:center;background:linear-gradient(40deg,#001942 20%,#002f7c 83%)}
.wb-stage iframe{display:block;border:0;border-radius:10px;background:var(--wb-bg);box-shadow:0 12px 44px #0008}
html.wb-on{overflow:hidden}
.ar-ev-month{top:calc(var(--wb-top) + ${BAR}px)!important}`;
  document.head.append(css);

  const bar = document.createElement('div'); bar.className = 'wb'; bar.setAttribute('role', 'toolbar'); bar.setAttribute('aria-label', T.bar);
  const item = (id, label, note, shape) => `<button type="button" role="menuitemradio" data-size="${id}"><span class="ck">✓</span><span>${label}</span>${note ? `<span class="nt">${note}</span>` : ''}${shape || ''}</button>`;
  bar.innerHTML = `<a href="${back.getAttribute('href')}">${back.textContent}</a><button type="button" class="wb-size" aria-haspopup="menu" aria-expanded="false">${T.menu}</button>
<div class="wb-menu" role="menu" aria-label="${T.menu}" hidden>${item('normal', T.normal)}<hr>${RATIOS.map(([a, b, n]) => { const k = 16 / Math.max(a, b); return item(`${a}:${b}`, `${a}:${b}`, n, `<span class="sh"><i style="width:${Math.round(a * k)}px;height:${Math.round(b * k)}px"></i></span>`); }).join('')}</div>
<button type="button" class="wb-full" aria-label="${T.full}" title="${T.full}" aria-pressed="false"><svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 2v16M2 10h16M7.5 4.5 10 2l2.5 2.5M7.5 15.5 10 18l2.5-2.5M4.5 7.5 2 10l2.5 2.5M15.5 7.5 18 10l-2.5 2.5"/></svg></button>`;
  document.body.append(bar);
  const sizeBtn = bar.querySelector('.wb-size'), menu = bar.querySelector('.wb-menu'), fullBtn = bar.querySelector('.wb-full'), items = [...menu.querySelectorAll('button')];

  let size = 'normal', stage = null;
  const say = (m) => { try { w.showAlert(m); } catch { alert(m); } };
  const isFull = () => inTg ? w.isFullscreen : !!document.fullscreenElement;
  const canFull = () => inTg ? w.isVersionAtLeast('8.0') : !!document.fullscreenEnabled;
  const enter = () => { if (!isFull() && canFull()) inTg ? w.requestFullscreen() : root.requestFullscreen().catch(() => {}); };
  const leave = () => { if (isFull()) inTg ? w.exitFullscreen() : document.exitFullscreen(); };

  const fit = () => {
    if (!stage) return;
    const [a, b] = size.split(':').map(Number), r = stage.getBoundingClientRect(), W = r.width - 24, H = r.height - 24, k = Math.min(W / a, H / b), f = stage.firstChild;
    f.style.width = Math.floor(a * k) + 'px'; f.style.height = Math.floor(b * k) + 'px';
  };
  const draw = () => {
    const ratio = size.includes(':');
    if (ratio && !stage) {
      stage = document.createElement('div'); stage.className = 'wb-stage';
      const f = document.createElement('iframe'); f.title = document.title; f.src = '?frame=1' + location.hash;
      stage.append(f); document.body.append(stage); new ResizeObserver(fit).observe(stage);
    } else if (!ratio && stage) { stage.remove(); stage = null; }
    root.classList.toggle('wb-on', ratio); fit();
    items.forEach((i) => i.setAttribute('aria-checked', i.dataset.size === size));
    fullBtn.setAttribute('aria-pressed', size === 'full');
  };
  const set = (s) => {
    if (s === 'full' && !canFull()) return say(inTg ? T.old : T.no);
    size = s; s === 'normal' ? leave() : enter(); draw();
  };
  const onFull = () => { if (!isFull()) size = 'normal'; else if (size === 'normal') size = 'full'; draw(); };
  if (inTg) {
    w.onEvent('fullscreenChanged', onFull);
    w.onEvent('fullscreenFailed', (e) => { if (e?.error === 'ALREADY_FULLSCREEN') return onFull(); if (size === 'full') { size = 'normal'; draw(); say(T.no); } });
  } else document.addEventListener('fullscreenchange', onFull);

  const open = (on, focus) => {
    menu.hidden = !on; sizeBtn.setAttribute('aria-expanded', on);
    if (on) { menu.style.left = sizeBtn.offsetLeft + 'px'; if (focus) (items.find((i) => i.dataset.size === size) || items[0]).focus(); } else if (focus) sizeBtn.focus();
  };
  sizeBtn.onclick = (e) => open(menu.hidden, e.detail === 0);
  fullBtn.onclick = () => { open(false); set(size === 'full' ? 'normal' : 'full'); };
  menu.onclick = (e) => { const i = e.target.closest('button'); if (i) { open(false); set(i.dataset.size); } };
  bar.onkeydown = (e) => {
    if (menu.hidden) return;
    if (e.key === 'Escape') return open(false, true);
    const d = { ArrowDown: 1, ArrowUp: -1 }[e.key]; if (!d) return;
    e.preventDefault(); items[(items.indexOf(document.activeElement) + d + items.length) % items.length].focus();
  };
  document.addEventListener('pointerdown', (e) => { if (!menu.hidden && !bar.contains(e.target)) open(false); });
  window.addEventListener('blur', () => open(false));
  if (isFull()) size = 'full';
  draw();
})();
