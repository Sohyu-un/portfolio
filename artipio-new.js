// Loaded in the head: establish reveal readiness before any page content can paint.
(() => {
  if (!('IntersectionObserver' in window) || typeof window.IntersectionObserver !== 'function' || !window.matchMedia) return;
  const root = document.documentElement;
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  if (!motion.matches) root.classList.add('cs-reveal-ready');

  const initialize = () => {
    try {
      const main = document.querySelector('.cs-main');
      if (!main) {
        root.classList.remove('cs-reveal-ready');
        return;
      }
      const targets = new Map();
      const played = new Set();
      const counted = new Set();
      const counters = new Map();
      const chartAnimations = new Set();
      let counterFrame = 0;

      const register = (selector, delay = 0, stagger = 0) => {
        main.querySelectorAll(selector).forEach((element, index) => {
          targets.set(element, delay + index * stagger);
        });
      };
      register('.cs-hero-copy.cs-scroll-reveal, .cs-section-header, .cs-deposit-header, .cs-redesign-header, .cs-consent-header, .uni-review-header');
      register('.cs-overview-intro, .cs-deposit-preview, .cs-redesign-preview, .cs-consent-preview, .uni-overview .cs-metadata, .uni-prototype-grid', 100);
      register('.cs-milestone', 100, 100);
      register('.cs-voc-intro');
      register('.cs-voc-process > .cs-voc-process-card', 100, 100);
      register('.cs-voc-chart', 100);
      register('.cs-voc-issue-group', 250, 100);
      register('.cs-voc-card, .uni-findings-grid > .cs-voc-process-card', 300, 100);
      register('.cs-voc-insight');
      register('.cs-deposit-problem', 200, 100);
      register('.uni-sampling-transition');
      register('.cs-deposit-quote', 200, 100);
      register('.cs-redesign-card:not(.uni-sampling-redesign .cs-redesign-card)', 200, 100);
      register('.uni-sampling-redesign .cs-redesign-card', 200, 100);
      register('.cs-consent-problem-layout > article', 200, 100);
      register('.cs-consent-quote', 200, 100);
      register('.cs-consent-solutions > article', 200, 100);
      register('.uni-research-header.cs-scroll-reveal');
      register('.uni-research-panel.cs-scroll-reveal', 100, 100);
      register('.uni-survey .detail-block.cs-scroll-reveal, .uni-survey .media-detail__visual.cs-scroll-reveal, .uni-survey .media-detail__content.cs-scroll-reveal', 100);

      // Keep the exact strings from the document as the authoritative final values.
      const metrics = new Map([...main.querySelectorAll(
        '.cs-voc-chart-total, .cs-voc-issue-heading strong, .cs-voc-issue-list dd'
      )].map(element => [element, element.textContent]));

      const finishCounters = () => {
        cancelAnimationFrame(counterFrame);
        counterFrame = 0;
        counters.clear();
        metrics.forEach((text, element) => { element.textContent = text; });
      };
      const tickCounters = time => {
        counters.forEach((counter, element) => {
          const progress = Math.max(0, Math.min(1, (time - counter.start) / 1000));
          // Ease out without changing the original final formatting or data.
          const text = progress === 1 ? counter.text : String(Math.floor(
            counter.value * (1 - Math.pow(1 - progress, 3))
          ));
          if (element.textContent !== text) element.textContent = text;
          if (progress === 1) counters.delete(element);
        });
        counterFrame = counters.size ? requestAnimationFrame(tickCounters) : 0;
      };
      const countMetrics = (target, delay) => {
        metrics.forEach((text, element) => {
          if (!target.contains(element) || counted.has(element)) return;
          counted.add(element);
          const value = Number(text.trim().replace(/\+$/, ''));
          if (!Number.isFinite(value)) return;
          counters.set(element, { text, value, start: performance.now() + delay });
        });
        if (counters.size && !counterFrame) counterFrame = requestAnimationFrame(tickCounters);
      };
      const drawChart = target => {
        const sweep = target.matches('.cs-voc-chart') && target.querySelector('.cs-voc-chart-sweep');
        const curve = target.matches('.uni-research-panel') && target.querySelector('.uni-journey-curve');
        const graphic = sweep || curve;
        if (!graphic?.animate) return;
        const keyframes = sweep
          ? [{ strokeDasharray: '0 96' }, { strokeDasharray: '96 0' }]
          : [{ clipPath: 'inset(-4px 100% -4px -4px)' }, { clipPath: 'inset(-4px)' }];
        const animation = graphic.animate(keyframes, {
          duration: 1000,
          delay: sweep ? 100 : targets.get(target),
          easing: 'ease-out',
          fill: 'backwards'
        });
        chartAnimations.add(animation);
        animation.onfinish = () => {
          animation.cancel();
          chartAnimations.delete(animation);
        };
      };

      const observer = new IntersectionObserver(entries => {
        entries.forEach(entry => {
          if (!entry.isIntersecting || entry.intersectionRatio < 0.18) return;
          const target = entry.target;
          observer.unobserve(target);
          if (played.has(target)) return;
          played.add(target);
          if (motion.matches) {
            target.classList.add('cs-reveal-played');
            return;
          }
          try {
            target.style.animationDelay = `${targets.get(target)}ms`;
            target.classList.add('cs-reveal-played', 'cs-reveal-playing');
            drawChart(target);
            countMetrics(target, target.matches('.cs-voc-chart') ? 200 : targets.get(target));
          } catch {
            // Failed animation enhancement must never hide content or change metrics.
            observer.disconnect();
            root.classList.remove('cs-reveal-ready');
            targets.forEach((delay, element) => {
              played.add(element);
              element.classList.add('cs-reveal-played');
              element.classList.remove('cs-reveal-playing');
              element.style.removeProperty('animation-delay');
            });
            finishCounters();
            chartAnimations.forEach(animation => animation.cancel());
            chartAnimations.clear();
          }
        });
      }, { threshold: 0.18 });

      main.addEventListener('animationend', event => {
        if (event.animationName !== 'cs-scroll-in') return;
        const target = event.target.closest('.cs-reveal-playing');
        target?.classList.remove('cs-reveal-playing');
        target?.style.removeProperty('animation-delay');
      });
      const configure = () => {
        observer.disconnect();
        if (motion.matches) {
          root.classList.remove('cs-reveal-ready');
          targets.forEach((delay, element) => {
            played.add(element);
            element.classList.add('cs-reveal-played');
            element.classList.remove('cs-reveal-playing');
            element.style.removeProperty('animation-delay');
          });
          finishCounters();
          chartAnimations.forEach(animation => animation.cancel());
          chartAnimations.clear();
        } else {
          targets.forEach((delay, element) => {
            if (!played.has(element)) observer.observe(element);
          });
        }
      };
      configure();
      motion.addEventListener('change', configure);
    } catch {
      // If setup fails, remove the early opt-in so no content remains hidden.
      root.classList.remove('cs-reveal-ready');
    }
  };
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initialize, { once: true });
  } else {
    initialize();
  }
})();

