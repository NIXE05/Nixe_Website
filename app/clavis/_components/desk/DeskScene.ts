import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

import type { RGB, Theme } from "@/lib/theme";

import { BEATS, clamp, lerp, liftAt, seg, smooth, type BeatKey, type Range } from "./story";
import * as T from "./textures";

/**
 * THE NIGHT DESK, in three.js (loaded on demand by DeskStage.tsx).
 *
 * A hotel's front desk at night: polished walnut under a brass lamp, dust in
 * its beam, and the tools the desk still runs on (a guest register in a
 * receptionist's hand, the key board, the service bell, kitchen chits on a
 * spike, a photocopied passport and a hand-filled Form C, the desk clock). The
 * scroll walks the camera from one to the next, and each one lifts off the
 * desk and turns into its Clavis screen, the app's real screens
 * (public/apps/clavis/screens/tex/*), revealed from the top behind an amber
 * line. At the night audit the lamp dims, the register shuts and is stamped
 * DAY CLOSED.
 *
 * Frames are drawn when the scroll moves, and in a loop only while something
 * runs on its own (the lamp coming on, the bell, the keys, the dust while the
 * title is up). Nothing draws in a hidden tab.
 */

export type DeskSceneOptions = {
  host: HTMLElement;
  theme: Theme;
  lite: boolean;
  /** CSS font-family of the handwriting (Caveat), already loaded. */
  hand: string;
  onFirstFrame: () => void;
  onLost: () => void;
};

export type DeskScene = {
  setProgress: (p: number) => void;
  lampOn: (instant?: boolean) => void;
  ring: () => void;
  sway: () => void;
  /** What's under a point of the canvas (host px): only the bell answers. */
  pick: (x: number, y: number) => "bell" | null;
  setXray: (on: boolean) => void;
  dispose: () => void;
};

type Shot = { pos: [number, number, number]; tgt: [number, number, number]; fov: number };

const SHOTS: Record<BeatKey, Shot> = {
  hero: { pos: [0.96, 0.98, 1.4], tgt: [-0.1, 0.02, 0.04], fov: 34 },
  register: { pos: [-0.04, 0.9, 0.74], tgt: [-0.15, 0, 0.07], fov: 36 },
  keys: { pos: [0.3, 0.5, 0.58], tgt: [0.25, 0.28, -0.66], fov: 40 },
  bell: { pos: [1.0, 0.44, 0.62], tgt: [0.66, 0.05, 0.14], fov: 34 },
  spike: { pos: [-0.38, 0.47, 0.8], tgt: [-0.74, 0.1, 0.22], fov: 36 },
  copy: { pos: [0.4, 0.86, 1.02], tgt: [0.3, 0, 0.46], fov: 34 },
  audit: { pos: [0.72, 0.86, 1.28], tgt: [0.05, 0.02, -0.04], fov: 34 },
  close: { pos: [0, 2.6, 2.15], tgt: [0, 0, 0], fov: 32 },
};
const ORDER: BeatKey[] = ["hero", "register", "keys", "bell", "spike", "copy", "audit", "close"];

const col = (c: RGB) => new THREE.Color(`rgb(${c[0]}, ${c[1]}, ${c[2]})`);
const v3 = (a: [number, number, number]) => new THREE.Vector3(...a);

function mixShot(a: Shot, b: Shot, k: number): Shot {
  return {
    pos: [lerp(a.pos[0], b.pos[0], k), lerp(a.pos[1], b.pos[1], k), lerp(a.pos[2], b.pos[2], k)],
    tgt: [lerp(a.tgt[0], b.tgt[0], k), lerp(a.tgt[1], b.tgt[1], k), lerp(a.tgt[2], b.tgt[2], k)],
    fov: lerp(a.fov, b.fov, k),
  };
}

function shotAt(p: number): Shot {
  let s = SHOTS.hero;
  for (let i = 1; i < ORDER.length; i++) {
    const r = BEATS[ORDER[i]];
    const k = smooth(seg(p, [r[0] - 0.012, r[0] + 0.032]));
    if (k <= 0) break;
    s = mixShot(s, SHOTS[ORDER[i]], k);
  }
  return s;
}

/** A page of the open register: a plane, curled up toward the spine. */
function pageGeometry(w: number, h: number, spineAtLeft: boolean) {
  const g = new THREE.PlaneGeometry(w, h, 28, 1);
  const pos = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const u = spineAtLeft ? (x + w / 2) / w : (w / 2 - x) / w; // 0 at the spine
    pos.setZ(i, 0.022 * Math.exp(-u * 9) + 0.004 * Math.sin(u * Math.PI));
  }
  g.computeVertexNormals();
  return g;
}

