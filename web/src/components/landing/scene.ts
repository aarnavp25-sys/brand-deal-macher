import * as THREE from "three";

/*
  The Kindred world: a forest of 848 hanging Neel threads in Ivory mist, one thread per creator, each ending in a
  small bead. The page scrolls the camera through this one world, chapter by chapter:
    0 your kind   – the edge of the forest at dawn, mist clearing
    1 the noise   – deep among the threads; too many to tell apart
    2 the read    – the world dips into Neel (the dye bath); a Kesar scan reads every bead
    3 the thread  – back in Ivory light, your brand's Kesar thread runs ahead between the creators
    4 the match   – a clearing; the thread ties to three creators and they light up
    5 reach out   – light travels along the thread to each of them
    6 creators    – close to one bead: the other end of the thread is a person
    7 begin       – the camera rises; the whole forest, the thread winding through it
  Everything (camera, colours, thread, glow) is a pure function of one number, the chapter position f (0..7),
  which the page derives from the scroll. Nothing here owns time except the gentle wind and the dust.
*/

export const CHAPTERS = 8;

const IVORY = new THREE.Color("#E1D9D1"); // Ash (2026-12-12: gate palette; the old names are kept)
const IVORY_GROUND = new THREE.Color("#D8CEC2");
const NEEL = new THREE.Color("#332F22"); // Umber
const NEEL_GROUND = new THREE.Color("#14130E"); // Night
const KESAR = new THREE.Color("#C99A6E"); // gold (Bronze light)
const BEAD_DAY = new THREE.Color("#EEE8E1");

const TOP = 42; // threads hang from far above the frame
const CLEAR = new THREE.Vector3(0, 0, -113); // the clearing (x set below from the path)

/** The walkway the camera follows: a slow meander so the forest never reads as a grid. */
const pathX = (z: number) => Math.sin(z * 0.034) * 4.2;
CLEAR.x = pathX(CLEAR.z);

/** Seeded random, so every visit grows the same forest. */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

// ---------------------------------------------------------------- shared GLSL
const SWAY = /* glsl */ `
  uniform float uTime;
  uniform float uWind;
  vec2 sway(float k, float ph, float calm) {
    float w = uWind * (1.0 - calm * 0.85) * k;
    return vec2(sin(uTime * 0.55 + ph), cos(uTime * 0.41 + ph * 1.37)) * w;
  }
`;
const FOG = /* glsl */ `
  uniform vec3 uFog;
  uniform float uDensity;
  float fogF(float d) { return 1.0 - exp(-uDensity * uDensity * d * d); }
`;

// the three creators that the thread finds, in the clearing
const MATCHES = [
  new THREE.Vector3(CLEAR.x - 3.2, 1.2, CLEAR.z + 1.0),
  new THREE.Vector3(CLEAR.x + 0.2, 1.55, CLEAR.z - 1.4),
  new THREE.Vector3(CLEAR.x + 3.4, 1.05, CLEAR.z + 0.6),
];

