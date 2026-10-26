import * as THREE from "three";
import { FullScreenQuad } from "three/addons/postprocessing/Pass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

import type { RGB, Theme } from "@/lib/theme";

import { around, createInk, gridUV, pair, sampleUV, type Anchor, type InkSpec } from "./ink";
import { L_AIR, L_BACK, L_GLOW, L_SEE, L_SOLID, WARM, airMat, box, glowMat, pause, type Fitting } from "./kit";
import { DESK_Z, LIFT_WALL, LZ0, LZ1, YL, buildLift, buildLobby } from "./lobby";
import { BEATS, DESK_DELAY, DOOR_AT, DOWN, FINALE, UP, clamp, flareAt, lerp, morphAt, seg, smooth } from "./story";
import * as T from "./textures";

/**
 * ONE NIGHT AT THE GRAND MARINA, in three.js (loaded on demand by
 * CorridorStage.tsx): a modern hotel, run by Clavis.
 *
 * Two sets, one above the other, and only the one the camera is in is drawn.
 * The LOBBY (lobby.ts) is on the ground floor: glass doors off the street, a
 * front desk with a backlit onyx face, a wall of glowing walnut fins with the
 * hotel's name, the lifts. The CORRIDOR is the third floor, 11.85 m above it:
 * walnut doors with RFID locks and light rings, backlit room plaques, a status
 * light over every door in Clavis's own palette, LED coves, sconces, the city
 * in the window at the end.
 *
 * The film: the lobby's lights come up as the camera comes in off the street
 * to the desk. The scroll plays the night. At each beat light leaves something
 * in the hotel (ink.ts) and lands dot by dot as the Clavis screen that is doing
 * the work (public/apps/clavis/screens/tex/*):
 *   desk      a passport on the scanner; its light becomes Form C
 *   up        Form C turns back into light and rises; the camera rises after
 *             it into a flare and comes out of it, still rising, on the third
 *             floor, as the light comes down on 304's status light: occupied
 *             (one move, story.ts UP; the shot changes inside the flare)
 *   door      the guest's key card at 304's lock (the hotel's own), and the
 *             door swings open on amber light (the app's own check-in moment)
 *   rooms     a wave of status lights down the corridor; the housekeeping board
 *   request   307 asks; a pulse runs to housekeeping's phone
 *   service   room service arrives at 302; F&B
 *   audit     02:00, the night audit runs itself: the corridor's lights dim for
 *             the night, and the light they give up becomes the numbers
 * At dawn the window turns to morning and the camera pushes into its light,
 * comes out of it in the lobby, and glides to the desk's monitor, whose light
 * writes the wordmark (story.ts DOWN, FINALE).
 *
 * Three passes a frame: the hotel as it is (ACES, MSAA); the things that give
 * off light, alone, into a small buffer that is bloomed and added on top (the
 * hotel drawn black in front of them, except glass and 304's inside, L_SEE;
 * 304's open doorway is drawn again over its halo, so it stays flat amber);
 * and the Clavis screens last, untouched by tone mapping or bloom. One pool of
 * point lights follows the camera between the two sets, so the lighting cost
 * never doubles.
 */

export type CorridorSceneOptions = {
  host: HTMLElement;
  theme: Theme;
  lite: boolean;
  /** CSS font-family of the display type (Jakarta), already loaded: plaques, cards, the sign, the wordmark. */
  brand: string;
  /** Hold the lobby dark, seen from the street, until lightsOn(…, true) plays the opening. */
  opening: boolean;
  onFirstFrame: () => void;
  /** The progress the scene is showing this frame (it follows the scroll with a little weight), for the captions. */
  onShown: (p: number) => void;
  /** The opening has nearly settled on the hero framing: time for the title. */
  onOpened: () => void;
  onLost: () => void;
};

export type CorridorScene = {
  setProgress: (p: number) => void;
  /** The hotel's lights. `instant` skips the cascade; `cinematic` plays the opening shot. */
  lightsOn: (instant?: boolean, cinematic?: boolean) => void;
  /**
   * Where the caption column ends (host px from the left; 0 for none). On a
   * wide frame each beat's screen keeps 32px clear of it and 40px clear of
   * the right edge, smaller if it must be. A tall frame ignores it.
   */
  setSafeLeft: (px: number) => void;
  setXray: (on: boolean) => void;
  dispose: () => void;
};

type Shot = { pos: [number, number, number]; tgt: [number, number, number]; fov: number };
type Key = { p: number; s: Shot; cut?: boolean };

/* ── The third floor ──────────────────────────────────────────── */
const HW = 1.15; // half the corridor's width
const CH = 2.7; // ceiling
const WAIN = 1.0; // the wainscot's top
const ZN = 6; // near end
const ZF = -15.2; // far end: the window
const DOOR_W = 1.0;
const DOOR_H = 2.2;
const WALL_T = LIFT_WALL;
const INSET = 0.07; // how far a door sits behind the wall's face
const LIFT3_Z = 3.9; // the third floor's lift, in the left wall near the end

type Door = { n: string; side: -1 | 1; z: number; status: T.Status };
const DOORS: Door[] = [
  { n: "301", side: -1, z: -1.0, status: "occupied" },
  { n: "302", side: 1, z: -2.6, status: "occupied" },
  { n: "303", side: -1, z: -4.6, status: "dirty" },
  { n: "304", side: 1, z: -6.2, status: "occupied" }, // checked in at the desk, before its guest comes up
  { n: "305", side: -1, z: -8.2, status: "occupied" },
  { n: "306", side: 1, z: -9.8, status: "dirty" },
  { n: "307", side: -1, z: -11.8, status: "occupied" },
  { n: "308", side: 1, z: -13.4, status: "ooo" },
];
const I304 = 3;
const I302 = 1;
const I307 = 6;
/** Each door's latch (lock and lever) is on its far side, so it opens away from a camera down the corridor. */
const latchZ = (d: Door) => d.z - DOOR_W / 2 + 0.11;

/* ── The camera's path ────────────────────────────────────────── */
const v3 = (x: number, y: number, z: number): [number, number, number] => [x, y, z];
const OPEN_FROM: Shot = { pos: v3(0.55, YL + 1.6, 11.2), tgt: v3(-0.1, YL + 1.45, -9.5), fov: 40 };
const OPEN_VIA: Shot = { pos: v3(0.6, YL + 1.66, 6.6), tgt: v3(-0.1, YL + 1.45, -9.5), fov: 42 };
const OPEN_HOLD = 500; // ms on the street, in the dark
const OPEN_MOVE = 3600; // ms for the glide in
const CASCADE = 1500; // ms for the lights to run each set's length

/** Where the check-in's light gathers in the flare: over the desk, and over the corridor ahead of 304. */
const RISE_AT = new THREE.Vector3(0.3, YL + 3.7, -9.1);
const FALL_FROM = new THREE.Vector3(0.45, 2.55, -4.9);
/** The corridor window's middle: dawn's flare opens from it. */
const WINDOW_AT = new THREE.Vector3(0, CH / 2, ZF);

/**
 * Keyframes for the camera. Between keys it eases; a `cut` key is jumped to
 * (only ever inside a flare, story.ts UP and DOWN).
 */
function keyframes(tall: boolean, monitor: Shot): Key[] {
  const t = <A, B>(wide: A, narrow: B) => (tall ? narrow : wide);
  const v = (p: THREE.Vector3): [number, number, number] => [p.x, p.y, p.z];
  const HERO: Shot = t({ pos: v3(1.0, YL + 1.72, 1.6), tgt: v3(-0.25, YL + 1.45, -9.5), fov: 44 }, { pos: v3(0.5, YL + 1.75, 3.4), tgt: v3(-0.3, YL + 1.5, -9.5), fov: 46 });
  // Leaning over the counter: the frame stays on the stone top, clear of the onyx face below its edge.
  const DESK: Shot = t({ pos: v3(0.7, YL + 1.72, -7.45), tgt: v3(0.52, YL + 1.12, -7.98), fov: 40 }, { pos: v3(0.6, YL + 1.95, -7.4), tgt: v3(0.54, YL + 1.12, -7.98), fov: 44 });
  // Up: rising off the counter after the light, looking up into it...
  const RISE: Shot = t({ pos: v3(0.62, YL + 2.3, -7.0), tgt: v(RISE_AT), fov: 46 }, { pos: v3(0.55, YL + 2.35, -6.6), tgt: v(RISE_AT), fov: 52 });
  // ...and, still rising, out of it on the third floor, looking up at it over the corridor.
  const ARRIVE: Shot = t({ pos: v3(-0.25, 0.95, -2.95), tgt: v(FALL_FROM), fov: 46 }, { pos: v3(-0.55, 1.0, -1.9), tgt: v(FALL_FROM), fov: 52 });
  // 304, its status light just inside the top of the frame.
  const DOOR: Shot = t({ pos: v3(-0.38, 1.48, -4.35), tgt: v3(1.15, 1.42, -6.45), fov: 42 }, { pos: v3(-0.7, 1.55, -2.7), tgt: v3(1.15, 1.3, -6.45), fov: 42 });
  const ROOMS: Shot = { pos: v3(0.0, 1.46, 0.7), tgt: v3(0.0, 1.62, -14), fov: 46 };
  const REQUEST: Shot = t({ pos: v3(0.52, 1.5, -8.55), tgt: v3(-1.15, 1.36, -11.85), fov: 40 }, { pos: v3(0.8, 1.55, -7.0), tgt: v3(-1.15, 1.4, -11.85), fov: 40 });
  const SERVICE: Shot = t({ pos: v3(-0.58, 1.38, 0.2), tgt: v3(0.95, 0.72, -2.25), fov: 40 }, { pos: v3(-0.8, 1.5, 1.7), tgt: v3(0.95, 0.75, -2.25), fov: 40 });
  const AUDIT: Shot = { pos: v3(0.0, 1.62, 1.5), tgt: v3(0.0, 1.42, -14), fov: 42 };
  // Down: into the window's morning light...
  const WINDOW: Shot = { pos: v3(0.0, 1.5, -8.6), tgt: v3(0.0, 1.42, -16), fov: 36 };
  // ...and out of it inside the lobby's glass front at dawn, still moving in, toward the desk.
  const DAWN: Shot = t({ pos: v3(1.15, YL + 1.95, 5.4), tgt: v3(-0.4, YL + 1.4, -8.4), fov: 40 }, { pos: v3(0.9, YL + 2.05, 5.8), tgt: v3(-0.5, YL + 1.35, -8.4), fov: 44 });
  const NEAR: Shot = t({ pos: v3(0.6, YL + 1.6, -5.9), tgt: v3(-1.3, YL + 1.5, -8.3), fov: 40 }, { pos: v3(0.6, YL + 1.75, -4.9), tgt: v3(-1.3, YL + 1.5, -8.3), fov: 42 });
  const B = BEATS;
  return [
    { p: 0, s: HERO },
    { p: B.desk[0] - 0.012, s: HERO },
    { p: B.desk[0] + 0.032, s: DESK },
    { p: UP.hold, s: DESK },
    { p: UP.cut, s: RISE },
    { p: UP.cut, s: ARRIVE, cut: true },
    { p: UP.settle, s: DOOR },
    { p: B.rooms[0] - 0.012, s: DOOR },
    { p: B.rooms[0] + 0.032, s: ROOMS },
    { p: B.request[0] - 0.012, s: ROOMS },
    { p: B.request[0] + 0.032, s: REQUEST },
    { p: B.service[0] - 0.012, s: REQUEST },
    { p: B.service[0] + 0.032, s: SERVICE },
    { p: B.audit[0] - 0.012, s: SERVICE },
    { p: B.audit[0] + 0.032, s: AUDIT },
    { p: B.down[0], s: AUDIT },
    { p: DOWN.cut, s: WINDOW },
    { p: DOWN.cut, s: DAWN, cut: true },
    { p: FINALE.near, s: NEAR },
    { p: FINALE.monitor, s: monitor },
    { p: 1, s: monitor },
  ];
}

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

function camAt(p: number, ks: Key[]): Shot {
  if (p <= ks[0].p) return ks[0].s;
  for (let i = 0; i < ks.length - 1; i++) {
    const a = ks[i];
    const b = ks[i + 1];
    if (p >= b.p) continue;
    if (b.cut || b.p - a.p <= 1e-6) return a.s;
    return mixShot(a.s, b.s, smooth((p - a.p) / (b.p - a.p)));
  }
  return ks[ks.length - 1].s;
}

