/**
 * Site-wide behaviour: mobile navigation, scroll reveal animations and service pre-selection
 * on the contact form (e.g. /contact?service=cctv-installation).
 */
(() => {
  "use strict";

  function initNavigation() {
    const toggle = document.querySelector(".nav-toggle");
    const menu = document.querySelector(".menu");
    if (!toggle || !menu) return;

    const setOpen = (open) => {
      menu.classList.toggle("open", open);
      toggle.setAttribute("aria-expanded", String(open));
      toggle.setAttribute("aria-label", open ? "Close navigation" : "Open navigation");
    };

    toggle.addEventListener("click", () => setOpen(!menu.classList.contains("open")));
    menu.querySelectorAll("a").forEach((link) => link.addEventListener("click", () => setOpen(false)));
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && menu.classList.contains("open")) {
        setOpen(false);
        toggle.focus();
      }
    });
  }

  function preselectService() {
    const select = document.querySelector("#service");
    const slug = new URLSearchParams(window.location.search).get("service");
    if (!select || !slug) return;

    const match = Array.from(select.options).find((option) => option.dataset.slug === slug.toLowerCase());
    if (match) select.value = match.value;
  }

  /**
   * Scroll reveal. Directions follow the layout: in two-column rows the left
   * column enters from the left and the right column from the right (images
   * are wiped in), grids rise in a staggered sequence, CTAs settle in.
   */
  function initReveal() {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce || !("IntersectionObserver" in window)) return;

    const all = (selector) => Array.from(document.querySelectorAll(selector));
    const isMedia = (el) => el.matches(".media, .showcase-grid, .video-card");
    const mark = (el, direction, delay = 0) => {
      if (!el || el.dataset.reveal || el.closest("[data-reveal]") || el.querySelector("[data-reveal]")) return;
      el.dataset.reveal = direction;
      if (delay) el.style.setProperty("--d", delay + "ms");
    };

    // Grids: staggered rise, restarting every row of up to 4 items
    all(".trust-grid, .service-grid, .process, .feature-grid, .stats, .gallery, .footer-grid").forEach((grid) => {
      Array.from(grid.children).forEach((item, i) => mark(item, "up", (i % 4) * 90));
    });

    // Two-column rows: opposite directions
    all(".split, .showcase, .video-layout, .contact-grid").forEach((row) => {
      const [first, second] = row.children;
      if (first) mark(first, isMedia(first) ? "wipe-left" : "left");
      if (second) mark(second, isMedia(second) ? "wipe-right" : "right", 120);
    });

    all(".section-head").forEach((el) => mark(el, "up"));
    all(".cta").forEach((el) => mark(el, "zoom"));

    // Anything else inside regular sections
    all("section:not(.hero):not(.page-hero) > .container > *").forEach((el) => mark(el, "up"));

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          observer.unobserve(entry.target);
          const el = triggers.get(entry.target) || entry.target;
          el.classList.add("is-in");
          // Hand the element back to its normal styles (hover effects etc.)
          const delay = parseInt(el.style.getPropertyValue("--d"), 10) || 0;
          window.setTimeout(() => {
            el.removeAttribute("data-reveal");
            el.classList.remove("is-in");
            el.style.removeProperty("--d");
          }, delay + 1700);
        });
      },
      { threshold: 0.12, rootMargin: "0px 0px -8% 0px" },
    );

    // Wiped elements start fully clipped, which browsers treat as invisible,
    // so they are triggered by their (visible) parent row instead.
    const triggers = new Map();
    all("[data-reveal]").forEach((el) => {
      if (el.dataset.reveal.startsWith("wipe") && el.parentElement) {
        // Clipped images would never be picked up by native lazy loading
        el.querySelectorAll("img[loading='lazy']").forEach((img) => (img.loading = "eager"));
        triggers.set(el.parentElement, el);
        observer.observe(el.parentElement);
      } else {
        observer.observe(el);
      }
    });
  }

  /** Slide the floating quick-contact buttons away once the footer (which repeats the contact details) is in view. */
  function initQuickActions() {
    const actions = document.querySelector(".mobile-actions");
    const footer = document.querySelector(".footer");
    if (!actions || !footer || !("IntersectionObserver" in window)) return;
    new IntersectionObserver(([entry]) => actions.classList.toggle("is-hidden", entry.isIntersecting), {
      threshold: 0,
      rootMargin: "0px 0px -40px 0px",
    }).observe(footer);
  }

  // Each feature runs on its own, so a problem in one never stops the others.
  [initNavigation, initQuickActions, preselectService, initReveal].forEach((init) => {
    try {
      init();
    } catch (error) {
      console.error(error);
    }
  });
})();
