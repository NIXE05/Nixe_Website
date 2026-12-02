/**
 * The Clavis Hotel model, rendered offline (never on the visitor's device).
 *
 * A scene is a list of plain solids (scene.ts). It is drawn through the same
 * isometric projection the page uses (iso.ts `P`), so an image lands exactly
 * on its SVG viewBox and the page's overlays (room tints, labels, the picked
 * floor's windows, the pointer's targets) register with it.
 *
 * The light is real, by brute force: every sample draws the scene under one
 * shadowed light from a new direction of the sky and one from somewhere on
 * the key light's disc, with the camera moved a fraction of a pixel. A few
 * hundred samples averaged give soft shadows, ambient occlusion and
 * antialiasing with nothing faked. Lamps are short-range point lights, lit
 * things glow through a blurred copy of themselves.
 *
 * "Catcher" surfaces (the open floor's room floors, the table under the
 * plinth) are not painted: they come out as black at the alpha of the shadow
 * on them, so the page's own colour shows through underneath, shaded.
 *
 * The walk (the camera at eye level, travelling from room to room) is drawn
 * from the same solids through a posed camera: a still is one pose, a clip
 * one frame per pose. Each sample of a frame takes the camera a little
 * further along its move (motion blur) and from another point of its lens
 * (depth of field), so those are real too. A pose can sit anywhere between
 * the model's isometric view and a lens (`persp`), which is how a clip leaves
 * the open floor's picture without a cut.
 */
import * as THREE from "three";
import { FontLoader } from "three/addons/loaders/FontLoader.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { TextGeometry } from "three/addons/geometries/TextGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

/** iso.ts `P` is the camera's own axes times this. */
const K = Math.sqrt(6) / 2;
const log = (s) => {
  console.log(s);
  const el = document.getElementById("log");
  if (el) el.textContent += s + "\n";
};

let font = null;
async function loadFont() {
  if (!font) font = await new FontLoader().loadAsync("/node_modules/three/examples/fonts/helvetiker_bold.typeface.json");
  return font;
}

/* ── Solids: model (x, y, z up) → three (x, z, y) ── */
function geometryOf(p) {
  let g;
  let pivot = null;
  if (p.t === "box") {
    const [w, d, h] = p.s;
    g = p.r ? new RoundedBoxGeometry(w, h, d, 3, Math.min(p.r, w / 2, h / 2, d / 2)) : new THREE.BoxGeometry(w, h, d);
    g.translate(p.p[0] + w / 2, p.p[2] + h / 2, p.p[1] + d / 2);
    pivot = p.piv ?? [p.p[0] + w / 2, p.p[1] + d / 2];
  } else if (p.t === "cyl") {
    g = new THREE.CylinderGeometry(p.r2 ?? p.r, p.r, p.h, p.seg ?? 28);
    g.translate(p.p[0], p.p[2] + p.h / 2, p.p[1]);
    pivot = p.piv ?? [p.p[0], p.p[1]];
  } else if (p.t === "sph") {
    g = new THREE.SphereGeometry(p.r, 28, 18);
    if (p.s) g.scale(p.s[0], p.s[2], p.s[1]);
    g.translate(p.p[0], p.p[2], p.p[1]);
  } else if (p.t === "ico") {
    // A faceted ball: foliage.
    g = new THREE.IcosahedronGeometry(p.r, 1);
    if (p.s) g.scale(p.s[0], p.s[2], p.s[1]);
    g.translate(p.p[0], p.p[2], p.p[1]);
  } else if (p.t === "text") {
    g = new TextGeometry(p.text, { font, size: p.size, depth: p.depth, curveSegments: 6 });
    g.computeBoundingBox();
    if (p.face === "right") g.rotateY(Math.PI / 2);
    g.translate(p.p[0], p.p[2], p.p[1]);
  } else throw new Error("unknown solid " + p.t);
  if (p.xf) {
    // A move in the model's space (the rows of [R | t]); here y and z have changed places.
    const m = p.xf;
    g.applyMatrix4(new THREE.Matrix4().set(m[0], m[2], m[1], m[3], m[8], m[10], m[9], m[11], m[4], m[6], m[5], m[7], 0, 0, 0, 1));
  }
  if (p.rot && pivot) {
    g.translate(-pivot[0], 0, -pivot[1]);
    g.rotateY((-p.rot * Math.PI) / 180);
    g.translate(pivot[0], 0, pivot[1]);
  }
  return g.index ? g.toNonIndexed() : g;
}

/**
 * What a solid wears in a pass it takes no part in: it writes nothing but
 * zeros, over whatever was drawn behind it. (Leaving its colour unwritten is
 * not enough: a lamp drawn before the wall in front of it would stay.)
 */
const ERASER = new THREE.ShaderMaterial({
  vertexShader: "void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
  fragmentShader: "void main(){ gl_FragColor = vec4(0.0); }",
});

