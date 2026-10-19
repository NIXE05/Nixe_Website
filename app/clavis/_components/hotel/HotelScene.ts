import * as THREE from "three";

import type { RGB, Theme } from "@/lib/theme";

import {
  BEATS,
  FLOORS,
  GUEST_ROOM,
  INTRO_MS,
  PER_FLOOR,
  clamp,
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
 * THE HOTEL: Clavis's opening, in three.js (loaded on demand by
 * HotelStage.tsx, never in the page bundle).
 *
 * The building is the app's own idea of a hotel (its front-desk dashboard
 * draws the property floor by floor, every room coloured by status), built as
 * a model: three floors of eight rooms.
 *
 * It opens like a film, by itself (playIntro): the camera starts low and close
 * while construction lines plot the building in amber, cranes up and pulls
 * back as a clipping plane rises through it and the ink fills it (shadows
 * included: clipShadows), the dawn comes up, and the rooms come online in a
 * cascade of the app's status colours. It ends on the hero framing, where the
 * scroll takes over and plays one day (timeline.ts); at the 01:01 night audit
 * the lights go out and only the drawing is left.
 *
 * Frames: the intro and the idle scan (an amber band climbing the facade while
 * the title is on screen) run a loop; everything else is drawn on demand when
 * the scroll moves. Nothing draws while the tab is hidden.
 */

export type Anchors = { room: { x: number; y: number }; roof: { x: number; y: number } };

export type HotelSceneOptions = {
  host: HTMLElement;
  theme: Theme;
  lite: boolean;
  font: string;
  onFirstFrame: () => void;
  onLost: () => void;
  onProject: (a: Anchors) => void;
};

export type HotelScene = {
  setProgress: (p: number) => void;
  playIntro: () => void;
  skipIntro: () => void;
  setXray: (on: boolean) => void;
  dispose: () => void;
};

const RW = 2;
const FH = 2.6;
const END = 1.3;
const W = PER_FLOOR * RW + END * 2;
const D = 7;
const H = FLOORS * FH;
/** Radius the camera frames: the building with its roof and a margin. */
const R = 11.4;

/** The app's status colours (its dashboard legend). */
const STATUS: Record<Status, number> = {
  occupied: 0x9a3a17,
  dirty: 0xef5a72,
  cleaning: 0xf6b21b,
  clean: 0x23bf89,
};
/** A room before the board comes online. */
const UNLIT = 0xe4e0d6;

const col = (c: RGB) => new THREE.Color(`rgb(${c[0]}, ${c[1]}, ${c[2]})`);
const rad = THREE.MathUtils.degToRad;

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