// ---------------------------------------------------------------- the forest
function makeForest(avoid: THREE.Vector3[]) {
  const r = rng(848);
  const N = 848;
  const base = new Float32Array(N * 3);
  const phase = new Float32Array(N);
  const hl = new Float32Array(N);
  const size = new Float32Array(N);

  const matches = MATCHES;
  let i = 0;
  for (const m of matches) {
    base.set([m.x, m.y, m.z], i * 3);
    phase[i] = r() * 6.28;
    hl[i] = i + 1;
    size[i] = 0.1;
    i++;
  }
  let guard = 0;
  while (i < N && guard++ < 50000) {
    const z = 14 - r() * 196; // 14 .. -182
    const side = r() < 0.5 ? -1 : 1;
    const spread = -Math.log(1 - r() * 0.985) * 6.5; // dense near the walkway, thinning outwards
    const x = pathX(z) + side * (1.5 + spread);
    if (Math.abs(x) > 34) continue;
    if (z > 3 && Math.abs(x) < 5.5) continue; // breathing room behind the hero text
    if (z < 22 && z > -124 && Math.abs(x - pathX(z)) < 1.5) continue; // the walkway
    const dc = Math.hypot(x - CLEAR.x, (z - CLEAR.z) * 0.8);
    if (dc < 7.2) continue; // the clearing
    // never let a thread brush the lens: keep clear of the camera's whole route
    let near = false;
    for (const a of avoid) {
      if ((a.x - x) * (a.x - x) + (a.z - z) * (a.z - z) < 4.8) {
        near = true;
        break;
      }
    }
    if (near) continue;
    base.set([x, 0.25 + r() * 2.7, z], i * 3);
    phase[i] = r() * 6.28;
    hl[i] = 0;
    size[i] = 0.042 + r() * 0.035;
    i++;
  }

  // threads: one thin ribbon each, billboarded around the vertical axis in the shader
  const plane = new THREE.PlaneGeometry(1, 1, 1, 18);
  plane.translate(0, 0.5, 0);
  const tg = new THREE.InstancedBufferGeometry();
  tg.index = plane.index;
  tg.setAttribute("position", plane.getAttribute("position"));
  tg.setAttribute("aBase", new THREE.InstancedBufferAttribute(base, 3));
  tg.setAttribute("aPhase", new THREE.InstancedBufferAttribute(phase, 1));
  tg.setAttribute("aHL", new THREE.InstancedBufferAttribute(hl, 1));
  tg.instanceCount = N;

  const common = {
    uTime: { value: 0 },
    uWind: { value: 0.16 },
    uFog: { value: IVORY.clone() },
    uDensity: { value: 0.2 },
    uInk: { value: NEEL.clone() },
    uKesar: { value: KESAR.clone() },
    uHL: { value: 0 },
    uPixel: { value: 0.001 },
    uScanZ: { value: 999 },
    uScan: { value: 0 },
    uNeel: { value: 0 },
  };

  const threadMat = new THREE.ShaderMaterial({
    uniforms: common,
    transparent: true,
    depthWrite: false,
    vertexShader: /* glsl */ `
      ${SWAY}
      uniform float uPixel;
      attribute vec3 aBase;
      attribute float aPhase;
      attribute float aHL;
      varying float vEdge; varying float vDist; varying float vThin; varying float vHL; varying float vY; varying float vZ;
      void main() {
        float y = mix(aBase.y, ${TOP.toFixed(1)}, position.y);
        float k = pow(1.0 - position.y, 1.7);
        vec2 s = sway(k, aPhase + y * 0.035, step(0.5, aHL));
        vec3 p = vec3(aBase.x + s.x, y, aBase.z + s.y);
        vec3 toCam = cameraPosition - p; toCam.y = 0.0;
        vec3 side = normalize(cross(vec3(0.0, 1.0, 0.0), normalize(toCam + vec3(1e-4))));
        float dist = length(cameraPosition - p);
        float w = max(0.016, dist * uPixel * 1.35);
        p += side * position.x * w;
        vec4 mv = viewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        vEdge = position.x * 2.0; vDist = -mv.z; vThin = 0.016 / w; vHL = aHL; vY = y; vZ = aBase.z;
      }`,
    fragmentShader: /* glsl */ `
      ${FOG}
      uniform vec3 uInk; uniform vec3 uKesar; uniform float uHL; uniform float uScanZ; uniform float uScan; uniform float uNeel;
      varying float vEdge; varying float vDist; varying float vThin; varying float vHL; varying float vY; varying float vZ;
      void main() {
        float a = 1.0 - smoothstep(0.2, 1.0, abs(vEdge));
        a *= clamp(vThin * 1.6, 0.32, 1.0);
        // threads right beside the camera stay soft, like out-of-focus foreground
        a *= mix(0.3, 1.0, smoothstep(1.4, 5.0, vDist));
        vec3 c = uInk;
        float hl = step(0.5, vHL) * uHL;
        // the read: a band of Kesar light passing through, threads already read keep a faint glow
        float band = exp(-pow((vZ - uScanZ) / 3.2, 2.0)) * uScan;
        float read = step(uScanZ, vZ) * uScan * 0.25 * uNeel;
        c = mix(c, uKesar, max(hl, band));
        c += uKesar * read;
        a = mix(a, min(1.0, a * 1.6), max(hl, band));
        // threads thin out as they climb into the light
        a *= mix(1.0, 0.25, smoothstep(4.0, 18.0, vY));
        float f = fogF(vDist);
        c = mix(c, uFog, f);
        a *= 1.0 - f * 0.9;
        gl_FragColor = vec4(c, a);
#include <colorspace_fragment>
      }`,
  });
  const threads = new THREE.Mesh(tg, threadMat);
  threads.frustumCulled = false;
  threads.renderOrder = 2;

  // beads: the creators themselves
  const ico = new THREE.IcosahedronGeometry(1, 2);
  const bg = new THREE.InstancedBufferGeometry();
  bg.index = ico.index;
  bg.setAttribute("position", ico.getAttribute("position"));
  bg.setAttribute("normal", ico.getAttribute("normal"));
  bg.setAttribute("aBase", new THREE.InstancedBufferAttribute(base, 3));
  bg.setAttribute("aPhase", new THREE.InstancedBufferAttribute(phase, 1));
  bg.setAttribute("aHL", new THREE.InstancedBufferAttribute(hl, 1));
  bg.setAttribute("aSize", new THREE.InstancedBufferAttribute(size, 1));
  bg.instanceCount = N;
  const beadMat = new THREE.ShaderMaterial({
    uniforms: { ...common, uBead: { value: BEAD_DAY.clone() }, uGlowPick: { value: 0 } },
    vertexShader: /* glsl */ `
      ${SWAY}
      attribute vec3 aBase; attribute float aPhase; attribute float aHL; attribute float aSize;
      varying vec3 vN; varying vec3 vV; varying float vDist; varying float vHL; varying float vZ;
      void main() {
        vec2 s = sway(1.0, aPhase + aBase.y * 0.035, step(0.5, aHL));
        vec3 c0 = vec3(aBase.x + s.x, aBase.y, aBase.z + s.y);
        // beads that drift right up to the lens shrink away instead of becoming blobs
        float near = smoothstep(0.9, 3.2, length(cameraPosition - c0));
        vec3 p = c0 + position * aSize * near;
        vec4 mv = viewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        vN = normal; vV = normalize(cameraPosition - p); vDist = -mv.z; vHL = aHL; vZ = aBase.z;
      }`,
    fragmentShader: /* glsl */ `
      ${FOG}
      uniform vec3 uBead; uniform vec3 uInk; uniform vec3 uKesar; uniform float uHL; uniform float uScanZ; uniform float uScan;
      uniform float uNeel; uniform float uGlowPick;
      varying vec3 vN; varying vec3 vV; varying float vDist; varying float vHL; varying float vZ;
      void main() {
        vec3 L = normalize(vec3(0.35, 0.8, -0.5));
        vec3 N = normalize(vN);
        float d = max(dot(N, L), 0.0);
        float rim = pow(1.0 - max(dot(N, normalize(vV)), 0.0), 2.5);
        float spec = pow(max(dot(reflect(-L, N), normalize(vV)), 0.0), 24.0);
        vec3 shade = mix(uInk, uBead, 0.55);
        vec3 c = mix(shade, uBead, 0.35 + 0.65 * d);
        float hl = step(0.5, vHL) * uHL;
        float pick = step(0.5, vHL) * step(vHL, 1.5) * uGlowPick;
        float band = exp(-pow((vZ - uScanZ) / 3.2, 2.0)) * uScan;
        vec3 glow = uKesar * (0.9 + 0.5 * d);
        c = mix(c, glow + 0.25, max(max(hl, band), pick));
        c = mix(c, mix(uBead, uKesar, 0.25) * (0.75 + 0.35 * d), step(uScanZ, vZ) * uScan * uNeel * 0.85);
        c += spec * 0.35 + rim * mix(vec3(0.12), uKesar * 0.6, max(hl, pick));
        c = mix(c, uFog, fogF(vDist));
        gl_FragColor = vec4(c, 1.0);
#include <colorspace_fragment>
      }`,
  });
  const beads = new THREE.Mesh(bg, beadMat);
  beads.frustumCulled = false;
  beads.renderOrder = 1;

  return { threads, beads, threadMat, beadMat, matches, common };
}