/** Solids as meshes, one for each material (and each way of standing between the open floor and eye level). */
function meshesOf(prims, materials, omitTag) {
  const groups = new Map();
  for (const p of prims) {
    if (p.t === "light") continue;
    if (omitTag && p.tag === omitTag) continue;
    const key = `${p.m}|${p.tag ?? ""}|${p.grow ?? ""}|${p.under ?? ""}|${p.lift ?? ""}`;
    if (!groups.has(key)) groups.set(key, []);
    const g = geometryOf(p);
    for (const name of Object.keys(g.attributes)) if (!["position", "normal", "uv"].includes(name)) g.deleteAttribute(name);
    groups.get(key).push(g);
  }
  const meshes = [];
  for (const [key, list] of groups) {
    const [m, tag, grow, under, lift] = key.split("|");
    const def = materials[m];
    if (!def) throw new Error("no material " + m);
    const geo = mergeGeometries(list, false);
    const transparent = (def.o ?? 1) < 1;
    const beauty = new THREE.MeshStandardMaterial({
      color: def.kind === "catcher" ? "#ffffff" : def.c,
      roughness: def.rough ?? 0.92,
      metalness: def.metal ?? 0,
      emissive: def.e ?? "#000000",
      emissiveIntensity: def.ei ?? 1,
      transparent,
      opacity: def.o ?? 1,
      depthWrite: !transparent,
    });
    const mesh = new THREE.Mesh(geo, beauty);
    mesh.castShadow = !transparent && def.cast !== false;
    mesh.receiveShadow = true;
    mesh.userData = {
      tag,
      // A wall that stands cut in the open floor's picture and to the ceiling at eye level; a ceiling seen only from under it.
      grow: grow ? Number(grow) : null,
      under: under ? Number(under) : null,
      lift: lift ? Number(lift) : 0,
      catcher: def.kind === "catcher",
      transparent,
      beauty,
      hidden: ERASER,
      white: new THREE.MeshBasicMaterial({ color: "#ffffff" }),
      // What blooms: all of a lamp or a sign, only a little of a lit wall.
      emit: def.e ? new THREE.MeshBasicMaterial({ color: new THREE.Color(def.e).multiplyScalar(Math.max((def.ei ?? 1) - 0.9, 0) + (def.ei ?? 1) * 0.1) }) : null,
    };
    meshes.push(mesh);
  }
  return meshes;
}
const lampsOf = (prims, omitTag) =>
  prims
    .filter((p) => p.t === "light" && !(omitTag && p.tag === omitTag))
    .map((p) => {
      const l = new THREE.PointLight(p.c, p.i, p.d, 2);
      l.position.set(p.p[0], p.p[2], p.p[1]);
      return l;
    });

function buildScene(spec, omitTag) {
  const scene = new THREE.Scene();
  const meshes = meshesOf(spec.prims, spec.materials, omitTag);
  const lamps = lampsOf(spec.prims, omitTag);
  for (const o of [...meshes, ...lamps]) scene.add(o);
  return { scene, meshes, lamps };
}

/**
 * What moves in a place's film: solids put into a built scene and changed
 * frame by frame. The rig reads the scene's own list of meshes, so they are
 * drawn, shadowed and hidden as everything else is.
 */
function makeActors(built, materials) {
  let now = [];
  return (prims) => {
    for (const o of now) {
      built.scene.remove(o);
      if (o.isMesh) {
        built.meshes.splice(built.meshes.indexOf(o), 1);
        o.geometry.dispose();
        for (const m of [o.userData.beauty, o.userData.white, o.userData.emit]) if (m) m.dispose();
      }
    }
    now = [...meshesOf(prims, materials, null), ...lampsOf(prims, null)];
    for (const o of now) {
      built.scene.add(o);
      if (o.isMesh) built.meshes.push(o);
    }
  };
}