/** A camera pose: orbit about a target, a lens, and how far the subject is pushed off centre. */
type Pose = { az: number; el: number; dist: number; fov: number; tx: number; ty: number; tz: number; off: number };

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
  const camera = new THREE.PerspectiveCamera(24, 1, 0.5, 400);

  /* ── Light ────────────────────────────────────────────────── */
  const hemi = new THREE.HemisphereLight(0xffffff, col(theme.night), 0.5);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffffff, 1);
  sun.castShadow = !lite;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -22, right: 22, top: 22, bottom: -22, near: 1, far: 140 });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.03;
  scene.add(sun, sun.target);

  /* ── The building ─────────────────────────────────────────── */
  // Everything solid is cut by one plane that rises with the ink (shadows too).
  const clip = new THREE.Plane(new THREE.Vector3(0, -1, 0), 0);
  const solid = (color: number, rough = 0.85) =>
    new THREE.MeshStandardMaterial({
      color,
      roughness: rough,
      metalness: 0,
      clippingPlanes: [clip],
      clipShadows: true,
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

  type Room = { mat: THREE.MeshStandardMaterial; win: THREE.MeshStandardMaterial; floor: number; i: number; order: number };
  const rooms: Room[] = [];
  const guestPos = new THREE.Vector3();
  for (let f = 0; f < FLOORS; f++) {
    for (let i = 0; i < PER_FLOOR; i++) {
      const x = -W / 2 + END + RW * (i + 0.5);
      const y0 = f * FH + 0.09;
      const mat = solid(UNLIT, 0.6);
      const win = new THREE.MeshStandardMaterial({
        color: 0x1f2a3d,
        roughness: 0.2,
        emissive: new THREE.Color(0xffc98a),
        emissiveIntensity: 0,
        clippingPlanes: [clip],
        clipShadows: true,
      });
      add(new THREE.BoxGeometry(RW * 0.74, FH * 0.56, 0.12), mat, x, y0 + FH * 0.28 + 0.04, D / 2 + 0.06);
      add(new THREE.BoxGeometry(RW * 0.74, FH * 0.22, 0.1), win, x, y0 + FH * 0.56 + 0.16 + FH * 0.11, D / 2 + 0.05);
      // The board comes online in a diagonal sweep: ground floor first, left to right.
      rooms.push({ mat, win, floor: f, i, order: f * 3 + i });
      if (roomKey(f, i) === GUEST_ROOM) guestPos.set(x, y0 + FH * 0.62, D / 2 + 0.2);
    }
    for (let i = 0; i <= PER_FLOOR; i++) {
      add(new THREE.BoxGeometry(0.16, FH - 0.18, 0.3), trim, -W / 2 + END + RW * i, f * FH + FH / 2, D / 2 + 0.15);
    }
    for (let k = 0; k < 3; k++) {
      add(new THREE.BoxGeometry(0.1, FH * 0.42, 1.2), glass, W / 2 + 0.05, f * FH + FH * 0.55, -D / 2 + 1.4 + k * 2.1);
    }
  }
  const maxOrder = Math.max(...rooms.map((r) => r.order));

  add(new THREE.BoxGeometry(W + 0.4, 0.5, 0.2), trim, 0, H + 0.34, D / 2 + 0.4);
  add(new THREE.BoxGeometry(3.2, 1.6, 2.6), wall, W / 2 - 3.4, H + 0.9, -D / 2 + 1.8);
  add(new THREE.CylinderGeometry(0.75, 0.75, 1.3, 20), slab, -W / 2 + 2.6, H + 0.8, -D / 2 + 1.6);
  const signTex = signTexture("GRAND MARINA", o.font);
  const signMat = new THREE.MeshBasicMaterial({ map: signTex, transparent: true, color: 0x1f2a44, clippingPlanes: [clip], toneMapped: false });
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(9, 9 / 8), signMat);
  sign.position.set(0, H + 1.25, D / 2 + 0.42);
  solids.add(sign);
  const roofPos = new THREE.Vector3(0, H + 2.4, D / 2);

  /* ── The idle scan: a band of amber light reading the facade ─ */
  const sweepMat = new THREE.MeshBasicMaterial({
    color: col(theme.accent),
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const sweep = new THREE.Mesh(new THREE.PlaneGeometry(W + 0.8, 0.22), sweepMat);
  sweep.position.set(0, 0, D / 2 + 0.34);
  scene.add(sweep);

  /* ── The ground ───────────────────────────────────────────── */
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(160, 160), new THREE.ShadowMaterial({ opacity: 0.34 }));
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = !lite;
  scene.add(ground);
  const grid = new THREE.GridHelper(80, 40, col(theme.schemLit), col(theme.schemLit));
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
  const lineMat = new THREE.LineBasicMaterial({ color: col(theme.schemLit), transparent: true, opacity: 0.95 });
  const lines = new THREE.LineSegments(lineGeo, lineMat);
  scene.add(lines);
  const lineCount = pos.length / 3;

  /* ── State ────────────────────────────────────────────────── */
  const ink = col(theme.fg);
  const amber = col(theme.accent);
  const warm = new THREE.Color(0xffb27a);
  const white = new THREE.Color(0xffffff);
  const moon = new THREE.Color(0x6f86c9);
  const unlit = new THREE.Color(UNLIT);
  const tmp = new THREE.Color();
  const target = new THREE.Vector3();
  let progress = 0;
  let xray = false;
  let raf = 0;
  let first = true;
  let w = 1;
  let h = 1;
  let introAt: number | null = null; // performance.now() when the opening began
  let introDone = false;
  let skipFrom = -1; // the opening's fraction when a skip began; it settles over 0.5 s
  let skipAt = 0;
  const born = performance.now();

  const introT = (now: number) => {
    if (introDone) return 1;
    if (introAt === null) return 0;
    let t = clamp((now - introAt) / INTRO_MS);
    if (skipFrom >= 0) t = Math.max(t, lerp(skipFrom, 1, smooth(clamp((now - skipAt) / 500))));
    if (t >= 1) introDone = true;
    return t;
  };

  /* ── Camera ───────────────────────────────────────────────── */
  const portrait = () => w / h < 0.85;
  const fitDist = (fov: number) => {
    const vf = rad(fov);
    const hf = 2 * Math.atan(Math.tan(vf / 2) * (w / h));
    return R / Math.sin(Math.min(vf, hf) / 2);
  };

  /** Where the scrolled day holds the camera. */
  function dayPose(p: number): Pose {
    const focus =
      smooth(seg(p, [BEATS.checkin[0] - 0.03, BEATS.checkin[0] + 0.03])) * (1 - smooth(seg(p, [BEATS.dinner[1] - 0.02, BEATS.audit[0] + 0.05])));
    const fov = 22;
    // While the title is up, the building stands back and further over, so
    // "Clavis." has the left of the frame to itself.
    const hero = 1 - smooth(seg(p, [0.03, 0.09]));
    const dist = (fitDist(fov) * (portrait() ? 0.98 : 1.04) * lerp(1, portrait() ? 1.12 : 1.34, hero)) / lerp(1, portrait() ? 1.04 : 1.2, focus);
    const k = focus * 0.3;
    return {
      az: lerp(36, 54, p),
      el: lerp(25, 20, p),
      dist,
      fov,
      tx: lerp(0, guestPos.x, k),
      ty: lerp(H * 0.46, guestPos.y, k),
      tz: lerp(0, guestPos.z, k),
      off: lerp(1, portrait() ? 1.15 : 1.55, hero),
    };
  }
  /** The opening's shot list: low and close on the left wing, then a crane up and back. */
  function introPose(t: number): Pose {
    const keys: [number, Pose][] = [
      [0, { az: 4, el: 3, dist: fitDist(48) * 0.42, fov: 48, tx: -5.5, ty: 3.4, tz: 0, off: 0 }],
      [0.42, { az: 20, el: 10, dist: fitDist(38) * 0.62, fov: 38, tx: -1.5, ty: 4, tz: 0, off: 0 }],
      [0.72, { az: 33, el: 19, dist: fitDist(28) * 0.86, fov: 28, tx: 0, ty: 4, tz: 0, off: 0.45 }],
      [1, dayPose(0)],
    ];
    for (let i = 1; i < keys.length; i++) {
      const [t1, b] = keys[i];
      const [t0, a] = keys[i - 1];
      if (t <= t1) {
        const k = smooth(clamp((t - t0) / (t1 - t0)));
        return {
          az: lerp(a.az, b.az, k),
          el: lerp(a.el, b.el, k),
          dist: lerp(a.dist, b.dist, k),
          fov: lerp(a.fov, b.fov, k),
          tx: lerp(a.tx, b.tx, k),
          ty: lerp(a.ty, b.ty, k),
          tz: lerp(a.tz, b.tz, k),
          off: lerp(a.off, b.off, k),
        };
      }
    }
    return keys[keys.length - 1][1];
  }

  function aim(pose: Pose, drift: number) {
    const az = rad(pose.az + drift);
    const el = rad(pose.el);
    target.set(pose.tx, pose.ty, pose.tz);
    camera.position.set(
      target.x + pose.dist * Math.cos(el) * Math.sin(az),
      target.y + pose.dist * Math.sin(el),
      target.z + pose.dist * Math.cos(el) * Math.cos(az),
    );
    camera.fov = pose.fov;
    camera.aspect = w / h;
    camera.lookAt(target);
    // Room for the captions: the building sits right of centre on wide
    // screens and low on tall ones.
    if (portrait()) camera.setViewOffset(w, h, 0, -0.16 * h * pose.off, w, h);
    else camera.setViewOffset(w, h, -0.16 * w * pose.off, 0, w, h);
    camera.updateProjectionMatrix();
  }

  /* ── One frame ────────────────────────────────────────────── */
  function apply(now: number): boolean {
    const ti = introT(now);
    const p = progress;

    // The drawing plots itself, then the ink rises through it.
    const drawT = smooth(seg(ti, [0.04, 0.44]));
    lineGeo.setDrawRange(0, Math.floor((lineCount * drawT) / 2) * 2);
    const inkT = smooth(seg(ti, [0.34, 0.66]));
    clip.constant = lerp(-0.5, H + 4, inkT);

    const night = smooth(seg(p, [BEATS.audit[0] + 0.05, BEATS.audit[1]]));
    lineMat.opacity = xray ? 0.95 : Math.min(1, lerp(0.95, 0.14, inkT) + night * 0.62);
    gridMat.opacity = xray ? 0.22 : 0.05 + 0.1 * (1 - inkT) + 0.06 * night;

    // The board comes online: a cascade of the app's status colours.
    for (const r of rooms) {
      const at = 0.58 + (r.order / maxOrder) * 0.16;
      const boot = smooth(seg(ti, [at, at + 0.05]));
      const s = statusAt(r.floor, r.i, p);
      r.mat.color.copy(unlit).lerp(tmp.setHex(STATUS[s]), boot);
      r.win.emissiveIntensity = s === "occupied" ? 2.4 * windowGlow(r.floor, p) : 0;
    }

    // Light: the dawn in the opening, then the scrolled day.
    const dawn = smooth(seg(ti, [0.42, 0.84]));
    const d = daylight(p) * dawn;
    sun.intensity = lerp(0.04, 2.6, d);
    sun.color.copy(white).lerp(warm, 0.55 * (1 - smooth(d)));
    hemi.intensity = lerp(0.3, 0.95, d);
    hemi.color.copy(moon).lerp(white, smooth(d));
    const arc = ti < 1 ? lerp(-1.25, -0.85, dawn) : lerp(-0.85, 1.1, seg(p, [0, 0.72]));
    sun.position.set(Math.sin(arc) * 40, 14 + 30 * Math.cos(arc * 0.9) * (0.35 + d * 0.65), 30);
    sun.target.position.set(0, 0, 0);
    signMat.color.copy(ink).lerp(amber, smooth(seg(p, [0.56, 0.64])));

    // While the title is on screen the system reads the building: an amber
    // band climbs the facade every few seconds.
    const idle = introDone && p < 0.05 && !xray;
    if (idle) {
      const cyc = ((now - born) / 4800) % 1;
      sweep.position.y = lerp(-0.2, H + 0.4, smooth(cyc));
      sweepMat.opacity = 0.32 * Math.sin(Math.PI * cyc) * (1 - smooth(seg(p, [0.02, 0.05])));
    } else sweepMat.opacity = 0;

    const drift = idle ? Math.sin((now - born) / 3000) * 1.2 : 0;
    aim(ti < 1 ? introPose(ti) : dayPose(p), drift);
    return ti < 1 || idle;
  }

  function project() {
    v.copy(guestPos).project(camera);
    const room = { x: ((v.x + 1) / 2) * w, y: ((1 - v.y) / 2) * h };
    v.copy(roofPos).project(camera);
    const roof = { x: ((v.x + 1) / 2) * w, y: ((1 - v.y) / 2) * h };
    o.onProject({ room, roof });
  }

  function render() {
    raf = 0;
    const again = apply(performance.now());
    solids.visible = !xray;
    renderer.render(scene, camera);
    project();
    if (first) {
      first = false;
      o.onFirstFrame();
    }
    if (again && document.visibilityState === "visible") raf = requestAnimationFrame(render);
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

  const onVis = () => document.visibilityState === "visible" && request();
  document.addEventListener("visibilitychange", onVis);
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
    playIntro() {
      if (introAt === null && !introDone) introAt = performance.now();
      request();
    },
    skipIntro() {
      if (introDone) return;
      if (introAt === null) introDone = true;
      else if (skipFrom < 0) {
        skipFrom = introT(performance.now());
        skipAt = performance.now();
      }
      request();
    },
    setXray(on) {
      xray = on;
      request();
    },
    dispose() {
      cancelAnimationFrame(raf);
      ro.disconnect();
      document.removeEventListener("visibilitychange", onVis);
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
