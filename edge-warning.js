(() => {
  const section = document.querySelector('.cs-edge');
  if (!section) return;

  const LIMIT = 25000;
  const MAX = 40000;
  const MOVE = 900;
  const HOLD = 2800;
  const states = [
    { dep: 10000, ent: 20000 },
    { dep: 10000, ent: 32000 },
    { dep: 35000, ent: 30000 },
    { dep: 30000, ent: 35000 },
  ];

  const element = id => section.querySelector(`#${id}`);
  const layout = element('layout');
  const replay = element('replay');
  const deposit = element('mDep');
  const entered = element('mEnt');
  const enteredValue = element('vEnt');
  const warnings = section.querySelectorAll('.w');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const pct = value => `${value / MAX * 100}%`;
  const money = value => `$${Math.round(value).toLocaleString('en-US')}`;

  let index = 0;
  let visible = false;
  let ready = false;
  let frame = 0;
  let lastFrame = null;
  let elapsed = 0;
  let nextAt = HOLD;
  let moveStarted = null;
  let previousEntered = states[0].ent;
  let warningShown = true;
  let pausedTransitions = [];

  function showWarning({ dep, ent }) {
    const cap = Math.min(dep, LIMIT);
    const activeWarning = dep < LIMIT ? 0 : 1;
    entered.classList.toggle('bad', ent > cap);
    warnings.forEach((card, index) => card.classList.toggle('on', index === activeWarning));
  }

  function showState() {
    const { dep, ent } = states[index];
    const cap = Math.min(dep, LIMIT);
    const capColor = dep < LIMIT ? 'var(--dep)' : 'var(--lim)';
    const near = Math.abs(dep - ent) < MAX * .14;

    deposit.style.left = pct(dep);
    entered.style.left = pct(ent);
    deposit.querySelector('.lab').style.top = '122px';
    entered.querySelector('.lab').style.top = near ? '160px' : '122px';
    element('cap').style.width = pct(cap);
    element('cap').style.background = capColor;
    element('over').style.left = pct(cap);
    element('maxlab').textContent = `Max you can buy · ${money(cap)}`;
    element('maxlab').style.color = capColor;
    element('vDep').textContent = money(dep);
    element('count').textContent = `0${index + 1} / 04`;
  }

  function tick(now) {
    if (lastFrame !== null) elapsed += now - lastFrame;
    lastFrame = now;

    if (elapsed >= nextAt) {
      previousEntered = states[index].ent;
      index = (index + 1) % states.length;
      moveStarted = elapsed;
      nextAt = elapsed + MOVE + HOLD;
      warningShown = false;
      showState();
      entered.classList.remove('bad');
    }

    if (moveStarted !== null) {
      const progress = Math.min(1, (elapsed - moveStarted) / MOVE);
      const eased = progress < .5 ? 2 * progress * progress : 1 - Math.pow(-2 * progress + 2, 2) / 2;
      enteredValue.textContent = money(previousEntered + (states[index].ent - previousEntered) * eased);
      if (!warningShown && progress >= .85) {
        showWarning(states[index]);
        warningShown = true;
      }
      if (progress === 1) moveStarted = null;
    }

    frame = requestAnimationFrame(tick);
  }

  function syncPlayback() {
    replay.hidden = !visible;
    if (ready && visible && !document.hidden && !motion.matches) {
      if (frame) return;
      pausedTransitions.splice(0).forEach(transition => transition.play());
      frame = requestAnimationFrame(tick);
    } else if (frame) {
      cancelAnimationFrame(frame);
      frame = 0;
      lastFrame = null;
      pausedTransitions = layout.getAnimations({ subtree: true });
      pausedTransitions.forEach(transition => transition.pause());
    }
  }

  function start() {
    cancelAnimationFrame(frame);
    frame = 0;
    lastFrame = null;
    pausedTransitions.splice(0).forEach(transition => transition.cancel());
    index = 0;
    elapsed = 0;
    nextAt = HOLD;
    moveStarted = null;
    warningShown = true;
    section.classList.add('is-resetting');
    element('mLim').style.left = pct(LIMIT);
    showState();
    enteredValue.textContent = money(states[0].ent);
    showWarning(states[0]);
    void layout.offsetWidth;
    section.classList.remove('is-resetting');
    syncPlayback();
  }

  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      syncPlayback();
    }, { threshold: .3 });
    observer.observe(layout);
  }
  replay.addEventListener('click', start);
  document.addEventListener('visibilitychange', syncPlayback);
  motion.addEventListener('change', start);
  (document.fonts?.ready ?? Promise.resolve()).then(() => {
    ready = true;
    start();
  });
})();