/* ── Sampling ── */
const radical = (i) => {
  let r = 0;
  let f = 0.5;
  while (i > 0) {
    if (i & 1) r += f;
    i >>= 1;
    f *= 0.5;
  }
  return r;
};
/** A seeded stream, so two renders of one scene share their noise. */
function stream(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const FULL_VERT = "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }";

function makeTools(renderer) {
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  const scene = new THREE.Scene();
  scene.add(quad);
  const run = (material, target) => {
    quad.material = material;
    renderer.setRenderTarget(target);
    renderer.render(scene, cam);
  };
  const add = new THREE.ShaderMaterial({
    uniforms: { t: { value: null } },
    vertexShader: FULL_VERT,
    fragmentShader: "uniform sampler2D t; varying vec2 vUv; void main(){ gl_FragColor = texture2D(t, vUv); }",
    blending: THREE.CustomBlending,
    blendEquation: THREE.AddEquation,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneFactor,
    blendSrcAlpha: THREE.OneFactor,
    blendDstAlpha: THREE.OneFactor,
    depthTest: false,
    depthWrite: false,
  });
  const blur = new THREE.ShaderMaterial({
    uniforms: { t: { value: null }, d: { value: new THREE.Vector2() } },
    vertexShader: FULL_VERT,
    fragmentShader: `uniform sampler2D t; uniform vec2 d; varying vec2 vUv;
      void main(){
        vec4 c = texture2D(t, vUv) * 0.2270270270;
        c += (texture2D(t, vUv + d * 1.3846153846) + texture2D(t, vUv - d * 1.3846153846)) * 0.3162162162;
        c += (texture2D(t, vUv + d * 3.2307692308) + texture2D(t, vUv - d * 3.2307692308)) * 0.0702702703;
        gl_FragColor = c;
      }`,
    depthTest: false,
    depthWrite: false,
  });
  const pass = (uniforms, fragmentShader) => new THREE.ShaderMaterial({ uniforms, vertexShader: FULL_VERT, fragmentShader, depthTest: false, depthWrite: false });
  const copy = pass({ t: { value: null } }, "uniform sampler2D t; varying vec2 vUv; void main(){ gl_FragColor = texture2D(t, vUv); }");
  // A film's frame, drawn quickly: the still's own sums, and to them what the moved solids changed (from the same noise, so nothing else has).
  const change = pass(
    { s: { value: null }, a: { value: null }, b: { value: null }, k: { value: 1 } },
    "uniform sampler2D s; uniform sampler2D a; uniform sampler2D b; uniform float k; varying vec2 vUv; void main(){ gl_FragColor = texture2D(s, vUv) + (texture2D(a, vUv) - texture2D(b, vUv)) * k; }",
  );
  return { run, add, blur, copy, change };
}

const target = (w, h, type, depth = false) =>
  new THREE.WebGLRenderTarget(w, h, { type, format: THREE.RGBAFormat, depthBuffer: depth, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });

/* ── The camera ── */
const V3 = (p) => new THREE.Vector3(p[0], p[2], p[1]);
const mixN = (a, b, u) => a + (b - a) * u;
const mixP = (a, b, u) => [mixN(a[0], b[0], u), mixN(a[1], b[1], u), mixN(a[2], b[2], u)];
/** A pose part of the way from one to the next: where the camera is at one instant of a frame's exposure. */
const reach = (p) => p.focus ?? Math.hypot(p.pos[0] - p.look[0], p.pos[1] - p.look[1], p.pos[2] - p.look[2]);
const between = (a, b, u) => ({
  pos: mixP(a.pos, b.pos, u),
  look: mixP(a.look, b.look, u),
  fov: mixN(a.fov, b.fov, u),
  persp: mixN(a.persp ?? 1, b.persp ?? 1, u),
  ap: mixN(a.ap ?? 0, b.ap ?? 0, u),
  focus: mixN(reach(a), reach(b), u),
});

/**
 * A posed camera for one sample. `persp` runs from 0, the model's own
 * parallel projection, to 1, a lens: in between it is a lens standing further
 * back by the same framing at the point looked at (a dolly zoom), so a clip
 * can begin on the open floor's picture and end at eye level without a cut.
 * (lx, ly) is where on the lens this sample looks from; whatever is `focus`
 * away stays sharp. (jx, jy) moves the picture a part of a pixel.
 */
function pose(camera, p, aspect, lx, ly, jx, jy) {
  const eye = V3(p.pos);
  const at = V3(p.look);
  camera.position.copy(eye);
  camera.up.set(0, 1, 0);
  camera.lookAt(at);
  camera.updateMatrixWorld(true);
  const dist = Math.max(0.2, eye.distanceTo(at));
  const t = Math.tan((p.fov * Math.PI) / 360);
  const near = 0.06;
  const far = 4000;
  const lens = new THREE.Matrix4().makePerspective(-t * aspect * near, t * aspect * near, t * near, -t * near, near, far);
  const flat = new THREE.Matrix4().makeOrthographic(-dist * t * aspect, dist * t * aspect, dist * t, -dist * t, near, far);
  // persp is how strongly things shrink with distance (the eye's distance over the lens's); the matrices mix by m.
  const s = Math.min(1, Math.max(0, p.persp));
  const m = s / (dist * (1 - s) + s);
  const P = camera.projectionMatrix;
  for (let k = 0; k < 16; k++) P.elements[k] = flat.elements[k] + (lens.elements[k] - flat.elements[k]) * m;
  const ap = p.ap * s;
  if (ap > 0) {
    const dx = lx * ap;
    const dy = ly * ap;
    const right = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0);
    const up = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 1);
    camera.position.addScaledVector(right, dx).addScaledVector(up, dy);
    camera.updateMatrixWorld(true);
    const shear = new THREE.Matrix4();
    shear.elements[8] = -dx / p.focus;
    shear.elements[9] = -dy / p.focus;
    P.multiply(shear);
  }
  const nudge = new THREE.Matrix4();
  nudge.elements[12] = jx;
  nudge.elements[13] = jy;
  P.premultiply(nudge);
  camera.projectionMatrixInverse.copy(P).invert();
}

/**
 * A scene set up to be shot: its lights and its accumulators, made once. Each
 * shot gives `a` the whole scene (premultiplied, alpha its coverage), `b` the
 * catchers alone as lit (alpha their coverage), `e` what glows, `m` the
 * coverage of solids tagged `maskTag`.
 *
 * A shot is the model's own view (`view` null: the spec's box, the walls as
 * cut, nothing that is only seen from under) or one frame of the walk
 * (`view.a` to `view.b`: the camera's pose as the frame opens and closes).
 */
