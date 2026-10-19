import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

import type { RGB, Theme } from "@/lib/theme";

import { SCREENS, START, sceneAt, type Shot } from "./script";

/**
 * THE FILM: a laptop, in three.js (loaded on demand by Film.tsx).
 *
 * A silver laptop on the night ground, lit like a product shot: an
 * environment for the metal's reflections, a key light, an amber rim from
 * behind on one side and a cool one on the other, a soft contact shadow. The
 * scroll opens the lid and powers the screen on, then plays the real Clavis
 * screens (public/apps/clavis/screens/tex/*, full frames, never cropped: the
 * display is the screenshots' own 16:10). Each new screen scans in from the
 * top behind an amber line, and the camera takes a new angle for every one.
 *
 * On demand: a frame is drawn only when the scroll moves (or the size, a
 * texture, or X-ray changes).
 */

export type FilmSceneOptions = {
  host: HTMLElement;
  theme: Theme;
  lite: boolean;
  onFirstFrame: () => void;
  onLost: () => void;
};

export type FilmScene = { setProgress: (p: number) => void; setXray: (on: boolean) => void; dispose: () => void };

const BW = 3.0; // base width
const BD = 2.08; // base depth
const BH = 0.075; // base height
const LH = 2.0; // lid length
const LT = 0.045; // lid thickness
const SW = 2.76; // display width
const SH = (SW * 10) / 16; // display height: the screenshots' own 16:10

const col = (c: RGB) => new THREE.Color(`rgb(${c[0]}, ${c[1]}, ${c[2]})`);
const rad = THREE.MathUtils.degToRad;
const clamp = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const smooth = (t: number) => t * t * (3 - 2 * t);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

function keyboardTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 400;
  const g = c.getContext("2d")!;
  g.fillStyle = "#16181c";
  g.fillRect(0, 0, c.width, c.height);
  const rows = [14, 14, 13, 12, 11];
  const kh = 62;
  for (let r = 0; r < rows.length; r++) {
    const n = rows[r];
    const kw = (c.width - 24 - (n - 1) * 8) / n;
    for (let k = 0; k < n; k++) {
      const x = 12 + k * (kw + 8);
      const y = 18 + r * (kh + 12);
      g.fillStyle = "#24272d";
      g.beginPath();
      g.roundRect(x, y, kw, kh, 9);
      g.fill();
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function shadowTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const g = c.getContext("2d")!;
  const r = g.createRadialGradient(128, 128, 10, 128, 128, 128);
  r.addColorStop(0, "rgba(0,0,0,0.9)");
  r.addColorStop(0.55, "rgba(0,0,0,0.45)");
  r.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = r;
  g.fillRect(0, 0, 256, 256);
  return new THREE.CanvasTexture(c);
}

export async function createFilmScene(o: FilmSceneOptions): Promise<FilmScene> {
  const { host, theme, lite } = o;

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, lite ? 1.75 : 2));
  renderer.setClearColor(0x000000, 0);
  renderer.localClippingEnabled = true;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  const canvas = renderer.domElement;
  canvas.setAttribute("aria-hidden", "true");
  canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:block;";
  host.appendChild(canvas);

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = env;
  scene.environmentIntensity = 0.75;
  const camera = new THREE.PerspectiveCamera(26, 1, 0.1, 100);

  /* ── Light: a product shot ────────────────────────────────── */
  const key = new THREE.DirectionalLight(0xffffff, 1.6);
  key.position.set(-3, 6, 5);
  const rimA = new THREE.DirectionalLight(col(theme.accent), 3.2);
  rimA.position.set(-5, 2.5, -4);
  const rimB = new THREE.DirectionalLight(0x8ea2ff, 2.2);
  rimB.position.set(5, 2, -4);
  scene.add(key, rimA, rimB, new THREE.AmbientLight(0xffffff, 0.15));

  /* ── The laptop ───────────────────────────────────────────── */
  const metal = new THREE.MeshPhysicalMaterial({ color: 0xc9cdd4, metalness: 0.92, roughness: 0.3, clearcoat: 0.35, clearcoatRoughness: 0.35 });
  const laptop = new THREE.Group();
  scene.add(laptop);

  const base = new THREE.Mesh(new RoundedBoxGeometry(BW, BH, BD, 5, 0.035), metal);
  base.position.y = BH / 2;
  laptop.add(base);
  const kbTex = keyboardTexture();
  const deck = new THREE.Mesh(new THREE.PlaneGeometry(2.62, 1.02), new THREE.MeshStandardMaterial({ map: kbTex, roughness: 0.7, metalness: 0.1 }));
  deck.rotation.x = -Math.PI / 2;
  deck.position.set(0, BH + 0.0015, -0.3);
  laptop.add(deck);
  const pad = new THREE.Mesh(new THREE.PlaneGeometry(1.16, 0.72), new THREE.MeshPhysicalMaterial({ color: 0xb4b9c1, metalness: 0.85, roughness: 0.42 }));
  pad.rotation.x = -Math.PI / 2;
  pad.position.set(0, BH + 0.0012, 0.58);
  laptop.add(pad);

  // The lid pivots on the hinge at the back of the base.
  const lid = new THREE.Group();
  lid.position.set(0, BH, -BD / 2 + 0.03);
  laptop.add(lid);
  const shell = new THREE.Mesh(new RoundedBoxGeometry(BW, LH, LT, 5, 0.03), metal);
  shell.position.set(0, LH / 2, -LT / 2);
  lid.add(shell);
  const bezel = new THREE.Mesh(new THREE.PlaneGeometry(BW - 0.05, LH - 0.05), new THREE.MeshStandardMaterial({ color: 0x050608, roughness: 0.18, metalness: 0.2 }));
  bezel.position.set(0, LH / 2, 0.001);
  lid.add(bezel);

  // The display: one plane per screen, stacked, each revealed from the top
  // by its own clipping plane as it scans in.
  const displayY = LH / 2 + 0.03;
  const loader = new THREE.TextureLoader();
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const planes = SCREENS.map((s, i) => {
    const mat = new THREE.MeshBasicMaterial({ color: 0x0b0d12, toneMapped: false, clippingPlanes: [new THREE.Plane()] });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(SW, SH), mat);
    mesh.position.set(0, displayY, 0.002 + i * 0.0004);
    lid.add(mesh);
    loader.load(lite ? s.tex.replace(".jpg", "-sm.jpg") : s.tex, (t) => {
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = maxAniso;
      mat.map = t;
      mat.color.set(0xffffff);
      mat.needsUpdate = true;
      request();
    });
    return { mesh, mat, local: new THREE.Plane(new THREE.Vector3(0, 1, 0), 0) };
  });
  // Power: the screen is off until the lid is up, then flashes on.
  const offMat = new THREE.MeshBasicMaterial({ color: 0x050608, transparent: true, opacity: 1, toneMapped: false });
  const off = new THREE.Mesh(new THREE.PlaneGeometry(SW, SH), offMat);
  off.position.set(0, displayY, 0.002 + SCREENS.length * 0.0004 + 0.0004);
  lid.add(off);
  // The scan line that brings each screen in, and its trail.
  const lineMat = new THREE.MeshBasicMaterial({ color: col(theme.accent), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  const scanLine = new THREE.Mesh(new THREE.PlaneGeometry(SW, 0.012), lineMat);
  const trailMat = new THREE.MeshBasicMaterial({ color: col(theme.accent), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  const trail = new THREE.Mesh(new THREE.PlaneGeometry(SW, 0.22), trailMat);
  scanLine.position.z = trail.position.z = off.position.z + 0.0004;
  lid.add(scanLine, trail);

  // A soft contact shadow under it.
  const shadowTex = shadowTexture();
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 4.2), new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, opacity: 0.75, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = -0.002;
  laptop.add(shadow);

  const wire = new THREE.MeshBasicMaterial({ color: col(theme.schemLit), wireframe: true });

  /* ── Per frame ────────────────────────────────────────────── */
  let progress = 0;
  let xray = false;
  let raf = 0;
  let first = true;
  let w = 1;
  let h = 1;
  const target = new THREE.Vector3();

  const portrait = () => w / h < 0.85;
  /** Distance at which the display spans `fill` of the frame's width (or height, if tighter). */
  const fit = (fov: number, fill: number) => {
    const vf = rad(fov);
    const hf = 2 * Math.atan(Math.tan(vf / 2) * (w / h));
    const byW = SW / 2 / Math.tan(hf / 2) / fill;
    const byH = SH / 2 / Math.tan(vf / 2) / Math.min(0.92, fill * 1.15);
    return Math.max(byW, byH);
  };

  function pose(s: Shot) {
    const fov = 26;
    const dist = fit(fov, portrait() ? 0.8 : 0.5) * s.dist;
    const az = rad(s.az);
    const el = rad(s.el);
    target.set(s.tx, displayY * 0.62 + s.ty, 0);
    camera.position.set(target.x + dist * Math.cos(el) * Math.sin(az), target.y + dist * Math.sin(el), target.z + dist * Math.cos(el) * Math.cos(az));
    camera.fov = fov;
    camera.aspect = w / h;
    camera.lookAt(target);
    // The captions sit above: the laptop takes the lower part of the frame.
    camera.setViewOffset(w, h, 0, -h * (portrait() ? 0.07 : 0.135), w, h);
    camera.updateProjectionMatrix();
  }

  function apply(p: number) {
    const st = sceneAt(p);
    // The lid opens and the screen comes on as the film starts.
    const open = smooth(clamp(p / (START * 0.8)));
    lid.rotation.x = lerp(Math.PI / 2 - 0.02, -0.2, open);
    const power = smooth(clamp((p - START * 0.62) / (START * 0.38)));
    offMat.opacity = 1 - power;

    // Screens: everything up to the current one shows; the one arriving scans
    // in from the top behind the amber line.
    lid.updateMatrixWorld(true);
    let edge = -1;
    planes.forEach((pl, i) => {
      const reveal = i === 0 ? 1 : st.index > i ? 1 : st.index === i ? st.reveal : 0;
      pl.mesh.visible = reveal > 0;
      const y = lerp(SH / 2, -SH / 2 - 0.01, reveal);
      pl.local.set(new THREE.Vector3(0, 1, 0), -y);
      pl.mat.clippingPlanes![0].copy(pl.local).applyMatrix4(pl.mesh.matrixWorld);
      if (i === st.index && reveal > 0 && reveal < 1) edge = y;
    });
    const scanning = edge > -1 && !xray;
    lineMat.opacity = scanning ? 0.95 : 0;
    trailMat.opacity = scanning ? 0.22 : 0;
    if (scanning) {
      scanLine.position.y = displayY + edge;
      trail.position.y = displayY + edge + 0.11;
    }

    pose(st.shot);
    scene.overrideMaterial = xray ? wire : null;
  }

  function render() {
    raf = 0;
    apply(progress);
    renderer.render(scene, camera);
    if (first) {
      first = false;
      o.onFirstFrame();
    }
  }
  function request() {
    if (!raf) raf = requestAnimationFrame(render);
  }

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
        for (const mt of mats) {
          (mt as THREE.MeshBasicMaterial).map?.dispose();
          mt.dispose();
        }
      });
      wire.dispose();
      kbTex.dispose();
      shadowTex.dispose();
      env.dispose();
      pmrem.dispose();
      renderer.dispose();
      canvas.remove();
    },
  };
}