// ---------------------------------------------------------------- your thread
function makeThread(matches: THREE.Vector3[], common: Record<string, THREE.IUniform>) {
  // the main run: from just in front of the viewer (chapter 3) through the forest to the clearing
  const pts: THREE.Vector3[] = [];
  const r = rng(7);
  const z0 = -66;
  const hub = new THREE.Vector3(CLEAR.x, 1.3, CLEAR.z + 4.6);
  for (let z = z0; z > hub.z + 4; z -= 6.5) {
    const t = (z - z0) / (hub.z - z0);
    pts.push(new THREE.Vector3(pathX(z) + Math.sin(z * 0.31) * 0.75, 0.95 + Math.sin(z * 0.19 + 1) * 0.35 + t * 0.3 + r() * 0.05, z));
  }
  pts.push(hub);
  const main = new THREE.CatmullRomCurve3(pts, false, "centripetal");

  const branches = matches.map((m, i) => {
    const mid = hub.clone().lerp(m, 0.5);
    mid.y += 0.25 + i * 0.05;
    mid.x += (i - 1) * 0.3;
    return new THREE.CatmullRomCurve3([hub.clone(), mid, m.clone().add(new THREE.Vector3(0, 0.02, 0))], false, "centripetal");
  });

  const mat = (draw: { value: number }) =>
    new THREE.ShaderMaterial({
      uniforms: { ...common, uDraw: draw },
      transparent: true,
      depthWrite: false,
      vertexShader: /* glsl */ `
        uniform float uPixel;
        varying float vU; varying float vDist;
        void main() {
          vec4 w = modelMatrix * vec4(position, 1.0);
          float dist = length(cameraPosition - w.xyz);
          w.xyz += normal * max(0.0, dist * uPixel * 1.5 - 0.012);
          vec4 mv = viewMatrix * w;
          gl_Position = projectionMatrix * mv;
          vU = uv.x; vDist = -mv.z;
        }`,
      fragmentShader: /* glsl */ `
        ${FOG}
        uniform vec3 uKesar; uniform float uDraw;
        varying float vU; varying float vDist;
        void main() {
          if (vU > uDraw) discard;
          vec3 c = uKesar * 1.12;
          float head = smoothstep(uDraw - 0.025, uDraw, vU);
          c = mix(c, vec3(1.0, 0.86, 0.6), head * 0.7);
          float f = fogF(vDist) * 0.75;
          gl_FragColor = vec4(mix(c, uFog, f), 1.0 - f * 0.6);
#include <colorspace_fragment>
        }`,
    });

  const drawMain = { value: 0 };
  const drawBranch = { value: 0 };
  const group = new THREE.Group();
  group.add(new THREE.Mesh(new THREE.TubeGeometry(main, 420, 0.014, 6, false), mat(drawMain)));
  for (const b of branches) group.add(new THREE.Mesh(new THREE.TubeGeometry(b, 60, 0.01, 6, false), mat(drawBranch)));
  group.children.forEach((m) => (m.renderOrder = 3));

  return { group, main, branches, drawMain, drawBranch };
}

