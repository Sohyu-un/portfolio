(() => {
  const title = document.querySelector('.home-hero h1');
  if (!title) return;

  const mobile = window.matchMedia('(max-width: 800px)');
  const sizeProperty = '--home-hero-title-size';
  function fitTitle() {
    if (mobile.matches) {
      title.style.removeProperty(sizeProperty);
      return;
    }

    title.style.setProperty(sizeProperty, 'var(--display-hero-font-size)');
    const availableWidth = title.clientWidth;
    const lineWidth = title.scrollWidth;
    if (availableWidth && lineWidth > availableWidth) {
      const baseSize = parseFloat(window.getComputedStyle(title).fontSize);
      title.style.setProperty(sizeProperty, `${baseSize * (availableWidth - 1) / lineWidth}px`);
    }
  }

  fitTitle();
  window.addEventListener('resize', fitTitle);
  document.fonts?.ready.then(fitTitle);
})();

(() => {
  const canvas = document.querySelector('.home-hero-network');
  const context = canvas?.getContext('2d');
  if (!context) return;
  const visual = canvas.parentElement;
  const keywords = visual.parentElement.querySelector('.home-hero-keywords');
  const keywordAnchors = Array.from(keywords?.children ?? [], label => ({
    label,
    index: Number(label.dataset.networkNode)
  }));

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const palette = window.getComputedStyle(canvas);
  const accentColor = palette.getPropertyValue('--text-accent').trim();
  const whiteColor = palette.getPropertyValue('--text-primary').trim();
  const accentNodes = new Set([14, 15, 43, 47]);
  const whiteNodes = new Set([4, 12, 23, 31, 38, 52]);
  const nodeCount = 57;
  const pointer = { x: 0, y: 0, active: false };
  const nodes = [];
  let seed = 43;
  let width = 0;
  let height = 0;
  let networkSize = 0;
  let startTime = null;
  let previousTime = 0;
  let frame = 0;

  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const random = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const gaussian = () => Math.sqrt(-2 * Math.log(Math.max(1e-8, random()))) * Math.cos(2 * Math.PI * random());

  // Keep the reference's seeded cluster, peripheral points, and independent drift.
  for (let index = 0; index < nodeCount; index++) {
    const outer = index >= 49;
    let x;
    let y;
    if (outer) {
      const angle = random() * Math.PI * 2;
      const radius = .29 + random() * .13;
      x = Math.cos(angle) * radius * 1.02;
      y = Math.sin(angle) * radius * .88;
    } else {
      x = gaussian() * .126;
      y = gaussian() * .145;
      x += y * .18;
    }
    x = clamp(x, -.42, .42);
    y = clamp(y, -.44, .44);
    const phase = random() * 6.283;
    const rate = .43 + random() * .65;
    const radius = outer ? 1.25 + random() * 1.75 : 1.4 + Math.pow(random(), 1.4) * 4.1;
    const radiusLimit = 2.9 + Math.max(0, Math.hypot(x, y) - .1) * 22;
    nodes.push({
      x, y, px: x, py: y,
      phase, rate,
      radius: Math.min(radius, radiusLimit),
      delay: 0,
      drift: .8 + random() * .55
    });
  }

  const revealOrder = Array.from({ length: nodeCount }, (_, index) => index);
  for (let index = revealOrder.length - 1; index > 0; index--) {
    const other = Math.floor(random() * (index + 1));
    [revealOrder[index], revealOrder[other]] = [revealOrder[other], revealOrder[index]];
  }
  revealOrder.forEach((index, order) => {
    nodes[index].delay = 140 + Math.pow(order / (nodeCount - 1), .85) * 3050 + random() * 280;
  });

  // Include the full drift envelope when fitting the enlarged cluster.
  const extents = {
    left: Math.max(...nodes.map(node => -node.x + .067 * node.drift)),
    right: Math.max(...nodes.map(node => node.x + .067 * node.drift)),
    top: Math.max(...nodes.map(node => -node.y + .07 * node.drift)),
    bottom: Math.max(...nodes.map(node => node.y + .07 * node.drift))
  };

  function draw(timestamp) {
    const animate = !reducedMotion.matches;
    if (startTime === null) startTime = timestamp;
    const elapsed = timestamp - startTime;
    const time = elapsed / 1000;
    const step = Math.min(.04, (timestamp - previousTime) / 1000 || .016);
    previousTime = timestamp;
    const size = networkSize;
    context.clearRect(0, 0, width, height);

    const points = nodes.map(node => {
      if (animate) {
        const dx = (Math.sin(time * node.rate * .53 + node.phase) * .041
          + Math.sin(time * .36 + node.phase * 1.7) * .019
          + Math.sin(time * .91 + node.phase * .73) * .007) * node.drift;
        const dy = (Math.cos(time * node.rate * .48 + node.phase * 1.4) * .044
          + Math.sin(time * .42 + node.phase) * .018
          + Math.cos(time * .83 + node.phase * 2.1) * .008) * node.drift;
        node.px += (node.x + dx - node.px) * Math.min(1, step * 3.1);
        node.py += (node.y + dy - node.py) * Math.min(1, step * 3.1);
      }

      let x = width * .52 + node.px * size;
      let y = height * .49 + node.py * size;
      if (animate && pointer.active) {
        const distance = Math.hypot(pointer.x - x, pointer.y - y);
        if (distance < 120 && distance > 1) {
          const force = (1 - distance / 120) * 11;
          x += (x - pointer.x) / distance * force;
          y += (y - pointer.y) / distance * force;
        }
      }

      const progress = clamp((elapsed - node.delay) / 460, 0, 1);
      return { x, y, radius: node.radius, appearance: animate ? 1 - Math.pow(1 - progress, 3) : 1 };
    });

    if (animate && keywords?.classList.contains('is-revealed')) {
      for (const { label, index } of keywordAnchors) {
        const node = nodes[index];
        const point = points[index];
        const dx = clamp((point.x - (width * .52 + node.x * size)) * .24, -7, 7);
        const dy = clamp((point.y - (height * .49 + node.y * size)) * .24, -7, 7);
        label.style.translate = `${dx}px ${dy}px`;
      }
    }

    const limit = size * .135;
    for (let index = 0; index < points.length; index++) {
      for (let other = index + 1; other < points.length; other++) {
        const first = points[index];
        const second = points[other];
        const appearance = Math.min(first.appearance, second.appearance);
        if (appearance <= 0) continue;
        const distance = Math.hypot(first.x - second.x, first.y - second.y);
        if (distance >= limit) continue;

        const fade = Math.min(1, (limit - distance) / (limit * .4));
        const alpha = Math.pow(fade, .78) * .31 * appearance;
        if (alpha < .012) continue;
        const length = clamp((appearance - .1) / .9, 0, 1);
        // Grow each link from the earlier point toward the newly visible one.
        const firstAppearsLater = nodes[index].delay > nodes[other].delay;
        const from = firstAppearsLater ? second : first;
        const to = firstAppearsLater ? first : second;
        context.strokeStyle = `rgba(220,224,221,${alpha.toFixed(3)})`;
        context.lineWidth = .78;
        context.beginPath();
        context.moveTo(from.x, from.y);
        context.lineTo(from.x + (to.x - from.x) * length, from.y + (to.y - from.y) * length);
        context.stroke();
      }
    }

    points.forEach((point, index) => {
      if (point.appearance <= 0) return;
      context.beginPath();
      context.arc(point.x, point.y, point.radius * (.35 + .65 * point.appearance), 0, Math.PI * 2);
      if (accentNodes.has(index)) {
        context.save();
        context.fillStyle = accentColor;
        context.globalAlpha = point.appearance;
        context.shadowColor = accentColor;
        context.shadowBlur = 8 * context.getTransform().a;
        context.fill();
        context.restore();
        return;
      }
      if (whiteNodes.has(index)) {
        context.save();
        context.fillStyle = whiteColor;
        context.globalAlpha = point.appearance;
        context.fill();
        context.restore();
        return;
      }
      context.fillStyle = index >= 49
        ? `rgba(231,234,230,${(.63 * point.appearance).toFixed(3)})`
        : `rgba(238,240,236,${(.88 * point.appearance).toFixed(3)})`;
      context.fill();
    });

    if (animate) frame = requestAnimationFrame(draw);
  }

  function resize() {
    const bounds = canvas.getBoundingClientRect();
    width = bounds.width;
    height = bounds.height;
    const padding = 17; // Dot radius and maximum pointer displacement.
    networkSize = Math.max(0, Math.min(
      Math.min(width, height) * .99 * 1.25,
      (width * .52 - padding) / extents.left,
      (width * .48 - padding) / extents.right,
      (height * .49 - padding) / extents.top,
      (height * .51 - padding) / extents.bottom
    ));
    const pixelRatio = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(width * pixelRatio);
    canvas.height = Math.round(height * pixelRatio);
    context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    if (reducedMotion.matches) draw(performance.now());
  }

  visual.addEventListener('pointermove', event => {
    if (event.pointerType === 'touch' || reducedMotion.matches) return;
    const bounds = canvas.getBoundingClientRect();
    pointer.x = event.clientX - bounds.left;
    pointer.y = event.clientY - bounds.top;
    pointer.active = true;
  });
  visual.addEventListener('pointerleave', () => { pointer.active = false; });
  reducedMotion.addEventListener('change', () => {
    cancelAnimationFrame(frame);
    pointer.active = false;
    previousTime = 0;
    if (reducedMotion.matches) {
      keywordAnchors.forEach(({ label }) => label.style.removeProperty('translate'));
      draw(performance.now());
    } else {
      frame = requestAnimationFrame(draw);
    }
  });

  resize();
  new ResizeObserver(resize).observe(canvas);
  if (!reducedMotion.matches) frame = requestAnimationFrame(draw);
})();

