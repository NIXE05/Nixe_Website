import * as THREE from "three";

import { loadCities, type Cities } from "@/app/pico/_globe/cities";

import { AMBER, GOLD, IVORY, LAND, clamp01, ease, measurer, setName, type Act, type Box } from "./stage.ts";
import { HOME, REGIONS, angle, arcPoints, regionOf, unitOf } from "./world.ts";

/**
 * Sivaram, "Connected" (his company builds enterprise software for clients in India, Europe and the US): a globe of
 * dots, one for each of the 3,274 cities Pico ships with (Natural Earth, public domain; app/pico/_globe/cities.ts),
 * turned to Coimbatore, where his company is. Arcs leave it for India, Europe and the US, and as each lands, that
 * region's cities light up. The globe turns to follow them; then every dot lifts off and pours into his name, the
 * world's west to its left and its east to its right, and the dots of the three regions keep their light in it. The
 * pointer pushes the dots of the name aside.
 *
 * Points on the shared WebGL canvas; every position is worked out in the shader from the act's clock.
 */

const ARCS = [
  { a: 450, b: 950 },
  { a: 900, b: 1750 },
  { a: 1150, b: 2350 },
];
const MORPH = { a: 2450, b: 3500 };
const CAM_Z = 12;
const FOV = 30;
const ARC_N = 120;
const DEG = Math.PI / 180;

const SPIN = /* glsl */ `
uniform float uRot;
uniform float uTilt;
vec3 spin(vec3 v) {
  float c = cos(uRot), s = sin(uRot);
  v = vec3(v.x * c + v.z * s, v.y, -v.x * s + v.z * c);
  float ct = cos(uTilt), st = sin(uTilt);
  return vec3(v.x, v.y * ct - v.z * st, v.y * st + v.z * ct);
}
`;

const DOT_FRAG = /* glsl */ `
varying vec4 vCol;
void main() {
  float a = smoothstep(0.5, 0.3, length(gl_PointCoord - 0.5));
  if (a <= 0.0) discard;
  gl_FragColor = vec4(vCol.rgb, vCol.a * a);
}
`;

const CITY_VERT = /* glsl */ `
${SPIN}
attribute vec3 aGlobe;
attribute vec3 aName;
attribute float aSize;
attribute float aLitAt;
attribute float aDelay;
attribute float aLine;
attribute float aRnd;
uniform float uE;
uniform float uR;
uniform float uMorph;
uniform float uFade;
uniform float uDpr;
uniform float uNameSize;
uniform vec3 uCenter;
uniform vec3 uPtr;
uniform float uPtrR;
uniform vec3 uIvory;
uniform vec3 uGold;
uniform vec3 uAmber;
varying vec4 vCol;
void main() {
  vec3 q = spin(aGlobe);
  float m = clamp((uMorph - aDelay) / 0.6, 0.0, 1.0);
  m = m * m * (3.0 - 2.0 * m);
  vec3 pos = mix(q * uR + uCenter, aName, m);
  pos.z += sin(m * 3.14159) * uR * 0.7;
  vec2 d = pos.xy - uPtr.xy;
  float dl = max(length(d), 1e-4);
  pos.xy += d / dl * uPtr.z * m * uPtrR * 0.5 * (1.0 - smoothstep(0.0, uPtrR, dl));
  pos.xy += m * 0.003 * uR * vec2(sin(uE * 0.0013 + aRnd * 40.0), cos(uE * 0.0011 + aRnd * 30.0));
  vec4 mv = modelViewMatrix * vec4(pos, 1.0);
  gl_Position = projectionMatrix * mv;
  float lit = aLitAt < 0.0 ? 0.0 : smoothstep(aLitAt, aLitAt + 260.0, uE);
  gl_PointSize = mix(aSize * (1.0 + 0.5 * lit), uNameSize, m) * uDpr * (${CAM_Z.toFixed(1)} / -mv.z);
  float front = mix(0.1 + 0.9 * smoothstep(-0.12, 0.2, q.z), 1.0, m);
  vec3 globe = mix(uIvory * 0.7, uAmber, lit);
  vec3 name = mix(mix(uIvory, uGold, aLine), uAmber, lit * 0.55);
  float twinkle = 1.0 - m * 0.16 * (0.5 + 0.5 * sin(uE * 0.004 + aRnd * 60.0));
  vCol = vec4(mix(globe, name, m), uFade * front * mix(0.62 + 0.38 * lit, 1.0, m) * twinkle);
}
`;

