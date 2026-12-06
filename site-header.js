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

{
  const toggle = document.querySelector(".sk-menu-toggle");

  if (toggle) {
    const header = toggle.parentElement;
    const nav = document.getElementById(toggle.getAttribute("aria-controls"));
    const mobile = matchMedia("(max-width: 640px)");
    const setOpen = open => {
      toggle.setAttribute("aria-expanded", String(open));
      header.classList.toggle("is-menu-open", open);
    };

    toggle.addEventListener("click", () => setOpen(toggle.getAttribute("aria-expanded") !== "true"));
    nav.addEventListener("click", event => {
      if (!event.target.closest("a")) return;
      if (mobile.matches) toggle.focus();
      setOpen(false);
    });
    document.addEventListener("click", event => {
      if (!header.contains(event.target)) setOpen(false);
    });
    document.addEventListener("keydown", event => {
      if (event.key === "Escape" && toggle.getAttribute("aria-expanded") === "true") {
        setOpen(false);
        toggle.focus();
      }
    });
    mobile.addEventListener("change", () => setOpen(false));
  }
}
