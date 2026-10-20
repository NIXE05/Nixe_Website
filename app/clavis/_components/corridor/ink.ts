import * as THREE from "three";

/**
 * LIGHT → SCREEN: the hotel's one transformation. Light leaves something in
 * the hotel (the passport's print under the scanner, the status lights down
 * both walls, the door that asks, the cloche on a tray, the corridor's own
 * lights as they dim for the night), gathers in the air and lands dot by dot
 * as the Clavis screen it becomes, coloured by that screen's own pixels, in
 * reading order. Then the real screen resolves over it (CorridorScene.ts).
 * At dawn the desk monitor's own pixels write the wordmark.
 *
 * Everything moves on the GPU: each particle carries where it starts (a
 * point in the world, with its own colour), where it lands (a UV on the
 * target plane, which follows the camera) and when it goes. Per frame the
 * CPU sets a handful of uniforms.
 *
 * Brightness is set per phase (leaving, in the air, landing), because the
 * same 40k points are packed onto a few small lights at the start and spread
 * over a whole screen at the end; and a point's light spreads as it swells,
 * rather than adding up.
 */

export type InkSpec = {
  /** World positions, 3 per particle. */
  start: Float32Array;
  /** Linear RGB each particle starts as, 3 per particle. */
  color: Float32Array;
  /** UVs on the target, 2 per particle, in reading order. */
  end: Float32Array;
  /** When each particle leaves, 0…1. */
  delay: Float32Array;
};

/** Reading order on a target: lines top to bottom ("rows"), or a word left to right ("cols"). */
export type Order = "rows" | "cols";
export const keyOf = (u: number, v: number, o: Order) => (o === "rows" ? (1 - v) * 0.75 + u * 0.25 : u * 0.85 + (1 - v) * 0.15);

const rand = (s: number) => {
  let x = s >>> 0 || 1;
  return () => {
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    return (x >>> 0) / 4294967296;
  };
};

type Img = CanvasImageSource & { width: number; height: number };

/**
 * Pixels of `img` that pass `test`, sampled `n` times with jitter: their UVs,
 * and their colours (linear RGB) when `colors` is asked for.
 */
export function sampleUV(
  img: Img,
  n: number,
  test: (r: number, g: number, b: number, a: number) => boolean,
  seed = 1,
  W = 320,
): { uv: Float32Array; color: Float32Array } {
  const H = Math.max(1, Math.round((W * img.height) / img.width));
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const g = c.getContext("2d", { willReadFrequently: true })!;
  g.drawImage(img, 0, 0, W, H);
  const d = g.getImageData(0, 0, W, H).data;
  const hits: number[] = [];
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4;
      if (test(d[i], d[i + 1], d[i + 2], d[i + 3])) hits.push(x, y);
    }
  }
  const r = rand(seed);
  const uv = new Float32Array(n * 2);
  const color = new Float32Array(n * 3);
  const m = hits.length / 2;
  const lin = (v: number) => {
    const s = v / 255;
    return s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  for (let k = 0; k < n; k++) {
    if (!m) {
      uv[k * 2] = r();
      uv[k * 2 + 1] = r();
      continue;
    }
    const j = Math.floor(r() * m) * 2;
    const x = hits[j];
    const y = hits[j + 1];
    uv[k * 2] = (x + r()) / W;
    uv[k * 2 + 1] = 1 - (y + r()) / H;
    const i = (y * W + x) * 4;
    color[k * 3] = lin(d[i]);
    color[k * 3 + 1] = lin(d[i + 1]);
    color[k * 3 + 2] = lin(d[i + 2]);
  }
  return { uv, color };
}

/** A jittered grid over a target of the given aspect, in reading order. */
export function gridUV(n: number, aspect: number, seed = 3): Float32Array {
  const cols = Math.max(1, Math.round(Math.sqrt(n * aspect)));
  const rows = Math.max(1, Math.ceil(n / cols));
  const r = rand(seed);
  const out = new Float32Array(n * 2);
  for (let k = 0; k < n; k++) {
    const cx = k % cols;
    const cy = Math.floor(k / cols);
    out[k * 2] = (cx + 0.5 + (r() - 0.5) * 0.6) / cols;
    out[k * 2 + 1] = 1 - (cy + 0.5 + (r() - 0.5) * 0.6) / rows;
  }
  return out;
}

/** A point of light, or with `q` a line of it from `p` to `q` (a cove run, a sconce's glass). */
export type Anchor = { p: THREE.Vector3; c: THREE.Color; w?: number; q?: THREE.Vector3 };

/**
 * Starts gathered around points or lines in the world (a status light, a
 * plaque, a cove run), each with its colour: a Gaussian cloud `sd` metres
 * wide, shared out by each anchor's weight.
 */
