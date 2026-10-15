/**
 * GLSL for the 3D hero. Written in GLSL 1 style; three.js compiles it as
 * GLSL ES 3.00 on WebGL2, which is what allows the non-constant uniform-array
 * indexing in `place()`.
 *
 * The luminous blueprint lives here: lines are drawn as screen-space quads
 * with an anti-aliased core and a soft halo (so they glow even before bloom),
 * and every material reads the same handful of uniforms:
 *
 *   uDraw    edges draw in by distance from the core (a hot front = the
 *            plotter heads)
 *   uFillY   faces fill below a plane that rides up the stack
 *   uLayerY  the explode: each layer's height
 *   uLens    a screen-space circle inside which faces vanish and only the
 *            edges and construction remain (the hero lens, now in 3D)
 *   uXray    the whole site is X-rayed: pure wireframe
 */

const PLACE = /* glsl */ `
uniform float uLayerY[4];
uniform float uSpin[6];
vec3 place(vec3 p, float layer, float spin) {
  float a = uSpin[int(spin + 0.5)];
  float c = cos(a);
  float s = sin(a);
  p.xz = vec2(c * p.x - s * p.z, s * p.x + c * p.z);
  p.y += uLayerY[int(layer + 0.5)];
  return p;
}
`;

const LENS = /* glsl */ `
uniform vec4 uLens;
uniform vec2 uRes;
float lensMask() {
  vec2 q = (gl_FragCoord.xy / uRes - uLens.xy) * vec2(uRes.x / uRes.y, 1.0);
  float d = length(q);
  return (1.0 - smoothstep(uLens.z - 1.5 / uRes.y, uLens.z, d)) * uLens.w;
}
`;

const RIPPLE = /* glsl */ `
uniform vec4 uHits[4];
uniform float uTime;
// x: ring brightness, y: how red (fresh impact)
vec2 ripple(vec3 unit) {
  vec2 r = vec2(0.0);
  vec3 u = normalize(unit);
  for (int i = 0; i < 4; i++) {
    float age = uTime - uHits[i].w;
    if (age < 0.0 || age > 2.0) continue;
    float ang = acos(clamp(dot(u, uHits[i].xyz), -1.0, 1.0));
    float front = age * 1.55;
    float ring = exp(-pow((ang - front) / 0.075, 2.0)) * (1.0 - age / 2.0);
    float flash = exp(-ang * ang / 0.018) * exp(-age * 5.5);
    r.x += ring + flash * 2.4;
    r.y += flash * 2.0 + ring * (1.0 - smoothstep(0.0, 0.9, age));
  }
  return r;
}
`;

/* ─── Lines ─────────────────────────────────────────────────── */

export const LINE_VERT = /* glsl */ `
${PLACE}
uniform vec2 uRes;
uniform float uPx;
uniform float uNear;
uniform float uFillY;

attribute vec3 aA;
attribute vec3 aB;
attribute vec4 aI; // layer a, layer b, spin, kind
attribute vec4 aS; // intensity, dash period, duty, along

varying vec3 vW;
varying float vSide;
varying float vHalf;
varying float vT;
varying float vLen;
varying float vDepth;
varying vec4 vI;
varying vec4 vS;

float kindWidth(float k) {
  if (k < 0.5) return 1.45;  // edge
  if (k < 1.5) return 1.0;   // construction
  if (k < 2.5) return 1.2;   // path
  if (k < 3.5) return 1.0;   // dome
  if (k < 4.5) return 2.0;   // core
  if (k < 6.5) return 1.6;   // scan
  return 0.95;               // dimension
}

void main() {
  vI = aI;
  vS = aS;
  float kind = aI.w;
  vec3 wa = place(aA, aI.x, aI.z);
  vec3 wb = place(aB, aI.y, aI.z);
  if (abs(kind - 6.0) < 0.5) { wa.y = uFillY; wb.y = uFillY; }

  vec4 va = viewMatrix * vec4(wa, 1.0);
  vec4 vb = viewMatrix * vec4(wb, 1.0);
  // Trim to the near plane, or a segment that crosses it projects through
  // infinity (the camera flies through the stack at the end).
  float zn = -uNear;
  float ta = 0.0;
  float tb = 1.0;
  if (va.z > zn && vb.z > zn) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    vW = wa; vSide = 0.0; vHalf = 1.0; vT = 0.0; vLen = 0.0; vDepth = 0.0;
    return;
  }
  if (va.z > zn) ta = (va.z - zn) / (va.z - vb.z);
  if (vb.z > zn) tb = (va.z - zn) / (va.z - vb.z);
  vec4 va2 = mix(va, vb, ta);
  vec4 vb2 = mix(va, vb, tb);

  vec4 ca = projectionMatrix * va2;
  vec4 cb = projectionMatrix * vb2;
  vec2 sa = ca.xy / ca.w * 0.5 * uRes;
  vec2 sb = cb.xy / cb.w * 0.5 * uRes;
  vec2 d = sb - sa;
  float l = length(d);
  vec2 dir = l > 1e-4 ? d / l : vec2(1.0, 0.0);
  vec2 nrm = vec2(-dir.y, dir.x);

  float core = max(kindWidth(kind) * uPx, 1.0);
#ifdef SOFT
  float halo = 0.8;
#else
  float halo = 3.2 * uPx;
#endif
  float hw = core * 0.5 + halo;
  float end = position.x;
  vec4 c = end < 0.5 ? ca : cb;
  vec2 off = nrm * position.y * hw + dir * (end < 0.5 ? -halo : halo);
  c.xy += off / (0.5 * uRes) * c.w;
  // A hair towards the camera, so edges win against the faces they bound.
  c.z -= 0.0004 * c.w;
  gl_Position = c;

  float t = mix(ta, tb, end);
  vT = t;
  vW = mix(wa, wb, t);
  vSide = position.y * hw;
  vHalf = core * 0.5;
  vLen = length(wb - wa);
  vDepth = -(end < 0.5 ? va2.z : vb2.z);
}
`;