/** The floating screen: the source surface's texture, giving way from the top to the Clavis screen behind an amber line. */
function screenMaterial(glow: THREE.Color) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      mapA: { value: null as THREE.Texture | null },
      mapB: { value: null as THREE.Texture | null },
      useA: { value: 1 },
      reveal: { value: 0 },
      opacity: { value: 0 },
      glow: { value: glow },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D mapA; uniform sampler2D mapB;
      uniform float useA; uniform float reveal; uniform float opacity; uniform vec3 glow;
      varying vec2 vUv;
      void main() {
        vec4 a = useA > 0.5 ? texture2D(mapA, vUv) : vec4(0.03, 0.035, 0.05, 1.0);
        vec4 b = texture2D(mapB, vUv);
        float edge = 1.0 - reveal;
        vec4 c = mix(a, b, step(edge, vUv.y));
        float line = (1.0 - smoothstep(0.0, 0.014, abs(vUv.y - edge))) * step(0.002, reveal) * step(reveal, 0.998);
        c.rgb += glow * line * 2.2;
        gl_FragColor = vec4(c.rgb, opacity);
        #include <colorspace_fragment>
      }
    `,
  });
}

export async function createDeskScene(o: DeskSceneOptions): Promise<DeskScene> {
  const { host, theme, lite, hand } = o;

  /* ── Renderer ─────────────────────────────────────────────── */
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, lite ? 1.6 : 2));
  renderer.setClearColor(0x000000, 0);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  const canvas = renderer.domElement;
  canvas.setAttribute("aria-hidden", "true");
  canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:block;";
  host.appendChild(canvas);

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x0a0705, 0.36);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = env;
  scene.environmentIntensity = 0.12;
  const camera = new THREE.PerspectiveCamera(34, 1, 0.02, 30);

  /* ── Light: one lamp, and the night outside ───────────────── */
  const lampPos = new THREE.Vector3(-0.86, 0.62, -0.42);
  const lampAim = new THREE.Vector3(-0.08, 0, 0.08);
  const lamp = new THREE.SpotLight(0xffc98a, 0, 5, 0.8, 0.8, 1.6);
  lamp.position.copy(lampPos);
  lamp.target.position.copy(lampAim);
  lamp.castShadow = true;
  lamp.shadow.mapSize.set(lite ? 1024 : 2048, lite ? 1024 : 2048);
  lamp.shadow.bias = -0.0003;
  lamp.shadow.normalBias = 0.015;
  lamp.shadow.radius = 4;
  scene.add(lamp, lamp.target);
  // A picture light over the key board, as a hotel would have.
  const boardLight = new THREE.SpotLight(0xffc27a, 0, 2, 0.9, 0.7, 1.1);
  boardLight.position.set(0.25, 0.74, -0.38);
  boardLight.target.position.set(0.25, 0.3, -0.7);
  scene.add(boardLight, boardLight.target);
  const moon = new THREE.DirectionalLight(0x7f95d6, 0.22);
  moon.position.set(2, 2.2, -1.6);
  const hemi = new THREE.HemisphereLight(0x3a4466, 0x120b06, 0.18);
  scene.add(moon, hemi);

  /* ── The desk ─────────────────────────────────────────────── */
  const woodTex = T.wood();
  const desk = new THREE.Mesh(
    new THREE.BoxGeometry(3.6, 0.06, 2.3),
    new THREE.MeshPhysicalMaterial({ map: woodTex, roughness: 0.42, clearcoat: 0.6, clearcoatRoughness: 0.22 }),
  );
  desk.position.y = -0.03;
  desk.receiveShadow = true;
  scene.add(desk);
  const blotter = new THREE.Mesh(new RoundedBoxGeometry(0.98, 0.004, 0.62, 2, 0.002), new THREE.MeshStandardMaterial({ color: 0x1d3328, roughness: 0.82 }));
  blotter.position.set(-0.14, 0.002, 0.08);
  blotter.receiveShadow = true;
  scene.add(blotter);

  const shadowy = (m: THREE.Object3D) => {
    m.traverse((c) => {
      const mm = c as THREE.Mesh;
      if (mm.isMesh) {
        mm.castShadow = true;
        mm.receiveShadow = true;
      }
    });
    return m;
  };
  const brass = new THREE.MeshPhysicalMaterial({ color: 0xd4a640, metalness: 1, roughness: 0.22, clearcoat: 0.4 });
  const blackLacquer = new THREE.MeshPhysicalMaterial({ color: 0x0c0c0e, roughness: 0.25, clearcoat: 0.8 });
  const steel = new THREE.MeshStandardMaterial({ color: 0xb8bcc4, metalness: 1, roughness: 0.3 });

  /* ── The register ─────────────────────────────────────────── */
  const regTex = { left: T.registerPage(hand, "left"), right: T.registerPage(hand, "right"), blank: T.registerPage(hand, "blank") };
  const register = new THREE.Group();
  register.position.set(-0.16, 0.006, 0.08);
  register.rotation.y = 0.06;
  scene.add(register);
  const leather = new THREE.MeshStandardMaterial({ color: 0x4a1b16, roughness: 0.62 });
  // The left half turns about the spine when the book shuts.
  const leftHalf = new THREE.Group();
  register.add(leftHalf);
  const coverL = new THREE.Mesh(new RoundedBoxGeometry(0.322, 0.012, 0.44, 2, 0.004), leather);
  coverL.position.set(-0.161, 0.006, 0);
  leftHalf.add(coverL);
  const pageMat = (t: THREE.Texture) => new THREE.MeshStandardMaterial({ map: t, roughness: 0.92 });
  const pageL = new THREE.Mesh(pageGeometry(0.305, 0.415, false), pageMat(regTex.left));
  pageL.rotation.x = -Math.PI / 2;
  pageL.position.set(-0.155, 0.014, 0);
  leftHalf.add(pageL);
  const stampTex = T.stamp();
  stampTex.center.set(0.5, 0.5);
  stampTex.rotation = Math.PI; // the cover lands upside down
  const stampMat = new THREE.MeshBasicMaterial({ map: stampTex, transparent: true, opacity: 0, depthWrite: false, toneMapped: false });
  const stampMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.1), stampMat);
  stampMesh.rotation.x = Math.PI / 2; // on the cover's outside, which faces up once the book is shut
  stampMesh.position.set(-0.16, -0.0005, 0.02);
  leftHalf.add(stampMesh);
  const coverR = new THREE.Mesh(new RoundedBoxGeometry(0.322, 0.012, 0.44, 2, 0.004), leather);
  coverR.position.set(0.161, 0.006, 0);
  register.add(coverR);
  const pageUnder = new THREE.Mesh(pageGeometry(0.305, 0.415, true), pageMat(regTex.blank));
  pageUnder.rotation.x = -Math.PI / 2;
  pageUnder.position.set(0.155, 0.0135, 0);
  register.add(pageUnder);
  const pageR = new THREE.Mesh(pageGeometry(0.305, 0.415, true), pageMat(regTex.right));
  pageR.rotation.x = -Math.PI / 2;
  pageR.position.set(0.155, 0.0145, 0);
  register.add(pageR);
  shadowy(register);
  stampMesh.castShadow = false;

  /* ── The key board ────────────────────────────────────────── */
  const board = new THREE.Group();
  board.position.set(0.25, 0.3, -0.68);
  board.rotation.x = -0.1;
  scene.add(board);
  const boardWood = new THREE.MeshPhysicalMaterial({ color: 0x8a5a34, roughness: 0.5, clearcoat: 0.3, map: woodTex });
  const panel = new THREE.Mesh(new RoundedBoxGeometry(0.96, 0.56, 0.03, 2, 0.006), boardWood);
  board.add(panel);
  const plaque = new THREE.Mesh(new RoundedBoxGeometry(0.22, 0.04, 0.006, 2, 0.003), brass);
  plaque.position.set(0, 0.245, 0.018);
  board.add(plaque);
  const boardFace = new THREE.Object3D(); // where the housekeeping screen lifts from
  boardFace.position.set(0, 0, 0.02);
  board.add(boardFace);
  const occupied = new Set(["101", "104", "203", "205", "208", "303", "306"]);
  const keys: THREE.Group[] = [];
  const fobTex: THREE.Texture[] = [];
  for (let f = 0; f < 3; f++) {
    for (let i = 0; i < 8; i++) {
      const n = `${3 - f}0${i + 1}`;
      const x = -0.4 + i * 0.114;
      const y = 0.16 - f * 0.165;
      const hook = new THREE.Mesh(new THREE.CylinderGeometry(0.0035, 0.0035, 0.03, 8), brass);
      hook.rotation.x = Math.PI / 2;
      hook.position.set(x, y, 0.03);
      board.add(hook);
      if (occupied.has(n)) continue; // the guest has that key
      const key = new THREE.Group();
      key.position.set(x, y, 0.04);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.009, 0.0016, 6, 16), brass);
      ring.position.y = -0.008;
      key.add(ring);
      const t = T.fob(n);
      t.center.set(0.5, 0.5);
      t.rotation = -Math.PI / 2; // a cylinder cap's UVs run across it
      fobTex.push(t);
      const fob = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.006, 28), [brass, new THREE.MeshPhysicalMaterial({ map: t, metalness: 0.9, roughness: 0.3 }), brass]);
      fob.rotation.x = Math.PI / 2;
      fob.position.y = -0.045;
      key.add(fob);
      const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.05, 0.002), brass);
      shaft.position.set(0.012, -0.03, 0.004);
      shaft.rotation.z = 0.25;
      key.add(shaft);
      board.add(key);
      keys.push(key);
    }
  }
  shadowy(board);

  /* ── The bell ─────────────────────────────────────────────── */
  const bell = new THREE.Group();
  bell.position.set(0.68, 0, -0.06);
  scene.add(bell);
  const bellBase = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.058, 0.022, 48), blackLacquer);
  bellBase.position.y = 0.011;
  bell.add(bellBase);
  const domePts: THREE.Vector2[] = [];
  for (let i = 0; i <= 24; i++) {
    const t = i / 24;
    domePts.push(new THREE.Vector2(Math.max(0.0001, Math.cos(t * Math.PI * 0.5) * 0.05), Math.sin(t * Math.PI * 0.5) * 0.034));
  }
  const dome = new THREE.Mesh(new THREE.LatheGeometry(domePts, 48), new THREE.MeshPhysicalMaterial({ color: 0xe0b54e, metalness: 1, roughness: 0.14, clearcoat: 0.6, side: THREE.DoubleSide }));
  dome.position.y = 0.022;
  bell.add(dome);
  const plunger = new THREE.Group();
  plunger.position.y = 0.056;
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.0035, 0.0035, 0.016, 10), steel);
  stem.position.y = 0.004;
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.008, 16, 12), steel);
  knob.position.y = 0.014;
  plunger.add(stem, knob);
  bell.add(plunger);
  shadowy(bell);
  const ripples: THREE.Mesh[] = [];
  const rippleMat = () =>
    new THREE.MeshBasicMaterial({ color: col(theme.accent), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  for (let i = 0; i < 3; i++) {
    const r = new THREE.Mesh(new THREE.RingGeometry(0.06, 0.064, 64), rippleMat());
    r.rotation.x = -Math.PI / 2;
    r.position.set(0.68, 0.003, -0.06);
    scene.add(r);
    ripples.push(r);
  }

  /* ── The guest's phone ────────────────────────────────────── */
  const phone = new THREE.Group();
  phone.position.set(0.62, 0.005, 0.38);
  phone.rotation.y = -0.22;
  scene.add(phone);
  const body = new THREE.Mesh(new RoundedBoxGeometry(0.076, 0.009, 0.156, 3, 0.008), blackLacquer);
  body.position.y = 0.0045;
  phone.add(body);
  const chatTex = T.chatScreen();
  const phoneScreenMat = new THREE.MeshBasicMaterial({ map: chatTex, color: 0x000000, toneMapped: false });
  const phoneScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.068, 0.146), phoneScreenMat);
  phoneScreen.rotation.x = -Math.PI / 2;
  phoneScreen.position.y = 0.0095;
  phone.add(phoneScreen);
  shadowy(phone);

  /* ── The chit spike ───────────────────────────────────────── */
  const spike = new THREE.Group();
  spike.position.set(-0.74, 0, 0.22);
  scene.add(spike);
  const spikeBase = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.042, 0.012, 32), blackLacquer);
  spikeBase.position.y = 0.006;
  const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.0012, 0.0016, 0.17, 8), steel);
  pin.position.y = 0.092;
  spike.add(spikeBase, pin);
  const chitLines = [
    ["Rm 304", "Masala dosa ×1", "Veg fried rice ×1", "8:05 pm"],
    ["Rm 207", "Filter coffee ×4", "Idli ×2"],
    ["Rm 102", "Fresh lime ×2"],
    ["Rm 306", "Parotta ×3", "Kurma"],
    ["Rm 101", "Tea ×2"],
  ];
  const chitTex = chitLines.map((l, i) => T.chit(hand, l, 40 + i));
  const chits = chitTex.map((t, i) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.078, 0.104), new THREE.MeshStandardMaterial({ map: t, roughness: 0.95, side: THREE.DoubleSide }));
    m.rotation.set(-Math.PI / 2 + (i % 2 ? 0.06 : -0.05), 0, 0.5 + i * 1.1);
    m.position.y = 0.022 + (chitLines.length - 1 - i) * 0.012;
    spike.add(m);
    return m;
  });
  shadowy(spike);

  /* ── The papers: the photocopy, and Form C on top ─────────── */
  const copyTex = T.photocopy(hand);
  const formTex = T.formC(hand);
  const copy = new THREE.Mesh(new THREE.PlaneGeometry(0.21, 0.297), new THREE.MeshStandardMaterial({ map: copyTex, roughness: 0.95 }));
  copy.rotation.set(-Math.PI / 2, 0, -0.1);
  copy.position.set(0.24, 0.0045, 0.46);
  const form = new THREE.Mesh(new THREE.PlaneGeometry(0.21, 0.297), new THREE.MeshStandardMaterial({ map: formTex, roughness: 0.95 }));
  form.rotation.set(-Math.PI / 2, 0, 0.16);
  form.position.set(0.36, 0.0055, 0.5);
  scene.add(shadowy(copy), shadowy(form));

  /* ── Small things: a pen, a cup, the clock, the lamp ──────── */
  const pen = new THREE.Group();
  pen.position.set(0.06, 0.008, 0.38);
  pen.rotation.set(0, 0.5, Math.PI / 2);
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.0062, 0.0055, 0.13, 20), blackLacquer);
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.0064, 0.0064, 0.008, 20), brass);
  band.position.y = 0.02;
  pen.add(barrel, band);
  scene.add(shadowy(pen));

  const cupPts = [0.0001, 0.034, 0.036, 0.04, 0.042, 0.04].map((r, i) => new THREE.Vector2(r, i * 0.016));
  const cup = new THREE.Mesh(new THREE.LatheGeometry(cupPts, 40), new THREE.MeshPhysicalMaterial({ color: 0xf2efe8, roughness: 0.25, clearcoat: 0.6, side: THREE.DoubleSide }));
  cup.position.set(-0.6, 0.004, -0.22);
  const coffee = new THREE.Mesh(new THREE.CircleGeometry(0.037, 32), new THREE.MeshStandardMaterial({ color: 0x24140a, roughness: 0.15 }));
  coffee.rotation.x = -Math.PI / 2;
  coffee.position.set(-0.6, 0.066, -0.22);
  const saucer = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.06, 0.006, 40), new THREE.MeshPhysicalMaterial({ color: 0xf2efe8, roughness: 0.25, clearcoat: 0.6 }));
  saucer.position.set(-0.6, 0.003, -0.22);
  scene.add(shadowy(cup), coffee, shadowy(saucer));

  const clock = new THREE.Group();
  clock.position.set(0.66, 0, -0.42);
  clock.rotation.y = -0.55;
  const clockBody = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.028, 40), brass);
  clockBody.rotation.x = Math.PI / 2;
  clockBody.position.y = 0.062;
  const faceMat = new THREE.MeshStandardMaterial({ map: T.clockFace(), roughness: 0.5 });
  const face = new THREE.Mesh(new THREE.CircleGeometry(0.044, 40), faceMat);
  face.position.set(0, 0.062, 0.0145);
  const footL = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.02, 8), brass);
  footL.position.set(-0.03, 0.01, 0);
  const footR = footL.clone();
  footR.position.x = 0.03;
  clock.add(clockBody, face, footL, footR);
  scene.add(shadowy(clock));

  const lampGroup = new THREE.Group();
  const lampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 0.025, 40), brass);
  lampBase.position.set(-0.98, 0.012, -0.52);
  const lampStem = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.6, 12), brass);
  lampStem.position.set(-0.98, 0.31, -0.52);
  const shadeGeo = new THREE.CylinderGeometry(0.07, 0.16, 0.12, 40, 1, true);
  const shade = new THREE.Mesh(shadeGeo, new THREE.MeshPhysicalMaterial({ color: 0x2b1a08, metalness: 0.6, roughness: 0.35, side: THREE.DoubleSide }));
  shade.position.copy(lampPos).add(new THREE.Vector3(0, 0.03, 0));
  shade.lookAt(lampAim);
  shade.rotateX(-Math.PI / 2);
  const bulbMat = new THREE.MeshBasicMaterial({ color: 0xfff1d6, toneMapped: false });
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.026, 16, 12), bulbMat);
  bulb.position.copy(lampPos);
  lampGroup.add(lampBase, lampStem, shade, bulb);
  scene.add(shadowy(lampGroup));
  bulb.castShadow = false;

  /* ── Air: the beam, and dust in it ────────────────────────── */
  const beamDir = lampAim.clone().sub(lampPos);
  const beamLen = beamDir.length();
  const beamMat = new THREE.MeshBasicMaterial({ map: T.beam(), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
  const beamMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.78, beamLen, 40, 1, true), beamMat);
  beamMesh.position.copy(lampPos).addScaledVector(beamDir, 0.5);
  beamMesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), beamDir.clone().normalize().negate());
  scene.add(beamMesh);

  const DUST = lite ? 140 : 320;
  const dPos = new Float32Array(DUST * 3);
  const dSeed = new Float32Array(DUST);
  for (let i = 0; i < DUST; i++) {
    const t = Math.random();
    const along = lampPos.clone().addScaledVector(beamDir, 0.15 + t * 0.85);
    const spread = 0.05 + t * 0.5;
    dPos[i * 3] = along.x + (Math.random() - 0.5) * spread;
    dPos[i * 3 + 1] = Math.max(0.02, along.y + (Math.random() - 0.5) * spread * 0.6);
    dPos[i * 3 + 2] = along.z + (Math.random() - 0.5) * spread;
    dSeed[i] = Math.random();
  }
  const dGeo = new THREE.BufferGeometry();
  dGeo.setAttribute("position", new THREE.BufferAttribute(dPos, 3));
  dGeo.setAttribute("seed", new THREE.BufferAttribute(dSeed, 1));
  const dustTex = T.dust();
  const dustMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { map: { value: dustTex }, time: { value: 0 }, level: { value: 0 }, scale: { value: 1 } },
    vertexShader: /* glsl */ `
      attribute float seed; uniform float time; uniform float scale; varying float vA;
      void main() {
        vec3 p = position + vec3(sin(time * 0.13 + seed * 6.28) * 0.04, sin(time * 0.09 + seed * 3.1) * 0.05, cos(time * 0.11 + seed * 5.0) * 0.04);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = (2.0 + seed * 3.0) * scale / -mv.z;
        vA = 0.35 + 0.65 * fract(seed * 7.13);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D map; uniform float level; varying float vA;
      void main() { vec4 c = texture2D(map, gl_PointCoord); gl_FragColor = vec4(c.rgb, c.a * vA * level * 0.85); }
    `,
  });
  const dustPts = new THREE.Points(dGeo, dustMat);
  scene.add(dustPts);

  /* ── The Clavis screens ───────────────────────────────────── */
  const loader = new THREE.TextureLoader();
  const shots: Record<string, THREE.Texture> = {};
  const S = lite ? "-sm" : "";
  for (const k of ["dashboard", "housekeeping", "fnb", "compliance"]) {
    loader.load(`/apps/clavis/screens/tex/${k}${S}.jpg`, (t) => {
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = renderer.capabilities.getMaxAnisotropy();
      shots[k] = t;
      request();
    });
  }
  const glow = col(theme.accent);
  const screenMat = screenMaterial(glow);
  screenMat.depthTest = false;
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), screenMat);
  screen.renderOrder = 10;
  screen.frustumCulled = false;
  scene.add(screen);

  const FINALE = ["dashboard", "housekeeping", "chat", "fnb", "compliance"];
  const finale = FINALE.map((k) => {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthTest: false, depthWrite: false, toneMapped: false }),
    );
    m.renderOrder = 11;
    m.frustumCulled = false;
    m.visible = false;
    scene.add(m);
    return { key: k, mesh: m, mat: m.material as THREE.MeshBasicMaterial };
  });

  type Lift = { beat: Range; src: THREE.Object3D; size: [number, number]; mapA: THREE.Texture | null; shot: string | null; aspect: number; hide?: THREE.Object3D };
  const LIFTS: Lift[] = [
    { beat: BEATS.register, src: pageR, size: [0.305, 0.415], mapA: regTex.right, shot: "dashboard", aspect: 1.6, hide: pageR },
    { beat: BEATS.keys, src: boardFace, size: [0.96, 0.56], mapA: null, shot: "housekeeping", aspect: 1.6 },
    { beat: BEATS.bell, src: phoneScreen, size: [0.068, 0.146], mapA: chatTex, shot: null, aspect: 720 / 1480, hide: phoneScreen },
    { beat: BEATS.spike, src: chits[0], size: [0.078, 0.104], mapA: chitTex[0], shot: "fnb", aspect: 1.6, hide: chits[0] },
    { beat: BEATS.copy, src: form, size: [0.21, 0.297], mapA: formTex, shot: "compliance", aspect: 1.6, hide: form },
  ];

  const wire = new THREE.MeshBasicMaterial({ color: col(theme.schemLit), wireframe: true });

  /* ── State ────────────────────────────────────────────────── */
  let progress = 0;
  let xray = false;
  let raf = 0;
  let first = true;
  let w = 1;
  let h = 1;
  let lampAt: number | null = null; // when the lamp was switched on (performance.now)
  let lampInstant = false;
  let ringAt = -1e9;
  let swayAt = -1e9;
  const t0 = performance.now();
  const srcP = new THREE.Vector3();
  const srcQ = new THREE.Quaternion();
  const preP = new THREE.Vector3();
  const preQ = new THREE.Quaternion();
  const yaw = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -0.12);
  const tmpP = new THREE.Vector3();
  const tmpQ = new THREE.Quaternion();

  const portrait = () => w / h < 0.85;

  /** The lamp's switch: a flicker, then on. */
  function lampLevel(now: number): number {
    if (lampAt === null) return 0;
    if (lampInstant) return 1;
    const t = (now - lampAt) / 1000;
    const keys: [number, number][] = [
      [0, 0],
      [0.05, 0.75],
      [0.11, 0.18],
      [0.19, 0.9],
      [0.26, 0.55],
      [0.42, 1],
    ];
    for (let i = 1; i < keys.length; i++) {
      if (t <= keys[i][0]) return lerp(keys[i - 1][1], keys[i][1], (t - keys[i - 1][0]) / (keys[i][0] - keys[i - 1][0]));
    }
    return 1;
  }

  function aim(s: Shot) {
    camera.position.copy(v3(s.pos));
    camera.fov = s.fov;
    camera.aspect = w / h;
    camera.lookAt(v3(s.tgt));
    // The captions own the left of a wide frame and the top of a tall one.
    if (portrait()) camera.setViewOffset(w, h, 0, -0.12 * h, w, h);
    else camera.setViewOffset(w, h, -0.13 * w, 0, w, h);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  }

  function apply(now: number): boolean {
    const p = progress;
    const secs = (now - t0) / 1000;
    let busy = false;

    // The lamp, dimmed by the night audit; the moon comes up as it does.
    const ll = lampLevel(now);
    if (lampAt !== null && !lampInstant && now - lampAt < 600) busy = true;
    const night = smooth(seg(p, [BEATS.audit[0] + 0.02, BEATS.audit[0] + 0.07]));
    const level = ll * lerp(1, 0.32, night) * lerp(1, 2.6, smooth(seg(p, [BEATS.close[0], BEATS.close[0] + 0.07])));
    lamp.intensity = 11 * level;
    bulbMat.color.setRGB(1, 0.94, 0.84).multiplyScalar(0.15 + 0.85 * level);
    beamMat.opacity = 0.085 * level;
    const morning = smooth(seg(p, [BEATS.close[0], BEATS.close[0] + 0.07]));
    boardLight.intensity = 9 * ll * lerp(1, 0.35, night) * (1 - morning * 0.5);
    moon.intensity = 0.22 + 0.55 * night + 0.6 * morning;
    hemi.intensity = 0.18 + 0.12 * night + 0.5 * morning;
    dustMat.uniforms.level.value = level * (1 - smooth(seg(p, [0.04, 0.1])) * 0.6);
    dustMat.uniforms.time.value = secs;
    dustMat.uniforms.scale.value = h * renderer.getPixelRatio() * 0.0016;

    // The bell: struck, it rings out over the desk.
    const rt = (now - ringAt) / 1000;
    if (rt >= 0 && rt < 1.6) busy = true;
    plunger.position.y = 0.056 - (rt >= 0 && rt < 0.22 ? Math.sin((rt / 0.22) * Math.PI) * 0.007 : 0);
    dome.rotation.z = rt >= 0 && rt < 1.2 ? Math.sin(rt * 70) * 0.012 * Math.exp(-rt * 4) : 0;
    ripples.forEach((r, i) => {
      const k = clamp((rt - i * 0.16) / 1.3);
      const m = r.material as THREE.MeshBasicMaterial;
      m.opacity = rt >= 0 && k > 0 && k < 1 ? 0.55 * (1 - k) : 0;
      const s = 1 + k * 5.5;
      r.scale.set(s, s, s);
    });

    // The keys swing when the camera comes to them.
    const st = (now - swayAt) / 1000;
    if (st >= 0 && st < 2.4) busy = true;
    keys.forEach((k, i) => {
      k.rotation.z = st >= 0 && st < 2.4 ? Math.sin(st * 8 + i * 0.8) * 0.22 * Math.exp(-st * 1.8) : 0;
    });

    // The phone wakes up for the bell's beat.
    const wake = smooth(seg(p, [BEATS.bell[0] + 0.02, BEATS.bell[0] + 0.035]));
    phoneScreenMat.color.setScalar(wake);

    // The night audit: the register shuts and is stamped.
    const shut = smooth(seg(p, [BEATS.audit[0] + 0.06, BEATS.audit[0] + 0.09]));
    leftHalf.rotation.z = -Math.PI * shut * 0.995;
    leftHalf.position.y = 0.03 * Math.sin(Math.PI * shut) + 0.032 * shut;
    const st2 = smooth(seg(p, [BEATS.audit[0] + 0.09, BEATS.audit[0] + 0.1]));
    stampMat.opacity = st2 * (1 - smooth(seg(p, [BEATS.close[0] + 0.02, BEATS.close[0] + 0.06])) * 0.5);
    stampMesh.scale.setScalar(lerp(1.35, 1, st2));

    // The camera, then the screen the current object turns into.
    aim(shotAt(p));
    let active: Lift | null = null;
    let best = 0;
    let cur = { lift: 0, reveal: 0 };
    for (const L of LIFTS) {
      const s = liftAt(p, L.beat);
      if (L.hide) L.hide.visible = s.lift < 0.02;
      if (s.lift > best) {
        best = s.lift;
        active = L;
        cur = s;
      }
    }
    if (active && best > 0.001 && (!active.shot || shots[active.shot])) {
      const L = active;
      const e = cur.lift;
      // Where it starts: the object's own surface.
      L.src.updateMatrixWorld();
      L.src.getWorldPosition(srcP);
      L.src.getWorldQuaternion(srcQ);
      // Where it ends: in front of the camera, sized to the frame.
      const d = 0.62;
      const vf = THREE.MathUtils.degToRad(camera.fov);
      const halfH = d * Math.tan(vf / 2);
      const halfW = halfH * camera.aspect;
      let sw = 2 * halfW * (portrait() ? 0.9 : 0.6);
      let sh = sw / L.aspect;
      const maxH = 2 * halfH * (portrait() ? 0.5 : 0.72);
      if (sh > maxH) {
        sh = maxH;
        sw = sh * L.aspect;
      }
      preP.set(0, portrait() ? -halfH * 0.08 : 0, -d).applyMatrix4(camera.matrixWorld);
      preQ.copy(camera.quaternion).multiply(yaw);
      screen.position.lerpVectors(srcP, preP, e);
      screen.quaternion.slerpQuaternions(srcQ, preQ, e);
      screen.scale.set(lerp(L.size[0], sw, e), lerp(L.size[1], sh, e), 1);
      const u = screenMat.uniforms;
      u.mapA.value = L.mapA ?? shots[L.shot!] ?? null;
      u.useA.value = L.mapA ? 1 : 0;
      u.mapB.value = L.shot ? shots[L.shot] : L.mapA;
      u.reveal.value = L.shot ? cur.reveal : 1;
      u.opacity.value = L.mapA ? 1 : smooth(clamp(e * 2.5));
      screen.visible = true;
    } else screen.visible = false;

    // The finale: one system, every screen of the night in an arc above the desk.
    const c0 = BEATS.close[0];
    {
      const d = 0.9;
      const vf = THREE.MathUtils.degToRad(camera.fov);
      const halfH = d * Math.tan(vf / 2);
      const halfW = halfH * camera.aspect;
      const n = finale.length;
      // Wide: one arc of five. Tall: two rows, three over two, so each is legible.
      const tall = portrait();
      const cols = tall ? 3 : n;
      const wEach = (2 * halfW * (tall ? 0.94 : 0.56)) / cols;
      finale.forEach((f, i) => {
        const e = smooth(seg(p, [c0 + 0.025 + i * 0.009, c0 + 0.06 + i * 0.009]));
        const tex = f.key === "chat" ? chatTex : shots[f.key];
        f.mesh.visible = e > 0.001 && !!tex;
        if (!f.mesh.visible) return;
        if (f.mat.map !== tex) {
          f.mat.map = tex!;
          f.mat.needsUpdate = true;
        }
        const aspect = f.key === "chat" ? 720 / 1480 : 1.6;
        const wv = f.key === "chat" ? wEach * 0.42 : wEach * 0.92;
        const row = tall && i >= cols ? 1 : 0;
        const inRow = tall ? (row ? n - cols : cols) : n;
        const k = (tall ? i - row * cols : i) - (inRow - 1) / 2;
        const x = k * wEach + (tall ? 0 : halfW * 0.06);
        const y = (tall ? halfH * (0.12 - row * 0.34) : halfH * 0.22) - Math.abs(k) * halfH * 0.05 - (1 - e) * halfH * 0.25;
        tmpP.set(x, y, -d + Math.abs(k) * 0.05).applyMatrix4(camera.matrixWorld);
        f.mesh.position.copy(tmpP);
        f.mesh.quaternion.copy(camera.quaternion).multiply(tmpQ.setFromAxisAngle(new THREE.Vector3(0, 1, 0), -k * 0.22));
        f.mesh.scale.set(wv, wv / aspect, 1);
        f.mat.opacity = e;
      });
    }

    scene.overrideMaterial = xray ? wire : null;
    return busy || (p < 0.08 && ll > 0);
  }

  function render() {
    raf = 0;
    const now = performance.now();
    const again = apply(now);
    renderer.render(scene, camera);
    if (first) {
      first = false;
      o.onFirstFrame();
    }
    if (again && document.visibilityState === "visible") raf = requestAnimationFrame(render);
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

  const onVis = () => document.visibilityState === "visible" && request();
  document.addEventListener("visibilitychange", onVis);
  const onLost = (e: Event) => {
    e.preventDefault();
    o.onLost();
  };
  canvas.addEventListener("webglcontextlost", onLost);

  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();

  return {
    setProgress(p) {
      if (p === progress) return;
      progress = p;
      request();
    },
    lampOn(instant = false) {
      if (lampAt !== null) return;
      lampAt = performance.now();
      lampInstant = instant;
      request();
    },
    ring() {
      ringAt = performance.now();
      request();
    },
    sway() {
      swayAt = performance.now();
      request();
    },
    pick(x, y) {
      ndc.set((x / w) * 2 - 1, -(y / h) * 2 + 1);
      ray.setFromCamera(ndc, camera);
      return ray.intersectObject(bell, true).length ? "bell" : null;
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
        for (const mt of mats) {
          (mt as THREE.MeshStandardMaterial).map?.dispose();
          mt.dispose();
        }
      });
      Object.values(shots).forEach((t) => t.dispose());
      fobTex.forEach((t) => t.dispose());
      wire.dispose();
      env.dispose();
      pmrem.dispose();
      renderer.dispose();
      canvas.remove();
    },
  };
}
