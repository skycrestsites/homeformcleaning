/* HomeForm Cleaning: site behaviour (no dependencies) */
(function () {
  "use strict";
  document.documentElement.classList.add("js");

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  document.addEventListener("DOMContentLoaded", () => {
    /* ---------- "Book Now" links: stay on the page when it has its own booking section ---------- */
    if (document.getElementById("book")) {
      $$("a[data-book]").forEach((a) => a.setAttribute("href", "#book"));
    }

    /* ---------- Sticky header shadow ---------- */
    const header = $("[data-header]");
    const onScroll = () => header && header.classList.toggle("is-scrolled", window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });

    /* ---------- Desktop dropdown ---------- */
    $$("[data-dropdown]").forEach((folder) => {
      const btn = $("button", folder);
      let closeTimer;
      const open = () => { clearTimeout(closeTimer); folder.classList.add("is-open"); btn.setAttribute("aria-expanded", "true"); };
      const close = () => { folder.classList.remove("is-open"); btn.setAttribute("aria-expanded", "false"); };
      btn.addEventListener("click", () => (folder.classList.contains("is-open") ? close() : open()));
      if (window.matchMedia("(hover: hover)").matches) {
        folder.addEventListener("mouseenter", open);
        folder.addEventListener("mouseleave", () => { closeTimer = setTimeout(close, 160); });
      }
      folder.addEventListener("focusout", (e) => { if (!folder.contains(e.relatedTarget)) close(); });
      folder.addEventListener("keydown", (e) => { if (e.key === "Escape") { close(); btn.focus(); } });
      document.addEventListener("click", (e) => { if (!folder.contains(e.target)) close(); });
    });

    /* ---------- Mobile menu ---------- */
    const toggle = $("[data-menu-toggle]");
    const menu = $("[data-mobile-menu]");
    const label = $("[data-menu-label]");
    if (toggle && menu) {
      const setMenu = (isOpen) => {
        toggle.setAttribute("aria-expanded", String(isOpen));
        menu.hidden = !isOpen;
        document.body.classList.toggle("menu-open", isOpen);
        if (label) label.textContent = isOpen ? "Close Menu" : "Open Menu";
      };
      toggle.addEventListener("click", () => setMenu(menu.hidden));
      menu.addEventListener("click", (e) => { if (e.target.closest("a")) setMenu(false); });
      document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !menu.hidden) { setMenu(false); toggle.focus(); } });
      window.addEventListener("resize", () => { if (window.innerWidth > 1080 && !menu.hidden) setMenu(false); });

      $$(".mobile-folder-btn", menu).forEach((btn) => {
        const list = document.getElementById(btn.getAttribute("aria-controls"));
        // Open the Services list by default when a service page is showing
        if (btn.closest("[data-active]")) { btn.setAttribute("aria-expanded", "true"); list.hidden = false; }
        btn.addEventListener("click", () => {
          const isOpen = btn.getAttribute("aria-expanded") === "true";
          btn.setAttribute("aria-expanded", String(!isOpen));
          list.hidden = isOpen;
        });
      });
    }

    /* ---------- Hero background video ---------- */
    const video = $("[data-hero-video]");
    const videoToggle = $("[data-video-toggle]");
    const saveData = navigator.connection && navigator.connection.saveData;
    if (video && !reduceMotion && !saveData) {
      const small = window.matchMedia("(max-width: 760px)").matches;
      video.src = small ? video.dataset.srcMobile : video.dataset.src;
      video.addEventListener("playing", () => video.classList.add("is-playing"), { once: true });
      const tryPlay = () => video.play().catch(() => {});
      video.load();
      tryPlay();
      if (videoToggle) {
        videoToggle.hidden = false;
        videoToggle.addEventListener("click", () => {
          const paused = videoToggle.getAttribute("aria-pressed") === "true";
          if (paused) { tryPlay(); } else { video.pause(); }
          videoToggle.setAttribute("aria-pressed", String(!paused));
          $(".sr-only", videoToggle).textContent = paused ? "Pause background video" : "Play background video";
        });
      }
      // Pause when the hero is off screen to save battery
      if ("IntersectionObserver" in window) {
        new IntersectionObserver(([entry]) => {
          if (videoToggle && videoToggle.getAttribute("aria-pressed") === "true") return;
          entry.isIntersecting ? tryPlay() : video.pause();
        }).observe(video);
      }
    }

    /* ---------- Checklist: expand / collapse all ---------- */
    $$("[data-checklist]").forEach((list) => {
      const btn = $("[data-expand-all]", list);
      const items = $$("details", list);
      if (!btn) return;
      const sync = () => {
        const allOpen = items.every((d) => d.open);
        btn.textContent = allOpen ? "Collapse all" : "Expand all";
        btn.setAttribute("aria-pressed", String(allOpen));
      };
      btn.addEventListener("click", () => {
        const allOpen = items.every((d) => d.open);
        items.forEach((d) => { d.open = !allOpen; });
        sync();
      });
      items.forEach((d) => d.addEventListener("toggle", sync));
      sync();
    });

    /* ---------- Scroll reveal ---------- */
    const reveals = $$(".reveal");
    if (reduceMotion || !("IntersectionObserver" in window)) {
      reveals.forEach((el) => el.classList.add("is-visible"));
    } else {
      const io = new IntersectionObserver(
        (entries) => entries.forEach((entry) => {
          if (entry.isIntersecting) { entry.target.classList.add("is-visible"); io.unobserve(entry.target); }
        }),
        { rootMargin: "0px 0px -8% 0px", threshold: 0.08 }
      );
      reveals.forEach((el) => io.observe(el));
    }

    /* ---------- Reviews widget (Elfsight): load the script only when the section nears the screen ---------- */
    const widget = $("[class^='elfsight-app-']");
    if (widget) {
      const load = () => {
        if (document.querySelector("script[data-elfsight]")) return;
        const s = document.createElement("script");
        s.src = "https://static.elfsight.com/platform/platform.js";
        s.async = true;
        s.dataset.elfsight = "";
        document.body.appendChild(s);
      };
      if ("IntersectionObserver" in window) {
        const wio = new IntersectionObserver((entries) => {
          if (entries.some((e) => e.isIntersecting)) { load(); wio.disconnect(); }
        }, { rootMargin: "800px 0px" });
        wio.observe(widget);
      } else {
        load();
      }
    }

    /* ---------- Back to top ---------- */
    $$("[data-to-top]").forEach((a) =>
      a.addEventListener("click", (e) => {
        e.preventDefault();
        window.scrollTo({ top: 0, behavior: reduceMotion ? "auto" : "smooth" });
      })
    );
  });
})();