// ---------------------------------------------------------------- light, ground, dust
function makeGround(common: Record<string, THREE.IUniform>) {
  const uGround = { value: IVORY_GROUND.clone() };
  const uPool = { value: 0 };
  const g = new THREE.Mesh(
    new THREE.PlaneGeometry(700, 700, 1, 1),
    new THREE.ShaderMaterial({
      uniforms: { ...common, uGround, uPool, uClear: { value: CLEAR.clone() } },
      vertexShader: /* glsl */ `
        varying vec3 vW; varying float vDist;
        void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vec4 mv = viewMatrix * w; vDist = -mv.z; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: /* glsl */ `
        ${FOG}
        uniform vec3 uGround; uniform vec3 uKesar; uniform float uPool; uniform vec3 uClear;
        varying vec3 vW; varying float vDist;
        void main() {
          vec3 c = uGround;
          float pool = exp(-pow(length(vW.xz - uClear.xz) / 5.0, 2.0)) * uPool;
          c = mix(c, mix(uGround, uKesar, 0.55), pool);
          gl_FragColor = vec4(mix(c, uFog, fogF(vDist) * 0.96), 1.0);
#include <colorspace_fragment>
        }`,
    })
  );
  g.rotation.x = -Math.PI / 2;
  g.renderOrder = -1;
  return { ground: g, uGround, uPool };
}

function makeSun() {
  const uColor = { value: KESAR.clone() };
  const uStrength = { value: 0.55 };
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.ShaderMaterial({
      uniforms: { uColor, uStrength },
      transparent: true,
      depthWrite: false,
      depthTest: false,
      blending: THREE.AdditiveBlending,
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uColor; uniform float uStrength; varying vec2 vUv;
        void main(){
          float r = length(vUv - 0.5) * 2.0;
          float halo = pow(max(0.0, 1.0 - r), 2.6);
          float core = smoothstep(0.16, 0.13, r);
          gl_FragColor = vec4(uColor * (halo * 0.55 + core * 0.5) * uStrength, 1.0);
#include <colorspace_fragment>
        }`,
    })
  );
  m.position.set(pathX(-240), 13, -240);
  m.scale.setScalar(110);
  m.renderOrder = 0.5;
  return { sun: m, uColor, uStrength };
}

