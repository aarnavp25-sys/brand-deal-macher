import * as THREE from "three";

/*
  The gatehouse in real 3D (home "Symphony"), because the reference (unseen's The Symphony of Vines) is a 3D scene:
  the camera turns with the mouse, the side of the wall shows, the gate opens when you come near it, and the first
  shot glides in from low and to the left. Our own geometry; textures are free photos (Unsplash licence, see
  public/symphony/CREDIT.txt): wall.jpg for the stone, sky.jpg for the sky and the trees, gate.jpg for the iron.

  Units are metres. The wall stands on z = 0 facing the camera; its top sweeps up in a great curve to a pier with a
  ball finial on the right; a deep arch is cut through it; two iron leaves hang in the arch on hinges.
*/

export type Gate3D = {
  /** Fully open the leaves and fly the camera through the arch. */
  enter(): void;
  dispose(): void;
};

type Opts = { reduced: boolean; leaves: [HTMLCanvasElement, HTMLCanvasElement]; trees: HTMLCanvasElement; onPeek: (v: boolean) => void };

const ARCH = { x: 1.15, w: 2.5, spring: 2.45 }; // centre x, width, height where the round top starts

export function createGate3D(canvas: HTMLCanvasElement, opts: Opts): Gate3D | null {
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false });
  } catch {
    return null;
  }
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.75));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  const haze = new THREE.Color("#C9A57C");
  scene.background = haze.clone();
  scene.fog = new THREE.FogExp2(haze.getHex(), 0.022);
  const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 200);

  const loader = new THREE.TextureLoader();
  const tex = (url: string, srgb = true) => {
    const t = loader.load(url);
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  };

  // ---------- sky and the low sun, far behind
  const skyTex = tex("/symphony/sky.jpg");
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(120, 80), new THREE.MeshBasicMaterial({ map: skyTex, fog: false }));
  sky.position.set(-2.5, -3, -38);
  scene.add(sky);

  // ---------- trees in the wind: the trees cut from the sky photo, on a bending sheet
  const treeTex = new THREE.CanvasTexture(opts.trees);
  treeTex.colorSpace = THREE.SRGBColorSpace;
  const treeUniforms = { uTime: { value: 0 } };
  const treeMat = new THREE.MeshBasicMaterial({ map: treeTex, transparent: true, depthWrite: false, fog: true });
  treeMat.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = treeUniforms.uTime;
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nuniform float uTime;")
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
         float tops = smoothstep(0.35, 0.85, uv.y);
         transformed.x += (sin(uTime * 0.9 + position.x * 0.25) * 0.35 + sin(uTime * 2.3 + position.y * 0.9) * 0.08) * tops;`
      );
  };
  const trees = new THREE.Mesh(new THREE.PlaneGeometry(52, 34.7, 40, 30), treeMat);
  trees.position.set(-6, 1.6, -20);
  scene.add(trees);

  // ---------- ground
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.MeshStandardMaterial({ color: "#3A2D20", roughness: 1 }));
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  // ---------- the gatehouse
  const stone = tex("/symphony/wall.jpg");
  stone.wrapS = stone.wrapT = THREE.RepeatWrapping;
  stone.repeat.set(0.16, 0.16);
  const stoneMat = new THREE.MeshStandardMaterial({ map: stone, color: "#D9C2A2", roughness: 0.95, metalness: 0 });

  const wallShape = new THREE.Shape();
  wallShape.moveTo(-3.4, -0.4);
  wallShape.lineTo(-3.4, 1.6);
  wallShape.bezierCurveTo(-2.3, 4.6, 0.6, 6.1, 3.6, 6.25);
  wallShape.lineTo(4.6, 6.25);
  wallShape.lineTo(4.6, -0.4);
  wallShape.closePath();
  const hole = new THREE.Path();
  const ax0 = ARCH.x - ARCH.w / 2, ax1 = ARCH.x + ARCH.w / 2, r = ARCH.w / 2;
  hole.moveTo(ax0, -0.3);
  hole.lineTo(ax0, ARCH.spring);
  hole.absarc(ARCH.x, ARCH.spring, r, Math.PI, 0, true);
  hole.lineTo(ax1, -0.3);
  hole.closePath();
  wallShape.holes.push(hole);
  const wall = new THREE.Mesh(new THREE.ExtrudeGeometry(wallShape, { depth: 0.9, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.04, bevelSegments: 2, curveSegments: 48 }), stoneMat);
  wall.position.z = -0.45;
  wall.castShadow = wall.receiveShadow = true;
  scene.add(wall);

  // a cornice that overhangs the curved top
  const top = new THREE.CubicBezierCurve(new THREE.Vector2(-3.4, 1.6), new THREE.Vector2(-2.3, 4.6), new THREE.Vector2(0.6, 6.1), new THREE.Vector2(3.6, 6.25));
  const band = new THREE.Shape();
  const pts = top.getPoints(64);
  band.moveTo(pts[0].x - 0.1, pts[0].y - 0.05);
  pts.forEach((p) => band.lineTo(p.x, p.y + 0.24));
  band.lineTo(4.9, 6.49);
  band.lineTo(4.9, 6.2);
  [...pts].reverse().forEach((p) => band.lineTo(p.x, p.y - 0.04));
  band.closePath();
  const cornice = new THREE.Mesh(new THREE.ExtrudeGeometry(band, { depth: 1.25, bevelEnabled: false, curveSegments: 64 }), stoneMat);
  cornice.position.z = -0.62;
  cornice.castShadow = true;
  scene.add(cornice);

  // the pier and its ball
  const pier = new THREE.Mesh(new THREE.BoxGeometry(1.0, 7.4, 1.9), stoneMat);
  pier.position.set(5.1, 3.5, 0);
  pier.castShadow = pier.receiveShadow = true;
  const cap = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.28, 2.2), stoneMat);
  cap.position.set(5.1, 7.33, 0);
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.46, 32, 24), stoneMat);
  ball.position.set(5.1, 7.93, 0);
  ball.castShadow = true;
  scene.add(pier, cap, ball);

  // light pouring through the arch, behind the gate
  const gc = document.createElement("canvas");
  gc.width = gc.height = 256;
  const gx = gc.getContext("2d")!;
  const gg = gx.createRadialGradient(128, 150, 10, 128, 150, 150);
  gg.addColorStop(0, "#FFF4DE");
  gg.addColorStop(0.45, "#F2CF98");
  gg.addColorStop(1, "#9C7348");
  gx.fillStyle = gg;
  gx.fillRect(0, 0, 256, 256);
  const glowTex = new THREE.CanvasTexture(gc);
  glowTex.colorSpace = THREE.SRGBColorSpace;
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(ARCH.w * 1.6, ARCH.spring + r + 1.4), new THREE.MeshBasicMaterial({ map: glowTex, fog: false }));
  glow.position.set(ARCH.x, (ARCH.spring + r) / 2, -2.2);
  scene.add(glow);

  // ---------- the gate: two leaves of iron on hinges at the sides of the arch
  const leafH = ARCH.spring + r - 0.08, leafW = ARCH.w / 2 - 0.02;
  const mkLeaf = (cv: HTMLCanvasElement, side: -1 | 1) => {
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(leafW, leafH),
      new THREE.MeshStandardMaterial({ map: t, transparent: true, alphaTest: 0.08, color: "#5A4632", roughness: 0.6, metalness: 0.4, side: THREE.DoubleSide })
    );
    m.castShadow = true;
    m.position.set((side * leafW) / -2, leafH / 2 - 0.02, 0);
    const hinge = new THREE.Group();
    hinge.position.set(side === -1 ? ax0 + 0.01 : ax1 - 0.01, 0, -0.1);
    m.position.x = side === -1 ? leafW / 2 : -leafW / 2;
    hinge.add(m);
    scene.add(hinge);
    return { hinge, tex: t };
  };
  const leafL = mkLeaf(opts.leaves[0], -1);
  const leafR = mkLeaf(opts.leaves[1], 1);

  // ---------- light: a low sun behind and to the left, a warm fill
  scene.add(new THREE.HemisphereLight("#F3D5AA", "#2B2118", 0.9));
  const sun = new THREE.DirectionalLight("#FFD9A8", 2.4);
  sun.position.set(-14, 9, -10);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -12;
  sun.shadow.camera.right = 12;
  sun.shadow.camera.top = 12;
  sun.shadow.camera.bottom = -4;
  scene.add(sun);
  const front = new THREE.DirectionalLight("#E8C9A0", 0.55);
  front.position.set(-4, 4, 12);
  scene.add(front);
  const archLight = new THREE.PointLight("#FFD39A", 9, 7, 2);
  archLight.position.set(ARCH.x, 2.2, -1.6);
  scene.add(archLight);

  // ---------- camera: a glide in from low and left, then it follows the mouse
  const base = { pos: new THREE.Vector3(-5.0, 1.45, 10.8), look: new THREE.Vector3(-1.3, 3.3, 0) };
  const start = { pos: new THREE.Vector3(-8.2, 0.8, 15), look: new THREE.Vector3(-1.8, 2.4, 0) };
  const cam = { pos: start.pos.clone(), look: start.look.clone() };
  const mouse = { x: 0, y: 0, sx: 0, sy: 0, ndc: new THREE.Vector2(9, 9) };
  const t0 = performance.now();
  let peekTarget = 0, peek = 0, openT = 0, entering = false, enterT = 0, last = t0, raf = 0;
  const ray = new THREE.Raycaster();
  const gatePlane = new THREE.Mesh(new THREE.PlaneGeometry(ARCH.w + 0.8, ARCH.spring + r + 0.6), new THREE.MeshBasicMaterial({ visible: false }));
  gatePlane.position.set(ARCH.x, (ARCH.spring + r) / 2, 0.2);
  scene.add(gatePlane);

  const onMove = (e: PointerEvent) => {
    mouse.x = e.clientX / innerWidth - 0.5;
    mouse.y = e.clientY / innerHeight - 0.5;
    mouse.ndc.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  };
  addEventListener("pointermove", onMove, { passive: true });

  const resize = () => {
    const w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  resize();
  addEventListener("resize", resize);

  const ease = (x: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3);
  const tmpP = new THREE.Vector3(), tmpL = new THREE.Vector3();
  const frame = (now: number) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const t = (now - t0) / 1000;
    treeUniforms.uTime.value = opts.reduced ? 0 : t;

    // the glide in: 1.2 s after the loader, over 3.6 s
    const intro = opts.reduced ? 1 : ease((t - 1.2) / 3.6);
    mouse.sx += (mouse.x - mouse.sx) * (1 - Math.exp(-dt * 2.2));
    mouse.sy += (mouse.y - mouse.sy) * (1 - Math.exp(-dt * 2.2));
    tmpP.copy(start.pos).lerp(base.pos, intro);
    tmpL.copy(start.look).lerp(base.look, intro);
    // the camera swings around the gate a little with the mouse, so the side of the wall shows
    tmpP.x += mouse.sx * 2.8 * intro;
    tmpP.y += -mouse.sy * 1.1 * intro;
    tmpP.z += Math.abs(mouse.sx) * -0.6 * intro;
    if (entering) {
      enterT += dt;
      const k = ease(enterT / 2.6);
      tmpP.lerp(new THREE.Vector3(ARCH.x, 1.6, -3.5), k);
      tmpL.lerp(new THREE.Vector3(ARCH.x, 1.6, -12), k);
    }
    cam.pos.copy(tmpP);
    cam.look.copy(tmpL);
    camera.position.copy(cam.pos);
    camera.lookAt(cam.look);

    // the gate opens a little only while the pointer is near it
    if (!entering && intro > 0.95 && !opts.reduced) {
      ray.setFromCamera(mouse.ndc, camera);
      const near = ray.intersectObject(gatePlane).length > 0;
      peekTarget = near ? 1 : 0;
      opts.onPeek(near);
    }
    peek += (peekTarget - peek) * (1 - Math.exp(-dt * 2.4));
    openT += ((entering ? 1 : 0) - openT) * (1 - Math.exp(-dt * 2.2));
    const angle = peek * 0.42 + openT * 1.55; // radians
    leafL.hinge.rotation.y = -angle;
    leafR.hinge.rotation.y = angle;

    renderer.render(scene, camera);
    raf = requestAnimationFrame(frame);
  };
  raf = requestAnimationFrame(frame);

  return {
    enter() {
      entering = true;
      enterT = 0;
    },
    dispose() {
      cancelAnimationFrame(raf);
      removeEventListener("pointermove", onMove);
      removeEventListener("resize", resize);
      scene.traverse((o) => {
        const m = o as THREE.Mesh;
        m.geometry?.dispose();
        const mat = m.material as THREE.Material | undefined;
        mat?.dispose?.();
      });
      [skyTex, treeTex, stone, glowTex, leafL.tex, leafR.tex].forEach((x) => x.dispose());
      renderer.dispose();
    },
  };
}
