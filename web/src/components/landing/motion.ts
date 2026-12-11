import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";
import { createScene, CHAPTERS, type KindredScene } from "./scene";

/*
  Motion for the home page (redesign v2, 2026-12-11). One grammar everywhere:
   - the world (scene.ts) moves only with the scroll, softly damped;
   - each chapter is a sticky title card: its lines rise in once (expo out), its details follow,
     and it dissolves (opacity + a small drift) as the camera moves on;
   - one ticker (GSAP) drives Lenis, the scene and the overlays, so nothing runs out of step.
  Reduced motion: no intro, no smooth scroll, no camera travel or wind; text is shown at once; fades stay.
*/

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const neelOf = (x: number) => smooth(1.45, 2.0, x) * (1 - smooth(2.55, 3.1, x));

export function initLanding(root: HTMLElement, canvas: HTMLCanvasElement, opts: { gate?: Promise<void> } = {}): () => void {
  gsap.registerPlugin(ScrollTrigger);
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const mobile = window.matchMedia("(max-width: 700px), (pointer: coarse)").matches;
  const cleanups: (() => void)[] = [];

  // ------------------------------------------------------------ the world
  let scene: KindredScene | null = null;
  try {
    scene = createScene(canvas, { reduced, mobile });
  } catch {
    scene = null;
  }
  if (!scene) root.classList.add("no-gl");

  // ------------------------------------------------------------ smooth scroll
  const lenis = reduced ? null : new Lenis({ lerp: 0.085, wheelMultiplier: 0.9, touchMultiplier: 1.2 });
  if (lenis) {
    lenis.on("scroll", ScrollTrigger.update);
    cleanups.push(() => lenis.destroy());
  }
  const scrollY = () => (lenis ? lenis.scroll : window.scrollY);

  // ------------------------------------------------------------ chapters
  const sections = [...root.querySelectorAll<HTMLElement>("[data-ch]")];
  const cards = sections.map((s) => s.querySelector<HTMLElement>(".k-card"));
  const indexBtns = [...root.querySelectorAll<HTMLElement>("[data-index]")];
  const tags = [...root.querySelectorAll<HTMLElement>("[data-tag]")];
  const tagNote = root.querySelector<HTMLElement>(".k-tag-note");
  let tagH = 0; // measured height of a card box (desktop placement)
  const lastPlace: Record<number, number> = {};
  let tagW = 0;
  const measureTag = () => {
    const b = root.querySelector<HTMLElement>(".k-tag-box");
    tagH = b?.offsetHeight ?? 0;
    tagW = b?.offsetWidth ?? 0;
    root.style.setProperty("--tag-h", `${tagH}px`);
  };
  measureTag();
  const bar = root.querySelector<HTMLElement>(".k-progress span");
  const hint = root.querySelector<HTMLElement>("[data-hint]");
  let anchors: number[] = [];

  function measure() {
    const vh = window.innerHeight;
    anchors = sections.map((s, i) => {
      const top = s.offsetTop;
      return i === 0 ? 0 : top + Math.max(0, (s.offsetHeight - vh) / 2);
    });
  }
  function chapterAt(y: number) {
    if (y <= anchors[0]) return 0;
    for (let i = 0; i < anchors.length - 1; i++) {
      if (y < anchors[i + 1]) return i + (y - anchors[i]) / Math.max(1, anchors[i + 1] - anchors[i]);
    }
    return CHAPTERS - 1;
  }
  measure();

  // where to scroll for chapter i (nav, index, "Follow the thread")
  const goto = (i: number) => {
    const y = anchors[Math.max(0, Math.min(anchors.length - 1, i))] ?? 0;
    if (lenis) lenis.scrollTo(y, { duration: 2.2, easing: (t) => 1 - Math.pow(1 - t, 4) });
    else window.scrollTo({ top: y });
  };
  const onGoto = (e: Event) => {
    const el = (e.target as HTMLElement).closest<HTMLElement>("[data-goto]");
    if (el) {
      e.preventDefault();
      goto(Number(el.dataset.goto));
      return;
    }
    // other in-page links (#faq) glide there too
    const a = (e.target as HTMLElement).closest<HTMLAnchorElement>('a[href^="#"]');
    const target = a ? root.querySelector<HTMLElement>(a.getAttribute("href") ?? "") : null;
    if (a && target) {
      e.preventDefault();
      if (lenis) lenis.scrollTo(target, { duration: 2.2, easing: (t) => 1 - Math.pow(1 - t, 4) });
      else target.scrollIntoView();
    }
  };
  root.addEventListener("click", onGoto);
  cleanups.push(() => root.removeEventListener("click", onGoto));

  // ------------------------------------------------------------ per-frame overlays
  let active = -1;
  let mood = "day";
  let lastF = -1;
  const indexEl = root.querySelector<HTMLElement>(".k-index");
  let indexShown = true;
  function frame() {
    const y = scrollY();
    const f = chapterAt(y);
    // the chapter index belongs to the story; it leaves once the questions and footer come up
    const showIndex = y < (anchors[anchors.length - 1] ?? 0) + window.innerHeight * 0.5;
    if (indexEl && showIndex !== indexShown) {
      indexShown = showIndex;
      indexEl.classList.toggle("is-gone", !showIndex);
    }
    scene?.setChapter(f);
    const fs = scene ? scene.chapter() : f;

    // chapter cards: fully there at their own chapter, dissolving as the camera moves on
    if (Math.abs(fs - lastF) > 1e-4) {
      lastF = fs;
      cards.forEach((c, i) => {
        if (!c) return;
        const d = fs - i;
        const o = i === CHAPTERS - 1 ? smooth(-0.5, -0.25, d) : 1 - smooth(0.26, 0.46, Math.abs(d));
        c.style.opacity = o.toFixed(3);
        c.style.transform = `translate3d(0, ${(-d * 26).toFixed(1)}px, 0)`;
        c.style.visibility = o < 0.01 ? "hidden" : "visible";
        c.style.pointerEvents = o < 0.5 ? "none" : "auto";
      });

      const a = Math.max(0, Math.min(CHAPTERS - 1, Math.round(fs)));
      if (a !== active) {
        active = a;
        indexBtns.forEach((b, i) => b.classList.toggle("is-on", i === a));
      }
      const m = neelOf(fs) > 0.5 ? "neel" : "day";
      if (m !== mood) {
        mood = m;
        root.dataset.mood = m;
      }
      if (bar) bar.style.transform = `scaleX(${(fs / (CHAPTERS - 1)).toFixed(4)})`;
      if (hint) hint.style.opacity = (1 - smooth(0.02, 0.15, fs)).toFixed(3);
    }

    // the three creators: cards ride on their beads while the thread holds them
    const show = smooth(3.6, 3.9, fs) * (1 - smooth(5.45, 5.75, fs));
    if (scene && show > 0.001) {
      const pts = scene.matchScreen();
      const narrow = window.innerWidth < 600;
      // phones: the three cards sit side by side above the beads, in the order the beads stand
      const order = narrow ? pts.map((p, i) => [p.x, i] as const).sort((a, b) => a[0] - b[0]).map(([, i]) => i) : [];
      const top = narrow ? Math.min(...pts.map((p) => p.y)) - 18 : 0;
      const gut = 16;
      const slot = (window.innerWidth - gut * 2) / 3;
      // desktop: each card takes the first free place around its bead (above-right, above-left, below-right,
      // below-left), so cards never cover each other or leave the screen
      const place: Record<number, [boolean, boolean]> = {};
      if (!narrow) {
        const W = window.innerWidth;
        const H = window.innerHeight;
        const bw = tagW || 200;
        const bh = tagH || 54;
        const taken: [number, number, number, number][] = [];
        // the words of the chapter on screen are taken too
        const card = cards[Math.max(0, Math.min(cards.length - 1, Math.round(fs)))];
        card?.querySelectorAll<HTMLElement>(".ln > span, .k-lead").forEach((el) => {
          const r = el.getBoundingClientRect();
          taken.push([r.left, r.top, r.width, r.height]);
        });
        const overlap = (r: [number, number, number, number]) =>
          taken.reduce((a, q) => {
            const w = Math.min(r[0] + r[2], q[0] + q[2]) - Math.max(r[0], q[0]) + 8;
            const h = Math.min(r[1] + r[3], q[1] + q[3]) - Math.max(r[1], q[1]) + 8;
            return a + (w > 0 && h > 0 ? w * h : 0);
          }, 0) + (r[0] < 8 || r[0] + r[2] > W - 8 || r[1] < 86 || r[1] + r[3] > H - 40 ? 1e9 : 0);
        const hit = (r: [number, number, number, number]) => overlap(r) > 0;
        [...pts.keys()]
          .sort((a, b) => pts[a].x - pts[b].x)
          .forEach((i) => {
            const { x, y } = pts[i];
            const opts: [boolean, boolean, [number, number, number, number]][] = [
              [false, false, [x + 14, y - 14 - bh, bw, bh]],
              [true, false, [x - 14 - bw, y - 14 - bh, bw, bh]],
              [false, true, [x + 14, y + 14, bw, bh]],
              [true, true, [x - 14 - bw, y + 14, bw, bh]],
            ];
            // keep the last place while it still works, so cards do not hop sides while scrolling
            const prev = opts[lastPlace[i] ?? -1];
            // when no place is fully free, take the one that covers the least
            const pick =
              prev && !hit(prev[2])
                ? prev
                : (opts.find((o) => !hit(o[2])) ?? opts.reduce((a, b) => (overlap(b[2]) < overlap(a[2]) ? b : a)));
            lastPlace[i] = opts.indexOf(pick);
            taken.push(pick[2]);
            place[i] = [pick[0], pick[1]];
          });
      }
      tags.forEach((t, i) => {
        const p = pts[i];
        t.style.opacity = p.visible ? (show * smooth(3.6 + i * 0.06, 3.85 + i * 0.06, fs)).toFixed(3) : "0";
        const x = narrow ? gut + slot * order.indexOf(i) : p.x;
        const y = narrow ? top : p.y;
        t.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
        t.classList.toggle("is-flip", !narrow && !!place[i]?.[0]);
        t.classList.toggle("is-below", !narrow && !!place[i]?.[1]);
        t.classList.toggle("is-sent", fs > 4.85 + i * 0.12);
      });
      if (tagNote) tagNote.style.opacity = show.toFixed(3);
    } else if (tags[0]?.style.opacity !== "0") {
      tags.forEach((t) => (t.style.opacity = "0"));
      if (tagNote) tagNote.style.opacity = "0";
    }
  }

  // ------------------------------------------------------------ one ticker for everything
  const tick = (time: number, deltaMs: number) => {
    lenis?.raf(time * 1000);
    frame();
    scene?.tick(deltaMs / 1000);
  };
  gsap.ticker.add(tick);
  gsap.ticker.lagSmoothing(0);
  cleanups.push(() => gsap.ticker.remove(tick));

  const onResize = () => {
    scene?.resize();
    measure();
    measureTag();
    lastF = -1;
    ScrollTrigger.refresh();
  };
  let rz = 0;
  const onResizeDebounced = () => {
    window.clearTimeout(rz);
    rz = window.setTimeout(onResize, 120);
  };
  window.addEventListener("resize", onResizeDebounced);
  cleanups.push(() => window.removeEventListener("resize", onResizeDebounced));
  const ro = new ResizeObserver(() => {
    measure();
    lastF = -1;
  });
  ro.observe(root);
  cleanups.push(() => ro.disconnect());

  const onVis = () => scene?.setPaused(document.hidden);
  document.addEventListener("visibilitychange", onVis);
  cleanups.push(() => document.removeEventListener("visibilitychange", onVis));

  // ------------------------------------------------------------ chapter reveals (once each)
  const ctx = gsap.context(() => {
    sections.forEach((s, i) => {
      const lines = s.querySelectorAll(".ln > span");
      const fades = s.querySelectorAll("[data-fade]");
      if (reduced) return;
      gsap.set(lines, { yPercent: 112 });
      gsap.set(fades, { autoAlpha: 0, y: 18 });
      if (i === 0) return; // the hero is revealed by the intro
      const tl = gsap.timeline({ paused: true });
      tl.to(lines, { yPercent: 0, duration: 1.15, ease: "expo.out", stagger: 0.09 })
        .to(fades, { autoAlpha: 1, y: 0, duration: 0.9, ease: "power3.out", stagger: 0.08 }, 0.35);
      if (i === 3) tl.add(typeBrief(s), 0.6);
      ScrollTrigger.create({
        trigger: s,
        start: "top 55%",
        once: true,
        onEnter: () => tl.play(),
      });
    });
  }, root);
  cleanups.push(() => ctx.revert());

  // ------------------------------------------------------------ hero search box: example briefs type themselves
  const briefEl = root.querySelector<HTMLElement>("[data-briefs]");
  if (briefEl && !reduced) {
    const briefs: string[] = JSON.parse(briefEl.dataset.briefs ?? "[]");
    let k = 1; // the first brief is already on screen
    let timer = 0;
    briefEl.classList.add("is-typing");
    const typeNext = () => {
      const text = briefs[k % briefs.length];
      let n = briefEl.textContent?.length ?? 0;
      // erase what is there, then type the next brief, then hold
      const erase = () => {
        if (n > 0) {
          briefEl.textContent = (briefEl.textContent ?? "").slice(0, --n);
          timer = window.setTimeout(erase, 18);
        } else type(0);
      };
      const type = (i: number) => {
        briefEl.textContent = text.slice(0, i);
        if (i < text.length) timer = window.setTimeout(() => type(i + 1), 38 + Math.random() * 40);
        else {
          k++;
          timer = window.setTimeout(typeNext, 2600);
        }
      };
      erase();
    };
    timer = window.setTimeout(typeNext, 4200);
    cleanups.push(() => window.clearTimeout(timer));
  }

  // ------------------------------------------------------------ intro: the name, the thread, the mist clears
  const intro = root.querySelector<HTMLElement>("[data-intro]");
  const heroLines = sections[0]?.querySelectorAll(".ln > span") ?? [];
  const heroFades = sections[0]?.querySelectorAll("[data-fade]") ?? [];
  const seen = (() => {
    try {
      return sessionStorage.getItem("k-intro") === "1";
    } catch {
      return false;
    }
  })();
  const emerge = { v: reduced ? 1 : 0 };
  const introTl = gsap.timeline({
    onUpdate: () => scene?.setEmerge(emerge.v),
    onComplete: () => {
      scene?.setEmerge(1);
      try {
        sessionStorage.setItem("k-intro", "1");
      } catch {}
    },
  });
  if (reduced) {
    intro?.remove();
    scene?.setEmerge(1);
  } else if (opts.gate) {
    // home (2026-12-12): the gate stands in front of this world. Its own loader replaces the thread intro; the world
    // waits, still in thick mist, while the camera walks into the light behind the gate's doors; that light becomes
    // this world's mist (3.0-3.9 s) and the mist clears onto the threads and the hero.
    intro?.remove();
    lenis?.stop();
    scene?.setPaused(true);
    introTl.pause();
    introTl
      .call(() => scene?.setPaused(false), [], 0)
      .to(emerge, { v: 1, duration: 3.0, ease: "power2.out" }, 3.2)
      .to(heroLines, { yPercent: 0, duration: 1.2, ease: "expo.out", stagger: 0.1 }, 3.9)
      .to(heroFades, { autoAlpha: 1, y: 0, duration: 0.9, ease: "power3.out", stagger: 0.08 }, 4.3)
      .call(() => lenis?.start(), [], 4.0);
    let alive = true;
    cleanups.push(() => void (alive = false));
    opts.gate.then(() => {
      if (alive) introTl.play(0);
    });
  } else if (seen || !intro) {
    intro?.remove();
    introTl
      .to(emerge, { v: 1, duration: 2.0, ease: "power2.out" }, 0)
      .to(heroLines, { yPercent: 0, duration: 1.2, ease: "expo.out", stagger: 0.1 }, 0.15)
      .to(heroFades, { autoAlpha: 1, y: 0, duration: 0.9, ease: "power3.out", stagger: 0.08 }, 0.55);
  } else {
    lenis?.stop();
    const chars = intro.querySelectorAll(".ch > span");
    const line = intro.querySelector(".k-intro-thread");
    gsap.set(chars, { yPercent: 110 });
    gsap.set(line, { scaleX: 0 });
    introTl
      .to(chars, { yPercent: 0, duration: 1.0, ease: "expo.out", stagger: 0.045 }, 0.15)
      .to(line, { scaleX: 1, duration: 1.1, ease: "power3.inOut" }, 0.35)
      .to(intro.querySelector(".k-intro-word"), { autoAlpha: 0, y: -14, duration: 0.6, ease: "power2.in" }, 1.55)
      .to(line, { scaleY: 0, duration: 0.5, ease: "power2.in" }, 1.6)
      .to(intro, { autoAlpha: 0, duration: 0.9, ease: "power2.inOut", onComplete: () => intro.remove() }, 1.85)
      .call(() => lenis?.start(), [], 2.1)
      .to(emerge, { v: 1, duration: 2.6, ease: "power2.out" }, 1.75)
      .to(heroLines, { yPercent: 0, duration: 1.2, ease: "expo.out", stagger: 0.1 }, 2.1)
      .to(heroFades, { autoAlpha: 1, y: 0, duration: 0.9, ease: "power3.out", stagger: 0.08 }, 2.5);
  }
  cleanups.push(() => {
    introTl.kill();
    lenis?.start();
  });

  return () => {
    cleanups.reverse().forEach((c) => c());
    scene?.dispose();
  };

  // ------------------------------------------------------------ helpers
  function typeBrief(s: HTMLElement) {
    const el = s.querySelector<HTMLElement>("[data-type]");
    const reply = s.querySelector<HTMLElement>("[data-understood]");
    const tl = gsap.timeline();
    if (!el) return tl;
    const text = el.dataset.type ?? "";
    const o = { n: 0 };
    gsap.set(reply, { autoAlpha: 0, y: 10 });
    el.textContent = "";
    el.classList.add("is-typing");
    tl.to(o, {
      n: text.length,
      duration: Math.min(2.2, text.length * 0.03),
      ease: "none",
      onUpdate: () => {
        el.textContent = text.slice(0, Math.round(o.n));
      },
      onComplete: () => el.classList.remove("is-typing"),
    }).to(reply, { autoAlpha: 1, y: 0, duration: 0.8, ease: "power3.out" }, "+=0.35");
    return tl;
  }
}
