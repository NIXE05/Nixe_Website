import * as THREE from "three";
import { FullScreenQuad } from "three/addons/postprocessing/Pass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

import type { RGB, Theme } from "@/lib/theme";

import { aroundUV, createInk, gridUV, liftedTo, pair, rectsUV, sampleUV, type InkSpec } from "./ink";
import { BEATS, STAMP_AT, clamp, lerp, morphAt, seg, smooth, type BeatKey, type Range } from "./story";
import * as T from "./textures";

/**
 * THE NIGHT DESK, in three.js (loaded on demand by DeskStage.tsx).
 *
 * A hotel's front desk at night: polished walnut under a brass lamp, dust in
 * its beam. The hotel already has a PMS: an old terminal at the back of the
 * desk ("Front Office 7.2", invented), with its keyboard, its manual and the
 * sticky notes that explain it. Around it, everything that software still
 * leaves the desk doing by hand: a guest register, the key board, the service
 * bell and the manager's phone, kitchen chits on a spike, a photocopied
 * passport and a hand-filled Form C, the desk clock.
 *
 * The film: the lamp clicks on in the camera's face and the camera pulls back
 * down its beam to the desk. Then the scroll walks from one object to the
 * next. First the old PMS: its screen's pixels lift off as light and land as
 * the Clavis dashboard, and the old screen goes dark. Then, at each
 * workaround, the ink lifts off it as light (ink.ts), arcs up through the lamp
 * and lands dot by dot as the Clavis screen it becomes, the app's real
 * screens (public/apps/clavis/screens/tex/*); the paper is left clean. At the
 * night audit the lamp dims, the register shuts and the stamp comes down, DAY
 * CLOSED. In the morning every screen of the night hangs over the desk, and
 * their light gathers into the wordmark.
 *
 * Three passes a frame: the desk as it is (ACES, MSAA, shadows); the things
 * that give off light, alone, into a small buffer that is bloomed and added on
 * top (so the lamp, the ink-light and the bell glow, and nothing else does);
 * and the Clavis screens last, untouched by tone mapping or bloom, so they
 * show the app's true colours.
 *
 * Frames are drawn when the scroll moves, and in a loop only while something
 * runs on its own (the opening, the lamp, the bell, the keys, the stamp, light
 * in flight, the dust while the title is up). Nothing draws in a hidden tab.
 */

export type DeskSceneOptions = {
  host: HTMLElement;
  theme: Theme;
  lite: boolean;
  /** CSS font-family of the handwriting (Caveat), already loaded. */
  hand: string;
  /** CSS font-family of the display type (Jakarta 800), already loaded: the finale's wordmark. */
  brand: string;
  /** Hold the camera in the lamp's face, in the dark, until lampOn(…, true) plays the opening. */
  opening: boolean;
  onFirstFrame: () => void;
  /** The opening has nearly settled on the hero framing: time for the title. */
  onOpened: () => void;
  onLost: () => void;
};

export type DeskScene = {
  setProgress: (p: number) => void;
  /** Switch the lamp on. `instant` skips the flicker; `cinematic` plays the opening shot. */
  lampOn: (instant?: boolean, cinematic?: boolean) => void;
  ring: () => void;
  sway: () => void;
  /** The night audit's stamp, brought down on the register. */
  slam: () => void;
  /** What's under a point of the canvas (host px): only the bell answers. */
  pick: (x: number, y: number) => "bell" | null;
  setXray: (on: boolean) => void;
  dispose: () => void;
};

type Shot = { pos: [number, number, number]; tgt: [number, number, number]; fov: number };

const SHOTS: Record<BeatKey, Shot> = {
  hero: { pos: [1.06, 1.02, 1.6], tgt: [-0.13, 0.08, -0.04], fov: 34 },
  // Square on to the old PMS's screen (terminal at -0.3, 0, -0.42, turned 0.3 rad).
  pms: { pos: [-0.077, 0.4, 0.302], tgt: [-0.295, 0.3, -0.405], fov: 36 },
  keys: { pos: [0.3, 0.5, 0.58], tgt: [0.25, 0.28, -0.66], fov: 40 },
  bell: { pos: [1.0, 0.44, 0.62], tgt: [0.66, 0.05, 0.14], fov: 34 },
  spike: { pos: [-0.38, 0.47, 0.8], tgt: [-0.74, 0.1, 0.22], fov: 36 },
  copy: { pos: [0.4, 0.86, 1.02], tgt: [0.3, 0, 0.46], fov: 34 },
  audit: { pos: [0.72, 0.86, 1.28], tgt: [0.05, 0.02, -0.04], fov: 34 },
  close: { pos: [0, 2.6, 2.15], tgt: [0, 0, 0], fov: 32 },
};
/* A tall frame is narrow: where a shot is framed on something wide, it stands further back. */
const TALL: Partial<Record<BeatKey, Shot>> = {
  pms: { pos: [0.133, 0.48, 0.98], tgt: [-0.295, 0.28, -0.405], fov: 36 },
};
const ORDER: BeatKey[] = ["hero", "pms", "keys", "bell", "spike", "copy", "audit", "close"];

/* The opening: low across the desk, looking into the lamp; then up and back
   down its beam, over the register, to the hero framing. */
const OPEN_FROM: Shot = { pos: [-0.3, 0.2, 0.62], tgt: [-0.82, 0.52, -0.4], fov: 30 };
const OPEN_VIA: Shot = { pos: [-0.12, 0.64, 1.08], tgt: [-0.36, 0.1, -0.06], fov: 33 };
const OPEN_HOLD = 900; // ms in the lamp's face (the flicker lands in it)
const OPEN_MOVE = 2600; // ms for the pull-back
const LAMP_DELAY = 420; // ms from the intro opening to the switch

const NIGHT = 0x0a0705;
const LED_ON = new THREE.Color(0x3cff7a);
const LED_STANDBY = new THREE.Color(0xffa31a);
const INK = new THREE.Color(0x2d3246); // the writing as it looks on the lit page, lifting off
const GLINT = new THREE.Color(0xffc56a);

/* Render layers: what the glow pass sees. */
const L_SOLID = 0; // the desk and everything on it: drawn black in front of the lights
const L_GLOW = 1; // what gives off light: the bulb, the ink-light, the bell, dust
const L_AIR = 2; // the beam: haze, neither glowing nor in the way
const L_BACK = 3; // the backdrop

const col = (c: RGB) => new THREE.Color(`rgb(${c[0]}, ${c[1]}, ${c[2]})`);
const easeIO = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

function mixShot(a: Shot, b: Shot, k: number): Shot {
  return {
    pos: [lerp(a.pos[0], b.pos[0], k), lerp(a.pos[1], b.pos[1], k), lerp(a.pos[2], b.pos[2], k)],
    tgt: [lerp(a.tgt[0], b.tgt[0], k), lerp(a.tgt[1], b.tgt[1], k), lerp(a.tgt[2], b.tgt[2], k)],
    fov: lerp(a.fov, b.fov, k),
  };
}

/** A quadratic Bézier through three shots. */
function curveShot(a: Shot, c: Shot, b: Shot, t: number): Shot {
  return mixShot(mixShot(a, c, t), mixShot(c, b, t), t);
}

