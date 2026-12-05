(() => {
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  if (motion.matches || !Element.prototype.animate || !window.IntersectionObserver) return;

  const root = document.documentElement;
  root.classList.add('heading-fade-ready');
  if (location.hash) root.classList.add('heading-fade-initial-anchor');

  const duration = 850;
  const stagger = 130;
  const easing = 'cubic-bezier(0.22, 1, 0.36, 1)';
  const headingSelector = 'h1, h2, [data-heading-fade]';
  const active = new Map();

  function play(heading) {
    if (heading.hasAttribute('data-heading-fade-started')) return;

    const restore = [];
    const animations = [];
    const finish = () => {
      animations.forEach(animation => animation.cancel());
      restore.reverse().forEach(undo => undo());
      active.delete(heading);
    };
    const watch = () => {
      active.set(heading, finish);
      Promise.allSettled(animations.map(animation => animation.finished)).then(() => {
        if (active.has(heading)) finish();
      });
    };
    heading.dataset.headingFadeStarted = '';
    if (motion.matches) return;

    try {
      const styles = getComputedStyle(heading);
      if (heading.hasAttribute('data-heading-fade')) {
        const h2Size = styles.getPropertyValue('--heading-h2-font-size').trim();
        const threshold = h2Size.endsWith('rem')
          ? parseFloat(h2Size) * parseFloat(getComputedStyle(root).fontSize)
          : parseFloat(h2Size) || 32;
        if (parseFloat(styles.fontSize) <= threshold) return;
      }
      // SVG text needs to keep its native text nodes for the chart counter.
      if (heading instanceof SVGElement) {
        const animation = heading.animate(
          [{ opacity: 0, translate: '0 20px' }, { opacity: 1, translate: '0 0' }],
          { duration, easing, fill: 'backwards' }
        );
        animations.push(animation);
        active.set(heading, finish);
        animation.finished.then(finish, () => {});
        return;
      }
      // Keep the anonymous text item in icon-and-text flex headings as one item.
      if (styles.display.includes('flex')) {
        for (const node of [...heading.childNodes]) {
          if (node.nodeType !== Node.TEXT_NODE || !node.textContent.trim()) continue;
          const item = document.createElement('span');
          node.before(item);
          item.append(node);
          restore.push(() => item.replaceWith(node));
        }
      }

      const pieces = [];
      function collect(parent) {
        for (const node of [...parent.childNodes]) {
          if (node.nodeType === Node.TEXT_NODE && node.textContent.trim()) {
            const fragment = document.createDocumentFragment();
            const inserted = [];
            for (const part of node.textContent.split(/([\t\n\f\r ]+)/)) {
              if (!part) continue;
              if (/^[\t\n\f\r ]+$/.test(part)) {
                inserted.push(document.createTextNode(part));
              } else {
                const span = document.createElement('span');
                span.textContent = part;
                inserted.push(span);
                pieces.push(span);
              }
            }
            fragment.append(...inserted);
            node.replaceWith(fragment);
            restore.push(() => {
              inserted[0].before(node);
              inserted.forEach(piece => piece.remove());
            });
          } else if (node.nodeType === Node.ELEMENT_NODE) {
            if (node.matches('button, img')) pieces.push(node);
            else if (!node.matches('br')) collect(node);
          }
        }
      }
      collect(heading);

      if (heading.hasAttribute('data-heading-blur')) {
        pieces.forEach((piece, index) => {
          // Only animate opacity and blur so words inherit the color of their inline parent.
          animations.push(piece.animate(
            [{ opacity: 0, filter: 'blur(10px)' }, { opacity: 1, filter: 'blur(0)' }],
            { duration: 680, delay: index * 24, easing: 'ease', fill: 'backwards' }
          ));
        });
        watch();
        return;
      }

      const lineTolerance = parseFloat(styles.fontSize) / 2;
      const lines = [];
      for (const piece of pieces) {
        const rect = piece.getBoundingClientRect();
        const middle = rect.top + rect.height / 2;
        let line = lines.find(({ center }) => Math.abs(center - middle) < lineTolerance);
        if (!line) {
          line = { center: middle, pieces: [] };
          lines.push(line);
        }
        line.pieces.push(piece);
      }
      lines.sort((a, b) => a.center - b.center);

      const animate = (element, displacement, resting, delay) => {
        animations.push(element.animate(
          [{ opacity: 0, ...displacement }, { opacity: 1, ...resting }],
          { duration, delay, easing, fill: 'backwards' }
        ));
      };
      if (lines.length <= 1) {
        restore.reverse().forEach(undo => undo());
        restore.length = 0;
        animate(heading, { translate: '0 20px' }, { translate: '0 0' }, 0);
      } else {
        lines.forEach((line, index) => {
          for (const piece of line.pieces) {
            // Inline text needs a relative offset so it can move without changing line wrapping.
            if (getComputedStyle(piece).display === 'inline' && piece.tagName !== 'IMG') {
              piece.style.position = 'relative';
              animate(piece, { top: '20px' }, { top: '0px' }, index * stagger);
            } else {
              animate(piece, { translate: '0 20px' }, { translate: '0 0' }, index * stagger);
            }
          }
        });
      }
      watch();
    } catch {
      finish();
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    try {
      const fullHeading = 0.98;
      const tallHeading = 0.5;
      let initialViewReady = false;
      const canReveal = target => !target.closest('[data-photo][aria-hidden="true"]');
      const observer = new IntersectionObserver(entries => {
        for (const { target, intersectionRatio, boundingClientRect, rootBounds } of entries) {
          const threshold = boundingClientRect.height > (rootBounds?.height ?? window.innerHeight)
            ? tallHeading
            : fullHeading;
          if (!initialViewReady || intersectionRatio < threshold || !canReveal(target)) continue;
          observer.unobserve(target);
          play(target);
        }
      }, {
        // Keep the 20px rise on screen when a heading arrives from below.
        rootMargin: '0px 0px -32px 0px',
        threshold: [tallHeading, fullHeading]
      });
      const observeHeading = heading => {
        if (!heading.hasAttribute('data-heading-fade-started')) observer.observe(heading);
      };
      document.querySelectorAll(headingSelector).forEach(observeHeading);

      const initialObserver = new IntersectionObserver(entries => {
        initialObserver.disconnect();
        for (const { target, intersectionRatio } of entries) {
          if (intersectionRatio === 0 || !canReveal(target)) continue;
          observer.unobserve(target);
          play(target);
        }
      });
      const presentInitialView = () => requestAnimationFrame(() => requestAnimationFrame(() => {
        initialViewReady = true;
        root.classList.remove('heading-fade-initial-anchor');
        if (motion.matches) return;
        for (const heading of document.querySelectorAll(headingSelector)) {
          if (!heading.hasAttribute('data-heading-fade-started')) initialObserver.observe(heading);
        }
      }));
      if (document.readyState === 'complete') presentInitialView();
      else window.addEventListener('load', presentInitialView, { once: true });

      const additions = new MutationObserver(records => {
        for (const { addedNodes, target, type } of records) {
          if (type === 'attributes' && target.matches('[data-photo]:not([aria-hidden="true"])')) {
            target.querySelectorAll(headingSelector).forEach(heading => {
              observer.unobserve(heading);
              observeHeading(heading);
            });
          }
          for (const node of addedNodes) {
            if (node.nodeType !== Node.ELEMENT_NODE || !node.isConnected) continue;
            if (node.matches(headingSelector)) observeHeading(node);
            node.querySelectorAll(headingSelector).forEach(observeHeading);
          }
        }
      });
      additions.observe(document.body, {
        childList: true, subtree: true, attributes: true, attributeFilter: ['aria-hidden']
      });
      motion.addEventListener('change', () => {
        if (!motion.matches) return;
        observer.disconnect();
        initialObserver.disconnect();
        additions.disconnect();
        active.forEach(finish => finish());
        root.classList.remove('heading-fade-ready', 'heading-fade-initial-anchor');
      });
    } catch {
      root.classList.remove('heading-fade-ready', 'heading-fade-initial-anchor');
    }
  }, { once: true });
})();