function makeRig(renderer, tools, spec, built, W, H, maskTag) {
  const { scene, meshes } = built;
  const L = spec.light;
  const box = new THREE.Box3();
  // Only what casts a shadow sets how far the shadowed lights reach (the lights of a city far off must not).
  for (const m of meshes) if (m.castShadow) box.expandByObject(m);
  const sphere = box.getBoundingSphere(new THREE.Sphere());
  const R = sphere.radius * 1.02;

  const dist = 600;
  const iso = new THREE.OrthographicCamera(0, 1, 1, 0, 1, dist * 2);
  iso.position.set(dist, dist, dist);
  iso.up.set(0, 1, 0);
  iso.lookAt(0, 0, 0);
  const lensed = new THREE.PerspectiveCamera();
  const b0 = spec.box ?? { x: 0, y: 0, w: 1, h: 1 };
  const isoView = { l: b0.x / K, r: (b0.x + b0.w) / K, t: -b0.y / K, b: -(b0.y + b0.h) / K };
  const px = (isoView.r - isoView.l) / W;

  const res = spec.shadow ?? 4096;
  const shadowed = () => {
    const l = new THREE.DirectionalLight("#ffffff", 1);
    l.castShadow = true;
    l.shadow.mapSize.set(res, res);
    l.shadow.bias = -0.0003;
    l.shadow.normalBias = ((2 * R) / res) * 1.6;
    const c = l.shadow.camera;
    c.left = c.bottom = -R;
    c.right = c.top = R;
    c.near = 0.5;
    c.far = R * 3.2;
    c.updateProjectionMatrix();
    scene.add(l);
    scene.add(l.target);
    l.target.position.copy(sphere.center);
    return l;
  };
  const aim = (l, d) => l.position.copy(sphere.center).addScaledVector(d, R * 1.6);
  const sky = shadowed();
  const key = shadowed();
  // What the floor and the walls give back, to whatever faces down: at eye level, the ceiling's light.
  const bounce = new THREE.HemisphereLight("#000000", "#000000", 0);
  scene.add(bounce);
  if (L.fill) {
    // A soft light from the shaded side, with no shadow of its own.
    const f = new THREE.DirectionalLight(L.fill.c, L.fill.e);
    f.position.set(L.fill.dir[0], L.fill.dir[2], L.fill.dir[1]).normalize().multiplyScalar(R * 2).add(sphere.center);
    f.target.position.copy(sphere.center);
    scene.add(f);
    scene.add(f.target);
  }

  const sample = target(W, H, THREE.HalfFloatType, true);
  const acc = { a: target(W, H, THREE.FloatType), b: target(W, H, THREE.FloatType), e: target(W, H, THREE.FloatType), m: target(W, H, THREE.FloatType) };
  let camera = iso;
  // `part`: only this much of the picture is wanted (a film's), so nothing else of it is drawn.
  const only = (t, part) => {
    t.scissorTest = !!part;
    if (part) t.scissor.set(part.x, part.y, part.w, part.h);
  };
  const draw = (into, part = null) => {
    only(sample, part);
    only(into, part);
    renderer.setRenderTarget(sample);
    renderer.clear();
    renderer.render(scene, camera);
    tools.add.uniforms.t.value = sample.texture;
    renderer.autoClear = false;
    tools.run(tools.add, into);
    renderer.autoClear = true;
  };
  const look = (pick) => {
    for (const m of meshes) {
      const mat = m.userData.off ? null : pick(m);
      m.visible = mat !== null;
      if (mat) m.material = mat;
    }
  };

  const NE = spec.glowSamples ?? 24;
  const keyDir = new THREE.Vector3(L.key.dir[0], L.key.dir[2], L.key.dir[1]).normalize();
  const side = new THREE.Vector3().crossVectors(keyDir, new THREE.Vector3(0, 1, 0)).normalize();
  const up = new THREE.Vector3().crossVectors(side, keyDir).normalize();
  // The light as the open model has it, and as the walk has it at eye level (`lightIn`): a shot is `rise` of the way between.
  const In = spec.lightIn ?? L;
  const col = (c) => new THREE.Color(c ?? "#000000");
  const ends = [L, In].map((l) => ({ zen: col(l.sky.zenith), hor: col(l.sky.horizon), key: col(l.key.c), bounce: col(l.bounce?.c), skyE: l.sky.e, keyE: l.key.e, bounceE: l.bounce?.e ?? 0 }));
  const zen = new THREE.Color();
  const hor = new THREE.Color();
  const keyCol = new THREE.Color();
  let skyE = 0;
  let keyE = 0;
  const lit = (r) => {
    const [a, b] = ends;
    zen.copy(a.zen).lerp(b.zen, r);
    hor.copy(a.hor).lerp(b.hor, r);
    keyCol.copy(a.key).lerp(b.key, r);
    skyE = mixN(a.skyE, b.skyE, r);
    keyE = mixN(a.keyE, b.keyE, r);
    bounce.groundColor.copy(a.bounce).lerp(b.bounce, r);
    bounce.intensity = mixN(a.bounceE, b.bounceE, r);
  };
  const hasCatcher = meshes.some((m) => m.userData.catcher);
  const d = new THREE.Vector3();

  /**
   * `N` samples (the spec's, unless given). `part` (a film's frame): what is lit is drawn only there, in the
   * target's own pixels from its bottom-left; what glows is still drawn whole, since its glow spreads.
   */
  const shoot = (view, quiet = false, N = spec.samples, part = null) => {
    // The same noise for every shot: a clip's shadows hold still from frame to frame.
    const rnd = stream(spec.seed ?? 7);
    const rot = rnd();
    renderer.setClearColor(0x000000, 0);
    for (const t of Object.values(acc)) {
      only(t, null);
      renderer.setRenderTarget(t);
      renderer.clear();
    }
    const mid = view ? between(view.a, view.b, 0.5) : null;
    const rise = view ? mixN(view.a.rise ?? 1, view.b.rise ?? 1, 0.5) : 0;
    lit(rise);
    for (const m of meshes) {
      const u = m.userData;
      if (u.grow !== null) m.scale.y = u.grow + (1 - u.grow) * rise;
      m.position.y = -u.lift * (1 - rise);
      u.off = u.under !== null && !(mid && mid.pos[2] < u.under);
    }
    camera = view ? lensed : iso;
    const frame = (i, n) => {
      if (!view) {
        const jx = (rnd() - 0.5) * px;
        const jy = (rnd() - 0.5) * px;
        iso.left = isoView.l + jx;
        iso.right = isoView.r + jx;
        iso.top = isoView.t + jy;
        iso.bottom = isoView.b + jy;
        iso.updateProjectionMatrix();
        return;
      }
      // Along the move while the shutter is open, and somewhere on the lens.
      const p = between(view.a, view.b, (i + rnd()) / n);
      const a = 2 * Math.PI * rnd();
      const q = Math.sqrt(rnd());
      pose(lensed, p, W / H, q * Math.cos(a), q * Math.sin(a), (rnd() - 0.5) * (2 / W), (rnd() - 0.5) * (2 / H));
    };

    renderer.shadowMap.autoUpdate = false;
    for (let i = 0; i < N; i++) {
      // The sky: uniform over the hemisphere, so an open floor gets `sky.e` and a wall half of it.
      const z = Math.max(0.04, (i + rnd()) / N);
      const phi = 2 * Math.PI * ((radical(i + 1) + rot) % 1);
      const r = Math.sqrt(1 - z * z);
      d.set(r * Math.cos(phi), z, r * Math.sin(phi));
      aim(sky, d);
      sky.color.copy(hor).lerp(zen, Math.pow(z, 0.7));
      sky.intensity = 2 * skyE;
      // The key: somewhere on its disc.
      const a = 2 * Math.PI * rnd();
      const q = Math.sqrt(rnd()) * Math.tan(L.key.spread);
      d.copy(keyDir).addScaledVector(side, q * Math.cos(a)).addScaledVector(up, q * Math.sin(a)).normalize();
      aim(key, d);
      key.color.copy(keyCol);
      key.intensity = keyE;

      frame(i, N);
      renderer.shadowMap.needsUpdate = true;
      look((m) => m.userData.beauty);
      draw(acc.a, part);
      if (hasCatcher) {
        look((m) => (m.userData.transparent ? null : m.userData.catcher ? m.userData.beauty : m.userData.hidden));
        draw(acc.b);
      }
      if (!quiet && i % 32 === 31) log(`  ${spec.name}: ${i + 1}/${N}`);
    }
    // What glows, and the mask: no light needed, only the camera.
    sky.intensity = key.intensity = 0;
    for (let i = 0; i < NE; i++) {
      frame(i, NE);
      look((m) => (m.userData.transparent ? null : (m.userData.emit ?? m.userData.hidden)));
      draw(acc.e);
      if (maskTag) {
        look((m) => (m.userData.transparent ? null : m.userData.tag === maskTag ? m.userData.white : m.userData.hidden));
        draw(acc.m);
      }
    }
    return { acc, N, NE, rise };
  };
  return { shoot };
}

