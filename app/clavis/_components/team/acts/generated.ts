import * as THREE from "three";

import { AMBER, GOLD, IVORY, LAND, measurer, setName, type Act, type Box, type RGB } from "./stage.ts";

/**
 * Akash, "Generated" (he builds production LLM agents): his name is denoised out of static, the way an image model
 * makes a picture. The stage starts as speckle; then, in visible steps, the speckle gathers where the name will be,
 * soft at first and sharper each step, until the name stands clean. The pointer stirs the noise back in where it
 * passes, and the name heals behind it.
 *
 * One full-stage quad on the shared WebGL canvas. The name is a mask (first name red, last name green), and its
 * mipmaps are the model's soft early guesses (`uLod`).
 */

const STEPS = 24;
const HOLD = 320;
const STEP_MS = (LAND.generated - HOLD - 120) / STEPS;

const VERT = /* glsl */ `void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }`;

const FRAG = /* glsl */ `
precision highp float;
uniform sampler2D uMask;
uniform vec4 uBox;
uniform float uA;
uniform float uLod;
uniform float uSeed;
uniform vec3 uPtr;
uniform float uR;
uniform vec3 uInk;
uniform vec3 uIvory;
uniform vec3 uGold;
uniform vec3 uAmber;

float h21(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}

void main() {
  vec2 frag = gl_FragCoord.xy;
  vec2 uv = (frag - uBox.xy) / uBox.zw;
  bool inside = uv.x >= 0.0 && uv.y >= 0.0 && uv.x <= 1.0 && uv.y <= 1.0;
  vec2 sharp = inside ? textureLod(uMask, uv, 0.0).rg : vec2(0.0);
  vec2 soft = inside ? textureLod(uMask, uv, uLod).rg : vec2(0.0);
  // How much of the clean picture is kept here: the schedule, less where the pointer stirs.
  float a = uA * (1.0 - uPtr.z * (1.0 - smoothstep(uR * 0.15, uR, distance(frag, uPtr.xy))));
  vec3 clean = uInk + (uIvory - uInk) * sharp.r + (uGold - uInk) * sharp.g;
  // The noise: speckle in 2 px cells, denser where the model already sees the name, and tinted by it.
  vec2 cell = floor(frag / 2.0);
  float seen = clamp(soft.r + soft.g, 0.0, 1.0);
  vec3 tint = mix(uIvory, uGold, soft.g / max(seen, 0.001));
  float on = step(1.0 - mix(0.15, 0.82, seen), h21(cell + uSeed * 37.0));
  float tone = h21(cell * 1.7 + uSeed * 11.0);
  vec3 speck = mix(uAmber * 0.5, mix(uIvory * 0.8, tint, seen), tone);
  vec3 noisy = uInk + on * speck * (0.3 + 0.7 * tone) + (tint - uInk) * seen * 0.22;
  gl_FragColor = vec4(mix(noisy, clean, a), 1.0);
}
`;