const NIGHT = 0x0a0807;
const AMBER = new THREE.Color(0xf59e0b);
const DOOR_LIGHT = new THREE.Color(0xffa53a);
/** How much of 304's room light the glow pass sees: enough to clear the bloom's threshold at any swing
    (0.85 of the light at rest, against the knee at 0.1), no more, or the halo veils the whole frame. */
const ROOM_GLOW = 0.25;
/** An LED driver coming on: a flash, a dip, then full (seconds, level). */
const STUTTER: readonly (readonly [number, number])[] = [
  [0, 0],
  [0.035, 0.85],
  [0.08, 0.2],
  [0.14, 1],
];
/** Ambient motion alone (dust, the hero's breath, light shimmering in the air) is drawn this often (ms), and
    only for this long after the visitor last did anything (ms); a scroll wakes it. */
const AMBIENT_MS = 33;
const AMBIENT_FOR = 10000;
const LOCK_IDLE = new THREE.Color(0xbfd2ff);
const LOCK_OK = new THREE.Color(0x34d27b);
const WHITE = new THREE.Color(1, 1, 1);
const SCAN = new THREE.Color(0x7fe0ff);
const STATUS_COL: Record<T.Status, THREE.Color> = {
  ready: new THREE.Color(T.STATUS.ready),
  occupied: new THREE.Color(T.STATUS.occupied),
  dirty: new THREE.Color(T.STATUS.dirty),
  ooo: new THREE.Color(T.STATUS.ooo),
};

const col = (c: RGB) => new THREE.Color(`rgb(${c[0]}, ${c[1]}, ${c[2]})`);
const easeIO = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

