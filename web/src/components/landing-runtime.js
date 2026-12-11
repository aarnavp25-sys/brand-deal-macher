// Runtime of the landing page (home). Intro ported 2026-12-01 from the approved concept
// (kindred-design/landing-immersive.html); everything after [Enter] redesigned 2026-12-09 (calmer: no cursor trail,
// scroll counter, story strip or manifesto). initLanding() wires every effect inside `root` and returns a cleanup that
// removes listeners, stops animation loops, kills ScrollTriggers and destroys Lenis, so client navigation away from
// the home page leaves nothing running.

export function initLanding(root, { gsap, ScrollTrigger, Lenis, createSilk }) {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const $ = (s) => root.querySelector(s);
  const $$ = (s) => root.querySelectorAll(s);
  let dead = false;
  const offs = [];
  const on = (target, type, fn, opts) => { target.addEventListener(type, fn, opts); offs.push(() => target.removeEventListener(type, fn, opts)); };

  gsap.registerPlugin(ScrollTrigger);
  const ctx = gsap.context(() => {}, root);

  /* ---------- split headings into words (keeps <br> line breaks) ---------- */
  $$(".split").forEach((el) => {
    // each word in its own mask; words inside <em> keep their <em> (the Persimmon "Start growing")
    const words = (text, wrap) => text.trim().split(/\s+/).filter(Boolean).map((w) => '<span class="w"><span>' + (wrap ? "<em>" + w + "</em>" : w) + "</span></span>");
    el.innerHTML = el.innerHTML.split(/<br\s*\/?>/i).map((line) => {
      const tmp = document.createElement("div"); tmp.innerHTML = line;
      const out = [];
      tmp.childNodes.forEach((n) => out.push(...words(n.textContent || "", n.nodeType === 1 && n.nodeName === "EM")));
      return out.join(" ");
    }).join("<br>");
  });

  /* ---------- smooth scroll ---------- */
  let lenis = null;
  const lenisTick = (t) => lenis && lenis.raf(t * 1000);
  if (!reduce) {
    lenis = new Lenis({ lerp: 0.09, smoothWheel: true });
    lenis.on("scroll", ScrollTrigger.update);
    gsap.ticker.add(lenisTick);
    gsap.ticker.lagSmoothing(0);
    $$('a[href^="#"]').forEach((a) => on(a, "click", (e) => { const t = root.querySelector(a.getAttribute("href")); if (t) { e.preventDefault(); lenis.scrollTo(t, { offset: -10 }); } }));
  }

  /* ---------- "Get access" / "Sign in": a small cream card under the button with For brands (/dashboard) and
     For creators (/creators) (user, 2026-12-11: no big pop-up, "sirf itna chhota sa card"; then "click bhi na karun ...
     to bhi khul jaaye": with a mouse it opens on hover, on touch screens on tap) ---------- */
  const access = $("#access");
  let accessBtn = null;
  let accessTimer = 0;
  const closeAccess = () => {
    clearTimeout(accessTimer);
    if (!accessBtn) return;
    access.hidden = true;
    accessBtn.setAttribute("aria-expanded", "false");
    accessBtn = null;
  };
  if (access) {
    const canHover = matchMedia("(hover: hover) and (pointer: fine)").matches;
    const place = () => {
      const r = accessBtn.getBoundingClientRect();
      const w = access.offsetWidth, h = access.offsetHeight, vw = document.documentElement.clientWidth;
      // under the button, right-aligned to it when it sits on the right half of the screen, kept inside the screen
      let left = r.left + r.width / 2 > vw / 2 ? r.right - w : r.left;
      left = Math.max(12, Math.min(left, vw - w - 12));
      // above the button when there is no room below it (the hero button sits low on short screens)
      const up = r.bottom + 12 + h > window.innerHeight - 12;
      access.style.left = left + "px";
      access.style.top = (up ? r.top - 12 - h : r.bottom + 12) + "px";
      access.classList.toggle("up", up);
      // the little notch points at the middle of the button
      access.style.setProperty("--cx", Math.max(18, Math.min(r.left + r.width / 2 - left, w - 18)) + "px");
    };
    const openAccess = (btn) => {
      clearTimeout(accessTimer);
      if (accessBtn === btn) return;
      closeAccess();
      accessBtn = btn;
      access.hidden = false;
      btn.setAttribute("aria-expanded", "true");
      place();
    };
    // a short grace period, so the pointer can travel from the button down to the card
    const closeSoon = () => { clearTimeout(accessTimer); accessTimer = setTimeout(closeAccess, 220); };
    $$("[data-access]").forEach((btn) => {
      on(btn, "click", (e) => {
        e.stopPropagation();
        // a tap toggles; with a mouse the card is already open from the hover, so a click keeps it open
        if (accessBtn === btn && !canHover) return closeAccess();
        openAccess(btn);
        if (e.detail === 0) access.querySelector("a").focus({ preventScroll: true }); // opened from the keyboard
      });
      if (canHover) {
        on(btn, "mouseenter", () => openAccess(btn));
        on(btn, "mouseleave", closeSoon);
      }
    });
    if (canHover) {
      on(access, "mouseenter", () => clearTimeout(accessTimer));
      on(access, "mouseleave", closeSoon);
    }
    on(document, "click", (e) => { if (accessBtn && !access.contains(e.target)) closeAccess(); });
    on(document, "keydown", (e) => { if (e.key === "Escape" && accessBtn) { const b = accessBtn; closeAccess(); b.focus(); } });
    on(window, "scroll", closeAccess, { passive: true });
    on(window, "resize", closeAccess);
  }

  /* ---------- intro: KINDRED decodes out of glitch glyphs -> [Enter] ---------- */
  const wordEl = $("#word"), TARGET = "KINDRED";
  const SHARDS = ["I", "|", "<", ">", "❮", "❯", "[", "]", "*", "+", "/", "\\", "=", "·", "K", "N", "D", "R", "E", "M", "V", "Λ"];
  const cells = TARGET.split("").map((ch, i) => {
    const c = document.createElement("span"); c.className = "cell";
    const ghost = document.createElement("span"); ghost.textContent = ch; ghost.style.cssText = "visibility:hidden;position:absolute;left:0;top:0";
    const g = document.createElement("span"); g.className = "g";
    c.appendChild(ghost); c.appendChild(g); wordEl.appendChild(c);
    // 2026-12-11: about twice as fast ("starting itna time kyun"): the whole decode now ends in ~1.3 s, was ~2.9 s
    const start = 60 + i * 55 + Math.random() * 160;
    return { ch, el: c, ghost, g, start, lock: start + 260 + Math.random() * 320 + i * 30 };
  });
  const fitCells = () => cells.forEach((c) => { c.el.style.width = c.ghost.getBoundingClientRect().width + "px"; });
  fitCells();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (!dead) fitCells(); });
  on(window, "resize", fitCells);
  const END = Math.max(...cells.map((c) => c.lock));

  const intro = $("#intro"), ibar = $("#ibar"), enterBtn = $("#enter");
  function glitch(c) {
    if (Math.random() < 0.18) { c.g.textContent = ""; c.g.style.transform = ""; return; }
    c.g.textContent = Math.random() < 0.35 ? c.ch : SHARDS[Math.floor(Math.random() * SHARDS.length)];
    const t = [];
    if (Math.random() < 0.3) t.push("scaleX(-1)");
    if (Math.random() < 0.22) t.push("translateY(" + (Math.random() < 0.5 ? -0.28 : 0.28) + "em) scale(.6)");
    c.g.style.transform = t.join(" ");
  }
  function decode(onDone) {
    if (reduce) { cells.forEach((c) => { c.g.textContent = c.ch; }); ibar.style.transform = "scaleX(1)"; onDone(); return; }
    const t0 = performance.now(); let lastTick = 0;
    const frame = (now) => {
      if (dead) return;
      const t = now - t0, p = Math.min(1, t / END);
      ibar.style.transform = "scaleX(" + p + ")";
      if (now - lastTick > 55) {
        lastTick = now;
        cells.forEach((c) => {
          if (t < c.start) c.g.textContent = "";
          else if (t < c.lock) glitch(c);
          else if (c.g.textContent !== c.ch || c.g.style.transform) { c.g.textContent = c.ch; c.g.style.transform = ""; }
        });
      }
      if (t < END + 60) requestAnimationFrame(frame);
      else { cells.forEach((c) => { c.g.textContent = c.ch; c.g.style.transform = ""; }); onDone(); }
    };
    requestAnimationFrame(frame);
  }

  let ready = false, gone = false;
  document.body.classList.add("locked");
  if (lenis) lenis.stop();
  function showEnter() {
    ready = true;
    if (!reduce) ctx.add(() => gsap.to(".enter", { opacity: 1, duration: 0.3 })); else enterBtn.style.opacity = 1;
  }
  decode(showEnter);

  // The hero timeline is built at load, while the intro still covers the page, so its start state (hidden, huge,
  // blurred) is already in place under the curtain. It plays as the curtain starts lifting; before this fix it ran
  // only after the curtain was gone, so the finished headline flashed first (user, 2026-12-09).
  let heroTl = null;
  if (!reduce) ctx.add(() => {
    heroTl = gsap.timeline({ paused: true })
      // 2026-12-09, user picked "10 · Cinematic" for the headline: it starts huge, blurred and wide-spaced, then settles
      // 2026-12-11: smoother ("atak ke aata hai"): no letter-spacing (it re-laid out the text every frame), a lighter
      // blur, transform + opacity on the GPU
      .from("#heroH", { scale: 1.32, filter: "blur(9px)", opacity: 0, duration: 1.8, ease: "power3.out", transformOrigin: "0% 50%", force3D: true, clearProps: "filter" }, 0)
      .from(".silk", { opacity: 0, duration: 2.4, ease: "power2.out" }, 0)
      .from(".hero .eyebrow", { opacity: 0, y: 14, duration: 0.8 }, 0.3)
      .from(".hero .lead, .hero .proof", { opacity: 0, y: 24, duration: 0.9, ease: "power3.out", stagger: 0.1 }, 1.2)
      .from(".hero .ctas .btn", { opacity: 0, y: 24, scale: 0.94, duration: 0.7, ease: "back.out(1.8)", stagger: 0.08 }, 1.35);
  });
  function heroIn() { if (heroTl && !heroTl.isActive() && heroTl.progress() === 0) heroTl.play(); }
  function enter() {
    if (gone) return; gone = true;  // works even before the decode ends (no forced wait)
    enterBtn.classList.add("pressed");
    const done = () => { if (dead) return; intro.remove(); document.body.classList.remove("locked"); if (lenis) lenis.start(); heroIn(); ScrollTrigger.refresh(); };
    if (!reduce) ctx.add(() => {
      gsap.to(".intro .center, .intro .row", { opacity: 0, duration: 0.35 });
      gsap.to(intro, { clipPath: "inset(0 0 100% 0)", duration: 0.8, ease: "expo.inOut", delay: 0.05, onComplete: done });
      gsap.delayedCall(0.15, heroIn);
    });
    else done();
  }
  // only the [Enter] button (or the Enter key) opens the page
  on(enterBtn, "click", enter);
  on(window, "keydown", (e) => { if (e.key === "Enter") enter(); });

  /* ---------- scroll effects ---------- */
  if (!reduce) ctx.add(() => {
    root.querySelectorAll(".split:not(#heroH)").forEach((h) => {
      gsap.from(h.querySelectorAll(".w > span"), { yPercent: 110, duration: 1, ease: "expo.out", stagger: 0.04, scrollTrigger: { trigger: h, start: "top 85%" } });
    });
    gsap.from(".frame", { y: 40, duration: 1.2, ease: "expo.out", scrollTrigger: { trigger: root.querySelector(".stage"), start: "top 85%" } });
    // the problem: cards rise, each old way is struck out, then Kindred's answer appears; the 55 counts up
    const pains = root.querySelector(".pains");
    gsap.from(".pain", { y: 50, opacity: 0, duration: 0.9, ease: "expo.out", stagger: 0.12, scrollTrigger: { trigger: pains, start: "top 80%" } });
    gsap.fromTo(".pold i", { scaleX: 0 }, { scaleX: 1, duration: 0.55, ease: "power2.inOut", delay: 0.6, stagger: 0.25, scrollTrigger: { trigger: pains, start: "top 80%" } });
    gsap.from(".pfix", { opacity: 0, y: 14, duration: 0.6, ease: "power2.out", delay: 1, stagger: 0.25, scrollTrigger: { trigger: pains, start: "top 80%" } });
    const pct = root.querySelector("[data-pct]");
    if (pct) {
      const o = { v: 0 };
      pct.textContent = "0";
      gsap.from(".pstat", { y: 40, opacity: 0, duration: 0.9, ease: "expo.out", scrollTrigger: { trigger: pct, start: "top 85%" } });
      gsap.to(o, { v: +pct.dataset.pct, duration: 1.6, ease: "expo.out", onUpdate: () => { pct.textContent = Math.round(o.v); },
        scrollTrigger: { trigger: pct, start: "top 85%", once: true } });
    }
    gsap.from(".rules li", { x: 50, opacity: 0, stagger: 0.1, duration: 0.9, ease: "expo.out", scrollTrigger: { trigger: root.querySelector(".rules"), start: "top 80%" } });
    gsap.fromTo("#finalH", { scale: 0.82 }, { scale: 1, ease: "none", scrollTrigger: { trigger: root.querySelector(".final"), start: "top 90%", end: "top 35%", scrub: true } });
    gsap.from(".numbers .grid > div", { y: 22, opacity: 0, duration: 0.8, ease: "expo.out", stagger: 0.12, scrollTrigger: { trigger: root.querySelector(".numbers .grid"), start: "top 85%" } });
  });

  /* ---------- highlighter (26) and word roll (21), picked 2026-12-09: "21 aur 26 use kar har jagah" ----------
     Headings that carry them do not use the word split (it would flatten their spans); they rise as one block. */
  if (!reduce) ctx.add(() => {
    root.querySelectorAll("h2.reveal").forEach((h) => gsap.from(h, { y: 50, opacity: 0, duration: 1.1, ease: "expo.out", scrollTrigger: { trigger: h, start: "top 85%" } }));
    root.querySelectorAll(".mark-hl").forEach((el) => gsap.fromTo(el, { "--s": 0 }, { "--s": 1, duration: 0.8, delay: 0.5, ease: "power3.inOut", scrollTrigger: { trigger: el, start: "top 80%" } }));
  });
  else root.querySelectorAll(".mark-hl").forEach((el) => el.style.setProperty("--s", "1"));
  root.querySelectorAll(".word-roll").forEach((box) => {
    const track = box.querySelector(".word-roll-track"), items = [...track.children], n = items.length - 1;
    let w = items.map((el) => el.offsetWidth) /* offsetWidth ignores transforms (the final heading is scaled) */;
    box.style.width = w[0] + "px";
    if (reduce) return;
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (dead) return; w = items.map((el) => el.offsetWidth) /* offsetWidth ignores transforms (the final heading is scaled) */; box.style.width = w[0] + "px"; });
    ctx.add(() => {
      const tl = gsap.timeline({ repeat: -1, paused: true });
      for (let i = 1; i <= n; i++) {
        tl.to(track, { yPercent: (-100 / (n + 1)) * i, duration: 0.7, ease: "expo.inOut" }, "+=1.6")
          .to(box, { width: () => w[i % n], duration: 0.7, ease: "expo.inOut" }, "<");
      }
      tl.set(track, { yPercent: 0 });
      ScrollTrigger.create({ trigger: box, start: "top bottom", end: "bottom top", onToggle: (st) => (st.isActive ? tl.play() : tl.pause()) });
    });
  });

  /* ---------- the numbers count up from 0 (user, 2026-12-09: "number animation ke saath aaye") ---------- */
  const fmt = (n) => Math.round(n).toLocaleString("en-IN");
  root.querySelectorAll(".numbers [data-to]").forEach((el, i) => {
    const to = +el.dataset.to, dot = el.dataset.dot ? "<i>.</i>" : "";
    const finish = () => {
      el.innerHTML = fmt(to) + dot;
      const d = el.querySelector("i");
      if (d && !reduce) gsap.fromTo(d, { scale: 0 }, { scale: 1, duration: 0.5, ease: "back.out(2.4)" });
    };
    if (reduce) return finish();
    const o = { v: 0 };
    el.textContent = "0";
    ctx.add(() =>
      gsap.to(o, { v: to, duration: 1.7, delay: 0.15 + i * 0.12, ease: "expo.out", onUpdate: () => { el.textContent = fmt(o.v); }, onComplete: finish,
        scrollTrigger: { trigger: root.querySelector(".numbers .grid"), start: "top 80%", once: true } }),
    );
  });

  /* ---------- how it works: the section pins and three cards slide right to left (wide screens) ---------- */
  let mm = null;
  if (!reduce) ctx.add(() => {
    mm = gsap.matchMedia();
    mm.add("(min-width: 900px)", () => {
      const track = root.querySelector("#htrack");
      const dist = () => Math.max(0, track.scrollWidth - innerWidth);
      const slide = gsap.to(track, { x: () => -dist(), ease: "none",
        scrollTrigger: { trigger: root.querySelector("#how"), start: "top top", end: () => "+=" + dist(), pin: true, scrub: 1, invalidateOnRefresh: true } });
      gsap.to(".hbar i", { scaleX: 1, ease: "none",
        scrollTrigger: { trigger: root.querySelector("#how"), start: "top top", end: () => "+=" + dist(), scrub: true, invalidateOnRefresh: true } });
      // each card's mini UI arrives as the card slides in
      root.querySelectorAll(".hcard").forEach((card, i) => {
        gsap.from(card.querySelectorAll(".hui > *, .hui .chips span"), { opacity: 0, y: 22, duration: 0.6, ease: "power3.out", stagger: 0.12,
          scrollTrigger: i === 0 ? { trigger: card, start: "top 70%" } : { trigger: card, containerAnimation: slide, start: "left 72%" } });
        gsap.from(card, { scale: 0.94, opacity: 0.4, ease: "none",
          scrollTrigger: i === 0 ? { trigger: card, start: "top bottom", end: "top 60%", scrub: true } : { trigger: card, containerAnimation: slide, start: "left 100%", end: "left 55%", scrub: true } });
      });
    });
    mm.add("(max-width: 899px)", () => {
      root.querySelectorAll(".hcard").forEach((card) => gsap.from(card, { opacity: 0, y: 40, duration: 0.8, ease: "expo.out", scrollTrigger: { trigger: card, start: "top 85%" } }));
    });
  });

  /* ---------- nav hides while scrolling down, comes back on scroll up ---------- */
  // and is see-through while it sits over the top of the hero (user's reference, 2026-12-11)
  const navEl = $(".nav"); let ny = scrollY;
  navEl.classList.toggle("top", scrollY < 40);
  on(window, "scroll", () => { const y = scrollY; navEl.classList.toggle("hide", y > ny && y > 200); navEl.classList.toggle("top", y < 40); ny = y; }, { passive: true });

  /* ---------- hero background: the WebGL "silk" (components/motion/silk.ts; user picked demo 01 on 2026-12-09) ----------
     Runs only while the hero is on screen; a still frame with reduced motion; plain Espresso without WebGL. */
  const silkCv = $(".silk");
  const silk = silkCv ? createSilk(silkCv, { reduce }) : null;
  if (silk) {
    silk.start();
    ScrollTrigger.create({ trigger: root.querySelector(".hero"), start: "top bottom", end: "bottom top", onToggle: (st) => (st.isActive ? silk.start() : silk.stop()) });
  }

  /* ---------- soft glows in the stage and numbers bands, and the stage opening as it scrolls in ---------- */
  const loops = [];
  if (!reduce) ctx.add(() => {
    const rnd = gsap.utils.random;
    root.querySelectorAll(".sglow").forEach((g, i) => {
      const tl = gsap.timeline({ repeat: -1, yoyo: true, defaults: { ease: "sine.inOut" } });
      tl.to(g, { x: rnd(-120, 120), y: rnd(-120, 120), scale: rnd(0.9, 1.15), duration: 11 + i * 3 })
        .to(g, { x: rnd(-120, 120), y: rnd(-120, 120), scale: rnd(0.92, 1.12), duration: 12 + i * 3 });
      loops.push(tl);
      ScrollTrigger.create({ trigger: g.parentElement, start: "top bottom", end: "bottom top", onToggle: (st) => (st.isActive ? tl.play() : tl.pause()) });
    });

    const stage = root.querySelector(".stage");
    gsap.fromTo(stage, { clipPath: "inset(0px 24px round 36px)" }, { clipPath: "inset(0px 0px round 0px)", ease: "none",
      scrollTrigger: { trigger: stage, start: "top 85%", end: "top 15%", scrub: true } });
    gsap.from(".fchat > *", { opacity: 0, y: 16, duration: 0.6, ease: "power2.out", stagger: 0.18,
      scrollTrigger: { trigger: stage, start: "top 60%" } });
    gsap.from(".flist .frow", { opacity: 0, x: 30, duration: 0.7, ease: "expo.out", stagger: 0.14, delay: 0.5,
      scrollTrigger: { trigger: stage, start: "top 60%" } });
  });

  return function cleanup() {
    dead = true;
    if (access) closeAccess();
    if (silk) silk.destroy();
    loops.forEach((tl) => tl.kill());
    offs.forEach((off) => off());
    if (mm) mm.revert();
    ctx.revert();
    gsap.ticker.remove(lenisTick);
    if (lenis) lenis.destroy();
    document.body.classList.remove("locked");
  };
}
