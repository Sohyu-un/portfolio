(() => {
  const section = document.querySelector('.uni-results-redesign');
  if (!section) return;

  const demo = section.querySelector('.uni-results-demo');
  const chart = demo.querySelector('svg');
  const pie = chart.querySelector('[data-chart="pie"]');
  const bars = chart.querySelector('[data-chart="bar"]');
  const controls = [...demo.querySelectorAll('[data-control]')];
  const toolbar = demo.querySelector('.uni-results-controls');
  const pointer = toolbar.querySelector('.uni-results-pointer');
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const stateDuration = 3000;

  // The animation prototype uses 80 illustrative responses for this question.
  const options = [
    { label: "Don't know", option: 1, count: 28, color: '#4eaca5' },
    { label: 'Know a little', option: 2, count: 16, color: '#ffc30f' },
    { label: 'Not at all', option: 5, count: 16, color: '#078ad6' },
    { label: 'Fairly familiar', option: 4, count: 12, color: '#fdf100' },
    { label: 'Neutral', option: 3, count: 8, color: '#4d6cef' }
  ];
  const total = options.reduce((sum, option) => sum + option.count, 0);
  const percent = option => option.count / total * 100;
  // Match the prototype's label ordering, independent of the displayed option IDs.
  const sortedOptions = [...options].sort((a, b) => a.label.localeCompare(b.label, 'en'));
  const states = [
    { chart: 'pie', sort: 'option', unit: 'percent', order: options, pressed: 'pie' },
    { chart: 'bar', sort: 'value', unit: 'percent', order: options, pressed: 'bar' },
    { chart: 'bar', sort: 'option', unit: 'percent', order: sortedOptions, pressed: 'option' },
    { chart: 'bar', sort: 'option', unit: 'count', order: sortedOptions, pressed: 'count' }
  ];

  function svgElement(parent, name, attributes, text) {
    const element = document.createElementNS('http://www.w3.org/2000/svg', name);
    Object.entries(attributes).forEach(([key, value]) => element.setAttribute(key, value));
    if (text !== undefined) element.textContent = text;
    parent.append(element);
    return element;
  }

  const center = { x: 102, y: 80 };
  const radius = 78;
  const point = (angle, distance) => [
    center.x + Math.cos(angle) * distance,
    center.y + Math.sin(angle) * distance
  ];
  let angle = -Math.PI / 2;
  const labels = [];
  const barRows = new Map();
  // The reference pie places the yellow slice before the blue slice.
  [options[0], options[1], options[3], options[2], options[4]].forEach(option => {
    const end = angle + option.count / total * Math.PI * 2;
    const [labelX, labelY] = point((angle + end) / 2, 56);
    svgElement(pie, 'path', {
      d: `M ${center.x} ${center.y} L ${point(angle, radius).join(' ')} A ${radius} ${radius} 0 0 1 ${point(end, radius).join(' ')} Z`,
      fill: option.color, stroke: '#fff', 'stroke-width': 0.65
    });
    labels.push({ option, labelX, labelY });
    angle = end;
  });

  options.forEach((option, index) => {
    const legendY = 46 + index * 17;
    svgElement(pie, 'circle', { cx: 212, cy: legendY, r: 4, fill: option.color });
    svgElement(pie, 'text', { x: 219, y: legendY + 3 }, `${option.label} (${option.option})`);

    const row = svgElement(bars, 'g', { 'data-bar': option.option });
    const length = percent(option) * 6;
    svgElement(row, 'path', { d: 'M 84 0 H 465', stroke: '#ededed', 'stroke-width': 0.75 });
    svgElement(row, 'text', { x: 1, y: 18 }, option.label);
    svgElement(row, 'rect', { x: 84, y: 9, width: length, height: 11, fill: option.color });
    barRows.set(option, { row, value: svgElement(row, 'text', { x: 91 + length, y: 18 }) });
  });
  labels.forEach(({ option, labelX, labelY }) => {
    svgElement(pie, 'rect', {
      x: labelX - 12, y: labelY - 7.5, width: 24, height: 14, rx: 2, fill: '#fff'
    });
    svgElement(pie, 'text', { x: labelX, y: labelY + 3, 'text-anchor': 'middle' }, `${percent(option)}%`);
  });

  let step = 0;
  function positionPointer() {
    const button = toolbar.querySelector(`[data-control="${states[step].pressed}"]`).getBoundingClientRect();
    const bounds = toolbar.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return;
    pointer.style.left = `${(button.left + button.width / 2 - bounds.left) / bounds.width * 100}%`;
    pointer.style.top = `${(button.top + button.height / 2 - bounds.top) / bounds.height * 100}%`;
  }

  function render() {
    const state = states[step];
    demo.dataset.step = step;
    const selected = [state.chart, state.sort, state.unit];
    controls.forEach(control => {
      const name = control.dataset.control;
      control.classList.toggle('is-selected', selected.includes(name));
    });
    positionPointer();
    pie.setAttribute('aria-hidden', state.chart !== 'pie');
    bars.setAttribute('aria-hidden', state.chart !== 'bar');
    state.order.forEach((option, index) => {
      const { row, value } = barRows.get(option);
      row.style.transform = `translateY(${4 + index * 30}px)`;
      value.textContent = state.unit === 'count' ? option.count : `${percent(option)}%`;
    });
    const values = state.order.map(option => {
      const value = state.unit === 'count' ? `${option.count} responses` : `${percent(option)}%`;
      return `${option.label}: ${value}`;
    });
    chart.setAttribute('aria-label', `Q1. How familiar are you with Gen MZ culture? ${state.chart === 'pie' ? 'Pie' : 'Bar'} chart. ${values.join('; ')}.`);
  }
  render();
  window.addEventListener('resize', positionPointer);

  if (!('IntersectionObserver' in window)) return;
  let timer = null;
  let visible = false;
  let remaining = stateDuration;
  let deadline = 0;
  function syncPlayback() {
    const shouldPlay = visible && !document.hidden && !motion.matches;
    if (!shouldPlay && timer !== null) {
      clearTimeout(timer);
      timer = null;
      remaining = Math.max(0, deadline - performance.now());
    }
    if (motion.matches && step !== 0) {
      step = 0;
      remaining = stateDuration;
      render();
    }
    if (!shouldPlay || timer !== null) return;
    deadline = performance.now() + remaining;
    timer = setTimeout(() => {
      timer = null;
      remaining = stateDuration;
      if (!visible || document.hidden || motion.matches) return;
      step = (step + 1) % states.length;
      render();
      syncPlayback();
    }, remaining);
  }

  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting && entry.intersectionRatio >= 0.15;
    syncPlayback();
  }, { threshold: 0.15 });
  observer.observe(section);
  document.addEventListener('visibilitychange', syncPlayback);
  motion.addEventListener('change', syncPlayback);
})();