// Load each phone demo (purchase, consent) when its mockup first enters view.
document.addEventListener('DOMContentLoaded', () => {
  document.querySelectorAll('.cs-purchase-demo iframe[data-src]').forEach(iframe => {
    // Pause / play: the demo loops on its own, so give people a way to hold it still.
    let loaded = false;
    iframe.addEventListener('load', () => { loaded = true; });
    const toggle = iframe.closest('.cs-purchase-demo')?.querySelector('.cs-demo-toggle');
    if (toggle) {
      const label = toggle.querySelector('.cs-demo-toggle-label');
      const name = iframe.closest('figure')?.getAttribute('aria-label')?.replace(/^ARTiPIO /, '') || 'demo';
      const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
      const setPaused = paused => {
        toggle.setAttribute('aria-pressed', String(paused));
        toggle.setAttribute('aria-label', `${paused ? 'Play' : 'Pause'} the ${name} demo`);
        label.textContent = paused ? 'Play' : 'Pause';
        iframe.contentWindow?.postMessage({ type: 'artipio-demo', paused }, '*');
      };
      toggle.addEventListener('click', () => setPaused(toggle.getAttribute('aria-pressed') !== 'true'));
      iframe.addEventListener('load', () => { toggle.hidden = false; setPaused(reduce || toggle.getAttribute('aria-pressed') === 'true'); });

      // Step list (purchase demo): jump to a step and hold it there; Play continues from it.
      const steps = [...(iframe.closest('.cs-purchase-demo').querySelectorAll('.cs-demo-steps button'))];
      if (steps.length) {
        const mark = n => steps.forEach(b => +b.dataset.step === n ? b.setAttribute('aria-current', 'step') : b.removeAttribute('aria-current'));
        steps.forEach(b => b.addEventListener('click', () => {
          if (!iframe.getAttribute('src')) iframe.src = iframe.dataset.src;
          const go = () => { iframe.contentWindow?.postMessage({ type: 'artipio-demo', goto: +b.dataset.step }, '*'); setPausedUI(true); };
          loaded ? go() : iframe.addEventListener('load', go, { once: true });
        }));
        const setPausedUI = paused => {
          toggle.setAttribute('aria-pressed', String(paused));
          toggle.setAttribute('aria-label', `${paused ? 'Play' : 'Pause'} the ${name} demo`);
          label.textContent = paused ? 'Play' : 'Pause';
        };
        addEventListener('message', ({ source, data }) => {
          if (source === iframe.contentWindow && data?.type === 'artipio-demo-step') mark(data.step);
        });
      }
    }

    const load = () => { iframe.src = iframe.dataset.src; };
    if (!('IntersectionObserver' in window)) {
      load();
      return;
    }

    const observer = new IntersectionObserver(([entry]) => {
      if (entry.intersectionRatio < .2) return;
      observer.disconnect();
      load();
    }, { threshold: .2 });
    observer.observe(iframe);
  });
}, { once: true });

// Pause the original account journey until the SVG enters the viewport.
document.addEventListener('DOMContentLoaded', () => {
  const journey = document.querySelector('.account-journey');
  if (!journey?.pauseAnimations || !('IntersectionObserver' in window)) return;

  journey.pauseAnimations();
  journey.setCurrentTime(0);
  new IntersectionObserver(([entry]) => {
    if (entry.isIntersecting) journey.unpauseAnimations();
    else journey.pauseAnimations();
  }).observe(journey);
}, { once: true });

