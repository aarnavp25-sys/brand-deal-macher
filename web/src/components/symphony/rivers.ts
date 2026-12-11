import * as THREE from "three";

/*
  The land after the gate (home "Symphony", 2026-12-11; the user: "second chapter wala background rakh"). A dark
  ground seen in perspective, covered in silky golden flow lines that curl into eddies, like rivers drawn in light.
  The lines are the level sets of a stream function, so they are true flow lines and cost almost nothing to draw.
  The cursor is a light: it brightens the lines near it and stirs them into a whirl around itself. A faint split of
  red and blue at the edges of each line, like an old lens. Scrolling flies the camera forward over the ground.
  Our own code and maths; nothing is taken from unseen's site.
*/

const VERT = /* glsl */ `
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

const FRAG = /* glsl */ `
  precision highp float;
  uniform vec2 uRes;
  uniform float uTime;
  uniform float uFly;
  uniform vec2 uMouse;      // pointer, in 0..1 screen space
  uniform float uStir;      // how strongly the pointer whirls the lines
  uniform float uGlow;      // brightness of the pointer light
  uniform float uMood;      // 0..1 warmth across the chapters
  uniform float uIntro;     // 0..1 the land fades up after the gate
  varying vec2 vUv;

  // a ray from a camera low over the ground, looking down toward the horizon
  vec2 ground(vec2 uv, out float dist) {
    vec2 ndc = uv * 2.0 - 1.0;
    ndc.x *= uRes.x / uRes.y;
    vec3 ro = vec3(0.0, 3.0, 0.0);
    vec3 rd = normalize(vec3(ndc.x * 0.85, ndc.y * 0.85 - 0.42, -1.0));
    if (rd.y > -0.001) { dist = 1e4; return vec2(0.0); }
    float t = -ro.y / rd.y;
    dist = t;
    return ro.xz + rd.xz * t;
  }

  // stream function: its contour lines are the flow lines of the rivers
  float psi(vec2 p, vec2 m) {
    float t = uTime;
    float s = sin(p.x * 0.55 + t * 0.05) * cos(p.y * 0.48 - t * 0.04)
            + 0.62 * sin(p.x * 0.93 + p.y * 0.71 + t * 0.07)
            + 0.38 * cos(p.x * 1.57 - p.y * 1.21 - t * 0.06)
            + 0.20 * sin(p.x * 2.61 + p.y * 2.03 + t * 0.09);
    // the pointer: a whirl that the lines wrap around
    vec2 d = p - m;
    s += uStir * exp(-dot(d, d) / 3.2);
    return s;
  }

  float band(float s, float k, float wid) {
    float v = s * k;
    float f = abs(fract(v) - 0.5);
    return 1.0 - smoothstep(0.0, fwidth(v) * wid, f - 0.01);
  }
  float lines(vec2 p, vec2 m) {
    float s = psi(p, m);
    // silk: a few strong threads, many hairlines between them, gathered into bundles of light and dark
    float strong = band(s, 3.4, 1.5);
    float hair = band(s + 0.013 * sin(p.x * 3.0), 13.0, 1.2);
    float bundle = smoothstep(0.15, 0.95, 0.5 + 0.5 * sin(s * 1.45 + p.y * 0.08 + uTime * 0.05));
    float sheen = (1.0 - smoothstep(0.0, 0.5, abs(fract(s * 3.4) - 0.5))) * 0.16;
    float ribbon = 0.6 + 0.4 * sin(s * 0.37 + p.x * 0.21 - uTime * 0.12);
    return ((strong * 0.75 + hair * 0.42) * (0.35 + 0.65 * bundle) + sheen) * ribbon;
  }

  void main() {
    float dist;
    vec2 P = ground(vUv, dist);
    float dm;
    vec2 M = ground(uMouse, dm);
    vec3 night = mix(vec3(0.055, 0.045, 0.040), vec3(0.075, 0.052, 0.040), uMood);
    if (dist > 999.0) { gl_FragColor = vec4(night, 1.0); return; }
    P.y -= uFly; M.y -= uFly;
    // a faint red/blue split, a touch wider toward the edges of the frame
    float ca = 0.012 + length(vUv - 0.5) * 0.05;
    vec2 side = vec2(ca * dist * 0.08, 0.0);
    float r = lines(P + side, M), g = lines(P, M), b = lines(P - side, M);
    vec3 gold = mix(vec3(0.93, 0.83, 0.68), vec3(1.0, 0.80, 0.58), uMood);
    vec3 col = vec3(r, g, b) * gold;
    // light: a soft ambient that falls into the distance, and the pointer's light on the ground
    float d2 = dot(P - M, P - M);
    float lamp = exp(-d2 / 14.0) * uGlow;
    float amb = 0.34 * (1.0 - smoothstep(4.0, 26.0, dist));
    col *= amb + lamp * 2.4;
    col += gold * exp(-d2 / 2.2) * uGlow * 0.9;                    // the bright heart of the light
    col += gold * exp(-d2 / 30.0) * uGlow * 0.06;                  // and its wide, warm spill
    col = night + col;
    col = mix(col, night, smoothstep(14.0, 32.0, dist));          // haze toward the horizon
    col *= uIntro;
    gl_FragColor = vec4(col, 1.0);
  }
