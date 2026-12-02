/**
 * Clavis Hotel as solids: what tools/clavis-model renders into the model's
 * images (public/apps/clavis/model/). The page never loads this file. It
 * shares layout.ts and hotel.ts with the page, so a rendered image and the
 * page's overlays (room tints, labels, the picked floor's windows, the
 * pointer's targets) agree to the pixel, and a window is lit in the picture
 * exactly when hotel.ts has its room occupied.
 *
 * Plain data, no three.js: `RENDERS` is the list the tool walks. Change
 * anything here and run `node tools/clavis-model/build.mjs`.
 *
 * Units are metres; +z is up. `rot` turns a solid about a vertical axis, in
 * degrees, from +x towards +y. What is tagged "live:<place>" is what that
 * place's film moves (`LIVE_FILMS`, at the end): in every other picture it
 * stands as it does at the film's first frame. Rules the page depends on:
 *   - A "catcher" material is not painted: the page's own colour shows there,
 *     under the shadow that falls on it (a guest floor's room floors).
 *   - Nothing see-through stands in front of a catcher.
 *   - In front of the podium's two near faces nothing stands taller than its
 *     distance from the face (layout.ts `liftOutline`), or it would lift off
 *     with the building.
 */
import { FLOORS } from "../hotel.ts";
import { FACADE, GROUND, LIFE, MODEL_IMAGES, PODIUM, ROOF, SILL, SITE, SKIES, TOWER, TOWER_AT, WALL, exteriorBox, exteriorImage, floorBox, floorZ, lifeAtlas, roomRect, type Sky } from "./layout.ts";
import { LIVE, LIVE_IDS, liveRect, stillSize, type LiveId, type Rect } from "./live.ts";
import { FRAME, STILL_WIDTH, STOP, type Framing, type Pose, type Scene, type StopId, type Vec3 } from "./walk.ts";

/**
 * How a solid differs between the open floor's picture and eye level. `grow`:
 * it stands at this part of its height when the floor is open (a cut wall)
 * and at all of it at eye level. `lift`: it sits this much lower when the
 * floor is open. `under`: it is seen only by a camera below this height (a
 * ceiling), so never in the model's own pictures.
 */
type Walk = { tag?: string; grow?: number; lift?: number; under?: number; xf?: Xf };
/**
 * A solid moved from where it was written: the rows of [R | t], twelve
 * numbers, applied before `rot`. Only what is alive has one (a figure's limbs
 * in a place's film); at rest it is left out, so a solid at rest is the very
 * solid the stills were drawn from.
 */
export type Xf = number[];
export type Prim =
  | ({ t: "box"; p: [number, number, number]; s: [number, number, number]; m: string; r?: number; rot?: number; piv?: [number, number] } & Walk)
  | ({ t: "cyl"; p: [number, number, number]; r: number; r2?: number; h: number; m: string } & Walk)
  | ({ t: "sph" | "ico"; p: [number, number, number]; r: number; s?: [number, number, number]; m: string } & Walk)
  | ({ t: "text"; p: [number, number, number]; text: string; size: number; depth: number; face: "left" | "right"; m: string } & Walk)
  | { t: "light"; p: [number, number, number]; c: string; i: number; d: number; tag?: string };

export type Material = { c?: string; rough?: number; metal?: number; e?: string; ei?: number; o?: number; kind?: "catcher"; cast?: boolean };
export type Light = {
  sky: { zenith: string; horizon: string; e: number };
  key: { dir: [number, number, number]; c: string; e: number; spread: number };
  fill?: { dir: [number, number, number]; c: string; e: number };
  bounce?: { c: string; e: number };
  exposure: number;
  glow?: number;
  catch?: number;
  shade?: number;
};
/** A picture of the model on its own drawing (`box`, `scale`), or of the walk through a posed camera (`frame`). */
export type Spec = {
  name: string;
  box?: { x: number; y: number; w: number; h: number };
  scale?: number;
  frame?: { w: number; h: number };
  prims: Prim[];
  materials: Record<string, Material>;
  light: Light;
  /** The light at eye level; a clip that comes down from the open model goes from `light` to this as its walls rise. */
  lightIn?: Light;
  samples: number;
  /** The shadow maps' side, in texels. */
  shadow?: number;
  overlayTag?: string;
};

type Opt = { r?: number; rot?: number; piv?: [number, number] };

/** A list of solids being written, at an offset; `with` marks what is written inside it. */
function kit(ox = 0, oy = 0, oz = 0, out: Prim[] = []) {
  let mark: Walk = {};
  return {
    out,
    with(w: Walk, f: () => void) {
      const before = mark;
      mark = { ...mark, ...w };
      // A move is given where this kit writes: about the same point once the kit's offset is added.
      if (w.xf) {
        const m = w.xf;
        const o = [ox, oy, oz];
        mark.xf = m.map((v, i) => (i % 4 === 3 ? v + o[(i - 3) / 4] - (m[i - 3] * ox + m[i - 2] * oy + m[i - 1] * oz) : v));
      }
      f();
      mark = before;
    },
    tagged(t: string, f: () => void) {
      this.with({ tag: t }, f);
    },
    box(x: number, y: number, z: number, w: number, d: number, h: number, m: string, o: Opt = {}) {
      out.push({
        t: "box",
        p: [x + ox, y + oy, z + oz],
        s: [w, d, h],
        m,
        ...(o.r ? { r: o.r } : {}),
        ...(o.rot ? { rot: o.rot } : {}),
        ...(o.piv ? { piv: [o.piv[0] + ox, o.piv[1] + oy] as [number, number] } : {}),
        ...mark,
      });
    },
    cyl(x: number, y: number, z: number, r: number, h: number, m: string, r2?: number) {
      out.push({ t: "cyl", p: [x + ox, y + oy, z + oz], r, h, m, ...(r2 === undefined ? {} : { r2 }), ...mark });
    },
    sph(x: number, y: number, z: number, r: number, m: string, s?: [number, number, number]) {
      out.push({ t: "sph", p: [x + ox, y + oy, z + oz], r, m, ...(s ? { s } : {}), ...mark });
    },
    ico(x: number, y: number, z: number, r: number, m: string, s?: [number, number, number]) {
      out.push({ t: "ico", p: [x + ox, y + oy, z + oz], r, m, ...(s ? { s } : {}), ...mark });
    },
    text(x: number, y: number, z: number, text: string, size: number, depth: number, face: "left" | "right", m: string) {
      out.push({ t: "text", p: [x + ox, y + oy, z + oz], text, size, depth, face, m, ...mark });
    },
    light(x: number, y: number, z: number, c: string, i: number, d: number) {
      out.push({ t: "light", p: [x + ox, y + oy, z + oz], c, i, d, ...(mark.tag ? { tag: mark.tag } : {}) });
    },
  };
}
type K = ReturnType<typeof kit>;

/* ── Moves, for what is alive ── */

const REST: Xf = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0];
const atRest = (m: Xf) => m.every((v, i) => v === REST[i]);
/** A turn about an axis through a point, in degrees, right-handed. */
function turn(at: Vec3, axis: Vec3, deg: number): Xf {
  const a = (deg * Math.PI) / 180;
  const [x, y, z] = axis;
  const [c, sn] = [Math.cos(a), Math.sin(a)];
  const t = 1 - c;
  const R = [t * x * x + c, t * x * y - sn * z, t * x * z + sn * y, t * x * y + sn * z, t * y * y + c, t * y * z - sn * x, t * x * z - sn * y, t * y * z + sn * x, t * z * z + c];
  const move = [0, 1, 2].map((i) => at[i] - (R[3 * i] * at[0] + R[3 * i + 1] * at[1] + R[3 * i + 2] * at[2]));
  return [R[0], R[1], R[2], move[0], R[3], R[4], R[5], move[1], R[6], R[7], R[8], move[2]];
}
/** One move after another: `a` after `b`. */
function after(a: Xf, b: Xf): Xf {
  const out: Xf = [];
  for (let i = 0; i < 3; i++) {
    for (let j = 0; j < 4; j++) out.push(a[4 * i] * b[j] + a[4 * i + 1] * b[4 + j] + a[4 * i + 2] * b[8 + j] + (j === 3 ? a[4 * i + 3] : 0));
  }
  return out;
}
const up = (dz: number): Xf => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, dz];
const ACROSS: Vec3 = [1, 0, 0];
/** 0 before `a`, 1 from `b` to `c`, 0 after `e`, smoothly. */
const smooth = (u: number) => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));
const bump = (t: number, a: number, b: number, c: number, e: number) => smooth((t - a) / (b - a)) * (1 - smooth((t - c) / (e - c)));