const ARC_VERT = /* glsl */ `
${SPIN}
attribute float aT;
attribute float aArc;
uniform float uE;
uniform float uR;
uniform float uDpr;
uniform float uFade;
uniform vec3 uCenter;
uniform vec3 uProg;
uniform vec3 uLand;
uniform vec3 uAmber;
varying vec4 vCol;
void main() {
  vec3 q = spin(position);
  vec4 mv = modelViewMatrix * vec4(q * uR + uCenter, 1.0);
  gl_Position = projectionMatrix * mv;
  float prog = aArc < 0.5 ? uProg.x : aArc < 1.5 ? uProg.y : uProg.z;
  float land = aArc < 0.5 ? uLand.x : aArc < 1.5 ? uLand.y : uLand.z;
  float head = prog < 1.0 ? smoothstep(prog - 0.16, prog, aT) : 0.0;
  float pulse = uE > land ? smoothstep(0.07, 0.0, abs(aT - fract((uE - land) / 1100.0))) : 0.0;
  float glow = max(head, pulse);
  float behind = step(q.z, 0.0) * (1.0 - smoothstep(0.98, 1.04, length(q.xy)));
  gl_PointSize = (2.8 + 3.2 * glow) * uDpr * (${CAM_Z.toFixed(1)} / -mv.z);
  vCol = vec4(mix(uAmber, vec3(1.0, 0.93, 0.78), glow), step(aT, prog) * (0.7 + 0.3 * glow) * (1.0 - 0.85 * behind) * uFade);
}
`;

const HOME_VERT = /* glsl */ `
${SPIN}
uniform float uR;
uniform float uDpr;
uniform vec3 uCenter;
varying float vFront;
void main() {
  vec3 q = spin(position);
  vFront = smoothstep(-0.05, 0.15, q.z);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(q * uR + uCenter, 1.0);
  gl_PointSize = 34.0 * uDpr;
}
`;

const HOME_FRAG = /* glsl */ `
uniform float uE;
uniform float uFade;
uniform vec3 uAmber;
varying float vFront;
void main() {
  float r = length(gl_PointCoord - 0.5);
  float ph = fract(uE / 1300.0);
  float ring = smoothstep(0.035, 0.0, abs(r - (0.08 + 0.38 * ph))) * (1.0 - ph);
  float core = smoothstep(0.1, 0.05, r);
  float a = max(ring * 0.8, core) * uFade * vFront;
  if (a <= 0.0) discard;
  gl_FragColor = vec4(uAmber, a);
}
`;

