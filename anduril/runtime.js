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
    listeners.forEach((fn) => fn());
    draws.forEach((fn, name) => run(name));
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
})();