/** A steady 0–1 from a few integers: which window has its curtain drawn, and so on. */
function chance(a: number, b = 0, c = 0): number {
  let h = (a * 374761393 + b * 668265263 + c * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

type Time = Sky;
const glow = (c: string, ei: number): Material => ({ c: "#1c1712", e: c, ei });
/**
 * How strong something lit is at a time of day, from what it is by night and
 * at dawn: dusk has most of the night's light on already, and by day there is
 * less than at dawn.
 */
const lv = (time: Time, night: number, dawn: number) => (time === "night" ? night : time === "dawn" ? dawn : time === "dusk" ? dawn + (night - dawn) * 0.78 : dawn * 0.3);
/** The part of the occupied rooms with their lights on. */
const AWAKE: Record<Time, number> = { night: 1, dusk: 0.74, dawn: 0.14, day: 0 };

function materials(time: Time): Record<string, Material> {
  const n = time === "night" || time === "dusk";
  const at = (night: number, dawn: number) => lv(time, night, dawn);
  return {
    white: { c: "#f2f0eb" },
    plaster: { c: "#ebe7e0" },
    stone: { c: "#d6d2c9", rough: 0.8 },
    lobbyFloor: { c: "#e3dacb", rough: 0.55 },
    inlay: { c: "#b9a98f", rough: 0.5 },
    joint: { c: "#cbbfab", rough: 0.6 },
    tile: { c: "#e3e8ee", rough: 0.5 },
    woodFloor: { c: "#b99872", rough: 0.6 },
    carpet: { c: "#c2b7a8" },
    runner: { c: "#a9753c" },
    asphalt: { c: "#474b55" },
    mark: { c: "#ebe8e1" },
    walnut: { c: "#553f2f", rough: 0.55 },
    wood: { c: "#b79874", rough: 0.7 },
    woodDark: { c: "#7b5d44", rough: 0.65 },
    door: { c: "#8a6a4d", rough: 0.6 },
    brass: { c: "#c9a35d", rough: 0.35, metal: 0.55 },
    steel: { c: "#c6ccd4", rough: 0.4, metal: 0.45 },
    dark: { c: "#262b36", rough: 0.5 },
    // By night the glass is clear and the rooms show; by day it holds the sky.
    glass: n ? { c: "#8ea5d2", rough: 0.08, o: time === "dusk" ? 0.22 : 0.16, cast: false } : { c: "#d3e3f7", rough: 0.08, o: 0.5, cast: false },
    glassDark: { c: n ? "#18223c" : "#63779c", rough: 0.15 },
    nightGlass: { c: "#101a33", rough: 0.15, e: "#27407a", ei: 0.25 },
    frost: { c: "#dfe7f1", rough: 0.4 },
    // A lit room's own surfaces: the wall facing the window, the walls beside it, its floor. A warm, an amber and a television's blue.
    rwA: glow("#ffd9a6", at(0.86, 0.5)),
    rsA: glow("#ffcf96", at(0.6, 0.36)),
    rfA: glow("#d69a5e", at(0.42, 0.26)),
    rwB: glow("#ffc27c", at(0.72, 0.44)),
    rsB: glow("#ffb768", at(0.5, 0.3)),
    rfB: glow("#c98a4c", at(0.36, 0.22)),
    rwT: glow("#b5caff", at(0.6, 0.36)),
    rsT: glow("#9db6f2", at(0.42, 0.26)),
    rfT: glow("#7f95c9", at(0.3, 0.2)),
    paneLobby: glow("#ffd7a0", at(0.7, 0.25)),
    curtain: { c: "#e8dfd0", e: "#ffd9a6", ei: at(0.62, 0.3) },
    curtainOff: { c: "#cfc8bc" },
    drape: { c: "#e4ddd0" },
    flower: { c: "#e8a7a0" },
    flowerPale: { c: "#f4e3c8" },
    book: { c: "#c7b08d" },
    shade: { c: "#2a2622" },
    sign: glow("#fff0d2", at(1.5, 1.0)),
    amber: glow("#f59e0b", at(3.2, 1.4)),
    amberGlow: glow("#ffb347", at(3, 0.8)),
    lamp: glow("#ffdcab", at(5.5, 0.9)),
    // A lamp seen close, at eye level: lit, not blinding.
    sconce: glow("#ffdcab", 1.3),
    spot: glow("#fff0d6", 2.6),
    bulb: glow("#ffe2b8", at(6, 0.6)),
    screen: glow("#ffe9c9", 1.5),
    screenCool: glow("#bcd2ff", 1.6),
    head: glow("#fff3d6", at(5, 0.4)),
    tail: glow("#ff3b2f", at(2.2, 0.5)),
    leaf: { c: "#7c9c78" },
    leafDark: { c: "#5f8263" },
    hedge: { c: "#6f9070" },
    linen: { c: "#f6f4ef" },
    duvet: { c: "#fbfaf7" },
    pillow: { c: "#ffffff" },
    sofa: { c: "#d9cdb9" },
    fabric: { c: "#c9bfae" },
    amberFabric: { c: "#e2a23c" },
    amberMat: { c: "#c98a2c" },
    rug: { c: "#e6dccb" },
    rugWarm: { c: "#cdb698" },
    case: { c: "#2c3a56" },
    taxi: { c: "#f0a81e", rough: 0.4 },
    carWhite: { c: "#eceae6", rough: 0.35 },
    carDark: { c: "#3a4050", rough: 0.35 },
    // People give a little of their own colour back, so a figure in a corridor's shade still reads as one.
    skin: { c: "#e7c3a1", e: "#e7c3a1", ei: 0.16 },
    skinDeep: { c: "#b98563", e: "#b98563", ei: 0.16 },
    hair: { c: "#2a221e" },
    hairBrown: { c: "#5a3d2b" },
    staff: { c: "#2f3c5e", e: "#2f3c5e", ei: 0.14 },
    guestTan: { c: "#c79a6b", e: "#c79a6b", ei: 0.12 },
    guestBlue: { c: "#7a8fb8", e: "#7a8fb8", ei: 0.12 },
    guestRose: { c: "#a55f6f", e: "#a55f6f", ei: 0.12 },
    housekeeping: { c: "#22a096", e: "#22a096", ei: 0.14 },
    robe: { c: "#ddd4c3", e: "#ddd4c3", ei: 0.06 },
    chef: { c: "#f6f6f4" },
    passport: { c: "#7b2d3a" },
    // A ceiling lets the sky through: the rooms under it are lit as the open model is.
    ceiling: { c: "#f3f0ea", cast: false },
    roomCarpet: { c: "#d8cfc0" },
    art: { c: "#d9843a", rough: 0.6 },
    artPale: { c: "#efe3cf", rough: 0.6 },
    paper: { c: "#f7f5f0" },
    // What a place's film adds: the scanner's light as it reads, a row of the audit not yet posted, a lit room behind an opening door.
    scan: glow("#fff1cf", 3.6),
    rowPale: { c: "#efe6d3" },
    roomWarm: glow("#ffd9a6", 1.25),
    // The city beyond a window, far off: its lights only.
    cityWarm: { c: "#000000", e: "#ffcf8e", ei: 3.2, cast: false },
    cityCool: { c: "#000000", e: "#cfe0ff", ei: 2.6, cast: false },
    cityRed: { c: "#000000", e: "#ff5a3c", ei: 2.4, cast: false },
    catch: { kind: "catcher" },
  };
}

/* ── Small things, reused ── */

/**
 * How a figure holds itself, in degrees: `lean` forward from the hips, `sway`
 * sideways from the feet, `nod` of the head, each arm and each leg swung
 * forward ([left, right]), and `rise` in metres. Nothing given is standing
 * straight, as every figure in the stills does.
 */
type Stance = { lean?: number; sway?: number; nod?: number; arms?: [number, number]; legs?: [number, number]; rise?: number };

/** A figure the height of a person: legs, a body with its arms, a head. It faces +y; `rot` turns it. */
function person(k: K, x: number, y: number, body: string, hair = "hair", o: { rot?: number; skin?: string; hat?: boolean; legs?: string; stance?: Stance } = {}) {
  const turned = { rot: o.rot, piv: [x, y] as [number, number] };
  const skin = o.skin ?? "skin";
  const st = o.stance ?? {};
  const whole = after(up(st.rise ?? 0), turn([x, y, 0], [0, 1, 0], st.sway ?? 0));
  const upper = after(whole, turn([x, y, 0.84], ACROSS, -(st.lean ?? 0)));
  const head = after(upper, turn([x, y, 1.43], ACROSS, -(st.nod ?? 0)));
  // A part that has moved carries its move; a round one (it has no `rot`) is turned to face the figure's way by it too.
  const part = (m: Xf, f: () => void, round = false) => (atRest(m) ? f() : k.with({ xf: round && o.rot ? after(turn([x, y, 0], [0, 0, 1], o.rot), m) : m }, f));
  [-0.165, 0.015].forEach((dx, i) => part(after(whole, turn([x, y, 0.86], ACROSS, st.legs?.[i] ?? 0)), () => k.box(x + dx, y - 0.085, 0, 0.15, 0.17, 0.86, o.legs ?? body, { r: 0.06, ...turned })));
  part(upper, () => k.box(x - 0.2, y - 0.115, 0.8, 0.4, 0.23, 0.6, body, { r: 0.1, ...turned }));
  [-0.285, 0.185].forEach((dx, i) => part(after(upper, turn([x, y, 1.34], ACROSS, st.arms?.[i] ?? 0)), () => k.box(x + dx, y - 0.06, 0.8, 0.1, 0.12, 0.58, body, { r: 0.05, ...turned })));
  part(upper, () => k.cyl(x, y, 1.38, 0.05, 0.1, skin), true);
  part(
    head,
    () => {
      k.sph(x, y, 1.565, 0.112, skin, [0.92, 1, 1.14]);
      if (o.hat) k.cyl(x, y, 1.63, 0.11, 0.22, "chef", 0.125);
      else k.sph(x, y, 1.615, 0.12, hair, [0.98, 1.04, 0.8]);
    },
    true,
  );
}

function suitcase(k: K, x: number, y: number, m = "case") {
  k.box(x, y, 0.05, 0.44, 0.27, 0.62, m, { r: 0.05 });
  k.box(x + 0.16, y + 0.11, 0.67, 0.12, 0.05, 0.3, "dark");
}

function plant(k: K, x: number, y: number, s = 1) {
  k.cyl(x, y, 0, 0.3 * s, 0.55 * s, "white", 0.36 * s);
  k.ico(x, y, 1.0 * s, 0.52 * s, "leaf");
  k.ico(x + 0.22 * s, y - 0.14 * s, 1.42 * s, 0.36 * s, "leafDark");
  k.ico(x - 0.24 * s, y + 0.16 * s, 1.3 * s, 0.33 * s, "leaf");
}

/** A tree. Its crown is tagged: the page lays a copy of it over the picture's own, to sway. */
function tree(k: K, x: number, y: number, s = 1) {
  k.cyl(x, y, 0, 0.13 * s, 1.7 * s, "woodDark");
  k.tagged("leaf", () => {
    k.ico(x, y, 2.5 * s, 1.25 * s, "leaf");
    k.ico(x + 0.55 * s, y - 0.3 * s, 3.35 * s, 0.9 * s, "leafDark");
    k.ico(x - 0.5 * s, y + 0.4 * s, 3.15 * s, 0.78 * s, "leaf");
  });
}

/** A car on the forecourt lane, nose towards +x. */
function car(k: K, x: number, y: number, body: string) {
  k.box(x, y, 0.3, 4.3, 1.8, 0.62, body, { r: 0.22 });
  k.box(x + 0.95, y + 0.12, 0.86, 2.3, 1.56, 0.56, "dark", { r: 0.2 });
  for (const wx of [0.85, 3.45]) for (const wy of [-0.02, 1.52]) k.cyl(x + wx, y + wy + 0.15, 0, 0.34, 0.62, "dark");
  for (const wy of [0.2, 1.3]) {
    k.box(x + 4.26, y + wy, 0.52, 0.06, 0.3, 0.14, "head");
    k.box(x - 0.02, y + wy, 0.56, 0.06, 0.3, 0.12, "tail");
  }
}

function sofa(k: K, x: number, y: number, w: number) {
  k.box(x, y, 0, w, 1.0, 0.42, "sofa", { r: 0.1 });
  k.box(x, y, 0.36, w, 0.3, 0.46, "sofa", { r: 0.1 });
  k.box(x, y, 0.3, 0.26, 1.0, 0.32, "sofa", { r: 0.1 });
  k.box(x + w - 0.26, y, 0.3, 0.26, 1.0, 0.32, "sofa", { r: 0.1 });
  k.box(x + 0.45, y + 0.34, 0.42, 0.5, 0.46, 0.15, "amberFabric", { r: 0.07, rot: 14 });
  k.box(x + w - 1.0, y + 0.34, 0.42, 0.5, 0.46, 0.15, "pillow", { r: 0.07, rot: -10 });
}

function armchair(k: K, x: number, y: number, rot = 0) {
  k.box(x, y, 0, 0.86, 0.82, 0.4, "fabric", { r: 0.1, rot });
  k.box(x, y + 0.6, 0.32, 0.86, 0.24, 0.5, "fabric", { r: 0.1, rot, piv: [x + 0.43, y + 0.41] });
}

function floorLamp(k: K, x: number, y: number, power: number) {
  k.cyl(x, y, 0, 0.16, 0.03, "brass");
  k.cyl(x, y, 0.03, 0.02, 1.35, "brass");
  k.cyl(x, y, 1.3, 0.2, 0.3, "lamp", 0.14);
  if (power) k.light(x, y, 1.45, "#ffd7a0", power, 4.5);
}

/* ── The ground floor: lobby, front desk, lounge, kitchen, back office ── */

/** The lobby's clear height. Open, the floor's walls stand cut at WALL; at eye level they reach the ceiling. */
const HG = 5.5;
const CUT_G = { grow: WALL / HG };
/** The wall behind the front desk, with the hotel's name on it: 1.9 high in the open floor, 3.4 at eye level. */
const NAME_WALL = 3.4;

/** Everything inside the ground floor's outer walls (also what shows through the podium's glass from outside). */
function groundInside(k: K, lights: number) {
  const g = GROUND;
  k.box(0, 0, 0, g.w, g.d, 0.02, "lobbyFloor");
  // Laid in large slabs: their joints run the length and the width of the hall.
  for (let y = 1.2; y < g.d; y += 1.2) if (y > 9.2) k.box(0, y - 0.006, 0.02, g.w, 0.012, 0.002, "joint");
  for (let x = 1.2; x < g.w; x += 1.2) k.box(x - 0.006, 9.2, 0.02, 0.012, g.d - 9.2, 0.002, "joint");
  k.box(g.kitchen.x + 0.1, g.kitchen.y, 0.02, g.kitchen.w - 0.1, g.kitchen.d - 0.1, 0.01, "tile");
  k.box(g.office.x, g.office.y, 0.02, g.office.w - 0.1, g.office.d - 0.1, 0.01, "woodFloor");

  // Inner walls: the kitchen and the back office, a door's width left in each.
  const t = 0.2;
  const K0 = g.kitchen;
  const O = g.office;
  k.with(CUT_G, () => {
    k.box(K0.x - t / 2, 0, 0, t, 6.5, HG, "white");
    k.box(K0.x - t / 2, 8, 0, t, K0.d - 8 + t / 2, HG, "white");
    k.box(K0.x, K0.d - t / 2, 0, 2, t, HG, "white");
    k.box(K0.x + 4, K0.d - t / 2, 0, K0.w - 4, t, HG, "white");
    k.box(O.w - t / 2, 0, 0, t, 5.5, HG, "white");
    k.box(O.w - t / 2, 7, 0, t, O.d - 7 + t / 2, HG, "white");
    k.box(0, O.d - t / 2, 0, O.w, t, HG, "white");
  });

  // The front desk: a walnut counter under stone, the hotel's name on the wall behind it.
  const d = g.desk;
  k.box(d.x, d.y, 0, d.w, d.d, 1.02, "woodDark", { r: 0.03 });
  k.box(d.x - 0.1, d.y - 0.1, 1.02, d.w + 0.2, d.d + 0.2, 0.07, "stone", { r: 0.02 });
  for (let i = 0; i < 24; i++) k.box(d.x + 0.2 + i * 0.41, d.y + d.d, 0.08, 0.05, 0.03, 0.86, "brass");
  k.box(d.x + 0.1, d.y + d.d + 0.01, 0.02, d.w - 0.2, 0.04, 0.04, "amberGlow");
  k.light(d.x + 5, d.y + d.d + 0.7, 0.35, "#ffb347", 2.2 * lights, 3.2);
  for (const mx of [d.x + 2.4, d.x + 6.6]) {
    k.cyl(mx, d.y + 0.32, 1.09, 0.06, 0.24, "dark");
    k.box(mx - 0.33, d.y + 0.28, 1.3, 0.66, 0.05, 0.42, "dark", { r: 0.015 });
    k.box(mx - 0.3, d.y + 0.265, 1.33, 0.6, 0.015, 0.36, "screen");
  }
  k.box(d.x + 4.55, d.y + 0.7, 1.09, 0.52, 0.38, 0.09, "dark", { r: 0.02 });
  k.box(d.x + 4.64, d.y + 0.76, 1.18, 0.3, 0.22, 0.015, "passport");
  k.box(d.x + 4.58, d.y + 0.98, 1.181, 0.46, 0.025, 0.012, "amberGlow");
  k.box(d.x + 5.9, d.y + 0.74, 1.09, 0.3, 0.22, 0.06, "white", { r: 0.015 });
  k.box(d.x + 5.95, d.y + 0.77, 1.15, 0.2, 0.13, 0.008, "amberFabric");
  k.sph(d.x + 1.2, d.y + 0.9, 1.13, 0.06, "brass");
  // The wall behind it, in walnut slats, the hotel's name on it. The name rides up with the wall.
  k.with({ grow: 1.9 / NAME_WALL }, () => {
    k.box(d.x + 0.3, d.y - 2.6, 0, d.w - 0.6, 0.3, NAME_WALL, "woodDark");
    for (let i = 0; i < 47; i++) k.box(d.x + 0.4 + i * 0.2, d.y - 2.3, 0, 0.07, 0.03, NAME_WALL, "walnut");
  });
  k.with({ lift: 1.3 }, () => {
    k.text(d.x + 2.5, d.y - 2.27, 2.32, "Clavis Hotel", 0.5, 0.05, "left", "sign");
    k.sph(d.x + 2.0, d.y - 2.25, 2.56, 0.17, "amber");
  });
  k.light(d.x + 5, d.y - 1.5, 1.7, "#ffd7a0", 5 * lights, 4.5);
  k.light(d.x + 5, d.y + 0.6, 2.3, "#ffe2bd", 9 * lights, 6.5);
  k.box(d.x - 0.6, d.y + 1.7, 0.02, d.w + 1.2, 3.5, 0.02, "rug", { r: 0.02 });
  plant(k, d.x - 1.3, d.y + 0.5, 1.1);
  plant(k, d.x + d.w + 1.3, d.y + 0.5, 1.1);
  k.tagged("live:desk", () => deskLife(k, 0));
  suitcase(k, d.x + 5.75, d.y + 2.35);

  // The hall: an inlaid border, columns, a table of flowers between the doors and the desk.
  for (const [bx, by, bw, bd] of [[9.4, 9.4, 14.2, 0.18], [9.4, 20.9, 14.2, 0.18], [9.4, 9.4, 0.18, 11.68], [23.42, 9.4, 0.18, 11.68]]) k.box(bx, by, 0.02, bw, bd, 0.008, "inlay");
  k.with(CUT_G, () => {
    for (const [cx, cy] of [[4.5, 10.6], [4.5, 17.4], [21.6, 10.6], [21.6, 17.6]]) k.box(cx - 0.28, cy - 0.28, 0, 0.56, 0.56, HG, "white", { r: 0.03 });
  });
  const [fx, fy] = [11.8, 19.2];
  k.cyl(fx, fy, 0, 0.12, 0.72, "brass");
  k.cyl(fx, fy, 0.72, 0.85, 0.06, "stone");
  k.cyl(fx, fy, 0.78, 0.16, 0.3, "white", 0.11);
  k.ico(fx, fy, 1.36, 0.42, "flower");
  k.ico(fx + 0.26, fy - 0.16, 1.52, 0.27, "flowerPale");
  k.ico(fx - 0.24, fy + 0.16, 1.5, 0.25, "leaf");
  k.light(fx, fy, 2.4, "#ffe2bd", 5 * lights, 5);

  // The west side: the concierge's desk, a reading corner by the bookshelves.
  k.box(6.2, 18.2, 0, 1.7, 0.7, 1.02, "woodDark", { r: 0.03 });
  k.box(6.15, 18.15, 1.02, 1.8, 0.8, 0.05, "stone");
  k.cyl(6.55, 18.5, 1.07, 0.07, 0.02, "brass");
  k.cyl(6.55, 18.5, 1.09, 0.012, 0.22, "brass");
  k.cyl(6.55, 18.5, 1.28, 0.11, 0.13, "lamp", 0.07);
  k.light(6.6, 18.9, 1.5, "#ffd7a0", 3 * lights, 3.6);
  person(k, 7.05, 17.75, "staff", "hairBrown");
  k.box(0.02, 10.2, 0, 0.42, 5.2, 1.44, "woodDark");
  for (let s = 0; s < 3; s++) for (let b = 0; b < 9; b++) if (chance(s, b, 5) < 0.8) k.box(0.44, 10.35 + b * 0.55, 0.16 + s * 0.44, 0.03, 0.42, 0.3, chance(s, b, 9) < 0.5 ? "book" : "linen");
  k.box(1.6, 10.6, 0.02, 5.4, 4.6, 0.02, "rugWarm", { r: 0.02 });
  armchair(k, 2.2, 11.0, 0);
  armchair(k, 4.6, 11.0, 0);
  armchair(k, 3.4, 13.6, 180);
  k.cyl(3.85, 12.5, 0, 0.5, 0.36, "wood");
  k.box(3.6, 12.3, 0.36, 0.34, 0.24, 0.04, "amberFabric", { rot: -14 });
  floorLamp(k, 1.3, 14.9, 6 * lights);

  // Supper tables between the lounge and the kitchen, a candle on each.
  for (const [tx, ty] of [[26.4, 11.0], [29.6, 11.0], [32.8, 11.0]]) {
    k.cyl(tx, ty, 0, 0.06, 0.7, "dark");
    k.cyl(tx, ty, 0.7, 0.52, 0.04, "linen");
    k.sph(tx, ty, 0.8, 0.045, "bulb");
    for (const dx of [-0.82, 0.82]) {
      k.box(tx + dx - 0.22, ty - 0.22, 0, 0.44, 0.44, 0.44, "fabric", { r: 0.07 });
      k.box(tx + dx + (dx < 0 ? -0.22 : 0.16), ty - 0.22, 0.4, 0.06, 0.44, 0.42, "fabric", { r: 0.02 });
    }
  }
  k.light(29.6, 11.2, 1.9, "#ffd3a0", 5 * lights, 5.5);

  // The lifts.
  const L = g.lifts;
  k.with(CUT_G, () => k.box(L.x, L.y, 0, L.w, L.d, HG, "white"));
  k.with({ grow: 1.42 / 2.2 }, () => {
    for (const lx of [L.x + 0.45, L.x + 2.25]) k.box(lx, L.y + L.d, 0, 1.3, 0.05, 2.2, "brass");
  });
  k.box(L.x + 1.9, L.y + L.d + 0.01, 1.05, 0.2, 0.02, 0.12, "amberGlow");

  // The lounge.
  const S = g.lounge;
  k.box(S.x + 0.8, S.y + 0.8, 0.02, S.w - 1.6, S.d - 1.8, 0.02, "rugWarm", { r: 0.02 });
  sofa(k, S.x + 1.4, S.y + 1.3, 3.2);
  sofa(k, S.x + 6.2, S.y + 1.3, 3.2);
  armchair(k, S.x + 2.4, S.y + 4.3, 180);
  armchair(k, S.x + 7.2, S.y + 4.3, 180);
  k.cyl(S.x + 3.0, S.y + 3.2, 0, 0.55, 0.36, "wood");
  k.cyl(S.x + 7.8, S.y + 3.2, 0, 0.55, 0.36, "wood");
  k.box(S.x + 2.8, S.y + 3.05, 0.36, 0.36, 0.26, 0.04, "amberFabric", { rot: 20 });
  floorLamp(k, S.x + 5.3, S.y + 1.2, 6 * lights);
  plant(k, S.x + 10.3, S.y + 5.9, 1.15);
  plant(k, 1.2, 20.4, 1.15);

  // The way in: a mat inside the doors, the luggage trolley beside them.
  k.box(14.2, 19.9, 0.02, 3.6, 1.9, 0.02, "amberMat", { r: 0.02 });
  k.box(19.4, 19.6, 0.14, 1.3, 0.62, 0.06, "brass");
  for (const px of [19.46, 20.64]) for (const py of [19.66, 20.16]) k.cyl(px, py, 0.2, 0.025, 1.4, "brass");
  k.box(19.44, 19.64, 1.58, 1.22, 0.54, 0.03, "brass");
  suitcase(k, 19.6, 19.75, "guestRose");
  suitcase(k, 20.12, 19.8, "case");

  // The kitchen.
  k.box(K0.x + 0.4, K0.y + 0.3, 0, K0.w - 0.8, 0.9, 0.92, "steel", { r: 0.02 });
  k.box(K0.x + K0.w - 1.3, K0.y + 1.3, 0, 0.9, K0.d - 2.4, 0.92, "steel", { r: 0.02 });
  for (const bx of [1.6, 2.4, 3.2, 4.0]) k.cyl(K0.x + bx, K0.y + 0.75, 0.92, 0.2, 0.02, "dark");
  k.cyl(K0.x + 2.4, K0.y + 0.75, 0.94, 0.22, 0.14, "steel");
  k.box(K0.x + 2.5, K0.y + 5.1, 0, 5, 0.9, 1.0, "steel", { r: 0.02 });
  k.cyl(K0.x + 5.6, K0.y + 5.55, 1.0, 0.28, 0.03, "white");
  k.sph(K0.x + 5.6, K0.y + 5.55, 1.03, 0.21, "steel", [1, 1, 0.85]);
  k.sph(K0.x + 5.6, K0.y + 5.55, 1.21, 0.035, "brass");
  k.cyl(K0.x + 3.6, K0.y + 5.55, 1.0, 0.24, 0.03, "white");
  person(k, K0.x + 4.5, K0.y + 3.6, "chef", "hair", { hat: true });
  k.light(K0.x + 6, K0.y + 3.6, 2.2, "#eaf1ff", 7 * lights, 6);

  // The back office: at 2 am the screen is lit and nobody is there.
  k.box(O.x + 2, O.y + 3, 0.7, 3.2, 1.3, 0.06, "wood", { r: 0.015 });
  for (const lx of [2.05, 5.05]) for (const ly of [3.05, 4.15]) k.box(O.x + lx, O.y + ly, 0, 0.1, 0.1, 0.7, "wood");
  k.cyl(O.x + 3.65, O.y + 3.3, 0.76, 0.14, 0.02, "dark");
  k.cyl(O.x + 3.65, O.y + 3.3, 0.78, 0.03, 0.2, "dark");
  k.box(O.x + 3.08, O.y + 3.26, 0.95, 1.14, 0.05, 0.66, "dark", { r: 0.015 });
  k.box(O.x + 3.12, O.y + 3.31, 0.99, 1.06, 0.012, 0.58, "screen");
  k.box(O.x + 3.3, O.y + 3.75, 0.76, 0.7, 0.24, 0.02, "dark");
  k.light(O.x + 3.65, O.y + 4.0, 1.25, "#ffdcae", 3.4 * lights, 3.6);
  k.box(O.x + 3.35, O.y + 4.7, 0.3, 0.6, 0.6, 0.12, "dark", { r: 0.05 });
  k.box(O.x + 3.35, O.y + 5.24, 0.4, 0.6, 0.08, 0.56, "dark", { r: 0.04 });
  k.cyl(O.x + 3.65, O.y + 5.0, 0, 0.05, 0.3, "steel");
  k.box(O.x + 0.4, O.y + 0.4, 0, 2.2, 0.7, 1.2, "white", { r: 0.02 });
  k.box(O.x + 6.3, O.y + 0.4, 0, 1.9, 0.6, 1.0, "wood", { r: 0.02 });
  k.cyl(O.x + 4.75, O.y + 3.35, 0.76, 0.09, 0.02, "brass");
  k.cyl(O.x + 4.75, O.y + 3.35, 0.78, 0.015, 0.3, "brass");
  k.cyl(O.x + 4.75, O.y + 3.35, 1.04, 0.13, 0.14, "lamp", 0.08);
  k.light(O.x + 4.75, O.y + 3.7, 1.15, "#ffd7a0", 2.4 * lights, 3.2);
  // On the screen, the night's figures as rows; papers and a cup by the keyboard.
  k.box(O.x + 3.17, O.y + 3.323, 1.47, 0.96, 0.004, 0.05, "dark");
  for (let i = 0; i < 5; i++) k.box(O.x + 3.17, O.y + 3.323, 1.36 - i * 0.075, 0.34, 0.004, 0.028, "woodDark");
  k.tagged("live:close", () => closeLife(k, 0));
  k.box(O.x + 2.3, O.y + 3.6, 0.76, 0.3, 0.42, 0.012, "paper", { rot: 9 });
  k.box(O.x + 2.36, O.y + 3.64, 0.772, 0.3, 0.42, 0.012, "paper", { rot: -6 });
  k.cyl(O.x + 4.35, O.y + 3.95, 0.76, 0.045, 0.1, "white");
  // On the walls: the clock at two, a board of the week's sheets. Each sits lower while the walls are cut.
  k.with({ lift: 0.75 }, () => {
    k.box(O.x + 1.15, O.y + 0.01, 1.82, 0.7, 0.05, 0.28, "dark", { r: 0.02 });
    k.text(O.x + 1.24, O.y + 0.06, 1.89, "02:00", 0.14, 0.012, "left", "amberGlow");
    k.box(O.x + 6.4, O.y + 0.02, 1.25, 1.7, 0.04, 1.0, "wood");
    for (let i = 0; i < 9; i++) k.box(O.x + 6.5 + (i % 3) * 0.55, O.y + 0.06, 1.38 + Math.floor(i / 3) * 0.28, 0.4, 0.012, 0.2, chance(i, 3, 41) < 0.5 ? "paper" : "amberFabric");
  });
  for (let i = 0; i < 8; i++) k.box(O.x + 0.5 + i * 0.26, O.y + 0.5, 1.2, 0.2, 0.34, 0.32, chance(i, 7, 43) < 0.35 ? "amberFabric" : chance(i, 7, 47) < 0.5 ? "book" : "linen");
  plant(k, O.x + 8.2, O.y + 7.2, 0.9);
}

/** What is over the ground floor, seen only from under it: the lobby's ceiling and its lights, the back office's lower one. */
function groundCeiling(k: K) {
  const g = GROUND;
  k.with({ under: HG - 0.6 }, () => {
    k.box(0, 0, HG, g.w, g.d, 0.2, "ceiling");
    for (const x of [7, 11, 15, 19, 23, 27, 31]) for (const y of [11.5, 15.5, 19.5]) k.cyl(x, y, HG - 0.03, 0.12, 0.03, "lamp");
    // A lit cove over the desk's wall.
    k.box(g.desk.x + 0.3, g.desk.y - 2.25, HG - 0.06, g.desk.w - 0.6, 0.12, 0.06, "amberGlow");
  });
  const O = g.office;
  k.with({ under: 2.5 }, () => {
    k.box(O.x, O.y, 3.0, O.w, O.d, 0.15, "ceiling");
    for (const [x, y] of [[2.5, 2.4], [6.5, 2.4], [2.5, 5.6], [6.5, 5.6]]) k.cyl(O.x + x, O.y + y, 2.97, 0.1, 0.03, "lamp");
  });
}

function groundFloor(): Prim[] {
  const k = kit();
  const g = GROUND;
  k.box(-0.5, -0.5, -0.6, g.w + 1, g.d + 1, 0.6, "white", { r: 0.03 });
  // The two far walls stand to the cut (at eye level, to the ceiling); the two near ones stop at the sill, glass in front.
  k.with(CUT_G, () => {
    k.box(-0.2, -0.2, 0, g.w + 0.4, 0.2, HG, "white");
    k.box(-0.2, 0, 0, 0.2, g.d + 0.2, HG, "white");
  });
  k.box(0, g.d, 0, 14, 0.2, SILL, "frost");
  k.box(18, g.d, 0, g.w - 18 + 0.2, 0.2, SILL, "frost");
  k.box(g.w, 0, 0, 0.2, g.d, SILL, "white");
  groundInside(k, 1);
  groundCeiling(k);
  return k.out;
}

/* ── A guest floor: eight rooms off one corridor ── */

/** A guest floor's clear height: what its walls stand to at eye level. */
const HR = 2.6;

/**
 * A room, furnished. Its plan runs `u` along x from its west wall and `v` in
 * from the corridor to the window. `walk`: the room as it is to stand in (its
 * walls and curtains to the ceiling, a floor of its own, what hangs on the
 * walls), rather than cut open for the model's picture.
 */
function room(k: K, i: number, walk = false) {
  const r = roomRect(i);
  const lit = r.side === "lit";
  const h = walk ? HR : WALL;
  // v in from the corridor: the lit side's rooms run +y from y 8, the back's run −y from y 6.
  const Y = (v: number, len: number) => (lit ? 8 + v : 6 - v - len);
  const B = (u: number, v: number, z: number, w: number, d: number, h: number, m: string, o: Opt = {}) =>
    k.box(r.x + u, Y(v, d), z, w, d, h, m, { ...o, ...(o.rot ? { rot: lit ? o.rot : -o.rot } : {}) });
  const C = (u: number, v: number, z: number, rad: number, h: number, m: string, r2?: number) => k.cyl(r.x + u, Y(v, 0), z, rad, h, m, r2);

  // Open, the floor is the page's to colour (the room's state); the bathroom is tiled.
  k.box(r.x + 0.1, lit ? 8.1 : 0, -0.02, 5.8, 5.9, 0.02, walk ? "roomCarpet" : "catch");
  B(0.1, 0.1, 0, 2.6, 2.4, 0.02, "tile");
  // The bathroom: its two walls, a vanity, the WC, the shower behind frosted glass.
  B(0.1, 2.5, 0, 2.72, 0.12, h, "white");
  B(2.7, 0.1, 0, 0.12, 0.45, h, "white");
  B(2.7, 1.35, 0, 0.12, 1.15, h, "white");
  B(0.2, 0.2, 0, 1.3, 0.5, 0.82, "white", { r: 0.02 });
  B(0.2, 0.2, 0.82, 1.3, 0.5, 0.04, "stone");
  C(0.85, 0.45, 0.83, 0.17, 0.05, "tile");
  B(1.9, 0.22, 0, 0.42, 0.6, 0.4, "white", { r: 0.1 });
  B(1.9, 0.22, 0.4, 0.42, 0.16, 0.34, "white", { r: 0.04 });
  B(0.2, 1.35, 0.02, 1.25, 1.1, 0.05, "stone");
  B(1.45, 1.35, 0, 0.05, 1.1, walk ? 2.0 : 1.38, "frost");
  // The way in: the wardrobe, the luggage rack.
  B(5.3, 0.2, 0, 0.58, 1.7, walk ? 2.25 : WALL, "wood", { r: 0.015 });
  B(5.32, 2.1, 0.32, 0.54, 0.8, 0.05, "woodDark");
  // The bed, head to the west wall, a lamp each side, a bench at its foot, a rug under it.
  B(1.1, 2.95, 0, 3.3, 2.75, 0.02, "rug", { r: 0.02 });
  B(0.12, 3.02, 0, 0.1, 2.5, 1.12, "woodDark", { r: 0.02 });
  B(0.22, 3.3, 0, 2.12, 1.94, 0.26, "wood", { r: 0.03 });
  B(0.3, 3.34, 0.26, 2.0, 1.86, 0.24, "linen", { r: 0.08 });
  B(0.98, 3.31, 0.47, 1.34, 1.92, 0.11, "duvet", { r: 0.05 });
  B(1.78, 3.31, 0.57, 0.36, 1.92, 0.025, "amberFabric", { r: 0.01 });
  B(0.36, 3.44, 0.5, 0.5, 0.78, 0.17, "pillow", { r: 0.08 });
  B(0.36, 4.3, 0.5, 0.5, 0.78, 0.17, "pillow", { r: 0.08 });
  for (const v of [2.74, 5.3]) {
    B(0.16, v, 0, 0.46, 0.46, 0.5, "wood", { r: 0.02 });
    C(0.39, v + 0.23, 0.5, 0.07, 0.02, "brass");
    C(0.39, v + 0.23, 0.52, 0.015, 0.2, "brass");
    C(0.39, v + 0.23, 0.7, 0.12, 0.17, "lamp", 0.08);
  }
  k.light(r.x + 0.75, Y(4.27, 0), 1.0, "#ffd3a0", 3.2, 3.6);
  B(2.5, 3.5, 0, 0.42, 1.54, 0.42, "fabric", { r: 0.07 });
  // The desk on the east wall, its chair; an armchair, a side table and a lamp by the window.
  B(5.3, 3.3, 0.7, 0.58, 1.5, 0.05, "wood");
  B(5.34, 3.34, 0, 0.5, 0.06, 0.7, "wood");
  B(5.34, 4.7, 0, 0.5, 0.06, 0.7, "wood");
  B(4.55, 3.75, 0.26, 0.5, 0.5, 0.1, "fabric", { r: 0.04 });
  B(4.5, 3.75, 0.36, 0.08, 0.5, 0.46, "fabric", { r: 0.03 });
  B(3.35, 5.0, 0, 0.82, 0.78, 0.38, "sofa", { r: 0.1, rot: -18 });
  B(3.35, 5.56, 0.3, 0.82, 0.22, 0.46, "sofa", { r: 0.09, rot: -18, piv: [r.x + 3.76, Y(5.39, 0)] });
  C(4.55, 5.45, 0, 0.24, 0.46, "wood");
  C(2.85, 5.6, 0, 0.14, 0.03, "brass");
  C(2.85, 5.6, 0.03, 0.018, 1.2, "brass");
  C(2.85, 5.6, 1.16, 0.17, 0.26, "lamp", 0.12);
  k.light(r.x + 2.85, Y(5.3, 0), 1.25, "#ffd3a0", 2.2, 3.2);
  // Curtains at the window's ends.
  const drape = walk ? h - 0.06 : lit ? SILL + 0.5 : WALL - 0.05;
  B(0.15, 5.84, 0, 0.9, 0.08, drape, "drape", { r: 0.03 });
  B(4.95, 5.84, 0, 0.9, 0.08, drape, "drape", { r: 0.03 });
  if (!walk) return;

  // To stand in: over the bathroom's door, a picture over the bed, the television over the desk, a lamp on it,
  // the night's case on the rack, a tray with the hotel's welcome on the side table.
  B(2.7, 0.55, 2.1, 0.12, 0.8, h - 2.1, "white");
  B(0.1, 3.5, 1.42, 0.035, 1.5, 0.78, "artPale");
  B(0.13, 3.68, 1.54, 0.02, 0.62, 0.54, "art");
  B(0.13, 4.42, 1.54, 0.02, 0.4, 0.54, "woodDark");
  B(5.84, 3.5, 1.12, 0.04, 1.1, 0.62, "dark", { r: 0.01 });
  C(5.6, 4.62, 0.75, 0.06, 0.02, "brass");
  C(5.6, 4.62, 0.77, 0.012, 0.24, "brass");
  C(5.6, 4.62, 0.98, 0.1, 0.13, "lamp", 0.065);
  k.light(r.x + 5.35, Y(4.62, 0), 1.15, "#ffd3a0", 1.6, 2.6);
  suitcase(kitAt(k, 0, 0, 0.37), r.x + 5.36, Y(2.2, 0.27) + 0.0);
  C(4.55, 5.45, 0.46, 0.17, 0.015, "brass");
  C(4.5, 5.42, 0.475, 0.035, 0.11, "white");
  B(4.52, 5.5, 0.475, 0.13, 0.09, 0.012, "amberFabric");
  // Skirting, and a soft light in the ceiling over the way in.
  B(0.1, 5.96, 0.02, 5.8, 0.02, 0.09, "woodDark");
  C(4.2, 1.2, HR - 0.025, 0.07, 0.025, "spot");
  k.light(r.x + 4.2, Y(1.2, 0), 2.2, "#ffe2bd", 2.4, 3.4);
}

/** How high the corridor's near wall is cut. */
const CORRIDOR_CUT = 0.8;

/** A guest floor's walls, corridor and rooms: what every guest floor shares. */
function guestFloor(): Prim[] {
  const k = kit();
  const W = TOWER.w;
  const D = TOWER.d;
  const { r, fin } = FACADE;
  // The floor plate, as proud of the walls as the façade's plates are.
  k.box(-r, -r, -0.6, W + 2 * r, D + 2 * r, 0.58, "white", { r: 0.02 });
  // The two far walls, with the night in their windows.
  k.box(-0.2, -0.2, 0, W + 0.4, 0.2, WALL, "white");
  k.box(-0.2, 0, 0, 0.2, D + 0.2, WALL, "white");
  for (let b = 0; b < 4; b++) k.box(b * 6 + 0.55, 0, 0.3, 4.9, 0.03, WALL - 0.42, "nightGlass");
  // The two near walls: a sill, the façade's fins on it, frosted glass between.
  k.box(0, D, 0, W + 0.2, 0.2, 0.12, "white");
  k.box(W, 0, 0, 0.2, D, 0.12, "white");
  for (const x of [0, 6, 12, 18, 24]) k.box(x - fin / 2, D, 0, fin, r, SILL, "white");
  for (const y of [0, 6, 8, 14]) k.box(W, y - fin / 2, 0, r, fin, SILL, "white");
  for (let b = 0; b < 4; b++) k.box(b * 6 + fin / 2, D + 0.06, 0.12, 6 - fin, 0.05, SILL - 0.14, "frost");
  for (const [a, b] of [[0, 6], [6, 8], [8, 14]]) k.box(W + 0.06, a + fin / 2, 0.12, 0.05, b - a - fin, SILL - 0.14, "frost");

  // The corridor: carpet, a runner, a lamp on the wall by each pair of doors, a console at its end.
  k.box(0, 6.1, 0, W, 1.8, 0.02, "carpet");
  k.box(1.7, 6.5, 0.02, W - 1.7, 1.0, 0.012, "runner");
  // Its far wall stands to the cut; the near one is cut lower, so the corridor itself shows.
  const t = 0.2;
  for (const y of [6, 8]) {
    const h = y === 6 ? WALL : CORRIDOR_CUT;
    let from = 0;
    for (let b = 0; b < 4; b++) {
      k.box(from, y - t / 2, 0, b * 6 + 3.9 - from, t, h, "white");
      k.box(b * 6 + 3.9, y - 0.04, 0, 1.3, 0.08, h - 0.04, "door");
      if (y === 6) k.sph(b * 6 + 5.05, y + 0.07, 0.95, 0.04, "brass");
      from = b * 6 + 5.2;
    }
    k.box(from, y - t / 2, 0, W - from, t, h, "white");
  }
  for (let b = 0; b < 4; b++) {
    k.box(b * 6 + 2.3, 6.1, 1.0, 0.22, 0.07, 0.28, "lamp", { r: 0.03 });
    k.light(b * 6 + 2.41, 6.6, 1.15, "#ffd3a0", 4.6, 3.8);
  }
  // Partitions between the rooms.
  for (const x of [6, 12, 18]) {
    k.box(x - t / 2, 0, 0, t, 5.9, WALL, "white");
    k.box(x - t / 2, 8.1, 0, t, 5.9, WALL, "white");
  }
  // The lifts at the west end, the console at the east.
  k.box(0, 6.1, 0, 1.5, 1.8, WALL, "white");
  k.box(1.5, 6.3, 0, 0.05, 1.4, 1.42, "brass");
  k.box(1.51, 6.18, 1.0, 0.03, 0.08, 0.14, "amberGlow");
  k.box(22.7, 6.14, 0.72, 1.0, 0.36, 0.05, "wood");
  k.box(22.75, 6.16, 0, 0.06, 0.3, 0.72, "wood");
  k.box(23.59, 6.16, 0, 0.06, 0.3, 0.72, "wood");
  k.cyl(23.2, 6.32, 0.77, 0.08, 0.22, "white", 0.05);
  k.ico(23.2, 6.32, 1.14, 0.2, "leaf");
  for (let i = 1; i <= 8; i++) room(k, i);
  return k.out;
}

/* ── The same guest floor, to walk through ── */

const DOOR_H = 2.12;

/**
 * A room's door in the corridor's wall at `y` (6: the back rooms, 8: the lit
 * ones), its opening from `x0`. Walnut casings, the leaf (swung into the room
 * when `open`; or, given degrees, the shut door's own leaf swung that far),
 * a handle, and beside it the room's plate with a small light over it: the
 * page writes the number and the room's state there.
 */
function door(k: K, x0: number, y: number, open: boolean | number) {
  const back = y === 6;
  const face = back ? y + 0.1 : y - 0.1; // the corridor's side of the wall
  const out = back ? 1 : -1;
  // The casings stand a little into the opening, so no face of theirs lies in the wall's own.
  for (const x of [x0 - 0.06, x0 + 1.29]) k.box(x, y - 0.13, 0, 0.07, 0.26, DOOR_H + 0.06, "walnut");
  k.box(x0 - 0.06, y - 0.13, DOOR_H - 0.01, 1.42, 0.26, 0.07, "walnut");
  if (open === true) k.box(x0 + 0.01, y - 0.025, 0, 1.28, 0.05, DOOR_H - 0.01, "door", { rot: back ? 90 : -90, piv: [x0 + 1.28, y] });
  else {
    const swung = open ? { rot: back ? open : -open, piv: [x0 + 1.28, y] as [number, number] } : {};
    k.box(x0 + 0.01, y - 0.03, 0, 1.28, 0.06, DOOR_H - 0.01, "door", swung);
    k.box(x0 + 0.12, back ? face - 0.06 : face, 1.0, 0.14, 0.06, 0.025, "brass", swung);
  }
  k.box(x0 - 0.42, back ? face : face - 0.012, 1.4, 0.22, 0.012, 0.14, "brass");
  k.sph(x0 - 0.31, face + out * 0.02, 1.64, 0.022, "spot");
}

/* ── What moves, place by place (live.ts). Each is given the seconds into its film; at 0 it stands as the still has it ── */

/**
 * The front desk, 00:40. The scanner's light runs the length of the passport
 * while the receptionist looks down at it and then turns to her keys; the
 * guest waits, shifting from foot to foot. Eight seconds, and round again.
 */
function deskLife(k: K, t: number) {
  const d = GROUND.desk;
  const reads = bump(t, 0.5, 1.3, 2.8, 3.8);
  const types = bump(t, 3.9, 4.6, 5.6, 6.5);
  person(k, d.x + 4.2, d.y - 0.85, "staff", "hair", {
    skin: "skinDeep",
    stance: { lean: 5 * reads + 2 * types, nod: 17 * reads + 5 * types, arms: [9 * reads + 4 * types, 5 * reads + 16 * types] },
  });
  const watches = bump(t, 0.7, 1.5, 2.6, 3.6);
  person(k, d.x + 5.0, d.y + 2.5, "guestTan", "hairBrown", {
    rot: 12,
    stance: { sway: 1.4 * Math.sin((2 * Math.PI * t) / LIVE.desk.seconds), nod: 10 * watches, arms: [0, 7 * bump(t, 5.2, 6.0, 6.6, 7.4)] },
  });
  // The scan: a light the length of a thumb runs the scanner's near edge, once.
  const u = (t - 1.0) / 1.5;
  if (u > 0 && u < 1) {
    const len = 0.1 * Math.min(1, 5 * u, 5 * (1 - u));
    k.box(d.x + 4.58 + (0.46 - len) * smooth(u), d.y + 0.976, 1.182, len, 0.034, 0.015, "scan");
  }
}

/** Where the colon of the back office's clock is, on its face (helvetiker bold at the clock's size, measured). */
const COLON = { x: 1.468, z: 1.886, w: 0.037, h: 0.111 };

/**
 * The back office, 02:00: the audit works down its rows. The night's figures
 * clear, then post again one row at a time, and the clock's colon keeps the
 * seconds. Ten seconds, and round again.
 */
function closeLife(k: K, t: number) {
  const O = GROUND.office;
  for (let i = 0; i < 5; i++) {
    const [x, w, z] = [O.x + 3.75 + (i % 2) * 0.06, 0.38 - (i % 2) * 0.06, 1.36 - i * 0.075];
    // Posted, as the still has them; cleared together a moment in; then each in its turn.
    const u = t < 1.6 ? 1 - smooth((t - 0.8) / 0.5) : smooth((t - 1.6 - i * 1.25) / 0.9);
    if (u > 0) k.box(x, O.y + 3.323, z, w * u, 0.004, 0.028, "amberMat");
    if (u < 1) k.box(x + w * u, O.y + 3.323, z, w * (1 - u), 0.004, 0.028, "rowPale");
  }
  // The colon is dark for the second half of every second.
  if (t % 1 >= 0.5) k.box(O.x + COLON.x, O.y + 0.0722, COLON.z, COLON.w, 0.003, COLON.h, "dark");
}

/** The last door on the corridor's lit side, how far the light of its room reaches, and the way from inside it to the window at the corridor's end. */
const LAST_DOOR = 3 * 6 + 3.9;
const DOOR_LIGHT = 2.7;
const TO_WINDOW: [number, number][] = [[22.55, 8.85], [22.55, 7.8], [22.76, 7.1], [23.18, 6.7]];
/** That way by distance: where a walker is `s` of the way along it (0–1), which way they face, and how far that is in metres. */
const wayAt = (() => {
  const P = TO_WINDOW;
  const curve = (a: number, b: number, c: number, e: number, u: number) => 0.5 * (2 * b + (-a + c) * u + (2 * a - 5 * b + 4 * c - e) * u * u + (-a + 3 * b - 3 * c + e) * u * u * u);
  const at = (u: number): [number, number] => {
    const g = Math.min(P.length - 2, Math.floor(u * (P.length - 1)));
    const v = u * (P.length - 1) - g;
    const [a, b, c, e] = [P[Math.max(0, g - 1)], P[g], P[g + 1], P[Math.min(P.length - 1, g + 2)]];
    return [curve(a[0], b[0], c[0], e[0], v), curve(a[1], b[1], c[1], e[1], v)];
  };
  const N = 96;
  const run = [0];
  for (let i = 1; i <= N; i++) {
    const [p, q] = [at((i - 1) / N), at(i / N)];
    run.push(run[i - 1] + Math.hypot(q[0] - p[0], q[1] - p[1]));
  }
  const length = run[N];
  return (s: number) => {
    const want = Math.min(1, Math.max(0, s)) * length;
    let i = 1;
    while (i < N && run[i] < want) i++;
    const u = (i - 1 + (want - run[i - 1]) / (run[i] - run[i - 1] || 1)) / N;
    const [p, q] = [at(Math.max(0, u - 0.01)), at(Math.min(1, u + 0.01))];
    return { at: at(u), facing: (Math.atan2(-(q[0] - p[0]), q[1] - p[1]) * 180) / Math.PI, metres: want };
  };
})();

/**
 * The far end of the corridor, 00:57. The last door on the lit side opens; a
 * guest who cannot sleep comes out, stands a while at the window over the
 * city, and goes back in. Twelve seconds, and the corridor is as it was.
 */
function requestLife(k: K, t: number) {
  const open = bump(t, 0.3, 1.2, 10.7, 11.5);
  door(k, LAST_DOOR, 8, 78 * open);
  if (open > 0) {
    // The room behind it, lit: seen through the opening, and its light on the corridor's floor and far wall. The
    // light reaches no further than the film's own part of the picture (live.ts), so it ends inside it.
    k.box(LAST_DOOR + 0.03, 8.11, 0, 1.24, 0.03, DOOR_H - 0.02, "roomWarm");
    k.light(22.55, 7.7, 1.25, "#ffd3a0", 9 * open, DOOR_LIGHT);
  }
  const [out0, out1, back0, back1] = [0.9, 3.5, 8.0, 10.6];
  if (t <= out0 || t >= back1) return;
  const going = (t - out0) / (out1 - out0);
  const coming = (t - back0) / (back1 - back0);
  const w = wayAt(smooth(going) * (1 - smooth(coming)));
  // Walking, the legs swing from the hips and the arms against them, and the body sinks a little at each step's end.
  const stride = (v: number) => smooth(Math.min(v, 1 - v) * 5) * 23 * Math.sin((2 * Math.PI * w.metres) / 1.3);
  const swing = going < 1 ? stride(going) : coming > 0 ? stride(coming) : 0;
  // At the window: round to face it, a look up at the sky, and round again towards the door.
  const window = -90;
  const facing = going < 1 ? w.facing : coming > 0 ? w.facing + 180 : w.facing + (window - w.facing) * smooth((t - out1) / 0.7) + (w.facing + 180 - window) * smooth((t - (back0 - 0.8)) / 0.8);
  const stands = going >= 1 && coming <= 0;
  person(k, w.at[0], w.at[1], "robe", "hairBrown", {
    rot: facing,
    stance: {
      legs: [swing, -swing],
      arms: [-0.6 * swing, 0.6 * swing],
      rise: -0.86 * (1 - Math.cos((swing * Math.PI) / 180)),
      ...(stands ? { sway: 1.2 * Math.sin((2 * Math.PI * (t - out1)) / (back0 - out1)), nod: -9 * bump(t, out1 + 0.6, out1 + 1.4, back0 - 1.9, back0 - 1.1) } : {}),
    },
  });
}

/** The lights of the city beyond the glass, far off and out of focus: north of the tower, and east. */
function city(k: K) {
  for (let i = 0; i < 260; i++) {
    const [a, b, c, e] = [chance(i, 1, 51), chance(i, 2, 53), chance(i, 3, 57), chance(i, 4, 59)];
    const far = 90 + b * 320;
    const z = -34 + c * c * 84;
    const r = (0.5 + e * 0.9) * (far / 200);
    const m = e < 0.58 ? "cityWarm" : e < 0.9 ? "cityCool" : "cityRed";
    if (i % 2) k.sph(-190 + a * 400, -far, z, r, m);
    else k.sph(24 + far, -210 + a * 440, z, r, m);
  }
}

/**
 * A guest floor at eye level: the corridor at its full height under a
 * ceiling, every door in it, and behind the night's door (N08) the room
 * itself. No clip joins this to the open floor's picture, so nothing here
 * needs to grow from it.
 */
function guestWalk(): Prim[] {
  const k = kit();
  const W = TOWER.w;
  const t = 0.2;
  k.box(-0.6, -0.6, -0.6, W + 1.2, TOWER.d + 1.2, 0.58, "white");
  // The corridor: carpet and its runner, the two walls with a door in every bay, skirting.
  k.box(0, 6.1, 0, W, 1.8, 0.02, "carpet");
  k.box(1.7, 6.55, 0.02, W - 1.7, 0.9, 0.012, "runner");
  for (const y of [6, 8]) {
    let from = 0;
    for (let b = 0; b < 4; b++) {
      const x0 = b * 6 + 3.9;
      k.box(from, y - t / 2, 0, x0 - from, t, HR, "white");
      k.box(x0, y - t / 2, DOOR_H + 0.06, 1.3, t, HR - DOOR_H - 0.06, "white");
      if (y === 8 && b === 3) k.tagged("live:request", () => requestLife(k, 0));
      else door(k, x0, y, y === 6 && b === 0);
      from = x0 + 1.3;
    }
    k.box(from, y - t / 2, 0, W - from, t, HR, "white");
    const face = y === 6 ? 6.1 : 7.88;
    k.box(0, face, 0.02, W, 0.02, 0.1, "woodDark");
    // A lamp on the wall between doors, and its pool of light.
    for (let b = 0; b < 4; b++) {
      k.box(b * 6 + 2.2, y === 6 ? 6.1 : 7.83, 1.58, 0.2, 0.07, 0.34, "sconce", { r: 0.03 });
      k.light(b * 6 + 2.3, y === 6 ? 6.55 : 7.45, 1.7, "#ffd3a0", 2.3, 3.6);
    }
  }
  // The ceiling over the whole floor, a row of small lights along the corridor.
  k.box(0, 0, HR, W, TOWER.d, 0.12, "ceiling");
  for (let x = 2.4; x < W; x += 2.4) k.cyl(x, 7, HR - 0.025, 0.06, 0.025, "spot");
  // The lifts at the west end.
  k.box(0, 6.1, 0, 1.5, 1.8, HR, "white");
  k.box(1.5, 6.3, 0, 0.05, 1.4, 2.15, "brass");
  k.box(1.51, 6.18, 1.0, 0.03, 0.08, 0.14, "amberGlow");
  // The east end: a window on the city, a console under it with a lamp.
  k.box(W, 6.1, 0, 0.2, 1.8, 0.3, "white");
  k.box(W, 6.1, 2.35, 0.2, 1.8, HR - 2.35, "white");
  k.box(W + 0.08, 6.1, 0.3, 0.03, 1.8, 2.05, "glass");
  k.box(W + 0.02, 6.96, 0.3, 0.1, 0.08, 2.05, "white");
  k.box(22.7, 6.14, 0.72, 1.0, 0.36, 0.05, "wood");
  k.box(22.75, 6.16, 0, 0.06, 0.3, 0.72, "wood");
  k.box(23.59, 6.16, 0, 0.06, 0.3, 0.72, "wood");
  k.cyl(23.0, 6.32, 0.77, 0.08, 0.22, "white", 0.05);
  k.ico(23.0, 6.32, 1.14, 0.2, "leaf");
  k.cyl(23.45, 6.32, 0.77, 0.06, 0.02, "brass");
  k.cyl(23.45, 6.32, 0.79, 0.012, 0.2, "brass");
  k.cyl(23.45, 6.32, 0.97, 0.1, 0.14, "sconce", 0.065);
  k.light(23.2, 6.8, 1.3, "#ffd3a0", 3, 4);
  // Supper left outside 306: a tray, its cloche and a glass.
  k.box(16.0, 6.16, 0.02, 0.5, 0.34, 0.02, "steel", { r: 0.01 });
  k.sph(16.2, 6.33, 0.04, 0.13, "steel", [1, 1, 0.8]);
  k.cyl(16.4, 6.33, 0.04, 0.03, 0.1, "frost");

  // Behind the open door: the room, its two side walls, and the window wall on the city.
  const A = roomRect(8);
  room(k, 8, true);
  k.box(A.x - 0.2, 0, 0, 0.2, 6, HR, "white");
  k.box(A.x + 6 - t / 2, 0, 0, t, 5.9, HR, "white");
  k.box(A.x - 0.2, -0.2, 0, 0.75, 0.2, HR, "white");
  k.box(A.x + 5.45, -0.2, 0, 0.75, 0.2, HR, "white");
  k.box(A.x + 0.55, -0.2, 0, 4.9, 0.2, 0.32, "white");
  k.box(A.x + 0.55, -0.2, 2.34, 4.9, 0.2, HR - 2.34, "white");
  k.box(A.x + 0.55, -0.12, 0.32, 4.9, 0.03, 2.02, "glass");
  for (const x of [A.x + 2.16, A.x + 3.8]) k.box(x, -0.16, 0.32, 0.05, 0.1, 2.02, "white");
  city(k);
  return k.out;
}

/** The night's people on floor 3: the guest at 304's door, housekeeping and their trolley, the guest in 307. */
function floor3People(k: K) {
  k.tagged("people", () => {
    person(k, 22.5, 7.2, "guestTan", "hairBrown", { rot: 90 });
    suitcase(k, 21.7, 6.9);
    k.box(8.9, 6.3, 0.1, 1.2, 0.56, 0.86, "white", { r: 0.04 });
    k.box(8.95, 6.34, 0.96, 0.5, 0.48, 0.2, "linen", { r: 0.04 });
    k.box(9.52, 6.34, 0.96, 0.5, 0.48, 0.12, "linen", { r: 0.04 });
    k.box(8.76, 6.36, 0.3, 0.16, 0.44, 0.6, "housekeeping", { r: 0.05 });
    for (const wx of [9.0, 10.0]) k.cyl(wx, 6.58, 0, 0.06, 0.1, "dark");
    person(k, 10.7, 6.9, "housekeeping", "hair", { skin: "skinDeep", rot: 90 });
    person(k, 9.7, 3.6, "guestBlue", "hairBrown");
  });
}

/** Floor 12: the guest in 1204 who asked for a late check-out, the case packed. */
function floor12People(k: K) {
  k.tagged("people", () => {
    person(k, 21.4, 12.2, "guestRose", "hair");
    suitcase(k, 22.2, 12.5);
  });
}

/* ── Outside: the plinth and the forecourt, the podium, the tower, the roof ── */

function site(k: K, time: Time) {
  const at = (night: number, dawn: number) => lv(time, night, dawn);
  k.box(SITE.x, SITE.y, -SITE.h, SITE.w, SITE.d, SITE.h - 0.12, "walnut", { r: 0.16 });
  k.box(SITE.x + 0.7, SITE.y + 0.7, -0.14, SITE.w - 1.4, SITE.d - 1.4, 0.14, "stone", { r: 0.03 });
  const x0 = SITE.x + 0.7;
  const w = SITE.w - 1.4;
  // The lane past the doors, a crossing at them, the kerb's low lights.
  k.box(x0, 21.5, 0, w, 3.6, 0.02, "asphalt");
  for (let i = 0; i < 5; i++) k.box(8.3 + i * 0.78, 21.75, 0.02, 0.42, 3.1, 0.008, "mark");
  for (let x = x0 + 1.2; x < x0 + w - 2; x += 3.2) if (x < 6.4 || x > 13) k.box(x, 23.25, 0.02, 1.5, 0.1, 0.008, "mark");
  k.box(8.6, 18, 0, 2.8, 3.5, 0.025, "amberMat", { r: 0.01 });
  k.box(-2.6, 19.1, 0, 9.4, 0.7, 0.45, "hedge", { r: 0.14 });
  k.box(13.2, 19.1, 0, 13.4, 0.7, 0.45, "hedge", { r: 0.14 });
  for (let x = -4; x <= 28; x += 4) {
    if (x > 6 && x < 14) continue;
    k.cyl(x, 21.05, 0, 0.08, 0.5, "dark");
    k.sph(x, 21.05, 0.54, 0.075, "bulb");
  }
  // Street lamps along the plinth's front edge.
  for (const x of [-5.2, 5.6, 16.4, 27.2]) {
    k.cyl(x, 25.9, 0, 0.07, 4.3, "dark");
    k.box(x - 0.06, 25.2, 4.24, 0.12, 0.8, 0.07, "dark");
    k.box(x - 0.14, 25.12, 4.16, 0.28, 0.4, 0.07, "lamp");
    if (at(1, 0) > 0.5) k.light(x, 25.3, 3.9, "#ffdcab", at(34, 0), 10);
  }
  // What stays: a car parked by the kerb, the doorman at the doors.
  car(k, 25.4, 22.1, "carDark");
  person(k, 12.7, 20.6, "staff", "hair", { skin: "skinDeep" });
  // What comes and goes (layout.ts LIFE), each where it is cut out of the picture from.
  k.tagged("life", () => {
    for (const m of LIFE.movers) {
      if (m.kind === "car") {
        car(k, m.at[0], m.at[1], m.look[0]);
        if (m.look[0] === "taxi") k.box(m.at[0] + 1.7, m.at[1] + 0.5, 1.42, 0.7, 0.8, 0.16, "amberGlow", { r: 0.05 });
      } else person(k, m.at[0], m.at[1], m.look[0], m.look[1], { skin: m.look[2] });
    }
  });
  for (const [x, y, s] of LIFE.trees) tree(k, x, y, s);
}

function podium(k: K, time: Time) {
  const at = (night: number, dawn: number) => lv(time, night, dawn);
  const { x: px, y: py, w, d, h } = PODIUM;
  const yf = py + d;
  const xr = px + w;
  const top = h - 0.5;
  // The far walls and the right-hand one (the kitchen's windows in it); the roof.
  k.box(px, py, 0, w, 0.3, top, "white");
  k.box(px, py, 0, 0.3, d, top, "white");
  k.box(xr - 0.3, py, 0, 0.3, d, top, "white");
  k.box(px - 0.25, py - 0.25, top, w + 0.5, d + 0.5, 0.5, "white", { r: 0.03 });
  for (const y of [py + 1.6, py + 5.0, py + 8.4]) {
    k.box(xr, y, 1.5, 0.05, 2.4, 2.4, "paneLobby");
    k.box(xr, y - 0.08, 1.42, 0.14, 2.56, 0.08, "white");
    k.box(xr, y - 0.08, 3.9, 0.14, 2.56, 0.08, "white");
    k.box(xr, y + 1.16, 1.5, 0.12, 0.08, 2.4, "white");
  }
  k.box(xr, py + 14.2, 0, 0.06, 1.4, 2.5, "door");
  // The front: stone piers at the ends, glass between, the name above the doors.
  k.box(px, yf - 0.3, 0, 3, 0.3, top, "white");
  k.box(xr - 3, yf - 0.3, 0, 3, 0.3, top, "white");
  k.box(px + 3, yf - 0.3, 4.6, w - 6, 0.3, top - 4.6, "white");
  k.box(px + 3, yf - 0.16, 0.12, w - 6, 0.05, 4.48, "glass");
  k.box(px + 3, yf - 0.3, 0, w - 6, 0.3, 0.12, "white");
  for (let x = px + 3; x <= xr - 2.99; x += 2) k.box(x - 0.05, yf - 0.28, 0.12, 0.1, 0.3, 4.48, "white");
  k.box(px + 3, yf - 0.24, 3.4, w - 6, 0.24, 0.09, "white");
  k.box(7.9, yf - 0.22, 0, 0.12, 0.3, 3.5, "brass");
  k.box(11.98, yf - 0.22, 0, 0.12, 0.3, 3.5, "brass");
  k.box(9.94, yf - 0.2, 0, 0.12, 0.26, 3.4, "brass");
  k.box(7.9, yf - 0.22, 3.4, 4.2, 0.3, 0.12, "brass");
  k.text(6.6, yf, 4.72, "CLAVIS HOTEL", 0.66, 0.1, "left", "sign");
  k.sph(5.9, yf + 0.06, 5.05, 0.25, "amber");
  // The canopy over the doors, hung, its lights underneath.
  k.box(7.1, yf, 3.56, 5.8, 3.0, 0.2, "white", { r: 0.02 });
  k.box(7.1, yf + 2.94, 3.56, 5.8, 0.06, 0.2, "brass");
  for (const x of [8.2, 10, 11.8]) for (const y of [yf + 0.8, yf + 2.1]) k.cyl(x, y, 3.52, 0.1, 0.04, "lamp");
  k.light(10, yf + 1.5, 3.2, "#ffdcab", at(13, 3), 8.5);
  // The roof terrace: a parapet, planters along the front, tables on the east side.
  for (const [bx, by, bw, bd] of [[px - 0.25, yf + 0.05, w + 0.5, 0.2], [xr + 0.05, py - 0.25, 0.2, d + 0.5], [px - 0.25, py - 0.25, w + 0.5, 0.2], [px - 0.25, py - 0.25, 0.2, d + 0.5]])
    k.box(bx, by, h, bw, bd, 0.5, "white");
  k.box(px, py, h, w, d, 0.04, "stone");
  for (const x of [-4.6, 1.2, 7.0, 12.8, 18.6]) {
    k.box(x, 15.4, h + 0.04, 3.6, 1.1, 0.5, "white", { r: 0.03 });
    for (const dx of [0.6, 1.8, 3.0]) k.ico(x + dx, 15.95, h + 0.86, 0.46, dx === 1.8 ? "leafDark" : "leaf");
  }
  for (const y of [-1.4, 2.4, 6.2, 10.0]) {
    k.cyl(27.2, y, h + 0.04, 0.5, 0.05, "wood");
    k.cyl(27.2, y, h + 0.09, 0.04, 0.62, "dark");
    k.cyl(27.2, y, h + 0.7, 0.52, 0.04, "wood");
    k.sph(27.2, y, h + 0.82, 0.07, "bulb");
    for (const [cx, cy] of [[-0.85, 0], [0.85, 0]]) k.box(27.2 + cx - 0.24, y + cy - 0.24, h + 0.04, 0.48, 0.48, 0.44, "fabric", { r: 0.08 });
  }
  if (at(1, 0) > 0.5) k.light(27.2, 4.3, h + 1.6, "#ffdcab", at(9, 0), 7);
  // Inside, seen through the glass: the lobby itself, lit.
  groundInside(kitAt(k, px, py, 0), at(1.5, 0.4));
  // The lobby's own light: a row of globes over the hall, and what they give.
  for (let x = -2; x <= 26; x += 4) {
    k.cyl(x, 15.6, 3.7, 0.012, 1.8, "dark");
    k.sph(x, 15.6, 3.55, 0.19, "bulb");
  }
  for (const [lx, ly] of [[-2, 15], [5, 15.5], [12, 15], [19, 15.5], [26, 15], [3, 9], [18, 9]]) k.light(lx, ly, 3.4, "#ffd9a8", at(42, 7), 10);
}

/** How deep a room shows behind the tower's glass. */
const BAY = 3.2;

/**
 * The tower: a white grid of plates and fins, and behind the glass of every
 * room a real space with a bed, a lamp and curtains. A room hotel.ts has
 * occupied is lit from inside (its walls give their own light, so nothing
 * leaks next door); an empty one takes only what the sky sends through the
 * glass.
 */
function tower(k: K, time: Time) {
  const { r, slab, fin } = FACADE;
  const W = TOWER.w;
  const D = TOWER.d;
  const z0 = TOWER_AT.z;
  const H = TOWER.floors * TOWER.floor;
  const yb = D - BAY;
  const xb = W - BAY;
  // The core behind the rooms, the plates, and the walls between rooms carried out as fins.
  k.box(0, 0, z0, 18, yb, H, "plaster");
  k.box(18, 0, z0, xb - 18, 8, H, "plaster");
  k.box(xb, 0, z0, BAY, 0.2, H, "plaster");
  for (let l = 0; l <= TOWER.floors; l++) k.box(-r, -r, z0 + l * TOWER.floor - slab / 2, W + 2 * r, D + 2 * r, slab, "white", { r: 0.02 });
  for (const x of [0, 6, 12]) k.box(x - fin / 2, yb, z0, fin, BAY + r, H, "white");
  k.box(18 - fin / 2, 8, z0, fin, 6 + r, H, "white");
  k.box(18, 8 - fin / 2, z0, 6 + r, fin, H, "white");
  k.box(xb, 6 - fin / 2, z0, BAY + r, fin, H, "white");
  k.box(xb, -fin / 2, z0, BAY + r, fin, H, "white");
  k.box(W - fin / 2, D - fin / 2, z0, fin / 2 + r, fin / 2 + r, H, "white");
  for (let b = 0; b < 4; b++) for (const dx of [2, 4]) k.box(b * 6 + dx - 0.06, D, z0, 0.12, 0.3, H, "white");
  for (const y of [2, 4, 10, 12]) k.box(W, y - 0.06, z0, 0.3, 0.12, H, "white");

  const ph = TOWER.floor - slab;
  for (let f = 1; f <= TOWER.floors; f++) {
    const z = floorZ(f) + slab / 2;
    const lit = (i: number) => FLOORS[f - 1].rooms[i - 1].state === "occupied" && chance(f, i, 3) < AWAKE[time];
    const tone = (i: number) => (chance(f, i, 7) < 0.62 ? "A" : chance(f, i, 7) < 0.9 ? "B" : "T");

    /** One room behind its glass: x0…x1 by y0…y1, with the walls the camera can see named. */
    const interior = (i: number, x0: number, x1: number, y0: number, y1: number, backY: boolean, backX: boolean) => {
      const on = lit(i);
      const t = tone(i);
      const shut = chance(f, i, 17) < (on ? 0.16 : 0.34);
      if (on) {
        if (backY) k.box(x0, y0, z, x1 - x0, 0.03, ph, `rw${t}`);
        if (backX) k.box(x0, y0, z, 0.03, y1 - y0, ph, `rw${t}`);
        if (backY) k.box(x0, y0, z, 0.03, y1 - y0, ph, `rs${t}`);
        if (backX && !backY) k.box(x0, y0, z, x1 - x0, 0.03, ph, `rs${t}`);
        k.box(x0, y0, z, x1 - x0, y1 - y0, 0.03, `rf${t}`);
      } else k.box(x0, y0, z, x1 - x0, y1 - y0, 0.03, "woodFloor");
      // A bed against the far wall, a lamp by it, somebody at the window now and then.
      const bx = x0 + 0.5;
      const by = backY ? y0 + 0.3 : y0 + 0.9;
      k.box(bx, by, z + 0.03, 2.0, 1.7, 0.5, "linen", { r: 0.06 });
      k.box(bx - 0.12, by, z + 0.03, 0.12, 1.7, 1.0, "woodDark");
      k.sph(bx + 0.1, by + 2.0, z + 0.85, 0.13, on ? "bulb" : "plaster");
      if (on && chance(f, i, 23) < 0.14) {
        const sx = x0 + 1 + chance(f, i, 29) * (x1 - x0 - 2);
        k.box(sx - 0.2, y1 - 0.9, z + 0.03, 0.4, 0.26, 1.34, "shade", { r: 0.12 });
        k.sph(sx, y1 - 0.77, z + 1.52, 0.15, "shade");
      }
      return { on, shut };
    };
    /** Curtains behind a pane on the front (along x) or the end (along y): closed, or drawn back to the sides. */
    const curtains = (alongX: boolean, a: number, b: number, at: number, on: boolean, shut: boolean, seed: number) => {
      const m = on ? "curtain" : "curtainOff";
      const piece = (from: number, len: number) => (alongX ? k.box(from, at, z, len, 0.05, ph, m) : k.box(at, from, z, 0.05, len, ph, m));
      if (shut) return piece(a, b - a);
      const w0 = 0.5 + chance(f, seed, 31) * 1.3;
      const w1 = 0.5 + chance(f, seed, 37) * 1.3;
      piece(a, w0);
      piece(b - w1, w1);
    };
    const glassY = (a: number, b: number) => {
      k.box(a, D - 0.03, z, b - a, 0.04, ph, "glass");
      k.box(a, D + r - 0.07, z, b - a, 0.04, 0.95, "glass");
      k.box(a, D + r - 0.09, z + 0.95, b - a, 0.08, 0.05, "white");
    };
    const glassX = (a: number, b: number) => {
      k.box(W - 0.03, a, z, 0.04, b - a, ph, "glass");
      k.box(W + r - 0.07, a, z, 0.04, b - a, 0.95, "glass");
      k.box(W + r - 0.09, a, z + 0.95, 0.08, b - a, 0.05, "white");
    };

    for (let i = 1; i <= 3; i++) {
      const x0 = (i - 1) * 6 + fin / 2;
      const x1 = i * 6 - fin / 2;
      const { on, shut } = interior(i, x0, x1, yb, D, true, false);
      curtains(true, x0, x1, D - 0.16, on, shut, i);
      glassY(x0, x1);
    }
    // 04 is the corner room: glass on both faces.
    const c = interior(4, 18 + fin / 2, W, 8 + fin / 2, D, true, true);
    curtains(true, 18 + fin / 2, W - fin / 2, D - 0.16, c.on, c.shut, 4);
    curtains(false, 8 + fin / 2, D - fin / 2, W - 0.16, c.on, c.shut, 41);
    glassY(18 + fin / 2, W - fin / 2);
    glassX(8 + fin / 2, D - fin / 2);
    // The corridor's end window, always softly lit, and 05's.
    k.box(xb, 6 + fin / 2, z, 0.03, 2 - fin, ph, "rsA");
    k.box(xb, 6 + fin / 2, z, BAY, 2 - fin, 0.03, "runner");
    glassX(6 + fin / 2, 8 - fin / 2);
    const e = interior(5, xb, W, fin / 2, 6 - fin / 2, false, true);
    curtains(false, fin / 2, 6 - fin / 2, W - 0.16, e.on, e.shut, 5);
    glassX(fin / 2, 6 - fin / 2);
  }
}

function roof(k: K, time: Time) {
  const { r } = FACADE;
  const W = TOWER.w;
  const D = TOWER.d;
  const z = floorZ(TOWER.floors + 1);
  for (const [bx, by, bw, bd] of [[-r, D + r - 0.3, W + 2 * r, 0.3], [W + r - 0.3, -r, 0.3, D + 2 * r], [-r, -r, W + 2 * r, 0.3], [-r, -r, 0.3, D + 2 * r]]) k.box(bx, by, z, bw, bd, 0.9, "white");
  k.box(-0.2, -0.2, z, W + 0.4, D + 0.4, 0.1, "woodFloor");
  // The sky bar: a glass room under a wide roof, the bar along its back, the terrace in front.
  const R = ROOF;
  k.box(R.x, R.y, z + 0.1, R.w, R.d, 0.08, "stone");
  for (const px of [R.x, R.x + R.w / 2 - 0.08, R.x + R.w - 0.16]) for (const py of [R.y, R.y + R.d - 0.16]) k.box(px, py, z + 0.18, 0.16, 0.16, R.h - 0.4, "white");
  k.box(R.x - 0.7, R.y - 0.7, z + R.h - 0.22, R.w + 1.4, R.d + 1.4, 0.24, "white", { r: 0.03 });
  k.box(R.x, R.y + R.d - 0.08, z + 0.18, R.w, 0.05, R.h - 0.4, "glass");
  k.box(R.x + R.w - 0.08, R.y, z + 0.18, 0.05, R.d, R.h - 0.4, "glass");
  k.box(R.x + 0.6, R.y + 0.2, z + 0.18, 11, 0.5, 2.4, "woodDark");
  for (let s = 0; s < 4; s++) k.box(R.x + 0.8, R.y + 0.7, z + 0.7 + s * 0.48, 10.6, 0.06, 0.07, "amberGlow");
  k.box(R.x + 1.2, R.y + 2.3, z + 0.18, 9.6, 0.8, 1.08, "stone", { r: 0.03 });
  for (let s = 0; s < 8; s++) k.cyl(R.x + 1.9 + s * 1.2, R.y + 3.6, z + 0.18, 0.2, 0.72, "dark", 0.2);
  sofa(kitAt(k, 0, 0, z + 0.18), R.x + 13.0, R.y + 2.0, 3.2);
  sofa(kitAt(k, 0, 0, z + 0.18), R.x + 1.5, R.y + 6.2, 3.2);
  sofa(kitAt(k, 0, 0, z + 0.18), R.x + 8.0, R.y + 6.2, 3.2);
  k.cyl(R.x + 6.4, R.y + 7.4, z + 0.18, 0.5, 0.36, "wood");
  k.cyl(R.x + 12.6, R.y + 7.4, z + 0.18, 0.5, 0.36, "wood");
  for (const [lx, ly] of [[R.x + 5, R.y + 4], [R.x + 13, R.y + 5.5]]) k.light(lx, ly, z + 2.6, "#ffcf96", lv(time, 7, 1.5), 9);
  // A string of bulbs along the two near parapets; planters at the corners.
  for (let x = -0.2; x <= W + 0.3; x += 0.85) k.sph(x, D + r - 0.15, z + 1.0, 0.07, "bulb");
  for (let y = -0.2; y <= D; y += 0.85) k.sph(W + r - 0.15, y, z + 1.0, 0.07, "bulb");
  for (const [qx, qy] of [[0.4, 12.4], [22.2, 12.4], [22.2, 0.4]]) {
    k.box(qx, qy, z + 0.1, 1.3, 1.3, 0.55, "white", { r: 0.03 });
    k.ico(qx + 0.65, qy + 0.65, z + 1.0, 0.6, "leaf");
  }
  // The lift's overrun and the plant, at the back.
  k.box(0.5, 0.5, z + 0.1, 2.2, 1.4, 1.5, "white");
  // The hotel's name on the roof, facing the forecourt.
  k.box(5.2, D + r - 0.32, z + 0.9, 13.6, 0.12, 0.16, "dark");
  for (const x of [5.6, 18.2]) k.box(x, D + r - 0.5, z + 0.1, 0.1, 0.3, 0.9, "dark");
  k.text(7.3, D + r - 0.3, z + 1.08, "Clavis", 2.5, 0.3, "left", "sign");
  k.sph(6.2, D + r - 0.12, z + 2.0, 0.62, "amber");
}

/** The same list of solids, written at an offset. */
const kitAt = (k: K, ox: number, oy: number, oz: number): K => kit(ox, oy, oz, k.out);

function exterior(time: Time): Prim[] {
  const k = kit();
  site(k, time);
  podium(k, time);
  tower(k, time);
  roof(k, time);
  return k.out;
}

/* ── The light ── */

const NIGHT: Light = {
  sky: { zenith: "#4b63a6", horizon: "#27376a", e: 0.42 },
  key: { dir: [-0.35, 0.8, 1.05], c: "#e3ebff", e: 1.55, spread: 0.07 },
  fill: { dir: [0.9, 0.25, 0.5], c: "#8fa6e6", e: 0.2 },
  bounce: { c: "#2b2740", e: 0.06 },
  exposure: 1.0,
  glow: 0.15,
};
const DAWN: Light = {
  sky: { zenith: "#b9cdfa", horizon: "#f6e6dc", e: 1.1 },
  key: { dir: [-0.78, 0.55, 0.42], c: "#ffcf98", e: 3.4, spread: 0.05 },
  fill: { dir: [0.9, 0.3, 0.6], c: "#cfdcff", e: 0.2 },
  bounce: { c: "#ffe9d2", e: 0.18 },
  exposure: 1.0,
  glow: 0.1,
};
/** Mid-afternoon: a high white sun on the long face, a clear sky; nothing lit from inside. */
const DAY: Light = {
  sky: { zenith: "#b8d0ff", horizon: "#eef3fb", e: 1.2 },
  key: { dir: [-0.42, 0.7, 1.0], c: "#fff4e2", e: 3.3, spread: 0.035 },
  fill: { dir: [0.9, 0.3, 0.6], c: "#d7e4ff", e: 0.26 },
  bounce: { c: "#f3ead9", e: 0.2 },
  exposure: 0.9,
  glow: 0.05,
};
/** Early evening: the last sun low on the tower's end, its long face already in the blue of the sky, the lights coming on. */
const DUSK: Light = {
  sky: { zenith: "#4a5ea6", horizon: "#a98592", e: 0.52 },
  key: { dir: [0.92, 0.1, 0.3], c: "#ffbd8c", e: 1.9, spread: 0.06 },
  fill: { dir: [-0.5, 0.75, 0.6], c: "#8c9ddf", e: 0.3 },
  bounce: { c: "#33304a", e: 0.08 },
  exposure: 1.05,
  glow: 0.14,
};
const SKY_LIGHT: Record<Sky, Light> = { night: NIGHT, dawn: DAWN, day: DAY, dusk: DUSK };
/** An open floor on its own: a model under gallery light at night, its lamps on. */
const OPEN: Light = {
  sky: { zenith: "#c3d1f5", horizon: "#8a9dd4", e: 0.85 },
  key: { dir: [-0.35, 0.8, 1.2], c: "#fff0dc", e: 1.3, spread: 0.1 },
  bounce: { c: "#ffe6cc", e: 0.12 },
  exposure: 1.28,
  glow: 0.2,
  catch: 0.78,
  shade: 0.85,
};

/** The same floor from inside it, under its ceiling: warm and even, the lamps doing the rest. */
const INSIDE: Light = {
  sky: { zenith: "#fff3e2", horizon: "#f3e2cc", e: 0.62 },
  key: { dir: [-0.35, 0.8, 1.2], c: "#fff0dc", e: 0.3, spread: 0.3 },
  bounce: { c: "#fff0de", e: 1.1 },
  exposure: 1.12,
  glow: 0.22,
};

const SAMPLES = 384;
const spec = (name: string, box: Spec["box"], scale: number, prims: Prim[], time: Time, light: Light, overlayTag?: string): Spec => ({
  name,
  box,
  scale,
  prims,
  materials: materials(time),
  light,
  samples: SAMPLES,
  ...(overlayTag ? { overlayTag } : {}),
});

const withPeople = (n: 3 | 12): Prim[] => {
  const k = kit();
  for (const p of guestFloor()) k.out.push(p);
  (n === 3 ? floor3People : floor12People)(k);
  return k.out;
};

const I = MODEL_IMAGES;
/**
 * The model from outside at each time of day. The picture itself has nothing
 * in it that moves; what comes and goes on the forecourt is cut out of the
 * same view into a picture of its own (`-life`: each mover and its shadow),
 * and so are the trees' crowns (`-leaf`: the crowns alone, to sway over the
 * picture's own). Each of those is kept as its pieces side by side
 * (layout.ts `lifeAtlas`), not as a picture the size of the exterior.
 */
const outside = SKIES.flatMap((sky) => {
  const img = exteriorImage(sky);
  const all = exterior(sky);
  const light = SKY_LIGHT[sky];
  const cut = (part: "life" | "leaf", l: Light) => ({ name: `${img.name}-${part}`, widths: img.widths, quality: 0.9, atlas: lifeAtlas(part), spec: spec(`${img.name}-${part}`, exteriorBox(), img.scale, all, sky, l, part) });
  return [
    { name: img.name, widths: img.widths, spec: spec(img.name, exteriorBox(), img.scale, all.filter((p) => p.tag !== "life"), sky, light) },
    cut("life", light),
    cut("leaf", { ...light, shade: 0 }),
  ];
});

export const RENDERS: { name: string; widths: readonly number[]; quality?: number; atlas?: ReturnType<typeof lifeAtlas>; spec: Spec }[] = [
  ...outside,
  { name: I.ground.name, widths: I.ground.widths, spec: spec(I.ground.name, floorBox(0), I.ground.scale, groundFloor(), "night", OPEN) },
  { name: I.guest.name, widths: I.guest.widths, spec: spec(I.guest.name, floorBox(1), I.guest.scale, guestFloor(), "night", OPEN) },
  { name: I.people3.name, widths: I.people3.widths, spec: spec(I.people3.name, floorBox(1), I.people3.scale, withPeople(3), "night", OPEN, "people") },
  { name: I.people12.name, widths: I.people12.widths, spec: spec(I.people12.name, floorBox(1), I.people12.scale, withPeople(12), "night", OPEN, "people") },
];

/* ── The walk: the same floors through a posed camera ── */

export type Shot = { name: string; framing: Framing; width: number; quality?: number; spec: Spec; pose: Pose };

const walkSpec = (name: string, framing: Framing, prims: Prim[], light: Light, samples = SAMPLES): Spec => ({
  name,
  frame: FRAME[framing],
  prims,
  materials: materials("night"),
  light,
  lightIn: INSIDE,
  samples,
});

/** How many samples a clip's frame gets: it is seen in passing, and smaller than a still. */
const CLIP_SAMPLES = 40;
/** The walk's two floors by framing: what a clip's frames are drawn from. */
export const WALK_SCENES: Record<Framing, Record<Scene, Spec>> = {
  wide: { ground: walkSpec("wide/ground", "wide", groundFloor(), OPEN, CLIP_SAMPLES), guest: walkSpec("wide/guest", "wide", guestWalk(), INSIDE, CLIP_SAMPLES) },
  tall: { ground: walkSpec("tall/ground", "tall", groundFloor(), OPEN, CLIP_SAMPLES), guest: walkSpec("tall/guest", "tall", guestWalk(), INSIDE, CLIP_SAMPLES) },
};

/** The stills the walk rests on, one per moment and framing: `walk/<framing>/<stop>.webp`. */
export const SHOTS: Shot[] = (["wide", "tall"] as const).flatMap((framing) =>
  (["desk", "room", "request", "close"] as const).map((stop: StopId): Shot => {
    const ground = stop === "desk" || stop === "close";
    return {
      name: `${framing}/${stop}`,
      framing,
      width: STILL_WIDTH[framing],
      spec: walkSpec(`${framing}/${stop}`, framing, ground ? groundFloor() : guestWalk(), ground ? OPEN : INSIDE),
      pose: { ...STOP[stop][framing], persp: 1, rise: 1 },
    };
  }),
);

/* ── What moves at a place while the camera rests there (live.ts) ── */

export type Film = { name: string; framing: Framing; id: LiveId; spec: Spec; still: Spec; pose: Pose; at: Rect; actors: (t: number) => Prim[] };
const ALIVE: Record<LiveId, (k: K, t: number) => void> = { desk: deskLife, request: requestLife, close: closeLife };
/**
 * A film per place and framing: the place's still exactly as it was drawn
 * (its spec, at its size), less what the film moves, and that given back
 * frame by frame, `t` seconds in. `at` is the part of the picture it keeps,
 * and `still` the still's own spec at that size, to check the first frame
 * against.
 */
export const LIVE_FILMS: Film[] = (["wide", "tall"] as const).flatMap((framing) =>
  LIVE_IDS.flatMap((id): Film[] => {
    const at = liveRect(id, framing);
    const shot = SHOTS.find((sh) => sh.name === `${framing}/${id}`);
    if (!at || !shot) return [];
    const { W, H } = stillSize(framing);
    const name = `${framing}/live-${id}`;
    return [
      {
        name,
        framing,
        id,
        at,
        pose: shot.pose,
        still: { ...shot.spec, frame: { w: W, h: H } },
        spec: { ...shot.spec, name, frame: { w: W, h: H }, prims: shot.spec.prims.filter((p) => p.tag !== `live:${id}`) },
        actors: (t) => {
          const k = kit();
          ALIVE[id](k, t);
          return k.out;
        },
      },
    ];
  }),
);