function makeDust(count: number) {
  const r = rng(21);
  const pos = new Float32Array(count * 3);
  const seed = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    pos.set([(r() - 0.5) * 30, r() * 9, (r() - 0.5) * 30], i * 3);
    seed[i] = r();
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("aSeed", new THREE.BufferAttribute(seed, 1));
  const uniforms = {
    uTime: { value: 0 },
    uCam: { value: new THREE.Vector3() },
    uColor: { value: KESAR.clone() },
    uAlpha: { value: 0.5 },
    uScale: { value: 300 },
  };
  const pts = new THREE.Points(
    g,
    new THREE.ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      vertexShader: /* glsl */ `
        uniform float uTime; uniform vec3 uCam; uniform float uScale; attribute float aSeed; varying float vA;
        void main(){
          vec3 p = position;
          p.y += mod(uTime * (0.05 + aSeed * 0.08), 9.0);
          p.x += sin(uTime * 0.2 + aSeed * 30.0) * 0.4;
          vec3 rel = mod(p - uCam + vec3(15.0, 0.0, 15.0), vec3(30.0, 9.0, 30.0)) - vec3(15.0, 0.0, 15.0);
          vec3 w = uCam + rel; w.y = mod(p.y, 9.0);
          vec4 mv = viewMatrix * vec4(w, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = uScale * (0.012 + aSeed * 0.02) / -mv.z;
          vA = smoothstep(30.0, 4.0, -mv.z) * smoothstep(0.4, 2.0, -mv.z);
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uColor; uniform float uAlpha; varying float vA;
        void main(){ float d = length(gl_PointCoord - 0.5); if (d > 0.5) discard; gl_FragColor = vec4(uColor, (1.0 - d * 2.0) * vA * uAlpha);
#include <colorspace_fragment>
}`,
    })
  );
  pts.frustumCulled = false;
  pts.renderOrder = 4;
  return { dust: pts, uniforms };
}