export function generated(
  renderer: THREE.WebGLRenderer,
  p: { first: string; last: string; family: string; ink: RGB; onStatus: (s: string) => void },
): Act {
  const mask = document.createElement("canvas");
  const tex = new THREE.CanvasTexture(mask);
  tex.colorSpace = THREE.NoColorSpace;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  const v3 = (c: RGB) => new THREE.Vector3(...c);
  const u = {
    uMask: { value: tex },
    uBox: { value: new THREE.Vector4() },
    uA: { value: 0 },
    uLod: { value: 6 },
    uSeed: { value: 0 },
    uPtr: { value: new THREE.Vector3(-1e4, -1e4, 0) },
    uR: { value: 120 },
    uInk: { value: v3(p.ink) },
    uIvory: { value: v3(IVORY) },
    uGold: { value: v3(GOLD) },
    uAmber: { value: v3(AMBER) },
  };
  const mat = new THREE.ShaderMaterial({ uniforms: u, vertexShader: VERT, fragmentShader: FRAG, depthTest: false, depthWrite: false });
  const geo = new THREE.PlaneGeometry(2, 2);
  const scene = new THREE.Scene();
  scene.add(new THREE.Mesh(geo, mat));
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

  let t0 = -1e9;
  let shown = -1;
  let dpr = 1;
  let H = 0;
  const stir = { x: NaN, y: NaN, amt: 0 };

  const status = (s: number) => {
    if (s === shown) return;
    shown = s;
    p.onStatus(s >= STEPS ? `${STEPS} steps · done` : `denoising · step ${String(Math.max(1, s)).padStart(2, "0")} / ${STEPS}`);
  };

  return {
    start(t) {
      t0 = t;
      shown = -1;
      p.onStatus("noise");
    },
    rest() {
      t0 = -1e9;
      status(STEPS);
    },
    frame(t) {
      const e = t - t0;
      let k = 1;
      let seed = 900;
      if (e < HOLD) {
        k = 0;
        seed = Math.floor(e / 70);
      } else if (e < HOLD + STEPS * STEP_MS) {
        const s = Math.min(STEPS, Math.floor((e - HOLD) / STEP_MS) + 1);
        k = s / STEPS;
        seed = 100 + s;
        status(s);
      } else status(STEPS);
      stir.amt *= 0.94;
      // Stirred noise keeps moving; elsewhere the seed is irrelevant once the picture is clean.
      if (stir.amt > 0.01) seed = 1000 + Math.floor(t / 45);
      u.uA.value = k >= 1 ? 1 : Math.sin((k * Math.PI) / 2) ** 2;
      u.uLod.value = 5.5 * (1 - Math.min(1, k / 0.85));
      u.uSeed.value = seed;
      u.uPtr.value.set(stir.x * dpr, H - stir.y * dpr, Number.isNaN(stir.x) ? 0 : Math.min(0.85, stir.amt));
      renderer.render(scene, camera);
      return e < LAND.generated + 60 || stir.amt > 0.01;
    },
    pointer(x, y) {
      if (Number.isNaN(x)) {
        stir.x = stir.y = NaN;
        return;
      }
      const moved = Number.isNaN(stir.x) ? 0 : Math.hypot(x - stir.x, y - stir.y);
      stir.x = x;
      stir.y = y;
      stir.amt = Math.min(1, stir.amt + moved / 90);
    },
    resize(w, h, r, box: Box) {
      dpr = r;
      H = h * r;
      // The mask covers the name's box only, at the stage's pixels (at most 2048 across).
      const sc = Math.min(r, 2048 / box.w, 2048 / box.h);
      mask.width = Math.max(2, Math.round(box.w * sc));
      mask.height = Math.max(2, Math.round(box.h * sc));
      const g = mask.getContext("2d")!;
      g.fillStyle = "#000";
      g.fillRect(0, 0, mask.width, mask.height);
      const set = setName(measurer(g, p.family), p.first, p.last, box);
      g.setTransform(sc, 0, 0, sc, -box.x * sc, -box.y * sc);
      g.textAlign = "center";
      g.textBaseline = "alphabetic";
      g.font = `800 ${set.s1}px ${p.family}`;
      g.fillStyle = "#f00";
      g.fillText(p.first, set.cx, set.y1);
      g.font = `800 ${set.s2}px ${p.family}`;
      g.fillStyle = "#0f0";
      g.fillText(p.last, set.cx, set.y2);
      g.setTransform(1, 0, 0, 1, 0, 0);
      tex.dispose();
      tex.needsUpdate = true;
      u.uBox.value.set(box.x * r, H - (box.y + box.h) * r, box.w * r, box.h * r);
      u.uR.value = 130 * r;
    },
    warm() {
      // The clean name, drawn once: the shader is compiled and the mask uploaded before anyone is looking.
      u.uA.value = 1;
      renderer.render(scene, camera);
    },
    dispose() {
      tex.dispose();
      mat.dispose();
      geo.dispose();
    },
  };
}
