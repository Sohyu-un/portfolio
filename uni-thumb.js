// Uni Survey results thumbnail for the homepage /02 card.
// All lookups are scoped to the .uni-thumb root; no global IDs.
(() => {
  const root = document.querySelector('.uni-thumb');
  if (!root) return;

  const $ = name => root.querySelector(`[data-ut="${name}"]`);
  const camera = $('camera'), app = $('app'), cursor = $('cursor');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Data: Q1, option order 1..5
  const DATA = [
    { label: "Don't know (1)", v: 35, c: 'var(--ut-c1)' },
    { label: 'Know a little (2)', v: 20, c: 'var(--ut-c2)' },
    { label: 'Neutral (3)', v: 10, c: 'var(--ut-c5)' },
    { label: 'Fairly familiar (4)', v: 15, c: 'var(--ut-c4)' },
    { label: 'Not at all (5)', v: 20, c: 'var(--ut-c3)' },
  ];
  const ROW = 38, MAXW = 9.4; // px per %
  const bars = $('bars');
  bars.innerHTML = DATA.map((d, i) => `<div class="ut-brow" data-i="${i}" style="top:${8 + i * ROW}px;--i:${i}"><span class="ut-bl">${d.label}</span><span class="ut-track"><span class="ut-fill" style="background:${d.c}"></span><span class="ut-bv">0%</span></span></div>`).join('');
  const rows = [...bars.children];
  const values = rows.map(r => r.querySelector('.ut-bv'));

  // Pie labels at slice midpoints (clockwise from 12 o'clock, same order as the conic layers)
  const pie = $('pie');
  pie.innerHTML = '<span class="ut-disc"></span>';
  [[35, 0], [20, 126], [15, 198], [20, 252], [10, 324]].forEach(([v, start], i) => {
    const mid = (start + v * 1.8) * Math.PI / 180, r = 64;
    const el = document.createElement('span'); el.className = 'ut-pl'; el.textContent = v + '%';
    el.style.setProperty('--i', i);
    el.style.left = (98 + Math.sin(mid) * r) + 'px'; el.style.top = (98 - Math.cos(mid) * r) + 'px';
    pie.appendChild(el);
  });

  // Camera (window coords: app y + 44). One push-in to Q1, then it holds still.
  const SHOTS = {
    overview: { x: 820, y: 520, z: 1.3 },
    q1:       { x: 957, y: 370, z: 2.05 },
  };
  let current = 'overview';
  function shot(name, instant) {
    current = name;
    const w = root.clientWidth, h = root.clientHeight;
    if (!w || !h) return;
    const base = (w * .9) / 1515;
    const s = SHOTS[name], z = base * s.z;
    if (instant) camera.style.transition = 'none';
    camera.style.transform = `translate(${w / 2 - s.x * z}px, ${h / 2 - s.y * z}px) scale(${z})`;
    if (instant) { camera.offsetHeight; camera.style.transition = ''; }
    root.classList.add('ut-ready');
  }
  if ('ResizeObserver' in window) new ResizeObserver(() => shot(current, true)).observe(root);
  else addEventListener('resize', () => shot(current, true));

  // Timing helpers (pause while off screen)
  let token = 0, visible = true;
  const frames = (ms, onFrame) => new Promise((res, rej) => {
    const my = token; let t = 0, last = performance.now();
    const tick = now => {
      if (my !== token) return rej('cancel');
      if (visible) t += now - last; last = now;
      const p = Math.min(1, t / ms);
      onFrame && onFrame(p);
      p >= 1 ? res() : requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  const sleep = ms => frames(ms);
  const easeIO = p => p < .5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
  const easeOut = p => 1 - Math.pow(1 - p, 3);

  // Cursor glides along a soft arc instead of jumping in a straight line
  let cx = 1200, cy = 760;
  const place = (x, y) => { cx = x; cy = y; cursor.style.translate = `${x - 6}px ${y - 4}px`; };
  async function glide(x, y, ms = 900) {
    const x0 = cx, y0 = cy, dx = x - x0, dy = y - y0;
    const bend = .18; // control point pushed sideways from the straight line
    const qx = x0 + dx / 2 - dy * bend, qy = y0 + dy / 2 + dx * bend;
    await frames(ms, p => {
      const e = easeIO(p), u = 1 - e;
      place(u * u * x0 + 2 * u * e * qx + e * e * x, u * u * y0 + 2 * u * e * qy + e * e * y);
    });
  }
  async function click(el) {
    const [x, y] = ctl(el);
    cursor.classList.add('ut-show');
    await glide(x, y);
    el.classList.add('ut-hover');
    await sleep(260);
    cursor.classList.add('ut-press'); el.classList.add('ut-press');
    const r = document.createElement('div'); r.className = 'ut-click'; r.style.left = x + 'px'; r.style.top = y + 'px'; app.appendChild(r);
    setTimeout(() => r.remove(), 550);
    await sleep(150);
    cursor.classList.remove('ut-press'); el.classList.remove('ut-press', 'ut-hover');
  }
  function ctl(el) {
    const frame = app.getBoundingClientRect();
    const button = el.getBoundingClientRect();
    const scale = frame.width / app.offsetWidth;
    return [
      (button.left + button.width / 2 - frame.left) / scale,
      (button.top + button.height / 2 - frame.top) / scale,
    ];
  }

  const pieview = $('pieview'), segPie = $('segPie'), segBar = $('segBar'), bOpt = $('bOpt'), bPct = $('bPct');
  const [uPct, uN] = [...bPct.parentNode.querySelectorAll('.ut-btn')].slice(-2);
  uN.classList.add('ut-solid');
  let unitN = false;
  function setUnit(n) {
    unitN = n; uPct.classList.toggle('ut-on', !n); uN.classList.toggle('ut-on', n);
    values.forEach((v, i) => { v.textContent = n ? String(DATA[i].v) : DATA[i].v + '%'; v.classList.remove('ut-roll'); v.offsetWidth; v.classList.add('ut-roll'); });
  }

  let order = [...DATA.keys()];
  function setOrder(sorted) {
    const next = sorted ? [...DATA.keys()].sort((a, b) => DATA[b].v - DATA[a].v || a - b) : [...DATA.keys()];
    next.forEach((di, pos) => {
      const from = order.indexOf(di);
      rows[di].style.setProperty('--d', Math.abs(pos - from) ? 40 + pos * 55 : 0); // movers settle top-down
      rows[di].style.transform = `translateY(${(pos - di) * ROW}px)`;
      rows[di].classList.remove('ut-moved');
      if (pos !== from) { rows[di].offsetWidth; rows[di].classList.add('ut-moved'); }
    });
    order = next;
  }
  function growBars(on) {
    rows.forEach((r, i) => r.querySelector('.ut-fill').style.width = on ? DATA[i].v * MAXW + 'px' : '0');
    bars.classList.toggle('ut-grown', on);
  }
  async function countValues(ms) {
    await frames(ms, p => values.forEach((v, i) => {
      const local = Math.min(1, Math.max(0, (p * ms - i * 70) / (ms - 280)));
      v.textContent = Math.round(DATA[i].v * easeOut(local)) + (unitN ? '' : '%');
    }));
  }
  const showValues = () => values.forEach((v, i) => v.textContent = DATA[i].v + '%');

  function pieMode() {
    pieview.classList.remove('ut-out');
    bars.classList.remove('ut-in'); growBars(false);
    segPie.classList.add('ut-on'); segBar.classList.remove('ut-on');
    bOpt.classList.add('ut-on'); bPct.classList.remove('ut-on');
  }
  function reset() {
    pieMode(); setOrder(false); if (unitN) setUnit(false); bars.classList.remove('ut-pulse');
    cursor.classList.remove('ut-show'); place(1200, 760);
    app.classList.remove('ut-focus');
  }
  function restState(instant) { // sorted bar chart
    reset();
    pieview.classList.add('ut-out'); segPie.classList.remove('ut-on'); segBar.classList.add('ut-on');
    bOpt.classList.remove('ut-on'); bPct.classList.add('ut-on');
    bars.classList.add('ut-in'); growBars(true); setOrder(true); showValues();
    app.classList.add('ut-focus');
    shot('q1', instant);
  }

  async function play(first) {
    if (first) {
      await sleep(500);
      shot('q1'); app.classList.add('ut-focus');     // one slow push-in
      await sleep(2000);
    } else {
      // rewind: bars drain back, rows fall away, the pie returns
      growBars(false); bOpt.classList.add('ut-on'); bPct.classList.remove('ut-on'); setUnit(false);
      await sleep(350);
      bars.classList.remove('ut-in'); segPie.classList.add('ut-on'); segBar.classList.remove('ut-on');
      await sleep(250);
      setOrder(false); pieview.classList.remove('ut-out');
      await sleep(1700);
    }

    await click(segBar);                               // Pie → Bar
    segPie.classList.remove('ut-on'); segBar.classList.add('ut-on');
    pieview.classList.add('ut-out');
    await sleep(480);
    bars.classList.add('ut-in'); growBars(true); await countValues(1100);
    await sleep(500);

    await click(bPct);                                 // sort by %
    bOpt.classList.remove('ut-on'); bPct.classList.add('ut-on');
    setOrder(true);
    await sleep(1500);

    await click(uN);                                   // % → N
    setUnit(true); bars.classList.remove('ut-pulse'); bars.offsetWidth; bars.classList.add('ut-pulse');
    await sleep(1300);
    await glide(cx + 90, cy + 70, 700);                // cursor eases out of the way
    cursor.classList.remove('ut-show');
    await sleep(2200);
  }

  let playing = false;
  async function startPlayback() {
    if (playing || reduce) return;
    playing = true; const my = ++token;
    document.dispatchEvent(new CustomEvent('project-thumbnail-play', { detail: root }));
    try {
      const fromRest = current === 'q1';
      if (!fromRest) { reset(); values.forEach(v => v.textContent = '0%'); }
      let first = !fromRest;
      while (my === token) { await play(first); first = false; }
    } catch (e) {
      if (e !== 'cancel') console.error(e);
    }
    if (my === token) playing = false;
  }

  if (reduce) restState(true);
  else { reset(); shot('overview', true); }
  if (!reduce) {
    document.addEventListener('project-thumbnail-play', ({ detail }) => {
      if (detail === root || !playing) return;
      token++;
      playing = false;
      app.querySelectorAll('.ut-click').forEach(ripple => ripple.remove());
      app.querySelectorAll('.ut-press, .ut-hover').forEach(element => element.classList.remove('ut-press', 'ut-hover'));
      restState(true);
    });
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(([e]) => {
        visible = e.isIntersecting;
        root.classList.toggle('ut-paused', !visible);
        if (e.intersectionRatio >= .5) startPlayback();
      }, { threshold: [0, .25, .5] }).observe(root);
    }
    if (matchMedia('(hover: hover) and (pointer: fine)').matches) root.addEventListener('pointerenter', startPlayback);
  }
})();