/** The glow: the lit things, blurred at four widths. Its targets are made once and used for every shot. */
function makeBloom(renderer, tools, W, H) {
  const levels = [1, 2, 3, 4].map((level) => {
    const w = Math.max(8, Math.round(W / 2 ** level));
    const h = Math.max(8, Math.round(H / 2 ** level));
    return { w, h, x: target(w, h, THREE.HalfFloatType), y: target(w, h, THREE.HalfFloatType) };
  });
  return (source) => {
    let from = source;
    for (const { w, h, x, y } of levels) {
      for (let pass = 0; pass < 2; pass++) {
        tools.blur.uniforms.t.value = pass === 0 ? from.texture : y.texture;
        tools.blur.uniforms.d.value.set(1 / w, 0);
        tools.run(tools.blur, x);
        tools.blur.uniforms.t.value = x.texture;
        tools.blur.uniforms.d.value.set(0, 1 / h);
        tools.run(tools.blur, y);
      }
      from = y;
    }
    return levels.map((l) => l.y);
  };
}

const COMPOSE_FRAG = `
  uniform sampler2D A; uniform sampler2D B; uniform sampler2D E; uniform sampler2D M;
  uniform sampler2D G1; uniform sampler2D G2; uniform sampler2D G3; uniform sampler2D G4;
  uniform sampler2D A0;
  uniform float n; uniform float ne; uniform float exposure; uniform float glow; uniform float ref;
  uniform float shade; uniform float overlay; uniform float lift; uniform float veil;
  varying vec2 vUv;
  vec3 neutral(vec3 c) {
    float x = min(c.r, min(c.g, c.b));
    float off = x < 0.08 ? x - 6.25 * x * x : 0.04;
    c -= off;
    float peak = max(c.r, max(c.g, c.b));
    if (peak < 0.76) return c;
    float d = 0.24;
    float np = 1.0 - d * d / (peak + d - 0.76);
    c *= np / peak;
    float g = 1.0 - 1.0 / (0.15 * (peak - np) + 1.0);
    return mix(c, vec3(np), g);
  }
  vec3 srgb(vec3 c) { return mix(c * 12.92, 1.055 * pow(max(c, 0.0), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
  float lum(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
  float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
  void main() {
    vec4 a = texture2D(A, vUv) / n;
    vec4 b = texture2D(B, vUv) / n;
    vec3 g = (texture2D(G1, vUv).rgb * 0.5 + texture2D(G2, vUv).rgb * 0.7 + texture2D(G3, vUv).rgb * 0.9 + texture2D(G4, vUv).rgb) / ne * glow;
    vec3 rgb; float alpha;
    if (overlay > 0.5) {
      // Only what the tagged solids add: themselves, and the shadow they cast (against the scene without them).
      vec4 a0 = texture2D(A0, vUv) / n;
      float m = clamp(texture2D(M, vUv).r / ne, 0.0, 1.0);
      // Where there is nothing at all (outside the model) there is no shadow to cast.
      float was = lum(a0.rgb);
      float dark = was > 1e-3 ? clamp(1.0 - lum(a.rgb) / was, 0.0, 1.0) * shade : 0.0;
      dark *= smoothstep(0.02, 0.08, dark);
      vec3 solid = srgb(neutral(a.rgb / max(a.a, 1e-4) * exposure));
      alpha = m + (1.0 - m) * dark;
      rgb = alpha > 0.0 ? solid * m / alpha : vec3(0.0);
    } else {
      float m = clamp(b.a, 0.0, 1.0);                       // the catchers' coverage
      float solidA = clamp(a.a - m, 0.0, 1.0);
      vec3 solid = solidA > 1e-4 ? (a.rgb - b.rgb) / solidA : vec3(0.0);
      vec3 solidP = srgb(neutral(solid * exposure + lift)) * solidA;
      vec3 caught = m > 1e-4 ? b.rgb / m : vec3(ref);
      float rel = lum(caught) / ref;
      float dark = clamp(1.0 - rel, 0.0, 1.0) * shade;
      vec3 warm = srgb(neutral(max(caught - vec3(ref), 0.0) * exposure * 0.6));
      vec3 glowP = srgb(neutral(g * exposure));
      vec3 p = solidP + warm * m + glowP;
      alpha = clamp(max(solidA + m * dark, max(p.r, max(p.g, p.b)) * step(solidA, 0.999)), 0.0, 1.0);
      alpha = max(alpha, solidA);
      rgb = alpha > 1e-4 ? clamp(p / alpha, 0.0, 1.0) : vec3(0.0);
    }
    // A move through light: the picture goes up into a warm white, whatever was there.
    rgb = mix(rgb, vec3(1.0, 0.965, 0.9), veil);
    alpha = max(alpha, veil);
    rgb += (hash(gl_FragCoord.xy) - 0.5) / 255.0;
    gl_FragColor = vec4(rgb, alpha);
  }`;

