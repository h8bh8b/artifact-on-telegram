// charts.js가 쓰는 dash API 가운데 이 페이지에 필요한 부분만 구현한 것. 데이터는 data.js(DASH_DATA)에서 읽음.
(() => {
  'use strict';
  const calcs = new Map();
  const cache = new Map();
  const draws = new Map();
  const listeners = [];

  function data(id) {
    if (cache.has(id)) return cache.get(id);
    let res;
    if (calcs.has(id)) {
      const c = calcs.get(id);
      const inputs = c.inputs.map(data);
      const bad = inputs.find((r) => r.status !== 'ok');
      if (bad) res = { status: bad.status, data: null, message: bad.message };
      else {
        try {
          res = { status: 'ok', data: c.fn(...inputs.map((r) => r.data)) };
        } catch (e) {
          console.error('calc', id, e);
          res = { status: 'error', data: null, message: String(e) };
        }
      }
    } else if (Object.hasOwn(window.DASH_DATA || {}, id)) {
      res = { status: 'ok', data: window.DASH_DATA[id].rows, meta: window.DASH_DATA[id].meta };
    } else res = { status: 'missing', data: [] };
    cache.set(id, res);
    return res;
  }

  function run(name) {
    document.querySelectorAll('[data-draw]').forEach((el) => {
      if (el.dataset.draw !== name || !draws.has(name)) return;
      try { draws.get(name)(el); } catch (e) { console.error('draw', name, e); }
    });
  }
  function runAll() {
    document.querySelectorAll('.ar-grid [data-grow], .ar-grid [data-fill]').forEach((el) => {
      delete el.dataset.grow; delete el.dataset.fill; el.style.minHeight = el.style.height = '';
    });
    listeners.forEach((fn) => fn());
    draws.forEach((fn, name) => run(name));
    level();
  }

  // Cards sit in two columns on a wide window. The shorter column's charts and tables grow until both end on one line.
  function level() {
    const groups = [];
    document.querySelectorAll('.ar-grid').forEach((grid) => {
      let g = [];
      [...grid.children].forEach((card) => {
        if (card.classList.contains('ar-card--wide')) { groups.push(g); g = []; } else g.push(card);
      });
      groups.push(g);
    });
    const redraw = new Set();
    groups.map((g) => {
      const cols = new Map();
      g.forEach((card) => {
        const r = card.getBoundingClientRect(), k = Math.round(r.left), c = cols.get(k) || { cards: [], end: 0 };
        c.cards.push(card); c.end = Math.max(c.end, r.bottom); cols.set(k, c);
      });
      if (cols.size < 2) return [];
      const end = Math.max(...[...cols.values()].map((c) => c.end));
      return [...cols.values()].filter((c) => end - c.end > 1).map((c) => {
        const all = c.cards.flatMap((card) => { const el = card.querySelector('.ar-plot') || card.querySelector('.ar-table') || card.querySelector('[data-draw]'); return el ? [el] : []; });
        const svg = all.filter((el) => el.querySelector('.ar-svg'));
        const els = svg.length ? svg : all;
        return { els, add: Math.floor((end - c.end - 0.5) / (els.length || 1)) };
      });
    }).flat().map(({ els, add }) => els.map((el) => [el, add, el.getBoundingClientRect().height])).flat().forEach(([el, add, height]) => {
      if (el.querySelector('.ar-svg')) { el.dataset.grow = add; redraw.add(el.dataset.draw); return; }
      el.dataset.fill = '';
      el.style[el.classList.contains('ar-table') ? 'height' : 'minHeight'] = height + add + 'px';
    });
    redraw.forEach((name) => run(name));
  }

  window.dash = {
    colors: [1, 2, 3, 4, 5].map((i) => `var(--chart-${i})`),
    data,
    calc(id, def) { calcs.set(id, def); },
    draw(name, fn) { if (fn) draws.set(name, fn); else run(name); },
    onData(fn) { listeners.push(fn); },
    setLink(name) { try { history.replaceState(null, '', '#' + name); } catch { /* file:// 에서 막힐 수 있음 */ } },
  };

  document.addEventListener('DOMContentLoaded', () => {
    runAll();
    const root = document.getElementById('dash-root');
    let width = root.clientWidth;
    let frame = 0;
    new ResizeObserver(() => {
      if (root.clientWidth === width) return;
      width = root.clientWidth;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(runAll);
    }).observe(root);
    // 막대 안 글자색은 배경색에 맞춰 계산되므로 테마가 바뀌면 다시 그림
    matchMedia('(prefers-color-scheme: dark)').addEventListener('change', runAll);
  });

  // Section tabs: marks the section being read and keeps its tab in view when the row is wider than the window.
  document.addEventListener('DOMContentLoaded', () => {
    const nav = document.querySelector('.ar-nav');
    const tabs = [...nav.querySelectorAll('.ar-nav-link')].map((a) => ({ a, sec: document.querySelector(a.getAttribute('href')) }));
    let now = null, frame = 0;
    const mark = () => {
      frame = 0;
      const line = nav.getBoundingClientRect().bottom + 40, page = document.documentElement;
      const end = scrollY > 0 && scrollY + innerHeight >= page.scrollHeight - 2;
      const t = end ? tabs[tabs.length - 1] : tabs.filter((x) => x.sec.getBoundingClientRect().top <= line).pop();
      if (t === now) return;
      now?.a.removeAttribute('aria-current');
      now = t;
      t?.a.setAttribute('aria-current', 'true');
      nav.scrollTo({ left: t ? t.a.offsetLeft - (nav.clientWidth - t.a.offsetWidth) / 2 : 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    };
    const ask = () => { frame = frame || requestAnimationFrame(mark); };
    addEventListener('scroll', ask, { passive: true });
    addEventListener('resize', ask);
    new ResizeObserver(ask).observe(document.getElementById('dash-root'));
  });
})();
