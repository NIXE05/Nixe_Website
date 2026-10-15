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
 *   uFillY   faces fill below a plane that rides up the stack: the drawing
 *            becomes the system, lit and solid, and its lines become seams
 *   uLayerY  the explode: each layer's height
 *   uLens    a screen-space circle inside which faces vanish and only the
 *            edges and construction remain (the hero lens, now in 3D)
 *   uXray    the whole site is X-rayed: pure wireframe
 *   uFin     the finale: the X's own construction is drafted round it
 *
 * NaN safety. One NaN anywhere is spread to every pixel by the bloom's blur,
 * which blanks the whole canvas for a frame. So: no pow() of a base that can
 * go negative (a Gaussian is exp(-q * q), never exp(-pow(q, 2.0))), every
 * fresnel base is clamped to [0, 1] (|dot| of two unit vectors can round to
 * a hair over 1), and every fwidth() divisor has a floor.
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
uniform float uHitKind[4];
uniform float uTime;
// x: ring brightness, y: how red, z: how hot. A threat's impact flares red
// and white; an input the boundary inspected (the visitor's pointer) sends
// a gentle blue ring across it.
vec3 ripple(vec3 unit) {
  vec3 r = vec3(0.0);
  vec3 u = normalize(unit);
  for (int i = 0; i < 4; i++) {
    float age = uTime - uHits[i].w;
    if (age < 0.0 || age > 2.0) continue;
    float ang = acos(clamp(dot(u, uHits[i].xyz), -1.0, 1.0));
    float q = (ang - age * 1.55) / 0.075;
    float ring = exp(-q * q) * (1.0 - age / 2.0);
    float flash = exp(-ang * ang / 0.018) * exp(-age * 5.5);
    float threat = 1.0 - uHitKind[i];
    r.x += ring * mix(0.85, 1.0, threat) + flash * mix(0.35, 2.4, threat);
    r.y += (flash * 2.0 + ring * (1.0 - smoothstep(0.0, 0.9, age))) * threat;
    r.z += ring * mix(0.6, 1.0, threat) + flash * 2.4 * threat;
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
uniform float uCoreLineW;
uniform float uCoreHalo;

attribute vec3 aA;
attribute vec3 aB;
attribute vec4 aI; // layer a, layer b, spin, kind
attribute vec4 aS; // intensity, dash period, duty, along
attribute float aO; // finale order (MARK lines)

varying vec3 vW;
varying float vSide;
varying float vHalf;
varying float vT;
varying float vLen;
varying float vDepth;
varying float vO;
varying vec4 vI;
varying vec4 vS;

float kindWidth(float k) {
  if (k < 0.5) return 1.45;  // edge
  if (k < 1.5) return 1.0;   // construction
  if (k < 2.5) return 1.2;   // path
  if (k < 3.5) return 1.0;   // dome
  if (k < 4.5) return uCoreLineW; // core
  if (k < 6.5) return 1.6;   // scan
  if (k < 7.5) return 0.95;  // dimension
  return 1.3;                // the mark's construction
}

void main() {
  vI = aI;
  vS = aS;
  vO = aO;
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
  // (A phone's X is small: a full halo on every one of its edges merges
  // them into one glow.)
  if (abs(kind - 4.0) < 0.5) halo *= uCoreHalo;
#endif
  float hw = core * 0.5 + halo;
  float end = position.x;
  vec4 c = end < 0.5 ? ca : cb;
  vec2 off = nrm * position.y * hw + dir * (end < 0.5 ? -halo : halo);
  c.xy += off / (0.5 * uRes) * c.w;
  // A hair towards the camera, so edges win against the faces they bound.
  c.z -= 0.0004 * c.w;
  // The mark's dimensions are drawn over everything (duty > 1 flags them):
  // they hang in front of the X, and the angle dips below the platform.
  if (abs(kind - 8.0) < 0.5 && aS.z > 1.5) c.z = -0.999 * c.w;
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
uniform float uLineDim;
uniform float uFin;
uniform float uFinDim;
uniform float uLayerA[4];
uniform float uCoreCons;

varying vec3 vW;
varying float vSide;
varying float vHalf;
varying float vT;
varying float vLen;
varying float vDepth;
varying float vO;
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
  float fq = (uDraw - dist) * 3.2;
  float front = exp(-fq * fq) * reveal;
  float pen = 0.0;

  vec3 col = uColor;
  float I = vS.x;
  float lens = lensMask();
  // Once the system is solid its lines are seams on a surface, not neon;
  // the lens looks through to the drawing at full strength.
  float seam = mix(uLineDim, 1.0, lens);
  // In the finale everything but the X and its drawing steps back.
  float back = mix(1.0, 0.32, uFinDim);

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
    I *= 0.62 * back;
    // The X's own construction, at rest: quieter where the X is small.
    if (abs(vI.z - 4.0) < 0.5) I *= uCoreCons;
    col = mix(uColor, uHot, 0.15);
  } else if (abs(kind - 8.0) < 0.5) {
    // The mark's construction, drafted round the X as the dive arrives:
    // each line runs out from its start when uFin reaches its turn, with a
    // plotter head at its tip.
    float lp = clamp((uFin - vO) / 0.3, 0.0, 1.0);
    float tip = (vT - lp) * vLen;
    a *= 1.0 - smoothstep(-0.004, 0.0, tip);
    float pq = tip / 0.03;
    pen = exp(-pq * pq) * step(0.001, lp) * (1.0 - step(0.999, lp));
    I *= 1.25;
    col = mix(uColor, uHot, 0.24);
    reveal = 1.0;
    front = 0.0;
  } else if (abs(kind - 3.0) < 0.5) {
    vec3 unit = vec3(vW.x / DOME_R, (vW.y - DOME_BASE) / DOME_H, vW.z / DOME_R);
#ifdef SOFT
    vec3 r = vec3(0.0);
#else
    vec3 r = ripple(unit);
#endif
    I *= (0.75 + r.x * 1.6) * mix(0.35, 1.0, uShell) * mix(1.0, 0.2, uFinDim);
    col = mix(col, uRed, clamp(r.y, 0.0, 1.0));
    col = mix(col, uHot, clamp(r.z * 0.35, 0.0, 0.6));
  } else if (abs(kind - 6.0) < 0.5) {
    a *= uScan;
    col = uHot;
    reveal = 1.0;
    front = 0.0;
  } else if (kind < 0.5) {
    // Edges: seams, once the faces are solid.
    I *= seam * back;
  } else {
    // Data paths stay lit: they are what is running.
    I *= back;
  }

#ifdef HIDDEN
  // Hidden lines, as a drawing shows them: dashed and faint. Once the
  // system is solid they are simply hidden.
  if (uFill > 0.995 || abs(kind - 8.0) < 0.5) discard;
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
  fog *= mix(uLayerA[int(vI.x + 0.5)], uLayerA[int(vI.y + 0.5)], vT);
  float alpha = (a * I * reveal + front * (core * 1.6 + halo * 0.9) + pen * (core * 2.4 + halo * 1.6)) * fog * nearFade * uGlobal;
  col = mix(col, uHot, clamp(front + pen, 0.0, 1.0));
  gl_FragColor = vec4(col, alpha);
  #include <colorspace_fragment>
}
`;

/* ─── Faces ──────────────────────────────────────────────────── */

export const FACE_VERT = /* glsl */ `
${PLACE}
attribute float aLayer;
attribute float aSpin;
attribute float aKind;
attribute vec2 aBoxY; // the box's centre height and half height (local)
varying vec3 vW;
varying vec3 vN;
varying vec3 vLocalN;
varying vec3 vLocal;
varying float vKind;
varying float vLayer;
varying float vSy;
void main() {
  vec3 p = place(position, aLayer, aSpin);
  float a = uSpin[int(aSpin + 0.5)];
  float c = cos(a);
  float s = sin(a);
  vN = vec3(c * normal.x - s * normal.z, normal.y, s * normal.x + c * normal.z);
  vLocalN = normal;
  vW = p;
  vLocal = position;
  vKind = aKind;
  vLayer = aLayer;
  vSy = (position.y - aBoxY.x) / max(aBoxY.y, 1e-3);
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}
`;

export const FACE_FRAG = /* glsl */ `
${LENS}
uniform float uTime;
uniform float uSpin[6];
uniform float uFillY;
uniform float uBand;
uniform float uXray;
uniform vec2 uNearFade;
uniform vec3 uTop;
uniform vec3 uSky;
uniform float uSkyAmt;
uniform vec3 uSide;
uniform vec3 uRim;
uniform vec3 uColor;
uniform vec3 uHot;
uniform vec3 uNode;
uniform vec3 uBg;
uniform vec3 uCoreW;
uniform float uCoreGlow;
uniform float uEmit;
uniform float uFaceDim;
uniform float uLayerA[4];
uniform float uFinX;
uniform float uFogNear;
uniform float uFogFar;
varying vec3 vW;
varying vec3 vN;
varying vec3 vLocalN;
varying vec3 vLocal;
varying float vKind;
varying float vLayer;
varying float vSy;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
}
// Anti-aliased masks in a face's own units.
float boxm(vec2 p, vec2 c, vec2 hs, float aa) {
  vec2 d = abs(p - c) - hs;
  return 1.0 - smoothstep(-aa, aa, max(d.x, d.y));
}
float ringm(float r, float r0, float r1, float aa) {
  return smoothstep(r0 - aa, r0 + aa, r) * (1.0 - smoothstep(r1 - aa, r1 + aa, r));
}
// Lit dashes round a ring: n per turn, lit for \`duty\` of each, turning by \`a0\`.
float arcs(float ang, float a0, float n, float duty) {
  float f = fract((ang - a0) * n / 6.2831853);
  return smoothstep(0.0, 0.03, f) * (1.0 - smoothstep(duty - 0.03, duty, f));
}

