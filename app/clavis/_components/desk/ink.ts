import * as THREE from "three";

/**
 * INK → LIGHT: the night desk's one transformation. The ink on an object
 * (the register's handwriting, a chit, Form C; the brass of the key fobs)
 * lifts off it as particles, kindles into amber as it rises through the lamp
 * light, and lands dot by dot as the Clavis screen it becomes, coloured by
 * that screen's own pixels, in reading order. Then the real screen resolves
 * over it (DeskScene.ts). The same particles write the wordmark at the end.
 *
 * Everything moves on the GPU: each particle carries where it starts (a UV on
 * the source surface), where it lands (a UV on the target) and when it goes;
 * the vertex shader places it from the two planes' world matrices and one
 * progress value, so a frame costs the CPU a handful of uniforms.
 *
 * While a particle is still ink it is drawn over the paper like ink (it
 * covers): the writing lifts off dark and only kindles once it has risen and
 * spread. Lit, it only adds light. One blend does both: premultiplied colour
 * with an alpha that falls to zero as it lights up. Brightness is set per
 * phase (leaving, in the air, landing) because the same 40k points are
 * packed onto a few strokes of ink at the start and spread over a whole
 * screen at the end.
 */

export type InkSpec = {
  /** UVs on the source surface, 2 per particle. */
  start: Float32Array;
  /** UVs on the target, 2 per particle, matched to `start` in reading order. */
  end: Float32Array;
  /** When each particle leaves, 0…1. */
  delay: Float32Array;
  /** The reading-order key of each start, ascending: how far the source has lifted. */
  keys: Float32Array;
};

/** Reading order: lines top to bottom ("rows"), or a word left to right ("cols"). */
export type Order = "rows" | "cols";

/** Must match the erase in DeskScene.ts's page shader. */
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