export const LINE_FRAG = /* glsl */ `
${LENS}
${RIPPLE}
uniform float uPx;
uniform vec3 uColor;
uniform vec3 uHot;
uniform vec3 uRed;
uniform float uDraw;
uniform vec3 uDrawO;
uniform float uFill;
uniform float uXray;
uniform float uScan;
uniform float uFogNear;
uniform float uFogFar;
uniform vec2 uNearFade;
uniform float uShell;
uniform float uGlobal;

varying vec3 vW;
varying float vSide;
varying float vHalf;
varying float vT;
varying float vLen;
varying float vDepth;
varying vec4 vI;
varying vec4 vS;

void main() {
  float kind = vI.w;
  float nearFade = smoothstep(uNearFade.x, uNearFade.y, vDepth);
  if (nearFade <= 0.0) discard;
  float side = abs(vSide);
  float core = 1.0 - smoothstep(vHalf - 0.7, vHalf + 0.7, side);
  float sig = 2.0 * uPx;
  float halo = exp(-side * side / (2.0 * sig * sig));
#ifdef SOFT
  float a = core;
#else
  float a = core + 0.2 * halo;
#endif

  // Dashes, continuous along the polyline. Data paths flow.
  float along = vS.w + vT * vLen;
  if (vS.y > 0.0) {
    float flow = abs(kind - 2.0) < 0.5 ? uTime * 0.55 : 0.0;
    float ph = fract(along / vS.y - flow);
    float aa = 0.06;
    a *= smoothstep(0.0, aa, ph) * (1.0 - smoothstep(vS.z - aa, vS.z, ph));
  }

  // Drawn in by distance from the core. The hot band at the reveal edge is
  // the plotter heads.
  float dist = length(vW - uDrawO);
  float reveal = 1.0 - smoothstep(uDraw - 0.12, uDraw + 0.02, dist);
  float front = exp(-pow((uDraw - dist) * 3.2, 2.0)) * reveal;

  vec3 col = uColor;
  float I = vS.x;
  float lens = lensMask();

  if (abs(kind - 4.0) < 0.5) {
    // The X: always drawn, hottest.
    col = mix(uColor, uHot, 0.88);
    reveal = 1.0;
    front = 0.0;
    I *= 1.1;
  } else if (abs(kind - 1.0) < 0.5 || abs(kind - 7.0) < 0.5) {
    // Construction belongs to the drawing: everywhere before the faces
    // fill, then only under the lens, and everywhere again in X-ray.
    float vis = max(max(1.0 - uFill, lens), uXray);
    a *= vis;
    I *= 0.62;
    col = mix(uColor, uHot, 0.15);
  } else if (abs(kind - 3.0) < 0.5) {
    vec3 unit = vec3(vW.x / DOME_R, (vW.y - DOME_BASE) / DOME_H, vW.z / DOME_R);
#ifdef SOFT
    vec2 r = vec2(0.0);
#else
    vec2 r = ripple(unit);
#endif
    I *= (0.75 + r.x * 1.6) * mix(0.35, 1.0, uShell);
    col = mix(col, uRed, clamp(r.y, 0.0, 1.0));
    col = mix(col, uHot, clamp(r.x * 0.35, 0.0, 0.6));
  } else if (abs(kind - 6.0) < 0.5) {
    a *= uScan;
    col = uHot;
    reveal = 1.0;
    front = 0.0;
  }

#ifdef HIDDEN
  // Hidden lines, as a drawing shows them: dashed and faint. Once the
  // system is solid they are simply hidden.
  if (uFill > 0.995) discard;
  float hd = fract(along / 0.15);
  a = core * smoothstep(0.0, 0.08, hd) * (1.0 - smoothstep(0.46, 0.54, hd));
  I *= 0.3 * (1.0 - uFill);
  front *= 0.25;
#endif

  // Under the lens the drawing runs a little hotter (whiter, not brighter:
  // the dome is dense enough already).
  col = mix(col, uHot, lens * 0.25);
  I *= 1.0 + lens * 0.08 + uXray * 0.2;

  float fog = 1.0 - 0.62 * smoothstep(uFogNear, uFogFar, vDepth);
  float alpha = (a * I * reveal + front * (core * 1.6 + halo * 0.9)) * fog * nearFade * uGlobal;
  col = mix(col, uHot, clamp(front, 0.0, 1.0));
  gl_FragColor = vec4(col, alpha);
  #include <colorspace_fragment>
}
`;