// Swap out SMIL entirely for readers who request reduced motion.
(() => {
  const initializeJourney = () => {
    const animated = document.querySelector('.account-journey');
    if (!animated || !window.matchMedia) return;
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const finalState = animated.cloneNode(true);
    finalState.querySelectorAll('animate').forEach(animation => animation.remove());
    const dots = finalState.querySelectorAll('circle');
    dots[3].setAttribute('cx', '241');
    dots[3].setAttribute('fill', '#6385F5');
    dots[4].remove();
    finalState.querySelector('g').setAttribute('opacity', '1');
    let current = animated;
    const update = () => {
      const next = motion.matches ? finalState : animated;
      if (current === next) return;
      current.replaceWith(next);
      current = next;
    };
    update();
    motion.addEventListener('change', update);
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initializeJourney, { once: true });
  else initializeJourney();
})();

(() => {
  const initializePurchaseGallery = () => {
    const gallery = document.querySelector('.cs-purchase-gallery');
    if (!gallery) return;

    const stage = gallery.querySelector('.cs-purchase-gallery-stage');
    const screens = Array.from(stage.querySelectorAll('.cs-purchase-gallery-screen'));
    const cursor = stage.querySelector('.cs-purchase-gallery-cursor');
    const title = gallery.querySelector('.cs-purchase-gallery-active');
    const mobile = window.matchMedia('(max-width: 700px)');
    let position = screens.findIndex(screen => screen.getAttribute('aria-current') === 'true');
    let cursorDirection = 1;
    let touchStart = null;

    const updateCursorAvailability = () => {
      cursor.classList.toggle('is-disabled', !screens[position + cursorDirection]);
    };

    const render = (animate = false) => {
      const spacing = Math.min(mobile.matches ? 175 : 236, stage.clientWidth * .28);
      stage.classList.toggle('is-animating', animate);

      screens.forEach((screen, index) => {
        const offset = index - position;
        const distance = Math.abs(offset);
        const scale = 1 - Math.min(distance, 3) * .145;
        const opacity = distance > 3.35 ? 0 : Math.max(.5, 1 - distance * .30);
        const brightness = distance < 1 ? 1 : Math.max(.35, .55 - (distance - 1) * .20);
        screen.style.transform = `translate(-50%, -50%) translateX(${offset * spacing}px) scale(${scale})`;
        screen.style.opacity = opacity;
        screen.style.filter = `brightness(${brightness})`;
        screen.style.zIndex = 20 - distance * 3;
        screen.setAttribute('aria-current', index === position ? 'true' : 'false');
      });
      const activeTitle = screens[position].dataset.title;
      if (title.textContent !== activeTitle) title.textContent = activeTitle;
      updateCursorAvailability();
    };

    const move = direction => {
      const next = position + direction;
      if (!screens[next]) return;
      position = next;
      render(true);
    };

    const directionAt = (clientX, bounds) => clientX < bounds.left + bounds.width / 2 ? -1 : 1;
    const updateCursor = event => {
      if (event.pointerType === 'touch') return;
      const bounds = stage.getBoundingClientRect();
      cursorDirection = directionAt(event.clientX, bounds);
      cursor.style.left = `${event.clientX - bounds.left}px`;
      cursor.style.top = `${event.clientY - bounds.top}px`;
      cursor.classList.toggle('is-left', cursorDirection < 0);
      updateCursorAvailability();
      cursor.classList.add('is-visible');
      stage.classList.add('is-pointer-visible');
    };

    stage.addEventListener('pointerenter', updateCursor);
    stage.addEventListener('pointermove', updateCursor);
    stage.addEventListener('pointerleave', () => {
      cursor.classList.remove('is-visible');
      stage.classList.remove('is-pointer-visible');
    });
    stage.addEventListener('click', event => {
      if (!event.detail) return;
      move(directionAt(event.clientX, stage.getBoundingClientRect()));
    });
    stage.addEventListener('keydown', event => {
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
      event.preventDefault();
      move(event.key === 'ArrowLeft' ? -1 : 1);
    });
    stage.addEventListener('touchstart', event => {
      touchStart = event.touches.length === 1 ? event.touches[0] : null;
    }, { passive: true });
    stage.addEventListener('touchcancel', () => { touchStart = null; });
    stage.addEventListener('touchend', event => {
      if (!touchStart) return;
      const end = event.changedTouches[0];
      const dx = end.clientX - touchStart.clientX;
      const dy = end.clientY - touchStart.clientY;
      touchStart = null;
      if (Math.abs(dx) <= 35 || Math.abs(dx) <= Math.abs(dy)) return;
      event.preventDefault();
      move(dx > 0 ? -1 : 1);
    }, { passive: false });
    window.addEventListener('resize', () => render());

    render();
    stage.classList.add('is-ready');
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initializePurchaseGallery, { once: true });
  } else {
    initializePurchaseGallery();
  }
})();
