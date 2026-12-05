(() => {
  const section = document.querySelector('.about-background');
  const controls = section.querySelectorAll('[data-interest]');
  const photos = new Map(
    Array.from(section.querySelectorAll('[data-photo]'), photo => [photo.dataset.photo, photo])
  );
  const defaultInterest = 'designer';
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let selected = defaultInterest;
  let requested = defaultInterest;
  let current = photos.get(defaultInterest);
  let base = current;
  let layer = 0;

  const ready = new Map(Array.from(photos, ([interest, photo]) => {
    const image = photo instanceof HTMLImageElement ? photo : photo.querySelector(':scope > img');
    return [interest, image ? image.decode().then(() => true, () => false) : Promise.resolve(true)];
  }));

  function settlePhoto() {
    base.classList.remove('is-base');
    current.classList.add('is-base');
    base = current;
  }

  section.querySelector('#background-preview').addEventListener('transitionend', event => {
    if (event.target === current && event.propertyName === 'opacity') settlePhoto();
  });

  async function show(interest) {
    requested = interest;
    controls.forEach(control => {
      control.setAttribute('aria-pressed', String(control.dataset.interest === interest));
    });

    const next = photos.get(interest);
    if (next === current || !(await ready.get(interest)) || requested !== interest) return;

    current.classList.remove('is-current');
    current.setAttribute('aria-hidden', 'true');
    // Keep the base underneath so returning to it fades out the preview.
    if (next !== base) next.style.zIndex = ++layer;
    next.classList.add('is-current');
    next.removeAttribute('aria-hidden');
    current = next;
    if (next === base || reducedMotion.matches) settlePhoto();
  }

  const title = section.querySelector('#about-title');
  const intro = section.querySelector('.about-background-intro');
  const phrases = Array.from(intro.querySelectorAll('[data-interest]'));
  function startEntrance() {
    if (reducedMotion.matches || typeof title.animate !== 'function') return;

    const originalTitle = Array.from(title.childNodes);
    const animations = [];
    const timers = [];
    const wordDuration = 800;
    const wordDelay = index => 300 + index * 28;
    const interestHold = 1200;
    const easing = 'cubic-bezier(.16,1,.3,1)';
    let words = [];
    let startedAt;
    let active = true;

    function restoreText() {
      animations.splice(0).forEach(animation => animation.cancel());
      title.replaceChildren(...originalTitle);
      words.splice(0).forEach(word => word.replaceWith(...word.childNodes));
      intro.normalize();
    }

    function animate(element, frames, duration, delay, elapsed, timing) {
      const animation = element.animate(frames, { duration, delay, easing: timing, fill: 'both' });
      animation.currentTime = elapsed;
      animations.push(animation);
    }

    function animateTitle(elapsed) {
      const lines = [];
      const range = document.createRange();
      const tolerance = parseFloat(getComputedStyle(title).lineHeight) / 2;
      let lineTop;
      for (const node of originalTitle) {
        if (node.nodeName === 'BR') {
          lineTop = undefined;
          continue;
        }
        const text = node.nodeType === Node.TEXT_NODE ? node : node.firstChild;
        for (const match of text.data.matchAll(/\s*\S+/g)) {
          const word = match[0].trimStart();
          const end = match.index + match[0].length;
          range.setStart(text, end - word.length);
          range.setEnd(text, end);
          const { top } = range.getBoundingClientRect();
          if (lineTop === undefined || Math.abs(top - lineTop) > tolerance) {
            lines.push([]);
            lineTop = top;
          }
          const part = document.createTextNode(match[0]);
          if (node === text) lines.at(-1).push(part);
          else {
            const styled = node.cloneNode(false);
            styled.append(part);
            lines.at(-1).push(styled);
          }
        }
      }
      title.replaceChildren(...lines.map((line, index) => {
        const mask = document.createElement('span');
        const inner = document.createElement('span');
        mask.className = 'about-intro-line';
        inner.append(...line);
        mask.append(inner);
        animate(inner, [{ transform: 'translateY(105%)' }, { transform: 'translateY(0)' }],
          900, index * 110, elapsed, easing);
        return mask;
      }));
    }

    function splitAndAnimate(elapsed) {
      restoreText();
      animateTitle(elapsed);
      const walker = document.createTreeWalker(intro, NodeFilter.SHOW_TEXT);
      const textNodes = [];
      while (walker.nextNode()) textNodes.push(walker.currentNode);
      for (const node of textNodes) {
        if (!node.data.trim()) continue;
        const parts = node.data.split(/(\s+)/).filter(Boolean).map(part => {
          if (!part.trim()) return document.createTextNode(part);
          const word = document.createElement('span');
          word.textContent = part;
          animate(word, [{ opacity: 0, filter: 'blur(10px)' }, { opacity: 1, filter: 'blur(0)' }],
            wordDuration, wordDelay(words.length), elapsed, 'ease');
          words.push(word);
          return word;
        });
        node.replaceWith(...parts);
      }
    }

    function resize() {
      if (startedAt !== undefined) splitAndAnimate(performance.now() - startedAt);
    }

    function finish(smooth = false) {
      if (!active) return;
      active = false;
      timers.forEach(clearTimeout);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pagehide', finish);
      reducedMotion.removeEventListener('change', motionChanged);
      section.removeEventListener('pointerover', interruptPointer, true);
      section.removeEventListener('focus', finish, true);
      section.removeEventListener('click', finish, true);
      restoreText();
      section.classList.toggle('about-intro-settled', smooth === true);
      section.classList.remove('about-intro-pending', 'about-intro-playing');
      phrases.forEach(phrase => phrase.classList.remove('is-intro-lit'));
      show(defaultInterest);
    }

    function motionChanged(event) {
      if (event.matches) finish();
    }

    function interruptPointer(event) {
      if (event.pointerType !== 'touch') finish();
    }

    section.classList.remove('about-intro-settled');
    section.classList.add('about-intro-pending');
    window.addEventListener('pagehide', finish);
    section.addEventListener('pointerover', interruptPointer, true);
    section.addEventListener('focus', finish, true);
    section.addEventListener('click', finish, true);
    reducedMotion.addEventListener('change', motionChanged);
    (document.fonts?.ready ?? Promise.resolve()).then(() => {
      if (!active) return;
      startedAt = performance.now();
      splitAndAnimate(0);
      section.classList.replace('about-intro-pending', 'about-intro-playing');
      window.addEventListener('resize', resize);

      let lightAt = wordDelay(words.length - 1) + wordDuration + 50;
      for (const phrase of phrases) {
        timers.push(setTimeout(() => {
          phrases.forEach(button => button.classList.toggle('is-intro-lit', button === phrase));
          show(phrase.dataset.interest);
        }, lightAt));
        lightAt += interestHold;
      }
      timers.push(setTimeout(() => finish(true), lightAt));
    }).catch(finish);
  }

  startEntrance();
  window.addEventListener('pageshow', event => {
    if (!event.persisted) return;
    selected = defaultInterest;
    show(selected);
    startEntrance();
  });

  controls.forEach(control => {
    const interest = control.dataset.interest;
    control.addEventListener('pointerenter', event => {
      if (event.pointerType !== 'touch') show(interest);
    });
    control.addEventListener('pointerleave', event => {
      if (event.pointerType !== 'touch') show(selected);
    });
    control.addEventListener('focus', () => {
      if (control.matches(':focus-visible')) show(interest);
    });
    control.addEventListener('blur', () => {
      if (requested === interest) show(selected);
    });
    control.addEventListener('click', () => {
      selected = interest;
      show(selected);
    });
  });
})();
