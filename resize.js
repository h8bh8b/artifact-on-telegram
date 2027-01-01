// Window size button for every content page. Load it after telegram-web-app.js, at the end of <body>.
// Telegram only offers two sizes: the normal window and full screen.
(() => {
  const back = document.querySelector('.back'); if (!back) return;
  const w = window.Telegram?.WebApp, inTg = !!w && w.platform !== 'unknown', root = document.documentElement;
  if (!inTg && !document.fullscreenEnabled) return;
  const ko = root.lang === 'ko';
  const T = ko
    ? { big: '창 크게', small: '원래 크기', old: '텔레그램을 최신 버전으로 업데이트하면 창 크기를 바꿀 수 있어요.', no: '이 기기에서는 창 크기를 바꿀 수 없어요.' }
    : { big: 'Full screen', small: 'Original size', old: 'Update Telegram to change the window size.', no: 'The window size cannot be changed on this device.' };
  const css = document.createElement('style');
  css.textContent = `body{padding-top:calc(var(--tg-safe-area-inset-top,0px) + var(--tg-content-safe-area-inset-top,0px))}
button.winsize{float:right;display:inline-flex;align-items:center;gap:7px;box-sizing:border-box;min-height:40px;margin:0;padding:0 14px;border:1px solid currentColor;border-radius:20px;background:none;color:inherit;font:600 14px/1 system-ui,-apple-system,"Apple SD Gothic Neo","Noto Sans KR",sans-serif;cursor:pointer}
button.winsize svg{flex:none;width:15px;height:15px;margin:0}header>button.winsize{margin-top:10px}`;
  document.head.append(css);
  const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'winsize';
  const isBig = () => inTg ? w.isFullscreen : !!document.fullscreenElement;
  const draw = () => {
    const b = isBig();
    btn.innerHTML = `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${b ? 'M6 1.5V6H1.5M10 14.5V10h4.5M6 6 1.5 1.5M10 10l4.5 4.5' : 'M1.5 6V1.5H6M14.5 10v4.5H10M1.5 1.5 6.5 6.5M14.5 14.5l-5-5'}"/></svg>${b ? T.small : T.big}`;
  };
  const say = (m) => { try { w.showAlert(m); } catch { alert(m); } };
  btn.onclick = () => {
    if (!inTg) return isBig() ? document.exitFullscreen() : root.requestFullscreen().catch(() => alert(T.no));
    if (!w.isVersionAtLeast('8.0')) return say(T.old);
    isBig() ? w.exitFullscreen() : w.requestFullscreen();
  };
  if (inTg) {
    w.onEvent('fullscreenChanged', draw);
    w.onEvent('fullscreenFailed', (e) => { draw(); if (e?.error !== 'ALREADY_FULLSCREEN') say(T.no); });
  } else document.addEventListener('fullscreenchange', draw);
  draw(); back.before(btn);
})();