/** A Clavis screen in the air: the app's own pixels, with rounded corners and a moment of power-on glow.
    `burn` takes it away from the top down behind a line of light, as its pixels leave as light (story.ts UP). */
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
      burn: { value: 0 },
      glow: { value: glow },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D map; uniform float opacity; uniform float aspect; uniform float radius; uniform float flash; uniform float burn; uniform vec3 glow;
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
        // Above the burn line the screen is gone; on it, a seam of light.
        float edge = vUv.y - (1.0 - burn * 1.06);
        float keep = 1.0 - smoothstep(-0.003, 0.003, edge);
        float seam = burn > 0.0 ? exp(-abs(edge) * 70.0) * (1.0 - smoothstep(0.96, 1.0, burn)) : 0.0;
        c.rgb = c.rgb * keep + glow * seam * 2.4;
        gl_FragColor = vec4(c.rgb, opacity * inside * max(keep, seam));
        #include <colorspace_fragment>
      }
    `,
  });
}

export async function createCorridorScene(o: CorridorSceneOptions): Promise<CorridorScene> {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: "high-performance" });
  try {
    return await build(o, renderer);
  } catch (e) {
    // Half a scene: give the context back and take the canvas away; the stage falls back.
    renderer.forceContextLoss();
    renderer.dispose();
    renderer.domElement.remove();
    throw e;
  }
}

/** Built in pieces with the main thread handed back between them (pause): drawn in one go, the
    hotel's canvases are a 300 ms task that stalls the intro's handwriting. */
async function build(o: CorridorSceneOptions, renderer: THREE.WebGLRenderer): Promise<CorridorScene> {
  const { host, theme, lite, brand } = o;
  // Fewer than before (42k): past ~20k the landing screen reads as static rather than light, and every point is
  // drawn twice (the hotel's pass and the glow pass), additively, so their overdraw is a large share of the frame.
  const N = lite ? 11000 : 22000;

  /* ── Renderer ─────────────────────────────────────────────── */
  // A laptop at most 1.25 (at 1.5 an M1 spends ~12 ms of its 16.7 on the frame; at 1.25 a third less, and
  // through the bloom and the fog the difference is hard to see), a phone 1.5. A GPU that still can't keep
  // up is stepped down (adapt(), below); one we know to be weak starts at 1.
  const gpuName = (() => {
    const gl = renderer.getContext();
    const ext = gl.getExtension("WEBGL_debug_renderer_info");
    return ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : "";
  })();
  const weak = /intel|mali|adreno \d{1,3}\b|powervr|swiftshader|llvmpipe/i.test(gpuName);
  let pr = Math.min(window.devicePixelRatio || 1, weak ? 1 : lite ? 1.5 : 1.25);
  const PR_FLOOR = Math.min(pr, 0.75);
  renderer.setPixelRatio(pr);
  renderer.setClearColor(NIGHT, 1);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false; // only while 304's light is on (draw())
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.92;
  const canvas = renderer.domElement;
  canvas.setAttribute("aria-hidden", "true");
  canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:block;";
  host.appendChild(canvas);

  const scene = new THREE.Scene();
  const fog = new THREE.FogExp2(NIGHT, 0.06);
  scene.fog = fog;
  // The room that metal and lacquer reflect: rendered once, and only the result kept.
  const pmrem = new THREE.PMREMGenerator(renderer);
  const roomEnv = new RoomEnvironment();
  const envRT = pmrem.fromScene(roomEnv, 0.04);
  roomEnv.dispose();
  pmrem.dispose();
  scene.environment = envRT.texture;
  scene.environmentIntensity = 0.08;
  // Near 0.08, not less: a close near plane wastes depth precision, and coplanar fittings shimmer.
  const camera = new THREE.PerspectiveCamera(44, 1, 0.08, 120);
  camera.layers.enableAll();
  const ui = new THREE.Scene(); // the Clavis screens, drawn last

  const backdrop = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      uniforms: {},
      vertexShader: /* glsl */ `varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
      fragmentShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          float d = length((vUv - vec2(0.55, 0.45)) / vec2(0.8, 0.7));
          vec3 c = mix(vec3(22.0, 17.0, 14.0), vec3(9.0, 8.0, 7.0), clamp(d / 0.75, 0.0, 1.0)) / 255.0;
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

  /* ── Materials ────────────────────────────────────────────── */
  const tDoor = T.walnut(11, true);
  await pause();
  const tWain = T.walnut(23);
  await pause();
  const tFabric = T.fabric();
  const tCarpet = T.carpet();
  await pause();
  tCarpet.repeat.set(1, (ZN - ZF) / 4.2);
  const mDoor = new THREE.MeshStandardMaterial({ map: tDoor, roughness: 0.34 });
  const mWain = new THREE.MeshStandardMaterial({ map: tWain, roughness: 0.42 });
  const mFabric = new THREE.MeshStandardMaterial({ map: tFabric, roughness: 0.92 });
  const mCarpet = new THREE.MeshStandardMaterial({ map: tCarpet, roughness: 0.97 });
  const mStone = new THREE.MeshStandardMaterial({ color: 0x17130f, roughness: 0.25 });
  const mCeiling = new THREE.MeshStandardMaterial({ color: 0x0b0908, roughness: 0.95 });
  const mBronze = new THREE.MeshStandardMaterial({ color: 0x8a6a45, metalness: 1, roughness: 0.32 });
  const mBrass = new THREE.MeshStandardMaterial({ color: 0xc9a258, metalness: 1, roughness: 0.24 });
  const mGlass = new THREE.MeshStandardMaterial({ color: 0x060607, roughness: 0.07, metalness: 0.3 });
  const mPane = new THREE.MeshStandardMaterial({ color: 0xa8bccc, transparent: true, opacity: 0.12, roughness: 0.05, metalness: 0.2, depthWrite: false, side: THREE.DoubleSide });
  const mMetal = new THREE.MeshStandardMaterial({ color: 0x3a3c40, metalness: 0.8, roughness: 0.4 });
  const mLinen = new THREE.MeshStandardMaterial({ color: 0xeeeae2, roughness: 0.9 });
  const mSlab = new THREE.MeshStandardMaterial({ color: 0x1a1918, roughness: 0.95 });
  const mats = { walnut: mWain, door: mDoor, fabric: mFabric, bronze: mBronze, brass: mBrass, glass: mPane, metal: mMetal };

  /* ── THE THIRD FLOOR ──────────────────────────────────────── */
  // Its own group, so it is not drawn at all while the camera is in the lobby (and the lobby's, while it is up here).
  const floor3 = new THREE.Group();
  scene.add(floor3);
  const len = ZN - ZF;
  const zMid = (ZN + ZF) / 2;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(HW * 2, len), mStone);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0, zMid);
  const runner = new THREE.Mesh(new THREE.PlaneGeometry(1.86, len), mCarpet);
  runner.rotation.x = -Math.PI / 2;
  runner.position.set(0, 0.006, zMid);
  const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(HW * 2, len), mCeiling);
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.set(0, CH, zMid);
  const slab = new THREE.Mesh(new THREE.BoxGeometry(HW * 2 + WALL_T * 2 + 0.4, 0.39, len + 0.4), mSlab);
  slab.position.set(0, -0.2, zMid);
  floor3.add(floor, runner, ceiling, slab);
  floor.receiveShadow = runner.receiveShadow = true;

  const lower: THREE.BufferGeometry[] = [];
  const upper: THREE.BufferGeometry[] = [];
  const bronze: THREE.BufferGeometry[] = [];
  const brass: THREE.BufferGeometry[] = [];
  const leaves: THREE.BufferGeometry[] = [];
  type Opening = { side: -1 | 1; z: number; w: number; h: number; room: boolean };
  const openings: Opening[] = [...DOORS.map((d) => ({ side: d.side, z: d.z, w: DOOR_W, h: DOOR_H, room: true })), { side: -1, z: LIFT3_Z, w: 1.1, h: 2.4, room: false }];
  for (const side of [-1, 1] as const) {
    const xw = side * (HW + WALL_T / 2);
    const runSeg = (z0: number, z1: number) => {
      const l = z0 - z1;
      if (l <= 0.001) return;
      const zc = (z0 + z1) / 2;
      lower.push(box(WALL_T, WAIN, l, 1.2).translate(xw, WAIN / 2, zc));
      upper.push(box(WALL_T, CH - WAIN, l, 0.9).translate(xw, WAIN + (CH - WAIN) / 2, zc));
      // A brass reveal where the wainscot meets the wall, standing 10 mm proud of it. Each end
      // stops 3 mm short (inside a casing or frame, or clear of the end wall): flush, they flicker.
      brass.push(box(0.012, 0.01, l - 0.006).translate(side * (HW - 0.004), WAIN, zc));
    };
    let z0 = ZN;
    for (const op of openings.filter((x) => x.side === side).sort((a, b) => b.z - a.z)) {
      runSeg(z0, op.z + op.w / 2);
      upper.push(box(WALL_T, CH - op.h, op.w, 0.9).translate(xw, op.h + (CH - op.h) / 2, op.z));
      if (op.room) {
        // Bronze casing round the opening, and its reveals back to the door.
        const fx = side * (HW - 0.012);
        bronze.push(box(0.03, op.h + 0.05, 0.05).translate(fx, (op.h + 0.05) / 2, op.z + op.w / 2 + 0.025));
        bronze.push(box(0.03, op.h + 0.05, 0.05).translate(fx, (op.h + 0.05) / 2, op.z - op.w / 2 - 0.025));
        bronze.push(box(0.03, 0.05, op.w + 0.1).translate(fx, op.h + 0.025, op.z));
        const rx = side * (HW + INSET / 2);
        bronze.push(box(INSET, op.h, 0.01).translate(rx, op.h / 2, op.z + op.w / 2 - 0.005));
        bronze.push(box(INSET, op.h, 0.01).translate(rx, op.h / 2, op.z - op.w / 2 + 0.005));
        bronze.push(box(INSET, 0.01, op.w).translate(rx, op.h - 0.005, op.z));
      }
      z0 = op.z - op.w / 2;
    }
    runSeg(z0, ZF);
  }
  upper.push(box(HW * 2, CH, 0.1, 0.9).translate(0, CH / 2, ZN + 0.05));
  bronze.push(box(0.05, CH, 0.06).translate(0, CH / 2, ZF + 0.04));
  bronze.push(box(HW * 2, 0.05, 0.06).translate(0, 0.95, ZF + 0.04));
  bronze.push(box(HW * 2, 0.06, 0.08).translate(0, CH - 0.03, ZF + 0.04));
  for (const side of [-1, 1]) bronze.push(box(0.06, CH, 0.08).translate(side * (HW - 0.03), CH / 2, ZF + 0.04));
  DOORS.forEach((d, i) => {
    if (i === I304) return;
    leaves.push(box(0.045, DOOR_H - 0.02, DOOR_W - 0.03, 1.1).translate(d.side * (HW + INSET + 0.0225), (DOOR_H - 0.02) / 2, d.z));
  });
  const merged = (gs: THREE.BufferGeometry[], m: THREE.Material) => {
    const mesh = new THREE.Mesh(mergeGeometries(gs), m);
    mesh.castShadow = mesh.receiveShadow = true;
    floor3.add(mesh);
    return mesh;
  };
  merged(lower, mWain);
  merged(upper, mFabric);
  merged(bronze, mBronze);
  merged(brass, mBrass);
  merged(leaves, mDoor);

  /* 304's door, which opens on the light inside. */
  const d304 = DOORS[I304];
  const hinge = new THREE.Group(); // at the near edge of the opening, on the door's corridor face
  hinge.position.set(HW + INSET, 0, d304.z + DOOR_W / 2 - 0.015);
  floor3.add(hinge);
  const leaf304 = new THREE.Mesh(box(0.045, DOOR_H - 0.02, DOOR_W - 0.03, 1.1), mDoor);
  leaf304.position.set(0.0225, (DOOR_H - 0.02) / 2, -(DOOR_W - 0.03) / 2);
  leaf304.castShadow = leaf304.receiveShadow = true;
  hinge.add(leaf304);

  /* Door hardware, plaques, status lights. */
  const hardware: THREE.BufferGeometry[] = [];
  const ringMats: THREE.MeshBasicMaterial[] = [];
  const statusMats: THREE.MeshBasicMaterial[] = [];
  const statusBars: THREE.Mesh[] = [];
  const reader304 = new THREE.Vector3(); // 304's light ring with the door shut: where the key card goes
  const plaqueTex: THREE.Texture[] = [];
  const underMats: THREE.MeshBasicMaterial[] = [];
  const unders: THREE.Mesh[] = [];
  const hw304 = new THREE.Group(); // 304's lock and lever ride on its door
  DOORS.forEach((d, i) => {
    const s = d.side;
    const face = s * (HW + INSET); // the door's corridor face
    const lz = latchZ(d);
    const lever = [
      box(0.012, 0.22, 0.036).translate(face - s * 0.006, 1.02, lz),
      box(0.026, 0.02, 0.022).translate(face - s * 0.019, 1.0, lz),
      box(0.016, 0.018, 0.13).translate(face - s * 0.034, 1.0, lz + 0.06),
    ];
    // The RFID reader: black glass, and a light ring standing clear of it (flush, the two fight).
    const lock = new THREE.Mesh(new RoundedBoxGeometry(0.014, 0.17, 0.064, 2, 0.005), mGlass);
    lock.position.set(face - s * 0.007, 1.3, lz);
    const ringMat = glowMat(LOCK_IDLE);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.017, 0.0024, 6, 28), ringMat);
    ring.rotation.y = Math.PI / 2;
    ring.position.set(face - s * 0.0185, 1.33, lz);
    ring.layers.set(L_GLOW);
    if (i === I304) {
      reader304.copy(ring.position);
      const off = new THREE.Vector3(-(HW + INSET), 0, -(d.z + DOOR_W / 2 - 0.015));
      const m = new THREE.Mesh(mergeGeometries(lever.map((x) => x.translate(off.x, off.y, off.z))), mBrass);
      lock.position.add(off);
      ring.position.add(off);
      hw304.add(m, lock, ring);
    } else {
      hardware.push(...lever);
      floor3.add(lock, ring);
    }
    ringMats.push(ringMat);
    // The plaque, beside the door: smoked acrylic, lit from behind. It stands
    // clear of its frame (flush, they flicker) and stays out of the glow pass,
    // where its fine numerals would shimmer at half size.
    const pt = T.plaque(d.n, brand);
    plaqueTex.push(pt);
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.15, 0.206), new THREE.MeshBasicMaterial({ map: pt, toneMapped: false, fog: true }));
    plate.position.set(s * (HW - 0.011), 1.55, d.z + DOOR_W / 2 + 0.2);
    plate.rotation.y = s > 0 ? -Math.PI / 2 : Math.PI / 2;
    hardware.push(box(0.008, 0.226, 0.17).translate(s * (HW - 0.002), 1.55, d.z + DOOR_W / 2 + 0.2));
    floor3.add(plate);
    // The room's state, lit over the door and seen the length of the corridor.
    const sm = glowMat(STATUS_COL[d.status]);
    const bar = new THREE.Mesh(new RoundedBoxGeometry(0.16, 0.026, 0.05, 2, 0.01), sm);
    bar.position.set(s * (HW - 0.08), DOOR_H + 0.17, lz);
    bar.layers.set(L_GLOW);
    hardware.push(box(0.02, 0.05, 0.06).translate(s * (HW - 0.008), DOOR_H + 0.17, lz));
    floor3.add(bar);
    statusMats.push(sm);
    statusBars.push(bar);
    // Light under the door of a lit room.
    const um = glowMat(DOOR_LIGHT.clone().multiplyScalar(0.7));
    const under = new THREE.Mesh(new THREE.PlaneGeometry(0.05, DOOR_W - 0.08), um);
    under.rotation.x = -Math.PI / 2;
    under.position.set(s * (HW + INSET - 0.012), 0.004, d.z);
    under.layers.set(L_GLOW);
    under.visible = d.status === "occupied";
    floor3.add(under);
    underMats.push(um);
    unders.push(under);
  });
  hinge.add(hw304);
  merged(hardware, mBrass);

  /* Light fittings: the cove runs, downlights, sconces. */
  const fittings: Fitting[] = [];
  // Where each one's light is, for the night audit: lines along the coves and the sconces' glass, a point per downlight.
  const nightLights: Anchor[] = [];
  const nightCol = WARM.clone().multiplyScalar(1.5);
  const RUN = 2.4;
  const runs = Math.ceil(len / RUN);
  for (const side of [-1, 1]) {
    for (let i = 0; i < runs; i++) {
      const z0 = ZN - i * RUN;
      const l = Math.min(RUN, z0 - ZF) - 0.04;
      const m = glowMat(WARM);
      const strip = new THREE.Mesh(new THREE.PlaneGeometry(0.036, l), m);
      strip.rotation.x = Math.PI / 2;
      strip.position.set(side * (HW - 0.11), CH - 0.006, z0 - l / 2 - 0.02);
      strip.layers.set(L_GLOW);
      floor3.add(strip);
      fittings.push({ z: z0 - l / 2, mat: m, base: WARM.clone().multiplyScalar(1.6), area: "corridor" });
      nightLights.push({ p: strip.position.clone().setZ(z0 - 0.02), q: strip.position.clone().setZ(z0 - 0.02 - l), c: nightCol, w: l });
    }
  }
  const tPool = T.pool();
  for (let z = 1.2; z > ZF + 0.8; z -= 2.4) {
    const m = glowMat(WARM);
    const dl = new THREE.Mesh(new THREE.CircleGeometry(0.045, 20), m);
    dl.rotation.x = Math.PI / 2;
    dl.position.set(0, CH - 0.006, z);
    dl.layers.set(L_GLOW);
    const pm = airMat(tPool, 0);
    const pl = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.7), pm);
    pl.rotation.x = -Math.PI / 2;
    pl.position.set(0, 0.016, z);
    pl.layers.set(L_AIR);
    floor3.add(dl, pl);
    fittings.push({ z, mat: m, base: WARM.clone().multiplyScalar(2.2), air: pm, airBase: 0.3, area: "corridor" });
    nightLights.push({ p: dl.position.clone(), c: nightCol, w: 0.5 });
  }
  const tWash = T.wash();
  const sconceZ: [number, number][] = [
    [-1, -2.8],
    [-1, -6.4],
    [-1, -10.0],
    [-1, -13.6],
    [1, -0.9],
    [1, -4.4],
    [1, -8.0],
    [1, -11.6],
    [1, 2.4],
  ];
  for (const [side, z] of sconceZ) {
    const plate = new THREE.Mesh(box(0.03, 0.4, 0.07), mBronze);
    plate.position.set(side * (HW - 0.015), 1.75, z);
    const m = glowMat(WARM);
    const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.027, 0.027, 0.27, 16), m);
    glass.position.set(side * (HW - 0.06), 1.75, z);
    glass.layers.set(L_GLOW);
    const wm = airMat(tWash, 0);
    const washPlane = new THREE.Mesh(new THREE.PlaneGeometry(0.85, 1.9), wm);
    washPlane.position.set(side * (HW - 0.008), 1.75, z);
    washPlane.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2;
    washPlane.layers.set(L_AIR);
    floor3.add(plate, glass, washPlane);
    fittings.push({ z, mat: m, base: WARM.clone().multiplyScalar(1.8), air: wm, airBase: 0.42, area: "corridor" });
    nightLights.push({ p: glass.position.clone().setY(1.63), q: glass.position.clone().setY(1.87), c: nightCol, w: 0.5 });
  }

  /* The window: the city at night, and at dawn. */
  await pause();
  const nightCity = T.city(false);
  const dawnCity = T.city(true);
  await pause();
  const win = new THREE.Mesh(new THREE.PlaneGeometry(HW * 2 - 0.06, CH - 0.06), new THREE.MeshBasicMaterial({ map: nightCity, toneMapped: false, fog: false }));
  win.position.set(0, CH / 2, ZF + 0.012);
  win.layers.set(L_GLOW);
  const dawnMat = new THREE.MeshBasicMaterial({ map: dawnCity, toneMapped: false, fog: false, transparent: true, opacity: 0, depthWrite: false });
  const dawnWin = new THREE.Mesh(new THREE.PlaneGeometry(HW * 2 - 0.06, CH - 0.06), dawnMat);
  dawnWin.position.set(0, CH / 2, ZF + 0.03);
  dawnWin.layers.set(L_GLOW);
  floor3.add(win, dawnWin);

  /* The third floor's lift. */
  const lift3 = buildLift(floor3, { x: -HW, z: LIFT3_Z, y: 0, wall: WALL_T }, mats);
  lift3.setFloor("3"); // set dressing now: nobody rides it, and its doors stay shut

  /* ── The rest of the third floor: 304's room, the props ─────── */
  const room304 = new THREE.Group();
  floor3.add(room304);
  const insideMat = glowMat(DOOR_LIGHT);
  insideMat.map = T.roomLight();
  const inside = new THREE.Mesh(new THREE.PlaneGeometry(3.0, CH), insideMat);
  inside.position.set(HW + 1.1, CH / 2, d304.z);
  inside.rotation.y = -Math.PI / 2;
  inside.layers.set(L_GLOW);
  const roomShell = new THREE.Mesh(new THREE.BoxGeometry(1.2, CH, 3.0), new THREE.MeshStandardMaterial({ color: 0x2a1c10, roughness: 0.9, side: THREE.BackSide }));
  roomShell.position.set(HW + WALL_T + 0.55, CH / 2, d304.z);
  // Drawn from within, and never in the way of light (L_SEE): drawn black from outside, its near face would fill the doorway.
  roomShell.layers.set(L_SEE);
  room304.add(inside, roomShell);
  const spill = new THREE.SpotLight(0xffaa55, 0, 9, 0.78, 0.55, 1.4);
  spill.position.set(HW + 0.9, 2.0, d304.z);
  spill.target.position.set(-HW, 0.1, d304.z + 0.4);
  spill.castShadow = true;
  spill.shadow.mapSize.set(lite ? 512 : 1024, lite ? 512 : 1024);
  spill.shadow.bias = -0.0004;
  spill.shadow.normalBias = 0.02;
  floor3.add(spill, spill.target);
  const wedgeMat = airMat(T.wedge(), 0);
  const wedge = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 2.0), wedgeMat);
  wedge.rotation.set(-Math.PI / 2, 0, -Math.PI / 2);
  wedge.position.set(HW - 1.0, 0.02, d304.z + 0.12);
  wedge.layers.set(L_AIR);
  floor3.add(wedge);

  // Housekeeping's trolley, with the phone they work from.
  const trolley = new THREE.Group();
  trolley.position.set(-0.78, 0, -7.25);
  floor3.add(trolley);
  const tg: THREE.BufferGeometry[] = [];
  tg.push(box(0.46, 0.035, 0.95).translate(0, 0.16, 0), box(0.46, 0.035, 0.95).translate(0, 0.62, 0), box(0.46, 0.035, 0.95).translate(0, 0.98, 0));
  for (const sx of [-0.21, 0.21]) for (const sz of [-0.45, 0.45]) tg.push(box(0.025, 1.0, 0.025).translate(sx, 0.5, sz));
  const trolleyFrame = new THREE.Mesh(mergeGeometries(tg), mMetal);
  const linen = new THREE.Mesh(
    mergeGeometries([box(0.36, 0.2, 0.32).translate(0, 0.28, -0.24), box(0.36, 0.16, 0.32).translate(0, 0.26, 0.2), box(0.36, 0.22, 0.4).translate(0, 0.74, 0)]),
    mLinen,
  );
  const phoneBody = new THREE.Mesh(new RoundedBoxGeometry(0.075, 0.008, 0.15, 2, 0.006), mGlass);
  phoneBody.position.set(0.04, 1.002, 0.28);
  phoneBody.rotation.y = 0.3;
  const phoneMat = glowMat(new THREE.Color(0x0c1a14));
  const phoneScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.066, 0.138), phoneMat);
  phoneScreen.rotation.set(-Math.PI / 2, 0, 0.3);
  phoneScreen.position.set(0.04, 1.009, 0.28);
  phoneScreen.layers.set(L_GLOW);
  trolley.add(trolleyFrame, linen, phoneBody, phoneScreen);
  trolley.traverse((c) => {
    if ((c as THREE.Mesh).isMesh && c !== phoneScreen) c.castShadow = c.receiveShadow = true;
  });
  const phoneWorld = new THREE.Vector3();
  const pulseMat = glowMat(AMBER);
  const pulse = new THREE.Mesh(new THREE.SphereGeometry(0.035, 16, 12), pulseMat);
  pulse.layers.set(L_GLOW);
  pulse.visible = false;
  floor3.add(pulse);

  // Room service at 302: a tray on its stand, under a cloche.
  const tray = new THREE.Group();
  tray.position.set(0.74, 0, DOORS[I302].z + 0.62);
  floor3.add(tray);
  const legs = new THREE.Mesh(
    mergeGeometries([
      box(0.02, 0.66, 0.02).rotateX(0.42).translate(0, 0.31, 0.0),
      box(0.02, 0.66, 0.02).rotateX(-0.42).translate(0, 0.31, 0.0),
      box(0.02, 0.66, 0.02).rotateX(0.42).translate(0.28, 0.31, 0.0),
      box(0.02, 0.66, 0.02).rotateX(-0.42).translate(0.28, 0.31, 0.0),
    ]),
    mBronze,
  );
  legs.position.x = -0.14;
  const board = new THREE.Mesh(box(0.42, 0.025, 0.56, 0.5), mWain);
  board.position.y = 0.625;
  const domePts: THREE.Vector2[] = [];
  for (let i = 0; i <= 20; i++) {
    const t = i / 20;
    domePts.push(new THREE.Vector2(Math.max(0.0001, Math.cos(t * Math.PI * 0.5) * 0.15), Math.sin(t * Math.PI * 0.5) * 0.11));
  }
  const cloche = new THREE.Mesh(new THREE.LatheGeometry(domePts, 40), new THREE.MeshStandardMaterial({ color: 0xe8e6e1, metalness: 1, roughness: 0.12 }));
  cloche.position.set(0, 0.64, -0.06);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.014, 12, 10), mBrass);
  knob.position.set(0, 0.758, -0.06);
  const napkin = new THREE.Mesh(box(0.12, 0.012, 0.2), mLinen);
  napkin.position.set(-0.12, 0.643, 0.17);
  tray.add(legs, board, cloche, knob, napkin);
  tray.traverse((c) => {
    if ((c as THREE.Mesh).isMesh) c.castShadow = c.receiveShadow = true;
  });

  // The guest's key card, the hotel's own.
  const cardMat = new THREE.MeshStandardMaterial({ map: T.keyCard(brand), roughness: 0.42 });
  const card = new THREE.Mesh(new RoundedBoxGeometry(0.0856, 0.054, 0.0012, 2, 0.0006), [mGlass, mGlass, mGlass, mGlass, cardMat, mGlass]);
  card.visible = false;
  card.scale.setScalar(1.5); // a touch larger than life, so it reads from across the corridor
  floor3.add(card);

  /* ── THE LOBBY, on the ground floor ───────────────────────── */
  const lobbySet = new THREE.Group();
  scene.add(lobbySet);
  const lobby = await buildLobby(lobbySet, mats, { night: nightCity, dawn: dawnCity, wash: tWash }, brand);
  lobby.lift.setFloor("L");
  await pause();
  fittings.push(...lobby.fittings);

  /* Dust in the light: one cloud, moved to whichever set the camera is in. */
  const DUST = lite ? 160 : 380;
  const dPos = new Float32Array(DUST * 3);
  const dSeed = new Float32Array(DUST);
  for (let i = 0; i < DUST; i++) {
    dPos[i * 3] = (Math.random() - 0.5) * 2.2;
    dPos[i * 3 + 1] = 0.3 + Math.random() * 2.2;
    dPos[i * 3 + 2] = 2 - Math.random() * 16;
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
        vec3 p = position + vec3(sin(time * 0.13 + seed * 6.28) * 0.12, sin(time * 0.09 + seed * 3.1) * 0.1, cos(time * 0.11 + seed * 5.0) * 0.12);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = (2.0 + seed * 3.0) * scale / -mv.z;
        vA = 0.3 + 0.7 * fract(seed * 7.13);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D map; uniform float level; varying float vA;
      void main() { vec4 c = texture2D(map, gl_PointCoord); gl_FragColor = vec4(c.rgb, c.a * vA * level * 0.6); }
    `,
  });
  const dustPts = new THREE.Points(dGeo, dustMat);
  dustPts.layers.set(L_GLOW);
  dustPts.frustumCulled = false;
  scene.add(dustPts);

  /* ── Lights: one pool that follows the camera between the sets ─ */
  // Four lights, on every device: each one more is paid by every lit pixel of every material.
  const corridorSpots = [3.6, -2.4, -8.0, -12.8].map((z) => new THREE.Vector3(0, CH - 0.35, z));
  const pool = corridorSpots.map(() => {
    const l = new THREE.PointLight(0xffd2a1, 0, 7.5, 1.6);
    scene.add(l);
    return l;
  });
  const hemi = new THREE.HemisphereLight(0x323848, 0x150f0b, 0.12);
  const moon = new THREE.DirectionalLight(0x8fa6ff, 0.18);
  moon.position.set(0, 4, ZF - 6);
  moon.target.position.set(0, 0, 0);
  const dawnLight = new THREE.DirectionalLight(0xffd2a8, 0);
  scene.add(hemi, moon, moon.target, dawnLight, dawnLight.target);
  // Every render sees the same lights (three.js gathers lights by layer). Otherwise the glow pass, which would
  // see none, changes the light state twice a frame, and every lit material re-selects its program.
  for (const l of [...pool, spill, hemi, moon, dawnLight]) l.layers.enableAll();

  /* ── Light → screen ───────────────────────────────────────── */
  const ink = createInk(N);
  ink.points.layers.set(L_GLOW);
  scene.add(ink.points);
  const glow = col(theme.accent);
  ink.uniforms.uGlow.value.copy(glow);

  /* The Clavis screens (drawn last, true to the app; loaded at the end of the build). */
  const shots: Record<string, THREE.Texture> = {};
  await pause();
  const chatTex = T.chatScreen();
  const screenMat = screenMaterial(glow);
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), screenMat);
  screen.frustumCulled = false;
  screen.visible = false;
  ui.add(screen);
  const wordTex = T.wordmark(brand);
  const wordMat = new THREE.MeshBasicMaterial({ map: wordTex, transparent: true, opacity: 0, depthTest: false, depthWrite: false, toneMapped: false });
  const word = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), wordMat);
  word.frustumCulled = false;
  word.visible = false;
  ui.add(word);

  /* The flare between places (story.ts UP, DOWN): light that opens out of a
     point until it fills the frame, so the shot can change inside it. Over
     everything, and one quad for a moment: next to nothing to draw. */
  const flareMat = new THREE.ShaderMaterial({
    transparent: true,
    depthTest: false,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uI: { value: 0 }, uC: { value: new THREE.Vector2(0.5, 0.5) }, uAspect: { value: 1 }, uColor: { value: new THREE.Color() } },
    vertexShader: /* glsl */ `varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform float uI; uniform vec2 uC; uniform float uAspect; uniform vec3 uColor; varying vec2 vUv;
      void main() {
        vec2 d = (vUv - uC) * vec2(uAspect, 1.0);
        // A core that opens out as the light grows, a lens's streak through it, and near the peak a wash over the frame.
        float core = exp(-dot(d, d) / (0.002 + 0.25 * uI * uI));
        float streak = exp(-abs(d.y) * 28.0) * exp(-abs(d.x) * 1.3);
        float wash = smoothstep(0.55, 1.0, uI);
        gl_FragColor = vec4(uColor * (core * uI * 1.9 + streak * uI * 0.9 + wash * 1.2), 1.0);
      }
    `,
  });
  const flare = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), flareMat);
  flare.frustumCulled = false;
  flare.renderOrder = 50;
  flare.visible = false;
  ui.add(flare);
  const FLARE_UP = new THREE.Color(1, 0.78, 0.5);
  const FLARE_DAWN = new THREE.Color(1, 0.9, 0.74);

  // The monitor's place, for the dive at dawn.
  scene.updateMatrixWorld(true);
  const monPos = new THREE.Vector3();
  const monQ = new THREE.Quaternion();
  lobby.monitor.getWorldPosition(monPos);
  lobby.monitor.getWorldQuaternion(monQ);
  const monN = new THREE.Vector3(0, 0, 1).applyQuaternion(monQ);
  const monShot = (d: number): Shot => {
    const p = monPos.clone().addScaledVector(monN, d);
    return { pos: [p.x, p.y + 0.02, p.z], tgt: [monPos.x, monPos.y, monPos.z], fov: 40 };
  };
  const KEYS_WIDE = keyframes(false, monShot(1.1));
  const KEYS_TALL = keyframes(true, monShot(2.0));

  /* What turns into what. */
  const keyNearFirst = (_x: number, _y: number, z: number) => -z;
  const keyTopFirst = (_x: number, y: number) => -y;
  type Beat = { beat: readonly [number, number]; shot: string | null; aspect: number; make: () => InkSpec; spec: InkSpec | null; spread: number; delay?: number; start?: number };
  const statusAfterWave = (i: number): T.Status => (i === I304 ? "occupied" : DOORS[i].n === "303" || DOORS[i].n === "306" ? "ready" : DOORS[i].status);
  const BEATS_INK: Record<"desk" | "rooms" | "request" | "service" | "audit", Beat> = {
    desk: {
      beat: BEATS.desk,
      shot: "compliance",
      aspect: 1.6,
      spread: 0.3,
      delay: DESK_DELAY,
      // Every point leaves one small page: dimmer as it leaves, or the passport burns white.
      start: 0.14,
      spec: null,
      make: () => {
        // The passport's printed data, read off the page by the scanner's light.
        const smp = sampleUV(lobby.passportTex.image as HTMLCanvasElement, N, (r, g, b) => (r + g + b) / 3 < 130, 41, 256);
        const start = new Float32Array(N * 3);
        const color = new Float32Array(N * 3);
        const m = lobby.passport.matrixWorld;
        const v = new THREE.Vector3();
        for (let k = 0; k < N; k++) {
          v.set((smp.uv[k * 2] - 0.5) * 0.125, (smp.uv[k * 2 + 1] - 0.5) * 0.088, 0.002).applyMatrix4(m);
          start[k * 3] = v.x;
          start[k * 3 + 1] = v.y;
          start[k * 3 + 2] = v.z;
          color[k * 3] = SCAN.r;
          color[k * 3 + 1] = SCAN.g;
          color[k * 3 + 2] = SCAN.b;
        }
        return pair(start, color, gridUV(N, 1.6), { key: (x) => x });
      },
    },
    rooms: {
      beat: BEATS.rooms,
      shot: "housekeeping",
      aspect: 1.6,
      spread: 0.5,
      spec: null,
      make: () => {
        const a: Anchor[] = statusBars.map((b, i) => ({ p: b.position.clone(), c: STATUS_COL[statusAfterWave(i)].clone().multiplyScalar(1.4) }));
        const s = around(a, N, [0.05, 0.025, 0.07], 22);
        return pair(s.start, s.color, gridUV(N, 1.6), { key: keyNearFirst });
      },
    },
    request: {
      beat: BEATS.request,
      shot: null, // the guest's conversation (drawn: WhatsApp is next)
      aspect: 720 / 1480,
      spread: 0.35,
      spec: null,
      make: () => {
        const d = DOORS[I307];
        const a: Anchor[] = [
          { p: statusBars[I307].position.clone(), c: AMBER.clone().multiplyScalar(1.4), w: 2 },
          { p: new THREE.Vector3(d.side * (HW - 0.011), 1.55, d.z + DOOR_W / 2 + 0.2), c: new THREE.Color(1, 0.95, 0.88), w: 1 },
        ];
        const s = around(a, N, [0.05, 0.08, 0.08], 23);
        return pair(s.start, s.color, gridUV(N, 720 / 1480), { key: keyTopFirst });
      },
    },
    service: {
      beat: BEATS.service,
      shot: "fnb",
      aspect: 1.6,
      spread: 0.4,
      spec: null,
      make: () => {
        // Over the cloche as it stands once the tray has arrived (full size, on the floor), whatever the scroll is doing now.
        const arrived = new THREE.Matrix4().compose(new THREE.Vector3(tray.position.x, 0, tray.position.z), tray.quaternion, new THREE.Vector3(1, 1, 1));
        const c = cloche.position.clone().applyMatrix4(arrived);
        c.y += 0.06;
        const s = around([{ p: c, c: new THREE.Color(1, 0.9, 0.72) }], N, [0.1, 0.05, 0.1], 24);
        return pair(s.start, s.color, gridUV(N, 1.6), { key: keyTopFirst });
      },
    },
    audit: {
      beat: BEATS.audit,
      shot: "statistics",
      aspect: 1.6,
      spread: 0.5,
      spec: null,
      make: () => {
        // The corridor's own lights, giving up their light as they dim for the night. Only those ahead of
        // the camera: the ones over its head would leave from behind it.
        const s = around(nightLights.filter((a) => a.p.z < -0.8), N, [0.02, 0.015, 0.02], 25);
        return pair(s.start, s.color, gridUV(N, 1.6), { key: keyNearFirst });
      },
    },
  };
  const specOf = (b: Beat) => (b.spec ??= b.make());
  // Dawn: the monitor's own pixels, lifting off its screen, write the wordmark.
  let finSpec: InkSpec | null = null;
  let wordEnds: { uv: Float32Array; color: Float32Array } | null = null;
  const finaleSpec = (): InkSpec | null => {
    if (finSpec) return finSpec;
    const dash = shots.dashboard;
    if (!dash) return null;
    const smp = sampleUV(dash.image as HTMLImageElement, N, () => true, 51, 256);
    const start = new Float32Array(N * 3);
    const m = lobby.monitor.matrixWorld;
    const v = new THREE.Vector3();
    for (let k = 0; k < N; k++) {
      v.set((smp.uv[k * 2] - 0.5) * 0.6, (smp.uv[k * 2 + 1] - 0.5) * 0.375, 0.003).applyMatrix4(m);
      start[k * 3] = v.x;
      start[k * 3 + 1] = v.y;
      start[k * 3 + 2] = v.z;
    }
    wordEnds ??= sampleUV(wordTex.image as HTMLCanvasElement, N, (_r, _g, _b, a) => a > 140, 6, 512);
    finSpec = pair(start, smp.color, wordEnds.uv, { key: (x) => x, sortEnd: true, order: "cols", seed: 17 });
    return finSpec;
  };

  /* Up: the check-in's light. Leaving, it is Form C's own pixels, from where
     the screen stood at the desk (worked out for this frame's size, and again
     if it changes). Arriving, it is a cluster under the corridor's ceiling,
     ahead of 304, that comes down onto the front of 304's status light in the
     occupied colour. */
  const refCam = new THREE.PerspectiveCamera(44, 1, 0.08, 120);
  const riseP = new THREE.Vector3();
  const riseQ = new THREE.Quaternion();
  let rise: { key: string; spec: InkSpec } | null = null;
  const riseSpec = (): InkSpec | null => {
    const tex = shots.compliance;
    if (!tex) return null;
    const key = `${w}x${h}/${safeLeft}`;
    if (rise?.key === key) return rise.spec;
    aim(camAt(UP.dissolve[0], portrait() ? KEYS_TALL : KEYS_WIDE), refCam, null);
    const [sw, sh] = present(1.6, riseP, riseQ, refCam);
    const m = new THREE.Matrix4().compose(riseP, riseQ, one);
    const smp = sampleUV(tex.image as HTMLImageElement, N, () => true, 61, 256);
    const start = new Float32Array(N * 3);
    const v = new THREE.Vector3();
    for (let k = 0; k < N; k++) {
      v.set((smp.uv[k * 2] - 0.5) * sw, (smp.uv[k * 2 + 1] - 0.5) * sh, 0.002).applyMatrix4(m);
      start[k * 3] = v.x;
      start[k * 3 + 1] = v.y;
      start[k * 3 + 2] = v.z;
    }
    // Its pixels, warmed toward the light they are becoming, so they leave as embers rather than static.
    const color = smp.color;
    for (let k = 0; k < N; k++) {
      color[k * 3] = lerp(color[k * 3], glow.r, 0.4);
      color[k * 3 + 1] = lerp(color[k * 3 + 1], glow.g, 0.4);
      color[k * 3 + 2] = lerp(color[k * 3 + 2], glow.b, 0.4);
    }
    // The top of the screen goes first, as the burn does.
    rise = { key, spec: pair(start, color, gridUV(N, 1), { key: (_x, y) => -y, seed: 31 }) };
    return rise.spec;
  };
  let fall: InkSpec | null = null;
  const fallSpec = (): InkSpec => {
    if (fall) return fall;
    const s = around([{ p: FALL_FROM.clone(), c: glow.clone().multiplyScalar(1.4) }], N, [0.12, 0.05, 0.12], 32);
    fall = pair(s.start, s.color, gridUV(N, 0.16 / 0.026), { key: (x, _y, z) => z - x, seed: 33 });
    return fall;
  };
  const bar = statusBars[I304].position;
  const bar304 = new THREE.Matrix4().makeTranslation(bar.x, bar.y, bar.z + 0.026);
  const occ = parseInt(T.STATUS.occupied.slice(1), 16);
  const occupiedTex = new THREE.DataTexture(new Uint8Array([(occ >> 16) & 255, (occ >> 8) & 255, occ & 255, 255]), 1, 1);
  occupiedTex.colorSpace = THREE.SRGBColorSpace;
  occupiedTex.needsUpdate = true;

  const wire = new THREE.MeshBasicMaterial({ color: col(theme.schemLit), wireframe: true });

  /* ── Glow: the lights alone, bloomed, added over the hotel ─── */
  const glowRT = new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType });
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), lite ? 0.85 : 1.0, 0.6, 0.1);
  // Its last step blends the bloom back into glowRT, which nothing reads: the add pass samples the bloom itself.
  bloom.blendMaterial.visible = false;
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

  /* The glow pass draws the lights a second time, into a linear buffer. A
     material drawn to two colour spaces in one frame makes three.js re-select
     its program twice a frame (CPU and garbage on every frame), so the glow
     pass draws twins instead: the same colour, maps and uniforms, compiled
     once for the buffer. Gathered from the scene itself, so the floor copies
     for the drop, which share their materials, get them too. */
  type Drawn = THREE.Mesh | THREE.Points;
  const twinOf = new Map<THREE.Material, THREE.Material>();
  const twinFor = (m: THREE.Material): THREE.Material => {
    let t = twinOf.get(m);
    if (!t) {
      if (m instanceof THREE.ShaderMaterial) {
        const sm = m.clone();
        sm.uniforms = m.uniforms;
        t = sm;
      } else {
        t = m.clone();
        const c = (m as THREE.MeshBasicMaterial).color;
        if (c) (t as THREE.MeshBasicMaterial).color = c;
      }
      twinOf.set(m, t);
    }
    return t;
  };
  let glowSet: { ob: Drawn; mat: THREE.Material }[] | null = null;
  function useTwins(on: boolean) {
    if (!glowSet) {
      glowSet = [];
      scene.traverse((o) => {
        const ob = o as Drawn;
        if (((ob as THREE.Mesh).isMesh || (ob as THREE.Points).isPoints) && ob.layers.isEnabled(L_GLOW) && !Array.isArray(ob.material)) glowSet!.push({ ob, mat: ob.material as THREE.Material });
      });
    }
    for (const g of glowSet) {
      if (!on) {
        g.ob.material = g.mat;
        continue;
      }
      g.mat = g.ob.material as THREE.Material;
      const t = twinFor(g.mat) as THREE.MeshBasicMaterial;
      const m = g.mat as THREE.MeshBasicMaterial;
      t.opacity = m.opacity;
      t.visible = m.visible;
      if (t.map !== m.map) {
        if (!t.map !== !m.map) t.needsUpdate = true;
        t.map = m.map;
      }
      g.ob.material = t;
    }
  }

  /* ── State ────────────────────────────────────────────────── */
  let progress = 0; // what is shown: it follows `target` (the scroll) with a little weight
  let target = 0;
  let lastFrame = 0; // when the last frame was drawn while the loop ran (0: it was asleep)
  let xray = false;
  let raf = 0;
  let first = true;
  let w = 1;
  let h = 1;
  let lightsAt: number | null = null; // when the first light comes on
  let lightsInstant = false;
  let opening = o.opening;
  let openAt: number | null = null;
  let openedSent = false;
  let safeLeft = 0; // where the caption column ends, px from the left (setSafeLeft)
  let disposed = false;
  let lost = false; // the GPU took the context back: nothing more is drawn
  let amb = 0; // the ambient clock (s)
  let ambLast = performance.now();
  let lastInput = performance.now(); // when the visitor last scrolled, or anything else asked for a frame
  let ambientTimer = 0;
  const preP = new THREE.Vector3();
  const preQ = new THREE.Quaternion();
  const YAW = -0.12; // each screen turned a touch, its right edge toward the camera
  const yaw = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), YAW);
  const YUP = new THREE.Vector3(0, 1, 0);
  const tmpP = new THREE.Vector3();
  const tmpC = new THREE.Color();
  const one = new THREE.Vector3(1, 1, 1);
  const mB = new THREE.Matrix4();
  const shake = new THREE.Vector3();
  const tgtV = new THREE.Vector3();

  const portrait = () => w / h < 0.85;
  /** How far right of centre a wide frame's axis sits, in frame widths: the captions own the left. */
  const SHIFT = 0.13;

  /** How lit a fitting is: each set's lights run from its near end, each with an LED driver's stutter. */
  function lit(now: number, z: number, area: "corridor" | "lobby"): number {
    if (lightsAt === null) return 0;
    if (lightsInstant) return 1;
    const order = area === "lobby" ? (LZ0 - z) / (LZ0 - LZ1) : (ZN - z) / len;
    const t = (now - lightsAt - order * CASCADE) / 1000;
    if (t <= 0) return 0;
    if (t >= STUTTER[STUTTER.length - 1][0]) return 1;
    for (let i = 1; i < STUTTER.length; i++) if (t <= STUTTER[i][0]) return lerp(STUTTER[i - 1][1], STUTTER[i][1], (t - STUTTER[i - 1][0]) / (STUTTER[i][0] - STUTTER[i - 1][0]));
    return 1;
  }

  function openT(now: number): number {
    if (!opening) return 1;
    if (openAt === null) return 0;
    return clamp((now - openAt - OPEN_HOLD) / OPEN_MOVE);
  }

  function aim(s: Shot, cam = camera, jitter: THREE.Vector3 | null = shake) {
    cam.position.set(s.pos[0], s.pos[1], s.pos[2]);
    cam.fov = s.fov;
    cam.aspect = w / h;
    cam.lookAt(tgtV.set(s.tgt[0], s.tgt[1], s.tgt[2]));
    if (jitter) cam.position.add(jitter);
    // The captions own the left of a wide frame and the top of a tall one.
    if (portrait()) cam.setViewOffset(w, h, 0, -0.12 * h, w, h);
    else cam.setViewOffset(w, h, -SHIFT * w, 0, w, h);
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
  }

  /** Where a screen is shown: in front of the camera, sized to the frame, and on a wide one clear of the captions. */
  function present(aspect: number, out: THREE.Vector3, q: THREE.Quaternion, cam = camera): [number, number] {
    const d = 1.6;
    const tall = portrait();
    const vf = THREE.MathUtils.degToRad(cam.fov);
    const halfH = d * Math.tan(vf / 2);
    const halfW = halfH * cam.aspect;
    let sw = 2 * halfW * (tall ? 0.9 : 0.6);
    let sh = sw / aspect;
    const maxH = 2 * halfH * (tall ? 0.5 : 0.72);
    if (sh > maxH) {
      sh = maxH;
      sw = sh * aspect;
    }
    let x = 0;
    if (!tall && safeLeft > 0) {
      [x, sw] = clearOfCaptions(sw, d, vf);
      sh = sw / aspect;
    }
    out.set(x, tall ? -halfH * 0.08 : 0, -d).applyMatrix4(cam.matrixWorld);
    q.copy(cam.quaternion).multiply(yaw);
    return [sw, sh];
  }

  /**
   * A wide frame's screen, `sw` across at distance `d`, kept 32px clear of
   * the caption column and 40px in from the frame's right edge: moved right,
   * and made smaller (same shape) only if it must be. Each edge is measured
   * where it really is, since the screen is turned (YAW). Returns its centre
   * across, in camera space, and its width.
   */
  function clearOfCaptions(sw: number, d: number, vf: number): [number, number] {
    const f = h / 2 / Math.tan(vf / 2); // px per unit of across ÷ depth
    const ax = (0.5 + SHIFT) * w; // where the camera's axis lands
    const lo = (safeLeft + 32 - ax) / f;
    const hi = (w - 40 - ax) / f;
    const c = Math.cos(YAW);
    const s = -Math.sin(YAW); // how much nearer the right edge is, per unit across
    let a = sw / 2;
    // Each edge's slope from the camera (across ÷ depth), for a screen centred at cx.
    const left = (cx: number) => (cx - a * c) / (d + a * s);
    const right = (cx: number) => (cx + a * c) / (d - a * s);
    let x = 0;
    if (left(x) < lo) x = lo * (d + a * s) + a * c;
    if (right(x) > hi) x = hi * (d - a * s) - a * c;
    if (left(x) < lo) {
      // Too wide for the room between them: as large as fits.
      a = Math.max(a * 0.25, ((hi - lo) * d) / (2 * c + (lo + hi) * s));
      x = lo * (d + a * s) + a * c;
    }
    return [x, 2 * a];
  }

  /**
   * Just below the frame's bottom edge, `depth` of the way from the camera to
   * `at`, a little right of it on screen: where the key card comes from and
   * goes back to, so it never appears or vanishes in view. Read off the
   * projection, so it holds for either framing and its view offset.
   */
  function belowFrame(out: THREE.Vector3, at: THREE.Vector3, depth: number) {
    const e = camera.projectionMatrix.elements;
    const v = out.copy(at).applyMatrix4(camera.matrixWorldInverse);
    const d = -v.z * depth;
    // 0.12 m under the edge clears the card's own half-diagonal (0.076 m at its size) at any turn.
    return out.set(d * (v.x / -v.z + 0.2 / e[0]), (d * (e[9] - 1)) / e[5] - 0.12, -d).applyMatrix4(camera.matrixWorld);
  }

  /** Where the wordmark forms: in front of the desk's monitor. */
  function wordSlot() {
    const tall = portrait();
    const d = tall ? 1.3 : 0.72;
    const vf = THREE.MathUtils.degToRad(camera.fov);
    const halfH = d * Math.tan(vf / 2);
    const halfW = halfH * camera.aspect;
    const ww = 2 * halfW * (tall ? 0.8 : 0.4);
    return { x: 0, y: tall ? 0 : halfH * 0.04, d, ww, wh: ww * (560 / 2048) };
  }

  type Look = { start: number; mid: number; land: number; rest: number; landGlow: number; lift: number; spread: number; frac: number };
  const LOOK: Look = { start: 0.35, mid: 0.4, land: 0.75, rest: 1.25, landGlow: 0.2, lift: 0.25, spread: 0.4, frac: 1 };
  const look: Look = { ...LOOK };
  /** Point the light at a beat: from where it starts to a target plane, at a progress. */
  function drive(spec: InkSpec, dst: THREE.Matrix4, dstSize: [number, number], tex: THREE.Texture | null, prog: number, opacity: number, l: Look) {
    ink.use(spec);
    const u = ink.uniforms;
    u.uDst.value.copy(dst);
    u.uDstSize.value.set(dstSize[0], dstSize[1]);
    u.uTex.value = tex;
    u.uHasTex.value = tex ? 1 : 0;
    u.uProg.value = prog;
    u.uOpacity.value = opacity;
    u.uStart.value = l.start;
    u.uMid.value = l.mid;
    u.uLand.value = l.land;
    u.uRest.value = l.rest;
    u.uLandGlow.value = l.landGlow;
    u.uLift.value = l.lift;
    u.uSpread.value = l.spread;
    u.uFrac.value = l.frac;
    ink.points.visible = prog > 0 && opacity > 0.001;
  }

  /** A status light changing: the new colour, with a brief flash of white as it turns. */
  function statusColor(out: THREE.Color, from: T.Status, to: T.Status, k: number) {
    out.copy(STATUS_COL[from]).lerp(STATUS_COL[to], smooth(clamp(k * 2)));
    const flash = Math.sin(Math.PI * clamp(k)) * 0.8;
    return out.lerp(WHITE, flash * 0.5).multiplyScalar(1.25 + flash);
  }

  /** Sets the scene for this frame. Returns 2 while something is moving on its own clock (the opening,
      the lights coming on), 1 while only ambient motion is, 0 when a still frame will do. */
  function apply(now: number): 0 | 1 | 2 {
    const p = progress;
    // The ambient clock only runs while frames are drawn, so motion picks up where it stopped.
    amb += Math.min(now - ambLast, 50) / 1000;
    ambLast = now;
    const secs = amb;
    let busy = false;
    let driven = false;
    const K = BEATS.desk;
    const R = BEATS.rooms;
    const Q = BEATS.request;
    const V = BEATS.service;
    const A = BEATS.audit;

    // The camera first: where it is decides which set the lights serve.
    const ot = openT(now);
    if (opening && openAt !== null && ot < 1) driven = true;
    let shot = camAt(p, portrait() ? KEYS_TALL : KEYS_WIDE);
    if (ot < 1) shot = curveShot(OPEN_FROM, OPEN_VIA, shot, easeIO(ot));
    if (!openedSent && opening && ot >= 0.72) {
      openedSent = true;
      o.onOpened();
    }
    shake.set(0, 0, 0);
    const breath = 1 - seg(p, [0, 0.05]);
    if (breath > 0 && ot >= 1) {
      shake.x += Math.sin(secs * 0.31) * 0.02 * breath;
      shake.y += Math.sin(secs * 0.23 + 1) * 0.012 * breath;
    }
    aim(shot);
    const inLobby = camera.position.y < -5;
    // Only the set the camera is in is drawn (the other is a whole floor away, out of sight).
    lobbySet.visible = inLobby;
    floor3.visible = !inLobby;

    // Light: the opening cascade, the night audit's dim, dawn.
    if (lightsAt !== null && !lightsInstant && now - lightsAt < CASCADE + 400) driven = true;
    const night = smooth(seg(p, [A[0] + 0.02, A[0] + 0.05]));
    const dawn = smooth(seg(p, DOWN.dawn));
    for (const f of fittings) {
      const l = lit(now, f.z, f.area) * (f.area === "corridor" ? lerp(1, 0.45, night) * lerp(1, 0.3, dawn) : lerp(1, 0.55, dawn));
      f.mat.color.copy(f.base).multiplyScalar(0.02 + l);
      if (f.air) f.air.opacity = (f.airBase ?? 0) * l;
    }
    const spots = inLobby ? lobby.lights : corridorSpots;
    const area = inLobby ? "lobby" : "corridor";
    pool.forEach((l, i) => {
      l.position.copy(spots[i % spots.length]);
      const z = spots[i % spots.length].z;
      const base = inLobby ? 3.4 : 3.8;
      l.intensity = base * lit(now, z, area) * (inLobby ? lerp(1, 0.6, dawn) : lerp(1, 0.55, night) * lerp(1, 0.45, dawn));
    });
    dawnLight.intensity = 6 * dawn;
    if (inLobby) {
      dawnLight.position.set(2, YL + 6, LZ0 + 8);
      dawnLight.target.position.set(0, YL, -6);
    } else {
      dawnLight.position.set(1.5, 6, ZF - 5);
      dawnLight.target.position.set(0, 0, -2);
    }
    hemi.intensity = 0.12 + 0.8 * dawn;
    moon.intensity = 0.18 * (1 - dawn);
    dawnMat.opacity = dawn;
    lobby.outsideDawn.opacity = dawn;
    // Not drawn at all before dawn (both passes would draw them at nothing).
    dawnWin.visible = dawn > 0.001;
    lobby.outsideDawnMesh.visible = dawn > 0.001;
    fog.density = inLobby ? lerp(0.03, 0.015, dawn) : 0.06;
    dustPts.position.set(0, inLobby ? YL : 0, inLobby ? -2 : 0);
    dustPts.scale.set(inLobby ? 2.6 : 1, inLobby ? 1.4 : 1, 1);
    dustMat.uniforms.level.value = Math.min(1, lit(now, -6, area)) * (1 - dawn * 0.7);
    dustMat.uniforms.time.value = secs;
    const scale = h * renderer.getPixelRatio() * 0.0033;
    dustMat.uniforms.scale.value = scale;
    ink.uniforms.uScale.value = scale;
    ink.uniforms.uMinPx.value = 1.25 * renderer.getPixelRatio();
    ink.uniforms.uTime.value = secs;
    ink.uniforms.uGain.value = 1;
    ink.uniforms.uGlowPass.value = 0;

    // The street doors open for the camera coming in, and close behind it.
    lobby.doors(opening ? smooth(seg(ot, [0.16, 0.4])) * (1 - smooth(seg(ot, [0.8, 1]))) : 0);

    // The desk: the scanner's light passes over the passport.
    const scanT = seg(p, [K[0] + 0.03, K[0] + 0.046]);
    lobby.scan.visible = scanT > 0 && scanT < 1;
    if (lobby.scan.visible) {
      lobby.scan.position.set(lerp(-0.058, 0.058, scanT), 0, 0.003).applyMatrix4(lobby.passport.matrixWorld);
      lobby.scanMat.color.copy(SCAN).multiplyScalar(1.6 + Math.sin(scanT * Math.PI));
    }

    // 304: the key card at its lock, the latch, the door swinging open on the light inside.
    const cd = DOOR_AT;
    const cardT = seg(p, [cd - 0.002, cd + 0.02]);
    card.visible = cardT > 0 && cardT < 1;
    if (card.visible) {
      // Up from below the frame to the reader, and back down out of it.
      const lock = reader304;
      const from = belowFrame(tmpP, lock, 0.55);
      const k = cardT < 0.62 ? smooth(cardT / 0.62) : 1 - smooth((cardT - 0.62) / 0.38);
      card.position.set(lerp(from.x, lock.x - 0.022, k), lerp(from.y, lock.y - 0.01, k), lerp(from.z, lock.z + 0.012, k));
      // Its printed face toward the camera as it comes, flat to the reader at the touch.
      card.rotation.set(0, lerp(-0.53, -Math.PI / 2 + 0.12, k), lerp(-0.35, 0, k));
    }
    // The door opens with the latch (story.ts CUES), stands open, and closes as the camera moves on: one after the other.
    const DB = BEATS.door;
    const swing = smooth(seg(p, [cd + 0.016, cd + 0.03])) * (1 - smooth(seg(p, [DB[1] - 0.012, DB[1] - 0.002])));
    // About 54° open: further, and from a phone's angle the door hides the room's light.
    hinge.rotation.y = -0.95 * swing;
    spill.intensity = 38 * swing;
    // Dark, it still costs every lit pixel its shadow lookups: out of the scene until the door opens.
    // Both ways are compiled in the first frame (warmShaders), so the switch never compiles mid-scroll.
    spill.visible = swing > 0.001;
    wedgeMat.opacity = 0.9 * swing;
    wedge.visible = swing > 0.001;
    insideMat.color.copy(DOOR_LIGHT).multiplyScalar(0.85 + 0.35 * swing);
    const in304 = seg(p, [cd + 0.028, cd + 0.034]);

    // Housekeeping: the phone on the trolley, and the wave down the corridor.
    const phonePulse = Math.sin(Math.PI * seg(p, [R[0], R[0] + 0.03]));
    const reqArrive = Math.sin(Math.PI * seg(p, [Q[0] + 0.022, Q[0] + 0.034]));
    phoneMat.color.setRGB(0.05, 0.12, 0.09).lerp(tmpC.setRGB(0.55, 0.95, 0.75), Math.max(phonePulse, reqArrive) * 0.9);
    const wave303 = seg(p, [R[0] + 0.012, R[0] + 0.02]);
    const wave306 = seg(p, [R[0] + 0.018, R[0] + 0.026]);

    // The request from 307: its light blinks, and a pulse runs along the floor to housekeeping.
    const blink307 = p > Q[0] && p < Q[0] + 0.03 ? 0.5 + 0.5 * Math.sin(secs * 9) : 0;
    if (blink307 > 0) busy = true;
    const run = seg(p, [Q[0] + 0.006, Q[0] + 0.024]);
    pulse.visible = run > 0 && run < 1;
    if (pulse.visible) {
      phoneScreen.getWorldPosition(phoneWorld);
      const d = DOORS[I307];
      const from = tmpP.set(d.side * (HW - 0.2), 0.06, d.z + 0.2);
      pulse.position.lerpVectors(from, phoneWorld, smooth(run));
      pulse.position.y = lerp(0.06, phoneWorld.y, smooth(run) * smooth(run)) + Math.sin(Math.PI * run) * 0.15;
      pulseMat.color.copy(AMBER).multiplyScalar(2.2);
    }

    // Room service: the tray arrives at 302.
    const trayIn = smooth(seg(p, [V[0] - 0.008, V[0] + 0.01]));
    tray.visible = trayIn > 0.001;
    tray.scale.setScalar(0.85 + 0.15 * trayIn);
    tray.position.y = (1 - trayIn) * 0.12;

    // Each door's lights. 304 is ready until the check-in's light comes down on it (UP), then occupied.
    const allLit = lit(now, ZF, "corridor");
    DOORS.forEach((d, i) => {
      let st = statusColor(tmpC, d.status, d.status, 0);
      if (i === I304) st = statusColor(tmpC, "ready", "occupied", seg(p, UP.occupied));
      if (d.n === "303") st = statusColor(tmpC, "dirty", "ready", wave303);
      if (d.n === "306") st = statusColor(tmpC, "dirty", "ready", wave306);
      if (i === I307 && blink307 > 0) st = tmpC.copy(AMBER).multiplyScalar(0.6 + 2.2 * blink307);
      statusMats[i].color.copy(st).multiplyScalar(0.25 + 0.75 * Math.max(allLit, 0.55));
      // The locks are the hotel's own: 304's turns green for the guest's card, and that is all they do.
      const ring = ringMats[i];
      ring.color.copy(LOCK_IDLE).multiplyScalar(0.55);
      if (i === I304) {
        const ok = seg(p, [cd + 0.012, cd + 0.032]);
        if (ok > 0 && ok < 1) ring.color.copy(LOCK_OK).multiplyScalar(2.6 * (1 - ok) + 0.5);
      }
      underMats[i].color.copy(DOOR_LIGHT).multiplyScalar(0.55 * lerp(1, 0.6, night));
    });
    underMats[I304].color.copy(DOOR_LIGHT).multiplyScalar(0.55 * in304);
    unders[I304].visible = in304 > 0.01;

    // Light → screen, at whichever beat the scroll is on.
    ink.points.visible = false;
    screen.visible = false;
    for (const key of ["desk", "rooms", "request", "service", "audit"] as const) {
      const B = BEATS_INK[key];
      const [a, b] = B.beat;
      // The desk's screen stays until it turns to light and rises (UP), rather than leaving with its beat.
      const desk = key === "desk";
      if (p < a + 0.01 || p > (desk ? UP.dissolve[1] : b)) continue;
      const m = morphAt(p, B.beat, B.delay ?? 0);
      if (desk) m.exit = 0; // it leaves as light instead (the burn, below)
      const tex = B.shot ? (shots[B.shot] ?? null) : chatTex;
      const [sw, sh] = present(B.aspect, preP, preQ);
      mB.compose(preP, preQ, one);
      if (m.out < 1 && m.prog > 0) {
        Object.assign(look, LOOK, { spread: B.spread, start: B.start ?? LOOK.start });
        drive(specOf(B), mB, [sw, sh], tex, m.prog, 1 - m.out, look);
        if (m.prog < 1) busy = true;
      }
      if (tex && m.screen > 0 && m.exit < 1) {
        screen.visible = true;
        screen.position.copy(preP).addScaledVector(YUP, desk ? 0 : 0.08 * m.exit);
        screen.quaternion.copy(preQ);
        screen.scale.set(sw, sh, 1);
        const u = screenMat.uniforms;
        u.map.value = tex;
        u.aspect.value = B.aspect;
        u.radius.value = B.shot ? 0.03 : 0.06;
        u.opacity.value = m.screen * (1 - m.exit);
        u.flash.value = 4 * m.screen * (1 - m.screen);
        u.burn.value = desk ? seg(p, UP.dissolve) : 0;
      }
    }

    // Up: the check-in's light rises off the desk into the flare; out of it, it comes down onto 304.
    if (p >= UP.rise[0] && p < UP.cut) {
      const spec = riseSpec();
      if (spec) {
        const rp = seg(p, UP.rise);
        mB.compose(RISE_AT, camera.quaternion, one);
        // Every pixel of the screen, bright as it leaves: they gather into the flare, so their pile-up is the point.
        Object.assign(look, LOOK, { start: 1.0, mid: 0.95, land: 1.0, rest: 1.0, landGlow: 1, lift: 0.35, spread: 0.5, frac: 1 });
        drive(spec, mB, [0.06, 0.06], null, rp, 1, look);
        if (rp < 1) busy = true;
      }
    } else if (p >= UP.cut && p < UP.occupied[1]) {
      const fp = seg(p, UP.fall);
      Object.assign(look, LOOK, { start: 1.2, mid: 0.9, land: 0.8, rest: 1.0, landGlow: 0.6, lift: -0.1, spread: 0.35, frac: lite ? 0.7 : 0.5 });
      drive(fallSpec(), bar304, [0.16, 0.026], occupiedTex, fp, 1 - smooth(seg(p, [UP.fall[1], UP.occupied[1]])), look);
      if (fp < 1) busy = true;
    }

    // The flares the camera passes through between places.
    const fu = flareAt(p, UP.flare);
    const fd = flareAt(p, DOWN.flare);
    const fl = Math.max(fu, fd);
    flare.visible = fl > 0.001 && !xray;
    if (flare.visible) {
      const at = fu > 0 ? (p < UP.cut ? RISE_AT : FALL_FROM) : p < DOWN.cut ? WINDOW_AT : monPos;
      tmpP.copy(at).project(camera);
      const u = flareMat.uniforms;
      u.uC.value.set(tmpP.x * 0.5 + 0.5, tmpP.y * 0.5 + 0.5);
      u.uI.value = fl;
      u.uAspect.value = w / h;
      u.uColor.value.copy(fu > 0 ? FLARE_UP : FLARE_DAWN);
    }

    // Dawn's end: the monitor's light writes the wordmark.
    const wprog = seg(p, FINALE.word);
    if (shots.dashboard) lobby.monitorMat.color.setScalar(1 - 0.96 * smooth(clamp(wprog * 1.4)));
    const ws = wordSlot();
    if (wprog > 0) {
      const spec = finaleSpec();
      if (spec) {
        const linger = lerp(1, 0.12, smooth(seg(p, FINALE.linger)));
        tmpP.set(ws.x, ws.y, -ws.d).applyMatrix4(camera.matrixWorld);
        mB.compose(tmpP, camera.quaternion, one);
        // A wordmark is a fortieth of a screen's area: a third of the points, dimmer, or they pile up into a white blob.
        Object.assign(look, LOOK, { start: 0.6, mid: 0.3, land: 0.42, rest: 1.2, landGlow: 0.35, lift: 0.08, spread: 0.18, frac: lite ? 0.9 : 0.55 });
        drive(spec, mB, [ws.ww, ws.wh], wordTex, wprog, linger, look);
        if (wprog < 1) busy = true;
      }
    }
    const wc = smooth(seg(p, FINALE.crisp));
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
    // Light in the air has no wireframe: the dust and the particles go while X-ray is on.
    dustPts.visible = !xray;
    if (xray) ink.points.visible = false;
    if (driven) return 2;
    return busy || (p < 0.06 && lit(now, DESK_Z, "lobby") > 0) ? 1 : 0;
  }

  let spillLive = false;
  let warming = false; // the first frame's warm-up: the shadow map is drawn once, so its shaders exist before the door opens
  function draw() {
    // Shadows only while 304's light is on: drawn by whichever pass comes first.
    renderer.shadowMap.needsUpdate = warming || spill.intensity > 0.01 || spillLive;
    spillLive = spill.intensity > 0.01;
    renderer.autoClear = false;
    // 1. The lights alone, everything else black in front of them, into the glow buffer, and bloomed. First,
    //    so the frame itself is drawn in one go: leaving a multisampled frame half drawn and coming back to it
    //    makes a tiled GPU store and reload every sample (4.3 ms a frame on an M1, measured).
    if (!xray) {
      // Points are sized in buffer pixels: shrink them to the glow buffer, or they carry 4x the light.
      const gs = glowRT.width / Math.max(1, renderer.domElement.width);
      const iu = ink.uniforms;
      dustMat.uniforms.scale.value *= gs;
      iu.uScale.value *= gs;
      iu.uMinPx.value *= gs;
      iu.uGain.value = 0.55;
      iu.uGlowPass.value = 1;
      renderer.setRenderTarget(glowRT);
      renderer.setClearColor(0x000000, 1);
      renderer.clear();
      scene.overrideMaterial = black;
      camera.layers.set(L_SOLID);
      renderer.render(scene, camera);
      scene.overrideMaterial = null;
      camera.layers.set(L_GLOW);
      useTwins(true);
      // 304's room is a wall of light, not a lamp: bloomed at its full level it burns the doorway white
      // and hazes the whole frame. A part of it gives the doorway its halo.
      insideMat.color.multiplyScalar(ROOM_GLOW);
      renderer.render(scene, camera);
      insideMat.color.multiplyScalar(1 / ROOM_GLOW);
      useTwins(false);
      bloom.render(renderer, null as unknown as THREE.WebGLRenderTarget, glowRT, 0, false);
      dustMat.uniforms.scale.value /= gs;
      iu.uScale.value /= gs;
      iu.uMinPx.value /= gs;
      iu.uGain.value = 1;
      iu.uGlowPass.value = 0;
    }
    // 2. The hotel, as it is, and its glow added on top.
    renderer.setRenderTarget(null);
    renderer.setClearColor(NIGHT, 1);
    renderer.clear();
    camera.layers.enableAll();
    renderer.render(scene, camera);
    if (!xray) {
      addMat.uniforms.tBloom.value = bloom.renderTargetsHorizontal[0].texture;
      addQuad.render(renderer);
      // The opening itself stays the amber it was tuned to: drawn again over its own halo, against the hotel's depth.
      if (room304.visible && spill.intensity > 0.01) renderer.render(inside, camera);
    }
    // 3. The Clavis screens, true to the app.
    renderer.render(ui, camera);
    renderer.autoClear = true;
  }

  /* Compile every shader in the first frame, while nothing moves, rather
     than in the middle of a scroll: three.js only compiles what it draws.
     compile() covers every material in both passes; the draw covers what
     only shows up later. Nothing is visible, and the next apply() puts
     everything back. */
  function warmShaders() {
    floor3.visible = lobbySet.visible = true;
    dawnWin.visible = lobby.outsideDawnMesh.visible = wedge.visible = true;
    // Every material for the canvas, with 304's spot light out of the scene and in it: lit materials
    // need both, and the frame just drawn only compiled what the lobby's camera could see.
    spill.visible = false;
    renderer.compile(scene, camera);
    spill.visible = true;
    renderer.compile(scene, camera);
    renderer.compile(ui, camera);
    // The drawn chat goes up now, not on the frame that first shows it.
    renderer.initTexture(chatTex);
    ink.points.visible = true;
    ink.uniforms.uOpacity.value = 0;
    screen.visible = true;
    screenMat.uniforms.opacity.value = 0;
    word.visible = true;
    wordMat.opacity = 0;
    card.visible = true;
    card.position.set(0, -30, 0);
    pulse.visible = true;
    pulse.position.set(0, -30, 0);
    // One frame with nothing culled and every glowing thing shown: the glow pass's twins and the shadow
    // map's shaders are compiled now, not when the corridor first comes into view.
    const culled: THREE.Object3D[] = [];
    scene.traverse((ob) => {
      if (ob.frustumCulled) {
        ob.frustumCulled = false;
        culled.push(ob);
      }
    });
    const shown = (glowSet ?? []).filter((g) => !g.ob.visible);
    shown.forEach((g) => (g.ob.visible = true));
    warming = true;
    draw();
    warming = false;
    culled.forEach((ob) => (ob.frustumCulled = true));
    shown.forEach((g) => (g.ob.visible = false));
  }

  /** The camera follows the scroll with a little weight, as a camera on a dolly does: uneven scroll input
      (a wheel's notches, a trackpad's momentum, an event that lands a frame late) still makes an even move. */
  const FOLLOW = 0.12; // s, the time constant
  function follow(now: number): boolean {
    const dt = lastFrame ? Math.min(0.05, (now - lastFrame) / 1000) : 1 / 60;
    const d = target - progress;
    if (Math.abs(d) < 2e-5) progress = target;
    else progress += d * (1 - Math.exp(-dt / FOLLOW));
    return progress !== target;
  }

  /** A GPU that can't keep up is given fewer pixels. Watched only over runs of back-to-back frames (an
      ambient frame is drawn at half rate on purpose), after the first seconds' uploads; only ever down. */
  const paces: number[] = [];
  let adaptFrom = 0;
  function adapt(now: number) {
    if (!lastFrame || now < adaptFrom || pr <= PR_FLOOR) return;
    paces.push(now - lastFrame);
    if (paces.length < 45) return;
    const med = [...paces].sort((a, b) => a - b)[paces.length >> 1];
    paces.length = 0;
    if (med < 21) return;
    pr = Math.max(PR_FLOOR, pr - 0.25);
    renderer.setPixelRatio(pr);
    sizeBuffers();
    adaptFrom = now + 1000;
  }

  /* Before the first frame, the shaders are compiled the way the GPU driver allows off the main thread
     (KHR_parallel_shader_compile): the hotel's own pass with 304's spot light in and out of the scene,
     the glow pass's twins into the glow buffer, and the screens. warmShaders() then finds them all ready,
     instead of compiling them in one long frame that freezes the intro or the first scroll. */
  async function precompile() {
    const showing = [floor3, lobbySet, dawnWin, lobby.outsideDawnMesh, wedge, ink.points, screen, word, card, pulse];
    showing.forEach((ob) => (ob.visible = true));
    spill.visible = false;
    await renderer.compileAsync(scene, camera);
    spill.visible = true;
    await renderer.compileAsync(scene, camera);
    await renderer.compileAsync(ui, camera);
    useTwins(true);
    const hidden = (glowSet ?? []).filter((g) => !g.ob.visible);
    hidden.forEach((g) => (g.ob.visible = true));
    renderer.setRenderTarget(glowRT);
    await renderer.compileAsync(scene, camera);
    renderer.setRenderTarget(null);
    hidden.forEach((g) => (g.ob.visible = false));
    useTwins(false);
  }

  function render() {
    raf = 0;
    if (disposed || lost) return;
    const now = performance.now();
    const moving = follow(now);
    adapt(now);
    let level = apply(now);
    if (moving) level = 2;
    o.onShown(progress);
    draw();
    if (first) {
      first = false;
      warmShaders();
      adaptFrom = now + 2500; // the first seconds upload textures and particles: not the GPU's pace
      o.onFirstFrame();
      warm();
    }
    if (document.visibilityState !== "visible") return void (lastFrame = 0);
    if (level === 2) {
      lastFrame = now;
      raf = requestAnimationFrame(render);
      return;
    }
    lastFrame = 0;
    paces.length = 0;
    if (level === 1 && now - lastInput < AMBIENT_FOR) {
      // Only ambient motion: half the frame rate, which the eye doesn't miss in slow drift, and the GPU does.
      window.clearTimeout(ambientTimer);
      ambientTimer = window.setTimeout(request, AMBIENT_MS);
    }
  }
  function request() {
    if (!raf && !disposed && !lost) raf = requestAnimationFrame(render);
  }

  /* Each beat's particles take a few milliseconds to work out: do them while
     the page is idle, one at a time, rather than when the scroll gets there. */
  let cancelWarm = () => {};
  let calmAt = 0; // idle work waits for the opening shot: a 20 ms task in the middle of it is a dropped frame
  const idle = (fn: () => void): (() => void) => {
    const win = window as Window & { requestIdleCallback?: Window["requestIdleCallback"] };
    let cancel = () => {};
    // Asked again when it is about to run: the opening may have started since it was queued.
    const go = () => (calmAt > performance.now() ? queue() : fn());
    const queue = () => {
      const wait = calmAt - performance.now();
      if (wait > 0) {
        const id = window.setTimeout(queue, wait);
        cancel = () => window.clearTimeout(id);
      } else if (typeof win.requestIdleCallback === "function") {
        const id = win.requestIdleCallback(go, { timeout: 250 }); // a scroll starves idle time: don't wait for it
        cancel = () => window.cancelIdleCallback(id);
      } else {
        const id = window.setTimeout(go, 120);
        cancel = () => window.clearTimeout(id);
      }
    };
    queue();
    return () => cancel();
  };
  function warm() {
    if (disposed) return;
    const next = Object.values(BEATS_INK).find((b) => !b.spec);
    if (next) specOf(next);
    else if (!fall) fallSpec();
    else if (!rise && shots.compliance) riseSpec();
    else {
      // Without its screen yet, a load starts this again.
      if (!finSpec && shots.dashboard) finaleSpec();
      return;
    }
    cancelWarm = idle(warm);
  }

  /** The canvas and the glow buffers, at this pixel ratio. The glow is blurred anyway: a third to two fifths of the frame. */
  function sizeBuffers() {
    renderer.setSize(w, h, false);
    const g = lite ? 0.33 : 0.4;
    const gw = Math.max(2, Math.round(w * pr * g));
    const gh = Math.max(2, Math.round(h * pr * g));
    glowRT.setSize(gw, gh);
    bloom.setSize(gw, gh);
  }

  const resize = () => {
    const nw = Math.max(1, host.clientWidth);
    const nh = Math.max(1, host.clientHeight);
    // Once a frame is up, a call at the same size (the observer's first) would only clear it.
    if (!first && nw === w && nh === h) return;
    w = nw;
    h = nh;
    sizeBuffers();
    // Resizing clears the canvas: draw the new size now, not a blank frame first.
    if (first) request();
    else {
      cancelAnimationFrame(raf);
      render();
    }
  };

  const wake = () => {
    lastInput = performance.now();
    request();
  };
  const onVis = () => document.visibilityState === "visible" && wake();
  document.addEventListener("visibilitychange", onVis);
  const onLost = (e: Event) => {
    e.preventDefault();
    // Nothing can be drawn now: stop asking for frames, and let the stage fall back.
    lost = true;
    cancelAnimationFrame(raf);
    raf = 0;
    o.onLost();
  };
  canvas.addEventListener("webglcontextlost", onLost);

  /* Last, once the scene is whole: the app's screens, then the first frame. A
     build that fails above leaves nothing waiting to run on half a scene. */
  const loader = new THREE.TextureLoader();
  const S = lite ? "-sm" : "";
  for (const k of ["dashboard", "housekeeping", "fnb", "compliance", "statistics"]) {
    loader.load(`/apps/clavis/screens/tex/${k}${S}.jpg`, (t) => {
      if (disposed) {
        t.dispose();
        return;
      }
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = renderer.capabilities.getMaxAnisotropy();
      shots[k] = t;
      // Decoded off the main thread, then up to the GPU in idle time: otherwise the first frame of the
      // beat that shows it stalls 30–40 ms on both.
      const img = t.image as HTMLImageElement;
      void (img.decode ? img.decode() : Promise.resolve())
        .catch(() => {})
        .then(() => idle(() => !disposed && !lost && renderer.initTexture(t)));
      if (k === "dashboard") {
        // The desk's monitor runs Clavis, all night (its placeholder map keeps the shader the same).
        lobby.monitorMat.map = t;
        lobby.monitorMat.color.setScalar(1);
      }
      if (k === "dashboard" || k === "compliance") {
        // The light that leaves the desk, and the finale's, come off these screens: work them out once the beats are done.
        if (!first) {
          cancelWarm();
          cancelWarm = idle(warm);
        }
      }
      request();
    });
  }
  try {
    await precompile();
  } catch {
    // Not supported, or lost: the first frame compiles them, as it always could.
  }
  const ro = new ResizeObserver(resize);
  ro.observe(host);
  resize();

  return {
    setProgress(p) {
      if (p === target) return;
      target = p;
      // A jump (a link, a key to the end) is a cut, not a fast-forward through the night.
      if (Math.abs(p - progress) > 0.08) progress = p;
      wake();
    },
    lightsOn(instant = false, cinematic = false) {
      if (lightsAt !== null) return;
      const now = performance.now();
      if (cinematic && opening) {
        openAt = now;
        lightsAt = now + OPEN_HOLD + 300;
        calmAt = now + OPEN_HOLD + OPEN_MOVE + 300;
      } else {
        if (opening && !openedSent) {
          openedSent = true;
          o.onOpened();
        }
        opening = false;
        lightsAt = now;
      }
      lightsInstant = instant;
      wake();
    },
    setSafeLeft(px) {
      px = Math.max(0, px);
      if (px === safeLeft) return;
      safeLeft = px;
      wake();
    },
    setXray(on) {
      xray = on;
      wake();
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(raf);
      raf = 0;
      window.clearTimeout(ambientTimer);
      cancelWarm();
      ro.disconnect();
      document.removeEventListener("visibilitychange", onVis);
      canvas.removeEventListener("webglcontextlost", onLost);
      for (const root of [scene, ui]) {
        root.traverse((obj) => {
          const m = obj as THREE.Mesh;
          m.geometry?.dispose?.();
          const ms = Array.isArray(m.material) ? m.material : m.material ? [m.material] : [];
          for (const mt of ms) {
            (mt as THREE.MeshStandardMaterial).map?.dispose();
            mt.dispose();
          }
        });
      }
      Object.values(shots).forEach((t) => t.dispose());
      [tDoor, tWain, tFabric, tCarpet, tPool, tWash, nightCity, dawnCity, dustTex, wordTex, chatTex, ...plaqueTex].forEach((t) => t.dispose());
      lobby.dispose();
      lift3.dispose();
      ink.dispose();
      occupiedTex.dispose();
      twinOf.forEach((t) => t.dispose());
      wire.dispose();
      black.dispose();
      addMat.dispose();
      addQuad.dispose();
      bloom.dispose();
      glowRT.dispose();
      envRT.dispose();
      spill.dispose(); // its shadow map
      // Give the context back now, rather than whenever the browser collects it.
      if (!lost) renderer.forceContextLoss();
      renderer.dispose();
      canvas.remove();
    },
  };
}