function shotAt(p: number, tall: boolean): Shot {
  const at = (k: BeatKey) => (tall && TALL[k]) || SHOTS[k];
  let s = at("hero");
  for (let i = 1; i < ORDER.length; i++) {
    const r = BEATS[ORDER[i]];
    const k = smooth(seg(p, [r[0] - 0.012, r[0] + 0.032]));
    if (k <= 0) break;
    s = mixShot(s, at(ORDER[i]), k);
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

/**
 * A surface whose writing lifts off it in reading order, in step with the ink
 * particles (ink.ts `liftedTo`): where the key has passed, the blank shows
 * (a clean sheet; for the old PMS, its screen switched off). The key must
 * match ink.ts's "rows" `keyOf`.
 */
function erasable(mat: THREE.MeshStandardMaterial | THREE.MeshBasicMaterial, blank: THREE.Texture) {
  const u = { uBlank: { value: blank }, uErase: { value: -1 } };
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uBlank = u.uBlank;
    sh.uniforms.uErase = u.uErase;
    sh.fragmentShader = sh.fragmentShader.replace("#include <map_pars_fragment>", "#include <map_pars_fragment>\nuniform sampler2D uBlank;\nuniform float uErase;").replace(
      "#include <map_fragment>",
      /* glsl */ `
      #ifdef USE_MAP
        vec4 sampledDiffuseColor = texture2D( map, vMapUv );
        float inkKey = ( 1.0 - vMapUv.y ) * 0.75 + vMapUv.x * 0.25;
        sampledDiffuseColor = mix( texture2D( uBlank, vMapUv ), sampledDiffuseColor, smoothstep( uErase - 0.01, uErase + 0.01, inkKey ) );
        diffuseColor *= sampledDiffuseColor;
      #endif
      `,
    );
  };
  mat.customProgramCacheKey = () => "clavis-erasable";
  return u;
}

/** A Clavis screen in the air: the app's own pixels, with rounded corners and a moment of power-on glow. */
function screenMaterial(glow: THREE.Color) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthTest: false,
    depthWrite: false,
    uniforms: {
      map: { value: null as THREE.Texture | null },
      opacity: { value: 0 },
      aspect: { value: 1.6 },
      radius: { value: 0.03 },
      flash: { value: 0 },
      glow: { value: glow },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D map; uniform float opacity; uniform float aspect; uniform float radius; uniform float flash; uniform vec3 glow;
      varying vec2 vUv;
      void main() {
        vec4 c = texture2D(map, vUv);
        vec2 b = vec2(aspect, 1.0) * 0.5;
        vec2 q = abs((vUv - 0.5) * vec2(aspect, 1.0)) - b + radius;
        float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - radius;
        float px = max(fwidth(d), 1e-4);
        float inside = 1.0 - smoothstep(-px, px, d);
        float rim = 1.0 - smoothstep(0.0, 0.018, -d);
        c.rgb = c.rgb * (1.0 + 0.3 * flash) + glow * rim * flash * 1.4;
        gl_FragColor = vec4(c.rgb, opacity * inside);
        #include <colorspace_fragment>
      }
    `,
  });
}

/** Ink in the receptionist's hand: blue-black or red, never the printed furniture. */
const inkTest = (r: number, g: number, b: number) => (b - r > 14 && b < 200) || (r - g > 70 && g < 150);
/** The old PMS's content: text, lines, bars and status colours, not its grey window or white cells. */
const uiTest = (r: number, g: number, b: number) => {
  const hi = Math.max(r, g, b);
  return hi < 175 || hi - Math.min(r, g, b) > 60;
};

export async function createDeskScene(o: DeskSceneOptions): Promise<DeskScene> {
  const { host, theme, lite, hand, brand } = o;
  const N = lite ? 18000 : 42000;

  /* ── Renderer ─────────────────────────────────────────────── */
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: "high-performance" });
  const pr = Math.min(window.devicePixelRatio || 1, lite ? 1.6 : 2);
  renderer.setPixelRatio(pr);
  renderer.setClearColor(NIGHT, 1);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false; // drawn by the desk's pass only, not the glow's
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  const canvas = renderer.domElement;
  canvas.setAttribute("aria-hidden", "true");
  canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:block;";
  host.appendChild(canvas);

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(NIGHT, 0.36);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = env;
  scene.environmentIntensity = 0.12;
  const camera = new THREE.PerspectiveCamera(34, 1, 0.02, 30);
  camera.layers.enableAll();
  const ui = new THREE.Scene(); // the Clavis screens, drawn last

  /* The room behind the desk: the stage's warm gradient (clavis.css
     .dk-stage), painted here because the canvas is opaque. */
  const backdrop = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      uniforms: { uDawn: { value: 0 } },
      vertexShader: /* glsl */ `varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
      fragmentShader: /* glsl */ `
        uniform float uDawn; varying vec2 vUv;
        void main() {
          float d = length((vUv - vec2(0.58, 0.42)) / vec2(0.75, 0.65));
          vec3 inner = mix(vec3(27.0, 19.0, 12.0), vec3(58.0, 41.0, 27.0), uDawn);
          vec3 c = mix(inner, vec3(10.0, 7.0, 5.0), clamp(d / 0.72, 0.0, 1.0)) / 255.0;
          float n = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
          gl_FragColor = vec4(c + (n - 0.5) / 255.0, 1.0);
        }
      `,
    }),
  );
  backdrop.frustumCulled = false;
  backdrop.renderOrder = -1000;
  backdrop.layers.set(L_BACK);
  scene.add(backdrop);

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
  // Morning, low through a window on the right, for the finale.
  const dawn = new THREE.DirectionalLight(0xffc48a, 0);
  dawn.position.set(2.6, 1.1, 1.6);
  scene.add(dawn);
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
  const regTex = { left: T.registerPage(hand, "left"), right: T.registerPage(hand, "right") };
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
  const boardFace = new THREE.Object3D(); // the plane the brass's light leaves from
  boardFace.position.set(0, 0, 0.04);
  board.add(boardFace);
  const occupied = new Set(["101", "104", "203", "205", "208", "303", "306"]);
  const keys: THREE.Group[] = [];
  const fobTex: THREE.Texture[] = [];
  const fobUV: [number, number][] = []; // where each hanging key's fob sits on the board face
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
      fobUV.push([(x + 0.48) / 0.96, (y - 0.045 + 0.28) / 0.56]);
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

  /* ── The hotel's old PMS ──────────────────────────────────── */
  const plastic = new THREE.MeshPhysicalMaterial({ color: 0x25272c, roughness: 0.55, clearcoat: 0.25, clearcoatRoughness: 0.5 });
  const terminal = new THREE.Group();
  terminal.position.set(-0.3, 0, -0.42);
  terminal.rotation.y = 0.3;
  scene.add(terminal);
  const tFoot = new THREE.Mesh(new RoundedBoxGeometry(0.22, 0.014, 0.15, 2, 0.005), plastic);
  tFoot.position.set(0, 0.007, -0.02);
  const tNeck = new THREE.Mesh(new RoundedBoxGeometry(0.06, 0.17, 0.03, 2, 0.008), plastic);
  tNeck.position.set(0, 0.095, -0.045);
  const tBezel = new THREE.Mesh(new RoundedBoxGeometry(0.44, 0.35, 0.05, 3, 0.012), plastic);
  tBezel.position.set(0, 0.295, -0.01);
  const pmsTex = T.legacyPms(occupied);
  const pmsOff = T.screenOff();
  const pmsMat = new THREE.MeshBasicMaterial({ map: pmsTex, toneMapped: false });
  const pmsErase = erasable(pmsMat, pmsOff);
  const pmsScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.384, 0.288), pmsMat);
  pmsScreen.position.set(0, 0.3, 0.0158);
  const ledMat = new THREE.MeshBasicMaterial({ color: 0x3cff7a, toneMapped: false, fog: false });
  const led = new THREE.Mesh(new THREE.CircleGeometry(0.0045, 14), ledMat);
  led.position.set(0.19, 0.135, 0.0159);
  const noteMat = (lines: string[], seed: number) => new THREE.MeshStandardMaterial({ map: T.sticky(hand, lines, seed), roughness: 0.9 });
  const noteA = new THREE.Mesh(new THREE.PlaneGeometry(0.058, 0.058), noteMat(["F9 = night audit", "NOT before 1am!"], 3));
  noteA.position.set(-0.168, 0.168, 0.0166);
  noteA.rotation.z = 0.12;
  const noteB = new THREE.Mesh(new THREE.PlaneGeometry(0.056, 0.056), noteMat(["VD = call HK", "ext. 104"], 5));
  noteB.position.set(0.176, 0.428, 0.0166);
  noteB.rotation.z = -0.09;
  terminal.add(tFoot, tNeck, tBezel, pmsScreen, led, noteA, noteB);
  shadowy(terminal);
  pmsScreen.castShadow = false;
  led.castShadow = false;
  led.layers.set(L_GLOW);
  // The monitor's cold light on the keyboard and the register, until it goes dark.
  const monitorLight = new THREE.PointLight(0xa9bcff, 0, 1.2, 2);
  monitorLight.position.set(0, 0.3, 0.16);
  terminal.add(monitorLight);
  const keyboard = new THREE.Group();
  keyboard.position.set(-0.24, 0.004, -0.235);
  keyboard.rotation.y = 0.3;
  scene.add(keyboard);
  const kbBody = new THREE.Mesh(new RoundedBoxGeometry(0.36, 0.016, 0.12, 2, 0.006), plastic);
  kbBody.position.y = 0.008;
  const kbTop = new THREE.Mesh(new THREE.PlaneGeometry(0.348, 0.112), new THREE.MeshStandardMaterial({ map: T.keycaps(), roughness: 0.6 }));
  kbTop.rotation.x = -Math.PI / 2;
  kbTop.position.y = 0.0162;
  keyboard.add(kbBody, kbTop);
  shadowy(keyboard);
  // Its manual, never far from the desk.
  const binder = new THREE.Group();
  binder.position.set(0.12, 0, -0.34);
  binder.rotation.y = -0.22;
  scene.add(binder);
  const vinyl = new THREE.MeshPhysicalMaterial({ color: 0x24365c, roughness: 0.45, clearcoat: 0.35 });
  const bBody = new THREE.Mesh(new RoundedBoxGeometry(0.235, 0.046, 0.305, 2, 0.008), vinyl);
  bBody.position.y = 0.023;
  const bCover = new THREE.Mesh(new THREE.PlaneGeometry(0.226, 0.296), new THREE.MeshStandardMaterial({ map: T.binderCover(), roughness: 0.5 }));
  bCover.rotation.x = -Math.PI / 2;
  bCover.position.y = 0.0462;
  binder.add(bBody, bCover);
  shadowy(binder);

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
  const bellTop = new THREE.Object3D(); // where the ring's light leaves from
  bellTop.position.y = 0.05;
  bellTop.rotation.x = -Math.PI / 2;
  bell.add(bellTop);
  const ripples: THREE.Mesh[] = [];
  const rippleMat = () =>
    new THREE.MeshBasicMaterial({ color: col(theme.accent), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false });
  for (let i = 0; i < 3; i++) {
    const r = new THREE.Mesh(new THREE.RingGeometry(0.06, 0.064, 64), rippleMat());
    r.rotation.x = -Math.PI / 2;
    r.position.set(0.68, 0.003, -0.06);
    r.layers.set(L_GLOW);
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
  const chitBlank = T.chit(hand, [], 40);
  let chitErase: { uErase: { value: number } } | null = null;
  const chits = chitTex.map((t, i) => {
    const mat = new THREE.MeshStandardMaterial({ map: t, roughness: 0.95, side: THREE.DoubleSide });
    if (i === 0) chitErase = erasable(mat, chitBlank);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.078, 0.104), mat);
    m.rotation.set(-Math.PI / 2 + (i % 2 ? 0.06 : -0.05), 0, 0.5 + i * 1.1);
    m.position.y = 0.022 + (chitLines.length - 1 - i) * 0.012;
    spike.add(m);
    return m;
  });
  shadowy(spike);

  /* ── The papers: the photocopy, and Form C on top ─────────── */
  const copyTex = T.photocopy(hand);
  const formTex = T.formC(hand);
  const formBlank = T.formC(hand, false);
  const copy = new THREE.Mesh(new THREE.PlaneGeometry(0.21, 0.297), new THREE.MeshStandardMaterial({ map: copyTex, roughness: 0.95 }));
  copy.rotation.set(-Math.PI / 2, 0, -0.1);
  copy.position.set(0.24, 0.0045, 0.46);
  const formMat = new THREE.MeshStandardMaterial({ map: formTex, roughness: 0.95 });
  const formErase = erasable(formMat, formBlank);
  const form = new THREE.Mesh(new THREE.PlaneGeometry(0.21, 0.297), formMat);
  form.rotation.set(-Math.PI / 2, 0, 0.16);
  form.position.set(0.36, 0.0055, 0.5);
  scene.add(shadowy(copy), shadowy(form));
  // The ID reader's line, passing over the passport.
  const scanMat = new THREE.MeshBasicMaterial({ color: col(theme.accent), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false });
  const scanBar = new THREE.Mesh(new THREE.PlaneGeometry(0.23, 0.006), scanMat);
  scanBar.position.z = 0.0008;
  scanBar.layers.set(L_GLOW);
  copy.add(scanBar);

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
  const bulbMat = new THREE.MeshBasicMaterial({ color: 0xfff1d6, toneMapped: false, fog: false });
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.026, 16, 12), bulbMat);
  bulb.position.copy(lampPos);
  lampGroup.add(lampBase, lampStem, shade, bulb);
  scene.add(shadowy(lampGroup));
  bulb.castShadow = false;
  bulb.layers.set(L_GLOW);

  /* ── The audit's stamp ────────────────────────────────────── */
  const stampBlock = new THREE.Group();
  const stampWood = new THREE.MeshPhysicalMaterial({ color: 0x6b4426, map: woodTex, roughness: 0.42, clearcoat: 0.5 });
  const sbRubber = new THREE.Mesh(new THREE.BoxGeometry(0.268, 0.006, 0.106), new THREE.MeshStandardMaterial({ color: 0x6e1410, roughness: 0.75 }));
  sbRubber.position.y = 0.003;
  const sbBase = new THREE.Mesh(new RoundedBoxGeometry(0.28, 0.032, 0.118, 2, 0.006), stampWood);
  sbBase.position.y = 0.022;
  const sbNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.022, 0.07, 24), stampWood);
  sbNeck.position.y = 0.073;
  const sbKnob = new THREE.Mesh(new THREE.SphereGeometry(0.033, 28, 18), new THREE.MeshPhysicalMaterial({ color: 0x1a0f0a, roughness: 0.3, clearcoat: 0.9 }));
  sbKnob.position.y = 0.128;
  stampBlock.add(sbRubber, sbBase, sbNeck, sbKnob);
  stampBlock.visible = false;
  scene.add(shadowy(stampBlock));

  /* ── Air: the beam, and dust in it ────────────────────────── */
  const beamDir = lampAim.clone().sub(lampPos);
  const beamLen = beamDir.length();
  const beamMat = new THREE.MeshBasicMaterial({ map: T.beam(), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
  const beamMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.78, beamLen, 40, 1, true), beamMat);
  beamMesh.position.copy(lampPos).addScaledVector(beamDir, 0.5);
  beamMesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), beamDir.clone().normalize().negate());
  beamMesh.layers.set(L_AIR);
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
  dustPts.layers.set(L_GLOW);
  scene.add(dustPts);

  // The stamp's impact kicks up a puff of dust into the lamp light.
  const PUFF = 56;
  const puffGeo = new THREE.BufferGeometry();
  const pDir = new Float32Array(PUFF * 3);
  const pSeed = new Float32Array(PUFF);
  for (let i = 0; i < PUFF; i++) {
    const a = (i / PUFF) * Math.PI * 2 + Math.random() * 0.3;
    const s = 0.6 + Math.random() * 0.7;
    pDir[i * 3] = Math.cos(a) * s;
    pDir[i * 3 + 1] = 0.2 + Math.random() * 0.8;
    pDir[i * 3 + 2] = Math.sin(a) * s;
    pSeed[i] = Math.random();
  }
  puffGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(PUFF * 3), 3));
  puffGeo.setAttribute("aDir", new THREE.BufferAttribute(pDir, 3));
  puffGeo.setAttribute("aSeed", new THREE.BufferAttribute(pSeed, 1));
  const puffMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { map: { value: dustTex }, uT: { value: 0 }, uOrigin: { value: new THREE.Vector3() }, uScale: { value: 1 } },
    vertexShader: /* glsl */ `
      attribute vec3 aDir; attribute float aSeed; uniform float uT; uniform vec3 uOrigin; uniform float uScale; varying float vA;
      void main() {
        float k = 1.0 - exp(-uT * 5.0);
        vec3 p = uOrigin + vec3(aDir.x * 0.17, aDir.y * 0.05, aDir.z * 0.08) * k * (0.7 + aSeed * 0.6) + vec3(0.0, 0.025 * uT, 0.0);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = (3.0 + aSeed * 5.0) * (0.6 + k) * uScale / -mv.z;
        vA = smoothstep(0.0, 0.04, uT) * (1.0 - smoothstep(0.25, 1.1, uT));
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D map; varying float vA;
      void main() { vec4 c = texture2D(map, gl_PointCoord); gl_FragColor = vec4(c.rgb * vec3(1.0, 0.86, 0.66), c.a * vA * 0.9); }
    `,
  });
  const puff = new THREE.Points(puffGeo, puffMat);
  puff.frustumCulled = false;
  puff.visible = false;
  puff.layers.set(L_GLOW);
  scene.add(puff);

  /* ── Ink → light ──────────────────────────────────────────── */
  const ink = createInk(N);
  ink.points.layers.set(L_GLOW);
  scene.add(ink.points);
  const glow = col(theme.accent);
  ink.uniforms.uGlow.value.copy(glow);

  /* ── The Clavis screens (drawn last, true to the app) ──────── */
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
  const screenMat = screenMaterial(glow);
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), screenMat);
  screen.frustumCulled = false;
  screen.visible = false;
  ui.add(screen);

  const FINALE = ["dashboard", "housekeeping", "chat", "fnb", "compliance"];
  const finale = FINALE.map((k) => {
    const mat = screenMaterial(glow);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat);
    m.frustumCulled = false;
    m.visible = false;
    ui.add(m);
    return { key: k, mesh: m, mat };
  });
  const wordTex = T.wordmark(brand);
  const wordMat = new THREE.MeshBasicMaterial({ map: wordTex, transparent: true, opacity: 0, depthTest: false, depthWrite: false, toneMapped: false });
  const word = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), wordMat);
  word.frustumCulled = false;
  word.visible = false;
  ui.add(word);

  /* ── What turns into what ─────────────────────────────────── */
  type Morph = {
    beat: Range;
    src: THREE.Object3D;
    size: [number, number];
    shot: string;
    /** A source that is an image (the old PMS's screen): each point starts as its own pixel. */
    srcTex?: THREE.Texture;
    /** 1: it starts as ink on paper (it covers); 0: it starts as light. */
    cover: number;
    curl: number;
    tint: THREE.Color;
    erase: { uErase: { value: number } } | null;
    make: () => InkSpec;
    spec: InkSpec | null;
  };
  const MORPHS: Morph[] = [
    {
      beat: BEATS.pms,
      src: pmsScreen,
      size: [0.384, 0.288],
      shot: "dashboard",
      srcTex: pmsTex,
      cover: 1,
      curl: 0,
      tint: INK,
      erase: pmsErase,
      make: () => pair(sampleUV(pmsTex.image, N, uiTest, 2, 384), gridUV(N, 1.6)),
      spec: null,
    },
    {
      beat: BEATS.keys,
      src: boardFace,
      size: [0.96, 0.56],
      shot: "housekeeping",
      cover: 0,
      curl: 0,
      tint: GLINT,
      erase: null,
      make: () => pair(aroundUV(fobUV, N, [0.016, 0.028]), gridUV(N, 1.6)),
      spec: null,
    },
    {
      beat: BEATS.spike,
      src: chits[0],
      size: [0.078, 0.104],
      shot: "fnb",
      cover: 1,
      curl: 0,
      tint: INK,
      erase: chitErase,
      make: () => pair(sampleUV(chitTex[0].image, N, inkTest, 3, 240), gridUV(N, 1.6)),
      spec: null,
    },
    {
      beat: BEATS.copy,
      src: form,
      size: [0.21, 0.297],
      shot: "compliance",
      cover: 1,
      curl: 0,
      tint: INK,
      erase: formErase,
      make: () => pair(sampleUV(formTex.image, N, inkTest, 4, 320), gridUV(N, 1.6)),
      spec: null,
    },
  ];
  const specOf = (m: Morph) => (m.spec ??= m.make());
  let bellSpec: InkSpec | null = null;
  const bellSpecOf = () => (bellSpec ??= pair(aroundUV([[0.5, 0.5]], N, [0.2, 0.2], 13), gridUV(N, 0.068 / 0.146)));
  let wordEnds: Float32Array | null = null;
  let finSpec: { key: string; spec: InkSpec } | null = null;

  const wire = new THREE.MeshBasicMaterial({ color: col(theme.schemLit), wireframe: true });

  /* ── Glow: the lights alone, bloomed, added over the desk ─── */
  const glowRT = new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType });
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), lite ? 0.85 : 1.0, 0.55, 0.1);
  const black = new THREE.MeshBasicMaterial({ color: 0x000000, fog: false });
  const addMat = new THREE.ShaderMaterial({
    transparent: true,
    depthTest: false,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { tBloom: { value: null as THREE.Texture | null } },
    vertexShader: /* glsl */ `varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D tBloom; varying vec2 vUv;
      void main() {
        gl_FragColor = vec4(texture2D(tBloom, vUv).rgb, 1.0);
        #include <colorspace_fragment>
      }
    `,
  });
  const addQuad = new FullScreenQuad(addMat);

  /* ── State ────────────────────────────────────────────────── */
  let progress = 0;
  let xray = false;
  let raf = 0;
  let first = true;
  let w = 1;
  let h = 1;
  let lampAt: number | null = null; // when the lamp's switch is pulled (performance.now)
  let lampInstant = false;
  let opening = o.opening; // holding for, or playing, the opening shot
  let openAt: number | null = null;
  let openedSent = false;
  let ringAt = -1e9;
  let swayAt = -1e9;
  let slamAt = -1e9;
  const t0 = performance.now();
  const srcP = new THREE.Vector3();
  const srcQ = new THREE.Quaternion();
  const preP = new THREE.Vector3();
  const preQ = new THREE.Quaternion();
  const yaw = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -0.12);
  const UP = new THREE.Vector3(0, 1, 0);
  const tmpP = new THREE.Vector3();
  const tmpQ = new THREE.Quaternion();
  const one = new THREE.Vector3(1, 1, 1);
  const mA = new THREE.Matrix4();
  const mB = new THREE.Matrix4();
  const stampW = new THREE.Vector3();
  const shake = new THREE.Vector3();
  const tgtV = new THREE.Vector3();

  const portrait = () => w / h < 0.85;

  /** The lamp's switch: a flicker, then on. */
  function lampLevel(now: number): number {
    if (lampAt === null || now < lampAt) return 0;
    if (lampInstant) return 1;
    const t = (now - lampAt) / 1000;
    const k: [number, number][] = [
      [0, 0],
      [0.05, 0.75],
      [0.11, 0.18],
      [0.19, 0.9],
      [0.26, 0.55],
      [0.42, 1],
    ];
    for (let i = 1; i < k.length; i++) {
      if (t <= k[i][0]) return lerp(k[i - 1][1], k[i][1], (t - k[i - 1][0]) / (k[i][0] - k[i - 1][0]));
    }
    return 1;
  }

  /** How far through the opening shot: 0 holding in the lamp's face, 1 done (or none). */
  function openT(now: number): number {
    if (!opening) return 1;
    if (openAt === null) return 0;
    return clamp((now - openAt - OPEN_HOLD) / OPEN_MOVE);
  }

  function aim(s: Shot) {
    camera.position.set(s.pos[0], s.pos[1], s.pos[2]);
    camera.fov = s.fov;
    camera.aspect = w / h;
    camera.lookAt(tgtV.set(s.tgt[0], s.tgt[1], s.tgt[2]));
    camera.position.add(shake); // the stamp's jolt moves the camera without re-aiming it
    // The captions own the left of a wide frame and the top of a tall one.
    if (portrait()) camera.setViewOffset(w, h, 0, -0.12 * h, w, h);
    else camera.setViewOffset(w, h, -0.13 * w, 0, w, h);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  }

  /** Where a screen is shown: in front of the camera, sized to the frame. */
  function present(aspect: number, out: THREE.Vector3, q: THREE.Quaternion): [number, number] {
    const d = 0.62;
    const vf = THREE.MathUtils.degToRad(camera.fov);
    const halfH = d * Math.tan(vf / 2);
    const halfW = halfH * camera.aspect;
    let sw = 2 * halfW * (portrait() ? 0.9 : 0.6);
    let sh = sw / aspect;
    const maxH = 2 * halfH * (portrait() ? 0.5 : 0.72);
    if (sh > maxH) {
      sh = maxH;
      sw = sh * aspect;
    }
    out.set(0, portrait() ? -halfH * 0.08 : 0, -d).applyMatrix4(camera.matrixWorld);
    q.copy(camera.quaternion).multiply(yaw);
    return [sw, sh];
  }

  /** The finale's slots, camera-relative: an arc of five (two rows in a tall frame). */
  function arcSlot(i: number, e: number) {
    const d = 0.9;
    const vf = THREE.MathUtils.degToRad(camera.fov);
    const halfH = d * Math.tan(vf / 2);
    const halfW = halfH * camera.aspect;
    const n = FINALE.length;
    const tall = portrait();
    const cols = tall ? 3 : n;
    const wEach = (2 * halfW * (tall ? 0.94 : 0.64)) / cols;
    const chat = FINALE[i] === "chat";
    const aspect = chat ? 720 / 1480 : 1.6;
    const wv = chat ? wEach * 0.42 : wEach * 0.92;
    const row = tall && i >= cols ? 1 : 0;
    const inRow = tall ? (row ? n - cols : cols) : n;
    const k = (tall ? i - row * cols : i) - (inRow - 1) / 2;
    const x = k * wEach - (tall ? 0 : halfW * 0.26); // centred on screen: the view is offset 13% to the right
    const y = (tall ? halfH * (0.12 - row * 0.34) : halfH * 0.22) - Math.abs(k) * halfH * 0.05 - (1 - e) * halfH * 0.25;
    return { x, y, z: -d + Math.abs(k) * 0.05, yaw: -k * 0.22, w: wv, h: wv / aspect, aspect, d, halfW, halfH };
  }

  /** Where the wordmark forms: where the arc was. */
  function wordSlot() {
    const d = 0.9;
    const vf = THREE.MathUtils.degToRad(camera.fov);
    const halfH = d * Math.tan(vf / 2);
    const halfW = halfH * camera.aspect;
    const tall = portrait();
    const ww = 2 * halfW * (tall ? 0.8 : 0.44);
    return { x: tall ? 0 : -halfW * 0.26, y: tall ? -halfH * 0.04 : halfH * 0.17, d, ww, wh: ww * (560 / 2048), halfW, halfH };
  }

  /** Camera-relative plane → world matrix. */
  function camPlane(x: number, y: number, z: number, out: THREE.Matrix4) {
    tmpP.set(x, y, z).applyMatrix4(camera.matrixWorld);
    return out.compose(tmpP, camera.quaternion, one);
  }

  function finaleSpec(): InkSpec {
    const key = `${portrait() ? 1 : 0}:${camera.aspect.toFixed(2)}`;
    if (finSpec?.key === key) return finSpec.spec;
    const rects: [number, number, number, number][] = FINALE.map((_, i) => {
      const s = arcSlot(i, 1);
      const k = s.d / -s.z; // nearer slots look bigger from the camera: project onto the plane at d
      return [(s.x * k) / (2 * s.halfW) + 0.5, (s.y * k) / (2 * s.halfH) + 0.5, (s.w * k) / (2 * s.halfW), (s.h * k) / (2 * s.halfH)];
    });
    wordEnds ??= sampleUV(wordTex.image, N, (_r, _g, _b, a) => a > 140, 6, 512);
    finSpec = { key, spec: pair(rectsUV(rects, N), wordEnds, { sortEnd: true, order: "cols", seed: 17 }) };
    return finSpec.spec;
  }

  type Look = { cover: number; curl: number; tint: THREE.Color; lift: number; spread: number; frac: number; start: number; mid: number; land: number; litAt: number; rest: number; landGlow: number; srcTex?: THREE.Texture };
  const INKY = { cover: 1, litAt: 0.18, start: 0.12, mid: 0.4, land: 0.75, rest: 1.25, landGlow: 0.2 }; // writing: lifts off dark, kindles in the air
  const LIGHT = { cover: 0, litAt: 0, start: 0.1, mid: 0.35, land: 0.75, rest: 1.25, landGlow: 0.2 }; // already light as it leaves
  /** Point the light at a beat: from a source plane to a target plane, at a progress. */
  function drive(spec: InkSpec, src: THREE.Matrix4, srcSize: [number, number], dst: THREE.Matrix4, dstSize: [number, number], tex: THREE.Texture | null, prog: number, opacity: number, look: Look) {
    ink.use(spec);
    const u = ink.uniforms;
    u.uSrc.value.copy(src);
    u.uSrcSize.value.set(srcSize[0], srcSize[1]);
    u.uDst.value.copy(dst);
    u.uDstSize.value.set(dstSize[0], dstSize[1]);
    u.uTex.value = tex;
    u.uHasTex.value = tex ? 1 : 0;
    u.uProg.value = prog;
    u.uOpacity.value = opacity;
    u.uInk.value.copy(look.tint);
    u.uCover.value = look.cover;
    u.uCurl.value = look.curl;
    u.uLift.value = look.lift;
    u.uSpread.value = look.spread;
    u.uFrac.value = look.frac;
    u.uStart.value = look.start;
    u.uMid.value = look.mid;
    u.uLand.value = look.land;
    u.uLitAt.value = look.litAt;
    u.uRest.value = look.rest;
    u.uLandGlow.value = look.landGlow;
    u.uSrcTex.value = look.srcTex ?? null;
    u.uHasSrcTex.value = look.srcTex ? 1 : 0;
    ink.points.visible = prog > 0 && opacity > 0.001;
  }

  function apply(now: number): boolean {
    const p = progress;
    const secs = (now - t0) / 1000;
    let busy = false;

    // The lamp, dimmed by the night audit; the moon comes up as it does.
    const ll = lampLevel(now);
    if (lampAt !== null && !lampInstant && now - lampAt < 600) busy = true;
    const night = smooth(seg(p, [BEATS.audit[0] + 0.02, BEATS.audit[0] + 0.07]));
    const morning = smooth(seg(p, [BEATS.close[0], BEATS.close[0] + 0.07]));
    const level = ll * lerp(1, 0.32, night) * lerp(1, 0.55, morning);
    lamp.intensity = 11 * level;
    bulbMat.color.setRGB(1, 0.94, 0.84).multiplyScalar(0.03 + 0.97 * Math.min(1, level));
    beamMat.opacity = 0.085 * level;
    boardLight.intensity = 9 * ll * lerp(1, 0.35, night) * (1 - morning * 0.5);
    moon.intensity = (0.22 + 0.55 * night) * (1 - morning * 0.6);
    hemi.intensity = 0.18 + 0.12 * night + 1.6 * morning;
    dawn.intensity = 14 * morning;
    (backdrop.material as THREE.ShaderMaterial).uniforms.uDawn.value = morning;
    dustMat.uniforms.level.value = level * (1 - smooth(seg(p, [0.04, 0.1])) * 0.6);
    dustMat.uniforms.time.value = secs;
    const scale = h * renderer.getPixelRatio() * 0.0016;
    dustMat.uniforms.scale.value = scale;
    puffMat.uniforms.uScale.value = scale;
    ink.uniforms.uScale.value = scale;
    ink.uniforms.uTime.value = secs;
    ink.uniforms.uGain.value = 1;
    ink.uniforms.uGlowPass.value = 0;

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

    // The ID reader passes over the passport before Form C lifts.
    const sc = seg(p, [BEATS.copy[0] + 0.012, BEATS.copy[0] + 0.03]);
    scanMat.opacity = sc > 0 && sc < 1 ? Math.sin(sc * Math.PI) * 0.95 : 0;
    scanBar.position.y = lerp(0.142, -0.142, sc);

    // The night audit: the register shuts, and the stamp comes down on it.
    const shut = smooth(seg(p, [BEATS.audit[0] + 0.06, BEATS.audit[0] + 0.09]));
    leftHalf.rotation.z = -Math.PI * shut * 0.995;
    leftHalf.position.y = 0.03 * Math.sin(Math.PI * shut) + 0.032 * shut;
    leftHalf.updateWorldMatrix(true, true);
    stampMesh.getWorldPosition(stampW);
    const HIT = 0.15;
    const ts = (now - slamAt) / 1000; // since the slam began
    const tc = ts - HIT; // since it landed
    const slamming = ts >= 0 && ts < 1.2 && p >= STAMP_AT - 0.01;
    if (slamming) busy = true;
    const stamped = p >= STAMP_AT && !(slamming && ts < HIT);
    stampMat.opacity = stamped ? 1 - smooth(seg(p, [BEATS.close[0] + 0.02, BEATS.close[0] + 0.06])) * 0.5 : 0;
    stampMesh.scale.setScalar(slamming && tc >= 0 && tc < 0.2 ? lerp(1.06, 1, tc / 0.2) : 1);
    stampBlock.visible = slamming && ts < 0.95;
    if (stampBlock.visible) {
      let y = 0;
      let x = 0;
      let tilt = 0;
      if (ts < HIT) {
        const k = ts / HIT;
        y = 0.36 * (1 - k * k);
        x = 0.07 * (1 - k);
        tilt = 0.28 * (1 - k);
      } else if (ts > 0.32) {
        const k = smooth(clamp((ts - 0.32) / 0.6));
        y = 0.95 * k * k;
        x = -0.04 * k;
      }
      stampBlock.position.set(stampW.x + x, stampW.y + 0.0004 + y, stampW.z);
      stampBlock.rotation.set(0, register.rotation.y, tilt);
      stampBlock.scale.set(1, ts >= HIT && ts < 0.3 ? 0.96 : 1, 1);
    }
    shake.set(0, 0, 0);
    puff.visible = slamming && tc >= 0 && tc < 1.1;
    if (slamming && tc >= 0 && tc < 0.6) {
      const a = 0.0055 * Math.exp(-tc * 10);
      shake.set(Math.sin(tc * 95) * a, Math.sin(tc * 77 + 1.3) * a * 0.8, Math.sin(tc * 61 + 2.1) * a * 0.4);
      pen.position.y = 0.008 + Math.max(0, Math.sin(tc * 18)) * 0.007 * Math.exp(-tc * 5);
      pen.rotation.y = 0.5 + Math.sin(tc * 14) * 0.05 * Math.exp(-tc * 4);
      cup.rotation.z = Math.sin(tc * 40) * 0.012 * Math.exp(-tc * 6);
    } else {
      pen.position.y = 0.008;
      pen.rotation.y = 0.5;
      cup.rotation.z = 0;
    }
    if (puff.visible) {
      puffMat.uniforms.uT.value = tc;
      puffMat.uniforms.uOrigin.value.set(stampW.x, stampW.y + 0.004, stampW.z);
    }

    // The camera: the opening shot, the scroll's shot, a breath while the title is up.
    const ot = openT(now);
    if (opening && openAt !== null && ot < 1) busy = true;
    let shot = shotAt(p, portrait());
    if (ot < 1) shot = curveShot(OPEN_FROM, OPEN_VIA, shot, easeIO(ot));
    if (!openedSent && opening && ot >= 0.72) {
      openedSent = true;
      o.onOpened();
    }
    const breath = 1 - seg(p, [0, 0.06]);
    if (breath > 0 && ot >= 1) {
      shake.x += Math.sin(secs * 0.31) * 0.006 * breath;
      shake.y += Math.sin(secs * 0.23 + 1) * 0.004 * breath;
    }
    aim(shot);

    // The old PMS: lit until its content lifts off, then dark, its LED on standby.
    const pmsGone = clamp(morphAt(p, BEATS.pms).prog * 1.6);
    monitorLight.intensity = 0.32 * (1 - pmsGone) * (0.4 + 0.6 * Math.min(1, ll + 0.3));
    ledMat.color.copy(LED_ON).lerp(LED_STANDBY, pmsGone);

    // The phone wakes as the bell's light lands on it.
    const B = BEATS.bell;
    const wake = smooth(seg(p, [B[0] + 0.03, B[0] + 0.042])) * (1 - smooth(seg(p, [B[1] + 0.005, B[1] + 0.03])));
    phoneScreenMat.color.setScalar(wake);

    // Ink → light, at whichever object the scroll is on.
    ink.points.visible = false;
    screen.visible = false;
    for (const M of MORPHS) {
      const e = M.erase;
      const [a, b] = M.beat;
      const m = morphAt(p, M.beat);
      if (e) e.uErase.value = m.prog > 0 ? liftedTo(specOf(M), m.prog) : -1;
      if (p < a + 0.015 || p > b) continue;
      const tex = shots[M.shot] ?? null;
      M.src.updateWorldMatrix(true, false);
      const [sw, sh] = present(1.6, preP, preQ);
      mB.compose(preP, preQ, one);
      if (m.out < 1 && m.prog > 0) {
        drive(specOf(M), M.src.matrixWorld, M.size, mB, [sw, sh], tex, m.prog, 1 - m.out, {
          ...(M.cover ? INKY : LIGHT),
          curl: M.curl,
          tint: M.tint,
          srcTex: M.srcTex,
          lift: M.srcTex ? 0.09 : 0.06,
          spread: M.srcTex ? 0.16 : 0.1,
          frac: 1,
        });
        if (m.prog < 1) busy = true;
      }
      if (tex && m.screen > 0 && m.exit < 1) {
        screen.visible = true;
        screen.position.copy(preP).addScaledVector(UP, 0.035 * m.exit);
        screen.quaternion.copy(preQ);
        screen.scale.set(sw, sh, 1);
        const u = screenMat.uniforms;
        u.map.value = tex;
        u.aspect.value = 1.6;
        u.radius.value = 0.03;
        u.opacity.value = m.screen * (1 - m.exit);
        u.flash.value = 4 * m.screen * (1 - m.screen);
      }
    }

    // The bell: its ring carries over to the guest's phone, and the conversation lifts off it.
    if (p >= B[0] && p <= B[1]) {
      const prog = seg(p, [B[0] + 0.016, B[0] + 0.04]);
      const out = smooth(seg(p, [B[0] + 0.036, B[0] + 0.048]));
      if (prog > 0 && out < 1) {
        bellTop.updateWorldMatrix(true, false);
        phoneScreen.updateWorldMatrix(true, false);
        drive(bellSpecOf(), bellTop.matrixWorld, [0.1, 0.1], phoneScreen.matrixWorld, [0.068, 0.146], chatTex, prog, 1 - out, { ...LIGHT, start: 0.2, land: 0.3, curl: 0, tint: glow, lift: 0.05, spread: 0.05, frac: 0.06 });
        if (prog < 1) busy = true;
      }
      const lift = smooth(seg(p, [B[0] + 0.046, B[0] + 0.08])) * (1 - smooth(seg(p, [B[1] - 0.035, B[1] - 0.008])));
      phoneScreen.visible = lift < 0.02;
      if (lift > 0.001) {
        phoneScreen.getWorldPosition(srcP);
        phoneScreen.getWorldQuaternion(srcQ);
        const aspect = 720 / 1480;
        const [sw, sh] = present(aspect, preP, preQ);
        screen.visible = true;
        screen.position.lerpVectors(srcP, preP, lift);
        screen.quaternion.slerpQuaternions(srcQ, preQ, lift);
        screen.scale.set(lerp(0.068, sw, lift), lerp(0.146, sh, lift), 1);
        const u = screenMat.uniforms;
        u.map.value = chatTex;
        u.aspect.value = aspect;
        u.radius.value = lerp(0.04, 0.06, lift);
        u.opacity.value = 1;
        u.flash.value = 0;
      }
    } else phoneScreen.visible = true;

    // The finale: every screen of the night in an arc, then their light writes the wordmark.
    const c0 = BEATS.close[0];
    finale.forEach((f, i) => {
      const e = smooth(seg(p, [c0 + 0.02 + i * 0.008, c0 + 0.05 + i * 0.008]));
      const gone = smooth(seg(p, [c0 + 0.086 + i * 0.006, c0 + 0.1 + i * 0.006]));
      const tex = f.key === "chat" ? chatTex : shots[f.key];
      f.mesh.visible = e > 0.001 && gone < 1 && !!tex;
      if (!f.mesh.visible) return;
      const s = arcSlot(i, e);
      f.mesh.position.set(s.x, s.y, s.z).applyMatrix4(camera.matrixWorld);
      f.mesh.quaternion.copy(camera.quaternion).multiply(tmpQ.setFromAxisAngle(UP, s.yaw));
      f.mesh.scale.set(s.w, s.h, 1);
      f.mat.uniforms.map.value = tex;
      f.mat.uniforms.aspect.value = s.aspect;
      f.mat.uniforms.radius.value = f.key === "chat" ? 0.06 : 0.03;
      f.mat.uniforms.opacity.value = e * (1 - gone);
      f.mat.uniforms.flash.value = 1.6 * gone * (1 - gone);
    });
    const wprog = seg(p, [c0 + 0.085, c0 + 0.14]);
    const ws = wordSlot();
    if (wprog > 0) {
      const lit = lerp(1, 0.32, smooth(seg(p, [c0 + 0.136, c0 + 0.152])));
      camPlane(0, 0, -ws.d, mA);
      camPlane(ws.x, ws.y, -ws.d, mB);
      drive(finaleSpec(), mA, [2 * ws.halfW, 2 * ws.halfH], mB, [ws.ww, ws.wh], wordTex, wprog, lit, { ...LIGHT, start: 0.14, land: 0.85, rest: 1.4, landGlow: 1, curl: 0, tint: glow, lift: 0.05, spread: 0.12, frac: 1 });
      if (wprog < 1) busy = true;
    }
    const wc = smooth(seg(p, [c0 + 0.13, c0 + 0.145]));
    word.visible = wc > 0.001;
    if (word.visible) {
      word.position.set(ws.x, ws.y, -ws.d).applyMatrix4(camera.matrixWorld);
      word.quaternion.copy(camera.quaternion);
      word.scale.set(ws.ww, ws.wh, 1);
      wordMat.opacity = wc;
    }

    scene.overrideMaterial = xray ? wire : null;
    ui.overrideMaterial = xray ? wire : null;
    backdrop.visible = !xray;
    if (xray) ink.points.visible = puff.visible = false;
    return busy || (p < 0.08 && ll > 0);
  }

  function draw() {
    // 1. The desk, as it is.
    renderer.setRenderTarget(null);
    renderer.autoClear = true;
    renderer.shadowMap.needsUpdate = true;
    camera.layers.enableAll();
    renderer.render(scene, camera);
    renderer.autoClear = false;
    // 2. The lights alone, everything else black in front of them; bloomed, and added on top.
    if (!xray) {
      // Points are sized in buffer pixels: shrink them to the glow buffer, or they carry 4x the light.
      const gs = glowRT.width / Math.max(1, renderer.domElement.width);
      dustMat.uniforms.scale.value *= gs;
      puffMat.uniforms.uScale.value *= gs;
      ink.uniforms.uScale.value *= gs;
      ink.uniforms.uGain.value = 0.55;
      ink.uniforms.uGlowPass.value = 1;
      renderer.setRenderTarget(glowRT);
      renderer.setClearColor(0x000000, 1);
      renderer.clear();
      scene.overrideMaterial = black;
      camera.layers.set(L_SOLID);
      renderer.render(scene, camera);
      scene.overrideMaterial = null;
      camera.layers.set(L_GLOW);
      renderer.render(scene, camera);
      camera.layers.enableAll();
      renderer.setClearColor(NIGHT, 1);
      bloom.render(renderer, null as unknown as THREE.WebGLRenderTarget, glowRT, 0, false);
      renderer.setRenderTarget(null);
      addMat.uniforms.tBloom.value = bloom.renderTargetsHorizontal[0].texture;
      addQuad.render(renderer);
    }
    // 3. The Clavis screens, true to the app.
    renderer.render(ui, camera);
    renderer.autoClear = true;
  }

  /* Compile every shader in the first frame, while nothing moves, rather
     than in the middle of a scroll: three.js only compiles what it draws, and
     on a phone's narrow framing half the desk (the chit spike, the bell) is
     out of shot until its beat. compile() covers every material in both
     passes (the glow buffer's output differs, so it is a second program);
     the draw covers what only shows up later (the light, the screens, the
     stamp, the wordmark). Nothing is visible: all of it is transparent or out
     of sight, and the next apply() puts everything back. */
  function warmShaders() {
    renderer.compile(scene, camera);
    renderer.compile(ui, camera);
    renderer.setRenderTarget(glowRT);
    renderer.compile(scene, camera);
    renderer.setRenderTarget(null);
    ink.points.visible = true;
    ink.uniforms.uOpacity.value = 0;
    puff.visible = true;
    stampBlock.visible = true;
    stampBlock.position.set(0, -3, 0);
    screen.visible = true;
    screenMat.uniforms.opacity.value = 0;
    finale.forEach((f) => {
      f.mesh.visible = true;
      f.mat.uniforms.opacity.value = 0;
    });
    word.visible = true;
    wordMat.opacity = 0;
    draw();
  }

  function render() {
    raf = 0;
    const now = performance.now();
    const again = apply(now);
    draw();
    if (first) {
      first = false;
      warmShaders();
      o.onFirstFrame();
      warm();
    }
    if (again && document.visibilityState === "visible") raf = requestAnimationFrame(render);
  }
  function request() {
    if (!raf) raf = requestAnimationFrame(render);
  }

  /* Each beat's particles take a few milliseconds to work out: do them while
     the page is idle, one at a time, rather than when the scroll gets there. */
  let cancelWarm = () => {};
  let disposed = false;
  const idle = (fn: () => void): (() => void) => {
    const win = window as Window & { requestIdleCallback?: Window["requestIdleCallback"] };
    if (typeof win.requestIdleCallback === "function") {
      const id = win.requestIdleCallback(fn, { timeout: 250 }); // a scroll starves idle time: don't wait for it
      return () => window.cancelIdleCallback(id);
    }
    const id = window.setTimeout(fn, 120);
    return () => window.clearTimeout(id);
  };
  function warm() {
    if (disposed) return;
    const next = MORPHS.find((m) => !m.spec);
    if (next) specOf(next);
    else if (!bellSpec) bellSpecOf();
    else if (!wordEnds) wordEnds = sampleUV(wordTex.image, N, (_r, _g, _b, a) => a > 140, 6, 512);
    else return;
    cancelWarm = idle(warm);
  }

  const resize = () => {
    w = Math.max(1, host.clientWidth);
    h = Math.max(1, host.clientHeight);
    renderer.setSize(w, h, false);
    const g = lite ? 0.4 : 0.5;
    const gw = Math.max(2, Math.round(w * pr * g));
    const gh = Math.max(2, Math.round(h * pr * g));
    glowRT.setSize(gw, gh);
    bloom.setSize(gw, gh);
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
    lampOn(instant = false, cinematic = false) {
      if (lampAt !== null) return;
      const now = performance.now();
      if (cinematic && opening) {
        openAt = now;
        lampAt = now + LAMP_DELAY;
      } else {
        if (opening && !openedSent) {
          openedSent = true;
          o.onOpened();
        }
        opening = false;
        lampAt = now;
      }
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
    slam() {
      slamAt = performance.now();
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
      disposed = true;
      cancelAnimationFrame(raf);
      cancelWarm();
      ro.disconnect();
      document.removeEventListener("visibilitychange", onVis);
      canvas.removeEventListener("webglcontextlost", onLost);
      for (const root of [scene, ui]) {
        root.traverse((obj) => {
          const m = obj as THREE.Mesh;
          m.geometry?.dispose?.();
          const mats = Array.isArray(m.material) ? m.material : m.material ? [m.material] : [];
          for (const mt of mats) {
            (mt as THREE.MeshStandardMaterial).map?.dispose();
            mt.dispose();
          }
        });
      }
      Object.values(shots).forEach((t) => t.dispose());
      fobTex.forEach((t) => t.dispose());
      [pmsOff, chitBlank, formBlank, wordTex, dustTex].forEach((t) => t.dispose());
      ink.dispose();
      wire.dispose();
      black.dispose();
      addMat.dispose();
      addQuad.dispose();
      bloom.dispose();
      glowRT.dispose();
      env.dispose();
      pmrem.dispose();
      renderer.dispose();
      canvas.remove();
    },
  };
}