export function around(anchors: Anchor[], n: number, sd: [number, number, number], seed = 5): { start: Float32Array; color: Float32Array } {
  const r = rand(seed);
  const start = new Float32Array(n * 3);
  const color = new Float32Array(n * 3);
  const total = anchors.reduce((s, a) => s + (a.w ?? 1), 0) || 1;
  const gauss = () => Math.sqrt(-2 * Math.log(Math.max(1e-6, r()))) * Math.cos(Math.PI * 2 * r());
  for (let k = 0; k < n; k++) {
    let pick = r() * total;
    let i = 0;
    while (i < anchors.length - 1 && pick > (anchors[i].w ?? 1)) pick -= anchors[i++].w ?? 1;
    const a = anchors[i];
    // Somewhere along it, if it is a line. A point takes no extra draw, so its cloud is unchanged.
    const q = a.q ?? a.p;
    const t = a.q ? r() : 0;
    start[k * 3] = a.p.x + (q.x - a.p.x) * t + gauss() * sd[0];
    start[k * 3 + 1] = a.p.y + (q.y - a.p.y) * t + gauss() * sd[1];
    start[k * 3 + 2] = a.p.z + (q.z - a.p.z) * t + gauss() * sd[2];
    color[k * 3] = a.c.r;
    color[k * 3 + 1] = a.c.g;
    color[k * 3 + 2] = a.c.b;
  }
  return { start, color };
}

/** Indices in ascending order of `keys`: a bucket sort, so 40k particles cost a millisecond, not a frame. */
function order(keys: Float32Array): Uint32Array {
  const n = keys.length;
  let lo = Infinity;
  let hi = -Infinity;
  for (let k = 0; k < n; k++) {
    if (keys[k] < lo) lo = keys[k];
    if (keys[k] > hi) hi = keys[k];
  }
  const span = hi - lo || 1;
  const B = 4096;
  const bucket = new Uint16Array(n);
  const count = new Uint32Array(B + 1);
  for (let k = 0; k < n; k++) {
    const b = Math.min(B - 1, Math.floor(((keys[k] - lo) / span) * B));
    bucket[k] = b;
    count[b + 1]++;
  }
  for (let b = 0; b < B; b++) count[b + 1] += count[b];
  const out = new Uint32Array(n);
  for (let k = 0; k < n; k++) out[count[bucket[k]]++] = k;
  return out;
}

/**
 * Pair starts with ends. Starts leave in the order `key` gives them (smallest
 * first); ends fill the target in reading order (gridUV already is; sampled
 * ends, like the wordmark, are sorted with `sortEnd`).
 */
export function pair(
  start: Float32Array,
  color: Float32Array,
  end: Float32Array,
  opts: { key: (x: number, y: number, z: number) => number; sortEnd?: boolean; order?: Order; seed?: number },
): InkSpec {
  const n = start.length / 3;
  const r = rand(opts.seed ?? 7);
  const sk = new Float32Array(n);
  for (let k = 0; k < n; k++) sk[k] = opts.key(start[k * 3], start[k * 3 + 1], start[k * 3 + 2]);
  const so = order(sk);
  let eo: Uint32Array | null = null;
  if (opts.sortEnd) {
    const ek = new Float32Array(n);
    for (let k = 0; k < n; k++) ek[k] = keyOf(end[k * 2], end[k * 2 + 1], opts.order ?? "rows");
    eo = order(ek);
  }
  const S = new Float32Array(n * 3);
  const C = new Float32Array(n * 3);
  const E = new Float32Array(n * 2);
  const D = new Float32Array(n);
  for (let k = 0; k < n; k++) {
    const a = so[k];
    const b = eo ? eo[k] : k;
    S[k * 3] = start[a * 3];
    S[k * 3 + 1] = start[a * 3 + 1];
    S[k * 3 + 2] = start[a * 3 + 2];
    C[k * 3] = color[a * 3];
    C[k * 3 + 1] = color[a * 3 + 1];
    C[k * 3 + 2] = color[a * 3 + 2];
    E[k * 2] = end[b * 2];
    E[k * 2 + 1] = end[b * 2 + 1];
    D[k] = Math.min(1, (k / n) * 0.82 + r() * 0.18);
  }
  return { start: S, color: C, end: E, delay: D };
}

export type Ink = ReturnType<typeof createInk>;