function makePulses(count: number) {
  const pos = new Float32Array(count * 3);
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  const uniforms = { uAlpha: { value: 0 }, uScale: { value: 300 }, uColor: { value: new THREE.Color("#FFD9A0") } };
  const pts = new THREE.Points(
    g,
    new THREE.ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: `uniform float uScale; void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); gl_Position = projectionMatrix * mv; gl_PointSize = uScale * 0.12 / -mv.z; }`,
      fragmentShader: `uniform vec3 uColor; uniform float uAlpha; void main(){ float d = length(gl_PointCoord - 0.5); float a = pow(max(0.0, 1.0 - d * 2.0), 2.2); gl_FragColor = vec4(uColor * a * uAlpha, 1.0);
#include <colorspace_fragment>
}`,
    })
  );
  pts.frustumCulled = false;
  pts.renderOrder = 5;
  return { pulses: pts, pos, uniforms, attr: g.getAttribute("position") as THREE.BufferAttribute };
}

// ---------------------------------------------------------------- camera route
function cameraRoute() {
  const c = CLEAR;
  const at = (z: number, dx = 0, y = 1.6) => new THREE.Vector3(pathX(z) + dx, y, z);
  // keyframe i is where the camera stands at chapter i; the clearing is framed right of the words
  const pos = [
    new THREE.Vector3(0, 1.75, 17), // 0 your kind: the edge of the forest
    at(-14, 0, 1.5), // 1 the noise: among the threads
    at(-40, 0.2, 2.3), // 2 the read
    at(-60, -0.6, 1.35), // 3 your thread: it runs on ahead
    new THREE.Vector3(c.x - 1.6, 2.7, c.z + 15.5), // 4 the match: the clearing opens
    new THREE.Vector3(c.x - 2.0, 2.5, c.z + 14.2), // 5 reach out: the same view, held, a slow push
    new THREE.Vector3(c.x + 5.8, 2.6, c.z + 9.0), // 6 creators: across the clearing, the three of them together
    new THREE.Vector3(c.x + 1, 24, c.z + 30), // 7 begin: above it all
  ];
  const look = [
    new THREE.Vector3(0, 2.6, -24),
    at(-44, 2.2, 2.2),
    at(-72, 0, 1.6),
    at(-92, 0, 1.0),
    new THREE.Vector3(c.x - 5.0, 1.2, c.z),
    new THREE.Vector3(c.x - 5.2, 1.22, c.z),
    new THREE.Vector3(c.x + 4.6, 1.35, c.z - 1),
    new THREE.Vector3(c.x, 0, c.z - 6),
  ];
  return {
    pos: new THREE.CatmullRomCurve3(pos, false, "centripetal"),
    look: new THREE.CatmullRomCurve3(look, false, "centripetal"),
  };
}

// ---------------------------------------------------------------- the scene
export type KindredScene = {
  /** Chapter position 0..7 (fractional). */
  setChapter(f: number): void;
  /** The smoothed chapter the camera is at right now (what the overlays should follow). */
  chapter(): number;
  /** Stand at chapter f at once, without travelling there (app pages: each page is one place in the world). */
  jump(f: number): void;
  /** Pointer parallax, x and y in -1..1; the camera leans a little toward it, softly. */
  nudge(x: number, y: number): void;
  /** Called every frame by the page's ticker, dt in seconds. */
  tick(dt: number): void;
  resize(): void;
  /** Screen positions (CSS px) of the three matched creators, for the cards. */
  matchScreen(): { x: number; y: number; visible: boolean }[];
  /** 0..1 how far into the mist the forest has emerged (intro). */
  setEmerge(v: number): void;
  setPaused(p: boolean): void;
  dispose(): void;
};