`;

export type Rivers = {
  set(p: number, mood: number): void;
  pointer(x: number, y: number): void; // 0..1 screen space
  tick(dt: number): void;
  resize(): void;
  setPaused(p: boolean): void;
  setIntro(v: number): void;
  dispose(): void;
};

export function createRivers(canvas: HTMLCanvasElement, opts: { reduced: boolean; mobile: boolean }): Rivers | null {
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" });
  } catch {
    return null;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, opts.mobile ? 1 : 1.5));
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const u = {
    uRes: { value: new THREE.Vector2(1, 1) },
    uTime: { value: 0 },
    uFly: { value: 0 },
    uMouse: { value: new THREE.Vector2(0.5, 0.35) },
    uStir: { value: 0 },
    uGlow: { value: 0.6 },
    uMood: { value: 0 },
    uIntro: { value: 0 },
  };
  const mat = new THREE.ShaderMaterial({ uniforms: u, vertexShader: VERT, fragmentShader: FRAG, depthTest: false });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
  scene.add(quad);

  let p = 0, ps = 0, mood = 0, ms = 0, time = 0, paused = false, intro = 0, introS = 0;
  const m = { x: 0.5, y: 0.35, tx: 0.5, ty: 0.35, speed: 0 };

  const resize = () => {
    const w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight;
    renderer.setSize(w, h, false);
    u.uRes.value.set(w, h);
  };
  resize();

  return {
    set(np, nm) {
      p = np;
      mood = nm;
      if (opts.reduced) {
        ps = p;
        ms = mood;
      }
    },
    pointer(x, y) {
      m.speed = Math.min(1, m.speed + Math.hypot(x - m.tx, y - m.ty) * 6);
      m.tx = x;
      m.ty = y;
    },
    setIntro(v) {
      intro = v;
    },
    tick(dt) {
      if (paused) return;
      const d = Math.min(dt, 0.05);
      if (!opts.reduced) time += d;
      ps += (p - ps) * (1 - Math.exp(-d * 3.5));
      ms += (mood - ms) * (1 - Math.exp(-d * 1.5));
      introS += (intro - introS) * (1 - Math.exp(-d * (opts.reduced ? 60 : 1.6)));
      // the light trails the pointer softly; moving it stirs the rivers harder, resting lets them settle
      m.x += (m.tx - m.x) * (1 - Math.exp(-d * 6));
      m.y += (m.ty - m.y) * (1 - Math.exp(-d * 6));
      m.speed *= Math.exp(-d * 1.4);
      u.uTime.value = time;
      u.uFly.value = ps * 60 + time * 0.25;
      u.uMouse.value.set(m.x, m.y);
      u.uStir.value = opts.reduced ? 0 : 0.6 + m.speed * 1.6;
      u.uGlow.value = 0.75 + m.speed * 0.5;
      u.uMood.value = ms;
      u.uIntro.value = introS;
      renderer.render(scene, camera);
    },
    resize,
    setPaused(v) {
      paused = v;
    },
    dispose() {
      quad.geometry.dispose();
      mat.dispose();
      renderer.dispose();
    },
  };
}