/* ─── Faces ──────────────────────────────────────────────────── */

export const FACE_VERT = /* glsl */ `
${PLACE}
attribute float aLayer;
attribute float aSpin;
attribute float aTone;
varying vec3 vW;
varying vec3 vN;
varying float vTone;
varying vec3 vLocal;
void main() {
  vec3 p = place(position, aLayer, aSpin);
  float a = uSpin[int(aSpin + 0.5)];
  float c = cos(a);
  float s = sin(a);
  vN = vec3(c * normal.x - s * normal.z, normal.y, s * normal.x + c * normal.z);
  vW = p;
  vLocal = position;
  vTone = aTone;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}
`;

export const FACE_FRAG = /* glsl */ `
${LENS}
uniform float uTime;
uniform float uFillY;
uniform float uXray;
uniform vec2 uNearFade;
uniform vec3 uBase;
uniform vec3 uRim;
uniform vec3 uHot;
uniform vec3 uBg;
uniform vec3 uCoreW;
uniform float uCoreGlow;
uniform float uFogNear;
uniform float uFogFar;
varying vec3 vW;
varying vec3 vN;
varying float vTone;
varying vec3 vLocal;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
}

void main() {
  // The lens looks through the surface at the drawing.
  if (lensMask() > 0.5) discard;
  // X-ray dissolves the surface, screen-door style; so does anything the
  // camera is about to fly through.
  float h = hash(floor(gl_FragCoord.xy));
  if (h < uXray) discard;
  if (h > smoothstep(uNearFade.x, uNearFade.y, length(cameraPosition - vW))) discard;
  // The system is built from the ground up: faces exist below the fill
  // plane. Above it they are still there in depth, unpainted, so the
  // drawing's hidden lines read as hidden.
  if (vW.y > uFillY) {
    gl_FragColor = vec4(0.0);
    return;
  }

  vec3 N = normalize(vN);
  if (!gl_FrontFacing) N = -N;
  vec3 V = normalize(cameraPosition - vW);
  float fr = pow(1.0 - max(dot(N, V), 0.0), 3.0);
  bool isCore = vTone > 2.5;

  float up = max(N.y, 0.0);
  vec3 col;
  if (isCore) {
    // The X: dark glass with a hot rim, so its edges carry the light.
    // (Linear light: a few thousandths of hot white already lifts navy a
    // long way once it is encoded for the screen.)
    col = uBase * (0.5 + 0.4 * up) + uRim * fr * 0.9;
    col += uHot * (0.006 + 0.004 * sin(uTime * 1.7));
  } else {
    col = uBase * (0.42 + 0.58 * up) * vTone;
    // Rim light belongs to silhouettes. By the fresnel term a broad top face
    // seen at a grazing angle is ALL rim, which washed the dive's finale
    // (the camera skimming the intelligence platform) out to lavender. Top
    // faces take only a trace of it.
    col += uRim * fr * mix(0.42, 0.07, up);
    // Panel tooth on top faces: a fine construction grid in the material.
    if (up > 0.9) {
      vec2 g = abs(fract(vW.xz * 2.0) - 0.5) / fwidth(vW.xz * 2.0);
      float line = 1.0 - min(min(g.x, g.y), 1.0);
      col += uRim * line * 0.035;
    }
    // The core lights what is near it: a pool, not a wash. (It was 0.05,
    // which turned the whole intelligence platform lavender in the dive.)
    float dc = length(vW - uCoreW);
    col += uHot * uCoreGlow * 0.014 / (1.0 + dc * dc * 1.4);
  }
  // Depth: far faces sink towards the ground colour.
  col = mix(col, uBg, 0.55 * smoothstep(uFogNear, uFogFar, length(cameraPosition - vW)));

  // The fill front glows as it passes: a hot seam round the sides.
  float band = exp(-pow((uFillY - vW.y) * 7.0, 2.0)) * (1.0 - 0.85 * abs(N.y));
  col += uHot * band * 0.5;

  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}
`;

