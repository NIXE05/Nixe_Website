import * as THREE from "three";

import type { RGB, Theme } from "@/lib/theme";

import {
  BEATS,
  FLOORS,
  GUEST_ROOM,
  PER_FLOOR,
  daylight,
  lerp,
  roomKey,
  seg,
  smooth,
  statusAt,
  windowGlow,
  type Status,
} from "./timeline";

/**
 * THE HOTEL: Clavis's opening set piece, in three.js (loaded on demand by
 * HotelStage.tsx, never in the page bundle).
 *
 * The building is the app's own idea of a hotel (its front-desk dashboard
 * draws the property floor by floor, every room coloured by status), built
 * as a model: three floors of eight rooms, an orthographic camera at the
 * dashboard's isometric angle. It is drawn before it is built, the NIXE way:
 * construction lines plot themselves in amber, then a clipping plane rises
 * through the building and the ink fills it, floor by floor. Then it lives
 * one day (timeline.ts), and at the 01:01 night audit its lights go out and
 * only the drawing is left.
 *
 * Rendering is on demand: a frame is drawn only when the scroll moves the
 * progress (or the size or X-ray changes), so a parked stage costs nothing.
 * Colours: the drawing reads the theme (amber on Clavis); the rooms keep the
 * app's own status colours, because they depict the app.
 */

export type Anchors = { room: { x: number; y: number }; roof: { x: number; y: number } };

export type HotelSceneOptions = {
  host: HTMLElement;
  theme: Theme;
  lite: boolean;
  /** CSS font-family for the roof sign (the page's Jakarta, resolved). */
  font: string;
  onFirstFrame: () => void;
  onLost: () => void;
  /** Screen positions (host px) of the guest's room and the roof, after every frame. */
  onProject: (a: Anchors) => void;
};

export type HotelScene = {
  setProgress: (p: number) => void;
  setXray: (on: boolean) => void;
  dispose: () => void;
};

const RW = 2; // a room's bay
const FH = 2.6; // floor to floor
const END = 1.3; // the solid wall at each end of the front
const W = PER_FLOOR * RW + END * 2;
const D = 7;
const H = FLOORS * FH;

/** The app's status colours (its dashboard legend). */
const STATUS: Record<Status, number> = {
  occupied: 0x9a3a17,
  dirty: 0xef5a72,
  cleaning: 0xf6b21b,
  clean: 0x23bf89,
};

const col = (c: RGB) => new THREE.Color(`rgb(${c[0]}, ${c[1]}, ${c[2]})`);

