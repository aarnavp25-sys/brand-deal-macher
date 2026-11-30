// Runtime of the landing page (home). Ported 2026-12-01 from the approved concept
// (kindred-design/landing-immersive.html). initLanding() wires every effect inside `root` and returns a cleanup that
// removes listeners, stops animation loops, kills ScrollTriggers and destroys Lenis, so client navigation away from
// the home page leaves nothing running.

export function initLanding(root, { gsap, ScrollTrigger, Lenis }) {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const $ = (s) => root.querySelector(s);
  const $$ = (s) => root.querySelectorAll(s);
  let dead = false;
  const offs = [];
  const on = (target, type, fn, opts) => { target.addEventListener(type, fn, opts); offs.push(() => target.removeEventListener(type, fn, opts)); };
  const loop = (fn) => { const step = (t) => { if (dead) return; fn(t); requestAnimationFrame(step); }; requestAnimationFrame(step); };

  gsap.registerPlugin(ScrollTrigger);
  const ctx = gsap.context(() => {}, root);

  /* ---------- split headings into words (keeps <br> line breaks) ---------- */
  $$(".split").forEach((el) => {
    el.innerHTML = el.innerHTML.split(/<br\s*\/?>/i).map((line) => {
      const tmp = document.createElement("div"); tmp.innerHTML = line;
      return tmp.textContent.trim().split(/\s+/).filter(Boolean).map((w) => '<span class="w"><span>' + w + "</span></span>").join(" ");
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

  /* ---------- intro: KINDRED decodes out of glitch glyphs -> [Enter] ---------- */
  const wordEl = $("#word"), TARGET = "KINDRED";
  const SHARDS = ["I", "|", "<", ">", "❮", "❯", "[", "]", "*", "+", "/", "\\", "=", "·", "K", "N", "D", "R", "E", "M", "V", "Λ"];
  const cells = TARGET.split("").map((ch, i) => {
    const c = document.createElement("span"); c.className = "cell";
    const ghost = document.createElement("span"); ghost.textContent = ch; ghost.style.cssText = "visibility:hidden;position:absolute;left:0;top:0";
    const g = document.createElement("span"); g.className = "g";
    c.appendChild(ghost); c.appendChild(g); wordEl.appendChild(c);
    const start = 120 + i * 110 + Math.random() * 380;
    return { ch, el: c, ghost, g, start, lock: start + 520 + Math.random() * 760 + i * 70 };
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
    if (!reduce) ctx.add(() => gsap.to(".enter", { opacity: 1, duration: 0.5, delay: 0.15 })); else enterBtn.style.opacity = 1;
  }
  decode(showEnter);

  function heroIn() {
    if (reduce) return;
    ctx.add(() => {
      gsap.from("#heroH .w > span", { yPercent: 110, duration: 1.1, ease: "expo.out", stagger: 0.05 });
      gsap.from(".hero .low, .hero .mono", { opacity: 0, y: 20, duration: 1, delay: 0.4 });
      gsap.from(".pcard", { opacity: 0, y: 40, duration: 1.1, delay: 0.5, ease: "expo.out" });
      gsap.from(".hcap span, .plabels span", { opacity: 0, y: 8, duration: 0.7, delay: 1.1, stagger: 0.12, ease: "power2.out" });
      root.querySelectorAll(".hside .draw").forEach((p, i) => {
        if (!p.getTotalLength) return;
        const L = p.getTotalLength();
        gsap.fromTo(p, { strokeDasharray: L, strokeDashoffset: L }, { strokeDashoffset: 0, duration: 0.9, delay: 1.2 + i * 0.15, ease: "power2.inOut" });
      });
    });
  }
  function enter() {
    if (!ready || gone) return; gone = true;
    enterBtn.classList.add("pressed");
    const done = () => { if (dead) return; intro.remove(); document.body.classList.remove("locked"); if (lenis) lenis.start(); heroIn(); ScrollTrigger.refresh(); };
    if (!reduce) ctx.add(() => {
      gsap.to(".intro .center, .intro .row", { opacity: 0, duration: 0.35 });
      gsap.to(intro, { clipPath: "inset(0 0 100% 0)", duration: 1.1, ease: "expo.inOut", delay: 0.15, onComplete: done });
    });
    else done();
  }
  // only the [Enter] button (or the Enter key) opens the page
  on(enterBtn, "click", enter);
  on(window, "keydown", (e) => { if (e.key === "Enter") enter(); });

  /* ---------- scroll effects ---------- */
  let mm = null;
  if (!reduce) ctx.add(() => {
    root.querySelectorAll(".split:not(#heroH)").forEach((h) => {
      gsap.from(h.querySelectorAll(".w > span"), { yPercent: 110, duration: 1, ease: "expo.out", stagger: 0.05, scrollTrigger: { trigger: h, start: "top 85%" } });
    });
    gsap.to(".hside", { y: () => -innerHeight * 0.15, ease: "none", scrollTrigger: { trigger: ".hero", start: "top top", end: "bottom top", scrub: true } });
    root.querySelectorAll("[data-to]").forEach((b, i) => {
      const to = +b.dataset.to, pre = b.dataset.pre || "", suf = b.dataset.suf || "", o = { v: 0 };
      const show = () => { b.textContent = pre + Math.round(o.v).toLocaleString("en-IN") + suf; };
      show();
      gsap.fromTo(o, { v: 0 }, { v: to, duration: 1.8, delay: i * 0.12, ease: "power3.out", onUpdate: show,
        scrollTrigger: { trigger: root.querySelector(".nums .grid"), start: "top 80%", toggleActions: "restart none restart none" } });
    });
    mm = gsap.matchMedia();
    mm.add("(min-width: 821px)", () => {
      const track = root.querySelector("#htrack");
      const dist = () => track.scrollWidth - innerWidth;
      gsap.to(track, { x: () => -dist(), ease: "none",
        scrollTrigger: { trigger: root.querySelector("#how"), start: "top top", end: () => "+=" + dist(), pin: true, scrub: 1, invalidateOnRefresh: true } });
    });
    gsap.to(".pain .x i", { scaleX: 1, duration: 0.55, ease: "power2.inOut", stagger: 0.3, scrollTrigger: { trigger: root.querySelector(".pain"), start: "top 75%" } });
    gsap.from(".mtags span", { y: 24, opacity: 0, duration: 0.7, ease: "expo.out", stagger: 0.05, scrollTrigger: { trigger: root.querySelector(".mtags"), start: "top 88%" } });
    gsap.fromTo("#finalH", { scale: 0.78 }, { scale: 1, ease: "none", scrollTrigger: { trigger: root.querySelector(".final"), start: "top 90%", end: "top 30%", scrub: true } });
    gsap.from(".rule", { x: 60, opacity: 0, stagger: 0.1, duration: 0.9, ease: "expo.out", scrollTrigger: { trigger: root.querySelector(".rules"), start: "top 80%" } });
  });

  /* ---------- nav hides while scrolling down, comes back on scroll up ---------- */
  const navEl = $(".nav"); let ny = scrollY;
  on(window, "scroll", () => { const y = scrollY; navEl.classList.toggle("hide", y > ny && y > 200); ny = y; }, { passive: true });

  /* ---------- creator-types manifesto: word gaps open and close with scroll ---------- */
  const mtext = $("#mtext");
  const PARAS = [
    { lines: ["Beauty & Skincare", "Food · Fitness · Fashion", "Travel · Sports · Tech", "Parenting · Home Decor", "Music · Dance · Lifestyle"] },
    { lines: ["Every niche.", "One search."], hot: true },
  ];
  let mLines = [], mMode = "", mOn = false, sm = scrollY, mDirty = true;
  const rechunk = (words, max) => { const out = []; let cur = ""; words.forEach((w) => { if (cur && (cur + " " + w).length > max) { out.push(cur); cur = w; } else cur = cur ? cur + " " + w : w; }); if (cur) out.push(cur); return out; };
  const packed = (L) => { const a = L.words[0], b = L.words[L.words.length - 1]; return b.offsetLeft + b.offsetWidth - a.offsetLeft; };
  function measureManifesto() {
    mLines.forEach((L) => L.words.forEach((w) => { w.style.transform = ""; }));
    mtext.style.fontSize = "100px";
    const W = mtext.clientWidth; let maxP = 1;
    mLines.forEach((L) => { maxP = Math.max(maxP, packed(L)); });
    const fs = Math.max(30, Math.min(210, (100 * W * (mMode === "d" ? 0.84 : 0.9)) / maxP));
    mtext.style.fontSize = fs + "px";
    mLines.forEach((L) => { L.free = Math.max(0, W - packed(L)); });
    mDirty = true;
  }
  function buildManifesto() {
    const mode = innerWidth < 700 ? "m" : "d";
    if (mode === mMode) return; mMode = mode;
    mtext.innerHTML = ""; mLines = [];
    PARAS.forEach((p) => {
      const pe = document.createElement("div"); pe.className = "mpara" + (p.hot ? " hot" : ""); pe.setAttribute("aria-hidden", "true");
      const lines = mode === "d" ? p.lines : rechunk(p.lines.join(" ").split(" "), 13);
      lines.forEach((txt, li) => {
        const le = document.createElement("div"); le.className = "ml";
        const words = txt.split(" ").map((w) => { const s = document.createElement("span"); s.className = "mw"; s.textContent = w; le.appendChild(s); return s; });
        pe.appendChild(le);
        const ph = [], fr = [];
        for (let k = 0; k <= words.length; k++) { ph.push(Math.random() * 6.283); fr.push(0.0016 + Math.random() * 0.0028); }
        mLines.push({ el: le, words, ph, fr, last: li === lines.length - 1, free: 0 });
      });
      mtext.appendChild(pe);
    });
    measureManifesto();
  }
  function layoutManifesto(s) {
    mLines.forEach((L) => {
      const n = L.words.length, ws = []; let sum = 0;
      for (let k = 0; k <= n; k++) {
        const v = 0.5 + 0.5 * Math.sin(s * L.fr[k] + L.ph[k]); let w = 0.04 + v * v * v;
        if (k === 0) w *= 1.2;
        if (k === n) w = L.last ? 0.6 + w * 1.5 : w * 0.25;
        ws.push(w); sum += w;
      }
      let x = 0;
      for (let j = 0; j < n; j++) { x += (L.free * ws[j]) / sum; L.words[j].style.transform = "translate3d(" + x.toFixed(1) + "px,0,0)"; }
    });
  }
  buildManifesto();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (!dead) measureManifesto(); });
  let mrt;
  on(window, "resize", () => { clearTimeout(mrt); mrt = setTimeout(() => { if (!dead) { buildManifesto(); measureManifesto(); } }, 120); });
  const io = "IntersectionObserver" in window ? new IntersectionObserver((es) => { mOn = es[0].isIntersecting; }, { rootMargin: "200px 0px" }) : null;
  if (io) io.observe(mtext); else mOn = true;

  /* ---------- scroll counter [ 000 ] + manifesto gaps ---------- */
  const navc = $("#navc"); let np = 0, nShown = -1;
  loop(() => {
    const target = (100 * scrollY) / Math.max(1, document.documentElement.scrollHeight - innerHeight);
    np += (target - np) * (reduce ? 1 : 0.14);
    const v = Math.round(Math.min(100, Math.max(0, np)));
    if (v !== nShown) { nShown = v; navc.textContent = String(v).padStart(3, "0"); }
    const d = scrollY - sm;
    if (reduce) { if (mDirty) { layoutManifesto(0); mDirty = false; } }
    else if (mOn && (Math.abs(d) > 0.05 || mDirty)) { sm += d * 0.09; layoutManifesto(sm); mDirty = false; }
    else if (!mOn) sm = scrollY;
  });

  /* ---------- story strip follows scroll speed and direction ---------- */
  const mt = $("#mtrack"); mt.innerHTML += mt.innerHTML;
  let mx = 0, dir = -1, vel = 0, lastY = scrollY;
  loop(() => {
    const y = scrollY, dy = y - lastY; lastY = y;
    if (dy) dir = dy > 0 ? -1 : 1;
    vel += (Math.min(Math.abs(dy), 60) - vel) * 0.1;
    if (!reduce) { mx += dir * (0.6 + vel * 0.25); const half = mt.scrollWidth / 2; if (mx < -half) mx += half; if (mx > 0) mx -= half; mt.style.transform = "translateX(" + mx + "px)"; }
  });

  /* ---------- cursor trail in Persimmon (fine pointers only) ---------- */
  const cv = $("#trail");
  const fine = matchMedia("(hover: hover) and (pointer: fine)").matches;
  if (!fine || reduce) cv.style.display = "none";
  else {
    const c2d = cv.getContext("2d");
    const dpr = Math.min(2, devicePixelRatio || 1); let W = 0, H = 0;
    const size = () => { W = innerWidth; H = innerHeight; cv.width = W * dpr; cv.height = H * dpr; c2d.setTransform(dpr, 0, 0, dpr, 0, 0); };
    size(); on(window, "resize", size);
    const N = 26, pts = [], mouse = { x: W / 2, y: H / 2 }; let idle = 0;
    for (let i = 0; i < N; i++) pts.push({ x: mouse.x, y: mouse.y });
    on(window, "pointermove", (e) => { mouse.x = e.clientX; mouse.y = e.clientY; idle = 0; }, { passive: true });
    const col = getComputedStyle(root).getPropertyValue("--c3").trim() || "#E4643A";
    loop(() => {
      idle++;
      pts[0].x += (mouse.x - pts[0].x) * 0.45; pts[0].y += (mouse.y - pts[0].y) * 0.45;
      for (let i = 1; i < N; i++) { pts[i].x += (pts[i - 1].x - pts[i].x) * 0.42; pts[i].y += (pts[i - 1].y - pts[i].y) * 0.42; }
      c2d.clearRect(0, 0, W, H);
      c2d.lineCap = "round"; c2d.lineJoin = "round"; c2d.strokeStyle = col;
      for (let j = 1; j < N; j++) {
        const t = 1 - j / N;
        c2d.globalAlpha = t * (idle > 90 ? Math.max(0, 1 - (idle - 90) / 40) : 1);
        c2d.lineWidth = 1 + t * 9;
        c2d.beginPath(); c2d.moveTo(pts[j - 1].x, pts[j - 1].y); c2d.lineTo(pts[j].x, pts[j].y); c2d.stroke();
      }
      c2d.globalAlpha = 1; c2d.fillStyle = col;
      c2d.beginPath(); c2d.arc(pts[0].x, pts[0].y, 5, 0, Math.PI * 2); c2d.fill();
    });
  }

  return function cleanup() {
    dead = true;
    offs.forEach((off) => off());
    clearTimeout(mrt);
    if (io) io.disconnect();
    if (mm) mm.revert();
    ctx.revert();
    gsap.ticker.remove(lenisTick);
    if (lenis) lenis.destroy();
    document.body.classList.remove("locked");
  };
}