/** UVs of the pixels of `img` that pass `test`, sampled `n` times (with jitter), read at `W` px wide. */
export function sampleUV(img: Img, n: number, test: (r: number, g: number, b: number, a: number) => boolean, seed = 1, W = 320): Float32Array {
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
  const out = new Float32Array(n * 2);
  const m = hits.length / 2;
  for (let k = 0; k < n; k++) {
    if (!m) {
      out[k * 2] = r();
      out[k * 2 + 1] = r();
      continue;
    }
    const j = Math.floor(r() * m) * 2;
    out[k * 2] = (hits[j] + r()) / W;
    out[k * 2 + 1] = 1 - (hits[j + 1] + r()) / H;
  }
  return out;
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

/** Starts scattered around points (the brass fobs on the key board), `sd` the spread in UV. */
export function aroundUV(points: [number, number][], n: number, sd: [number, number], seed = 5): Float32Array {
  const r = rand(seed);
  const out = new Float32Array(n * 2);
  for (let k = 0; k < n; k++) {
    const [u, v] = points[k % points.length];
    // Box–Muller, clamped to the surface.
    const a = Math.sqrt(-2 * Math.log(Math.max(1e-6, r())));
    const t = Math.PI * 2 * r();
    out[k * 2] = Math.min(1, Math.max(0, u + a * Math.cos(t) * sd[0]));
    out[k * 2 + 1] = Math.min(1, Math.max(0, v + a * Math.sin(t) * sd[1]));
  }
  return out;
}

/** Starts spread over rectangles [cu, cv, w, h] in UV (the finale's screens), by area. */
export function rectsUV(rects: [number, number, number, number][], n: number, seed = 9): Float32Array {
  const r = rand(seed);
  const areas = rects.map((q) => q[2] * q[3]);
  const total = areas.reduce((a, b) => a + b, 0) || 1;
  const out = new Float32Array(n * 2);
  for (let k = 0; k < n; k++) {
    let pick = r() * total;
    let i = 0;
    while (i < rects.length - 1 && pick > areas[i]) pick -= areas[i++];
    const [cu, cv, w, h] = rects[i];
    out[k * 2] = cu + (r() - 0.5) * w;
    out[k * 2 + 1] = cv + (r() - 0.5) * h;
  }
  return out;
}

/** Indices of `uv` in reading order: a bucket sort, so 40k particles cost a millisecond, not a frame. */
function order(uv: Float32Array, o: Order): Uint32Array {
  const n = uv.length / 2;
  const B = 4096;
  const bucket = new Uint16Array(n);
  const count = new Uint32Array(B + 1);
  for (let k = 0; k < n; k++) {
    const b = Math.min(B - 1, Math.max(0, Math.floor(keyOf(uv[k * 2], uv[k * 2 + 1], o) * B)));
    bucket[k] = b;
    count[b + 1]++;
  }
  for (let b = 0; b < B; b++) count[b + 1] += count[b];
  const out = new Uint32Array(n);
  for (let k = 0; k < n; k++) out[count[bucket[k]]++] = k;
  return out;
}

/**
 * Pair starts with ends in reading order, so what was written first lands
 * first and the target assembles in a sweep. `end` from gridUV is already in
 * reading order; sampled ends (the wordmark) are sorted with `sortEnd`.
 */
export function pair(start: Float32Array, end: Float32Array, opts: { sortEnd?: boolean; order?: Order; seed?: number } = {}): InkSpec {
  const n = start.length / 2;
  const o = opts.order ?? "rows";
  const r = rand(opts.seed ?? 7);
  const so = order(start, o);
  const eo = opts.sortEnd ? order(end, o) : null;
  const S = new Float32Array(n * 2);
  const E = new Float32Array(n * 2);
  const D = new Float32Array(n);
  const K = new Float32Array(n);
  for (let k = 0; k < n; k++) {
    const a = so[k];
    const b = eo ? eo[k] : k;
    S[k * 2] = start[a * 2];
    S[k * 2 + 1] = start[a * 2 + 1];
    E[k * 2] = end[b * 2];
    E[k * 2 + 1] = end[b * 2 + 1];
    D[k] = Math.min(1, (k / n) * 0.82 + r() * 0.18);
    K[k] = keyOf(S[k * 2], S[k * 2 + 1], o);
  }
  return { start: S, end: E, delay: D, keys: K };
}

/**
 * How far the source has lifted at a progress, as a reading-order key: the
 * page shader erases the writing up to it, in step with the particles leaving.
 * (Particle k leaves at progress 0.41·k/n + 0.09·rand, so the front is there.)
 */
export function liftedTo(spec: InkSpec, prog: number): number {
  if (prog <= 0) return -1;
  const n = spec.keys.length;
  const k = Math.floor((n * (2 * prog - 0.09)) / 0.82);
  if (k < 0) return -1;
  if (k >= n) return 2;
  return spec.keys[k];
}

export type Ink = ReturnType<typeof createInk>;

export function createInk(n: number) {
  const geo = new THREE.BufferGeometry();
  const aStart = new THREE.BufferAttribute(new Float32Array(n * 2), 2);
  const aEnd = new THREE.BufferAttribute(new Float32Array(n * 2), 2);
  const aDelay = new THREE.BufferAttribute(new Float32Array(n), 1);
  const aRand = new THREE.BufferAttribute(new Float32Array(n), 1);
  const r = rand(11);
  for (let k = 0; k < n; k++) aRand.setX(k, r());
  geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  geo.setAttribute("aStart", aStart);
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
      uSrc: { value: new THREE.Matrix4() },
      uSrcSize: { value: new THREE.Vector2(1, 1) },
      uDst: { value: new THREE.Matrix4() },
      uDstSize: { value: new THREE.Vector2(1, 1) },
      uTex: { value: null as THREE.Texture | null },
      uHasTex: { value: 0 },
      // A source that is itself an image (the old PMS's screen): each point starts as its own pixel.
      uSrcTex: { value: null as THREE.Texture | null },
      uHasSrcTex: { value: 0 },
      uProg: { value: 0 },
      uTime: { value: 0 },
      uScale: { value: 1 },
      uOpacity: { value: 0 },
      uInk: { value: new THREE.Color(0x1c2747) },
      uGlow: { value: new THREE.Color(0xf59e0b) },
      uLift: { value: 0.06 },
      uSpread: { value: 0.1 },
      uCurl: { value: 0 },
      uCover: { value: 1 },
      uFrac: { value: 1 },
      // How bright the light is as it leaves, in the air, and as it lands
      // (a point's brightness, before the pile-up of its neighbours).
      uStart: { value: 0.12 },
      uMid: { value: 0.4 },
      uLand: { value: 1 },
      // Where along its flight ink kindles into light (0 for sources that start as light).
      uLitAt: { value: 0.18 },
      uGain: { value: 1 },
      // A landed point's size (1 is a point of ink on the paper).
      uRest: { value: 1.25 },
      // 1 while drawing into the glow buffer: landed light doesn't bloom, light in flight does.
      uGlowPass: { value: 0 },
      // How much landed light still blooms (the wordmark keeps its halo; a screen doesn't need one).
      uLandGlow: { value: 0.2 },
    },
    vertexShader: /* glsl */ `
      attribute vec2 aStart; attribute vec2 aEnd; attribute float aDelay; attribute float aRand;
      uniform mat4 uSrc; uniform vec2 uSrcSize; uniform mat4 uDst; uniform vec2 uDstSize;
      uniform sampler2D uTex; uniform float uHasTex; uniform sampler2D uSrcTex; uniform float uHasSrcTex;
      uniform float uProg; uniform float uTime; uniform float uScale;
      uniform vec3 uInk; uniform vec3 uGlow; uniform float uLift; uniform float uSpread; uniform float uCurl; uniform float uFrac;
      uniform float uCover; uniform float uStart; uniform float uMid; uniform float uLand; uniform float uLitAt; uniform float uGain;
      uniform float uRest; uniform float uGlowPass; uniform float uLandGlow;
      varying vec3 vCol; varying float vA; varying float vLit;
      void main() {
        float t = clamp((uProg - aDelay * 0.5) / 0.5, 0.0, 1.0);
        float e = t * t * (3.0 - 2.0 * t);
        // The register's page curls up toward the spine; start on the paper, not under it.
        float cz = uCurl * (0.022 * exp(-aStart.x * 9.0) + 0.004 * sin(aStart.x * 3.14159)) + 0.0015;
        vec3 p0 = (uSrc * vec4((aStart - 0.5) * uSrcSize, cz, 1.0)).xyz;
        vec3 p1 = (uDst * vec4((aEnd - 0.5) * uDstSize, 0.0, 1.0)).xyz;
        vec3 rnd = vec3(fract(aRand * 91.7), fract(aRand * 53.3), fract(aRand * 27.1)) - 0.5;
        vec3 mid = mix(p0, p1, 0.5) + vec3(0.0, uLift * (0.4 + aRand), 0.0) + rnd * uSpread;
        vec3 p = mix(mix(p0, mid, e), mix(mid, p1, e), e);
        float s = sin(3.14159 * e);
        p += vec3(sin(uTime * 1.3 + aRand * 40.0), sin(uTime * 1.7 + aRand * 23.0), cos(uTime * 1.1 + aRand * 31.0)) * 0.008 * s;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        // A point grows from a speck of ink to its landed size and swells in
        // flight; its light spreads with it rather than adding up.
        float sz = mix(1.0, uRest, e) * (1.0 + 0.4 * s);
        float g = (e < 0.5 ? mix(uStart, uMid, smoothstep(0.0, 0.5, e)) : mix(uMid, uLand, smoothstep(0.5, 1.0, e))) * uGain * uRest * uRest / (sz * sz);
        if (uGlowPass > 0.5) g *= mix(1.0, uLandGlow, smoothstep(0.55, 0.95, e));
        vec3 target = uHasTex > 0.5 ? texture2D(uTex, aEnd).rgb : uGlow;
        vec3 lit = mix(uGlow, target, smoothstep(0.5, 1.0, e)) * g;
        vLit = smoothstep(uLitAt, uLitAt + 0.25, e);
        // Ink stays ink (dark, and covering the paper) until it kindles; light starts dim where it is dense.
        vec3 ink = uHasSrcTex > 0.5 ? texture2D(uSrcTex, aStart).rgb : uInk;
        vCol = mix(uCover > 0.5 ? ink : ink * g, lit, vLit);
        vA = smoothstep(0.0, 0.02, t) * step(aRand, uFrac);
        gl_PointSize = sz * uScale / -mv.z;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uOpacity; uniform float uCover;
      varying vec3 vCol; varying float vA; varying float vLit;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        float a = smoothstep(0.5, 0.1, d) * vA * uOpacity;
        if (a < 0.003) discard;
        gl_FragColor = vec4(vCol, 1.0);
        #include <colorspace_fragment>
        gl_FragColor = vec4(gl_FragColor.rgb * a, a * uCover * (1.0 - vLit));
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
      (aEnd.array as Float32Array).set(spec.end);
      (aDelay.array as Float32Array).set(spec.delay);
      aStart.needsUpdate = aEnd.needsUpdate = aDelay.needsUpdate = true;
    },
    dispose() {
      geo.dispose();
      mat.dispose();
    },
  };
}
