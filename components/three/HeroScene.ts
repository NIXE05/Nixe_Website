/**
 * The 3D hero: "The System". Vanilla three.js, loaded with a dynamic import
 * from components/sections/Hero.tsx so none of it blocks first paint.
 *
 * One instanced draw for every line (twice: visible and hidden), one for
 * every face, one for the dome's shell, one for every packet, one for the
 * motes (animated on the GPU), plus the floor, the fill front's sheet and
 * the background: about ten draws and a bloom. What it shows is in
 * components/three/model.ts; where the camera is, in camera.ts; how it
 * looks, in shaders.ts.
 *
 * The scene owns its frame loop and its DOM overlay (the projected labels and
 * the lens ring that Hero renders and this file only moves), so React never
 * re-renders per frame. It renders only while the hero is on screen and the
 * tab is visible, adapts its resolution to the frame rate, and releases
 * every GPU resource in `dispose()`.
 */

import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

import { onXray, isXray } from "@/lib/xray";

import {
  PHASE,
  clamp01,
  easeInOut,
  frame,
  isPortrait,
  mix,
  posesFor,
  scrollPose,
  smooth,
  span,
  type Pose,
  type Poses,
} from "./camera";
import {
  CORE_H,
  CORE_Y,
  DOME_H,
  DOME_R,
  GAP_OPEN,
  GAP_TIGHT,
  SCAN_HALF,
  SPIN,
  TOP,
  X_DEPTH,
  X_OUTLINE,
  buildSystem,
  layerOffsets,
  type Anchor,
  type V3,
} from "./model";
import {
  BG_FRAG,
  BG_VERT,
  FACE_FRAG,
  FACE_VERT,
  FLOOR_FRAG,
  FLOOR_VERT,
  LINE_FRAG,
  LINE_VERT,
  MOTE_FRAG,
  MOTE_VERT,
  POINT_FRAG,
  POINT_VERT,
  SCAN_FRAG,
  SCAN_VERT,
  SHELL_FRAG,
  SHELL_VERT,
} from "./shaders";

export type HeroSceneOptions = {
  /** The sticky stage: sized like the canvas, receives the pointer. */
  stage: HTMLElement;
  /** Where the canvas goes. */
  host: HTMLElement;
  /** The pinned track: its scroll run is the progress `p`. */
  track: HTMLElement;
  /** Holds the [data-hl] labels and the lens ring that the scene moves. */
  overlay: HTMLElement;
  /** Phones and coarse pointers: a lighter scene. */
  lite: boolean;
  onFirstFrame: () => void;
  onLost: () => void;
};

export type HeroScene = {
  /** Start the entrance. "full" pulls back from the core; "late" (the
   *  drawing was already showing the whole system) only draws in. */
  begin: (mode: "full" | "late") => void;
  dispose: () => void;
};

const DEG = Math.PI / 180;
const C = {
  bg: "#050A1C",
  glow: "#0F1F5C",
  line: "#8EA2FF",
  hot: "#EEF2FF",
  red: "#FF5A36",
  face: "#16275F",
  rim: "#6F86FF",
};

/** Lens radius, CSS px. */
const LENS_R = { full: 150, lite: 104 };
/** Pinned progress at which each layer names itself, base first. On a phone
 *  the tags sit over the copy's ground, so they wait until it has gone. */
const LAYER_AT = { full: [0.3, 0.36, 0.42], lite: [0.37, 0.42, 0.47] };
/** Entrance: camera pull-back, seconds. */
const PULL_S = 1.9;
/** The draw-in: the front crosses the stack (to DRAW_MID) slowly enough
 *  for its plotter heads to be seen, then runs out across the floor. */
const DRAW_START = 0.9;
const DRAW_MID = 6.6;
const DRAW_MID_S = 1.8;
const DRAW_END = 24;
const DRAW_S = 2.9;