// What lights a product tile's top: its screen, matching the glyph drawn on
// it (model.ts): a phone, a bar chart, rows, a ring.
float tileGlyph(vec2 lc, int glyph, float aa, float seed) {
  float m = 0.0;
  if (glyph == 0) {
    float scr = boxm(lc, vec2(0.0), vec2(0.2, 0.36), aa);
    m += scr * 0.2;
    m += boxm(lc, vec2(0.0, -0.17), vec2(0.15, 0.07), aa) * 0.42;
    for (int i = 0; i < 3; i++) {
      float z = 0.0 + float(i) * 0.1;
      m += boxm(lc, vec2(-0.04, z), vec2(0.11, 0.018), aa) * 0.5;
    }
  } else if (glyph == 1) {
    float s = 0.86 + 0.14 * sin(uTime * 1.7 + seed);
    m += boxm(lc, vec2(-0.3, 0.34 - 0.15), vec2(0.055, 0.15), aa) * 0.62 * s;
    m += boxm(lc, vec2(0.0, 0.34 - 0.275), vec2(0.055, 0.275), aa) * 0.8 * s;
    m += boxm(lc, vec2(0.3, 0.34 - 0.21), vec2(0.055, 0.21), aa) * 0.7 * s;
  } else if (glyph == 2) {
    for (int i = 0; i < 4; i++) {
      float z = -0.3 + float(i) * 0.2;
      float x1 = i == 3 ? 0.05 : 0.38;
      m += boxm(lc, vec2((x1 - 0.38) * 0.5, z), vec2((x1 + 0.38) * 0.5, 0.024), aa) * (i == 0 ? 0.75 : 0.45);
    }
  } else {
    float r = length(lc);
    m += ringm(r, 0.245, 0.315, aa) * 0.4;
    float sw = fract(atan(lc.y, lc.x) / 6.2831853 - uTime * 0.12 + seed);
    m += ringm(r, 0.245, 0.315, aa) * smoothstep(0.7, 1.0, sw) * 0.7;
    m += (1.0 - smoothstep(0.06 - aa, 0.06 + aa, r)) * 0.8;
  }
  return m;
}

