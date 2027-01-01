(() => {
  'use strict';

  /* ------------------------------------------------------------------ helpers */
  const h = (tag, cls, text) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  };
  const col = (i) => dash.colors[((i % dash.colors.length) + dash.colors.length) % dash.colors.length];
  const MUTED = 'var(--cds-chart-muted)';
  const motion = () => window.matchMedia('(prefers-reduced-motion: no-preference)').matches;
  const played = new WeakSet();
  const firstPlay = (el) => {
    if (played.has(el)) return false;
    played.add(el);
    return motion();
  };

  const F0 = new Intl.NumberFormat('ko-KR', { maximumFractionDigits: 0 });
  const F1 = new Intl.NumberFormat('ko-KR', { maximumFractionDigits: 1 });
  const F2 = new Intl.NumberFormat('ko-KR', { maximumFractionDigits: 2 });
  const F3 = new Intl.NumberFormat('ko-KR', { maximumFractionDigits: 3 });
  // a value in 억 달러 (USD 100 million), written the way Korean prose writes it
  function eok(v) {
    if (v == null || Number.isNaN(+v)) return '';
    const a = Math.abs(+v);
    const s = +v < 0 ? '-' : '';
    if (a >= 10000) return s + F2.format(a / 10000) + '조';
    if (a >= 100) return s + F0.format(a) + '억';
    if (a >= 10) return s + F1.format(a) + '억';
    if (a >= 1) return s + F2.format(a) + '억';
    return s + F0.format(a * 10000) + '만';
  }
  // a value in 만 달러 (USD 10 thousand)
  function man(v) {
    if (v == null || Number.isNaN(+v)) return '';
    if (v >= 10000) return F2.format(v / 10000) + '억';
    if (v >= 100) return F0.format(v) + '만';
    return F1.format(v) + '만';
  }
  function fmtBy(kind, v) {
    if (v == null || v === '') return '';
    if (typeof v !== 'number') return String(v);
    if (kind === 'int') return F0.format(v);
    if (kind === 'd1') return F1.format(v);
    if (kind === 'd2') return F2.format(v);
    if (kind === 'd3') return F3.format(v);
    if (kind === 'plain') return String(v);
    return F2.format(v);
  }
  function pick(rows, where, rowIdx) {
    if (!Array.isArray(rows)) return null;
    if (rowIdx != null && rowIdx !== '') return rows[+rowIdx] || null;
    if (!where) return rows[0] || null;
    const conds = where.split('&').map((c) => {
      const i = c.indexOf('=');
      return [decodeURIComponent(c.slice(0, i)), decodeURIComponent(c.slice(i + 1))];
    });
    return rows.find((r) => conds.every(([k, v]) => String(r[k]) === v)) || null;
  }
  const isWeb = (u) => typeof u === 'string' && /^https?:\/\//.test(u);
  function link(text, url, cls) {
    if (!isWeb(url)) return h('span', cls, text);
    const a = h('a', 'ar-link' + (cls ? ' ' + cls : ''), text);
    a.href = url;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    return a;
  }
  // the words of a card's legend, in order, so tooltips reuse what the page already says
  function legendOf(el) {
    const card = el.closest('.ar-card');
    return card ? Array.from(card.querySelectorAll('.ar-legend-item')).map((li) => li.textContent.trim()) : [];
  }

  // Reads the sources a drawing needs. Returns their rows, or null after putting the drawing in its waiting or failed state.
  function load(el, ids) {
    const res = ids.map((id) => dash.data(id));
    const loading = res.some((r) => r.status === 'loading');
    el.classList.toggle('dash-skeleton', loading);
    if (loading) return null;
    const bad = res.find((r) => r.status !== 'ok');
    if (bad) {
      el.replaceChildren(h('span', 'ar-empty', bad.status === 'error' ? '데이터를 불러오지 못함' : '표시할 데이터 없음'));
      return null;
    }
    const out = {};
    ids.forEach((id, i) => { out[id] = res[i].data; });
    return out;
  }

  function tooltip(host) {
    const t = h('div', 'ar-tip');
    t.hidden = true;
    host.appendChild(t);
    const api = {
      show(ev, lines) {
        t.replaceChildren(...lines.filter((l) => l && l[1]).map(([cls, text]) => h('div', cls, text)));
        t.hidden = false;
        const r = host.getBoundingClientRect();
        const px = ev.clientX - r.left;
        const py = ev.clientY - r.top;
        let x = px + 14;
        let y = py + 14;
        if (x + t.offsetWidth > r.width - 2) x = px - t.offsetWidth - 14;
        if (x < 2) x = 2;
        if (y + t.offsetHeight > r.height - 2) y = py - t.offsetHeight - 14;
        if (y < 2) y = 2;
        t.style.left = x + 'px';
        t.style.top = y + 'px';
      },
      hide() { t.hidden = true; },
      bind(node, lines) {
        const on = (ev) => api.show(ev, lines());
        node.addEventListener('pointerenter', on);
        node.addEventListener('pointermove', on);
        node.addEventListener('pointerdown', on);
        node.addEventListener('pointerleave', api.hide);
      },
    };
    return api;
  }
  function measurer(host) {
    const s = h('span', 'ar-measure');
    host.appendChild(s);
    return { w(text) { s.textContent = text; return s.getBoundingClientRect().width; }, done() { s.remove(); } };
  }
  // white or near-black for a label set inside a colored fill, by the fill's luminance
  function inkOn(node) {
    const m = getComputedStyle(node).backgroundColor.match(/[\d.]+/g);
    if (!m || m.length < 3) return '';
    const L = (0.2126 * m[0] + 0.7152 * m[1] + 0.0722 * m[2]) / 255;
    return L > 0.58 ? '#1a1a1a' : '#ffffff';
  }

  /* ------------------------------------------------------------------ calcs (readers can open each in Sources) */
  dash.calc('growth', {
    inputs: ['revenue'],
    title: '전년 대비 매출 증가율',
    description: '그해 매출을 전년 매출로 나누고 1을 뺀 값을 퍼센트로 반올림.',
    fn: (revenue) => revenue.slice(1).map((row, i) => ({ year: row.year, pct: Math.round((row.usd_100m / revenue[i].usd_100m - 1) * 100) })),
  });
  dash.calc('raised_total', {
    inputs: ['rounds'],
    title: '누적 조달액',
    description: '시드부터 Series H까지 아홉 라운드의 조달액 합계(억 달러, 반올림).',
    fn: (rounds) => Math.round(rounds.reduce((sum, row) => sum + row.amount, 0)),
  });
  dash.calc('valuation_multiple', {
    inputs: ['rounds'],
    title: '시드 이후 기업가치 배수',
    description: 'Series H의 투자 후 기업가치를 시드 때의 추정 기업가치로 나눈 값, 백 단위 반올림.',
    fn: (rounds) => Math.round(rounds[rounds.length - 1].post / rounds[0].post / 100) * 100,
  });
  dash.calc('dilution', {
    inputs: ['rounds'],
    title: '라운드별 희석률',
    description: '조달액을 투자 후 기업가치로 나눈 값(%, 소수 첫째 자리).',
    fn: (rounds) => rounds.map((row) => ({ round: row.round, pct: Math.round((row.amount / row.post) * 1000) / 10 })),
  });
  dash.calc('multiples', {
    inputs: ['multiples_in'],
    title: '매출 대비 몸값 배수',
    description: '기업가치와 매출이 모두 있으면 나눠서 계산하고(소수 첫째 자리), 없으면 보도된 배수를 그대로 씀.',
    fn: (multiples_in) => multiples_in.map((row) => {
      const m = row.ev != null && row.revenue ? Math.round((row.ev / row.revenue) * 10) / 10 : null;
      return { key: row.key, entity: row.entity, basis: row.basis, group: row.group, low: m != null ? m : row.reported_low, high: m != null ? m : row.reported_high };
    }),
  });
  dash.calc('ordered_share', {
    inputs: ['contract_totals'],
    title: '한도 대비 발주 비율',
    description: '발주 합계를 한도 합계로 나눈 값(%, 소수 첫째 자리).',
    fn: (contract_totals) => contract_totals.map((row) => ({ key: row.key, pct: Math.round((row.ordered / row.ceilings) * 1000) / 10 })),
  });
  dash.calc('contract_pct', {
    inputs: ['contracts'],
    title: '계약별 집행 비율',
    description: '집행액을 한도로 나눈 값(%, 소수 첫째 자리). 집행액이 공개되지 않은 계약은 비워 둠.',
    fn: (contracts) => contracts.map((row) => ({ contract: row.contract, pct: row.obligated == null ? null : Math.round((row.obligated / row.ceiling) * 1000) / 10 })),
  });
  dash.calc('order_mix_full', {
    inputs: ['order_mix'],
    title: '누적 발주 비중(나머지 포함)',
    description: '보도된 두 비중에, 100%에서 둘을 뺀 나머지를 한 줄 더한 것.',
    fn: (order_mix) => order_mix.map((row) => ({ part: row.part, share: row.share })).concat([{ part: '그 밖의 계약', share: 100 - order_mix.reduce((sum, row) => sum + row.share, 0) }]),
  });
  dash.calc('budget_share', {
    inputs: ['budget'],
    title: '요청액 가운데 조정법 몫',
    description: '새 예산조정법이 필요한 금액을 요청 전체로 나눈 값(%, 소수 첫째 자리).',
    fn: (budget) => budget.map((row) => ({ key: row.key, total: row.base + row.reconciliation, recon_pct: Math.round((row.reconciliation / (row.base + row.reconciliation)) * 1000) / 10 })),
  });
  dash.calc('recon_share', {
    inputs: ['budget_progress'],
    title: '조정법 요청 가운데 결의안 반영 비율',
    description: '의회 예산 결의안에 담긴 금액을 요청액으로 나눈 값(%, 소수 첫째 자리).',
    fn: (budget_progress) => budget_progress.map((row) => ({ key: row.key, pct: Math.round((row.in_resolution / row.requested) * 1000) / 10 })),
  });

  /* ------------------------------------------------------------------ small drawings: one value, a source list, a table body */
  dash.draw('v', (el) => {
    const d = dash.data(el.dataset.source);
    if (d.status === 'loading') { el.classList.add('dash-skeleton'); return; }
    el.classList.remove('dash-skeleton');
    let val = null;
    if (d.status === 'ok') {
      if (!el.dataset.field) val = Array.isArray(d.data) ? null : d.data;
      else {
        const row = pick(d.data, el.dataset.where, el.dataset.row);
        val = row ? row[el.dataset.field] : null;
      }
    }
    el.textContent = fmtBy(el.dataset.fmt, val);
  });

  dash.draw('src', (el) => {
    const ids = (el.dataset.source || '').split(/\s+/).filter(Boolean);
    const res = ids.map((id) => dash.data(id));
    if (res.some((r) => r.status === 'loading')) return;
    const seen = new Map();
    res.forEach((r) => {
      if (r.status === 'ok' && Array.isArray(r.data)) r.data.forEach((row) => { if (row.source && !seen.has(row.source)) seen.set(row.source, row.url); });
    });
    if (!seen.size) { el.textContent = ''; return; }
    const nodes = [];
    Array.from(seen).forEach(([name, url], i) => {
      if (i) nodes.push(document.createTextNode(', '));
      nodes.push(link(name, url));
    });
    el.replaceChildren(...nodes);
  });

  const CHIP = { '수주': 'ok', '공동 수주': 'part', '진행 중': 'wait', '탈락': 'bad', '무산': 'bad' };
  const SVG_NS = 'http://www.w3.org/2000/svg';
  // check, half-filled ring, clock, cross: 12px line icons that take the chip's status color
  function chipIcon(kind) {
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('class', 'ar-chip-icon');
    svg.setAttribute('viewBox', '0 0 12 12');
    svg.setAttribute('aria-hidden', 'true');
    const add = (tag, attrs) => {
      const n = document.createElementNS(SVG_NS, tag);
      Object.keys(attrs).forEach((k) => n.setAttribute(k, attrs[k]));
      svg.appendChild(n);
    };
    const line = (w) => ({ fill: 'none', stroke: 'currentColor', 'stroke-width': w, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
    if (kind === 'ok') add('path', Object.assign({ d: 'M2 6.5 5 9.5 10 3' }, line(1.8)));
    else if (kind === 'part') {
      add('circle', Object.assign({ cx: 6, cy: 6, r: 4.2 }, line(1.8)));
      add('path', { d: 'M6 1.8a4.2 4.2 0 0 0 0 8.4z', fill: 'currentColor' });
    } else if (kind === 'wait') {
      add('circle', Object.assign({ cx: 6, cy: 6, r: 4.6 }, line(1.5)));
      add('path', Object.assign({ d: 'M6 3.3V6l1.9 1.4' }, line(1.5)));
    } else add('path', Object.assign({ d: 'M2.5 2.5l7 7M9.5 2.5l-7 7' }, line(1.8)));
    return svg;
  }
  dash.draw('rows', (tb) => {
    const table = tb.closest('table');
    if (!table) return;
    const ths = Array.from(table.querySelectorAll('thead th'));
    const base = dash.data(table.dataset.source);
    const extra = {};
    ths.forEach((th) => { if (th.dataset.source) extra[th.dataset.source] = dash.data(th.dataset.source); });
    if (base.status !== 'ok' || !Array.isArray(base.data)) { tb.replaceChildren(); return; }
    const keys = (table.dataset.rowKey || '').split(',').filter(Boolean);
    const keyOf = (r) => keys.map((k) => String(r[k])).join('\u0001');
    const trs = base.data.map((r) => {
      const tr = h('tr');
      tr.dataset.key = keys.map((k) => encodeURIComponent(String(r[k]))).join(',');
      ths.forEach((th) => {
        const kind = th.dataset.kind || '';
        let v = r[th.dataset.field];
        if (th.dataset.source) {
          const x = extra[th.dataset.source];
          const hit = x && x.status === 'ok' && Array.isArray(x.data) ? x.data.find((c) => keyOf(c) === keyOf(r)) : null;
          v = hit ? hit[th.dataset.field] : null;
        }
        const td = h('td', (th.classList.contains('ar-th-num') ? 'ar-td-num ' : '') + (kind === 'key' ? 'ar-td-key ' : '') + (kind === 'nowrap' ? 'ar-td-nowrap' : '') + (kind === 'link' ? 'ar-td-link' : ''));
        if (kind === 'link') td.appendChild(link(v == null ? '' : String(v), r.url));
        else if (kind === 'chip' && CHIP[v]) {
          const chip = h('span', 'ar-chip ar-chip--' + CHIP[v]);
          chip.append(chipIcon(CHIP[v]), h('span', '', String(v)));
          td.appendChild(chip);
        } else if (kind === 'key' && table.hasAttribute('data-faces')) {
          // a portrait beside the name; a person without one gets their initials, so names stay on one line down the table
          const face = h(r.photo ? 'img' : 'span', 'ar-face', r.photo ? undefined : String(v).split(' ').map((p) => p[0]).join(''));
          if (r.photo) { face.src = r.photo; face.alt = ''; face.width = face.height = 48; } else face.setAttribute('aria-hidden', 'true');
          const who = h('span', 'ar-who');
          who.append(face, h('span', '', String(v)));
          td.appendChild(who);
        } else td.textContent = fmtBy(th.dataset.fmt, v);
        tr.appendChild(td);
      });
      return tr;
    });
    tb.replaceChildren(...trs);
  });

  /* ------------------------------------------------------------------ chart builders */
  // ranked or grouped horizontal bars, built from HTML so names wrap and the bar drops under its name when the card is narrow
  function bars(el, rows, o) {
    const wrap = h('div', 'ar-bars' + (el.clientWidth < 460 ? ' ar-bars--stack' : '') + (firstPlay(el) ? ' ar-play' : ''));
    el.replaceChildren(wrap);
    const tip = tooltip(wrap);
    const max = o.max || Math.max(...rows.map((r) => o.value(r) || 0));
    rows.forEach((r) => {
      const label = o.name(r);
      const row = h('div', 'ar-bar-row' + (o.emph && o.emph(r) ? ' ar-bar-row--emph' : '') + (label === '' ? ' ar-bar-row--cont' : ''));
      const name = h('div', 'ar-bar-name', label);
      const sub = o.sub ? o.sub(r) : '';
      if (sub) name.appendChild(h('span', 'ar-bar-sub', sub));
      const track = h('div', 'ar-bar-track');
      const hi = o.value(r) || 0;
      const lo = o.low ? o.low(r) || 0 : 0;
      const top = o.upTo ? Math.max(hi, o.upTo(r) || 0) : hi;
      const bar = h('div', 'ar-bar' + (o.soft && o.soft(r) ? ' ar-bar--soft' : '') + (lo > 0 ? ' ar-bar--range' : '') + (top > hi ? ' ar-bar--cut' : ''));
      bar.style.background = o.color(r);
      bar.style.setProperty('--p0', String(lo / max));
      bar.style.setProperty('--p', String(hi / max));
      track.appendChild(bar);
      if (top > hi) {
        const ext = h('div', 'ar-bar-ext');
        ext.style.background = o.color(r);
        ext.style.setProperty('--pe', String((top - hi) / max));
        track.appendChild(ext);
      }
      track.appendChild(h('span', 'ar-bar-val', o.label(r)));
      row.append(name, track);
      wrap.appendChild(row);
      if (o.tip) tip.bind(row, () => o.tip(r));
    });
    const widest = Math.max(0, ...Array.from(wrap.querySelectorAll('.ar-bar-val')).map((v) => v.getBoundingClientRect().width));
    wrap.style.setProperty('--lab', Math.ceil(widest) + 10 + 'px');
    const ms = measurer(wrap);
    const nameW = Math.max(0, ...rows.map((r) => Math.max(ms.w(o.name(r) || ''), ms.w((o.sub && o.sub(r)) || ''))));
    ms.done();
    wrap.style.setProperty('--namew', Math.ceil(nameW) + 6 + 'px');
  }

  // one ratio per named row, each against its own limit
  function meters(el, rows, o) {
    const wrap = h('div', 'ar-meters' + (o.cols ? ' ar-meters--cols' : '') + (firstPlay(el) ? ' ar-play' : ''));
    el.replaceChildren(wrap);
    const tip = tooltip(wrap);
    rows.forEach((r, i) => {
      const row = h('div', 'ar-meter-row' + (o.big && o.big(r, i) ? ' ar-meter--big' : ''));
      const head = h('div', 'ar-meter-head');
      head.append(h('span', 'ar-meter-name', o.name(r)), h('span', 'ar-meter-fig', o.figure(r)));
      const track = h('div', 'ar-meter-track');
      const p = o.pct(r);
      if (p == null) track.classList.add('ar-meter-track--na');
      else {
        track.style.color = col(0);
        const fill = h('div', 'ar-meter-fill');
        fill.style.width = Math.max(0, Math.min(100, p)) + '%';
        fill.style.background = col(0);
        track.appendChild(fill);
      }
      row.append(head, track);
      const sub = o.sub ? o.sub(r) : '';
      if (sub) row.appendChild(h('div', 'ar-meter-sub', sub));
      wrap.appendChild(row);
      if (o.tip) tip.bind(row, () => o.tip(r));
    });
  }

  // a row of blocks: parts of one whole, or the series of one stacked bar
  function segBar(parts, tip) {
    const bar = h('div', 'ar-seg');
    parts.forEach((p) => {
      if (!(p.value > 0)) return;
      const b = h('div', 'ar-seg-part');
      b.style.flex = p.value + ' 1 0px';
      b.style.background = p.color;
      if (p.soft) b.style.opacity = '0.4';
      b.appendChild(h('span', 'ar-seg-label', p.label));
      bar.appendChild(b);
      if (tip && p.tip) tip.bind(b, () => p.tip);
    });
    return bar;
  }
  function fitSegLabels(root) {
    root.querySelectorAll('.ar-seg-part').forEach((b) => {
      const t = b.firstChild;
      t.style.color = inkOn(b);
      if (t.scrollWidth + 14 > b.clientWidth) t.hidden = true;
    });
  }
  function drawnLegend(items) {
    const ul = h('ul', 'ar-legend');
    items.forEach((it) => {
      const li = h('li', 'ar-legend-item');
      const sw = h('span', 'ar-sw');
      sw.style.background = it.color;
      li.append(sw, document.createTextNode(it.text));
      ul.appendChild(li);
    });
    return ul;
  }

  // columns over ordered categories (years, rounds): one series, value on the cap
  function columns(el, cats, o) {
    const W = Math.max(240, el.clientWidth);
    const H = (W < 480 ? 236 : 286) + (+el.dataset.grow || 0);
    const host = h('div', 'ar-svg-host');
    el.replaceChildren(host);
    const ms = measurer(host);
    const y = d3.scaleLinear().domain([0, d3.max(cats, (c) => c.v) || 1]).nice(4);
    const ticks = y.ticks(4);
    const mL = Math.ceil(Math.max(...ticks.map((t) => ms.w(o.tick(t))))) + 10;
    const mR = 8;
    const mT = 24;
    const mB = 26;
    y.range([H - mB, mT]);
    const x = d3.scaleBand().domain(cats.map((c, i) => i)).range([mL, W - mR]).paddingInner(0.2).paddingOuter(0.1);
    const bw = Math.min(24, x.bandwidth());
    const svg = d3.select(host).append('svg').attr('class', 'ar-svg' + (firstPlay(el) ? ' ar-play' : ''))
      .attr('width', W).attr('height', H).attr('viewBox', `0 0 ${W} ${H}`).attr('role', 'img').attr('aria-label', el.getAttribute('aria-label') || '');
    svg.append('g').selectAll('line').data(ticks).join('line').attr('class', (t) => (t === 0 ? 'ar-axis-line' : 'ar-grid-line'))
      .attr('x1', mL).attr('x2', W - mR).attr('y1', (t) => y(t)).attr('y2', (t) => y(t));
    svg.append('g').selectAll('text').data(ticks).join('text').attr('class', 'ar-tick').attr('x', mL - 6).attr('y', (t) => y(t)).attr('dy', '0.32em')
      .attr('text-anchor', 'end').text((t) => o.tick(t));
    const useShort = cats.some((c) => ms.w(c.label) > x.step() - 4);
    svg.append('g').selectAll('text').data(cats).join('text').attr('class', 'ar-tick').attr('x', (c, i) => x(i) + x.bandwidth() / 2).attr('y', H - mB + 17)
      .attr('text-anchor', 'middle').text((c) => (useShort ? (ms.w(c.short || c.label) > x.step() - 4 ? (c.short || c.label).replace(/^FY/, '') : c.short || c.label) : c.label));
    const y0 = y(0);
    cats.forEach((c, i) => {
      const bx = x(i) + (x.bandwidth() - bw) / 2;
      const top = Math.min(y(c.v), y0 - 1);
      const r = Math.min(4, bw / 2, y0 - top);
      svg.append('path').attr('class', 'ar-col' + (c.soft ? ' ar-col--soft' : ''))
        .attr('d', `M${bx},${y0}V${top + r}Q${bx},${top} ${bx + r},${top}H${bx + bw - r}Q${bx + bw},${top} ${bx + bw},${top + r}V${y0}Z`)
        .style('fill', c.color).style('transform-origin', `${bx}px ${y0}px`);
    });
    const labels = cats.map((c) => o.label(c.v));
    const allFit = labels.every((t) => ms.w(t) <= x.step() - 2);
    const maxV = d3.max(cats, (c) => c.v);
    cats.forEach((c, i) => {
      if (!allFit && (ms.w(labels[i]) > x.step() - 2 || c.v < maxV * 0.08)) return;
      const cx = x(i) + x.bandwidth() / 2;
      const half = ms.w(labels[i]) / 2;
      const tx = Math.max(mL + half, Math.min(W - 2 - half, cx));
      svg.append('text').attr('class', 'ar-vlabel').attr('x', tx).attr('y', Math.min(y(c.v), y0 - 1) - 6).attr('text-anchor', 'middle').text(labels[i]);
    });
    ms.done();
    const tip = tooltip(host);
    cats.forEach((c, i) => {
      const hit = svg.append('rect').attr('class', 'ar-hit').attr('x', x(i) - x.step() * 0.1).attr('y', 0).attr('width', x.step()).attr('height', H - mB).node();
      tip.bind(hit, () => c.tip);
    });
  }

  // a line over time, drawn point to point; linear or log
  function timeLine(el, pts, o) {
    const W = Math.max(240, el.clientWidth);
    const H = (W < 480 ? 244 : 294) + (+el.dataset.grow || 0);
    const host = h('div', 'ar-svg-host');
    el.replaceChildren(host);
    const ms = measurer(host);
    const y = o.log ? d3.scaleLog().domain(o.domain) : d3.scaleLinear().domain([0, d3.max(pts, (p) => p.v)]).nice(4);
    const ticks = o.ticks || y.ticks(4);
    const mL = Math.ceil(Math.max(...ticks.map((t) => ms.w(o.tick(t))))) + 10;
    const mR = 14;
    const mT = 26;
    const mB = 26;
    y.range([H - mB, mT]);
    const t0 = +pts[0].t;
    const t1 = +pts[pts.length - 1].t;
    const idx = o.labelIdx(W);
    // the first label goes under the line where there is room below its point; where there is none, room is kept for it on the left, if the card can spare it
    const w0 = idx.includes(0) ? ms.w(o.label(pts[0])) : 0;
    const roomBelow = y(pts[0].v) + 20 <= H - mB - 2;
    const padL = w0 && !roomBelow && w0 + 18 <= (W - mL - mR) * 0.22 ? w0 + 18 : 12;
    const x = d3.scaleUtc().domain([new Date(t0), new Date(t1)]).range([mL + padL, W - mR - 12]);
    const color = col(0);
    const svg = d3.select(host).append('svg').attr('class', 'ar-svg' + (firstPlay(el) ? ' ar-play' : ''))
      .attr('width', W).attr('height', H).attr('viewBox', `0 0 ${W} ${H}`).attr('role', 'img').attr('aria-label', el.getAttribute('aria-label') || '');
    svg.append('g').selectAll('line').data(ticks).join('line').attr('class', 'ar-grid-line')
      .attr('x1', mL).attr('x2', W - mR).attr('y1', (t) => y(t)).attr('y2', (t) => y(t));
    svg.append('line').attr('class', 'ar-axis-line').attr('x1', mL).attr('x2', W - mR).attr('y1', H - mB).attr('y2', H - mB);
    svg.append('g').selectAll('text').data(ticks).join('text').attr('class', 'ar-tick').attr('x', mL - 6).attr('y', (t) => y(t)).attr('dy', '0.32em')
      .attr('text-anchor', 'end').text((t) => o.tick(t));
    let years = d3.utcYear.range(d3.utcYear.ceil(new Date(t0)), new Date(t1 + 1));
    const every = years.length > 1 ? Math.ceil((ms.w('2026') + 10) / (x(years[1]) - x(years[0]))) : 1;
    years = years.filter((d, i) => i % Math.max(1, every) === 0);
    svg.append('g').selectAll('text').data(years).join('text').attr('class', 'ar-tick').attr('x', (d) => x(d)).attr('y', H - mB + 17)
      .attr('text-anchor', 'middle').text((d) => d.getUTCFullYear());
    if (o.area) {
      svg.append('path').attr('class', 'ar-area').style('fill', color)
        .attr('d', d3.area().x((p) => x(p.t)).y0(y(y.domain()[0])).y1((p) => y(p.v))(pts));
    }
    svg.append('path').attr('class', 'ar-line').style('stroke', color).attr('d', d3.line().x((p) => x(p.t)).y((p) => y(p.v))(pts));
    svg.append('g').selectAll('circle').data(pts).join('circle').attr('class', 'ar-pt').attr('r', 4.5).attr('cx', (p) => x(p.t)).attr('cy', (p) => y(p.v)).style('fill', color);
    // each label takes the first spot around its point that is inside the plot and clear of the line, the other points and the labels already placed
    const P = pts.map((p) => ({ x: x(p.t), y: y(p.v) }));
    const placed = [];
    const hits = (bx) => placed.some((p) => bx.l < p.r + 6 && p.l < bx.r + 6 && bx.t < p.b + 4 && p.t < bx.b + 4);
    const inside = (bx) => bx.l >= mL - 1 && bx.r <= W - 1 && bx.t >= 1 && bx.b <= H - mB - 2;
    const onLine = (bx) => P.some((a, k) => {
      const b = P[k + 1];
      if (!b) return false;
      const n = Math.max(2, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 2));
      for (let q = 0; q <= n; q += 1) {
        const qx = a.x + ((b.x - a.x) * q) / n;
        const qy = a.y + ((b.y - a.y) * q) / n;
        if (qx > bx.l - 3 && qx < bx.r + 3 && qy > bx.t - 3 && qy < bx.b + 3) return true;
      }
      return false;
    });
    const onPoint = (bx, self) => P.some((q, k) => k !== self && q.x > bx.l - 7 && q.x < bx.r + 7 && q.y > bx.t - 7 && q.y < bx.b + 7);
    const spots = (i, w) => {
      const px = P[i].x;
      const py = P[i].y;
      const list = [['end', px - 7, py - 8], ['middle', px, py - 10], ['start', px + 7, py - 8], ['start', px + 8, py + 17], ['middle', px, py + 21], ['end', px - 8, py + 17], ['start', px + 10, py + 4], ['end', px - 10, py + 4]];
      if (i === 0) list.unshift(['start', px + 8, py + 17], ['end', px - 10, py + 4]);
      return list.map(([anchor, tx, ty]) => {
        const l = anchor === 'end' ? tx - w : anchor === 'start' ? tx : tx - w / 2;
        return { anchor, tx, ty, l, r: l + w, t: ty - 11, b: ty + 3 };
      });
    };
    const last = pts.length - 1;
    // the last and the first value are placed before the rest, which give way to them
    const order = [last, 0].concat(d3.range(last - 1, 0, -1)).filter((i, k, all) => idx.includes(i) && all.indexOf(i) === k);
    order.forEach((i) => {
      const text = o.label(pts[i]);
      const w = ms.w(text) * (i === last ? 1.12 : 1);
      const bx = spots(i, w).find((c) => inside(c) && !hits(c) && !onLine(c) && !onPoint(c, i));
      if (!bx) return;
      placed.push(bx);
      svg.append('text').attr('class', 'ar-vlabel' + (i === last ? ' ar-vlabel--strong' : '')).attr('x', bx.tx).attr('y', bx.ty).attr('text-anchor', bx.anchor).text(text);
    });
    ms.done();
    const cross = svg.append('line').attr('class', 'ar-cross').attr('y1', mT).attr('y2', H - mB).style('display', 'none');
    const tip = tooltip(host);
    const move = (ev) => {
      const mx = d3.pointer(ev, svg.node())[0];
      let best = pts[0];
      pts.forEach((p) => { if (Math.abs(x(p.t) - mx) < Math.abs(x(best.t) - mx)) best = p; });
      cross.style('display', null).attr('x1', x(best.t)).attr('x2', x(best.t));
      tip.show(ev, o.tip(best));
    };
    svg.append('rect').attr('class', 'ar-hit').attr('x', 0).attr('y', 0).attr('width', W).attr('height', H - mB)
      .on('pointerenter', move).on('pointermove', move).on('pointerdown', move)
      .on('pointerleave', () => { cross.style('display', 'none'); tip.hide(); });
  }

  const utc = (s) => new Date(s + 'T00:00:00Z');

  /* ------------------------------------------------------------------ 1. company */
  dash.draw('c-headcount', (el) => {
    const D = load(el, ['headcount']);
    if (!D) return;
    const pts = D.headcount.map((r) => ({ t: utc(r.date), v: +r.employees, row: r }));
    timeLine(el, pts, {
      area: true,
      tick: (v) => F0.format(v),
      label: (p) => F0.format(p.v) + '명',
      labelIdx: (W) => (W < 420 ? [0, 2, 5] : [0, 1, 2, 3, 5]),
      tip: (p) => [['ar-tip-v', F0.format(p.v) + '명'], ['ar-tip-l', p.row.label], ['ar-tip-l', p.row.source]],
    });
  });

  dash.draw('c-milestones', (el) => {
    const d = dash.data('milestones');
    if (d.status !== 'ok') { el.replaceChildren(); return; }
    el.replaceChildren(...d.data.map((r) => {
      const li = h('li', 'ar-year');
      li.append(h('span', 'ar-year-no', String(r.year)), h('span', 'ar-year-text', r.event));
      return li;
    }));
  });

  /* ------------------------------------------------------------------ 2. finance */
  dash.draw('c-revenue', (el) => {
    const D = load(el, ['revenue', 'growth']);
    if (!D) return;
    const names = legendOf(el);
    const cats = D.revenue.map((r) => {
      const g = D.growth.find((x) => x.year === r.year);
      const k = Math.max(0, names.indexOf(r.status));
      return {
        label: String(r.year), short: String(r.year).slice(2), v: +r.usd_100m,
        color: k === 1 ? MUTED : col(0), soft: k === 2,
        tip: [['ar-tip-v', eok(r.usd_100m) + ' 달러'], ['ar-tip-l', r.label + (g ? ', 전년 대비 +' + g.pct + '%' : '')], ['ar-tip-l', r.status + ', ' + r.basis], ['ar-tip-l', r.source]],
      };
    });
    columns(el, cats, { tick: (v) => (v === 0 ? '0' : eok(v)), label: (v) => eok(v) });
  });

  dash.draw('c-pnl', (el) => {
    const D = load(el, ['pnl']);
    if (!D) return;
    const periods = Array.from(new Set(D.pnl.map((r) => r.period)));
    let last = '';
    bars(el, D.pnl, {
      name: (r) => { const n = r.metric === last ? '' : r.metric; last = r.metric; return n; },
      value: (r) => Math.abs(+r.value),
      label: (r) => eok(r.value),
      color: (r) => (periods.indexOf(r.period) === 0 ? MUTED : col(0)),
      tip: (r) => [['ar-tip-v', eok(r.value) + ' 달러'], ['ar-tip-l', r.metric + ', ' + r.period], ['ar-tip-l', r.basis], ['ar-tip-l', r.source]],
    });
  });

  dash.draw('c-capex', (el) => {
    const D = load(el, ['capex']);
    if (!D) return;
    const names = legendOf(el);
    const wrap = h('div', 'ar-stacks' + (firstPlay(el) ? ' ar-play' : ''));
    el.replaceChildren(wrap);
    const tip = tooltip(wrap);
    const total = (r) => (+r.own || 0) + (+r.incentive || 0) + (+r.linked_contract || 0);
    const max = Math.max(...D.capex.map(total));
    D.capex.forEach((r) => {
      const row = h('div', 'ar-stack-row');
      row.appendChild(h('div', 'ar-stack-name', r.facility));
      const line = h('div', 'ar-stack-line');
      const parts = [['own', 0], ['incentive', 1], ['linked_contract', 2]].map(([k, i]) => ({
        value: +r[k] || 0, color: col(i), label: eok(r[k]),
        tip: [['ar-tip-v', eok(r[k]) + ' 달러'], ['ar-tip-l', names[i] || ''], ['ar-tip-l', r.facility]],
      }));
      const bar = segBar(parts, tip);
      bar.style.setProperty('--p', String(total(r) / max));
      line.append(bar, h('span', 'ar-stack-end', eok(total(r))));
      row.append(line, h('div', 'ar-stack-sub', r.detail));
      wrap.appendChild(row);
    });
    const widest = Math.max(0, ...Array.from(wrap.querySelectorAll('.ar-stack-end')).map((v) => v.getBoundingClientRect().width));
    wrap.querySelectorAll('.ar-stack-line').forEach((l) => l.style.setProperty('--lab', Math.ceil(widest) + 10 + 'px'));
    fitSegLabels(wrap);
  });

  /* ------------------------------------------------------------------ 3. valuation */
  dash.draw('c-valuation', (el) => {
    const D = load(el, ['rounds']);
    if (!D) return;
    const pts = D.rounds.map((r) => ({ t: utc(r.date), v: +r.post, row: r }));
    timeLine(el, pts, {
      log: true, domain: [0.3, 2000], ticks: [1, 10, 100, 1000],
      tick: (v) => eok(v),
      label: (p) => p.row.short + ' ' + eok(p.v),
      labelIdx: (W) => (W < 420 ? [0, 5, 7, 8] : [0, 2, 3, 4, 5, 6, 7, 8]),
      tip: (p) => [['ar-tip-v', eok(p.v) + ' 달러'], ['ar-tip-l', p.row.round + ', ' + p.row.when], ['ar-tip-l', p.row.lead], ['ar-tip-l', p.row.status + ', ' + p.row.source]],
    });
  });

  dash.draw('c-signals', (el) => {
    const D = load(el, ['value_signals']);
    if (!D) return;
    const names = legendOf(el);
    bars(el, D.value_signals, {
      max: 1200,
      name: (r) => r.label,
      sub: (r) => r.when,
      value: (r) => +r.low,
      upTo: (r) => +r.high,
      label: (r) => (r.low === r.high ? eok(r.high) : eok(r.low) + '~' + eok(r.high)),
      color: () => col(0),
      soft: (r) => r.kind !== '확정',
      emph: (r) => r.kind === '확정',
      tip: (r) => [['ar-tip-v', (r.low === r.high ? eok(r.high) : eok(r.low) + '~' + eok(r.high)) + ' 달러'], ['ar-tip-l', r.when + ', ' + r.label], ['ar-tip-l', r.kind === '확정' ? names[0] : names[1]], ['ar-tip-l', r.confirm], ['ar-tip-l', r.source]],
    });
  });

  dash.draw('c-funding', (el) => {
    const D = load(el, ['rounds']);
    if (!D) return;
    const cats = D.rounds.map((r) => ({
      label: r.short, short: r.short, v: +r.amount, color: col(0),
      tip: [['ar-tip-v', eok(r.amount) + ' 달러'], ['ar-tip-l', r.round + ', ' + r.when], ['ar-tip-l', r.lead], ['ar-tip-l', r.source]],
    }));
    columns(el, cats, { tick: (v) => (v === 0 ? '0' : eok(v)), label: (v) => eok(v) });
  });

  dash.draw('c-multiples', (el) => {
    const D = load(el, ['multiples', 'multiples_in']);
    if (!D) return;
    const txt = (r) => (r.low === r.high ? F1.format(r.high) : F1.format(r.low) + '~' + F1.format(r.high)) + '배';
    bars(el, D.multiples, {
      name: (r) => r.entity,
      sub: (r) => r.basis,
      value: (r) => +r.high,
      low: (r) => (r.low === r.high ? 0 : +r.low),
      label: txt,
      color: (r) => (r.group === 'Anduril' ? col(0) : MUTED),
      emph: (r) => r.group === 'Anduril',
      tip: (r) => {
        const src = D.multiples_in.find((x) => x.key === r.key) || {};
        return [['ar-tip-v', txt(r)], ['ar-tip-l', r.entity + ', ' + r.basis], ['ar-tip-l', src.ev != null ? eok(src.ev) + ' ÷ ' + eok(src.revenue) : ''], ['ar-tip-l', src.source]];
      },
    });
  });

  const whoBars = (id, field, unit) => (el) => {
    const D = load(el, [id]);
    if (!D) return;
    bars(el, D[id], {
      name: (r) => r.company,
      sub: (r) => r.when || '',
      value: (r) => +r[field],
      label: (r) => eok(r[field]),
      color: (r) => (r.who === 'Anduril' ? col(0) : MUTED),
      emph: (r) => r.who === 'Anduril',
      tip: (r) => [['ar-tip-v', eok(r[field]) + ' 달러'], ['ar-tip-l', r.company + (r.when ? ', ' + r.when : '')], ['ar-tip-l', r.kind || r.note || unit || ''], ['ar-tip-l', r.source]],
    });
  };
  dash.draw('c-mktcap', whoBars('market_caps', 'value'));
  dash.draw('c-defrev', whoBars('defense_revenue', 'revenue'));
  dash.draw('c-startups', whoBars('startup_values', 'value'));

  /* ------------------------------------------------------------------ 4. contracts */
  dash.draw('c-ordered', (el) => {
    const D = load(el, ['contract_totals', 'ordered_share']);
    if (!D) return;
    const pct = (r) => (D.ordered_share.find((x) => x.key === r.key) || {}).pct;
    meters(el, D.contract_totals, {
      big: (r, i) => i === 0,
      name: (r) => r.scope,
      figure: (r) => eok(r.ordered) + ' / ' + eok(r.ceilings) + ', ' + F1.format(pct(r)) + '%',
      pct,
      tip: (r) => [['ar-tip-v', F1.format(pct(r)) + '%'], ['ar-tip-l', r.scope], ['ar-tip-l', eok(r.ordered) + ' ÷ ' + eok(r.ceilings) + ' 달러'], ['ar-tip-l', r.source]],
    });
  });

  dash.draw('c-contracts', (el) => {
    const D = load(el, ['contracts', 'contract_pct']);
    if (!D) return;
    const pct = (r) => (D.contract_pct.find((x) => x.contract === r.contract) || {}).pct;
    meters(el, D.contracts, {
      cols: true,
      name: (r) => r.contract,
      figure: (r) => (r.obligated == null ? '집행 기록 없음 / ' + eok(r.ceiling) : eok(r.obligated) + ' / ' + eok(r.ceiling) + ', ' + F1.format(pct(r)) + '%'),
      pct: (r) => (r.obligated == null ? null : pct(r)),
      sub: (r) => r.signed + ', ' + r.detail,
      tip: (r) => [['ar-tip-v', r.obligated == null ? '집행 기록 없음' : F1.format(pct(r)) + '%'], ['ar-tip-l', r.contract + ', ' + r.signed], ['ar-tip-l', (r.obligated == null ? '집행 기록 없음' : eok(r.obligated)) + ' / ' + eok(r.ceiling) + ' 달러'], ['ar-tip-l', r.detail], ['ar-tip-l', r.source]],
    });
  });

  dash.draw('c-fedfy', (el) => {
    const D = load(el, ['fed_fy']);
    if (!D) return;
    const cats = D.fed_fy.map((r) => ({
      label: r.fy, short: r.short, v: +r.obligations, color: col(0),
      tip: [['ar-tip-v', eok(r.obligations) + ' 달러'], ['ar-tip-l', r.fy], ['ar-tip-l', r.source]],
    }));
    columns(el, cats, { tick: (v) => (v === 0 ? '0' : eok(v)), label: (v) => eok(v) });
  });

  dash.draw('c-agency', (el) => {
    const D = load(el, ['fed_agency']);
    if (!D) return;
    bars(el, D.fed_agency, {
      name: (r) => r.agency,
      sub: (r) => r.dept,
      value: (r) => +r.obligations,
      label: (r) => eok(r.obligations),
      color: () => col(0),
      tip: (r) => [['ar-tip-v', eok(r.obligations) + ' 달러'], ['ar-tip-l', r.agency + ', ' + r.dept], ['ar-tip-l', r.source]],
    });
  });

  dash.draw('c-mix', (el) => {
    const D = load(el, ['order_mix_full']);
    if (!D) return;
    const wrap = h('div', 'ar-seg-wrap' + (firstPlay(el) ? ' ar-play' : ''));
    el.replaceChildren(wrap);
    const tip = tooltip(wrap);
    const n = D.order_mix_full.length;
    const parts = D.order_mix_full.map((r, i) => ({
      value: +r.share, color: i === n - 1 ? MUTED : col(i), label: r.share + '%', name: r.part,
      tip: [['ar-tip-v', r.share + '%'], ['ar-tip-l', r.part]],
    }));
    wrap.append(segBar(parts, tip), drawnLegend(parts.map((p) => ({ color: p.color, text: p.name }))));
    fitSegLabels(wrap);
  });

  dash.draw('c-prices', (el) => {
    const D = load(el, ['unit_prices']);
    if (!D) return;
    const names = legendOf(el);
    const wrap = h('div', 'ar-ranges' + (firstPlay(el) ? ' ar-play' : ''));
    el.replaceChildren(wrap);
    const tip = tooltip(wrap);
    const x = d3.scaleLog().domain([10, 10000]).range([0, 100]);
    const span = (lo, hi) => (lo === hi ? man(hi) : man(lo) + '~' + man(hi));
    const mark = (lo, hi, color) => {
      const m = h('div', 'ar-range-mark');
      m.style.left = x(lo) + '%';
      m.style.width = Math.max(0, x(hi) - x(lo)) + '%';
      m.style.background = color;
      return m;
    };
    const grid = (strip) => [100, 1000].forEach((t) => { const g = h('div', 'ar-range-grid'); g.style.left = x(t) + '%'; strip.appendChild(g); });
    D.unit_prices.forEach((r) => {
      const row = h('div', 'ar-range-row');
      const head = h('div', 'ar-range-head');
      head.append(h('span', 'ar-range-name', r.product), document.createTextNode(' ' + span(r.low, r.high) + ' 달러  ↔  ' + r.legacy + ' ' + span(r.legacy_low, r.legacy_high) + ' 달러'));
      const strip = h('div', 'ar-range-strip');
      grid(strip);
      const lnk = h('div', 'ar-range-link');
      lnk.style.left = x(r.high) + '%';
      lnk.style.width = Math.max(0, x(r.legacy_low) - x(r.high)) + '%';
      strip.append(lnk, mark(r.low, r.high, col(0)), mark(r.legacy_low, r.legacy_high, MUTED));
      row.append(head, strip);
      wrap.appendChild(row);
      tip.bind(row, () => [['ar-tip-v', span(r.low, r.high) + ' 달러'], ['ar-tip-l', (names[0] || '') + ', ' + r.product], ['ar-tip-l', r.basis], ['ar-tip-v', span(r.legacy_low, r.legacy_high) + ' 달러'], ['ar-tip-l', (names[1] || '') + ', ' + r.legacy], ['ar-tip-l', r.source]]);
    });
    const axis = h('div', 'ar-range-axis');
    [10, 100, 1000, 10000].forEach((t, i, a) => {
      const k = h('span', 'ar-range-tick' + (i === 0 ? ' ar-range-tick--first' : i === a.length - 1 ? ' ar-range-tick--last' : ''), man(t));
      k.style.left = x(t) + '%';
      axis.appendChild(k);
    });
    wrap.appendChild(axis);
  });

  /* ------------------------------------------------------------------ 5. products */
  dash.draw('c-stages', (el) => {
    const D = load(el, ['products']);
    if (!D) return;
    const wrap = h('div', 'ar-stages');
    el.replaceChildren(wrap);
    const tip = tooltip(el);
    const groups = d3.group(D.products, (r) => r.domain);
    groups.forEach((rows, domain) => {
      const g = h('div', 'ar-stage-group');
      g.appendChild(h('div', 'ar-stage-domain', domain));
      rows.forEach((r) => {
        const row = h('div', 'ar-stage-row');
        const steps = h('span', 'ar-steps');
        for (let i = 1; i <= 4; i += 1) {
          const s = h('span', 'ar-step');
          if (i <= +r.stage) s.style.background = col(0);
          steps.appendChild(s);
        }
        steps.appendChild(h('span', 'ar-step-no', String(r.stage)));
        row.append(h('span', 'ar-stage-name', r.product), steps, h('span', 'ar-stage-status', r.status));
        g.appendChild(row);
        tip.bind(row, () => [['ar-tip-v', r.product], ['ar-tip-l', r.what], ['ar-tip-l', r.status], ['ar-tip-l', r.source]]);
      });
      wrap.appendChild(g);
    });
  });

  /* ------------------------------------------------------------------ 6. events of 2026 */
  const evState = new WeakMap();
  dash.draw('c-events', (el) => {
    const D = load(el, ['events2026']);
    if (!D) return;
    const kinds = legendOf(el);
    const colorOf = (r) => col(Math.max(0, kinds.indexOf(r.kind)));
    const st = evState.get(el) || { month: 0, scroll: 0 };
    evState.set(el, st);
    const rows = D.events2026.slice().sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
    const wrap = h('div', 'ar-events' + (firstPlay(el) ? ' ar-play' : ''));
    el.replaceChildren(wrap);
    const tip = tooltip(wrap);
    const strip = h('div', 'ar-strip');
    const list = h('div', 'ar-evlist');
    const firstOf = {};
    const headOf = {};
    for (let m = 1; m <= 12; m += 1) {
      const evs = rows.filter((r) => +r.month === m);
      const btn = h('button', 'ar-strip-col');
      btn.type = 'button';
      btn.setAttribute('aria-pressed', String(st.month === m));
      btn.setAttribute('aria-label', m + '월: ' + evs.length);
      const dots = h('span', 'ar-strip-dots');
      evs.forEach((r) => {
        const d = h('span', 'ar-dot' + (r.major ? ' ar-dot--major' : ''));
        d.style.background = colorOf(r);
        d.style.color = colorOf(r);
        dots.appendChild(d);
        tip.bind(d, () => [['ar-tip-v', r.text], ['ar-tip-l', r.day + ', ' + r.kind], ['ar-tip-l', r.source]]);
      });
      btn.append(dots, h('span', 'ar-strip-month', m + '월'));
      btn.addEventListener('click', () => {
        st.month = m;
        strip.querySelectorAll('.ar-strip-col').forEach((b, i) => b.setAttribute('aria-pressed', String(i + 1 === m)));
        if (firstOf[m]) list.scrollTop = firstOf[m].offsetTop - headOf[m].offsetHeight;
      });
      strip.appendChild(btn);
      if (evs.length) {
        headOf[m] = h('p', 'ar-ev-month', m + '월');
        list.appendChild(headOf[m]);
        evs.forEach((r, i) => {
          const it = h('div', 'ar-ev' + (r.major ? ' ar-ev--major' : ''));
          const d = h('span', 'ar-dot');
          d.style.background = colorOf(r);
          const tx = h('span', 'ar-ev-text', r.text + ' ');
          tx.appendChild(link(r.source, r.url, 'ar-ev-src'));
          it.append(h('span', 'ar-ev-day', r.day), d, tx);
          list.appendChild(it);
          if (i === 0) firstOf[m] = it;
        });
      }
    }
    wrap.append(strip, list);
    list.scrollTop = st.scroll;
    list.addEventListener('scroll', () => { st.scroll = list.scrollTop; });
  });

  /* ------------------------------------------------------------------ 8. risk */
  dash.draw('c-budget', (el) => {
    const D = load(el, ['budget', 'budget_share']);
    if (!D) return;
    const names = legendOf(el);
    const wrap = h('div', 'ar-stacks' + (firstPlay(el) ? ' ar-play' : ''));
    el.replaceChildren(wrap);
    const tip = tooltip(wrap);
    D.budget.forEach((r) => {
      const s = D.budget_share.find((x) => x.key === r.key) || {};
      const basePct = Math.round((100 - s.recon_pct) * 10) / 10;
      const row = h('div', 'ar-stack-row');
      row.appendChild(h('div', 'ar-stack-name', r.item));
      const line = h('div', 'ar-stack-line');
      const bar = segBar([
        { value: basePct, color: MUTED, label: F1.format(basePct) + '%', tip: [['ar-tip-v', eok(r.base) + ' 달러, ' + F1.format(basePct) + '%'], ['ar-tip-l', names[0] || ''], ['ar-tip-l', r.item]] },
        { value: s.recon_pct, color: col(0), label: F1.format(s.recon_pct) + '%', tip: [['ar-tip-v', eok(r.reconciliation) + ' 달러, ' + F1.format(s.recon_pct) + '%'], ['ar-tip-l', names[1] || ''], ['ar-tip-l', r.item]] },
      ], tip);
      line.append(bar, h('span', 'ar-stack-end', eok(s.total)));
      row.append(line, h('div', 'ar-stack-sub', eok(r.base) + ' + ' + eok(r.reconciliation) + ' 달러, ' + r.source));
      wrap.appendChild(row);
    });
    const widest = Math.max(0, ...Array.from(wrap.querySelectorAll('.ar-stack-end')).map((v) => v.getBoundingClientRect().width));
    wrap.querySelectorAll('.ar-stack-line').forEach((l) => l.style.setProperty('--lab', Math.ceil(widest) + 10 + 'px'));
    fitSegLabels(wrap);
  });

  dash.draw('c-recon', (el) => {
    const D = load(el, ['budget_progress', 'recon_share']);
    if (!D) return;
    const pct = (r) => (D.recon_share.find((x) => x.key === r.key) || {}).pct;
    meters(el, D.budget_progress, {
      big: () => true,
      name: (r) => r.item,
      figure: (r) => eok(r.in_resolution) + ' / ' + eok(r.requested) + ', ' + F1.format(pct(r)) + '%',
      pct,
      sub: (r) => r.asof,
      tip: (r) => [['ar-tip-v', F1.format(pct(r)) + '%'], ['ar-tip-l', eok(r.in_resolution) + ' ÷ ' + eok(r.requested) + ' 달러'], ['ar-tip-l', r.asof + ', ' + r.source]],
    });
  });

  /* ------------------------------------------------------------------ 9. international and Korea */
  dash.draw('c-intl', (el) => {
    const D = load(el, ['intl']);
    if (!D) return;
    const names = legendOf(el);
    const soft = (r) => /승인|합작/.test(r.stage);
    bars(el, D.intl.filter((r) => r.value != null), {
      name: (r) => r.country + ', ' + r.program,
      sub: (r) => r.stage,
      value: (r) => +r.value,
      label: (r) => eok(r.value),
      color: () => col(0),
      soft,
      tip: (r) => [['ar-tip-v', eok(r.value) + ' 달러'], ['ar-tip-l', r.country + ', ' + r.program], ['ar-tip-l', soft(r) ? names[1] : names[0]], ['ar-tip-l', r.status], ['ar-tip-l', r.source]],
    });
  });

  dash.draw('c-korea', (tb) => {
    const d = dash.data('korea');
    if (d.status !== 'ok') { tb.replaceChildren(); return; }
    tb.replaceChildren(...d.data.map((r) => {
      const tr = h('tr');
      tr.appendChild(h('td', 'ar-td-key ar-td-nowrap', r.partner));
      ['mou', 'agreement', 'contract', 'hardware', 'sale'].forEach((k) => {
        const td = h('td', 'ar-td-step');
        const dot = h('span', 'ar-cell-dot');
        if (r[k]) { dot.style.background = col(0); dot.style.boxShadow = 'none'; }
        td.append(dot, h('span', 'ar-cell-date', r[k] || ''));
        tr.appendChild(td);
      });
      tr.appendChild(h('td', '', r.status));
      return tr;
    }));
  });

  /* ------------------------------------------------------------------ section links keep their place in a copied link */
  document.querySelectorAll('.ar-nav-link').forEach((a) => {
    a.addEventListener('click', () => { dash.setLink((a.getAttribute('href') || '').replace('#', '')); });
  });

  /* ------------------------------------------------------------------ legend swatches (style only) */
  dash.onData(() => {
    document.querySelectorAll('.ar-sw[data-c]').forEach((s) => { s.style.background = col(+s.dataset.c); });
  });
})();
