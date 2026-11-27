// Setlist website: entrance and reveal motion, the small looping demos, and the waitlist form.
(() => {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Header gets a hairline once the page has scrolled.
  const head = document.querySelector(".site-head");
  const onScroll = () => head && head.classList.toggle("scrolled", scrollY > 8);
  addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  // Sections rise into view once. Without the observer, everything simply shows.
  const reveal = document.querySelectorAll("[data-reveal]");
  if (!("IntersectionObserver" in window) || reduce) {
    reveal.forEach((el) => el.classList.add("in"));
  } else {
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); }
    }, { rootMargin: "0px 0px -12% 0px", threshold: 0.12 });
    reveal.forEach((el) => io.observe(el));
  }

  // Runs a demo only while it is on screen, so nothing works in the background.
  function whileVisible(el, start, stop) {
    if (!el) return;
    if (reduce || !("IntersectionObserver" in window)) { start(true); return; }
    new IntersectionObserver(([e]) => (e.isIntersecting ? start(false) : stop())).observe(el);
  }

  const fmt = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

  // Logger demo: the sets get checked one by one, the rest timer appears, then it starts again.
  const logger = document.querySelector("[data-logger]");
  if (logger) {
    const sets = [...logger.querySelectorAll(".set")];
    const bar = logger.querySelector("[data-progress]");
    const rest = logger.querySelector("[data-rest]");
    const restTime = logger.querySelector("[data-rest-time]");
    const clock = logger.querySelector("[data-clock]");
    let timers = [], seconds = 724;
    const later = (fn, ms) => timers.push(setTimeout(fn, ms));
    const clear = () => { timers.forEach(clearTimeout); timers = []; };
    const show = (done) => {
      sets.forEach((s, i) => s.classList.toggle("done", i < done));
      bar.style.setProperty("--done", `${(done / 12) * 100}%`);
    };
    const cycle = () => {
      show(0); rest.classList.remove("show");
      sets.forEach((_, i) => later(() => {
        show(i + 1);
        rest.classList.add("show");
        let left = 120;
        restTime.textContent = fmt(left);
        for (let t = 1; t <= 3; t++) later(() => { restTime.textContent = fmt(left - t); }, t * 300);
      }, 900 + i * 1500));
      later(cycle, 900 + sets.length * 1500 + 1800);
    };
    const tick = setInterval(() => { if (!reduce) clock.textContent = fmt(++seconds); }, 1000);
    whileVisible(logger, (still) => { clear(); if (still) { show(2); rest.classList.add("show"); } else cycle(); }, clear);
    void tick;
  }

  // Suggestion cards: the three take turns at the front.
  const chips = document.querySelector("[data-chips]");
  if (chips) {
    let i = 2, id;
    const items = [...chips.children];
    whileVisible(chips, (still) => {
      if (still) return;
      clearInterval(id);
      id = setInterval(() => { i = (i + 1) % items.length; items.forEach((c, n) => c.classList.toggle("faded", n === i)); }, 2800);
    }, () => clearInterval(id));
  }

  // Lock Screen demo: the rest timer counts down and starts over.
  const live = document.querySelector("[data-live]");
  if (live) {
    const label = live.querySelector("[data-live-time]");
    let left = 90, id;
    const draw = () => { label.textContent = fmt(left); live.style.setProperty("--rest", String(100 - (left / 90) * 100)); };
    draw();
    whileVisible(live, (still) => {
      if (still) return;
      clearInterval(id);
      id = setInterval(() => { left = left <= 1 ? 90 : left - 1; draw(); }, 1000);
    }, () => clearInterval(id));
  }

  // Arrow buttons scroll the updates by one card.
  const updates = document.querySelector("[data-updates]");
  document.querySelectorAll("[data-scroll]").forEach((b) => b.addEventListener("click", () => {
    const card = updates.querySelector(".update");
    updates.scrollBy({ left: Number(b.dataset.scroll) * (card.offsetWidth + 20), behavior: reduce ? "auto" : "smooth" });
  }));

  // Waitlist: saves the email in Setlist's database. Only adding is allowed; nobody can read the list from here.
  const cfg = window.SETLIST || {};
  const ready = cfg.supabaseUrl && !cfg.supabaseUrl.startsWith("@@");
  document.querySelectorAll("[data-signup]").forEach((form) => {
    const note = form.nextElementSibling;
    const original = note.innerHTML;
    const say = (text, kind) => { note.textContent = text; note.className = `signup-note ${kind || ""}`.trim(); };
    form.addEventListener("submit", async (ev) => {
      ev.preventDefault();
      const input = form.elements.email;
      const email = input.value.trim().toLowerCase();
      if (form.elements.company.value) return; // a bot filled the hidden field
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || email.length > 254) {
        say("Enter an email address like name@example.com.", "error");
        input.setAttribute("aria-invalid", "true");
        input.focus();
        return;
      }
      input.removeAttribute("aria-invalid");
      if (!ready) { say("Sign-ups open soon. Write to support@setlist.services in the meantime.", "error"); return; }
      const button = form.querySelector("button");
      button.disabled = true;
      say("Saving…");
      try {
        const res = await fetch(`${cfg.supabaseUrl}/rest/v1/waitlist`, {
          method: "POST",
          headers: { apikey: cfg.supabaseKey, "Content-Type": "application/json", Prefer: "return=minimal" },
          body: JSON.stringify({ email }),
        });
        if (res.ok || res.status === 409) {
          say(res.ok ? "You’re on the list. We’ll write the day Setlist launches." : "You’re already on the list.", "ok");
          form.reset();
        } else {
          throw new Error(String(res.status));
        }
      } catch {
        say("That didn’t work. Try again, or write to support@setlist.services.", "error");
      } finally {
        button.disabled = false;
      }
    });
    form.elements.email.addEventListener("input", () => { if (note.classList.contains("error")) { note.innerHTML = original; note.className = "signup-note"; } });
  });
})();
