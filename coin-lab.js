(() => {
  'use strict';

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  const REDS = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);
  const STYLES = [
    { key: 'careful', label: 'Careful', color: '#22d3ee' },
    { key: 'balanced', label: 'Balanced', color: '#ff5fb0' },
    { key: 'risky', label: 'Risky', color: '#ff9f1c' },
  ];
  const OVERALL = { key: 'all', label: 'All players', color: '#ffffff' };
  const BASELINE_COLOR = '#b8a8ff';
  const BUCKETS = [
    { label: '1 to 5 spins', max: 5 },
    { label: '6 to 10', max: 10 },
    { label: '11 to 25', max: 25 },
    { label: '26 to 50', max: 50 },
    { label: '51 to 100', max: 100 },
    { label: 'Over 100', max: Infinity },
  ];

  function msg(key, vars = {}) {
    const el = $('[data-msg="' + key + '"]');
    if (!el) return '';
    return el.textContent.trim().replace(/\{(\w+)\}/g, (_, k) => (vars[k] !== undefined ? vars[k] : ''));
  }

  function readNumber(id, min, max, fallback) {
    const el = $('#' + id);
    let value = Number(el.value);
    if (!Number.isFinite(value)) value = fallback;
    value = Math.min(max, Math.max(min, value));
    el.value = value;
    return value;
  }

  function readSettings() {
    const mix = [
      readNumber('mixCareful', 0, 100, 50),
      readNumber('mixBalanced', 0, 100, 30),
      readNumber('mixRisky', 0, 100, 20),
    ];
    let total = mix[0] + mix[1] + mix[2];
    if (total === 0) {
      mix[0] = 100;
      total = 100;
      $('#mixCareful').value = 100;
    }
    return {
      start: Math.floor(readNumber('start', 0, 1000, 5)),
      daily: Math.floor(readNumber('daily', 0, 1000, 2)),
      cost: Math.floor(readNumber('cost', 1, 100, 1)),
      payColor: readNumber('payColor', 0, 1000, 3),
      payNumber: readNumber('payNumber', 0, 10000, 40),
      players: Number($('#players').value),
      days: Number($('#days').value),
      spins: Math.floor(readNumber('spins', 1, 100, 10)),
      login: readNumber('login', 1, 100, 70) / 100,
      shares: mix.map((m) => m / total),
      seed: Math.floor(readNumber('seed', 0, 999999, 7)),
    };
  }

  function makeRng(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const median = (sorted) => {
    if (!sorted.length) return 0;
    const mid = Math.floor(sorted.length / 2);
    return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
  };

  async function simulate(cfg, onProgress) {
    const rng = makeRng(cfg.seed);
    const N = cfg.players;
    const D = cfg.days;

    const sizes = [Math.round(N * cfg.shares[0]), Math.round(N * cfg.shares[1])];
    sizes[1] = Math.min(sizes[1], N - sizes[0]);
    sizes.push(N - sizes[0] - sizes[1]);
    const bounds = [0, sizes[0], sizes[0] + sizes[1], N];

    const balances = new Int32Array(N * D);
    const firstDay = new Int16Array(N).fill(-1);
    const firstSpin = new Int32Array(N).fill(-1);
    const brokeNow = [new Uint32Array(D), new Uint32Array(D), new Uint32Array(D)];
    const bet = [0, 0, 0];
    const won = [0, 0, 0];

    const chunk = 400;
    for (let from = 0; from < N; from += chunk) {
      const to = Math.min(N, from + chunk);
      for (let i = from; i < to; i++) {
        const s = i < bounds[1] ? 0 : i < bounds[2] ? 1 : 2;
        let coins = cfg.start;
        let spinCount = 0;
        let first = -1;
        let firstAt = -1;
        let betSum = 0;
        let wonSum = 0;

        if (coins < cfg.cost) {
          first = 0;
          firstAt = 0;
        }

        for (let d = 0; d < D; d++) {
          const opens = d === 0 || rng() < cfg.login;
          if (opens) {
            if (d > 0) coins += cfg.daily;
            let played = 0;
            while (played < cfg.spins && coins >= cfg.cost) {
              const twoBets = s === 1 && coins >= 2 * cfg.cost;
              const stake = (twoBets ? 2 : 1) * cfg.cost;
              coins -= stake;
              betSum += stake;
              const n = Math.floor(rng() * 37);
              let win = 0;
              if (s === 0) {
                if (REDS.has(n)) win = cfg.payColor;
              } else if (s === 1) {
                if (REDS.has(n)) win += cfg.payColor;
                if (twoBets && n === Math.floor(rng() * 37)) win += cfg.payNumber;
              } else if (n === Math.floor(rng() * 37)) {
                win = cfg.payNumber;
              }
              coins += win;
              wonSum += win;
              spinCount += 1;
              played += 1;
              if (coins < cfg.cost && first < 0) {
                first = d;
                firstAt = spinCount;
              }
            }
          }
          balances[d * N + i] = coins;
          if (coins < cfg.cost) brokeNow[s][d] += 1;
        }

        firstDay[i] = first;
        firstSpin[i] = firstAt;
        bet[s] += betSum;
        won[s] += wonSum;
      }
      onProgress(to, N);
      await new Promise((resolve) => setTimeout(resolve, 0));
    }

    return summarise(cfg, { N, D, bounds, balances, firstDay, firstSpin, brokeNow, bet, won });
  }

  function summarise(cfg, raw) {
    const { N, D, bounds, balances, firstDay, firstSpin, brokeNow, bet, won } = raw;
    const groups = [
      { ...STYLES[0], from: bounds[0], to: bounds[1] },
      { ...STYLES[1], from: bounds[1], to: bounds[2] },
      { ...STYLES[2], from: bounds[2], to: bounds[3] },
      { ...OVERALL, from: 0, to: N },
    ];

    groups.forEach((g, gi) => {
      const size = g.to - g.from;
      g.size = size;
      g.ever = new Array(D).fill(0);
      g.now = new Array(D).fill(0);
      g.median = new Array(D).fill(0);

      const perDay = new Array(D).fill(0);
      const spinsFirst = [];
      for (let i = g.from; i < g.to; i++) {
        if (firstDay[i] >= 0) {
          perDay[firstDay[i]] += 1;
          spinsFirst.push(firstSpin[i]);
        }
      }
      let running = 0;
      for (let d = 0; d < D; d++) {
        running += perDay[d];
        g.ever[d] = size ? (running / size) * 100 : 0;
        const stuck = gi === 3 ? brokeNow[0][d] + brokeNow[1][d] + brokeNow[2][d] : brokeNow[gi][d];
        g.now[d] = size ? (stuck / size) * 100 : 0;
        const slice = Int32Array.from(balances.subarray(d * N + g.from, d * N + g.to)).sort();
        g.median[d] = median(slice);
      }

      spinsFirst.sort((a, b) => a - b);
      g.typicalFirstEmpty = spinsFirst.length ? median(spinsFirst) : null;
      g.spinsFirst = spinsFirst;
      g.bet = gi === 3 ? bet[0] + bet[1] + bet[2] : bet[gi];
      g.won = gi === 3 ? won[0] + won[1] + won[2] : won[gi];
      g.rtp = g.bet ? g.won / g.bet : 0;
    });

    const all = groups[3];
    const buckets = BUCKETS.map(() => 0);
    all.spinsFirst.forEach((spins) => {
      const idx = BUCKETS.findIndex((b) => spins <= b.max);
      buckets[idx] += 1;
    });
    const never = all.size - all.spinsFirst.length;

    return { cfg, groups, all, buckets, never, days: D };
  }

  function styleVerdict(ever) {
    if (ever < 35) return { key: 'styleGenerous', cls: '' };
    if (ever >= 90) return { key: 'styleTight', cls: 'tight' };
    return { key: 'styleHealthy', cls: 'healthy' };
  }

  function overallVerdict(res) {
    const last = res.days - 1;
    const ever = res.all.ever[last];
    const early = res.all.ever[0];
    if (res.all.now[last] >= 50 || (ever >= 90 && early >= 50)) return 'tight';
    if (ever < 35) return 'generous';
    return 'balanced';
  }

  const pct = (v) => Math.round(v) + '%';
  const coinsText = (v) => (Math.abs(v) >= 100 ? Math.round(v).toLocaleString('en-US') : String(Math.round(v * 10) / 10));

  let current = null;
  let baseline = null;

  function setDelta(id, now, before, unit, goodWhenUp) {
    const el = $(id);
    el.className = '';
    if (before === null || before === undefined) {
      el.textContent = '';
      return;
    }
    const diff = now - before;
    const rounded = unit === 'x' ? Math.round(diff * 100) / 100 : Math.round(diff);
    if (rounded === 0) {
      el.textContent = msg('deltaBaseline', { sign: '', value: '0', unit: unit === '%' ? ' pts' : unit === 'x' ? '' : '' });
      return;
    }
    el.textContent = msg('deltaBaseline', {
      sign: rounded > 0 ? '+' : '',
      value: unit === 'x' ? rounded.toFixed(2) : coinsText(rounded),
      unit: unit === '%' ? ' pts' : '',
    });
    el.className = (rounded > 0) === goodWhenUp ? 'up' : 'down';
  }

  function renderVerdict(res) {
    const last = res.days - 1;
    const kind = overallVerdict(res);
    const box = $('#verdict');
    box.className = 'verdict ' + (kind === 'generous' ? '' : kind);
    $('#verdict-chip').textContent = msg(kind + 'Chip');
    $('#verdict-title').textContent = msg(kind + 'Title');
    $('#verdict-text').textContent = msg(kind + 'Text', {
      ever: Math.round(res.all.ever[last]),
      early: Math.round(res.all.ever[0]),
      days: res.days,
      median: coinsText(res.all.median[last]),
    });
    $('#verdict-tip').textContent = msg(kind + 'Tip');

    const generous = [];
    const tight = [];
    res.groups.slice(0, 3).forEach((g) => {
      if (g.size / res.all.size < 0.05) return;
      const v = styleVerdict(g.ever[last]);
      if (v.key === 'styleGenerous') generous.push(g.label);
      if (v.key === 'styleTight') tight.push(g.label);
    });
    const join = (list) => list.join(' and ') + (list.length > 1 ? ' players' : ' players');
    let note = '';
    if (generous.length && tight.length) note = msg('noteBoth', { generous: join(generous), tight: join(tight) });
    else if (generous.length) note = msg('noteGenerous', { names: join(generous) });
    else if (tight.length) note = msg('noteTight', { names: join(tight) });
    $('#verdict-note').textContent = note;
  }

  function renderStats(res) {
    const last = res.days - 1;
    const a = res.all;
    $('#s-ever').textContent = pct(a.ever[last]);
    $('#s-ever-sub').textContent = msg('withinDays', { days: res.days });
    $('#s-median').textContent = coinsText(a.median[last]);
    $('#s-median-sub').textContent = msg('onDay', { days: res.days });
    $('#s-rtp').textContent = a.rtp.toFixed(2);

    const b = baseline;
    const bl = b ? b.days - 1 : 0;
    setDelta('#s-ever-delta', a.ever[last], b ? b.all.ever[bl] : null, '%', false);
    setDelta('#s-median-delta', a.median[last], b ? b.all.median[bl] : null, '', true);
    setDelta('#s-rtp-delta', a.rtp, b ? b.all.rtp : null, 'x', true);
  }

  function renderLegend(res) {
    const items = res.groups.filter((g) => g.size > 0).map((g) => '<span><i style="background:' + g.color + '"></i>' + g.label + '</span>');
    if (baseline) items.push('<span><i class="dashed"></i>Baseline, all players</span>');
    $$('.legend').forEach((el) => { el.innerHTML = items.join(''); });
  }

  function renderHisto(res) {
    const total = res.all.size || 1;
    const rows = BUCKETS.map((b, i) => ({ label: b.label, value: res.buckets[i], never: false }));
    rows.push({ label: msg('never'), value: res.never, never: true });
    const peak = Math.max(...rows.map((r) => r.value), 1);
    $('#histo').innerHTML = rows.map((r) => {
      const share = Math.round((r.value / total) * 100);
      return '<div class="bar' + (r.never ? ' never' : '') + '"><span class="bar-value">' + share + '%</span><span class="bar-fill" style="height:' + Math.max(1, (r.value / peak) * 100 * 0.78) + '%"></span><span class="bar-label">' + r.label + '</span></div>';
    }).join('');
  }

  function renderTable(res) {
    const last = res.days - 1;
    const rows = res.groups.map((g, gi) => {
      if (g.size === 0) return '';
      const verdict = styleVerdict(g.ever[last]);
      const label = gi === 3 ? 'All players' : g.label;
      const dot = gi === 3 ? '' : '<i class="swatch-dot" style="background:' + g.color + '"></i> ';
      return '<tr class="' + (gi === 3 ? 'total' : '') + '"><td>' + dot + label + '</td><td>' + pct((g.size / res.all.size) * 100) + '</td><td>' + pct(g.ever[last]) + '</td><td>' + coinsText(g.median[last]) + '</td><td>' + (g.typicalFirstEmpty === null ? '-' : Math.round(g.typicalFirstEmpty)) + '</td><td><span class="chip ' + verdict.cls + '">' + msg(verdict.key) + '</span></td></tr>';
    });
    $('#style-rows').innerHTML = rows.join('');
  }

  function renderOffer(res) {
    const threshold = 25;
    const curve = res.all.ever;
    const day = curve.findIndex((v) => v >= threshold);
    let text;
    if (day === -1) {
      text = msg('offerNever', { pct: threshold, days: res.days });
    } else if (day >= Math.min(7, res.days - 1) && day > 3) {
      text = msg('offerLate', { pct: threshold, day: day + 1 });
    } else {
      text = msg('offerFound', { day: day + 1, pct: Math.round(curve[day]) });
    }
    $('#offer-text').textContent = text;
  }

  function niceMax(value) {
    if (value <= 0) return 1;
    const power = Math.pow(10, Math.floor(Math.log10(value)));
    const scaled = value / power;
    const step = scaled <= 1 ? 1 : scaled <= 2 ? 2 : scaled <= 5 ? 5 : 10;
    return step * power;
  }

  function drawChart(canvas, series, opts) {
    const dpr = window.devicePixelRatio || 1;
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (!w || !h) return;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    const pad = { l: 46, r: 14, t: 12, b: 30 };
    const innerW = w - pad.l - pad.r;
    const innerH = h - pad.t - pad.b;
    const count = series[0].values.length;
    const peak = Math.max(...series.map((s) => Math.max(...s.values)), 0);
    const yMax = opts.yMax || niceMax(peak * 1.05);
    const xAt = (i) => pad.l + (count === 1 ? innerW / 2 : (i / (count - 1)) * innerW);
    const yAt = (v) => pad.t + innerH - (v / yMax) * innerH;

    ctx.font = '700 11px "Trebuchet MS", system-ui, sans-serif';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'right';
    for (let g = 0; g <= 4; g++) {
      const v = (yMax / 4) * g;
      const y = yAt(v);
      ctx.strokeStyle = 'rgba(255,255,255,0.12)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(pad.l, y);
      ctx.lineTo(w - pad.r, y);
      ctx.stroke();
      ctx.fillStyle = '#d9ccff';
      ctx.fillText(opts.format(v), pad.l - 8, y);
    }

    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    const every = count > 20 ? 5 : count > 10 ? 2 : 1;
    let lastLabel = -every;
    for (let i = 0; i < count; i++) {
      const regular = i % every === 0;
      const closing = i === count - 1 && i - lastLabel >= every;
      if (!regular && !closing) continue;
      ctx.fillStyle = '#d9ccff';
      ctx.fillText('Day ' + (i + 1), xAt(i), h - pad.b + 8);
      lastLabel = i;
    }

    series.forEach((s) => {
      ctx.save();
      ctx.strokeStyle = s.color;
      ctx.lineWidth = s.width || 2.5;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      if (s.dashed) ctx.setLineDash([7, 6]);
      ctx.beginPath();
      s.values.forEach((v, i) => {
        if (i === 0) ctx.moveTo(xAt(i), yAt(v));
        else ctx.lineTo(xAt(i), yAt(v));
      });
      ctx.stroke();
      ctx.restore();
    });

    canvas._chart = { series, xAt, yAt, pad, count, format: opts.format, w, h };
  }

  function bindTooltip(canvas) {
    const tip = canvas.parentElement.querySelector('.tip');
    const hide = () => { tip.hidden = true; };
    canvas.addEventListener('pointerleave', hide);
    canvas.addEventListener('pointermove', (e) => {
      const chart = canvas._chart;
      if (!chart) return;
      const box = canvas.getBoundingClientRect();
      const x = e.clientX - box.left;
      let best = 0;
      let bestDist = Infinity;
      for (let i = 0; i < chart.count; i++) {
        const dist = Math.abs(chart.xAt(i) - x);
        if (dist < bestDist) {
          bestDist = dist;
          best = i;
        }
      }
      const rows = chart.series.map((s) => '<div><span style="color:' + s.color + '">' + s.name + '</span><span>' + chart.format(s.values[best]) + '</span></div>').join('');
      tip.innerHTML = '<b>Day ' + (best + 1) + '</b>' + rows;
      tip.hidden = false;
      const px = chart.xAt(best);
      const room = chart.w - px - 24;
      tip.style.left = (room > tip.offsetWidth ? px + 14 : px - tip.offsetWidth - 14) + 'px';
      tip.style.top = chart.pad.t + 6 + 'px';
    });
  }

  function seriesFor(res, field) {
    const list = res.groups.filter((g) => g.size > 0).map((g) => ({
      name: g.label,
      color: g.color,
      values: g[field],
      width: g.key === 'all' ? 3.5 : 2,
    }));
    if (baseline && baseline.days === res.days) {
      list.push({ name: 'Baseline', color: BASELINE_COLOR, values: baseline.all[field], dashed: true, width: 3 });
    }
    return list;
  }

  let activeTab = 'ever';

  function renderCharts(res) {
    if (activeTab === 'ever') drawChart($('#chart-ever'), seriesFor(res, 'ever'), { yMax: 100, format: (v) => Math.round(v) + '%' });
    if (activeTab === 'balance') drawChart($('#chart-balance'), seriesFor(res, 'median'), { format: (v) => coinsText(v) });
  }

  $$('.tab').forEach((tab) => {
    tab.addEventListener('click', () => {
      activeTab = tab.dataset.tab;
      $$('.tab').forEach((t) => t.setAttribute('aria-selected', String(t === tab)));
      $$('.tab-panel').forEach((p) => { p.hidden = p.dataset.panel !== activeTab; });
      if (current) renderCharts(current);
    });
  });

  function render(res) {
    renderVerdict(res);
    renderStats(res);
    renderLegend(res);
    renderCharts(res);
    renderHisto(res);
    renderTable(res);
    renderOffer(res);
  }

  function updateRtp() {
    const color = readNumber('payColor', 0, 1000, 3);
    const number = readNumber('payNumber', 0, 10000, 40);
    const c = (18 / 37) * color * 100;
    const n = (number / 37) * 100;
    const setRtp = (id, value) => {
      const el = $(id);
      el.textContent = Math.round(value) + '%';
      el.className = value > 100 ? 'over' : value < 100 ? 'under' : '';
    };
    setRtp('#rtp-color', c);
    setRtp('#rtp-number', n);
  }

  function updateMixNote() {
    const m = [readNumber('mixCareful', 0, 100, 50), readNumber('mixBalanced', 0, 100, 30), readNumber('mixRisky', 0, 100, 20)];
    const total = m[0] + m[1] + m[2] || 1;
    $('#mix-note').textContent = msg('mixNote', {
      c: Math.round((m[0] / total) * 100),
      b: Math.round((m[1] / total) * 100),
      r: Math.round((m[2] / total) * 100),
    });
  }

  const runBtn = $('#run');
  async function run(scrollToResults) {
    if (runBtn.disabled) return;
    const cfg = readSettings();
    runBtn.disabled = true;
    $('#action-note').textContent = '';
    const started = performance.now();
    const fill = $('#run-fill');
    const label = $('#run-text');
    const result = await simulate(cfg, (done, total) => {
      if (performance.now() - started < 400) return;
      fill.style.width = (done / total) * 100 + '%';
      label.textContent = msg('progress', { pct: Math.round((done / total) * 100) });
    });
    current = result;
    render(result);
    fill.style.width = '0';
    label.textContent = runBtn.dataset.label;
    runBtn.disabled = false;
    if (scrollToResults === true && window.matchMedia('(max-width: 63.99rem)').matches) {
      $('#verdict').style.scrollMarginTop = '1rem';
      const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      $('#verdict').scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'start' });
    }
  }

  runBtn.addEventListener('click', () => run(true));

  $$('.preset').forEach((btn) => {
    btn.addEventListener('click', () => {
      $('#start').value = btn.dataset.start;
      $('#daily').value = btn.dataset.daily;
      $('#cost').value = btn.dataset.cost;
      $('#payColor').value = btn.dataset.payColor;
      $('#payNumber').value = btn.dataset.payNumber;
      $$('.preset').forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
      $('#custom-tag').hidden = true;
      updateRtp();
      run(true);
    });
  });

  ['start', 'daily', 'cost', 'payColor', 'payNumber'].forEach((id) => {
    $('#' + id).addEventListener('input', () => {
      $$('.preset').forEach((b) => b.setAttribute('aria-pressed', 'false'));
      $('#custom-tag').hidden = false;
      updateRtp();
    });
  });

  ['mixCareful', 'mixBalanced', 'mixRisky'].forEach((id) => $('#' + id).addEventListener('input', updateMixNote));

  $('#keep').addEventListener('click', () => {
    if (!current) return;
    baseline = current;
    $('#clear').disabled = false;
    $('#action-note').textContent = msg('kept');
    render(current);
  });

  $('#clear').addEventListener('click', () => {
    baseline = null;
    $('#clear').disabled = true;
    $('#action-note').textContent = msg('cleared');
    if (current) render(current);
  });

  $('#copy').addEventListener('click', async () => {
    if (!current) return;
    const cfg = current.cfg;
    const last = current.days - 1;
    const kind = overallVerdict(current);
    const text = msg('summary', {
      players: cfg.players.toLocaleString('en-US'),
      days: cfg.days,
      start: cfg.start,
      daily: cfg.daily,
      cost: cfg.cost,
      payColor: cfg.payColor,
      payNumber: cfg.payNumber,
      ever: Math.round(current.all.ever[last]),
      median: coinsText(current.all.median[last]),
      chip: msg(kind + 'Chip'),
    });
    try {
      await navigator.clipboard.writeText(text);
      $('#action-note').textContent = msg('copied');
    } catch (e) {
      $('#action-note').textContent = msg('copyFailed') + ' ' + text;
    }
  });

  let resizeTimer = 0;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => { if (current) renderCharts(current); }, 120);
  });

  $$('.chart').forEach(bindTooltip);
  updateRtp();
  updateMixNote();
  run(false);
})();
