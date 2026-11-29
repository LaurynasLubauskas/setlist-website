// Setlist website: entrance and reveal motion, the small looping demos, and the waitlist form.
(() => {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

  // The floating nav: firmer glass once scrolled, tucks away while scrolling down and returns on the way
  // up, and a hairline along its bottom shows how far down the page you are.
  const head = document.querySelector(".site-head");
  const progress = head && head.querySelector(".nav-progress");
  let lastY = scrollY;
  const onScroll = () => {
    if (!head) return;
    const y = scrollY;
    head.classList.toggle("scrolled", y > 8);
    if (!reduce && Math.abs(y - lastY) > 6) {
      head.classList.toggle("hide", y > lastY && y > 240 && !head.contains(document.activeElement));
      lastY = y;
    }
    const max = document.documentElement.scrollHeight - innerHeight;
    if (progress) progress.style.setProperty("--p", max > 0 ? Math.min(1, y / max).toFixed(3) : 0);
  };
  addEventListener("scroll", onScroll, { passive: true });
  head && head.addEventListener("focusin", () => head.classList.remove("hide"));
  onScroll();

  // A soft highlight slides to the link under the pointer, and rests on the section you're reading.
  const links = head && head.querySelector(".nav-links");
  if (links) {
    const pill = links.querySelector(".nav-pill");
    const items = [...links.querySelectorAll("a")];
    let current = items.find((a) => a.getAttribute("aria-current") === "page") || null;
    const moveTo = (a) => {
      if (!a) { pill.style.opacity = 0; return; }
      pill.style.left = `${a.offsetLeft}px`;
      pill.style.width = `${a.offsetWidth}px`;
      pill.style.opacity = 1;
    };
    items.forEach((a) => {
      a.addEventListener("mouseenter", () => moveTo(a));
      a.addEventListener("focus", () => moveTo(a));
    });
    links.addEventListener("mouseleave", () => moveTo(current));
    links.addEventListener("focusout", () => moveTo(current));

    const targets = items
      .map((a) => [a, a.hash && a.pathname === location.pathname ? document.querySelector(a.hash) : null])
      .filter(([, el]) => el);
    if (targets.length) {
      let queued = false;
      const spy = () => {
        queued = false;
        const mid = innerHeight * 0.4;
        let on = null;
        for (const [a, el] of targets) {
          const r = el.getBoundingClientRect();
          if (r.top <= mid && r.bottom > mid) on = a;
        }
        if (on === current) return;
        items.forEach((a) => a.classList.toggle("active", a === on));
        current = on;
        if (!links.matches(":hover")) moveTo(current);
      };
      addEventListener("scroll", () => { if (!queued) { queued = true; requestAnimationFrame(spy); } }, { passive: true });
      spy();
    }
    requestAnimationFrame(() => moveTo(current));
  }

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

  // Smooth scrolling. Wheel and trackpad input moves a target, and the page eases toward it every frame
  // with frame-rate independent damping, so it glides the same at 60 Hz and 120 Hz. Links within the
  // page glide there too. Touch screens, the keyboard and reduced motion keep the system's scrolling.
  const glide = (() => {
    if (reduce || !matchMedia("(pointer: fine)").matches) return null;
    const root = document.documentElement;
    const DAMPING = 7.5;                 // higher settles faster; about 0.12 of the gap each frame at 60 Hz
    let target = scrollY, current = scrollY, raf = 0, last = 0, tween = null, wrote = scrollY;
    const max = () => root.scrollHeight - innerHeight;
    const clamp = (v) => Math.max(0, Math.min(max(), v));
    const write = (y) => { wrote = Math.round(y); scrollTo({ top: y, behavior: "instant" }); };
    const stop = () => { cancelAnimationFrame(raf); raf = 0; tween = null; target = current = scrollY; };
    const frame = (now) => {
      const dt = Math.min(0.05, (now - (last || now)) / 1000) || 1 / 60;
      last = now;
      if (tween) {
        const t = Math.min(1, (now - tween.start) / tween.duration);
        const e = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;   // ease in and out
        current = tween.from + (tween.to - tween.from) * e;
        if (t === 1) { tween = null; target = current; }
      } else {
        current += (target - current) * (1 - Math.exp(-DAMPING * dt));
        if (Math.abs(target - current) < 0.3) current = target;
      }
      write(current);
      raf = tween || current !== target ? requestAnimationFrame(frame) : 0;
      if (!raf) last = 0;
    };
    const run = () => { if (!raf) { last = 0; raf = requestAnimationFrame(frame); } };

    addEventListener("wheel", (e) => {
      if (e.ctrlKey || e.defaultPrevented || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
      if (e.target.closest?.("[data-updates], textarea, select")) return;
      e.preventDefault();
      const dy = e.deltaMode === 1 ? e.deltaY * 40 : e.deltaMode === 2 ? e.deltaY * innerHeight : e.deltaY;
      if (!raf) target = current = scrollY;
      if (tween) { tween = null; target = current; }
      target = clamp(target + dy);
      run();
    }, { passive: false });

    // The scrollbar, the keyboard or a find-in-page jump take over at once.
    addEventListener("scroll", () => { if (!raf || Math.abs(scrollY - wrote) > 3) { if (raf) stop(); target = current = scrollY; } }, { passive: true });
    ["mousedown", "keydown", "touchstart"].forEach((t) => addEventListener(t, () => raf && stop(), { passive: true }));

    return (y) => {
      if (!raf) current = scrollY;
      const to = clamp(y), dist = Math.abs(to - current);
      tween = { from: current, to, start: performance.now(), duration: Math.min(1400, 550 + dist * 0.18) };
      target = to;
      run();
    };
  })();

  // Links to a part of this page glide there, then move focus for keyboard and screen reader users.
  document.addEventListener("click", (e) => {
    const a = e.target.closest?.('a[href^="#"]');
    if (!glide || !a || e.metaKey || e.ctrlKey || e.shiftKey) return;
    const id = decodeURIComponent(a.getAttribute("href").slice(1));
    const el = id ? document.getElementById(id) : null;
    if (!el) return;
    e.preventDefault();
    glide(el.getBoundingClientRect().top + scrollY - 80);
    history.pushState(null, "", `#${id}`);
    if (!el.hasAttribute("tabindex")) el.setAttribute("tabindex", "-1");
    el.focus({ preventScroll: true });
  });

  // Stronger every week: as the section scrolls by, the line draws upward, the dot rides its tip and
  // the number counts from 90 to 108 kg. With reduced motion, the finished chart simply shows.
  const climb = document.querySelector("[data-climb]");
  if (climb) {
    const line = climb.querySelector("[data-climb-line]");
    const area = climb.querySelector("[data-climb-area]");
    const dot = climb.querySelector("[data-climb-dot]");
    const value = climb.querySelector("[data-climb-value]");
    const up = climb.querySelector("[data-climb-up]");
    const len = line.getTotalLength();
    const FROM = 90, TO = 108;
    line.style.strokeDasharray = `${len}`;
    let last = -1, ticking = false;
    const N = 240;
    const pts = Array.from({ length: N + 1 }, (_, i) => { const q = line.getPointAtLength((len * i) / N); return [q.x.toFixed(1), q.y.toFixed(1)]; });
    const draw = (p) => {
      if (p === last) return;
      last = p;
      const n = Math.round(p * N), [x, y] = pts[n];
      line.style.strokeDashoffset = String(len * (1 - p));
      dot.setAttribute("cx", x);
      dot.setAttribute("cy", y);
      area.setAttribute("d", n ? `M${pts.slice(0, n + 1).map((q) => q.join(" ")).join(" L")} L${x} 180 L10 180 Z` : "");
      const kg = Math.round(FROM + (TO - FROM) * p);
      value.textContent = kg;
      up.textContent = `▲ ${kg - FROM} kg`;
    };
    const progress = () => {
      const r = climb.getBoundingClientRect();
      const travel = climb.offsetHeight - innerHeight;
      if (travel <= 0) return 1;
      // Starts once the pinned chart reaches the top, finishes a little before the pin lets go.
      return Math.min(1, Math.max(0, -r.top / (travel * 0.85)));
    };
    if (reduce) draw(1);
    else {
      const update = () => { ticking = false; draw(Math.round(progress() * 1000) / 1000); };
      addEventListener("scroll", () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
      addEventListener("resize", update);
      update();
    }
  }

  // How it works: the step in the middle of the screen lights up, and the phone shows its screen.
  const how = document.querySelector("[data-how]");
  if (how) {
    const steps = [...how.querySelectorAll("[data-how-step]")];
    const screens = [...how.querySelectorAll("[data-how-screen]")];
    const pick = (n) => {
      steps.forEach((s) => s.classList.toggle("active", s.dataset.howStep === n));
      screens.forEach((s) => s.classList.toggle("active", s.dataset.howScreen === n));
    };
    if ("IntersectionObserver" in window) {
      const io = new IntersectionObserver((entries) => {
        for (const e of entries) if (e.isIntersecting) pick(e.target.dataset.howStep);
      }, { rootMargin: "-45% 0px -45% 0px" });
      steps.forEach((s) => io.observe(s));
    }
    steps.forEach((s) => s.addEventListener("click", () => pick(s.dataset.howStep)));
  }

  // Try a suggestion: the same rules as the app's TrainingEngine, for a target of 8 to 12 reps.
  const demo = document.querySelector("[data-demo='lift']");
  if (demo) {
    const LIFTS = {
      bench: { name: "Bench Press", meta: "Chest · Barbell", weight: 60, step: 2.5 },
      squat: { name: "Back Squat", meta: "Legs · Barbell", weight: 100, step: 5 },
      ohp: { name: "Overhead Press", meta: "Shoulders · Barbell", weight: 40, step: 2.5 },
    };
    const LOW = 8, HIGH = 12;
    const kg = (n) => String(Math.round(n * 100) / 100);
    const roundTo = (n) => Math.round(n / 2.5) * 2.5;
    const rules = {
      top: (l) => ({ last: [12, 12, 12], weight: l.weight + l.step, reps: LOW, icon: "↗", reason: `Every set hit ${HIGH}. Add ${kg(l.step)} kg.` }),
      range: (l) => { const last = [10, 10, 9]; const reps = Math.min(Math.max(...last) + 1, HIGH); return { last, weight: l.weight, reps, icon: "→", reason: `Same weight. Aim for ${reps} reps.` }; },
      short: (l) => ({ last: [8, 7, 6], weight: l.weight, reps: LOW, icon: "→", reason: `Same weight. Get ${LOW} reps.` }),
      twice: (l) => ({ last: [7, 6, 6], weight: Math.min(roundTo(l.weight * 0.95), l.weight - l.step), reps: LOW, icon: "↘", reason: "Missed reps twice. Go lighter." }),
    };
    const get = (sel) => document.querySelector(sel);
    const state = { lift: "bench", last: "top" };
    const draw = () => {
      const l = LIFTS[state.lift], r = rules[state.last](l);
      get("[data-demo-name]").textContent = l.name;
      get("[data-demo-meta]").textContent = l.meta;
      get("[data-demo-icon]").textContent = r.icon;
      get("[data-demo-title]").textContent = `Try ${kg(r.weight)} kg × ${r.reps}`;
      get("[data-demo-reason]").textContent = r.reason;
      get("[data-demo-last]").textContent = `${kg(l.weight)} kg × ${r.last.join(", ")}`;
      get("[data-demo-answer]").textContent = `${kg(r.weight)} kg × ${r.reps}. ${r.reason}`;
      get("[data-demo-sets]").querySelectorAll(".set").forEach((row) => {
        const f = row.querySelectorAll(".field");
        f[0].textContent = kg(r.weight);
        f[1].textContent = r.reps;
      });
    };
    document.querySelectorAll("[data-demo]").forEach((group) => {
      const buttons = [...group.querySelectorAll("button")];
      buttons.forEach((b) => b.addEventListener("click", () => {
        buttons.forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
        state[group.dataset.demo] = b.dataset.value;
        draw();
      }));
    });
    draw();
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

  // Email preferences (www.setlist.services/email/): the links in a letter open this page, and nothing
  // changes until a button is pressed, so mail scanners that open links can't unsubscribe anyone.
  const prefs = document.querySelector("[data-email-prefs]");
  if (prefs) {
    const q = new URLSearchParams(location.search);
    const token = q.get("t") || "";
    const wantsNews = q.get("a") === "subscribe";
    const title = prefs.querySelector("[data-email-title]");
    const text = prefs.querySelector("[data-email-text]");
    const actions = prefs.querySelector("[data-email-actions]");
    const note = prefs.querySelector("[data-email-note]");
    const endpoint = prefs.dataset.endpoint || "";
    const buttons = [...actions.querySelectorAll("[data-email-action]")];
    if (!token || endpoint.startsWith("@@")) {
      text.textContent = "Open this page from the link in one of our emails.";
    } else {
      title.textContent = wantsNews ? "Keep getting news?" : "Unsubscribe?";
      text.textContent = wantsNews
        ? "We’ll write now and then about new features. Every email has a link to stop."
        : "You won’t get any more emails from Setlist.";
      if (!wantsNews) { actions.append(buttons[0]); buttons[0].classList.add("secondary"); buttons[1].classList.remove("secondary"); }
      actions.hidden = false;
      buttons.forEach((b) => b.addEventListener("click", async () => {
        const subscribe = b.dataset.emailAction === "subscribe";
        buttons.forEach((x) => (x.disabled = true));
        note.textContent = "Saving…";
        note.className = "signup-note";
        try {
          const res = await fetch(endpoint, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ t: token, action: subscribe ? "subscribe" : "unsubscribe" }),
          });
          const answer = await res.json().catch(() => ({}));
          if (!res.ok) throw new Error(answer.error || "");
          title.textContent = subscribe ? "You’re on the list." : "You’re unsubscribed.";
          text.textContent = subscribe
            ? "We’ll write now and then about new features. Every email has a link to stop."
            : "You won’t get any more emails from Setlist. Changed your mind? Use Keep Me Posted.";
          note.textContent = "";
        } catch (e) {
          note.textContent = (e && e.message) || "That didn’t work. Try again, or write to support@setlist.services.";
          note.className = "signup-note error";
        } finally {
          buttons.forEach((x) => (x.disabled = false));
        }
      }));
    }
  }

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
