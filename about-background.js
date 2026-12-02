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