/* ─── The trust boundary's shell ─────────────────────────────── */

export const SHELL_VERT = /* glsl */ `
${PLACE}
varying vec3 vW;
varying vec3 vN;
varying vec3 vUnit;
void main() {
  vec3 p = place(position, 1.0, 0.0);
  vW = p;
  vN = normal;
  vUnit = vec3(position.x / DOME_R, (position.y - DOME_BASE) / DOME_H, position.z / DOME_R);
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}
`;

export const SHELL_FRAG = /* glsl */ `
${LENS}
${RIPPLE}
uniform vec3 uColor;
uniform vec3 uHot;
uniform vec3 uRed;
uniform float uDraw;
uniform vec3 uDrawO;
uniform float uXray;
uniform float uShell;
uniform float uGlobal;
varying vec3 vW;
varying vec3 vN;
varying vec3 vUnit;
void main() {
  vec3 V = normalize(cameraPosition - vW);
  float fr = pow(1.0 - abs(dot(normalize(vN), V)), 2.4);
  float a = 0.018 + fr * 0.16;
  vec2 r = ripple(vUnit);
  a += r.x * 0.22;
  vec3 col = mix(uColor, uRed, clamp(r.y, 0.0, 1.0));
  col = mix(col, uHot, clamp(r.x * 0.3, 0.0, 0.5));
  float reveal = 1.0 - smoothstep(uDraw - 0.3, uDraw, length(vW - uDrawO));
  a *= reveal * (1.0 - lensMask()) * (1.0 - uXray * 0.7) * uShell * uGlobal;
  gl_FragColor = vec4(col, a);
  #include <colorspace_fragment>
}
`;

/* ─── Packets, threats, node glints ──────────────────────────── */

export const POINT_VERT = /* glsl */ `
uniform float uScale;
uniform float uPx;
attribute vec3 aColor;
attribute float aSize;
attribute float aAlpha;
varying vec3 vC;
varying float vA;
void main() {
  vec4 mv = viewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  float s = aSize * uScale / max(-mv.z, 0.05);
  gl_PointSize = clamp(s, 1.5 * uPx, 96.0 * uPx);
  vC = aColor;
  vA = aAlpha * (mv.z < -0.05 ? 1.0 : 0.0);
}
`;

export const POINT_FRAG = /* glsl */ `
uniform float uGlobal;
varying vec3 vC;
varying float vA;
void main() {
  vec2 q = gl_PointCoord * 2.0 - 1.0;
  float r2 = dot(q, q);
  if (r2 > 1.0) discard;
  float core = exp(-r2 * 14.0);
  float halo = exp(-r2 * 3.0) * 0.32;
  gl_FragColor = vec4(vC, (core + halo) * vA * uGlobal);
  #include <colorspace_fragment>
}
`;

/* ─── The construction floor ─────────────────────────────────── */

export const FLOOR_VERT = /* glsl */ `
uniform float uLayerY[4];
varying vec3 vW;
void main() {
  vec3 p = position;
  p.y += uLayerY[3];
  vW = p;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}
`;

export const FLOOR_FRAG = /* glsl */ `
uniform vec3 uColor;
uniform float uTime;
uniform float uDraw;
uniform vec3 uDrawO;
uniform float uGlobal;
varying vec3 vW;
float grid(vec2 p, float s) {
  vec2 q = p / s;
  vec2 g = abs(fract(q - 0.5) - 0.5) / fwidth(q);
  return 1.0 - min(min(g.x, g.y), 1.0);
}
void main() {
  float r = length(vW.xz);
  float fade = 1.0 - smoothstep(5.5, 17.0, r);
  float a = grid(vW.xz, 1.0) * 0.09 + grid(vW.xz, 5.0) * 0.2;
  // A slow survey ring, out from under the stack.
  float sweep = mod(uTime * 1.6, 22.0);
  a += exp(-pow((r - sweep) / 0.35, 2.0)) * 0.12 * smoothstep(3.0, 5.0, sweep) * (1.0 - sweep / 22.0);
  float reveal = 1.0 - smoothstep(uDraw - 0.5, uDraw, length(vW - uDrawO));
  gl_FragColor = vec4(uColor, a * fade * reveal * uGlobal);
  #include <colorspace_fragment>
}
`;