(() => {
  const trigger = document.querySelector('.home-hero-keyword-trigger');
  const keywords = document.querySelector('#hero-keywords');
  if (!trigger || !keywords) return;

  let hovering = false;
  let focused = false;
  let tapped = false;
  let pointerType = '';

  function render() {
    const expanded = hovering || focused || tapped;
    trigger.setAttribute('aria-expanded', String(expanded));
    keywords.classList.toggle('is-revealed', expanded);
  }

  trigger.addEventListener('pointerenter', event => {
    if (event.pointerType !== 'mouse') return;
    hovering = true;
    render();
  });
  trigger.addEventListener('pointerleave', event => {
    if (event.pointerType !== 'mouse') return;
    hovering = false;
    render();
  });
  trigger.addEventListener('focus', () => {
    focused = trigger.matches(':focus-visible');
    render();
  });
  trigger.addEventListener('blur', () => {
    focused = false;
    render();
  });
  trigger.addEventListener('pointerdown', event => {
    pointerType = event.pointerType;
  });
  trigger.addEventListener('click', event => {
    if (event.detail === 0) focused = !focused;
    else if (pointerType === 'touch' || pointerType === 'pen') tapped = !tapped;
    render();
  });
  trigger.addEventListener('keydown', event => {
    if (event.key !== 'Escape') return;
    hovering = false;
    focused = false;
    tapped = false;
    render();
  });
  document.addEventListener('pointerdown', event => {
    if (!tapped || trigger.contains(event.target)) return;
    tapped = false;
    render();
  });
})();
