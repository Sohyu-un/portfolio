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
  const PIE_FADE_OUT = 400;
  const BARS_FADE_OUT = 300;
  const bars = $('bars');
  bars.innerHTML = DATA.map((d, i) => `<div class="ut-brow" data-i="${i}" style="top:${8 + i * ROW}px"><span class="ut-bl">${d.label}</span><span class="ut-track"><span class="ut-fill" style="background:${d.c}"></span><span class="ut-bv">${d.v}%</span></span></div>`).join('');
  const rows = [...bars.children];

  // Pie labels at slice midpoints (clockwise from 12 o'clock, same order as the conic layers)
  const pie = $('pie');
  pie.innerHTML = '<span class="ut-disc"></span>';
  [[35, 0], [20, 126], [15, 198], [20, 252], [10, 324]].forEach(([v, start]) => {
    const midDeg = start + v * 1.8, mid = midDeg * Math.PI / 180, r = 64;
    const el = document.createElement('span'); el.className = 'ut-pl'; el.textContent = v + '%';
    el.style.transitionDelay = (midDeg / 360 * 1.15 + .2).toFixed(2) + 's'; // appears as the sweep passes
    el.style.left = (98 + Math.sin(mid) * r) + 'px'; el.style.top = (98 - Math.cos(mid) * r) + 'px';
    pie.appendChild(el);
  });

  // Camera (window coords: app y + 44)
  const SHOTS = {
    overview: { x: 820, y: 520, z: 1.3 },
    q1:       { x: 957, y: 362, z: 1.95 },
    chart:    { x: 957, y: 380, z: 2.2 },
  };
  let current = 'overview';
  function shot(name, instant) {
    current = name;
    // Frame against the card's own box, not the window.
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
  const sleep = ms => new Promise((res, rej) => {
    const my = token; let left = ms, last = performance.now();
    const tick = now => { if (my !== token) return rej('cancel'); if (visible) left -= now - last; last = now; left <= 0 ? res() : requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
  });
  async function click(x, y, el) {
    cursor.classList.add('ut-show');
    cursor.style.translate = `${x - 6}px ${y - 4}px`;
    await sleep(750);
    cursor.classList.add('ut-press'); el && el.classList.add('ut-press');
    const r = document.createElement('div'); r.className = 'ut-click'; r.style.left = x + 'px'; r.style.top = y + 'px'; app.appendChild(r);
    setTimeout(() => r.remove(), 550);
    await sleep(130);
    cursor.classList.remove('ut-press'); el && el.classList.remove('ut-press');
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

  function setOrder(sorted) {
    const order = sorted ? [...DATA.keys()].sort((a, b) => DATA[b].v - DATA[a].v || a - b) : [...DATA.keys()];
    order.forEach((di, pos) => { rows[di].style.transform = `translateY(${(pos - di) * ROW}px)`; });
  }
  function growBars(on) { rows.forEach((r, i) => r.querySelector('.ut-fill').style.width = on ? DATA[i].v * MAXW + 'px' : '0'); bars.classList.toggle('ut-grown', on); }

  function reset() {
    pieview.classList.remove('ut-out'); pie.classList.remove('ut-drawn');
    bars.classList.remove('ut-in'); growBars(false); setOrder(false);
    segPie.classList.add('ut-on'); segBar.classList.remove('ut-on');
    bOpt.classList.add('ut-on'); bPct.classList.remove('ut-on');
    cursor.classList.remove('ut-show'); cursor.style.translate = '1200px 700px';
    app.classList.remove('ut-focus');
  }
  function restState(instant) { // sorted bar chart
    reset();
    pieview.classList.add('ut-out'); segPie.classList.remove('ut-on'); segBar.classList.add('ut-on');
    bOpt.classList.remove('ut-on'); bPct.classList.add('ut-on');
    bars.classList.add('ut-in'); growBars(true); setOrder(true);
    app.classList.add('ut-focus');
    shot('q1', instant);
  }

  async function play() {
    bars.classList.remove('ut-in');
    await sleep(BARS_FADE_OUT);
    reset(); shot('overview');
    await sleep(900);
    shot('q1'); app.classList.add('ut-focus'); await sleep(800);
    pie.classList.add('ut-drawn');                    // 1. pie sweeps in clockwise
    await sleep(1500);
    await click(...ctl(segBar), segBar);              // 2. switch to bars
    segPie.classList.remove('ut-on'); segBar.classList.add('ut-on');
    pieview.classList.add('ut-out');
    await sleep(PIE_FADE_OUT);
    bars.classList.add('ut-in'); shot('chart');
    await sleep(100); growBars(true);
    await sleep(1400);
    shot('q1'); await sleep(500);
    await click(...ctl(bPct), bPct);                  // 3. sort by %
    bOpt.classList.remove('ut-on'); bPct.classList.add('ut-on');
    bars.classList.remove('ut-in');
    await sleep(BARS_FADE_OUT);
    setOrder(true);
    bars.classList.add('ut-in');
    await sleep(900);
    shot('chart');
    await sleep(1200);
    cursor.classList.remove('ut-show');
    shot('q1');
  }

  let playing = false;
  async function runOnce() {
    if (playing || reduce) return;
    playing = true; const my = ++token;
    document.dispatchEvent(new CustomEvent('project-thumbnail-play', { detail: root }));
    try { await play(); } catch (e) { if (e !== 'cancel') console.error(e); }
    if (my === token) playing = false;
  }

  restState(true);
  if (!reduce) {
    document.addEventListener('project-thumbnail-play', ({ detail }) => {
      if (detail === root || !playing) return;
      token++;
      playing = false;
      app.querySelectorAll('.ut-click').forEach(ripple => ripple.remove());
      app.querySelectorAll('.ut-press').forEach(element => element.classList.remove('ut-press'));
      restState(true);
    });
    let played = false;
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(([e]) => {
        visible = e.isIntersecting;
        root.classList.toggle('ut-paused', !visible);
        if (!played && e.intersectionRatio >= .5) { played = true; runOnce(); }
      }, { threshold: [0, .25, .5] }).observe(root);
    }
    if (matchMedia('(hover: hover) and (pointer: fine)').matches) root.addEventListener('pointerenter', runOnce);
  }
})();
