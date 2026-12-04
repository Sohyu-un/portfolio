{
  const siteHeader = document.querySelector("header.site-header, header.header");

  if (siteHeader) {
    const getScrollPosition = () => {
      const scroller = document.scrollingElement;
      const maxScroll = scroller.scrollHeight - scroller.clientHeight;
      return Math.max(0, Math.min(window.scrollY, maxScroll));
    };

    let previousScroll = getScrollPosition();

    window.addEventListener("scroll", () => {
      const currentScroll = getScrollPosition();

      if (currentScroll !== previousScroll || currentScroll === 0) {
        siteHeader.classList.toggle("is-hidden-on-scroll", currentScroll > previousScroll);
      }

      previousScroll = currentScroll;
    }, { passive: true });

    window.addEventListener("pageshow", () => {
      previousScroll = getScrollPosition();
      siteHeader.classList.remove("is-hidden-on-scroll");
    });
  }
}
