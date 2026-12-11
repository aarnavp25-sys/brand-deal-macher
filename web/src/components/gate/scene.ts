import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

/*
  The home page's first screen in 3D (2026-12-12), built step by step with the user after the first screen of unseen's
  The Symphony of Vines (studied, not copied): our gate (a Rodin model the user made, recoloured to the Kindred
  palette), a row of trees behind it on the left, a hazy dusk sky, the low sun behind on the right.

  - The gate and the camera never move. Only the world behind the gate (sky, two rows of trees) drifts a little with
    the mouse and on its own; the tops of the trees sway.
  - With the pointer over the gate, the two door leaves try to open a little and stop, as if locked. Nothing opens
    them but the "Enter experience" button: enter() swings them open and takes the camera through the doorway.
  - Files: /gate/model.glb (the user's Rodin model, packed for the web with gltfpack: meshopt geometry, 2K WebP textures), /symphony/sky.jpg (free
    photo by Lucas van Oort, Unsplash licence; the trees are cut out of it, the sky is rebuilt from its haze).
*/

export type KindredGate = {
  /** Swing the doors open onto the light behind them and walk the camera into it (about 3 s). Returns where the
   *  light is on the screen (0..1 from the top left), so the page can let it fill the screen from there. */
  enter(): { x: number; y: number };
  dispose(): void;
};

type Opts = {
  reduced: boolean;
  /** The scene is drawn and the gate placed: the words may come in. */
  onReady: () => void;
  /** The pointer has come onto the gate (another try at the locked doors). */
  onTry: () => void;
};

// The Kindred palette: Ash stone, Bronze-gold ornament, Umber iron.
const ASH = new THREE.Color("#E1D9D1"), GOLD = new THREE.Color("#C99A6E"), UMBER = new THREE.Color("#332F22");

/** Recolour Rodin's gate: ornament = what Rodin made metal, door = inside the doorway, the rest is stone; each keeps
 *  its own light and dark, so the carving and the patina stay. vPosL is the model's own (quantised) position. */
function recolour(mat: THREE.MeshStandardMaterial) {
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { uAsh: { value: ASH }, uGold: { value: GOLD }, uUmber: { value: UMBER } });
    sh.vertexShader = sh.vertexShader.replace("void main() {", "varying vec3 vPosL;\nvoid main() {\n vPosL = position;");
    sh.fragmentShader = sh.fragmentShader
      .replace("void main() {", "uniform vec3 uAsh; uniform vec3 uGold; uniform vec3 uUmber; varying vec3 vPosL;\nvoid main() {")
      .replace(
        "#include <metalnessmap_fragment>",
        `#include <metalnessmap_fragment>
        {
          vec3 c = diffuseColor.rgb;
          vec3 s = pow(max(c, vec3(0.0)), vec3(1.0 / 2.2));
          float l = dot(s, vec3(0.299, 0.587, 0.114));
          vec2 q = vPosL.xy / vec2(16044.0, 16383.0);
          float u = (q.x - 0.5) / 0.175;
          float kDoor = step(abs(u), 1.0) * step(0.04, q.y) * step(q.y, 0.65 + 0.042 * (1.0 - u * u));
          float kGold = smoothstep(0.35, 0.7, metalnessFactor);
          float kIron = kDoor * (1.0 - kGold);
          float kStone = max(0.0, 1.0 - kGold - kIron);
          float shade = smoothstep(0.05, 0.85, l);
          vec3 stone = mix(uAsh * vec3(0.78, 0.7, 0.6), uAsh, mix(1.0, shade, 0.4));
          vec3 gold  = uGold * clamp(pow(l / 0.5, 1.2), 0.3, 1.3);
          vec3 iron  = uUmber * mix(0.75, 1.35, shade * 0.5);
          diffuseColor.rgb = stone * kStone + gold * kGold + iron * kIron;
          metalnessFactor = kGold * 0.9 + kIron * 0.35;
          roughnessFactor = kGold * 0.34 + kIron * 0.5 + kStone * 0.82;
        }`
      );
  };
  mat.needsUpdate = true;
}

