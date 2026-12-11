import * as THREE from "three";

/*
  The land beyond the gate (home page "Symphony", 2026-12-11, made after unseen's Symphony of Vines; our own code and
  art). A dark heightfield seen from a low flying camera, shaded by its slope, banded by fine contour lines, with one
  ember contour that moves to each chapter. The cursor carves a glowing path into the land that slowly fills back in.
  The page drives two numbers: how far you have flown (scroll) and which chapter you are in (tint).
*/

const N = 48; // remembered points of the carved path

const VERT = /* glsl */ `
  uniform float uTime;
  uniform float uFly;
  uniform vec4 uTrail[${N}];
  varying float vH;
  varying float vCarve;
  varying vec3 vWorld;

  vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
  vec2 mod289(vec2 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
  vec3 permute(vec3 x) { return mod289(((x * 34.0) + 1.0) * x); }
  float snoise(vec2 v) {
    const vec4 C = vec4(0.211324865405187, 0.366025403784439, -0.577350269189626, 0.024390243902439);
    vec2 i = floor(v + dot(v, C.yy));
    vec2 x0 = v - i + dot(i, C.xx);
    vec2 i1 = (x0.x > x0.y) ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
    vec4 x12 = x0.xyxy + C.xxzz; x12.xy -= i1;
    i = mod289(i);
    vec3 p = permute(permute(i.y + vec3(0.0, i1.y, 1.0)) + i.x + vec3(0.0, i1.x, 1.0));
    vec3 m = max(0.5 - vec3(dot(x0, x0), dot(x12.xy, x12.xy), dot(x12.zw, x12.zw)), 0.0);
    m = m * m; m = m * m;
    vec3 x = 2.0 * fract(p * C.www) - 1.0;
    vec3 h = abs(x) - 0.5;
    vec3 ox = floor(x + 0.5);
    vec3 a0 = x - ox;
    m *= 1.79284291400159 - 0.85373472095314 * (a0 * a0 + h * h);
    vec3 g; g.x = a0.x * x0.x + h.x * x0.y; g.yz = a0.yz * x12.xz + h.yz * x12.yw;
    return 130.0 * dot(m, g);
  }
  float fbm(vec2 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 5; i++) { s += a * snoise(p); p *= 2.03; a *= 0.5; } return s; }

  float land(vec2 q) {
    // broad, soft forms first (like land shaped by glaciers), a little detail on top
    float h = fbm(q * 0.02) * 7.5 + fbm(q * 0.07 + 7.0) * 1.1;
    return h + sin(q.x * 0.04 + uTime * 0.05) * 0.3; // a very slow swell, so the land is never frozen
  }
  float carveAt(vec2 q) {
    float c = 0.0;
    for (int i = 0; i < ${N}; i++) { vec2 d = q - uTrail[i].xy; c += exp(-dot(d, d) / 4.0) * uTrail[i].w * 0.7; }
    return c;
  }
  varying vec3 vN;
  void main() {
    vec3 p = position;
    vec2 q = vec2(p.x, p.z - uFly);          // land coordinates: the land slides toward the camera as you fly
    float carve = carveAt(q);
    float h = land(q) - carve * 2.4;
    // smooth normal from the height field itself, so the land never looks faceted
    float e = 0.6;
    float hx = land(q + vec2(e, 0.0)) - land(q - vec2(e, 0.0));
    float hz = land(q + vec2(0.0, e)) - land(q - vec2(0.0, e));
    vN = normalize(vec3(-hx, 2.0 * e, -hz));
    vH = h; vCarve = carve;
    vec4 w = modelMatrix * vec4(p.x, h, p.z, 1.0);
    vWorld = w.xyz;
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`;

const FRAG = /* glsl */ `
  uniform vec3 uTint;
  uniform vec3 uFog;
  uniform vec3 uEmberCol;
  uniform float uEmber;
  uniform float uEmberOn;
  varying float vH;
  varying float vCarve;
  varying vec3 vWorld;
  varying vec3 vN;
  void main() {
    vec3 n = normalize(vN);
    // low, raking light: most of the land stays in shadow, only the soft crests catch it
    float lit = clamp(dot(n, normalize(vec3(-0.6, 0.45, 0.25))), 0.0, 1.0);
    vec3 col = mix(vec3(0.022, 0.02, 0.016), uTint * 0.36, pow(lit, 2.8));
    col += uTint * 0.03 * smoothstep(-2.0, 6.0, vH); // higher ground a touch lighter
    // fine contour lines, like the land drawn by an engraver
    float b = vH * 2.2;
    float line = 1.0 - smoothstep(0.0, fwidth(b) * 1.2, abs(fract(b - 0.5) - 0.5));
    col += line * 0.05 * (uTint + 0.1);
    // the ember contour of this chapter
    float e = 1.0 - smoothstep(0.0, fwidth(vH) * 1.6, abs(vH - uEmber));
    col = mix(col, uEmberCol, e * 0.95 * uEmberOn);
    // the path the cursor carved glows a little
    col += uEmberCol * smoothstep(0.1, 1.0, vCarve) * 0.32;
    float dist = length(vWorld - cameraPosition);
    col = mix(col, uFog, smoothstep(26.0, 96.0, dist));
    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
  }
`;