function signTexture(text: string, font: string): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 128;
  const g = c.getContext("2d")!;
  g.fillStyle = "#ffffff";
  g.font = `800 84px ${font}`;
  g.textAlign = "center";
  g.textBaseline = "middle";
  (g as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = "10px";
  g.fillText(text, 512, 68);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

export async function createHotelScene(o: HotelSceneOptions): Promise<HotelScene> {
  const { host, theme, lite } = o;

  /* ── Renderer ─────────────────────────────────────────────── */
  const renderer = new THREE.WebGLRenderer({ antialias: !lite, alpha: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, lite ? 1.5 : 2));
  renderer.setClearColor(0x000000, 0);
  renderer.localClippingEnabled = true;
  renderer.shadowMap.enabled = !lite;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  const canvas = renderer.domElement;
  canvas.setAttribute("aria-hidden", "true");
  canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:block;";
  host.appendChild(canvas);

  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 300);

  /* ── Light ────────────────────────────────────────────────── */
  const hemi = new THREE.HemisphereLight(0xffffff, col(theme.night), 0.5);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffffff, 1);
  sun.castShadow = !lite;
  sun.shadow.mapSize.set(1536, 1536);
  Object.assign(sun.shadow.camera, { left: -20, right: 20, top: 20, bottom: -20, near: 1, far: 120 });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.03;
  scene.add(sun, sun.target);

  /* ── The building (solids) ────────────────────────────────── */
  // Everything solid is cut by one plane that rises with the ink: y <= clip.constant.
  const clip = new THREE.Plane(new THREE.Vector3(0, -1, 0), 0);
  const solid = (color: number, rough = 0.85) =>
    new THREE.MeshStandardMaterial({
      color,
      roughness: rough,
      metalness: 0,
      clippingPlanes: [clip],
      polygonOffset: true,
      polygonOffsetFactor: 1,
      polygonOffsetUnits: 1,
    });

  const solids = new THREE.Group();
  scene.add(solids);
  const meshes: THREE.Mesh[] = [];
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = !lite;
    m.receiveShadow = !lite;
    solids.add(m);
    meshes.push(m);
    return m;
  };

  const wall = solid(0xf5f1e8);
  const slab = solid(0xffffff, 0.7);
  const trim = solid(0xe6e0d4);
  const glass = solid(0x2a3448, 0.25);

  add(new THREE.BoxGeometry(W, H, D), wall, 0, H / 2, 0);
  for (let f = 0; f <= FLOORS; f++) add(new THREE.BoxGeometry(W + 0.4, 0.18, D + 0.7), slab, 0, f * FH, 0.15);

  const rooms: { mat: THREE.MeshStandardMaterial; win: THREE.MeshStandardMaterial; floor: number; i: number; status?: Status }[] = [];
  const guestPos = new THREE.Vector3();
  for (let f = 0; f < FLOORS; f++) {
    for (let i = 0; i < PER_FLOOR; i++) {
      const x = -W / 2 + END + RW * (i + 0.5);
      const y0 = f * FH + 0.09;
      const mat = solid(STATUS.clean, 0.6);
      const win = new THREE.MeshStandardMaterial({
        color: 0x1f2a3d,
        roughness: 0.2,
        emissive: new THREE.Color(0xffc98a),
        emissiveIntensity: 0,
        clippingPlanes: [clip],
      });
      add(new THREE.BoxGeometry(RW * 0.74, FH * 0.56, 0.12), mat, x, y0 + FH * 0.28 + 0.04, D / 2 + 0.06);
      add(new THREE.BoxGeometry(RW * 0.74, FH * 0.22, 0.1), win, x, y0 + FH * 0.56 + 0.16 + FH * 0.11, D / 2 + 0.05);
      rooms.push({ mat, win, floor: f, i });
      if (roomKey(f, i) === GUEST_ROOM) guestPos.set(x, y0 + FH * 0.62, D / 2 + 0.2);
    }
    // Pilasters between the bays give the front its depth.
    for (let i = 0; i <= PER_FLOOR; i++) {
      add(new THREE.BoxGeometry(0.16, FH - 0.18, 0.3), trim, -W / 2 + END + RW * i, f * FH + FH / 2, D / 2 + 0.15);
    }
    // The side: three windows a floor.
    for (let k = 0; k < 3; k++) {
      add(new THREE.BoxGeometry(0.1, FH * 0.42, 1.2), glass, W / 2 + 0.05, f * FH + FH * 0.55, -D / 2 + 1.4 + k * 2.1);
    }
  }

  // The roof: a parapet, the stair core, a water tank, the sign.
  add(new THREE.BoxGeometry(W + 0.4, 0.5, 0.2), trim, 0, H + 0.34, D / 2 + 0.4);
  add(new THREE.BoxGeometry(3.2, 1.6, 2.6), wall, W / 2 - 3.4, H + 0.9, -D / 2 + 1.8);
  add(new THREE.CylinderGeometry(0.75, 0.75, 1.3, 20), slab, -W / 2 + 2.6, H + 0.8, -D / 2 + 1.6);
  const signTex = signTexture("GRAND MARINA", o.font);
  const signMat = new THREE.MeshBasicMaterial({ map: signTex, transparent: true, color: 0x1f2a44, clippingPlanes: [clip], toneMapped: false });
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(9, 9 / 8), signMat);
  sign.position.set(0, H + 1.25, D / 2 + 0.42);
  solids.add(sign);
  const roofPos = new THREE.Vector3(0, H + 2.4, D / 2);

  /* ── The ground: shadow, and the drawing's grid ───────────── */
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(120, 120), new THREE.ShadowMaterial({ opacity: 0.32 }));
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = !lite;
  scene.add(ground);
  const grid = new THREE.GridHelper(64, 32, col(theme.schemLit), col(theme.schemLit));
  const gridMat = grid.material as THREE.LineBasicMaterial;
  gridMat.transparent = true;
  gridMat.opacity = 0.1;
  grid.position.y = 0.005;
  scene.add(grid);

  /* ── The drawing: every solid's edges, plotted bottom up ──── */
  solids.updateMatrixWorld(true);
  const order = [...meshes].sort((a, b) => a.position.y - b.position.y || a.position.x - b.position.x);
  const pos: number[] = [];
  const v = new THREE.Vector3();
  for (const m of order) {
    const eg = new THREE.EdgesGeometry(m.geometry, 25);
    const a = eg.attributes.position.array as ArrayLike<number>;
    for (let k = 0; k < a.length; k += 3) {
      v.set(a[k], a[k + 1], a[k + 2]).applyMatrix4(m.matrixWorld);
      pos.push(v.x, v.y, v.z);
    }
    eg.dispose();
  }
  const lineGeo = new THREE.BufferGeometry();
  lineGeo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  const lineMat = new THREE.LineBasicMaterial({ color: col(theme.schemLit), transparent: true, opacity: 0.9 });
  const lines = new THREE.LineSegments(lineGeo, lineMat);
  scene.add(lines);
  const lineCount = pos.length / 3;

  /* ── Per-frame state ──────────────────────────────────────── */
  const ink = col(theme.fg);
  const amber = col(theme.accent);
  const warm = new THREE.Color(0xffb27a);
  const white = new THREE.Color(0xffffff);
  const moon = new THREE.Color(0x6f86c9);
  const target = new THREE.Vector3();
  const centre = new THREE.Vector3(0, H * 0.42, 0);
  let progress = 0;
  let xray = false;
  let raf = 0;
  let first = true;
  let w = 1;
  let h = 1;

  function frame(p: number) {
    const aspect = w / h;
    const portrait = aspect < 0.85;
    const needW = (W + D) * 0.8;
    const needH = H * 2 + 5;
    let viewH = Math.max(needH, needW / aspect) * (portrait ? 1.08 : 1.2);
    // Room 304's day: the camera leans in on the guest, then steps back for the night.
    const focus = smooth(seg(p, [BEATS.checkin[0] - 0.03, BEATS.checkin[0] + 0.03])) * (1 - smooth(seg(p, [BEATS.dinner[1] - 0.02, BEATS.audit[0] + 0.05])));
    viewH /= lerp(1, portrait ? 1.04 : 1.22, focus);
    const halfH = viewH / 2;
    const halfW = halfH * aspect;
    // Room for the captions: the building sits right of centre on wide
    // screens and low on tall ones.
    const sx = portrait ? 0 : halfW * 0.3;
    const sy = portrait ? halfH * 0.3 : 0;
    camera.left = -halfW - sx;
    camera.right = halfW - sx;
    camera.top = halfH + sy;
    camera.bottom = -halfH + sy;
    const az = THREE.MathUtils.degToRad(lerp(34, 56, p));
    const el = THREE.MathUtils.degToRad(lerp(31, 24, p));
    target.copy(centre).lerp(guestPos, focus * 0.3);
    const R = 80;
    camera.position.set(
      target.x + R * Math.cos(el) * Math.sin(az),
      target.y + R * Math.sin(el),
      target.z + R * Math.cos(el) * Math.cos(az),
    );
    camera.lookAt(target);
    camera.updateProjectionMatrix();
  }

  function apply(p: number) {
    const drawT = smooth(seg(p, BEATS.draw));
    lineGeo.setDrawRange(0, Math.floor((lineCount * drawT) / 2) * 2);

    const inkT = smooth(seg(p, BEATS.ink));
    clip.constant = lerp(-0.5, H + 4, inkT);

    const night = smooth(seg(p, [BEATS.audit[0] + 0.05, BEATS.audit[1]]));
    lineMat.opacity = xray ? 0.95 : Math.min(1, lerp(0.9, 0.14, inkT) + night * 0.62);
    gridMat.opacity = xray ? 0.22 : 0.06 + 0.08 * (1 - inkT) + 0.06 * night;

    for (const r of rooms) {
      const s = statusAt(r.floor, r.i, p);
      if (s !== r.status) {
        r.status = s;
        r.mat.color.setHex(STATUS[s]);
      }
      r.win.emissiveIntensity = s === "occupied" ? 2.4 * windowGlow(r.floor, p) : 0;
    }

    const d = daylight(p);
    const low = 1 - Math.abs(d * 2 - 1); // dawn and dusk
    sun.intensity = lerp(0.04, 2.6, d);
    sun.color.copy(white).lerp(warm, smooth(Math.max(0, 1 - d) * 0.9) * 0.6 + low * 0.15);
    hemi.intensity = lerp(0.32, 0.95, d);
    hemi.color.copy(moon).lerp(white, smooth(d));
    const sweep = lerp(-1.1, 1.1, seg(p, [0.12, 0.8]));
    sun.position.set(Math.sin(sweep) * 40, 18 + 26 * Math.cos(sweep * 0.9) * (0.4 + d * 0.6), 30);
    sun.target.position.set(0, 0, 0);
    // The sign: inked by day, lit in amber by night.
    signMat.color.copy(ink).lerp(amber, smooth(seg(p, [0.66, 0.74])));

    frame(p);
  }

  function project() {
    const out = { room: { x: 0, y: 0 }, roof: { x: 0, y: 0 } };
    v.copy(guestPos).project(camera);
    out.room = { x: ((v.x + 1) / 2) * w, y: ((1 - v.y) / 2) * h };
    v.copy(roofPos).project(camera);
    out.roof = { x: ((v.x + 1) / 2) * w, y: ((1 - v.y) / 2) * h };
    o.onProject(out);
  }

  function render() {
    raf = 0;
    apply(progress);
    solids.visible = !xray;
    renderer.render(scene, camera);
    project();
    if (first) {
      first = false;
      o.onFirstFrame();
    }
  }
  const request = () => {
    if (!raf) raf = requestAnimationFrame(render);
  };

  const resize = () => {
    w = Math.max(1, host.clientWidth);
    h = Math.max(1, host.clientHeight);
    renderer.setSize(w, h, false);
    request();
  };
  const ro = new ResizeObserver(resize);
  ro.observe(host);
  resize();

  const onLost = (e: Event) => {
    e.preventDefault();
    o.onLost();
  };
  canvas.addEventListener("webglcontextlost", onLost);

  return {
    setProgress(p) {
      if (p === progress) return;
      progress = p;
      request();
    },
    setXray(on) {
      xray = on;
      request();
    },
    dispose() {
      cancelAnimationFrame(raf);
      ro.disconnect();
      canvas.removeEventListener("webglcontextlost", onLost);
      scene.traverse((obj) => {
        const m = obj as THREE.Mesh;
        m.geometry?.dispose?.();
        const mats = Array.isArray(m.material) ? m.material : m.material ? [m.material] : [];
        for (const mt of mats) mt.dispose();
      });
      signTex.dispose();
      renderer.dispose();
      canvas.remove();
    },
  };
}