type Door = { pivot: THREE.Object3D; dir: number; a: number; v: number };

/** The model is one piece: cut the two door leaves out of it (every triangle inside the doorway, front to back) into
 *  their own meshes, each turning on a hinge at its side of the doorway. */
function splitDoors(root: THREE.Object3D): Door[] {
  let mesh: THREE.Mesh | null = null;
  root.traverse((o) => {
    if ((o as THREE.Mesh).isMesh && !mesh) mesh = o as THREE.Mesh;
  });
  if (!mesh) return [];
  const m = mesh as THREE.Mesh;
  const geo = m.geometry;
  const pos = geo.attributes.position as THREE.BufferAttribute | THREE.InterleavedBufferAttribute;
  const idx = geo.index!.array;
  const inter = (pos as THREE.InterleavedBufferAttribute).isInterleavedBufferAttribute === true;
  const arr = (inter ? (pos as THREE.InterleavedBufferAttribute).data.array : (pos as THREE.BufferAttribute).array) as ArrayLike<number>;
  const st = inter ? (pos as THREE.InterleavedBufferAttribute).data.stride : pos.itemSize;
  const of = inter ? (pos as THREE.InterleavedBufferAttribute).offset : 0;
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (let v = 0; v < pos.count; v++) {
    const x = arr[v * st + of], y = arr[v * st + of + 1];
    if (x < x0) x0 = x;
    if (x > x1) x1 = x;
    if (y < y0) y0 = y;
    if (y > y1) y1 = y;
  }
  const nt = idx.length / 3, cls = new Uint8Array(nt);
  let nL = 0, nR = 0, zSum = 0, zN = 0;
  for (let t = 0; t < nt; t++) {
    const a = idx[3 * t] * st + of, b = idx[3 * t + 1] * st + of, c = idx[3 * t + 2] * st + of;
    const qx = ((arr[a] + arr[b] + arr[c]) / 3 - x0) / (x1 - x0);
    const qy = ((arr[a + 1] + arr[b + 1] + arr[c + 1]) / 3 - y0) / (y1 - y0);
    const u = (qx - 0.5) / 0.175;
    if (Math.abs(u) < 1 && qy > 0.04 && qy < 0.65 + 0.042 * (1 - u * u)) {
      cls[t] = qx < 0.5 ? 1 : 2;
      if (cls[t] === 1) nL++;
      else nR++;
      zSum += arr[a + 2];
      zN++;
    }
  }
  const keep = new Uint32Array(idx.length - (nL + nR) * 3), L = new Uint32Array(nL * 3), R = new Uint32Array(nR * 3);
  let k = 0, l = 0, r = 0;
  for (let t = 0; t < nt; t++) {
    const w = cls[t];
    const dst = w === 0 ? keep : w === 1 ? L : R;
    const j = w === 0 ? k : w === 1 ? l : r;
    dst[j] = idx[3 * t];
    dst[j + 1] = idx[3 * t + 1];
    dst[j + 2] = idx[3 * t + 2];
    if (w === 0) k += 3;
    else if (w === 1) l += 3;
    else r += 3;
  }
  geo.setIndex(new THREE.BufferAttribute(keep, 1));
  const name = (arr as unknown as { constructor: { name: string } }).constructor.name;
  const den = pos.normalized ? ({ Uint16Array: 65535, Int16Array: 32767, Uint8Array: 255, Int8Array: 127 } as Record<string, number>)[name] ?? 1 : 1;
  const zH = zSum / Math.max(1, zN) / den;
  m.updateMatrix();
  const doors: Door[] = [];
  ([[L, x0 + 0.325 * (x1 - x0), 1], [R, x0 + 0.675 * (x1 - x0), -1]] as const).forEach(([ix, hx, dir]) => {
    const g2 = new THREE.BufferGeometry();
    for (const n in geo.attributes) g2.setAttribute(n, geo.attributes[n]);
    g2.setIndex(new THREE.BufferAttribute(ix, 1));
    const hinge = new THREE.Vector3(hx / den, 0, zH).applyMatrix4(m.matrix);
    const pivot = new THREE.Object3D();
    pivot.position.copy(hinge);
    m.parent!.add(pivot);
    const leaf = new THREE.Mesh(g2, m.material);
    leaf.position.copy(m.position).sub(hinge);
    leaf.quaternion.copy(m.quaternion);
    leaf.scale.copy(m.scale);
    leaf.castShadow = leaf.receiveShadow = true;
    leaf.frustumCulled = false;
    leaf.userData.door = true;
    pivot.add(leaf);
    doors.push({ pivot, dir, a: 0, v: 0 });
  });
  return doors;
}

