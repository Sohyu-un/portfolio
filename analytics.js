(() => {
  const measurementId = 'G-BMHF5M8ZWP';
  const portfolioUrl = new URL('https://sohyu-un.github.io/portfolio/');
  if (location.origin !== portfolioUrl.origin || !location.pathname.startsWith(portfolioUrl.pathname)) return;

  window.dataLayer = window.dataLayer || [];
  function gtag() {
    window.dataLayer.push(arguments);
  }

  gtag('js', new Date());
  gtag('config', measurementId);

  const tag = document.createElement('script');
  tag.async = true;
  tag.src = `https://www.googletagmanager.com/gtag/js?id=${measurementId}`;
  document.head.append(tag);
})();
