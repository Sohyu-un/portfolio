(() => {
  if (document.querySelector('.spotlight-cursor')) return;

  const root = document.documentElement;
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
  const cursor = document.createElement('div');
  cursor.className = 'spotlight-cursor';
  cursor.setAttribute('aria-hidden', 'true');
  document.body.append(cursor);

  const hoverTargets = 'a[href], button:not(:disabled), summary, [role="button"], [data-spotlight-hover]';
  const nativeTargets = 'input, textarea, select, iframe, [contenteditable]:not([contenteditable="false"]), [role="slider"], [data-native-cursor]';
  let point = null;
  let scrollFrame = 0;

  function hide() {
    point = null;
    root.classList.remove('spotlight-cursor-active');
  }

  function render(target) {
    if (!target || target.closest(nativeTargets)) {
      root.classList.remove('spotlight-cursor-active');
      return;
    }

    const interactive = target.closest(hoverTargets);
    cursor.classList.toggle('is-expanded', Boolean(interactive && !interactive.closest('[aria-disabled="true"]')));
    cursor.style.transform = `translate3d(${point.x}px, ${point.y}px, 0) translate(-50%, -50%)`;
    root.classList.add('spotlight-cursor-active');
  }

  function move(event) {
    if (event.pointerType !== 'mouse' || !finePointer.matches) {
      hide();
      return;
    }

    point = { x: event.clientX, y: event.clientY };
    render(event.target);
  }

  document.addEventListener('pointerover', move, { passive: true });
  document.addEventListener('pointermove', move, { passive: true });
  document.addEventListener('pointerdown', event => {
    if (event.pointerType !== 'mouse') hide();
  }, { passive: true });
  root.addEventListener('pointerleave', hide);
  window.addEventListener('blur', hide);
  finePointer.addEventListener('change', hide);

  // Keep the hover state accurate while scrolling under a stationary mouse.
  window.addEventListener('scroll', () => {
    if (!point || scrollFrame) return;
    scrollFrame = requestAnimationFrame(() => {
      scrollFrame = 0;
      if (point) render(document.elementFromPoint(point.x, point.y));
    });
  }, { capture: true, passive: true });
})();