/* ─── The fill front: a sheet of light that rides up the stack ── */

export const SCAN_VERT = /* glsl */ `
uniform float uFillY;
varying vec2 vXZ;
void main() {
  vec3 p = position;
  p.y = uFillY;
  vXZ = p.xz;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}
`;

export const SCAN_FRAG = /* glsl */ `
uniform float uScan;
uniform float uHalf;
uniform float uGlobal;
uniform vec3 uColor;
uniform vec3 uHot;
varying vec2 vXZ;
void main() {
  // 0 at the centre, 1 at the frame (a square, like the platforms).
  vec2 q = abs(vXZ) / uHalf;
  float edge = max(q.x, q.y);
  float inside = 1.0 - smoothstep(0.97, 1.0, edge);
  // Brightest at its frame, a faint sheet inside, and fine rulings across it
  // so it reads as a drawn plane rather than a fog.
  float rim = exp(-pow((1.0 - edge) * 7.0, 2.0));
  float u = vXZ.x * 3.0;
  float rule = 1.0 - min(abs(fract(u) - 0.5) / max(fwidth(u), 1e-4), 1.0);
  float a = (0.028 + 0.2 * rim + 0.045 * rule) * inside * uScan * uGlobal;
  gl_FragColor = vec4(mix(uColor, uHot, rim * 0.7), a);
  #include <colorspace_fragment>
}
`;

/* ─── Motes: the air the system stands in ────────────────────── */

/* Animated entirely on the GPU: each mote rises slowly and sways about its
   seed, wrapping round a fixed column of space. No per-frame CPU work. */
export const MOTE_VERT = /* glsl */ `
uniform float uTime;
uniform float uScale;
uniform float uPx;
uniform float uFogNear;
uniform float uFogFar;
uniform float uMotes;
attribute vec4 aSeed; // phase, speed, size, alpha
varying float vA;
void main() {
  vec3 p = position;
  float t = uTime * aSeed.y;
  float y = mod(p.y + 7.0 + t * 0.16, 18.0) - 7.0;
  p.y = y;
  p.x += sin(t * 0.5 + aSeed.x) * 0.4;
  p.z += cos(t * 0.37 + aSeed.x * 1.7) * 0.4;
  vec4 mv = viewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  float d = -mv.z;
  gl_PointSize = clamp(aSeed.z * uScale / max(d, 0.05), 1.0 * uPx, 28.0 * uPx);
  float fog = 1.0 - 0.85 * smoothstep(uFogNear, uFogFar * 1.6, d);
  float near = smoothstep(0.25, 1.4, d);
  float wrap = smoothstep(-7.0, -5.0, y) * (1.0 - smoothstep(9.0, 11.0, y));
  vA = aSeed.w * fog * near * wrap * uMotes * (d > 0.05 ? 1.0 : 0.0);
}
`;

export const MOTE_FRAG = /* glsl */ `
uniform vec3 uColor;
uniform vec3 uHot;
varying float vA;
void main() {
  vec2 q = gl_PointCoord * 2.0 - 1.0;
  float r2 = dot(q, q);
  if (r2 > 1.0) discard;
  float core = exp(-r2 * 9.0);
  gl_FragColor = vec4(mix(uColor, uHot, core * 0.6), (core + exp(-r2 * 2.5) * 0.25) * vA);
  #include <colorspace_fragment>
}
`;

/* ─── Background ─────────────────────────────────────────────── */

export const BG_VERT = /* glsl */ `
void main() {
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

export const BG_FRAG = /* glsl */ `
uniform vec2 uRes;
uniform vec2 uGlowAt;
uniform vec3 uBg;
uniform vec3 uGlow;
uniform float uGlowAmt;
void main() {
  vec2 uv = gl_FragCoord.xy / uRes;
  vec2 d = (uv - uGlowAt) * vec2(uRes.x / uRes.y, 1.0);
  float g = exp(-dot(d, d) * 1.9);
  vec3 col = mix(uBg, uGlow, g * uGlowAmt);
  vec2 v = uv - 0.5;
  col *= 1.0 - dot(v, v) * 0.5;
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}
`;