/**
 * spec: { name, prims, materials, light, samples, overlayTag? } and either
 * { box, scale } (the model's own view) or { frame: { w, h } } (the walk).
 * Opened once; `shoot(view)` → { width, height, pixels (RGBA, top row first,
 * straight alpha) }, as often as there are frames. `film(view, part, n)`
 * makes it a place's film instead (below).
 */
async function openSpec(spec, cast = null) {
  await loadFont();
  const W = spec.frame ? spec.frame.w : Math.round(spec.box.w * spec.scale);
  const H = spec.frame ? spec.frame.h : Math.round(spec.box.h * spec.scale);
  const canvas = document.createElement("canvas");
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(1);
  renderer.setSize(8, 8, false);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.NoToneMapping;
  if (!renderer.extensions.get("EXT_color_buffer_float")) throw new Error("no float render targets on this GPU");
  const tools = makeTools(renderer);

  const built = buildScene(spec, null);
  // A film's solids stand in the scene from the start, as the still has them: the lights reach as far as they did for it.
  const act = cast ? makeActors(built, spec.materials) : null;
  if (act) act(cast);
  const rig = makeRig(renderer, tools, spec, built, W, H, spec.overlayTag);
  // An overlay is what its solids add to the scene: the same picture without them, from the same noise.
  const bare = spec.overlayTag ? makeRig(renderer, tools, spec, buildScene(spec, spec.overlayTag), W, H, null) : null;
  const bloom = makeBloom(renderer, tools, W, H);

  const L = spec.light;
  const out = target(W, H, THREE.UnsignedByteType);
  const compose = new THREE.ShaderMaterial({
    uniforms: {
      A: { value: null },
      B: { value: null },
      E: { value: null },
      M: { value: null },
      A0: { value: null },
      G1: { value: null },
      G2: { value: null },
      G3: { value: null },
      G4: { value: null },
      n: { value: 1 },
      ne: { value: 1 },
      exposure: { value: L.exposure },
      glow: { value: L.glow ?? 0 },
      // What an open, unshadowed catcher gives back: its light over π.
      ref: { value: ((L.sky.e + L.key.e * Math.max(0, new THREE.Vector3(...L.key.dir).normalize().z)) / Math.PI) * (L.catch ?? 1) },
      shade: { value: L.shade ?? 1 },
      overlay: { value: spec.overlayTag ? 1 : 0 },
      lift: { value: L.lift ?? 0 },
      veil: { value: 0 },
    },
    vertexShader: FULL_VERT,
    fragmentShader: COMPOSE_FRAG,
    depthTest: false,
    depthWrite: false,
  });

  /** From a shot's sums to the picture: `a` the lit scene, `e` what glows, `n` and `ne` how many samples each is the sum of. */
  const develop = (main, a, e, n, without, view) => {
    const glows = bloom(e);
    const u = compose.uniforms;
    u.A.value = a.texture;
    u.B.value = main.acc.b.texture;
    u.E.value = e.texture;
    u.M.value = main.acc.m.texture;
    u.A0.value = without ? without.acc.a.texture : a.texture;
    glows.forEach((g, i) => (u[`G${i + 1}`].value = g.texture));
    u.n.value = n;
    u.ne.value = main.NE;
    const gain = view ? mixN(view.a.gain ?? 1, view.b.gain ?? 1, 0.5) : 1;
    const In = spec.lightIn ?? L;
    u.exposure.value = mixN(L.exposure, In.exposure, main.rise) * gain;
    u.glow.value = mixN(L.glow ?? 0, In.glow ?? 0, main.rise) * gain;
    u.veil.value = view ? mixN(view.a.veil ?? 0, view.b.veil ?? 0, 0.5) : 0;
    tools.run(compose, out);
  };
  /** A part of the developed picture (x, y from its top-left), top row first. */
  const read = (x, y, w, h) => {
    const raw = new Uint8Array(w * h * 4);
    renderer.readRenderTargetPixels(out, x, H - y - h, w, h, raw);
    const pixels = new Uint8ClampedArray(w * h * 4);
    for (let r = 0; r < h; r++) pixels.set(raw.subarray((h - 1 - r) * w * 4, (h - r) * w * 4), r * w * 4);
    return { width: w, height: h, pixels };
  };

  const shoot = (view = null, quiet = false) => {
    const t0 = performance.now();
    const main = rig.shoot(view, quiet);
    const without = bare ? bare.shoot(view, true) : null;
    develop(main, main.acc.a, main.acc.e, main.N, without, view);
    if (!quiet) log(`${spec.name}: ${W}×${H}, ${spec.samples} samples, ${Math.round(performance.now() - t0)} ms`);
    return read(0, 0, W, H);
  };

  /**
   * A place's film: the camera held at `view`, and only `part` of the picture
   * kept ({ x, y, w, h } from its top-left). Each frame is the scene with its
   * solids moved, drawn exactly as `shoot` draws the still: from the same
   * samples and the same noise, so wherever nothing has moved a frame is the
   * still itself, to the bit.
   *
   * `n` under the spec's samples is for looking at a film while it is being
   * worked on: each frame is then drawn from `n` samples and comes out as the
   * still plus the difference from the still's scene drawn the same way. It
   * is four times as quick, and true except where what moves hides something
   * bright and far out of focus (the two draw that from different samples, so
   * it shows through as a scatter of dots).
   */
  const film = (view, part, n) => {
    const gl = { x: part.x, y: H - part.y - part.h, w: part.w, h: part.h };
    const whole = (prims) => {
      act(prims);
      const now = rig.shoot(view, true, spec.samples, gl);
      develop(now, now.acc.a, now.acc.e, spec.samples, null, view);
      return read(part.x, part.y, part.w, part.h);
    };
    if (n >= spec.samples) return whole;
    const keep = () => target(W, H, THREE.FloatType);
    const [stillA, stillE, baseA, baseE, frameA, frameE] = [keep(), keep(), keep(), keep(), keep(), keep()];
    const save = (from, into) => {
      tools.copy.uniforms.t.value = from.texture;
      tools.run(tools.copy, into);
    };
    let shot = rig.shoot(view, true, spec.samples, gl);
    save(shot.acc.a, stillA);
    save(shot.acc.e, stillE);
    shot = rig.shoot(view, true, n, gl);
    save(shot.acc.a, baseA);
    save(shot.acc.e, baseE);
    const mix = (s, a, b, k, into) => {
      const u = tools.change.uniforms;
      u.s.value = s.texture;
      u.a.value = a.texture;
      u.b.value = b.texture;
      u.k.value = k;
      tools.run(tools.change, into);
    };
    return (prims) => {
      act(prims);
      const now = rig.shoot(view, true, n, gl);
      mix(stillA, now.acc.a, baseA, spec.samples / n, frameA);
      mix(stillE, now.acc.e, baseE, 1, frameE);
      develop(now, frameA, frameE, spec.samples, null, view);
      return read(part.x, part.y, part.w, part.h);
    };
  };

  const close = () => {
    renderer.dispose();
    renderer.forceContextLoss();
  };
  return { W, H, shoot, film, close };
}

