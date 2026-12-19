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

    /* ---------- Quote form: validate, POST to /api/quote, show success ---------- */
    const form = $("[data-quote-form]");
    if (form) {
      const success = $("[data-quote-success]");
      const status = $("[data-form-status]", form);
      const submit = $("[data-submit]", form);
      const ENDPOINT = form.getAttribute("action") || "/api/quote";
      const FALLBACK = 'Please call us at <a href="tel:5136479050">(513) 647-9050</a> (Cincinnati) or <a href="tel:6027599323">(602) 759-9323</a> (Arizona).';

      // On a service page, start with that service selected
      const PRESELECT = {
        "page-standard-cleaning": "Standard Cleaning",
        "page-deep-cleaning": "Deep Cleaning",
        "page-move-in-and-move-out": "Move-In / Move-Out Cleaning",
        "page-vacation-rental-airbnb": "Vacation Rental (Airbnb) Cleaning",
      };
      const pageClass = Array.from(document.body.classList).find((c) => PRESELECT[c]);
      if (pageClass) form.elements.service.value = PRESELECT[pageClass];

      const fieldBox = (name) => {
        const el = form.elements[name];
        const node = el instanceof RadioNodeList ? el[0] : el;
        return node && node.closest(".field");
      };
      const setError = (name, message) => {
        const box = fieldBox(name);
        if (!box) return;
        const err = $(".field-error", box);
        box.classList.toggle("has-error", Boolean(message));
        if (err) { err.textContent = message || ""; err.hidden = !message; }
        const inputs = $$("input, select, textarea", box);
        inputs.forEach((i) => {
          if (message) { i.setAttribute("aria-invalid", "true"); if (err) i.setAttribute("aria-describedby", err.id); }
          else i.removeAttribute("aria-invalid");
        });
      };

      const MESSAGES = {
        first_name: "Please enter your first name.",
        last_name: "Please enter your last name.",
        phone: "Please enter a valid phone number.",
        email: "Email addresses should follow the format user@domain.com.",
        location: "Please choose your city.",
        service: "Please choose a service.",
        timing: "Please choose how soon you need a clean.",
        recurring: "Please choose one option.",
      };
      const validate = (name) => {
        const el = form.elements[name];
        const value = (el.value || "").trim();
        let ok = Boolean(value);
        if (ok && name === "email") ok = /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(value);
        if (ok && name === "phone") ok = value.replace(/\D/g, "").length >= 10;
        setError(name, ok ? "" : MESSAGES[name]);
        return ok;
      };

      // Clear a field's error as soon as the visitor fixes it. This runs on input/change,
      // never on blur: removing a message on blur shifts the layout mid-click.
      Object.keys(MESSAGES).forEach((name) => {
        const el = form.elements[name];
        const nodes = el instanceof RadioNodeList ? Array.from(el) : [el];
        const recheck = () => fieldBox(name).classList.contains("has-error") && validate(name);
        nodes.forEach((n) => {
          n.addEventListener("change", recheck);
          n.addEventListener("input", recheck);
        });
      });

      const showStatus = (html) => { status.innerHTML = html; status.hidden = !html; };
      const busy = (on) => { submit.setAttribute("aria-busy", String(on)); submit.disabled = on; };

      form.addEventListener("submit", async (e) => {
        e.preventDefault();
        showStatus("");
        const invalid = Object.keys(MESSAGES).filter((name) => !validate(name));
        if (invalid.length) {
          const first = form.elements[invalid[0]];
          (first instanceof RadioNodeList ? first[0] : first).focus();
          showStatus("Please check the highlighted fields.");
          return;
        }

        busy(true);
        const data = Object.fromEntries(new FormData(form));
        try {
          const res = await fetch(ENDPOINT, {
            method: "POST",
            headers: { "Content-Type": "application/json", Accept: "application/json" },
            body: JSON.stringify(data),
          });
          const json = await res.json().catch(() => ({}));
          if (res.ok && json.ok) {
            $("[data-success-email]", success).textContent = data.email;
            form.hidden = true;
            success.hidden = false;
            success.focus();
            success.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "center" });
            window.dataLayer && window.dataLayer.push({ event: "quote_form_submit", service: data.service, location: data.location });
            return;
          }
          if (json.errors) Object.entries(json.errors).forEach(([name, msg]) => setError(name, msg));
          showStatus(`${json.error || "Something went wrong."} ${res.status >= 500 ? FALLBACK : ""}`);
        } catch (err) {
          showStatus(`We couldn't reach the server. ${FALLBACK}`);
        } finally {
          busy(false);
        }
      });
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
