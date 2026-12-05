// ARTiPIO purchase-flow thumbnail for the homepage featured card.
// All lookups are scoped to the .artipio-thumb root; no global IDs.
(() => {
  const root = document.querySelector('.artipio-thumb');
  if (!root) return;

  const $ = name => root.querySelector(`[data-at="${name}"]`);
  const camera = $('camera'), screen = $('screen'), touch = $('touch');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const PRICE = 10, BALANCE = 1230;
  const fmt = n => '$' + n.toLocaleString('en-US');

  // ---- Keypad ----
  const kp = $('keypad');
  const keys = [['1',''],['2','ABC'],['3','DEF'],['4','GHI'],['5','JKL'],['6','MNO'],['7','PQRS'],['8','TUV'],['9','WXYZ'],null,['0',''],['bs','']];
  const keyEls = {};
  keys.forEach((k, i) => {
    if (!k) return;
    const el = document.createElement('div');
    el.className = 'at-key' + (k[0] === 'bs' ? ' at-bs' : '');
    el.style.left = (7 + (i % 3) * 122) + 'px';
    el.style.top = (7 + Math.floor(i / 3) * 53) + 'px';
    el.innerHTML = k[0] === 'bs'
      ? '<svg width="26" height="20" viewBox="0 0 26 20" fill="none"><path d="M8 2h15a1 1 0 011 1v14a1 1 0 01-1 1H8l-6-8 6-8z" stroke="#000" stroke-width="1.6" stroke-linejoin="round"/><path d="M12 7l6 6m0-6l-6 6" stroke="#000" stroke-width="1.6" stroke-linecap="round"/></svg>'
      : `<b>${k[0]}</b>${k[1] ? `<small>${k[1]}</small>` : ''}`;
    kp.appendChild(el); keyEls[k[0]] = el;
  });

  // ---- Camera ----
  let base = 1;
  const SHOTS = {
    overview: { x: 199, y: 400, z: 1.75 },
    input:    { x: 199, y: 385, z: 2.4 },
    typing:   { x: 199, y: 545, z: 2.1 },
    terms:    { x: 199, y: 690, z: 2.5 },
    pay:      { x: 199, y: 330, z: 2.1 },
    done:     { x: 199, y: 270, z: 2.1 },
    close:    { x: 199, y: 640, z: 1.8 },
    rest:     { x: 199, y: 560, z: 2.0 },   // resting frame: "123 Shares" + active button
  };
  let current = 'overview';
  function shot(name, instant) {
    current = name;
    // Frame against the card's own box, not the window.
    const w = root.clientWidth, h = root.clientHeight;
    if (!w || !h) return;
    base = (h * 0.92) / 836;
    const s = SHOTS[name], z = base * s.z;
    const tx = w / 2 - s.x * z, ty = h / 2 - s.y * z;
    if (instant) camera.style.transition = 'none';
    camera.style.transform = `translate(${tx}px, ${ty}px) scale(${z})`;
    if (instant) { camera.offsetHeight; camera.style.transition = ''; }
    root.classList.add('at-ready');
  }
  addEventListener('resize', () => shot(current, true));
  // The card can resize without the window resizing (grid breakpoints, font loading).
  if ('ResizeObserver' in window) new ResizeObserver(() => shot(current, true)).observe(root);

  // ---- Helpers ----
  let token = 0, visible = true;
  const sleep = ms => new Promise((res, rej) => {
    const my = token; let left = ms, last = performance.now();
    const tick = now => {
      if (my !== token) return rej('cancel');
      if (visible) left -= now - last;
      last = now;
      left <= 0 ? res() : requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  function count(el, from, to, ms, f = fmt) {
    const my = token;
    const t0 = performance.now();
    const step = now => {
      if (my !== token) return;
      const p = Math.min(1, (now - t0) / ms), e = 1 - Math.pow(1 - p, 3);
      el.textContent = f(Math.round(from + (to - from) * e));
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }
  async function moveTo(x, y, ms = 600) {
    touch.classList.add('at-show');
    touch.style.left = x + 'px'; touch.style.top = y + 'px';
    await sleep(ms);
  }
  async function tap(x, y, hold = 140) {
    await moveTo(x, y);
    touch.classList.add('at-press');
    const r = document.createElement('div'); r.className = 'at-ripple';
    r.style.left = x + 'px'; r.style.top = y + 'px'; screen.appendChild(r);
    setTimeout(() => r.remove(), 600);
    await sleep(hold);
    touch.classList.remove('at-press');
  }
  const keyCenter = k => { const el = keyEls[k]; return [el.offsetLeft + 58, 533 + el.offsetTop + 23]; };

  // ---- State ----
  const vBuy = $('vBuy'), vPay = $('vPay'), vDone = $('vDone');
  const qty = $('qty'), qtyVal = $('qtyVal'), total = $('total'), remain = $('remain');
  const t1 = $('t1'), t2 = $('t2'), cta = $('cta'), ctaText = $('ctaText');
  const close = $('close'), doneShares = $('doneShares');
  const termCenterY = term => term.offsetParent.offsetTop + term.offsetTop + term.offsetHeight / 2;

  function reset() {
    vPay.className = 'at-view at-pay at-hidden-right';
    vDone.className = 'at-view at-done at-hidden-up';
    vBuy.className = 'at-view';
    qty.classList.remove('at-focus');
    qtyVal.className = 'at-val at-ph'; qtyVal.textContent = 'Enter Quantity';
    total.textContent = '$0'; remain.textContent = fmt(BALANCE);
    t1.classList.remove('at-on'); t2.classList.remove('at-on');
    cta.className = 'at-cta'; ctaText.textContent = 'Enter quantity';
    ctaText.style.opacity = '';
    close.classList.remove('at-press');
    kp.classList.remove('at-open');
    touch.classList.remove('at-show', 'at-press');
    touch.style.left = '300px'; touch.style.top = '640px';
  }

  // Resting frame: filled purchase screen with the active button.
  // Used after one playthrough, and directly for reduced motion.
  function finalState(instant) {
    reset();
    qtyVal.className = 'at-val'; qtyVal.textContent = '123 Shares';
    total.textContent = fmt(1230); remain.textContent = '$0';
    t1.classList.add('at-on'); t2.classList.add('at-on');
    cta.className = 'at-cta at-on'; ctaText.textContent = 'Subscribe';
    shot('rest', instant);
  }

  async function play() {
    reset(); shot('overview');
    await sleep(1100);

    // 1. Focus the quantity field
    shot('input');
    await tap(187, 357);
    qty.classList.add('at-focus');
    qtyVal.textContent = ''; qtyVal.className = 'at-val';
    kp.classList.add('at-open');
    await sleep(450);
    shot('typing');
    await sleep(350);

    // 2. Type 1, 2, 3
    let n = 0;
    for (const d of ['1', '2', '3']) {
      const [x, y] = keyCenter(d);
      keyEls[d].classList.add('at-down');
      await tap(x, y, 110);
      keyEls[d].classList.remove('at-down');
      const prev = n; n = n * 10 + +d;
      qtyVal.textContent = `${n} ${n === 1 ? 'Share' : 'Shares'}`;
      count(total, prev * PRICE, n * PRICE, 380);
      count(remain, BALANCE - prev * PRICE, BALANCE - n * PRICE, 380);
      await sleep(260);
    }
    await sleep(350);

    // 3. Dismiss keypad
    await tap(300, 230);
    kp.classList.remove('at-open'); qty.classList.remove('at-focus');
    ctaText.style.opacity = 0; await sleep(180);
    ctaText.textContent = 'Agree to the required terms'; ctaText.style.opacity = 1;
    shot('terms');
    await sleep(500);

    // 4. Agree to terms
    await tap(35, termCenterY(t1)); t1.classList.add('at-on');
    await sleep(220);
    await tap(35, termCenterY(t2)); t2.classList.add('at-on');
    await sleep(200);
    ctaText.style.opacity = 0; await sleep(160);
    ctaText.textContent = 'Subscribe'; ctaText.style.opacity = 1;
    cta.classList.add('at-on');
    await sleep(450);

    // 5. Subscribe
    cta.classList.add('at-press');
    await tap(187, 748, 160);
    cta.classList.remove('at-press');
    touch.classList.remove('at-show');
    shot('pay');
    vPay.classList.remove('at-hidden-right');
    vBuy.classList.add('at-fade-out');
    await sleep(1900);

    // 6. Completed
    shot('done');
    vDone.classList.remove('at-hidden-up');
    await sleep(120);
    vDone.classList.add('at-show');
    count(doneShares, 0, 123, 700, v => `${v} Shares`);
    await sleep(1900);

    // 7. Settle on the resting frame
    vDone.classList.remove('at-show');
    vDone.classList.add('at-hidden-up');
    vPay.classList.add('at-hidden-right');
    await sleep(250);
    finalState(false);
  }

  let playing = false;
  async function startPlayback() {
    if (playing) return;
    playing = true;
    const my = ++token;
    document.dispatchEvent(new CustomEvent('project-thumbnail-play', { detail: root }));
    try {
      while (my === token) {
        await play();
        await sleep(1200);
      }
    } catch (e) {
      if (e !== 'cancel') console.error(e);
    }
    if (my === token) playing = false;
  }

  if (reduce) { finalState(true); return; }

  document.addEventListener('project-thumbnail-play', ({ detail }) => {
    if (detail === root || !playing) return;
    token++;
    playing = false;
    screen.querySelectorAll('.at-ripple').forEach(ripple => ripple.remove());
    kp.querySelectorAll('.at-down').forEach(key => key.classList.remove('at-down'));
    finalState(true);
  });

  // Start on the resting frame; start playback when the card is mostly in view.
  // Off screen, the timeline and the CSS loops (scanner, caret) pause.
  finalState(true);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      root.classList.toggle('at-paused', !visible);
      if (e.intersectionRatio >= .5) startPlayback();
    }, { threshold: [0, .25, .5] }).observe(root);
  }

  // Replay on hover (mouse / trackpad only)
  if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
    root.addEventListener('pointerenter', startPlayback);
  }
})();