export function createInk(n: number) {
  const geo = new THREE.BufferGeometry();
  const aStart = new THREE.BufferAttribute(new Float32Array(n * 3), 3);
  const aCol = new THREE.BufferAttribute(new Float32Array(n * 3), 3);
  const aEnd = new THREE.BufferAttribute(new Float32Array(n * 2), 2);
  const aDelay = new THREE.BufferAttribute(new Float32Array(n), 1);
  const aRand = new THREE.BufferAttribute(new Float32Array(n), 1);
  const r = rand(11);
  for (let k = 0; k < n; k++) aRand.setX(k, r());
  // `position` is required by three.js; the shader places every point itself.
  geo.setAttribute("position", aStart);
  geo.setAttribute("aCol", aCol);
  geo.setAttribute("aEnd", aEnd);
  geo.setAttribute("aDelay", aDelay);
  geo.setAttribute("aRand", aRand);

  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: false,
    blending: THREE.CustomBlending,
    blendEquation: THREE.AddEquation,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    uniforms: {
      uDst: { value: new THREE.Matrix4() },
      uDstSize: { value: new THREE.Vector2(1, 1) },
      uTex: { value: null as THREE.Texture | null },
      uHasTex: { value: 0 },
      uProg: { value: 0 },
      uTime: { value: 0 },
      uScale: { value: 1 },
      uMinPx: { value: 1.2 },
      uOpacity: { value: 0 },
      uGlow: { value: new THREE.Color(0xf59e0b) },
      uLift: { value: 0.25 },
      uSpread: { value: 0.35 },
      uFrac: { value: 1 },
      // How bright a point is as it leaves, in the air, and as it lands.
      uStart: { value: 0.35 },
      uMid: { value: 0.4 },
      uLand: { value: 0.75 },
      // A landed point's size (1 is a point as it leaves).
      uRest: { value: 1.25 },
      uGain: { value: 1 },
      // 1 while drawing into the glow buffer: landed light doesn't bloom, light in flight does.
      uGlowPass: { value: 0 },
      // How much landed light still blooms (the wordmark keeps its halo; a screen doesn't need one).
      uLandGlow: { value: 0.2 },
    },
    vertexShader: /* glsl */ `
      attribute vec3 aCol; attribute vec2 aEnd; attribute float aDelay; attribute float aRand;
      uniform mat4 uDst; uniform vec2 uDstSize;
      uniform sampler2D uTex; uniform float uHasTex;
      uniform float uProg; uniform float uTime; uniform float uScale; uniform float uMinPx;
      uniform vec3 uGlow; uniform float uLift; uniform float uSpread; uniform float uFrac;
      uniform float uStart; uniform float uMid; uniform float uLand; uniform float uRest; uniform float uGain;
      uniform float uGlowPass; uniform float uLandGlow;
      varying vec3 vCol; varying float vA;
      void main() {
        float t = clamp((uProg - aDelay * 0.5) / 0.5, 0.0, 1.0);
        float e = t * t * (3.0 - 2.0 * t);
        vec3 p0 = position;
        vec3 p1 = (uDst * vec4((aEnd - 0.5) * uDstSize, 0.0, 1.0)).xyz;
        vec3 rnd = vec3(fract(aRand * 91.7), fract(aRand * 53.3), fract(aRand * 27.1)) - 0.5;
        vec3 mid = mix(p0, p1, 0.5) + vec3(0.0, uLift * (0.4 + aRand), 0.0) + rnd * uSpread;
        vec3 p = mix(mix(p0, mid, e), mix(mid, p1, e), e);
        float s = sin(3.14159 * e);
        p += vec3(sin(uTime * 1.3 + aRand * 40.0), sin(uTime * 1.7 + aRand * 23.0), cos(uTime * 1.1 + aRand * 31.0)) * 0.03 * s;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        // A point swells in flight; its light spreads with it rather than adding up.
        float sz = mix(1.0, uRest, e) * (1.0 + 0.4 * s);
        float g = (e < 0.5 ? mix(uStart, uMid, smoothstep(0.0, 0.5, e)) : mix(uMid, uLand, smoothstep(0.5, 1.0, e))) * uGain * uRest * uRest / (sz * sz);
        if (uGlowPass > 0.5) g *= mix(1.0, uLandGlow, smoothstep(0.55, 0.95, e));
        vec3 target = uHasTex > 0.5 ? texture2D(uTex, aEnd).rgb : uGlow;
        // Its own colour as it leaves, warming to amber in the air, then the screen's pixel.
        vec3 lit = mix(aCol, uGlow, smoothstep(0.08, 0.45, e));
        vCol = mix(lit, target, smoothstep(0.5, 1.0, e)) * g;
        vA = smoothstep(0.0, 0.02, t) * step(aRand, uFrac);
        // Far points (a whole floor away) stay visible as sparks.
        gl_PointSize = max(sz * uScale / max(-mv.z, 0.05), uMinPx);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uOpacity;
      varying vec3 vCol; varying float vA;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        float a = smoothstep(0.5, 0.1, d) * vA * uOpacity;
        if (a < 0.003) discard;
        gl_FragColor = vec4(vCol, 1.0);
        #include <colorspace_fragment>
        // Premultiplied and alpha-free: pure added light.
        gl_FragColor = vec4(gl_FragColor.rgb * a, 0.0);
      }
    `,
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  points.renderOrder = 12;
  points.visible = false;

  let current: InkSpec | null = null;
  return {
    points,
    uniforms: mat.uniforms,
    /** Load a beat's particles (a no-op if it's the one already loaded). */
    use(spec: InkSpec) {
      if (current === spec) return;
      current = spec;
      (aStart.array as Float32Array).set(spec.start);
      (aCol.array as Float32Array).set(spec.color);
      (aEnd.array as Float32Array).set(spec.end);
      (aDelay.array as Float32Array).set(spec.delay);
      aStart.needsUpdate = aCol.needsUpdate = aEnd.needsUpdate = aDelay.needsUpdate = true;
    },
    dispose() {
      geo.dispose();
      mat.dispose();
    },
  };
}