// per chapter: tint of the lit slopes, fog, height of the ember line
const MOODS = [
  { tint: new THREE.Color("#A29D92"), fog: new THREE.Color("#14130E"), ember: 1.4 }, // the land of creators: cool ash
  { tint: new THREE.Color("#B8895E"), fog: new THREE.Color("#1A140E"), ember: -0.8 }, // the reading: warm earth
  { tint: new THREE.Color("#9C8270"), fog: new THREE.Color("#120F0B"), ember: 2.6 }, // the meeting: dusk
];

export type Terrain = {
  /** p 0..1 how far through the experience; chapter 0..2 (fractional) for colour. */
  set(p: number, chapter: number): void;
  /** Pointer in normalised device coordinates (-1..1). */
  pointer(x: number, y: number): void;
  tick(dt: number): void;
  resize(): void;
  setPaused(p: boolean): void;
  dispose(): void;
};

export function createTerrain(canvas: HTMLCanvasElement, opts: { reduced: boolean; mobile: boolean }): Terrain | null {
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  } catch {
    return null;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, opts.mobile ? 1.5 : 1.75));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene();
  scene.background = MOODS[0].fog.clone();
  const camera = new THREE.PerspectiveCamera(52, 1, 0.1, 220);

  const seg = opts.mobile ? 170 : 260;
  const geo = new THREE.PlaneGeometry(170, 150, seg, seg);
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, 0, -45);
  const trail = Array.from({ length: N }, () => new THREE.Vector4(0, 0, 0, 0));
  const u = {
    uTime: { value: 0 },
    uFly: { value: 0 },
    uTrail: { value: trail },
    uTint: { value: MOODS[0].tint.clone() },
    uFog: { value: MOODS[0].fog.clone() },
    uEmberCol: { value: new THREE.Color("#D0622E") },
    uEmber: { value: MOODS[0].ember },
    uEmberOn: { value: 1 },
  };
  const land = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: u, vertexShader: VERT, fragmentShader: FRAG }));
  scene.add(land);

  let p = 0, ps = 0, ch = 0, chs = 0, time = 0, paused = false, head = 0;
  const lean = { x: 0, y: 0, tx: 0, ty: 0 };
  const ray = new THREE.Raycaster();
  const ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const hit = new THREE.Vector3();
  const last = new THREE.Vector2(1e9, 1e9);
  const tmp = new THREE.Color();

  const resize = () => {
    const w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.fov = w < 700 ? 62 : 52;
    camera.updateProjectionMatrix();
  };
  resize();

  const pointer = (x: number, y: number) => {
    lean.tx = x;
    lean.ty = y;
    if (opts.reduced) return;
    ray.setFromCamera(new THREE.Vector2(x, y), camera);
    if (!ray.ray.intersectPlane(ground, hit)) return;
    const qx = hit.x, qz = hit.z - u.uFly.value;
    const dist = Math.hypot(qx - last.x, qz - last.y);
    if (dist < 0.9) return;
    const steps = dist > 30 ? 1 : Math.min(6, Math.ceil(dist / 0.9));
    for (let s = 1; s <= steps; s++) {
      const k = s / steps;
      trail[head].set(dist > 30 ? qx : last.x + (qx - last.x) * k, dist > 30 ? qz : last.y + (qz - last.y) * k, 0, 1);
      head = (head + 1) % N;
    }
    last.set(qx, qz);
  };

  const tick = (dt: number) => {
    if (paused) return;
    const d = Math.min(dt, 0.05);
    if (!opts.reduced) time += d;
    ps += (p - ps) * (1 - Math.exp(-d * 4));
    chs += (ch - chs) * (1 - Math.exp(-d * 1.6));
    lean.x += (lean.tx - lean.x) * (1 - Math.exp(-d * 2));
    lean.y += (lean.ty - lean.y) * (1 - Math.exp(-d * 2));
    for (const t of trail) t.w *= Math.exp(-d * 0.28); // the path fills back in, slowly

    u.uTime.value = time;
    u.uFly.value = ps * 260 + time * 0.6;
    // colour of the chapter you are in
    const i = Math.min(MOODS.length - 2, Math.floor(chs)), k = Math.min(1, chs - i);
    (u.uTint.value as THREE.Color).copy(MOODS[i].tint).lerp(tmp.copy(MOODS[i + 1].tint), k);
    (u.uFog.value as THREE.Color).copy(MOODS[i].fog).lerp(tmp.copy(MOODS[i + 1].fog), k);
    (scene.background as THREE.Color).copy(u.uFog.value as THREE.Color);
    u.uEmber.value = MOODS[i].ember + (MOODS[i + 1].ember - MOODS[i].ember) * k + Math.sin(time * 0.2) * 0.15;

    // a low flight: the camera dips and rises with the land, banks a little toward the pointer
    const bob = Math.sin(time * 0.25) * 0.35;
    camera.position.set(lean.x * 2.2, 17 + bob + ps * 2 - lean.y * 0.8, 28);
    camera.lookAt(lean.x * 4, -3 - ps * 1.5, -24);
    camera.rotation.z += -lean.x * 0.03;
    renderer.render(scene, camera);
  };

  return {
    set(np, nch) {
      p = np;
      ch = Math.max(0, Math.min(MOODS.length - 1, nch));
      if (opts.reduced) {
        ps = p;
        chs = ch;
      }
    },
    pointer,
    tick,
    resize,
    setPaused(v) {
      paused = v;
    },
    dispose() {
      geo.dispose();
      (land.material as THREE.Material).dispose();
      renderer.dispose();
    },
  };
}
