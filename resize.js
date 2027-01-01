// Menu bar for every page: back (content pages) or text size (home), window size by ratio, full screen.
// The home page marks itself with <body data-home>.
// Load it after telegram-web-app.js, at the end of <body>.
// A mini app cannot resize Telegram's window: its API only has full screen on/off (checked in Telegram Desktop's source).
// So a ratio shapes the page inside the window as it is (the same page again in a frame, loaded with ?frame=1),
// and the frame follows when the person drags the window's edge.
(() => {
  const root = document.documentElement, home = 'home' in document.body.dataset, back = document.querySelector('.back');
  if (!home && !back) return;
  const framed = new URLSearchParams(location.search).has('frame');
  if (back) {
    back.style.display = 'none';
    if (back.nextElementSibling?.tagName === 'H1') back.nextElementSibling.style.marginTop = '20px';
  }

  // Text size (home): --fs is the chosen size; --fit holds all titles back together when the longest would leave its line.
  const TEXT = ['1.2', '1.1', '1', '0.9', '0.8', '0.7'];
  let text = '1';
  const readText = () => { try { const v = localStorage.getItem('textSize'); text = TEXT.includes(v) ? v : '1'; } catch {} };
  const fitText = () => {
    root.style.setProperty('--fs', text); root.style.setProperty('--fit', 1);
    const k = Math.min(1, ...[...document.querySelectorAll('#list b')].map((b) => b.clientWidth / b.scrollWidth));
    if (k < 1) root.style.setProperty('--fit', Math.floor(k * 990) / 1000);
  };
  if (home) {
    readText(); fitText();
    window.addEventListener('resize', fitText); document.fonts?.ready.then(fitText); document.fonts?.addEventListener?.('loadingdone', fitText);
    window.addEventListener('storage', () => { readText(); fitText(); });
    if (framed) document.querySelectorAll('#list a').forEach((a) => { a.target = '_parent'; });
  }
  if (framed) return;

  const w = window.Telegram?.WebApp, inTg = !!w && w.platform !== 'unknown';
  const T = root.lang === 'ko'
    ? { text: '글씨 크기', menu: '창 크기', full: '전체 화면', exit: '전체 화면 끝내기', drag: '창 자체는 가장자리를 끌어<br>크기를 바꿀 수 있어요', bar: '창 메뉴', old: '텔레그램을 최신 버전으로 업데이트하면 전체 화면을 쓸 수 있어요.', no: '이 기기에서는 전체 화면을 쓸 수 없어요.' }
    : { text: 'Text size', menu: 'Window size', full: 'Full screen', exit: 'Exit full screen', drag: 'Drag the window’s edge<br>to resize the window itself', bar: 'Window menu', old: 'Update Telegram to use full screen.', no: 'Full screen is not available on this device.' };
  const RATIOS = [[16, 9], [4, 3], [1, 1], [3, 4], [9, 16]];
  const BAR = home ? 32 : 40; // the home page has a smaller bar
  // full screen icon: corners pointing out to enlarge, corners meeting in the middle to go back
  const GROW = 'M2.5 8V2.5H8M12 2.5H17.5V8M17.5 12V17.5H12M8 17.5H2.5V12', SHRINK = 'M7.3 1.8V7.3H1.8M12.7 1.8V7.3H18.2M7.3 18.2V12.7H1.8M12.7 18.2V12.7H18.2';

  const css = document.createElement('style');
  css.textContent = `
:root{--wb-top:calc(var(--tg-safe-area-inset-top,0px) + var(--tg-content-safe-area-inset-top,0px));--wb-bg:var(--color-bg,var(--bg));--wb-fg:var(--color-fg,var(--ink))}
html{scroll-padding-top:calc(var(--wb-top) + ${BAR + 12}px)}
body{padding-top:calc(var(--wb-top) + ${BAR}px)}
.wb,.wb *{box-sizing:border-box}
.wb{position:fixed;inset:0 0 auto;z-index:1000;display:flex;align-items:stretch;height:calc(var(--wb-top) + ${BAR}px);padding:var(--wb-top) 8px 0;background:color-mix(in srgb,var(--wb-bg) 80%,transparent);-webkit-backdrop-filter:blur(20px) saturate(1.6);backdrop-filter:blur(20px) saturate(1.6);border-bottom:1px solid color-mix(in srgb,var(--wb-fg) 14%,transparent);color:var(--wb-fg);font:500 14px/1 system-ui,-apple-system,"Apple SD Gothic Neo","Noto Sans KR",sans-serif}
.wb a,.wb button{display:flex;align-items:center;min-height:0;margin:4px 0;padding:0 10px;border:0;border-radius:6px;background:none;color:inherit;font:inherit;text-decoration:none;white-space:nowrap;cursor:pointer}
.wb a{font-weight:700}
.wb>a:hover,.wb>button:hover,.wb>button[aria-expanded=true]{background:color-mix(in srgb,var(--wb-fg) 14%,transparent)}
.wb a:focus-visible,.wb button:focus-visible{outline:2px solid #0a84ff;outline-offset:-2px}
.wb .wb-full{margin-left:auto;width:40px;padding:0;justify-content:center}
.wb svg{display:block;flex:none;width:20px;height:20px;margin:0}
.wb-menu{position:absolute;top:calc(100% + 4px);min-width:212px;padding:5px;border:1px solid color-mix(in srgb,var(--wb-fg) 18%,transparent);border-radius:10px;background:color-mix(in srgb,var(--wb-bg) 96%,var(--wb-fg));box-shadow:0 10px 34px #0006}
.wb-menu[hidden]{display:none}
.wb .wb-menu button{width:100%;height:36px;margin:0;padding:0 10px 0 6px;gap:6px;text-align:left}
.wb .wb-menu button:hover,.wb .wb-menu button:focus-visible{background:#0a6fe0;color:#fff;outline:0}
.wb-menu .ck{width:16px;text-align:center;visibility:hidden}.wb-menu [aria-checked=true] .ck{visibility:visible}
.wb-menu .nt{opacity:.65;font-size:13px}.wb-menu .ck+span{min-width:38px;font-variant-numeric:tabular-nums}.wb-menu .sh{width:20px;margin-left:auto;display:flex;justify-content:center}.wb-menu .sh i{display:block;border:1.5px solid currentColor;border-radius:2px}
.wb-menu .wb-tip{margin:0;padding:4px 10px 6px 28px;font-size:12px;line-height:1.5;opacity:.7;white-space:nowrap}
.wb-menu hr{height:1px;margin:5px 8px;border:0;background:color-mix(in srgb,var(--wb-fg) 16%,transparent)}
.wb-stage{position:fixed;inset:calc(var(--wb-top) + ${BAR}px) 0 0;z-index:999;display:grid;place-items:center;background:linear-gradient(40deg,#001942 20%,#002f7c 83%)}
.wb-stage iframe{display:block;border:0;background:var(--wb-bg);box-shadow:0 12px 44px #0008}
html.wb-on{overflow:hidden}
.wb--home{font-size:12.5px;padding-left:6px;padding-right:6px}.wb--home>button{margin:3px 0;padding:0 8px}.wb--home .wb-full{width:32px}.wb--home svg{width:16px;height:16px}
.wb--home .wb-menu{min-width:180px}.wb.wb--home .wb-menu button{height:30px}.wb--home .wb-menu .nt{font-size:12px}.wb--home .wb-menu .wb-tip{font-size:11.5px}
.ar-ev-month{top:calc(var(--wb-top) + ${BAR}px)!important}`;
  document.head.append(css);

  const bar = document.createElement('div'); bar.className = home ? 'wb wb--home' : 'wb'; bar.setAttribute('role', 'toolbar'); bar.setAttribute('aria-label', T.bar);
  const item = (id, label, note, end) => `<button type="button" role="menuitemradio" data-id="${id}"><span class="ck">✓</span><span>${label}</span>${note ? `<span class="nt">${note}</span>` : ''}${end ? `<span class="sh">${end}</span>` : ''}</button>`;
  const menuHtml = (kind, label, body) => `<button type="button" class="wb-open" data-for="${kind}" aria-haspopup="menu" aria-expanded="false">${label}</button><div class="wb-menu" data-menu="${kind}" role="menu" aria-label="${label}" hidden>${body}</div>`;
  bar.innerHTML = `${back ? `<a href="${back.getAttribute('href')}">${back.textContent}</a>` : menuHtml('text', T.text, TEXT.map((v) => item(v, Math.round(v * 100) + '%', '', `<span style="font-size:${Math.round(17 * v)}px">가</span>`)).join(''))}
${menuHtml('size', T.menu, item('normal', '100%', ' ') + '<hr>' + RATIOS.map(([a, b]) => { const k = 16 / Math.max(a, b); return item(`${a}:${b}`, `${a}:${b}`, ' ', `<i style="width:${Math.round(a * k)}px;height:${Math.round(b * k)}px"></i>`); }).join('') + (inTg && ['tdesktop', 'macos'].includes(w.platform) ? `<hr><p class="wb-tip">${T.drag}</p>` : ''))}
<button type="button" class="wb-full" aria-label="${T.full}" title="${T.full}" aria-pressed="false"><svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true"><path/></svg></button>`;
  document.body.append(bar);
  const menus = [...bar.querySelectorAll('.wb-menu')], btnOf = (m) => m.previousElementSibling, itemsOf = (m) => [...m.querySelectorAll('button')], fullBtn = bar.querySelector('.wb-full');

  let size = 'normal', stage = null;
  const say = (m) => { try { w.showAlert(m); } catch { alert(m); } };
  const isFull = () => inTg ? w.isFullscreen : !!document.fullscreenElement;
  const canFull = () => inTg ? w.isVersionAtLeast('8.0') : !!document.fullscreenEnabled;
  const enter = () => { if (!isFull() && canFull()) inTg ? w.requestFullscreen() : root.requestFullscreen().catch(() => say(T.no)); };
  const leave = () => { if (isFull()) inTg ? w.exitFullscreen() : document.exitFullscreen(); };

  const fit = () => {
    if (!stage) return;
    const [a, b] = size.split(':').map(Number), r = stage.getBoundingClientRect(), W = r.width, H = r.height, k = Math.min(W / a, H / b), f = stage.firstChild;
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
    menus.forEach((m) => itemsOf(m).forEach((i) => i.setAttribute('aria-checked', i.dataset.id === (m.dataset.menu === 'text' ? text : size))));
    const on = isFull(), name = on ? T.exit : T.full;
    fullBtn.setAttribute('aria-pressed', on); fullBtn.setAttribute('aria-label', name); fullBtn.title = name;
    fullBtn.querySelector('path').setAttribute('d', on ? SHRINK : GROW);
  };
  // the ratio and full screen are separate: choosing one never changes the other, and 100% clears both
  const set = (s) => { size = s; if (s === 'normal') leave(); draw(); };
  const toggleFull = () => { if (isFull()) leave(); else if (canFull()) enter(); else say(inTg ? T.old : T.no); };
  if (inTg) {
    w.onEvent('fullscreenChanged', draw);
    w.onEvent('fullscreenFailed', (e) => { draw(); if (e?.error !== 'ALREADY_FULLSCREEN') say(T.no); });
  } else document.addEventListener('fullscreenchange', draw);

  const setText = (v) => { text = v; try { localStorage.setItem('textSize', v); } catch {} fitText(); draw(); };

  const current = () => menus.find((m) => !m.hidden);
  const open = (menu, focus) => {
    const was = current();
    menus.forEach((m) => { m.hidden = m !== menu; btnOf(m).setAttribute('aria-expanded', m === menu); });
    if (menu?.dataset.menu === 'size') itemsOf(menu).forEach((i) => { // the size each choice gives in the window as it is now
      const W = root.clientWidth, H = innerHeight - bar.offsetHeight, [a, b] = i.dataset.id === 'normal' ? [W, H] : i.dataset.id.split(':').map(Number), k = Math.min(W / a, H / b);
      i.querySelector('.nt').textContent = `${Math.floor(a * k)}×${Math.floor(b * k)}`;
    });
    if (menu) { menu.style.left = btnOf(menu).offsetLeft + 'px'; if (focus) (menu.querySelector('[aria-checked=true]') || itemsOf(menu)[0]).focus(); } else if (focus && was) btnOf(was).focus();
  };
  menus.forEach((m) => {
    btnOf(m).onclick = (e) => open(m.hidden ? m : null, e.detail === 0);
    btnOf(m).onpointerenter = (e) => { if (e.pointerType === 'mouse' && current() && current() !== m) open(m); };
    m.onclick = (e) => { const i = e.target.closest('button'); if (i) { open(null); m.dataset.menu === 'text' ? setText(i.dataset.id) : set(i.dataset.id); } };
  });
  fullBtn.onclick = () => { open(null); toggleFull(); };
  bar.onkeydown = (e) => {
    const m = current(); if (!m) return;
    if (e.key === 'Escape') return open(null, true);
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); return open(menus[(menus.indexOf(m) + 1) % menus.length], true); }
    const d = { ArrowDown: 1, ArrowUp: -1 }[e.key]; if (!d) return;
    const l = itemsOf(m); e.preventDefault(); l[(l.indexOf(document.activeElement) + d + l.length) % l.length].focus();
  };
  document.addEventListener('pointerdown', (e) => { if (current() && !bar.contains(e.target)) open(null); });
  window.addEventListener('blur', () => open(null));
  draw();
})();