export async function createHeroScene(o: HeroSceneOptions): Promise<HeroScene> {
  const { stage, host, track, overlay, lite } = o;

  /* ── Renderer ─────────────────────────────────────────────── */
  const renderer = new THREE.WebGLRenderer({
    antialias: false,
    alpha: false,
    depth: true,
    stencil: false,
    powerPreference: "high-performance",
  });
  const gl = renderer.getContext();
  const dbg = gl.getExtension("WEBGL_debug_renderer_info");
  const gpu = String(dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER));
  // Software GL (no GPU, a VM, a blocklisted driver) gets a lighter start;
  // the adaptive resolution below does the rest everywhere.
  const software = /swiftshader|llvmpipe|softpipe|software|basic render/i.test(gpu);

  renderer.setClearColor(new THREE.Color(C.bg), 1);
  const canvas = renderer.domElement;
  canvas.setAttribute("aria-hidden", "true");
  canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:block;";
  host.appendChild(canvas);

  /* ── Model and shared uniforms ────────────────────────────── */
  const model = buildSystem(lite || software);
  const dpr = () => Math.min(window.devicePixelRatio || 1, software ? 1 : lite ? 1.5 : 1.75);

  const U = {
    uLayerY: { value: layerOffsets(0) as number[] },
    uSpin: { value: [0, 0, 0, 0, 0, 0] },
    uRes: { value: new THREE.Vector2(1, 1) },
    uPx: { value: 1 },
    uNear: { value: 0.1 },
    uTime: { value: 0 },
    uDraw: { value: DRAW_START },
    uDrawO: { value: new THREE.Vector3(0, CORE_Y, 0) },
    uFill: { value: 0 },
    uFillY: { value: -10 },
    uScan: { value: 0 },
    uXray: { value: 0 },
    uLens: { value: new THREE.Vector4(0.5, 0.5, 0.1, 0) },
    uHits: { value: [0, 1, 2, 3].map(() => new THREE.Vector4(0, 1, 0, -100)) },
    uFogNear: { value: 10 },
    uFogFar: { value: 40 },
    uGlobal: { value: 1 },
    uShell: { value: 1 },
    uNearFade: { value: new THREE.Vector2(-2, -1) },
    uColor: { value: new THREE.Color(C.line) },
    uHot: { value: new THREE.Color(C.hot) },
    uRed: { value: new THREE.Color(C.red) },
    uCoreW: { value: new THREE.Vector3(0, CORE_Y, 0) },
    uCoreGlow: { value: 1 },
    uScale: { value: 800 },
  };
  const defines: Record<string, string> = {
    DOME_R: DOME_R.toFixed(5),
    DOME_H: DOME_H.toFixed(5),
    DOME_BASE: (TOP + 0.004).toFixed(5),
  };
  // Software GL: lines without halos or ripples (the fill rate is the cost).
  if (software) defines.SOFT = "";

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 400);

  /* Background: a navy field with a glow behind the core. */
  const bgGeo = new THREE.BufferGeometry();
  bgGeo.setAttribute("position", new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const bgMat = new THREE.ShaderMaterial({
    vertexShader: BG_VERT,
    fragmentShader: BG_FRAG,
    depthTest: false,
    depthWrite: false,
    uniforms: {
      uRes: U.uRes,
      uGlowAt: { value: new THREE.Vector2(0.66, 0.5) },
      uBg: { value: new THREE.Color(C.bg) },
      uGlow: { value: new THREE.Color(C.glow) },
      uGlowAmt: { value: 0.32 },
    },
  });
  const bg = new THREE.Mesh(bgGeo, bgMat);
  bg.frustumCulled = false;
  bg.renderOrder = -100;
  scene.add(bg);

  /* Floor: the drafting table under the stack. */
  const floorGeo = new THREE.PlaneGeometry(40, 40).rotateX(-Math.PI / 2);
  const floorMat = new THREE.ShaderMaterial({
    vertexShader: FLOOR_VERT,
    fragmentShader: FLOOR_FRAG,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uLayerY: U.uLayerY,
      uColor: U.uColor,
      uTime: U.uTime,
      uDraw: U.uDraw,
      uDrawO: U.uDrawO,
      uGlobal: U.uGlobal,
    },
  });
  const floor = new THREE.Mesh(floorGeo, floorMat);
  floor.frustumCulled = false;
  floor.renderOrder = 1;
  scene.add(floor);

  /* Faces: every platform, module and the X, one geometry. */
  const faceParts: THREE.BufferGeometry[] = [];
  const tag = (g: THREE.BufferGeometry, layer: number, spin: number, tone: number) => {
    const n = g.getAttribute("position").count;
    g.setAttribute("aLayer", new THREE.Float32BufferAttribute(new Float32Array(n).fill(layer), 1));
    g.setAttribute("aSpin", new THREE.Float32BufferAttribute(new Float32Array(n).fill(spin), 1));
    g.setAttribute("aTone", new THREE.Float32BufferAttribute(new Float32Array(n).fill(tone), 1));
    g.deleteAttribute("uv");
    return g;
  };
  for (const b of model.boxes) {
    const g = new THREE.BoxGeometry(b.s[0], b.s[1], b.s[2]).toNonIndexed();
    g.translate(b.c[0], b.c[1], b.c[2]);
    faceParts.push(tag(g, b.l, 0, b.tone));
  }
  const xShape = new THREE.Shape(X_OUTLINE.map(([x, y]) => new THREE.Vector2(x, y)));
  const xGeo = new THREE.ExtrudeGeometry(xShape, { depth: X_DEPTH, bevelEnabled: false, curveSegments: 1 });
  xGeo.translate(0, CORE_Y, -X_DEPTH / 2);
  faceParts.push(tag(xGeo.index ? xGeo.toNonIndexed() : xGeo, 1, SPIN.CORE, 3));
  const faceGeo = mergeGeometries(faceParts, false)!;
  faceParts.forEach((g) => g.dispose());
  xGeo.dispose();
  const faceMat = new THREE.ShaderMaterial({
    vertexShader: FACE_VERT,
    fragmentShader: FACE_FRAG,
    polygonOffset: true,
    polygonOffsetFactor: 1,
    polygonOffsetUnits: 2,
    side: THREE.DoubleSide,
    // Opaque, but blended: an unfilled face writes depth with zero alpha,
    // which is how the drawing gets its hidden lines.
    transparent: false,
    blending: THREE.CustomBlending,
    blendSrc: THREE.SrcAlphaFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    uniforms: {
      uLayerY: U.uLayerY,
      uSpin: U.uSpin,
      uLens: U.uLens,
      uRes: U.uRes,
      uTime: U.uTime,
      uFillY: U.uFillY,
      uXray: U.uXray,
      uNearFade: U.uNearFade,
      uBase: { value: new THREE.Color(C.face) },
      uRim: { value: new THREE.Color(C.rim) },
      uHot: U.uHot,
      uBg: { value: new THREE.Color(C.bg) },
      uCoreW: U.uCoreW,
      uCoreGlow: U.uCoreGlow,
      uFogNear: U.uFogNear,
      uFogFar: U.uFogFar,
    },
  });
  const faces = new THREE.Mesh(faceGeo, faceMat);
  faces.frustumCulled = false;
  scene.add(faces);

  /* Lines: every edge, path, construction line and the dome's wire. */
  const segs = model.segs;
  const lineGeo = new THREE.InstancedBufferGeometry();
  lineGeo.setAttribute("position", new THREE.Float32BufferAttribute([0, -1, 0, 0, 1, 0, 1, -1, 0, 1, 1, 0], 3));
  lineGeo.setIndex([0, 2, 1, 2, 3, 1]);
  {
    const n = segs.length;
    const A = new Float32Array(n * 3);
    const B = new Float32Array(n * 3);
    const I = new Float32Array(n * 4);
    const S = new Float32Array(n * 4);
    segs.forEach((s, i) => {
      A.set(s.a, i * 3);
      B.set(s.b, i * 3);
      I.set([s.la, s.lb, s.spin, s.kind], i * 4);
      S.set([s.w, s.dash, s.duty, s.along], i * 4);
    });
    lineGeo.setAttribute("aA", new THREE.InstancedBufferAttribute(A, 3));
    lineGeo.setAttribute("aB", new THREE.InstancedBufferAttribute(B, 3));
    lineGeo.setAttribute("aI", new THREE.InstancedBufferAttribute(I, 4));
    lineGeo.setAttribute("aS", new THREE.InstancedBufferAttribute(S, 4));
    lineGeo.instanceCount = n;
  }
  const lineMat = new THREE.ShaderMaterial({
    vertexShader: LINE_VERT,
    fragmentShader: LINE_FRAG,
    defines,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uLayerY: U.uLayerY,
      uSpin: U.uSpin,
      uRes: U.uRes,
      uPx: U.uPx,
      uNear: U.uNear,
      uFillY: U.uFillY,
      uLens: U.uLens,
      uHits: U.uHits,
      uTime: U.uTime,
      uColor: U.uColor,
      uHot: U.uHot,
      uRed: U.uRed,
      uDraw: U.uDraw,
      uDrawO: U.uDrawO,
      uFill: U.uFill,
      uXray: U.uXray,
      uScan: U.uScan,
      uFogNear: U.uFogNear,
      uFogFar: U.uFogFar,
      uNearFade: U.uNearFade,
      uShell: U.uShell,
      uGlobal: U.uGlobal,
    },
  });
  const lines = new THREE.Mesh(lineGeo, lineMat);
  lines.frustumCulled = false;
  lines.renderOrder = 2;
  scene.add(lines);
  // The same lines again, only where something is in front of them: the
  // drawing's hidden lines, dashed.
  const hiddenMat = new THREE.ShaderMaterial({
    vertexShader: LINE_VERT,
    fragmentShader: LINE_FRAG,
    defines: { ...defines, HIDDEN: "" },
    transparent: true,
    depthWrite: false,
    depthFunc: THREE.GreaterDepth,
    blending: THREE.AdditiveBlending,
    uniforms: lineMat.uniforms,
  });
  const hiddenLines = new THREE.Mesh(lineGeo, hiddenMat);
  hiddenLines.frustumCulled = false;
  hiddenLines.renderOrder = 2;
  scene.add(hiddenLines);

  /* The trust boundary's shell: fresnel glass that ripples on impact. */
  const shellGeo = new THREE.SphereGeometry(1, lite ? 40 : 64, lite ? 12 : 20, 0, Math.PI * 2, 0, Math.PI / 2);
  shellGeo.scale(DOME_R, DOME_H, DOME_R);
  shellGeo.translate(0, TOP + 0.004, 0);
  const shellMat = new THREE.ShaderMaterial({
    vertexShader: SHELL_VERT,
    fragmentShader: SHELL_FRAG,
    defines,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uLayerY: U.uLayerY,
      uSpin: U.uSpin,
      uLens: U.uLens,
      uRes: U.uRes,
      uHits: U.uHits,
      uTime: U.uTime,
      uColor: U.uColor,
      uHot: U.uHot,
      uRed: U.uRed,
      uDraw: U.uDraw,
      uDrawO: U.uDrawO,
      uXray: U.uXray,
      uShell: U.uShell,
      uGlobal: U.uGlobal,
    },
  });
  const shell = new THREE.Mesh(shellGeo, shellMat);
  shell.frustumCulled = false;
  shell.renderOrder = 3;
  scene.add(shell);

  /* The fill front's sheet of light. No depth test: everything filled is
     below it and the camera is above it, so nothing solid is ever in front
     of it, while the unfilled (depth-only) faces above it must not cut it. */
  const scanGeo = new THREE.PlaneGeometry(SCAN_HALF * 2, SCAN_HALF * 2).rotateX(-Math.PI / 2);
  const scanMat = new THREE.ShaderMaterial({
    vertexShader: SCAN_VERT,
    fragmentShader: SCAN_FRAG,
    transparent: true,
    depthTest: false,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uFillY: U.uFillY,
      uScan: U.uScan,
      uHalf: { value: SCAN_HALF },
      uGlobal: U.uGlobal,
      uColor: U.uColor,
      uHot: U.uHot,
    },
  });
  const scan = new THREE.Mesh(scanGeo, scanMat);
  scan.frustumCulled = false;
  scan.renderOrder = 2;
  scan.visible = false;
  scene.add(scan);

  /* Motes: sparse, slow, far apart. They are what makes the space read as
     a volume when the camera moves through it (the parallax, the dive). */
  const NMOTE = lite ? 110 : 260;
  const motePos = new Float32Array(NMOTE * 3);
  const moteSeed = new Float32Array(NMOTE * 4);
  {
    const rm = mulberry32(11);
    for (let i = 0; i < NMOTE; i++) {
      // Most of them in a wide ring round the stack, a few close in.
      const close = rm() < 0.16;
      const r = close ? 0.6 + rm() * 2.2 : 3 + Math.pow(rm(), 0.8) * 13;
      const a = rm() * Math.PI * 2;
      motePos.set([Math.cos(a) * r, close ? -2 + rm() * 6 : -7 + rm() * 18, Math.sin(a) * r], i * 3);
      moteSeed.set([rm() * 6.283, 0.55 + rm() * 0.9, 0.022 + rm() * 0.03, 0.22 + rm() * 0.42], i * 4);
    }
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute("position", new THREE.BufferAttribute(motePos, 3));
  moteGeo.setAttribute("aSeed", new THREE.BufferAttribute(moteSeed, 4));
  const moteMat = new THREE.ShaderMaterial({
    vertexShader: MOTE_VERT,
    fragmentShader: MOTE_FRAG,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: U.uTime,
      uScale: U.uScale,
      uPx: U.uPx,
      uFogNear: U.uFogNear,
      uFogFar: U.uFogFar,
      uMotes: { value: 0 },
      uColor: U.uColor,
      uHot: U.uHot,
    },
  });
  const motes = new THREE.Points(moteGeo, moteMat);
  motes.frustumCulled = false;
  motes.renderOrder = 4;
  scene.add(motes);

  /* Points: packets with trails, threats, node glints, the core's glow. */
  const TRAIL = lite ? 4 : 6;
  const NPACK = lite ? 20 : 46;
  const NTHREAT = lite ? 3 : 5;
  const nodes = model.nodes;
  const NPTS = NPACK * TRAIL + NTHREAT * (TRAIL + 1) + nodes.length + 1;
  const pPos = new Float32Array(NPTS * 3);
  const pCol = new Float32Array(NPTS * 3);
  const pSize = new Float32Array(NPTS);
  const pAlpha = new Float32Array(NPTS);
  const pointGeo = new THREE.BufferGeometry();
  const aPos = new THREE.BufferAttribute(pPos, 3).setUsage(THREE.DynamicDrawUsage);
  const aCol = new THREE.BufferAttribute(pCol, 3).setUsage(THREE.DynamicDrawUsage);
  const aSize = new THREE.BufferAttribute(pSize, 1).setUsage(THREE.DynamicDrawUsage);
  const aAlpha = new THREE.BufferAttribute(pAlpha, 1).setUsage(THREE.DynamicDrawUsage);
  pointGeo.setAttribute("position", aPos);
  pointGeo.setAttribute("aColor", aCol);
  pointGeo.setAttribute("aSize", aSize);
  pointGeo.setAttribute("aAlpha", aAlpha);
  const pointMat = new THREE.ShaderMaterial({
    vertexShader: POINT_VERT,
    fragmentShader: POINT_FRAG,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uScale: U.uScale, uPx: U.uPx, uGlobal: U.uGlobal },
  });
  const points = new THREE.Points(pointGeo, pointMat);
  points.frustumCulled = false;
  points.renderOrder = 4;
  scene.add(points);

  /* ── Post: bloom, then output (sRGB) ──────────────────────── */
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), lite ? 0.4 : 0.46, 0.3, 0.36);
  // Bloom is blurry by nature: compute it at half the buffer's resolution.
  const bloomSetSize = bloom.setSize.bind(bloom);
  bloom.setSize = (w: number, h: number) => bloomSetSize(Math.max(2, Math.round(w * 0.5)), Math.max(2, Math.round(h * 0.5)));
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  /* ── Quality ──────────────────────────────────────────────────
     A GPU runs the whole pipeline and trades resolution for frame rate
     when it has to. Software GL (no GPU, a VM, a blocklisted driver) can
     not carry that: it renders straight to the canvas at 0.42 resolution,
     without bloom or the hidden-line pass, on every third frame (20fps).
     Rasterising on the CPU is what throttles the whole page there, so the
     scroll keeps its frames by the scene giving up its own. The lines
     carry their own glow, so it still reads as the same drawing. */
  const full = !software;
  const SW_EVERY = 3;
  hiddenLines.visible = full;
  let frameNo = 0;

  /* ── State ────────────────────────────────────────────────── */
  let W = 1;
  let H = 1;
  let poses: Poses = posesFor(1440, 900);
  /* Software GL's resolution, fixed: switching it while scrolling (coarse
     on the move, crisp at rest) was tried and is worse, because every
     switch reallocates the drawing buffer mid-scroll. */
  let scale = software ? 0.42 : 1;
  let pr = 1;
  let trackTop = 0;
  let run = 1;
  let disposed = false;
  let raf = 0;
  let onscreen = true;
  let visible = document.visibilityState === "visible";
  let last = performance.now();
  let t = 0;
  let began = -1;
  let mode: "full" | "late" = "full";
  let xrayTarget = isXray() ? 1 : 0;
  let firstFrameSent = false;
  let heldAtEnd = false;
  const fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  const lensR = lite ? LENS_R.lite : LENS_R.full;
  const layerAt = lite ? LAYER_AT.lite : LAYER_AT.full;

  const measureTrack = () => {
    const r = track.getBoundingClientRect();
    trackTop = r.top + window.scrollY;
    run = Math.max(1, track.offsetHeight - window.innerHeight);
  };

  const applySize = () => {
    W = Math.max(1, stage.clientWidth);
    H = Math.max(1, stage.clientHeight);
    pr = dpr() * scale;
    renderer.setPixelRatio(pr);
    renderer.setSize(W, H, false);
    if (full) {
      composer.setPixelRatio(pr);
      composer.setSize(W, H);
    }
    U.uRes.value.set(Math.round(W * pr), Math.round(H * pr));
    U.uPx.value = pr;
    camera.aspect = W / H;
    poses = posesFor(W, H, window.innerWidth);
  };

  /* ── Packets ──────────────────────────────────────────────── */
  const routes = model.routes;
  // World-space polylines, rebuilt per frame (layers move, the graph turns).
  const rPts = routes.map((r) => new Float32Array(r.length * 3));
  const rCum = routes.map((r) => new Float32Array(r.length));
  const rLen = new Float32Array(routes.length);
  type Packet = { r: number; s: number; v: number };
  const rnd = mulberry32(7);
  const pickRoute = () => {
    // Patrols (the last two routes) are the base's own traffic; the rest
    // carry data up through the stack.
    const k = rnd();
    return k < 0.22 ? routes.length - 2 + (k < 0.11 ? 0 : 1) : Math.floor(rnd() * (routes.length - 2));
  };
  const packets: Packet[] = Array.from({ length: NPACK }, () => ({ r: pickRoute(), s: -rnd() * 8, v: 1.1 + rnd() * 0.9 }));

  const spins = U.uSpin.value;
  const layerY = U.uLayerY.value;
  const placeJS = (p: V3, layer: number, spin: number, out: Float32Array | number[], at: number) => {
    const a = spins[spin] ?? 0;
    const c = Math.cos(a);
    const s = Math.sin(a);
    out[at] = c * p[0] - s * p[2];
    out[at + 1] = p[1] + layerY[layer];
    out[at + 2] = s * p[0] + c * p[2];
  };
  const rebuildRoutes = () => {
    routes.forEach((r, i) => {
      const pts = rPts[i];
      const cum = rCum[i];
      let acc = 0;
      r.forEach((wp, j) => {
        placeJS(wp.p, wp.l, wp.spin ?? 0, pts, j * 3);
        if (j > 0) {
          acc += Math.hypot(pts[j * 3] - pts[j * 3 - 3], pts[j * 3 + 1] - pts[j * 3 - 2], pts[j * 3 + 2] - pts[j * 3 - 1]);
        }
        cum[j] = acc;
      });
      rLen[i] = acc;
    });
  };
  const sample = (ri: number, s: number, out: Float32Array, at: number) => {
    const cum = rCum[ri];
    const pts = rPts[ri];
    let j = 1;
    while (j < cum.length - 1 && cum[j] < s) j++;
    const seg = cum[j] - cum[j - 1] || 1;
    const u = clamp01((s - cum[j - 1]) / seg);
    for (let k = 0; k < 3; k++) out[at + k] = pts[(j - 1) * 3 + k] + (pts[j * 3 + k] - pts[(j - 1) * 3 + k]) * u;
  };

  /* ── Threats ──────────────────────────────────────────────── */
  type Threat = { st: 0 | 1 | 2; t0: number; dur: number; from: V3; to: V3; dir: V3 };
  const threats: Threat[] = Array.from({ length: NTHREAT }, (_, i) => ({
    st: 0,
    t0: 1e9 + i,
    dur: 1,
    from: [0, 0, 0],
    to: [0, 0, 0],
    dir: [0, 1, 0],
  }));
  let hitIdx = 0;
  const spawn = (th: Threat) => {
    const az = rnd() * Math.PI * 2;
    const el = (12 + rnd() * 48) * DEG;
    const dir: V3 = [Math.cos(el) * Math.cos(az), Math.sin(el), Math.cos(el) * Math.sin(az)];
    const to: V3 = [dir[0] * DOME_R, TOP + dir[1] * DOME_H, dir[2] * DOME_R];
    const k = 3.1 + rnd() * 1.4;
    const from: V3 = [to[0] * k, to[1] + 0.3 + rnd() * 1.5, to[2] * k];
    th.from = from;
    th.to = to;
    th.dir = dir;
    th.dur = Math.hypot(from[0] - to[0], from[1] - to[1], from[2] - to[2]) / (3 + rnd() * 1.2);
    th.t0 = t;
    th.st = 1;
  };

  /* ── DOM overlay ──────────────────────────────────────────── */
  type Label = {
    el: HTMLElement;
    anchor: Anchor;
    show: string;
    layer: number;
    on: boolean;
    x: number;
    y: number;
  };
  const labels: Label[] = [];
  overlay.querySelectorAll<HTMLElement>("[data-anchor]").forEach((el) => {
    const anchor = model.anchors[el.dataset.anchor ?? ""];
    if (!anchor) return;
    labels.push({
      el,
      anchor,
      show: el.dataset.show ?? "rest",
      layer: Number(el.dataset.layer ?? -1),
      on: false,
      x: -1e4,
      y: -1e4,
    });
  });
  // The layers' bill of materials: one block per layer in the copy's column
  // (or a tag beside its platform on narrow screens), led out to its anchor.
  const boms = Array.from(overlay.querySelectorAll<HTMLElement>("[data-bom]")).map((el) => ({
    el,
    lead: el.querySelector<HTMLElement>("[data-hl-lead]"),
    head: el.querySelector<HTMLElement>("[data-hl-head]"),
    name: el.querySelector<HTMLElement>("[data-hl-name]"),
    on: false,
    key: "",
  }));
  // Every lead leaves the column at the same x, just past the widest name,
  // as on a drawing's bill of materials. Measured, because the names are
  // set in the display face at a fluid size.
  let leadAt = 0;
  const measureBom = () => {
    let w = 0;
    for (const bm of boms) if (bm.name) w = Math.max(w, bm.name.offsetLeft + bm.name.offsetWidth);
    leadAt = Math.round(w + 26);
    overlay.style.setProperty("--bom-lead", `${leadAt}px`);
    for (const bm of boms) bm.key = "";
  };
  const layerAnchors = [0, 1, 2].map((i) => labels.find((l) => l.show === "layer" && l.layer === i));
  const ring = overlay.querySelector<HTMLElement>("[data-hl='lens']");
  const readout = overlay.querySelector<HTMLElement>("[data-hl-read]");
  const impact = overlay.querySelector<HTMLElement>("[data-hl='impact']");
  const gapVal = overlay.querySelector<HTMLElement>("[data-hl-gap]");
  overlay.style.setProperty("--lens-r", `${lensR}px`);
  let impactAt: V3 | null = null;
  let impactUntil = 0;
  let lastGap = "";
  let ringOn = false;
  let impactLeft = false;
  const lensPicks: [number, Label][] = [];

  const v3 = new THREE.Vector3();
  const tmp = new Float32Array(3);
  const toScreen = (x: number, y: number, z: number) => {
    v3.set(x, y, z).project(camera);
    return [(v3.x * 0.5 + 0.5) * W, (-v3.y * 0.5 + 0.5) * H, v3.z] as const;
  };
  const anchorWorld = (a: Anchor) => {
    placeJS(a.p, a.l, a.spin ?? 0, tmp, 0);
    if (a.p2 !== undefined && a.l2 !== undefined) {
      const x = tmp[0], y = tmp[1], z = tmp[2];
      placeJS(a.p2, a.l2, 0, tmp, 0);
      tmp[0] = (tmp[0] + x) / 2;
      tmp[1] = (tmp[1] + y) / 2;
      tmp[2] = (tmp[2] + z) / 2;
    }
    return tmp;
  };

  /* ── Input ────────────────────────────────────────────────── */
  let pointerX = 0;
  let pointerY = 0;
  let hasPointer = false;
  let lastMove = -1e9;
  let tapUntil = -1e9;
  let lensX = 0;
  let lensY = 0;
  let lensTX = 0;
  let lensTY = 0;
  let lensOn = 0;
  let parX = 0;
  let parY = 0;
  let readAt = 0;

  const local = (e: PointerEvent) => {
    const r = stage.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top] as const;
  };
  const onMove = (e: PointerEvent) => {
    if (e.pointerType === "touch") return;
    [pointerX, pointerY] = local(e);
    hasPointer = true;
    lastMove = t;
    kick();
  };
  const onLeave = (e: PointerEvent) => {
    if (e.pointerType === "touch") return;
    hasPointer = false;
  };
  const onDown = (e: PointerEvent) => {
    if (e.pointerType !== "touch") return;
    // A tap places the lens and it holds there for a while.
    const [x, y] = local(e);
    lensTX = x;
    lensTY = y;
    tapUntil = t + 5;
    kick();
  };
  stage.addEventListener("pointermove", onMove, { passive: true });
  stage.addEventListener("pointerleave", onLeave);
  stage.addEventListener("pointerdown", onDown, { passive: true });

  const offXray = onXray((on) => {
    xrayTarget = on ? 1 : 0;
    kick();
  });

  /* ── Frame ────────────────────────────────────────────────── */
  const frameTimes: number[] = [];
  let lastScaleChange = 0;
  let steady = 0;

  const render = () => {
    raf = 0;
    // performance.now(), not the rAF timestamp: the two share a time base
    // in browsers, but not under every test clock.
    const now = performance.now();
    // Pinned progress, from the scroll position (no layout read).
    const p = clamp01((window.scrollY - trackTop) / run);
    // Software GL skips whole frames, overlay included (so the labels stay
    // registered to what is on screen). `last` is left alone, so the next
    // drawn frame's dt covers the skipped ones and every lerp keeps time.
    // Once the pin has released it holds its last frame: the camera is at
    // rest by then, and the plate scrolling away is all there is to see.
    frameNo++;
    if (!full && (frameNo % SW_EVERY !== 1 || (p >= 1 && heldAtEnd))) {
      if (onscreen && visible && !disposed) raf = requestAnimationFrame(render);
      return;
    }
    heldAtEnd = p >= 1;
    const dtRaw = (now - last) / 1000;
    const dt = Math.min(0.05, Math.max(0, dtRaw));
    last = now;
    t += dt;
    U.uTime.value = t;

    // Entrance.
    const since = began < 0 ? 0 : t - began;
    const e = began < 0 ? 0 : clamp01(since / PULL_S);
    const entered = began >= 0 && since > DRAW_S;
    U.uDraw.value = entered
      ? 1e4
      : since < DRAW_MID_S
        ? DRAW_START + (DRAW_MID - DRAW_START) * smooth(since / DRAW_MID_S)
        : DRAW_MID + (DRAW_END - DRAW_MID) * easeInOut((since - DRAW_MID_S) / (DRAW_S - DRAW_MID_S));

    // Scroll choreography.
    const fill = smooth(span(p, PHASE.fill));
    const explode = smooth(span(p, PHASE.open));
    const dive = span(p, PHASE.dive);
    const xr = (U.uXray.value += (xrayTarget - U.uXray.value) * (1 - Math.exp(-dt * 7)));
    const fillShown = fill * (1 - xr);
    U.uFill.value = fillShown;
    U.uFillY.value = fill >= 0.999 ? 100 : -2.8 + 6.3 * fill;
    U.uScan.value = smooth(fill / 0.04) * (1 - smooth((fill - 0.94) / 0.06)) * (1 - xr);
    scan.visible = U.uScan.value > 0.002;
    const L = layerOffsets(explode);
    for (let i = 0; i < 4; i++) layerY[i] = L[i];

    // Spins: the dial turns, the graph drifts, the X turns once it is out.
    spins[SPIN.RING_A] = t * 0.07;
    spins[SPIN.RING_B] = -t * 0.12;
    spins[SPIN.RING_C] = t * 0.2;
    spins[SPIN.GRAPH] = t * 0.045;

    // Pointer parallax (5–7°), or an idle sway where there is no pointer.
    let tx = 0;
    let ty = 0;
    if (fine && hasPointer) {
      tx = (pointerX / W) * 2 - 1;
      ty = (pointerY / H) * 2 - 1;
    } else if (!fine) {
      tx = 0.35 * Math.sin(t * 0.21);
      ty = 0.25 * Math.sin(t * 0.17 + 1);
    }
    const kp = 1 - Math.exp(-dt * 2.6);
    parX += (tx - parX) * kp;
    parY += (ty - parY) * kp;

    // Camera.
    let pose: Pose = scrollPose(poses, p);
    // The pull-back holds on the X for a beat (it is the mark, recognised),
    // then cranes out and settles.
    if (mode === "full") pose = mix(poses.start, pose, easeInOut(e));
    // The X faces the viewer, so it always reads as the mark, with a slow
    // sway that shows it is solid. The sway settles as the dive arrives, so
    // the dive ends square on. (Taken before the pointer parallax, which
    // should reveal its depth rather than be followed by it.)
    const sway = 0.34 * Math.sin(t * 0.37) * (began < 0 ? 0 : smooth((since - 0.8) / 2)) * (1 - smooth(dive / 0.7));
    spins[SPIN.CORE] = -pose.theta + sway;
    const par = (1 - 0.6 * dive) * (began < 0 ? 0 : smooth(e));
    pose = { ...pose, theta: pose.theta + parX * 6.5 * DEG * par, phi: pose.phi - parY * 4.5 * DEG * par };
    const fr = frame(pose);
    camera.position.set(fr.pos[0], fr.pos[1], fr.pos[2]);
    camera.up.set(0, 1, 0);
    camera.lookAt(pose.t[0], pose.t[1], pose.t[2]);
    camera.fov = pose.fov;
    camera.near = Math.min(0.5, Math.max(0.025, pose.dist * 0.02));
    camera.far = 400;
    camera.setViewOffset(W, H, -(pose.ppx - 0.5) * W, -(pose.ppy - 0.5) * H, W, H);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    U.uNear.value = camera.near * 1.02;
    U.uFogNear.value = pose.dist * 0.85;
    U.uFogFar.value = pose.dist * 2.4;
    U.uScale.value = (H * pr) / 2 / Math.tan((pose.fov * DEG) / 2);
    U.uCoreGlow.value = 1;
    // The finale: the core radiates as the camera arrives at it.
    const finale = smooth((dive - 0.55) / 0.45);
    bgMat.uniforms.uGlowAmt.value = 0.32 + finale * 0.5;
    bloom.strength = (lite ? 0.4 : 0.46) + finale * 0.14;

    // The air: in with the entrance, a touch denser in the dive (the motes
    // are what sells the speed), and mostly gone in X-ray (they are not
    // structure).
    moteMat.uniforms.uMotes.value =
      (began < 0 ? 0 : smooth((since - 0.4) / 1.6)) * (0.8 + 0.45 * smooth(dive / 0.6)) * (1 - 0.75 * xr);

    // Flying in: the shell and anything right in front of the lens dissolve.
    U.uShell.value = 1 - smooth((dive - 0.3) / 0.45);
    U.uNearFade.value.set(dive > 0 ? 0.3 : -2, dive > 0 ? 1.3 : -1);

    // Background glow sits behind the core.
    const [gx, gy] = toScreen(0, CORE_Y, 0);
    bgMat.uniforms.uGlowAt.value.set(gx / W, 1 - gy / H);

    // Lens.
    // The lens is for inspecting the assembled system; the exploded view
    // is its own explanation, and the dive flies through it.
    const lensWanted = began >= 0 && since > PULL_S * 0.8 && explode < 0.3 && xr < 0.5 ? 1 : 0;
    lensOn += (lensWanted - lensOn) * (1 - Math.exp(-dt * 5));
    const following = (fine && hasPointer && t - lastMove < 2.4) || t < tapUntil;
    if (fine && hasPointer && t - lastMove < 2.4) {
      lensTX = pointerX;
      lensTY = pointerY;
    } else if (!(t < tapUntil)) {
      // Idle: a slow Lissajous over the system.
      const u = 0.5 + 0.5 * Math.sin(t * 0.23);
      const v = 0.5 + 0.5 * Math.sin(t * 0.37 + 1.1);
      const span2 = Math.min(W, H) * (lite ? 0.3 : 0.24);
      lensTX = gx + (u - 0.5) * span2 * 2;
      lensTY = gy + (v - 0.5) * span2 * 1.4;
    }
    if (lensX === 0 && lensY === 0) {
      lensX = lensTX;
      lensY = lensTY;
    }
    const kl = 1 - Math.exp(-dt * (following ? 13 : 2.2));
    lensX += (lensTX - lensX) * kl;
    lensY += (lensTY - lensY) * kl;
    U.uLens.value.set(lensX / W, 1 - lensY / H, lensR / H, smooth(lensOn));

    // Routes, then packets.
    rebuildRoutes();
    let k = 0;
    const hot = U.uHot.value;
    const blue = U.uColor.value;
    const gap = 0.085;
    for (const pk of packets) {
      pk.s += pk.v * dt;
      const len = rLen[pk.r];
      if (pk.s - TRAIL * gap > len) {
        pk.r = pickRoute();
        pk.s = -rnd() * 2.5;
        pk.v = 1.1 + rnd() * 0.9;
      }
      for (let j = 0; j < TRAIL; j++) {
        const s = pk.s - j * gap;
        const ok = s >= 0 && s <= rLen[pk.r];
        if (ok) sample(pk.r, s, pPos, k * 3);
        const f = j / TRAIL;
        const c = j === 0 ? hot : blue;
        pCol[k * 3] = c.r;
        pCol[k * 3 + 1] = c.g;
        pCol[k * 3 + 2] = c.b;
        pSize[k] = (j === 0 ? 0.11 : 0.085 * (1 - f * 0.6)) * (lite ? 1.25 : 1);
        pAlpha[k] = ok ? (j === 0 ? 1 : 0.55 * (1 - f)) * (began < 0 ? 0 : smooth(since / 1.2)) : 0;
        k++;
      }
    }

    // Threats: red, from outside, stopped at the boundary with a ripple.
    const labelsUp = began >= 0 && since > PULL_S * 0.85;
    const red = U.uRed.value;
    for (const th of threats) {
      if (th.st === 0 && t >= th.t0) spawn(th);
      const u = (t - th.t0) / th.dur;
      if (th.st === 1 && u >= 1) {
        th.st = 2;
        th.t0 = t;
        U.uHits.value[hitIdx].set(th.dir[0], th.dir[1], th.dir[2], t);
        hitIdx = (hitIdx + 1) % 4;
        impactAt = th.to;
        impactUntil = t + 1.6;
        // Named on wide screens; on a phone the ripple says it alone.
        if (impact && !lite && dive < 0.3 && xr < 0.5 && labelsUp) {
          impact.animate(
            [{ opacity: 0 }, { opacity: 1, offset: 0.08 }, { opacity: 1, offset: 0.7 }, { opacity: 0 }],
            { duration: 1600, easing: "linear" },
          );
        }
      }
      if (th.st === 2 && t - th.t0 > 0.4) {
        th.st = 0;
        th.t0 = t + 0.5 + rnd() * 1.6;
      }
      for (let j = 0; j <= TRAIL; j++) {
        let a = 0;
        let size = 0.1;
        if (th.st === 1) {
          const uu = clamp01(u - j * 0.035);
          for (let q = 0; q < 3; q++) pPos[k * 3 + q] = th.from[q] + (th.to[q] - th.from[q]) * uu;
          a = j === 0 ? 1 : 0.6 * (1 - j / (TRAIL + 1));
          size = j === 0 ? 0.12 : 0.09;
          a *= smooth(u / 0.15);
        } else if (th.st === 2 && j === 0) {
          // The flare where it was stopped.
          const age = (t - th.t0) / 0.4;
          for (let q = 0; q < 3; q++) pPos[k * 3 + q] = th.to[q];
          a = 1.4 * (1 - age);
          size = 0.25 + age * 0.55;
        }
        pCol[k * 3] = red.r;
        pCol[k * 3 + 1] = red.g;
        pCol[k * 3 + 2] = red.b;
        pSize[k] = size;
        pAlpha[k] = a * (began < 0 ? 0 : 1) * (1 - xr * 0.5);
        k++;
      }
    }

    // Node glints and the core's glow.
    nodes.forEach((n, i) => {
      placeJS(n, 1, SPIN.GRAPH, pPos, k * 3);
      pCol[k * 3] = blue.r;
      pCol[k * 3 + 1] = blue.g;
      pCol[k * 3 + 2] = blue.b;
      pSize[k] = 0.13;
      const reveal = U.uDraw.value > 2.2 ? 1 : 0;
      pAlpha[k] = reveal * (0.35 + 0.25 * Math.sin(t * 1.3 + i * 1.7));
      k++;
    });
    // The node where the X's strokes cross, as on the mark: just in front of
    // whichever face is towards the camera, so the X never hides it.
    {
      const cx = camera.position.x;
      const cy = camera.position.y - CORE_Y;
      const cz = camera.position.z;
      const cl = Math.hypot(cx, cy, cz) || 1;
      const off = X_DEPTH * 0.75;
      pPos[k * 3] = (cx / cl) * off;
      pPos[k * 3 + 1] = CORE_Y + (cy / cl) * off;
      pPos[k * 3 + 2] = (cz / cl) * off;
    }
    pCol[k * 3] = hot.r;
    pCol[k * 3 + 1] = hot.g;
    pCol[k * 3 + 2] = hot.b;
    pSize[k] = 0.42 + dive * 0.1;
    pAlpha[k] = (0.34 + 0.12 * Math.sin(t * 1.7)) * (began < 0 ? 0.6 : 1);
    aPos.needsUpdate = true;
    aCol.needsUpdate = true;
    aSize.needsUpdate = true;
    aAlpha.needsUpdate = true;

    if (full) composer.render(dt);
    else renderer.render(scene, camera);

    if (!firstFrameSent) {
      firstFrameSent = true;
      requestAnimationFrame(() => !disposed && o.onFirstFrame());
    }

    // Labels. Only the ones that are showing (or about to) are moved. The
    // lens names what it is over, nearest first, a few at a time.
    const labelsLive = began >= 0 && since > PULL_S * 0.85;
    const leaveFor = 1 - smooth((p - 0.6) / 0.08);
    lensPicks.length = 0;
    if (labelsLive && lensOn > 0.5 && xr < 0.5) {
      for (const lb of labels) {
        if (lb.show !== "lens") continue;
        const w = anchorWorld(lb.anchor);
        const [sx, sy, sz] = toScreen(w[0], w[1], w[2]);
        const dl = Math.hypot(sx - lensX, sy - lensY);
        if (sz < 1 && dl < lensR * 0.9) lensPicks.push([dl, lb]);
      }
      lensPicks.sort((a, b) => a[0] - b[0]);
      lensPicks.length = Math.min(lensPicks.length, lite ? 2 : 4);
    }
    for (const lb of labels) {
      const w = anchorWorld(lb.anchor);
      const [sx, sy, sz] = toScreen(w[0], w[1], w[2]);
      let want = false;
      if (labelsLive && sz < 1) {
        if (lb.show === "rest") want = !lite && dive < 0.05 && xr < 0.5 && explode < 0.15;
        else if (lb.show === "lens") {
          want = xr > 0.5 || lensPicks.some((pk) => pk[1] === lb);
          want = want && dive < 0.15 && explode < 0.2;
        } else if (lb.show === "dim") want = (fillShown < 0.5 || xr > 0.5) && dive < 0.05;
        else if (lb.show === "layer") want = p > layerAt[lb.layer] && leaveFor > 0.5;
      }
      if ((want || lb.on) && (Math.abs(sx - lb.x) > 0.2 || Math.abs(sy - lb.y) > 0.2)) {
        lb.x = sx;
        lb.y = sy;
        lb.el.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0)`;
      }
      if (want !== lb.on) {
        lb.on = want;
        lb.el.classList.toggle("is-on", want);
      }
    }
    // The bill of materials: each block rides at its platform's height, and
    // its lead runs from the column out to the platform's corner, drawn by a
    // plotter head. The column is the copy's: the same gutters and measure.
    const bomCol = W >= 768;
    const colX = bomCol ? 40 + Math.max(0, (W - 80 - 1440) / 2) : 24;
    boms.forEach((bm, i) => {
      const lb = layerAnchors[i];
      if (!lb) return;
      const start = layerAt[i];
      const want = labelsLive && p > start && leaveFor > 0.5;
      if (want || bm.on) {
        const prog = smooth((p - start) / 0.07) * leaveFor;
        const x = bomCol ? colX : lb.x + 10;
        const y = lb.y;
        const lead = bomCol ? Math.max(0, lb.x - 9 - (colX + leadAt)) * prog : 0;
        const key = `${x.toFixed(1)}|${y.toFixed(1)}|${lead.toFixed(1)}`;
        if (key !== bm.key) {
          bm.key = key;
          bm.el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
          if (bm.lead) bm.lead.style.transform = `scaleX(${lead.toFixed(1)})`;
          if (bm.head) {
            bm.head.style.transform = `translate3d(${(leadAt + lead).toFixed(1)}px, 0, 0)`;
            bm.head.style.opacity = prog > 0.02 && prog < 0.985 ? "1" : "0";
          }
        }
      }
      if (want !== bm.on) {
        bm.on = want;
        bm.el.classList.toggle("is-on", want);
      }
    });
    if (impact && impactAt && t < impactUntil) {
      const [ix, iy] = toScreen(impactAt[0], impactAt[1] + layerY[1], impactAt[2]);
      impact.style.transform = `translate3d(${ix.toFixed(1)}px, ${iy.toFixed(1)}px, 0)`;
      const left = ix > W - 230;
      if (left !== impactLeft) {
        impactLeft = left;
        impact.classList.toggle("is-left", left);
      }
    }
    if (gapVal) {
      const g = (GAP_TIGHT + (GAP_OPEN - GAP_TIGHT) * explode).toFixed(2);
      if (g !== lastGap) {
        lastGap = g;
        gapVal.textContent = g;
      }
    }
    if (ring) {
      const on = lensOn > 0.5;
      if (on || ringOn) {
        ring.style.transform = `translate3d(${(lensX - lensR).toFixed(1)}px, ${(lensY - lensR).toFixed(1)}px, 0)`;
      }
      if (on !== ringOn) {
        ringOn = on;
        ring.classList.toggle("is-on", on);
      }
      if (readout && now - readAt > 90) {
        readAt = now;
        readout.textContent = `X ${String(Math.round(lensX)).padStart(4, "0")} · Y ${String(Math.round(lensY)).padStart(4, "0")}`;
      }
    }

    // Adaptive resolution: hold the frame rate by trading pixels, never
    // detail. A median over the last 30 frames, so one hitch does not count.
    if (dtRaw > 0 && dtRaw < 0.5) {
      steady++;
      frameTimes.push(dtRaw * 1000);
      if (frameTimes.length > 30) frameTimes.shift();
    }
    if (full && steady > 30 && frameTimes.length >= 30 && now - lastScaleChange > 900) {
      const sorted = [...frameTimes].sort((a, b) => a - b);
      const med = sorted[15];
      if (med > 20 && scale > 0.5) {
        scale = Math.max(0.5, scale * 0.82);
        lastScaleChange = now;
        frameTimes.length = 0;
        applySize();
      } else if (med < 14.5 && scale < 1 && now - lastScaleChange > 5000) {
        scale = Math.min(1, scale * 1.12);
        lastScaleChange = now;
        frameTimes.length = 0;
        applySize();
      }
    }

    if (onscreen && visible && !disposed) raf = requestAnimationFrame(render);
  };

  const kick = () => {
    if (!raf && onscreen && visible && !disposed) {
      last = performance.now();
      steady = 0;
      raf = requestAnimationFrame(render);
    }
  };

  /* ── Lifecycle ────────────────────────────────────────────── */
  let resizeTimer = 0;
  let lastW = 0;
  const ro = new ResizeObserver(() => {
    // A phone's URL bar changes only the height: debounce that, so the
    // buffers are not reallocated on every scroll-direction change.
    const w = stage.clientWidth;
    window.clearTimeout(resizeTimer);
    const doIt = () => {
      applySize();
      measureTrack();
      measureBom();
      kick();
    };
    if (w !== lastW) {
      lastW = w;
      doIt();
    } else resizeTimer = window.setTimeout(doIt, 160);
  });
  ro.observe(stage);
  const trackRo = new ResizeObserver(() => measureTrack());
  trackRo.observe(track);

  const io = new IntersectionObserver(
    ([entry]) => {
      onscreen = entry.isIntersecting;
      kick();
    },
    { rootMargin: "64px" },
  );
  io.observe(track);

  const onVis = () => {
    visible = document.visibilityState === "visible";
    kick();
  };
  document.addEventListener("visibilitychange", onVis);

  const onLostCtx = (e: Event) => {
    e.preventDefault();
    cancelAnimationFrame(raf);
    raf = 0;
    o.onLost();
  };
  canvas.addEventListener("webglcontextlost", onLostCtx);

  applySize();
  measureTrack();
  measureBom();
  lastW = stage.clientWidth;
  // The names are measured in the display face: measure again once it is in.
  document.fonts?.ready.then(() => {
    if (!disposed) measureBom();
  });

  // Compile every program before the first frame, off the main thread where
  // the browser supports it, so the first frame is not a long stall.
  if (renderer.extensions.has("KHR_parallel_shader_compile")) {
    try {
      camera.position.set(0, 2, 20);
      camera.lookAt(0, 0, 0);
      await renderer.compileAsync(scene, camera);
    } catch {
      /* compile on first render instead */
    }
  }
  if (disposed) return { begin: () => {}, dispose: () => {} };
  kick();
  // Development only: lets the verification scripts read the scene clock.
  if (process.env.NODE_ENV !== "production") {
    (window as unknown as { __heroScene?: object }).__heroScene = {
      get t() {
        return t;
      },
      get began() {
        return began;
      },
      get scale() {
        return scale;
      },
      /** Average ms per synchronous render (gl.finish), per part of the scene. */
      bench(n = 20) {
        const parts: Record<string, THREE.Object3D[]> = {
          all: [],
          noFloor: [floor],
          noLines: [lines, hiddenLines],
          noFaces: [faces],
          noShell: [shell],
          noPoints: [points],
          noMotes: [motes],
          noBg: [bg],
        };
        const out: Record<string, number> = {};
        const px = new Uint8Array(4);
        // readPixels is the only reliable sync point: Chrome's finish() is not.
        const sync = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
        for (const [k, hide] of Object.entries(parts)) {
          const was = hide.map((o) => o.visible);
          hide.forEach((o) => (o.visible = false));
          sync();
          const t0 = performance.now();
          for (let i = 0; i < n; i++) {
            if (full) composer.render(0.016);
            else renderer.render(scene, camera);
            sync();
          }
          out[k] = +((performance.now() - t0) / n).toFixed(2);
          hide.forEach((o, i) => (o.visible = was[i]));
        }
        return out;
      },
    };
  }

  return {
    begin(m) {
      if (began >= 0) return;
      mode = m;
      began = t;
      // Threats start once the system is out of the core.
      threats.forEach((th, i) => (th.t0 = t + 1.3 + i * 0.75));
      kick();
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(raf);
      window.clearTimeout(resizeTimer);
      ro.disconnect();
      trackRo.disconnect();
      io.disconnect();
      offXray();
      document.removeEventListener("visibilitychange", onVis);
      stage.removeEventListener("pointermove", onMove);
      stage.removeEventListener("pointerleave", onLeave);
      stage.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("webglcontextlost", onLostCtx);
      for (const g of [bgGeo, floorGeo, faceGeo, lineGeo, shellGeo, scanGeo, pointGeo, moteGeo]) g.dispose();
      for (const m of [bgMat, floorMat, faceMat, lineMat, hiddenMat, shellMat, scanMat, pointMat, moteMat]) m.dispose();
      composer.passes.forEach((pass) => (pass as { dispose?: () => void }).dispose?.());
      composer.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
      for (const lb of labels) lb.el.classList.remove("is-on");
      for (const bm of boms) bm.el.classList.remove("is-on");
      ring?.classList.remove("is-on");
    },
  };
}

/** Small seeded PRNG, so the choreography is the same every visit. */
function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