void main() {
  // The lens looks through the surface at the drawing.
  if (lensMask() > 0.5) discard;
  // X-ray dissolves the surface, screen-door style; so does anything the
  // camera is about to fly through.
  float h = hash(floor(gl_FragCoord.xy));
  if (h < uXray) discard;
  if (h > min(smoothstep(uNearFade.x, uNearFade.y, length(cameraPosition - vW)), uLayerA[int(vLayer + 0.5)])) discard;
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
  float ndv = clamp(dot(N, V), 0.0, 1.0);
  float fr = 1.0 - ndv;
  fr = fr * fr * fr;
  float up = clamp(N.y, 0.0, 1.0);
  bool top = up > 0.9;
  float kind = vKind;
  vec3 col;

  if (kind > 3.5) {
    // The X: dark glass with a hot rim, so its edges carry the light.
    // (Linear light: a few thousandths of hot white already lifts navy a
    // long way once it is encoded for the screen.)
    col = uSide * (0.9 + 0.4 * up) + uRim * fr * 0.9;
    col += uHot * (0.006 + 0.004 * sin(uTime * 1.7));
    // The finale: as the camera arrives the X lights to pearl, the mark's
    // own colour on the night plate, with the node in blue at its crossing.
    float face = step(0.9, abs(vLocalN.z));
    vec2 q = vLocal.xy - vec2(0.0, CORE_Y);
    float nd = length(q);
    float aa = max(fwidth(nd), 1e-4);
    float node = (1.0 - smoothstep(NODE_R - aa, NODE_R + aa, nd)) * face;
    // Pearl, a touch brighter towards the cap line, as if lit from above.
    vec3 lit = mix(uHot * (0.8 + 0.14 * clamp(vSy * 0.5 + 0.5, 0.0, 1.0)), uRim * 0.5, (1.0 - face) * 0.8);
    col = mix(col, lit, uFinX);
    col = mix(col, uNode, node * uFinX);
  } else {
    if (top) {
      // A finished top is glossy: a dark base lit from above, plus the
      // studio's sky in reflection, strongest at grazing angles (Schlick),
      // so every platform brightens towards its far edge.
      float f5 = 1.0 - ndv;
      f5 = f5 * f5 * f5 * f5 * f5;
      vec3 R = reflect(-V, N);
      // (The studio has a floor: a reflection skimming the horizon, as the
      // dive does over the platforms, is dark, not a sheet of sky.)
      vec3 sky = uSky * uSkyAmt * (0.55 + 0.45 * smoothstep(-0.2, 0.6, R.y)) * smoothstep(0.03, 0.16, R.y);
      col = uTop + sky * (0.06 + 0.94 * f5);
      vec2 gp = vW.xz * 2.0;
      vec2 g = abs(fract(gp) - 0.5) / max(fwidth(gp), vec2(1e-4));
      col += uRim * (1.0 - min(min(g.x, g.y), 1.0)) * 0.035;
    } else {
      // Sides: darker, shading down, with a lit lip along the top.
      float sy = clamp(vSy * 0.5 + 0.5, 0.0, 1.0);
      col = uSide * (0.45 + 0.7 * sy) + uRim * fr * 0.32;
      col += uRim * smoothstep(0.8, 1.0, sy) * 0.09;
    }

    // Emissive detail: the system is running.
    float e = 0.0;
    float ao = 1.0;
    vec2 xz = vLocal.xz;
    float r = length(xz);
    float aa = max(fwidth(r), 1e-4) * 1.2;
    if (top) {
      if (kind < 0.5 && vLayer < 0.5) {
        // Security: the dial, lit. Its track and ticks turn with the rings.
        float ang = atan(xz.y, xz.x);
        float track = ringm(r, 2.47, 2.61, aa);
        float tick = abs(fract((ang - uSpin[1]) * 72.0 / 6.2831853) - 0.5);
        e += track * (0.3 + 1.0 * (1.0 - smoothstep(0.14, 0.24, tick)));
        e += ringm(r, 1.79, 1.91, aa) * arcs(ang, uSpin[2], 10.0, 0.74) * 0.75;
        e += ringm(r, 1.15, 1.25, aa) * arcs(ang, uSpin[3], 6.0, 0.8) * 0.95;
        e += (1.0 - smoothstep(0.0, 1.1, r)) * 0.14;
        // Contact shadow round the keyed core and the bastions.
        vec2 bq = abs(abs(xz) - RISER) - 0.21;
        float db = max(bq.x, bq.y);
        vec2 pq = abs(xz) - 0.46;
        float dp = max(pq.x, pq.y);
        ao = mix(0.55, 1.0, smoothstep(0.0, 0.2, min(db, dp)));
      } else if (kind < 0.5 && vLayer < 1.5) {
        // Intelligence: inside the trust boundary the floor is lit, from
        // the core out, with survey rings; its footing glows.
        float zone = 1.0 - smoothstep(DOME_R - 0.03, DOME_R + 0.02, r);
        float sr = abs(fract(r * 3.0) - 0.5) / max(fwidth(r * 3.0), 1e-4);
        e += zone * (0.34 * (1.0 - r / DOME_R) + 0.16 * (1.0 - min(sr, 1.0)));
        e += ringm(r, DOME_R - 0.1, DOME_R - 0.015, aa) * 1.0;
      } else if (kind < 0.5) {
        // Product: contact shadow round every tile.
        vec2 gi = clamp(floor(xz / PITCH + 0.5), -1.0, 1.0);
        vec2 tq = abs(xz - gi * PITCH) - 0.67;
        ao = mix(0.5, 1.0, smoothstep(0.0, 0.24, max(tq.x, tq.y)));
      } else if (kind < 1.5) {
        // Product: every tile is a screen.
        vec2 gi = floor(xz / PITCH + 0.5);
        vec2 lc = xz - gi * PITCH;
        int ti = int((gi.y + 1.0) * 3.0 + (gi.x + 1.0) + 0.5);
        int glyph = ti - (ti / 4) * 4;
        float a2 = max(max(fwidth(lc.x), fwidth(lc.y)), 1e-4);
        e += tileGlyph(lc, glyph, a2, float(ti) * 1.37) * 1.7;
      } else if (kind < 2.5) {
        // The keyed core: its keyhole is lit.
        e += (1.0 - smoothstep(0.1 - aa, 0.1 + aa, r)) * 1.6;
        e += boxm(xz, vec2(0.0, 0.19), vec2(0.045, 0.1), max(aa, 0.004)) * 1.6;
      } else {
        // Bastions: a status light each.
        vec2 bc = xz - sign(xz) * RISER;
        e += boxm(bc, vec2(0.0), vec2(0.08), max(aa, 0.004)) * (0.9 + 0.3 * sin(uTime * 2.3 + xz.x));
      }
    }
    col *= ao;
    col += mix(uColor, uHot, 0.3) * e * uEmit;

    // The core lights what is near it: a pool, not a wash.
    float dc = length(vW - uCoreW);
    col += uHot * uCoreGlow * 0.016 / (1.0 + dc * dc * 1.4);
    col *= uFaceDim;
  }
  // Depth: far faces sink towards the ground colour.
  col = mix(col, uBg, 0.55 * smoothstep(uFogNear, uFogFar, length(cameraPosition - vW)));

  // The fill front glows as it passes: a hot seam round the sides.
  float bq = (uFillY - vW.y) * 7.0;
  float band = exp(-bq * bq) * (1.0 - 0.85 * abs(N.y)) * uBand;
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
  // Clamped: head on, |dot| of two unit vectors can round to a hair over 1,
  // and pow() of a negative base is NaN (which the bloom spreads to every
  // pixel: the whole canvas went black for a frame).
  float fr = pow(clamp(1.0 - abs(dot(normalize(vN), V)), 0.0, 1.0), 2.4);
  float a = 0.018 + fr * 0.16;
  vec3 r = ripple(vUnit);
  a += r.x * 0.22;
  vec3 col = mix(uColor, uRed, clamp(r.y, 0.0, 1.0));
  col = mix(col, uHot, clamp(r.z * 0.3, 0.0, 0.5));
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
  float d = -mv.z;
  float s = aSize * uScale / max(d, 0.05);
  gl_PointSize = clamp(s, 1.5 * uPx, 160.0 * uPx);
  vC = aColor;
  // Anything about to pass the lens dissolves rather than smearing across it.
  vA = aAlpha * smoothstep(0.2, 0.9, d);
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
uniform float uFloor;
varying vec3 vW;
float grid(vec2 p, float s) {
  vec2 q = p / s;
  vec2 g = abs(fract(q - 0.5) - 0.5) / max(fwidth(q), vec2(1e-4));
  return 1.0 - min(min(g.x, g.y), 1.0);
}
void main() {
  float r = length(vW.xz);
  float fade = 1.0 - smoothstep(5.5, 17.0, r);
  float a = grid(vW.xz, 1.0) * 0.09 + grid(vW.xz, 5.0) * 0.2;
  // A slow survey ring, out from under the stack.
  float sweep = mod(uTime * 1.6, 22.0);
  float sq = (r - sweep) / 0.35;
  a += exp(-sq * sq) * 0.12 * smoothstep(3.0, 5.0, sweep) * (1.0 - sweep / 22.0);
  float reveal = 1.0 - smoothstep(uDraw - 0.5, uDraw, length(vW - uDrawO));
  gl_FragColor = vec4(uColor, a * fade * reveal * uGlobal * uFloor);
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
  float rq = (1.0 - edge) * 7.0;
  float rim = exp(-rq * rq);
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