const T18 = Math.tan(THREE.MathUtils.degToRad(18)); // half the camera's 36° field of view

export function createKindredGate(canvas: HTMLCanvasElement, opts: Opts): KindredGate | null {
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  } catch {
    return null;
  }
  let alive = true;
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  renderer.setSize(innerWidth, innerHeight, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTex;
  scene.environmentIntensity = 0.18;

  const camera = new THREE.PerspectiveCamera(36, innerWidth / innerHeight, 0.1, 200);
  const eye = new THREE.Vector3(0, 0.9, 8.6), aim = new THREE.Vector3(0, 2.45, 0);
  camera.position.copy(eye);
  camera.lookAt(aim);

  const wind = { value: 0 };
  const layers: { obj: THREE.Object3D; x: number; y: number; shift: number }[] = [];
  const disposables: { dispose(): void }[] = [envTex, pmrem];

  // light: a warm sky into the shade, the low sun high on the right behind the gate (rims, long shadows), a little front
  scene.add(new THREE.HemisphereLight("#e9c48f", "#2a1d12", 0.38));
  const sun = new THREE.DirectionalLight("#ffc77a", 4.2);
  sun.position.set(7, 8, -5);
  sun.castShadow = true;
  sun.shadow.mapSize.set(4096, 4096);
  Object.assign(sun.shadow.camera, { left: -4, right: 8, top: 7, bottom: -2, near: 1, far: 30 });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.02;
  scene.add(sun);
  const fill = new THREE.DirectionalLight("#f0c896", 0.32);
  fill.position.set(-4, 2.5, 8);
  scene.add(fill);

  // the ground the gate stands on, melting into the sky with distance
  const groundGeo = new THREE.PlaneGeometry(200, 200), groundMat = new THREE.MeshStandardMaterial({ color: "#5E4429", roughness: 1 });
  const ground = new THREE.Mesh(groundGeo, groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);
  disposables.push(groundGeo, groundMat);

  let gate: THREE.Object3D | null = null;
  let doors: Door[] = [];
  let rect: { minX: number; maxX: number; minY: number; maxY: number } | null = null;
  let img: HTMLImageElement | null = null;

  /** The gate's points on screen (NDC), ignoring the few stray points the model has (0.05% each side). */
  function extent() {
    camera.updateMatrixWorld();
    gate!.updateMatrixWorld(true);
    const xs: number[] = [], ys: number[] = [];
    const v = new THREE.Vector3();
    gate!.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh || o.userData.door) return;
      const a = mesh.geometry.attributes.position;
      for (let i = 0; i < a.count; i += 3) {
        v.fromBufferAttribute(a, i).applyMatrix4(mesh.matrixWorld).project(camera);
        xs.push(v.x);
        ys.push(v.y);
      }
    });
    const sx = Float32Array.from(xs).sort(), sy = Float32Array.from(ys).sort(), q = Math.floor(sx.length * 0.0005);
    return { maxX: sx[sx.length - 1 - q], minY: sy[q], minX: sx[q], maxY: sy[sy.length - 1 - q] };
  }

  /** Place the gate as the reference places its gatehouse: its right side at the right edge, its bottom just past the
   *  bottom, its top a little below the top. A tall (phone) screen keeps the top half for the words. */
  function fit() {
    if (!gate) return null;
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    const tall = camera.aspect < 0.9;
    const target = tall ? { right: 1.02, bottom: -1.03, top: 0.05 } : { right: 0.97, bottom: -1.03, top: 0.76 };
    for (let k = 0; k < 24; k++) {
      const e = extent();
      const dist = eye.distanceTo(gate.position), halfW = T18 * dist * camera.aspect, halfH = T18 * dist;
      gate.scale.multiplyScalar(1 + 0.6 * ((target.top - target.bottom) / (e.maxY - e.minY) - 1));
      gate.position.x += (target.right - e.maxX) * halfW;
      aim.y -= (target.bottom - e.minY) * halfH * 0.8;
      camera.lookAt(aim);
    }
    return extent();
  }

  // the trees: the dark trees cut out of the sky photo, in their own colours
  let treeSheet: HTMLCanvasElement | null = null;
  function treeRow(u0: number, u1: number, v0: number, v1: number, x0: number, x1: number, z: number) {
    const c = treeSheet!;
    const cw = Math.round((u1 - u0) * c.width), ch = Math.round((v1 - v0) * c.height);
    const rc = document.createElement("canvas");
    rc.width = cw;
    rc.height = ch;
    const rg = rc.getContext("2d")!;
    rg.drawImage(c, u0 * c.width, v0 * c.height, cw, ch, 0, 0, cw, ch);
    rg.globalCompositeOperation = "destination-in";
    const fx = rg.createLinearGradient(0, 0, cw, 0);
    fx.addColorStop(0, "rgba(0,0,0,0)");
    fx.addColorStop(0.04, "#000");
    fx.addColorStop(1, "#000");
    rg.fillStyle = fx;
    rg.fillRect(0, 0, cw, ch);
    const fy = rg.createLinearGradient(0, 0, 0, ch);
    fy.addColorStop(0, "#000");
    fy.addColorStop(0.86, "#000");
    fy.addColorStop(1, "rgba(0,0,0,0)");
    rg.fillStyle = fy;
    rg.fillRect(0, 0, cw, ch);
    const t = new THREE.CanvasTexture(rc);
    t.colorSpace = THREE.SRGBColorSpace;
    const w = x1 - x0, h = (w * ch) / cw;
    const mat = new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, fog: true });
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.uTime = wind;
      sh.vertexShader = sh.vertexShader
        .replace("#include <common>", "#include <common>\nuniform float uTime;")
        .replace(
          "#include <begin_vertex>",
          `#include <begin_vertex>
          float tops = smoothstep(0.45, 1.0, uv.y);
          transformed.x += (sin(uTime * 0.7 + position.x * 0.35) * 0.06 + sin(uTime * 1.9 + position.x * 1.3) * 0.015) * tops;`
        );
    };
    const geo = new THREE.PlaneGeometry(w, h, 48, 24);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set((x0 + x1) / 2, h / 2 - 0.05, z);
    scene.add(mesh);
    layers.push({ obj: mesh, x: mesh.position.x, y: mesh.position.y, shift: z < -20 ? 0.012 : 0.02 });
    disposables.push(t, mat, geo);
  }

  function placeTrees(e: { minX: number }) {
    for (const L of layers.splice(1)) scene.remove(L.obj);
    const im = img!;
    const ratio = (0.95 * im.width) / (0.56 * im.height);
    const rowAt = (z: number, topFrac: number, behind: number) => {
      const depth = eye.z - z, halfW = T18 * depth * camera.aspect;
      const x1 = (e.minX + behind) * halfW, h = (1 - topFrac) * 2 * T18 * depth * 0.84;
      treeRow(0.02, 0.97, 0.24, 0.8, x1 - h * ratio, x1, z);
    };
    rowAt(-26, 0.33, 0.12); // far, fainter in the haze
    rowAt(-12, 0.37, 0.18); // near
  }

  (async () => {
    const im = new Image();
    im.src = "/symphony/sky.jpg";
    await im.decode();
    if (!alive) return;
    img = im;
    // the sky alone, with no trees and no sun: each row takes the haze of the photo's right edge (no trees there)
    const sk = document.createElement("canvas");
    sk.width = 1200;
    sk.height = 800;
    const sg = sk.getContext("2d")!;
    const src = document.createElement("canvas");
    src.width = 1;
    src.height = im.height;
    const s1 = src.getContext("2d", { willReadFrequently: true })!;
    s1.drawImage(im, im.width - 8, 0, 1, im.height, 0, 0, 1, im.height);
    const col = s1.getImageData(0, 0, 1, im.height).data;
    const treeTop = Math.round(im.height * 0.27);
    for (let y = 0; y < sk.height; y++) {
      const yy = Math.min(treeTop, Math.round((y / sk.height) * im.height));
      sg.fillStyle = `rgb(${col[yy * 4]},${col[yy * 4 + 1]},${col[yy * 4 + 2]})`;
      sg.fillRect(0, y, sk.width, 1);
    }
    const horizon = new THREE.Color(`rgb(${col[treeTop * 4]},${col[treeTop * 4 + 1]},${col[treeTop * 4 + 2]})`);
    scene.background = horizon.clone();
    scene.fog = new THREE.Fog(horizon.getHex(), 3, 55);
    const skyTex = new THREE.CanvasTexture(sk);
    skyTex.colorSpace = THREE.SRGBColorSpace;
    const skyGeo = new THREE.PlaneGeometry(120, 80), skyMat = new THREE.MeshBasicMaterial({ map: skyTex, fog: false });
    const sky = new THREE.Mesh(skyGeo, skyMat);
    sky.position.set(-4, 4, -46);
    scene.add(sky);
    layers.push({ obj: sky, x: sky.position.x, y: sky.position.y, shift: 0.006 });
    disposables.push(skyTex, skyGeo, skyMat);

    // the trees' sheet: keep only the dark trees of the photo
    const c = document.createElement("canvas");
    c.width = im.width;
    c.height = im.height;
    const g = c.getContext("2d", { willReadFrequently: true })!;
    g.drawImage(im, 0, 0);
    const d = g.getImageData(0, 0, c.width, c.height), p = d.data;
    for (let i = 0; i < p.length; i += 4) {
      const l = (p[i] * 0.3 + p[i + 1] * 0.59 + p[i + 2] * 0.11) / 255;
      p[i + 3] = 255 * Math.min(1, Math.max(0, (0.36 - l) / 0.16));
    }
    g.putImageData(d, 0, 0);
    treeSheet = c;

    const gltf = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync("/gate/model.glb");
    if (!alive) return;
    const model = gltf.scene;
    model.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (mesh.isMesh) {
        mesh.castShadow = mesh.receiveShadow = true;
        recolour(mesh.material as THREE.MeshStandardMaterial);
        disposables.push(mesh.geometry, mesh.material as THREE.Material);
        const mat = mesh.material as THREE.MeshStandardMaterial;
        [mat.map, mat.normalMap, mat.metalnessMap, mat.roughnessMap].forEach((t) => t && disposables.push(t));
      }
    });
    doors = splitDoors(model);
    const box = new THREE.Box3().setFromObject(model), size = box.getSize(new THREE.Vector3()), mid = box.getCenter(new THREE.Vector3());
    const k = 5.3 / size.y;
    model.scale.multiplyScalar(k);
    model.position.set(-mid.x * k, -box.min.y * k, -mid.z * k);
    const holder = new THREE.Group();
    holder.add(model);
    holder.rotation.y = -0.16;
    holder.position.set(1.95, 0, 0);
    scene.add(holder);
    gate = holder;
    rect = fit();
    placeTrees(rect!);
    placeLight();
    renderer.render(scene, camera);
    opts.onReady();
  })().catch(() => {
    if (alive) opts.onReady(); // without the model the words still come; the sky and trees stay
  });

  // the light behind the doors: a bright warm glow filling the doorway (it shows through the crack when the doors are
  // pushed, and floods out when they open), and a soft spill of it in front of the gate
  const glowCanvas = document.createElement("canvas");
  glowCanvas.width = glowCanvas.height = 256;
  {
    const gx = glowCanvas.getContext("2d")!;
    const gr = gx.createRadialGradient(128, 128, 0, 128, 128, 128);
    gr.addColorStop(0, "rgba(255, 252, 242, 1)");
    gr.addColorStop(0.45, "rgba(255, 240, 212, 0.9)");
    gr.addColorStop(1, "rgba(255, 226, 180, 0)");
    gx.fillStyle = gr;
    gx.fillRect(0, 0, 256, 256);
  }
  const glowTex = new THREE.CanvasTexture(glowCanvas);
  glowTex.colorSpace = THREE.SRGBColorSpace;
  const backGeo = new THREE.PlaneGeometry(1, 1);
  const backMat = new THREE.MeshBasicMaterial({ color: "#FFF3DC", toneMapped: false, fog: false });
  const back = new THREE.Mesh(backGeo, backMat);
  const spillMat = new THREE.SpriteMaterial({ map: glowTex, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, toneMapped: false, fog: false, opacity: 0 });
  const spill = new THREE.Sprite(spillMat);
  disposables.push(glowTex, backGeo, backMat, spillMat);
  const doorway = { mid: new THREE.Vector3(), n: new THREE.Vector3(), w: 1, h: 1 };
  function placeLight() {
    if (!gate || doors.length !== 2) return;
    const a = new THREE.Vector3(), b = new THREE.Vector3();
    doors[0].pivot.getWorldPosition(a);
    doors[1].pivot.getWorldPosition(b);
    const gh = new THREE.Box3().setFromObject(gate).getSize(new THREE.Vector3()).y;
    doorway.mid.copy(a).add(b).multiplyScalar(0.5);
    doorway.mid.y = 0;
    doorway.w = a.distanceTo(b);
    doorway.h = gh * 0.64;
    doorway.n.set(Math.sin(gate.rotation.y), 0, Math.cos(gate.rotation.y)); // the gate's front
    back.position.copy(doorway.mid).addScaledVector(doorway.n, -0.35).setY(doorway.h / 2);
    back.rotation.y = gate.rotation.y;
    back.scale.set(doorway.w * 1.04, doorway.h * 1.02, 1);
    spill.position.copy(doorway.mid).addScaledVector(doorway.n, 0.3).setY(doorway.h * 0.5);
    if (!back.parent) scene.add(back, spill);
  }

  // pointer: tries at the gate, and the small drift of the world behind it
  let hovering = false, px = 0, py = 0, mx = 0, my = 0;
  const onMove = (ev: PointerEvent) => {
    px = (ev.clientX / innerWidth) * 2 - 1;
    py = -((ev.clientY / innerHeight) * 2 - 1);
    const over = !!rect && !entering && px > rect.minX && px < rect.maxX && py > rect.minY && py < rect.maxY;
    if (over && !hovering) {
      doors.forEach((dd) => (dd.v += 1.4)); // a push at the doors
      opts.onTry();
    }
    hovering = over;
  };
  const onResize = () => {
    renderer.setSize(innerWidth, innerHeight, false);
    if (!gate || entering) return;
    rect = fit();
    if (rect && img) placeTrees(rect);
    placeLight();
  };
  addEventListener("pointermove", onMove, { passive: true });
  addEventListener("resize", onResize);

  // entering: the doors swing wide and the camera walks through the doorway
  let entering = false, enterT = 0, lightAt = { x: 0.65, y: 0.6 };
  const from = new THREE.Vector3(), through = new THREE.Vector3(), lookFrom = new THREE.Vector3(), lookTo = new THREE.Vector3();
  const look = new THREE.Vector3();

  let last = performance.now(), time = 0, raf = 0;
  const loop = (now: number) => {
    raf = requestAnimationFrame(loop);
    if (document.hidden) {
      last = now;
      return;
    }
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    time += dt;
    if (!opts.reduced) wind.value = time;
    const sm = (a: number, b: number, x: number) => {
      const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
      return t * t * (3 - 2 * t);
    };
    if (entering) {
      // the doors swing wide onto the light, the camera walks into the doorway, the light grows until it fills the eye
      enterT += dt;
      const open = sm(0, 1.6, enterT);
      doors.forEach((dd) => (dd.pivot.rotation.y = dd.dir * (dd.a + (1.5 - dd.a) * open)));
      const w = sm(0.5, 3.0, enterT);
      camera.position.lerpVectors(from, through, w);
      camera.lookAt(look.lerpVectors(lookFrom, lookTo, sm(0.3, 2.2, enterT)));
      renderer.toneMappingExposure = 1 + 1.2 * sm(1.8, 3.0, enterT);
      spillMat.opacity = 0.2 + 0.5 * open + 0.3 * sm(1.6, 2.6, enterT);
      const s = doorway.w * (1.4 + 1.4 * open + 5 * sm(1.8, 3.0, enterT));
      spill.scale.set(s, s, 1);
    } else {
      // the doors: pulled towards a small opening while the pointer is on the gate, tugging now and then, held by the lock
      const want = hovering ? 0.15 + 0.05 * Math.pow(Math.max(0, Math.sin(time * 3.2)), 6) : 0;
      doors.forEach((dd) => {
        dd.v += ((want - dd.a) * 70 - dd.v * 8) * dt;
        dd.a += dd.v * dt;
        dd.pivot.rotation.y = dd.dir * dd.a;
      });
      const crack = doors.length ? Math.max(0, doors[0].a) / 0.2 : 0;
      spillMat.opacity = Math.min(0.35, crack * 0.3);
      const s = doorway.w * (1.2 + crack * 0.6);
      spill.scale.set(s, s, 1);
      // the gate and the camera stay; the world behind moves a little with the mouse and on its own
      if (!opts.reduced) {
        mx += (px - mx) * (1 - Math.exp(-dt * 2));
        my += (py - my) * (1 - Math.exp(-dt * 2));
        for (const L of layers) {
          const depth = eye.z - L.obj.position.z, halfW = T18 * depth * camera.aspect, halfH = T18 * depth;
          L.obj.position.x = L.x + (-mx + Math.sin(time * 0.13) * 0.4) * L.shift * halfW;
          L.obj.position.y = L.y + (-my * 0.5 + Math.sin(time * 0.11) * 0.2) * L.shift * halfH;
        }
      }
    }
    renderer.render(scene, camera);
  };
  raf = requestAnimationFrame(loop);

  return {
    enter() {
      if (entering) return lightAt;
      entering = true;
      hovering = false;
      from.copy(camera.position);
      lookFrom.copy(aim);
      // the doorway's middle: between the two hinges, a third of the way up the gate
      const at = { x: 0.65, y: 0.6 };
      if (doors.length === 2 && gate) {
        const c = doorway.mid.clone().setY(doorway.h * 0.48);
        through.copy(c).addScaledVector(doorway.n, 0.5);         // just inside the doorway: all light
        lookTo.copy(c).addScaledVector(doorway.n, -10);
        const p = c.clone().project(camera);
        at.x = (p.x + 1) / 2;
        at.y = (1 - p.y) / 2;
      } else {
        through.copy(camera.position).add(new THREE.Vector3(0, 0, -6));
        lookTo.copy(aim).add(new THREE.Vector3(0, 0, -20));
      }
      if (opts.reduced) enterT = 4;
      lightAt = at;
      return at;
    },
    dispose() {
      alive = false;
      cancelAnimationFrame(raf);
      removeEventListener("pointermove", onMove);
      removeEventListener("resize", onResize);
      disposables.forEach((x) => x.dispose());
      renderer.dispose(); // (no forceContextLoss: React may mount again on the same canvas)
    },
  };
}