const toBase64 = (blob) =>
  new Promise((res) => {
    const r = new FileReader();
    r.onload = () => res(String(r.result).split(",")[1]);
    r.readAsDataURL(blob);
  });

const canvasOf = ({ width, height, pixels }) => {
  const c = document.createElement("canvas");
  c.width = width;
  c.height = height;
  c.getContext("2d").putImageData(new ImageData(pixels, width, height), 0, 0);
  return c;
};

/** The stage's own ground (stage.css), for a picture that fills it: what shows wherever the model is not. */
function ground(ctx, w, h, bg) {
  if (!bg.startsWith("stage")) {
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
    return;
  }
  // radial-gradient(ellipse 70% 60% at 50% 42%, #17223b 0%, #0b1220 62%)
  ctx.fillStyle = "#0b1220";
  ctx.fillRect(0, 0, w, h);
  ctx.save();
  ctx.translate(w * 0.5, h * 0.42);
  ctx.scale(w * 0.7, h * 0.6);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  g.addColorStop(0, "#17223b");
  g.addColorStop(0.62, "#0b1220");
  ctx.fillStyle = g;
  ctx.fillRect(-2, -2, 4, 4);
  ctx.restore();
}

/** A shot laid over a ground, as an opaque canvas. */
function over(shot, bg) {
  const c = document.createElement("canvas");
  c.width = shot.width;
  c.height = shot.height;
  const ctx = c.getContext("2d");
  ground(ctx, c.width, c.height, bg);
  ctx.drawImage(canvasOf(shot), 0, 0);
  return c;
}

const scaled = (full, w) => {
  if (w >= full.width) return full;
  const c = document.createElement("canvas");
  c.width = w;
  c.height = Math.round((full.height * w) / full.width);
  const ctx = c.getContext("2d");
  ctx.imageSmoothingQuality = "high";
  // Halve in steps: one big step aliases.
  let src = full;
  while (src.width / 2 > w) {
    const h = document.createElement("canvas");
    h.width = Math.round(src.width / 2);
    h.height = Math.round(src.height / 2);
    const hc = h.getContext("2d");
    hc.imageSmoothingQuality = "high";
    hc.drawImage(src, 0, 0, h.width, h.height);
    src = h;
  }
  ctx.drawImage(src, 0, 0, c.width, c.height);
  return c;
};

/** A picture's pieces laid side by side as a small picture of their own (the forecourt's cut-outs: layout.ts `lifeAtlas`). */
function packed(full, atlas) {
  const c = document.createElement("canvas");
  c.width = atlas.w;
  c.height = atlas.h;
  const ctx = c.getContext("2d");
  for (const p of atlas.cuts) ctx.drawImage(full, p.sx, p.sy, p.sw, p.sh, p.ax, p.ay, p.sw, p.sh);
  return c;
}