export function createScene(canvas: HTMLCanvasElement, opts: { reduced: boolean; mobile: boolean }): KindredScene | null {
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: "high-performance" });
  } catch {
    return null;
  }
  // Lower for smoothness (user, 2026-12-12: "atak raha hai ... thoda resolution kam kar"): 1.25x desktop, 1x phones.
  // This scene also runs behind the dashboard and app pages.
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, opts.mobile ? 1 : 1.25));
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  scene.background = IVORY.clone();
  const camera = new THREE.PerspectiveCamera(opts.mobile ? 62 : 50, 1, 0.05, 400);

  const route = cameraRoute();
  const avoid: THREE.Vector3[] = [];
  for (let k = 0; k <= 240; k++) avoid.push(route.pos.getPoint(k / 240));
  const forest = makeForest(avoid);
  const thread = makeThread(forest.matches, forest.common);
  const ground = makeGround(forest.common);
  const sun = makeSun();
  const dust = makeDust(opts.mobile ? 260 : 520);
  const pulses = makePulses(6);
  scene.add(sun.sun, ground.ground, forest.beads, forest.threads, thread.group, dust.dust, pulses.pulses);

  const u = forest.common;
  let f = 0; // target chapter
  let fs = 0; // smoothed chapter
  let emerge = opts.reduced ? 1 : 0;
  let time = 0;
  let paused = false;
  const lean = { x: 0, y: 0, tx: 0, ty: 0 };
  const camPos = new THREE.Vector3();
  const camLook = new THREE.Vector3();
  const tmpC = new THREE.Color();
  const tmpV = new THREE.Vector3();

  function resize() {
    const w = canvas.clientWidth || window.innerWidth;
    const h = canvas.clientHeight || window.innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.fov = w < 700 ? 64 : 50;
    camera.updateProjectionMatrix();
    // world units per CSS pixel at distance 1, so threads never get thinner than about one pixel
    u.uPixel.value = (2 * Math.tan((camera.fov * Math.PI) / 360)) / h;
    const scale = h * renderer.getPixelRatio();
    dust.uniforms.uScale.value = scale;
    pulses.uniforms.uScale.value = scale;
  }
  resize();

  function apply() {
    const x = fs;
    // camera: keyframe i sits exactly at t = i / 7
    const t = Math.min(1, Math.max(0, x / (CHAPTERS - 1)));
    route.pos.getPoint(opts.reduced ? 0 : t, camPos);
    route.look.getPoint(opts.reduced ? 0 : t, camLook);
    if (!opts.reduced) {
      // a breath of handheld drift, so the camera never feels like it is on rails
      camPos.x += Math.sin(time * 0.21) * 0.06;
      camPos.y += Math.sin(time * 0.17 + 1) * 0.04;
    }
    camPos.x += lean.x * 0.45;
    camPos.y += lean.y * 0.22;
    // on tall screens the words sit below the scene, so frame the clearing in the middle instead of to the right
    if (camera.aspect < 0.9) {
      const k = smooth(3.3, 3.8, x) * (1 - smooth(5.4, 5.9, x));
      camLook.x += (CLEAR.x + 0.2 - camLook.x) * k;
      camPos.z += 3.5 * k;
      camPos.y += 0.6 * k;
    }
    camera.position.copy(camPos);
    camera.lookAt(camLook);

    // mood: Ivory day, a dip into Neel for "the read"
    const neel = smooth(1.45, 2.0, x) * (1 - smooth(2.55, 3.1, x));
    u.uNeel.value = neel;
    (u.uFog.value as THREE.Color).copy(IVORY).lerp(NEEL, neel);
    (scene.background as THREE.Color).copy(u.uFog.value as THREE.Color);
    (u.uInk.value as THREE.Color).copy(NEEL).lerp(tmpC.copy(IVORY).multiplyScalar(0.92), neel);
    ground.uGround.value.copy(IVORY_GROUND).lerp(NEEL_GROUND, neel);
    (forest.beadMat.uniforms.uBead.value as THREE.Color).copy(BEAD_DAY).lerp(tmpC.set("#CFC6BA"), neel);

    // mist: thick at the very start (intro), clearest when the camera rises
    const base = 0.03 + neel * 0.008 - smooth(6.2, 7, x) * 0.016;
    u.uDensity.value = base + (1 - emerge) * 0.2;

    // the read
    u.uScan.value = smooth(1.55, 1.9, x) * (1 - smooth(2.7, 3.05, x));
    u.uScanZ.value = THREE.MathUtils.lerp(-18, -98, smooth(1.6, 2.9, x));

    // your thread, then the three creators it finds
    thread.drawMain.value = smooth(2.5, 3.45, x);
    thread.drawBranch.value = smooth(3.35, 3.75, x);
    u.uHL.value = smooth(3.55, 3.85, x);
    forest.beadMat.uniforms.uGlowPick.value = smooth(5.6, 6.0, x);
    ground.uPool.value = smooth(3.6, 4.0, x) * 0.6;

    // light from the end of the forest; dimmer under Neel
    sun.uStrength.value = (0.5 + smooth(6.2, 7, x) * 0.35) * (1 - neel * 0.6);
    sun.sun.quaternion.copy(camera.quaternion);

    // reach out: light running along the thread to each creator
    const reach = smooth(4.55, 4.95, x) * (1 - smooth(6.5, 7, x) * 0.6);
    pulses.uniforms.uAlpha.value = reach;
    if (reach > 0.001) {
      for (let i = 0; i < 6; i++) {
        const k = (time * 0.13 + i / 6) % 1;
        const b = thread.branches[i % 3];
        if (k < 0.8) thread.main.getPoint(0.35 + (k / 0.8) * 0.65, tmpV);
        else b.getPoint((k - 0.8) / 0.2, tmpV);
        pulses.attr.setXYZ(i, tmpV.x, tmpV.y, tmpV.z);
      }
      pulses.attr.needsUpdate = true;
    }

    dust.uniforms.uCam.value.copy(camPos);
    dust.uniforms.uAlpha.value = 0.55 * (1 - neel * 0.3);
    (dust.uniforms.uColor.value as THREE.Color).copy(KESAR).lerp(IVORY, neel * 0.6);
  }

  // Smoothness first: every ~2 s of frames, if they average slower than ~50 fps, the resolution steps down once more
  // (1.5x, then 1.25x). It never goes back up, so it cannot flicker between sizes.
  let perfFrames = 0, perfTime = 0;
  function watchSpeed(dt: number) {
    if (dt > 0.25) return; // a hidden tab or a paused page, not slowness
    perfFrames++;
    perfTime += dt;
    if (perfFrames < 120) return;
    const slow = perfTime / perfFrames > 0.02;
    perfFrames = 0;
    perfTime = 0;
    const pr = renderer.getPixelRatio();
    if (slow && pr > 1) {
      renderer.setPixelRatio(1);
      resize();
    }
  }

  function tick(dt: number) {
    if (paused) return;
    watchSpeed(dt);
    const d = Math.min(dt, 0.05);
    if (!opts.reduced) time += d;
    u.uTime.value = time;
    dust.uniforms.uTime.value = time;
    // the camera follows the scroll with a soft lag; the page's smooth scroll does most of the work
    fs += (f - fs) * (1 - Math.exp(-d * 5.5));
    lean.x += (lean.tx - lean.x) * (1 - Math.exp(-d * 2.5));
    lean.y += (lean.ty - lean.y) * (1 - Math.exp(-d * 2.5));
    if (Math.abs(f - fs) < 1e-4) fs = f;
    apply();
    renderer.render(scene, camera);
  }

  function matchScreen() {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    return forest.matches.map((m) => {
      tmpV.copy(m).project(camera);
      return { x: (tmpV.x * 0.5 + 0.5) * w, y: (-tmpV.y * 0.5 + 0.5) * h, visible: tmpV.z < 1 };
    });
  }

  return {
    setChapter(v) {
      f = v;
      if (opts.reduced) fs = v;
    },
    chapter: () => fs,
    jump(v) {
      f = v;
      fs = v;
    },
    nudge(x, y) {
      if (opts.reduced) return;
      lean.tx = x;
      lean.ty = y;
    },
    tick,
    resize,
    matchScreen,
    setEmerge(v) {
      emerge = v;
    },
    setPaused(p) {
      paused = p;
    },
    dispose() {
      scene.traverse((o) => {
        const m = o as THREE.Mesh;
        m.geometry?.dispose();
        const mat = m.material as THREE.Material | THREE.Material[] | undefined;
        if (Array.isArray(mat)) mat.forEach((x) => x.dispose());
        else mat?.dispose();
      });
      renderer.dispose();
    },
  };
}