export function connected(
  renderer: THREE.WebGLRenderer,
  p: { first: string; last: string; family: string; onStatus: (s: string) => void },
): Act {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 100);
  camera.position.set(0, 0, CAM_Z);
  const worldH = 2 * CAM_Z * Math.tan((FOV / 2) * DEG);
  const v3 = (c: readonly number[]) => new THREE.Vector3(c[0], c[1], c[2]);
  const shared = {
    uE: { value: 0 },
    uRot: { value: 0 },
    uTilt: { value: 0.4 },
    uR: { value: 1 },
    uDpr: { value: 1 },
    uCenter: { value: new THREE.Vector3() },
    uAmber: { value: v3(AMBER) },
  };
  const cityU = {
    ...shared,
    uMorph: { value: 0 },
    uFade: { value: 0 },
    uNameSize: { value: 4 },
    uPtr: { value: new THREE.Vector3(0, 0, 0) },
    uPtrR: { value: 1 },
    uIvory: { value: v3(IVORY) },
    uGold: { value: v3(GOLD) },
  };
  const arcU = { ...shared, uFade: { value: 0 }, uProg: { value: new THREE.Vector3() }, uLand: { value: new THREE.Vector3(...ARCS.map((a) => a.b)) } };
  const homeU = { ...shared, uFade: { value: 0 } };
  const mat = (vertexShader: string, fragmentShader: string, uniforms: Record<string, THREE.IUniform>) =>
    new THREE.ShaderMaterial({ uniforms, vertexShader, fragmentShader, transparent: true, depthTest: false, depthWrite: false });

  // The arcs and Coimbatore's marker need no data, so they are made at once.
  const home = unitOf(HOME.lat, HOME.lon);
  const ends = REGIONS.map((r) => unitOf(r.lat, r.lon));
  const arcPos = new Float32Array(ARC_N * 3 * ends.length);
  const arcT = new Float32Array(ARC_N * ends.length);
  const arcI = new Float32Array(ARC_N * ends.length);
  ends.forEach((e, k) => {
    arcPos.set(arcPoints(home, e, ARC_N), k * ARC_N * 3);
    for (let i = 0; i < ARC_N; i++) {
      arcT[k * ARC_N + i] = i / (ARC_N - 1);
      arcI[k * ARC_N + i] = k;
    }
  });
  const arcGeo = new THREE.BufferGeometry();
  arcGeo.setAttribute("position", new THREE.BufferAttribute(arcPos, 3));
  arcGeo.setAttribute("aT", new THREE.BufferAttribute(arcT, 1));
  arcGeo.setAttribute("aArc", new THREE.BufferAttribute(arcI, 1));
  const arcMat = mat(ARC_VERT, DOT_FRAG, arcU);
  const arcs = new THREE.Points(arcGeo, arcMat);
  arcs.frustumCulled = false;
  arcs.renderOrder = 1;
  const homeGeo = new THREE.BufferGeometry();
  homeGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(home), 3));
  const homeMat = mat(HOME_VERT, HOME_FRAG, homeU);
  const homePt = new THREE.Points(homeGeo, homeMat);
  homePt.frustumCulled = false;
  homePt.renderOrder = 2;
  scene.add(arcs, homePt);

  // The cities, once they are here.
  const cityGeo = new THREE.BufferGeometry();
  const cityMat = mat(CITY_VERT, DOT_FRAG, cityU);
  const cities = new THREE.Points(cityGeo, cityMat);
  cities.frustumCulled = false;
  let n = 0;
  let lonOf = new Float32Array(0);
  let rnd = new Float32Array(0);
  let ready = false;

  const build = (c: Cities | null) => {
    n = c ? c.n : 2400;
    const globe = new Float32Array(n * 3);
    const size = new Float32Array(n);
    const litAt = new Float32Array(n);
    lonOf = new Float32Array(n);
    rnd = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      let lat: number;
      let lon: number;
      if (c) {
        lat = c.ll[i * 2];
        lon = c.ll[i * 2 + 1];
      } else {
        // No catalogue: an even scatter (a Fibonacci sphere), so there is still a world to pour into the name.
        lat = Math.asin(1 - (2 * (i + 0.5)) / n) / DEG;
        lon = ((i * 137.508) % 360) - 180;
      }
      const u = unitOf(lat, lon);
      globe.set(u, i * 3);
      size[i] = c ? 1.8 + c.cls[i] * 0.5 : 2.2;
      const reg = c ? regionOf(c.cc.slice(i * 2, i * 2 + 2), lon) : 0;
      litAt[i] = reg ? ARCS[reg - 1].b + angle(u, ends[reg - 1]) * 420 : -1;
      lonOf[i] = lon;
      rnd[i] = Math.random();
    }
    cityGeo.setAttribute("aGlobe", new THREE.BufferAttribute(globe, 3));
    cityGeo.setAttribute("aSize", new THREE.BufferAttribute(size, 1));
    cityGeo.setAttribute("aLitAt", new THREE.BufferAttribute(litAt, 1));
    cityGeo.setAttribute("aRnd", new THREE.BufferAttribute(rnd, 1));
    cityGeo.setAttribute("aName", new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    cityGeo.setAttribute("aLine", new THREE.BufferAttribute(new Float32Array(n), 1));
    cityGeo.setAttribute("aDelay", new THREE.BufferAttribute(new Float32Array(n), 1));
    // three needs a position attribute to know how many points to draw; the shader never reads it.
    cityGeo.setAttribute("position", new THREE.BufferAttribute(globe, 3));
    scene.add(cities);
    ready = true;
    layout();
    renderer.compile(scene, camera);
  };
  loadCities().then(build, () => build(null));

  let W = 0;
  let H = 0;
  let box: Box = { x: 0, y: 0, w: 1, h: 1 };
  let upp = 1;
  const layout = () => {
    if (!ready || !W) return;
    // The name as n dots on a hex grid over its letters.
    const sc = 0.5;
    const cv = document.createElement("canvas");
    cv.width = Math.ceil(box.w * sc);
    cv.height = Math.ceil(box.h * sc);
    const g = cv.getContext("2d", { willReadFrequently: true })!;
    const set = setName(measurer(g, p.family), p.first, p.last, box);
    g.setTransform(sc, 0, 0, sc, -box.x * sc, -box.y * sc);
    g.textAlign = "center";
    g.font = `800 ${set.s1}px ${p.family}`;
    g.fillStyle = "#f00";
    g.fillText(p.first, set.cx, set.y1);
    g.font = `800 ${set.s2}px ${p.family}`;
    g.fillStyle = "#0f0";
    g.fillText(p.last, set.cx, set.y2);
    const img = g.getImageData(0, 0, cv.width, cv.height).data;
    let ink = 0;
    for (let i = 0; i < img.length; i += 4) if (img[i] > 127 || img[i + 1] > 127) ink++;
    const sp = Math.sqrt(ink / (sc * sc) / (n * 0.866));
    const pts: { x: number; y: number; line: number }[] = [];
    for (let row = 0, y = sp / 2; y < box.h; y += sp * 0.866, row++)
      for (let x = row % 2 ? sp / 2 : 0; x < box.w; x += sp) {
        const k = (Math.floor(y * sc) * cv.width + Math.floor(x * sc)) * 4;
        if (img[k] > 127 || img[k + 1] > 127) pts.push({ x: box.x + x, y: box.y + y, line: img[k + 1] > img[k] ? 1 : 0 });
      }
    for (let i = pts.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pts[i], pts[j]] = [pts[j], pts[i]];
    }
    if (pts.length > n) pts.length = n;
    while (pts.length && pts.length < n) {
      const q = pts[Math.floor(Math.random() * pts.length)];
      pts.push({ x: q.x + (Math.random() - 0.5) * sp * 0.5, y: q.y + (Math.random() - 0.5) * sp * 0.5, line: q.line });
    }
    // West to the left, east to the right.
    pts.sort((a, b) => a.x - b.x);
    const order = Array.from({ length: n }, (_, i) => i).sort((a, b) => lonOf[a] - lonOf[b]);
    const name = cityGeo.getAttribute("aName") as THREE.BufferAttribute;
    const line = cityGeo.getAttribute("aLine") as THREE.BufferAttribute;
    const delay = cityGeo.getAttribute("aDelay") as THREE.BufferAttribute;
    order.forEach((i, k) => {
      const q = pts[k] ?? { x: box.x + box.w / 2, y: box.y + box.h / 2, line: 0 };
      name.setXYZ(i, (q.x - W / 2) * upp, (H / 2 - q.y) * upp, 0);
      line.setX(i, q.line);
      delay.setX(i, 0.28 * ((q.x - box.x) / box.w) + 0.12 * rnd[i]);
    });
    name.needsUpdate = line.needsUpdate = delay.needsUpdate = true;
    cityU.uNameSize.value = sp * 0.86;
  };

  let t0 = -1e9;
  let said = "";
  const say = (s: string) => {
    if (s !== said) p.onStatus((said = s));
  };
  const ptr = { x: 0, y: 0, on: false };

  return {
    start(t) {
      t0 = t;
      said = "";
      say("from Coimbatore");
    },
    rest() {
      t0 = performance.now() - LAND.connected - 1;
      say("connected");
    },
    frame(t) {
      // Until the cities are here, the act waits at its start.
      if (!ready) {
        if (t0 > 0) t0 = t;
        return true;
      }
      const e = t - t0;
      shared.uE.value = e;
      const lon = e < 800 ? 77 + 9 * (1 - e / 800) : 77 - 107 * ease(clamp01((e - 800) / 1800)) - Math.max(0, e - 2600) * 0.004;
      shared.uRot.value = -lon * DEG;
      cityU.uFade.value = clamp01(e / 450);
      cityU.uMorph.value = clamp01((e - MORPH.a) / (MORPH.b - MORPH.a));
      arcU.uProg.value.set(...(ARCS.map((a) => ease(clamp01((e - a.a) / (a.b - a.a)))) as [number, number, number]));
      arcU.uFade.value = 1 - clamp01((e - MORPH.a) / 400);
      homeU.uFade.value = clamp01((e - 250) / 200) * (1 - clamp01((e - MORPH.a) / 350));
      const pz = cityU.uPtr.value;
      pz.x += (ptr.x - pz.x) * 0.25;
      pz.y += (ptr.y - pz.y) * 0.25;
      pz.z += ((ptr.on ? 1 : 0) - pz.z) * 0.12;
      if (e >= MORPH.b) say("connected");
      else if (e >= ARCS[2].b) say(REGIONS.map((r) => r.name).join(" · "));
      else if (e >= ARCS[1].b) say(`${REGIONS[0].name} · ${REGIONS[1].name}`);
      else if (e >= ARCS[0].b) say(REGIONS[0].name);
      renderer.render(scene, camera);
      return e < LAND.connected + 2500 || pz.z > 0.01;
    },
    pointer(x, y) {
      ptr.on = !Number.isNaN(x);
      if (!ptr.on) return;
      ptr.x = (x - W / 2) * upp;
      ptr.y = (H / 2 - y) * upp;
    },
    resize(w, h, r, b) {
      W = w;
      H = h;
      box = b;
      upp = worldH / h;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      shared.uDpr.value = r;
      // The globe stands in the middle of the stage, clear of the nav; the name it pours into is in its box.
      const R = Math.min(0.31 * h, 0.42 * w);
      shared.uR.value = R * upp;
      shared.uCenter.value.set((b.x + b.w / 2 - w / 2) * upp, (h / 2 - Math.max(b.y + b.h / 2, 0.5 * h)) * upp, 0);
      cityU.uPtrR.value = 80 * upp;
      layout();
    },
    warm() {
      renderer.compile(scene, camera);
    },
    dispose() {
      [cityGeo, arcGeo, homeGeo].forEach((x) => x.dispose());
      [cityMat, arcMat, homeMat].forEach((x) => x.dispose());
    },
  };
}