/**
 * Render a spec and encode it: WebP at each asked width, and a PNG over the
 * page's ground to look at. `view` poses the camera (a still of the walk);
 * such a picture fills the stage, so it is laid over the stage's ground.
 * `atlas` keeps only its pieces, side by side.
 */
window.renderToFiles = async (spec, widths, quality = 0.86, previewBg = "#0e1528", previewWidth = 1400, view = null, atlas = null) => {
  const s = await openSpec(spec);
  const shot = s.shoot(view);
  s.close();
  const full = view ? over(shot, "stage") : canvasOf(shot);
  const files = [];
  for (const w of widths) {
    const c = atlas ? packed(full, atlas) : scaled(full, w);
    const blob = await new Promise((r) => c.toBlob(r, "image/webp", quality));
    files.push({ width: c.width, height: c.height, type: "webp", data: await toBase64(blob) });
  }
  const pv = over({ width: shot.width, height: shot.height, pixels: shot.pixels }, view ? "stage" : previewBg);
  const png = await new Promise((r) => scaled(pv, previewWidth).toBlob(r, "image/png"));
  files.push({ width: Math.min(pv.width, previewWidth), height: pv.height, type: "png", data: await toBase64(png) });
  return { width: shot.width, height: shot.height, files };
};

/* A clip: the spec is opened once, then asked for its frames, each a PNG over the stage's ground. */
let clip = null;
window.openClip = async (spec) => {
  if (clip) clip.close();
  clip = await openSpec(spec);
  return { width: clip.W, height: clip.H };
};
window.shootFrame = async (view) => {
  const c = over(clip.shoot(view, true), "stage");
  return toBase64(await new Promise((r) => c.toBlob(r, "image/png")));
};
window.closeClip = () => {
  if (clip) clip.close();
  clip = null;
};
/*
 * A place's film (live.ts): the spec is the place's still less what moves, `cast` what moves as the still has
 * it. Each frame is asked for with those solids as they then are, and comes back as a PNG of `part` alone,
 * over the stage's ground, and with the still's own pixels at its edges (`edge` pixels in), so it lies in the
 * still with no line round it.
 */
let live = null;
window.openFilm = async (spec, cast, view, part, n, edge) => {
  if (live) live.spec.close();
  const s = await openSpec(spec, cast);
  const frame = s.film(view, part, n);
  // The stage's ground under this part of the picture.
  const whole = document.createElement("canvas");
  whole.width = s.W;
  whole.height = s.H;
  ground(whole.getContext("2d"), s.W, s.H, "stage");
  const under = document.createElement("canvas");
  under.width = part.w;
  under.height = part.h;
  under.getContext("2d").drawImage(whole, -part.x, -part.y);
  const lay = (shot) => {
    const c = document.createElement("canvas");
    c.width = part.w;
    c.height = part.h;
    const ctx = c.getContext("2d");
    ctx.drawImage(under, 0, 0);
    ctx.drawImage(canvasOf(shot), 0, 0);
    return c;
  };
  // The still's own part, kept where the film meets it: whole at the edge, gone `edge` pixels in.
  const still = lay(frame(cast));
  const rim = document.createElement("canvas");
  rim.width = part.w;
  rim.height = part.h;
  const rc = rim.getContext("2d");
  rc.drawImage(still, 0, 0);
  const px = rc.getImageData(0, 0, part.w, part.h);
  const ease = (v) => (v <= 0 ? 0 : v >= 1 ? 1 : v * v * (3 - 2 * v));
  for (let y = 0; y < part.h; y++) {
    for (let x = 0; x < part.w; x++) {
      const inside = ease(Math.min(x, part.w - 1 - x) / edge) * ease(Math.min(y, part.h - 1 - y) / edge);
      px.data[(y * part.w + x) * 4 + 3] = Math.round(255 * (1 - inside));
    }
  }
  rc.putImageData(px, 0, 0);
  live = { spec: s, frame, lay, rim, still, part };
  return { width: part.w, height: part.h };
};
const png = async (c) => toBase64(await new Promise((r) => c.toBlob(r, "image/png")));
window.shootFilm = async (prims) => {
  const c = live.lay(live.frame(prims));
  c.getContext("2d").drawImage(live.rim, 0, 0);
  return png(c);
};
/** The film's first frame, to look at. */
window.filmStill = () => png(live.still);
/**
 * How far the film's first frame is, at most (0–255), from the still as the still is drawn on its own: its
 * whole spec, every solid in it, the whole picture, then the film's part of it. It should be nothing at all.
 */
window.filmCheck = async (spec, view) => {
  const s = await openSpec(spec);
  const whole = s.shoot(view, true);
  s.close();
  const { x, y, w, h } = live.part;
  const pixels = new Uint8ClampedArray(w * h * 4);
  for (let r = 0; r < h; r++) pixels.set(whole.pixels.subarray(((y + r) * whole.width + x) * 4, ((y + r) * whole.width + x + w) * 4), r * w * 4);
  const a = live.lay({ width: w, height: h, pixels }).getContext("2d").getImageData(0, 0, w, h).data;
  const b = live.still.getContext("2d").getImageData(0, 0, w, h).data;
  let worst = 0;
  for (let i = 0; i < a.length; i++) worst = Math.max(worst, Math.abs(a[i] - b[i]));
  return worst;
};
window.closeFilm = () => {
  if (live) live.spec.close();
  live = null;
};
window.rendererReady = true;
log("ready");
