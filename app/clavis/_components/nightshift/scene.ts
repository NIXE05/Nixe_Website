/**
 * THE NIGHT SHIFT, drawn: one night at an illustrative 24-room hotel, from
 * the evening to the morning briefing, as luminous line art in the page's
 * drawing colour (amber on /clavis). The back office runs itself while the
 * team sleeps; nothing here says so, the night just happens.
 *
 *   0.00  dusk: the last of the evening's light low on the dial's west. The
 *         hotel is drafted (ground, slabs, bays, windows, its name on the
 *         roof) and the 24-hour ring around it; the occupied rooms' lights
 *         come on
 *   0.12  charges post as they happen: a room orders over its in-room QR,
 *         laundry and the mini-bar follow, each landing on the folio ledger
 *   0.18  the lights go out, room by room
 *   0.30  01:00. The audit scans the building floor by floor: every room
 *         slept in posts its night to its folio, and each room settles into
 *         its morning state. The books are ruled off with a double rule
 *   0.56  the agents draft, in dashed construction line: pre-arrival
 *         check-ins to six guests on WhatsApp, Saturday's rate, and rooms
 *         301–303 first for their 2pm arrivals. Channel sync is drawn too,
 *         and stays a drawing: it comes after launch
 *   0.69  dawn: the light comes up on the dial's east, the bead rises as
 *         the sun, the horizon catches it, a few guests' lights come back on
 *   0.81  08:00. The ledger is filed and the morning briefing prints
 *   0.915 one tap on it, and every draft is inked
 *
 * Sources (every label below):
 *   /clavis content (app/clavis/_components/content.ts):
 *     01:00 / 1am ............ features 04 "The night audit runs itself at 1am",
 *                              Why now "Closes the day at 1am on its own"
 *     folios, room, F&B, laundry, mini-bar
 *                              features 04, Finance ledger ("as the charges happen")
 *     in-room QR ............. features 03, Showcase ("In-room QR")
 *     GST · HSN · GSTR-1 / 3B  features 04, Finance ledger
 *     WhatsApp, pre-arrival check-in, drafted by AI, approved in one tap
 *                              Why now "Front office", features 03
 *     rates, OTA channels, "Coming after launch"
 *                              features 01 ("prices the rooms"), 02 (roadmap)
 *     the morning briefing, 8:00 AM, OVERNIGHT / TODAY / THE NUMBERS /
 *     NEEDS YOU and every line on it, REASSIGN, ASK CLAVIS
 *                              Showcase, the briefing card
 *     ONE TAP ................ features 01 "You approve with one tap"
 *   The hero's dashboard (Dashboard.tsx), the same illustrative hotel:
 *     Grand Marina (the roof sign; the Showcase thread is "Clavis · Grand
 *     Marina"), 24 rooms ("24 RMS"), room statuses, "Sat rate raised ₹4,250 → ₹4,900,
 *     demand +18%" APPROVED, "Pre-arrival check-in sent to 6 guests" SENT,
 *     "Rooms 301-303 prioritised for 2pm arrivals" RUNNING
 *   The app (~/Developer/nixe/external/clavis/clavis), for what the audit does:
 *     apps/api/src/night-audit/night-audit.service.ts: the nightly posting
 *     ("the night reaches every in-house bill") and the rooms settled for the
 *     morning board. Its words are not quoted on the drawing.
 *   The drawing's own construction, not claims (X-ray only): G + 3,
 *     8 BAYS · 24 ROOMS, DIAL · 24 H · 00 AT TOP. Clock hours other than
 *     01:00 and 08:00 are only the dial's graduations (00, 06, 18); the
 *     dusk, the dawn and the guests' morning lights are atmosphere, unlabelled.
 *
 * Immediate mode and allocation-free per frame, like the Services scenes:
 * a pure function of (prog, t, camera), so the scroll scrubs it both ways.
 */

import { clamp01, easeInOut, easeOut, hash, lerp, seg, smooth, tmp3, type View } from "@/components/services/scene/engine";

import { BAYS, HOTEL_NAME, ROOM_STATUS, roomNumber, sleptIn, STATUS_WORD } from "../hotel";
import type { Pen } from "./pen";
import {
  AT_AUDIT,
  AT_BRIEFING,
  BUILD,
  chapterAt,
  CUTS,
  dawnAt,
  DRAFT_RATE,
  DRAFT_REPLIES,
  DRAFT_ROOMS,
  duskAt,
  FILE_LEDGER,
  hourAt,
  INK,
  PRINT,
  RULE_OFF,
  SCAN,
  TAP,
} from "./timeline";

export type NightLayout = "side" | "band" | "phone";

export interface NightFrame {
  p: Pen;
  view: View;
  /** Scene seconds, for idle life. */
  t: number;
  /** Film progress, 0..1. */
  prog: number;
  /** The box the drawing is fitted into, in drawing px. */
  x0: number;
  x1: number;
  y0: number;
  y1: number;
  /** Lowest y that legible content may reach (the giant title's rule). */
  bottom: number;
  /** Top of the free region, for the figure block. */
  top: number;
  /** Right edge labels may reach. */
  edge: number;
  /** Smoothed pointer, -1..1. */
  px: number;
  py: number;
  /** Pointer in drawing coordinates; NaN when there is none. */
  mx: number;
  my: number;
  /** Seconds since the last tap on the scene (Infinity for none), and where. */
  poke: number;
  pokeX: number;
  pokeY: number;
  xray: boolean;
  layout: NightLayout;
  /** Draw the figure block (the pinned plate does; a phone's chapters say it in HTML). */
  figure: boolean;
  /** Band layout: the leftmost x of the ledger column beside the copy. */
  colX: number;
}

/* ─── The hotel, in world units: 8 bays of 0.3, ground floor + 3 ─── */

const BAY = 0.3;
const HW = (BAYS * BAY) / 2; // half width: 1.2
const ZF = 0.3; // front face; the back is at -ZF
const LV = [0, 0.36, 0.66, 0.96, 1.26]; // slab heights: ground, floors 1–3, roof
const PARAPET = 1.33;
const ROOF_BOX = { x0: 0.42, x1: 0.86, z0: -0.18, z1: 0.12, y1: 1.47 };

/** The window of room i (0–23) on the front face: x0, x1, y0, y1. */
function win(i: number, out: Float32Array): Float32Array {
  const fl = Math.floor(i / BAYS) + 1;
  const bay = i % BAYS;
  out[0] = -HW + bay * BAY + 0.066;
  out[1] = -HW + (bay + 1) * BAY - 0.066;
  out[2] = LV[fl] + 0.072;
  out[3] = LV[fl] + 0.232;
  return out;
}

/** The room strings, built once: labels never allocate per frame. */
const RM = Array.from({ length: ROOM_STATUS.length }, (_, i) => `RM ${roomNumber(i)}`);
const RM_STATE = ROOM_STATUS.map((s, i) => [
  `${RM[i]} · ${(sleptIn(s) ? "Occupied" : STATUS_WORD[s]).toUpperCase()}`,
  `${RM[i]} · ${STATUS_WORD[s].toUpperCase()}`,
]);

/* ─── The ledger: what posts, and when ─── */

type Entry = { at: number; left: string; right: string; room: number; kind: 0 | 1 | 2 | 3 };

/** Floor f (1–3) is scanned over this window; G last. */
function scanWindow(fl: number): [number, number] {
  // Top floor first: 3, 2, 1, then the ground floor.
  const order = fl === 0 ? 3 : 3 - fl;
  const span = (SCAN[1] - SCAN[0]) / 4;
  return [SCAN[0] + order * span, SCAN[0] + (order + 1) * span];
}
/** When the scan passes room i's window. */
function scannedAt(i: number): number {
  const fl = Math.floor(i / BAYS) + 1;
  const [a, b] = scanWindow(fl);
  return lerp(a, b, 0.5);
}

const CHARGES: [number, string, number][] = [
  // room index, category, when
  [1, "F&B", 0.125], // 102, over its in-room QR
  [5, "LAUNDRY", 0.148], // 106
  [17, "F&B", 0.17], // 302
  [14, "MINI-BAR", 0.192], // 207
  [0, "LAUNDRY", 0.212], // 101
  [20, "F&B", 0.232], // 305
];
const QR_ROOM = 1;

const ENTRIES: Entry[] = (() => {
  const e: Entry[] = CHARGES.map(([room, cat, at]) => ({ at, left: RM[room], right: cat, room, kind: 0 as const }));
  // The audit: the night reaches every room slept in, floor by floor.
  const nights: Entry[] = [];
  ROOM_STATUS.forEach((s, i) => {
    if (sleptIn(s)) nights.push({ at: scannedAt(i) + 0.004 * (i % BAYS) / BAYS, left: RM[i], right: "ROOM", room: i, kind: 1 });
  });
  nights.sort((a, b) => a.at - b.at);
  e.push(...nights);
  e.push({ at: RULE_OFF[0], left: "", right: "", room: -1, kind: 3 });
  e.push({ at: RULE_OFF[1] + 0.006, left: "NIGHT AUDIT · CLOSED CLEAN", right: "", room: -1, kind: 2 });
  e.push({ at: RULE_OFF[1] + 0.022, left: "GST · HSN · GSTR-1 / 3B", right: "", room: -1, kind: 2 });
  return e;
})();

/* ─── The briefing, as it prints (the Showcase card's words, wrapped) ─── */

type Row = { text: string; kind: "head" | "label" | "line" | "need" | "buttons" | "gap" };
const RECEIPT: Row[] = [
  { text: "MORNING BRIEFING · 8:00 AM", kind: "head" },
  { text: "", kind: "gap" },
  { text: "OVERNIGHT", kind: "label" },
  { text: "All 14 in-house guests", kind: "line" },
  { text: "settled. ₹48,200 collected.", kind: "line" },
  { text: "Night audit closed clean.", kind: "line" },
  { text: "TODAY", kind: "label" },
  { text: "12 arrivals, 8 departures.", kind: "line" },
  { text: "THE NUMBERS", kind: "label" },
  { text: "Occupancy 87% · ADR ₹4,250", kind: "line" },
  { text: "RevPAR ₹3,698.", kind: "line" },
  { text: "NEEDS YOU", kind: "need" },
  { text: "Rooms 301-303 won't be ready", kind: "line" },
  { text: "before their 2pm check-ins.", kind: "line" },
  { text: "Reassign housekeeping?", kind: "line" },
  { text: "", kind: "buttons" },
];
/** A short landscape screen: the same card, its overnight and today lines
 *  cut to their first sentences. */
const RECEIPT_MID: Row[] = [
  { text: "MORNING BRIEFING · 8:00 AM", kind: "head" },
  { text: "", kind: "gap" },
  { text: "OVERNIGHT", kind: "label" },
  { text: "Night audit closed clean.", kind: "line" },
  { text: "TODAY", kind: "label" },
  { text: "12 arrivals, 8 departures.", kind: "line" },
  { text: "NEEDS YOU", kind: "need" },
  { text: "Rooms 301-303 won't be ready", kind: "line" },
  { text: "before their 2pm check-ins.", kind: "line" },
  { text: "Reassign housekeeping?", kind: "line" },
  { text: "", kind: "buttons" },
];
/** The phone's strip has room for the gist only. */
const RECEIPT_SHORT: Row[] = [
  { text: "MORNING BRIEFING · 8:00 AM", kind: "head" },
  { text: "Night audit closed clean.", kind: "line" },
  { text: "12 arrivals, 8 departures.", kind: "line" },
  { text: "Reassign housekeeping?", kind: "need" },
  { text: "", kind: "buttons" },
];

/* ─── Scratch, reused every frame ─── */

const P = tmp3();
const Q = tmp3();
const TIP = tmp3();
const WB = new Float32Array(4);
const QD = new Float32Array(8); // a projected quad: x, y × 4
const HULL = new Float32Array(32);
let HN = 0;
const BOXS = new Float32Array(10 * 3);
/** The briefing's REASSIGN button, once it has printed: x, y, and 1 when shown. */
const BTN = new Float32Array(3);

/** Per-frame layout, in drawing px. */
const L = {
  rcx: 0,
  rcy: 0,
  R: 1,
  gy: 0,
  s: 1,
  lx0: 0,
  lx1: 0,
  ly0: 0,
  ly1: 0,
  row: 19,
  strip: false,
  /** Lowest y the briefing's paper may reach. */
  floor: 0,
};

let V: View;
let PN: Pen;
/** This frame's evening and morning light (timeline.ts duskAt / dawnAt). */
let dusk = 0;
let dawn = 0;
let hourNow = 18;

/** Where each draft sits this frame (housekeeping, rate, replies), so the
 *  tap's ink can be carried to it. */
const ANCH = new Float32Array(6);

function pt(x: number, y: number, z: number, out: Float32Array = P): Float32Array {
  return V.pt(x, y, z, out);
}

/** A world segment, drawn to its first `t`. */
function seg3(x1: number, y1: number, z1: number, x2: number, y2: number, z2: number, t: number, a: number, w = 1.1, hot = false, glow = 0.6, head = false): void {
  if (t <= 0) return;
  pt(x1, y1, z1, P);
  pt(x2, y2, z2, Q);
  const ax = P[0];
  const ay = P[1];
  const k = t > 1 ? 1 : t;
  const bx = ax + (Q[0] - ax) * k;
  const by = ay + (Q[1] - ay) * k;
  PN.line(ax, ay, bx, by, a, w, hot, glow);
  if (head && k < 1) PN.head(bx, by, 0.8);
}

/** Project a front-face rectangle (x0..x1, y0..y1 at z) into QD. */
function quad(x0: number, x1: number, y0: number, y1: number, z: number): Float32Array {
  pt(x0, y0, z, P);
  QD[0] = P[0];
  QD[1] = P[1];
  pt(x1, y0, z, P);
  QD[2] = P[0];
  QD[3] = P[1];
  pt(x1, y1, z, P);
  QD[4] = P[0];
  QD[5] = P[1];
  pt(x0, y1, z, P);
  QD[6] = P[0];
  QD[7] = P[1];
  return QD;
}

function quadPath(): void {
  PN.mv(QD[0], QD[1]);
  PN.ln(QD[2], QD[3]);
  PN.ln(QD[4], QD[5]);
  PN.ln(QD[6], QD[7]);
  PN.close();
}

function inQuad(x: number, y: number): boolean {
  // Convex, wound consistently: same side of every edge.
  let sgn = 0;
  for (let i = 0; i < 4; i++) {
    const ax = QD[i * 2];
    const ay = QD[i * 2 + 1];
    const bx = QD[((i + 1) % 4) * 2];
    const by = QD[((i + 1) % 4) * 2 + 1];
    const c = (bx - ax) * (y - ay) - (by - ay) * (x - ax);
    if (c !== 0) {
      const s = c > 0 ? 1 : -1;
      if (sgn === 0) sgn = s;
      else if (s !== sgn) return false;
    }
  }
  return true;
}

/** The building's silhouette on screen: the convex hull of its box. */
const CORNERS = [
  [-HW, 0, ZF], [HW, 0, ZF], [HW, 0, -ZF], [-HW, 0, -ZF],
  [-HW, PARAPET, ZF], [HW, PARAPET, ZF], [HW, PARAPET, -ZF], [-HW, PARAPET, -ZF],
] as const;

function buildHull(): void {
  let n = 0;
  for (const c of CORNERS) {
    pt(c[0], c[1], c[2], P);
    BOXS[n * 3] = P[0];
    BOXS[n * 3 + 1] = P[1];
    n++;
  }
  // Gift wrapping over 8 points.
  let start = 0;
  for (let i = 1; i < n; i++) if (BOXS[i * 3] < BOXS[start * 3]) start = i;
  let cur = start;
  HN = 0;
  do {
    HULL[HN * 2] = BOXS[cur * 3];
    HULL[HN * 2 + 1] = BOXS[cur * 3 + 1];
    HN++;
    let next = (cur + 1) % n;
    for (let i = 0; i < n; i++) {
      const ax = BOXS[cur * 3];
      const ay = BOXS[cur * 3 + 1];
      const c = (BOXS[next * 3] - ax) * (BOXS[i * 3 + 1] - ay) - (BOXS[next * 3 + 1] - ay) * (BOXS[i * 3] - ax);
      if (c < 0) next = i;
    }
    cur = next;
  } while (cur !== start && HN < 16);
}

function inHull(x: number, y: number, pad = 3): boolean {
  for (let i = 0; i < HN; i++) {
    const ax = HULL[i * 2];
    const ay = HULL[i * 2 + 1];
    const bx = HULL[((i + 1) % HN) * 2];
    const by = HULL[((i + 1) % HN) * 2 + 1];
    const ex = bx - ax;
    const ey = by - ay;
    const len = Math.hypot(ex, ey) || 1;
    // Signed distance to the edge (positive outside for this winding).
    const d = ((x - ax) * ey - (y - ay) * ex) / len;
    if (d > pad) return false;
  }
  return true;
}

/* ─── The ring: a 24-hour dial, 00 at the top ─── */

const hourAngle = (h: number) => ((h % 24) * 15 - 90) * (Math.PI / 180);

function drawRing(f: NightFrame, k: number, hour: number): void {
  const { rcx, rcy, R, gy } = L;
  const p = PN;
  if (k <= 0) return;
  // The rim, hidden where the hotel stands in front of it, dashed and faint
  // below the ground line (the daytime the night does not reach).
  const N = 144;
  const shown = Math.floor(N * clamp01(k * 1.15));
  const nowA = hourAngle(hour);
  const startA = hourAngle(18);
  p.open(false);
  for (let i = 0; i < shown; i++) {
    const a0 = startA + (i / N) * Math.PI * 2;
    const a1 = startA + ((i + 1) / N) * Math.PI * 2;
    const mx = rcx + Math.cos((a0 + a1) / 2) * R;
    const my = rcy + Math.sin((a0 + a1) / 2) * R;
    if (inHull(mx, my, 6)) continue;
    if (my > gy && i % 2) continue; // dashed below the ground
    p.mv(rcx + Math.cos(a0) * R, rcy + Math.sin(a0) * R);
    p.ln(rcx + Math.cos(a1) * R, rcy + Math.sin(a1) * R);
  }
  p.stroke(0.26, 1, false, 0);
  if (k < 1) {
    const a = startA + clamp01(k * 1.15) * Math.PI * 2;
    p.head(rcx + Math.cos(a) * R, rcy + Math.sin(a) * R, 0.85);
  }
  if (k < 0.55) return;
  const kk = smooth(seg(k, 0.55, 1));

  // Hour ticks, and the four numerals.
  p.open(false);
  for (let h = 0; h < 24; h++) {
    const a = hourAngle(h);
    const c = Math.cos(a);
    const s = Math.sin(a);
    const r0 = R + 3;
    const r1 = R + (h % 6 === 0 ? 11 : 6);
    const x = rcx + c * R;
    const y = rcy + s * R;
    if (inHull(x, y, 8) || y > gy + 4) continue;
    p.mv(rcx + c * r0, rcy + s * r0);
    p.ln(rcx + c * r1, rcy + s * r1);
  }
  p.stroke(0.4 * kk, 1, false, 0);
  if (f.layout !== "phone") {
    p.label("00", rcx + Math.cos(hourAngle(0)) * (R + 22), rcy + Math.sin(hourAngle(0)) * (R + 22), 0.55 * kk, { align: "c", size: 9 });
    p.label("06", rcx + R + 24, rcy, 0.55 * kk, { align: "c", size: 9 });
    // The evening's numeral gives its place to the housekeeping order's
    // labels, which are set right beside the hotel at the same height.
    const yield18 = 1 - smooth(seg(f.prog, DRAFT_ROOMS[0] + 0.02, DRAFT_ROOMS[0] + 0.035));
    if (yield18 > 0.01) p.label("18", rcx - R - 24, rcy, 0.55 * kk * yield18, { align: "c", size: 9 });
  }

  // The night so far: from 18:00 to now, hot.
  const sweep = ((hour - 18) / 24) * Math.PI * 2;
  if (sweep > 0.002) {
    const M = Math.max(2, Math.ceil(sweep / 0.04));
    p.open(true);
    let pen = false;
    for (let i = 0; i <= M; i++) {
      const a = startA + (sweep * i) / M;
      const x = rcx + Math.cos(a) * R;
      const y = rcy + Math.sin(a) * R;
      if (inHull(x, y, 6)) {
        pen = false;
        continue;
      }
      if (!pen) p.mv(x, y);
      else p.ln(x, y);
      pen = true;
    }
    p.stroke(0.8 * kk, 1.5, true, 0.9);
  }

  // Markers: 01:00 and 08:00.
  const lit1 = smooth(seg(hour, 24.9, 25.02)) * (1 - 0.45 * seg(hour, 26, 27));
  const lit8 = smooth(seg(hour, 31.9, 32.02));
  marker(f, 25, lit1, kk, f.layout === "phone" ? "01:00" : "01:00 · NIGHT AUDIT", true);
  marker(f, 32, lit8, kk, "08:00", false);

  // The bead: where the night has got to. Toward the morning it warms into
  // a sun.
  const bx = rcx + Math.cos(nowA) * R;
  const by = rcy + Math.sin(nowA) * R;
  p.bloom(bx, by, 26 + 46 * dawn, (0.55 + 0.42 * dawn) * kk);
  p.head(bx, by, kk);
}

/** A named moment on the ring: a diamond, its light, and its label. */
function marker(f: NightFrame, h: number, lit: number, kk: number, label: string, top: boolean): void {
  const p = PN;
  const a = hourAngle(h);
  const x = L.rcx + Math.cos(a) * L.R;
  const y = L.rcy + Math.sin(a) * L.R;
  p.open(false);
  p.mv(x, y - 5);
  p.ln(x + 5, y);
  p.ln(x, y + 5);
  p.ln(x - 5, y);
  p.close();
  p.stroke((0.55 + 0.45 * lit) * kk, 1.2, lit > 0.5, 0.8);
  if (lit > 0.02) p.bloom(x, y, 22 + 18 * lit, 0.5 * lit * kk);
  if (f.layout === "phone" && !top) return;
  if (top) {
    p.line(x, y - 8, x, y - 22, 0.5 * kk, 1, false, 0);
    // Read off to the east of its leader: centred, it ran back over the
    // dial's 00 and knocked part of it out.
    const lx = f.layout === "phone" ? x : x - 5;
    p.label(label, lx, y - 30, (0.62 + 0.38 * lit) * kk, { align: f.layout === "phone" ? "c" : "l", hot: lit > 0.5, size: 9 });
  } else {
    p.line(x + 8, y + 3, x + 22, y + 12, 0.5 * kk, 1, false, 0);
    p.label(label, x + 26, y + 13, (0.62 + 0.38 * lit) * kk, { hot: lit > 0.5, size: 9 });
  }
}

/* ─── The hotel ─── */

function drawGround(k: number): void {
  if (k <= 0) return;
  const p = PN;
  // A ground grid radiating from the hotel, faint, fading out.
  p.open(false);
  const ext = 1.1 + 1.1 * easeOut(k);
  for (let i = -6; i <= 6; i++) {
    const x = i * 0.4;
    if (Math.abs(x) > ext + 0.6) continue;
    pt(x, 0, ZF + 0.02, P);
    pt(x * 1.0, 0, ZF + 0.9 * easeOut(k), Q);
    p.mv(P[0], P[1]);
    p.ln(Q[0], Q[1]);
  }
  for (let j = 1; j <= 2; j++) {
    const z = ZF + j * 0.36;
    pt(-ext - 0.6, 0, z, P);
    pt(ext + 0.6, 0, z, Q);
    p.mv(P[0], P[1]);
    p.ln(Q[0], Q[1]);
  }
  p.stroke(0.1 * k, 1, false, 0);
  // The street line.
  pt(-ext - 0.7, 0, ZF, P);
  pt(ext + 0.7, 0, ZF, Q);
  p.line(P[0], P[1], Q[0], Q[1], 0.3 * k, 1, false, 0.3);
  // At dawn the horizon catches the light, east of the hotel first.
  if (dawn > 0.01) {
    pt(HW + 0.05, 0, ZF, P);
    p.line(P[0], P[1], P[0] + (Q[0] - P[0]) * dawn, Q[1], 0.55 * dawn * k, 1.2, true, 0.9);
  }
}

/**
 * The light on the dial's horizon: the last of the evening on the left as
 * the film opens at 18:00, and from 05:36 the morning coming up on the
 * right, where the bead rises as the sun. Haze on the glow canvas only.
 */
function drawSky(k: number): void {
  const p = PN;
  const { rcx, rcy, R, gy } = L;
  const dk = dusk * k;
  if (dk > 0.01) {
    p.haze(rcx - R * 0.98, rcy + R * 0.3, R * 1.15, R * 0.5, 0.6 * dk);
    p.haze(rcx - R * 0.55, gy, R * 1.9, R * 0.32, 0.28 * dk);
  }
  if (dawn > 0.01) {
    p.haze(rcx + R * 0.98, gy - R * 0.12, R * 1.45 * (0.7 + 0.3 * dawn), R * 0.66 * (0.6 + 0.4 * dawn), 0.75 * dawn);
    p.haze(rcx + R * 0.35, gy, R * 2.7, R * 0.42, 0.34 * dawn);
  }
}

function drawShell(prog: number): void {
  const p = PN;
  // Slabs: front edges first, then the returns, then the back.
  for (let l = 0; l < LV.length; l++) {
    const y = LV[l];
    const t0 = BUILD[0] + 0.006 + l * 0.007;
    const tf = easeOut(seg(prog, t0, t0 + 0.035));
    const ts = easeOut(seg(prog, t0 + 0.02, t0 + 0.05));
    const tb = easeOut(seg(prog, t0 + 0.03, t0 + 0.06));
    const hot = l === 0;
    seg3(-HW, y, ZF, HW, y, ZF, tf, hot ? 0.95 : 0.82, hot ? 1.4 : 1.2, false, 0.85, true);
    seg3(HW, y, ZF, HW, y, -ZF, ts, 0.58, 1, false, 0.45);
    seg3(-HW, y, ZF, -HW, y, -ZF, ts, 0.58, 1, false, 0.45);
    seg3(HW, y, -ZF, -HW, y, -ZF, tb, 0.24, 1, false, 0);
  }
  // Parapet and corners.
  const tc = easeOut(seg(prog, 0.012, 0.06));
  seg3(-HW, 0, ZF, -HW, PARAPET, ZF, tc, 0.8, 1.2, false, 0.7, true);
  seg3(HW, 0, ZF, HW, PARAPET, ZF, tc, 0.8, 1.2, false, 0.7, true);
  seg3(HW, 0, -ZF, HW, PARAPET, -ZF, tc, 0.42, 1, false, 0.3);
  seg3(-HW, 0, -ZF, -HW, PARAPET, -ZF, tc, 0.26, 1, false, 0);
  const tp = easeOut(seg(prog, 0.05, 0.08));
  seg3(-HW, PARAPET, ZF, HW, PARAPET, ZF, tp, 0.7, 1.1, false, 0.5);
  seg3(HW, PARAPET, ZF, HW, PARAPET, -ZF, tp, 0.45, 1, false, 0.3);
  seg3(-HW, PARAPET, ZF, -HW, PARAPET, -ZF, tp, 0.45, 1, false, 0.3);
  seg3(HW, PARAPET, -ZF, -HW, PARAPET, -ZF, tp, 0.2, 1, false, 0);
  // The lift room on the roof.
  const tr = easeOut(seg(prog, 0.06, 0.09));
  if (tr > 0) {
    const { x0, x1, z0, z1, y1 } = ROOF_BOX;
    const y0 = PARAPET;
    seg3(x0, y0, z1, x0, y1, z1, tr, 0.55);
    seg3(x1, y0, z1, x1, y1, z1, tr, 0.55);
    seg3(x1, y0, z0, x1, y1, z0, tr, 0.35);
    seg3(x0, y1, z1, x1, y1, z1, tr, 0.55);
    seg3(x1, y1, z1, x1, y1, z0, tr, 0.4);
    seg3(x0, y1, z1, x0, y1, z0, tr, 0.3);
    seg3(x0, y1, z0, x1, y1, z0, tr, 0.25);
  }
  // Bays: the party walls between rooms, on the front face.
  const tw = easeOut(seg(prog, 0.045, 0.085));
  if (tw > 0) {
    p.open(false);
    for (let b = 1; b < BAYS; b++) {
      const x = -HW + b * BAY;
      pt(x, LV[1], ZF, P);
      pt(x, lerp(LV[1], LV[4], tw), ZF, Q);
      p.mv(P[0], P[1]);
      p.ln(Q[0], Q[1]);
    }
    p.stroke(0.42, 1, false, 0.25);
  }
  // Ground floor: the entrance under its canopy, and the long glazing.
  const tg = easeOut(seg(prog, 0.05, 0.09));
  if (tg > 0) {
    seg3(-0.2, 0, ZF, -0.2, 0.27, ZF, tg, 0.6);
    seg3(0.2, 0, ZF, 0.2, 0.27, ZF, tg, 0.6);
    seg3(-0.2, 0.27, ZF, 0.2, 0.27, ZF, tg, 0.6);
    seg3(0, 0, ZF, 0, 0.27, ZF, tg, 0.35);
    // Canopy.
    seg3(-0.42, 0.31, ZF, -0.42, 0.31, ZF + 0.24, tg, 0.6);
    seg3(0.42, 0.31, ZF, 0.42, 0.31, ZF + 0.24, tg, 0.6);
    seg3(-0.42, 0.31, ZF + 0.24, 0.42, 0.31, ZF + 0.24, tg, 0.7, 1.1, false, 0.5);
    seg3(-0.38, 0, ZF + 0.22, -0.38, 0.31, ZF + 0.22, tg, 0.4);
    seg3(0.38, 0, ZF + 0.22, 0.38, 0.31, ZF + 0.22, tg, 0.4);
    // Glazing, with mullions.
    for (let side = 0; side < 2; side++) {
      const xa = side === 0 ? -1.12 : 0.5;
      const xb = side === 0 ? -0.5 : 1.12;
      quad(xa, xb, 0.07, 0.27, ZF);
      p.open(false);
      quadPath();
      for (let m = 1; m < 4; m++) {
        const x = lerp(xa, xb, m / 4);
        pt(x, 0.07, ZF, P);
        pt(x, 0.27, ZF, Q);
        p.mv(P[0], P[1]);
        p.ln(Q[0], Q[1]);
      }
      p.stroke(0.42 * tg, 1, false, 0.2);
    }
  }
}

/**
 * The rooms. Before the audit passes a floor, its windows show the night: the
 * rooms slept in are lit, then go dark one by one. As the scan passes, each
 * settles into its morning state, drawn the way the hero dashboard's drawing
 * draws them: occupied filled, dirty hatched, clean framed twice, available
 * open, blocked crossed.
 */
function drawRooms(f: NightFrame, hover: number): void {
  const p = PN;
  const prog = f.prog;
  for (let i = 0; i < ROOM_STATUS.length; i++) {
    const s = ROOM_STATUS[i];
    const t0 = 0.06 + (i % BAYS) * 0.003 + Math.floor(i / BAYS) * 0.004;
    const drawn = easeOut(seg(prog, t0, t0 + 0.03));
    if (drawn <= 0) continue;
    win(i, WB);
    quad(WB[0], WB[1], WB[2], WB[3], ZF + 0.002);
    const settled = smooth(seg(prog, scannedAt(i) - 0.002, scannedAt(i) + 0.01));
    const evening = 1 - settled;
    const slept = sleptIn(s);
    // Lights: on through the evening, out late, room by room.
    let light = 0;
    if (slept) {
      const on = smooth(seg(prog, 0.085 + hash(i * 3.1) * 0.03, 0.11 + hash(i * 3.1) * 0.03));
      const off = smooth(seg(prog, 0.18 + hash(i * 7.7) * 0.08, 0.2 + hash(i * 7.7) * 0.08));
      light = on * (1 - 0.82 * off);
    }
    // The scan's flash as it passes.
    const flash = Math.max(0, 1 - Math.abs(prog - scannedAt(i)) / 0.008);

    // Outline: every window, drawn in.
    const isHover = hover === i;
    p.open(false);
    quadPath();
    p.stroke((0.42 + 0.3 * light * evening + 0.4 * flash) * drawn + (isHover ? 0.5 : 0), isHover ? 1.4 : 1, isHover || flash > 0.4, 0);

    // The evening's light.
    const glowA = light * evening;
    if (glowA > 0.01) {
      p.open(true);
      quadPath();
      p.fill(0.16 * glowA, true, 0.55 * glowA);
    }
    if (flash > 0.02) {
      p.bloom((QD[0] + QD[4]) / 2, (QD[1] + QD[5]) / 2, 16 + 10 * flash, 0.55 * flash);
    }

    // The morning state.
    if (settled > 0.01) {
      const a = settled * drawn;
      if (s === "occ") {
        p.open(true);
        quadPath();
        p.fill(0.22 * a, false, 0.3 * a);
      } else if (s === "dirty") {
        // Hatched, 45°: three strokes across the pane.
        p.open(false);
        for (let k = 1; k <= 3; k++) {
          const u = k / 4;
          p.mv(lerp(QD[0], QD[2], u), lerp(QD[1], QD[3], u));
          p.ln(lerp(QD[6], QD[4], u - 0.25), lerp(QD[7], QD[5], u - 0.25));
        }
        p.stroke(0.6 * a, 1, false, 0);
      } else if (s === "clean") {
        const cx = (QD[0] + QD[4]) / 2;
        const cy = (QD[1] + QD[5]) / 2;
        p.open(false);
        for (let c = 0; c < 4; c++) {
          const x = lerp(QD[c * 2], cx, 0.32);
          const y = lerp(QD[c * 2 + 1], cy, 0.32);
          if (c === 0) p.mv(x, y);
          else p.ln(x, y);
        }
        p.close();
        p.stroke(0.5 * a, 1, false, 0);
      } else if (s === "maint") {
        p.open(false);
        p.mv(QD[0], QD[1]);
        p.ln(QD[4], QD[5]);
        p.mv(QD[2], QD[3]);
        p.ln(QD[6], QD[7]);
        p.stroke(0.5 * a, 1, false, 0);
      }
    }

    // Morning: some of last night's guests are up, their lights back on.
    if (s === "occ" && dawn > 0 && hash(i * 2.9) > 0.3) {
      const w0 = 30.1 + hash(i * 5.3) * 1.5;
      const wake = smooth(seg(hourNow, w0, w0 + 0.3)) * drawn;
      if (wake > 0.01) {
        p.open(true);
        quadPath();
        p.fill(0.15 * wake, true, 0.5 * wake);
      }
    }
  }
}

/** The hotel's name on its roof: lit through the night, off by daylight. */
const SIGN = { x0: -1.0, x1: 0.02, y0: PARAPET + 0.05, y1: PARAPET + 0.2 };
const SIGN_TEXT = HOTEL_NAME.toUpperCase();

function drawSign(f: NightFrame): void {
  if (f.layout === "phone") return;
  const ts = easeOut(seg(f.prog, 0.08, 0.115));
  if (ts <= 0) return;
  const p = PN;
  const { x0, x1, y0, y1 } = SIGN;
  seg3(x0 + 0.14, PARAPET, ZF, x0 + 0.14, y0, ZF, ts, 0.5);
  seg3(x1 - 0.14, PARAPET, ZF, x1 - 0.14, y0, ZF, ts, 0.5);
  quad(x0, lerp(x0, x1, ts), y0, y1, ZF);
  p.open(true);
  quadPath();
  const lit = 1 - dawn;
  p.stroke((0.5 + 0.3 * lit) * ts, 1.1, false, 0.35 + 0.4 * lit);
  const la = smooth(seg(f.prog, 0.1, 0.125));
  if (la > 0) {
    pt((x0 + x1) / 2, (y0 + y1) / 2, ZF, P);
    p.label(SIGN_TEXT, P[0], P[1], (0.62 + 0.36 * lit) * la, { align: "c", size: 9, hot: lit > 0.5 });
  }
}

/** A point on the quadratic Bézier a → b → c. */
const bez = (u: number, a: number, b: number, c: number) => (1 - u) * (1 - u) * a + 2 * (1 - u) * u * b + u * u * c;

/** A charge's packet: from a window, arcing over to its ledger line. */
function packet(fromRoom: number, tx: number, ty: number, k: number, hot: boolean): void {
  if (k <= 0 || k >= 1) return;
  win(fromRoom, WB);
  pt((WB[0] + WB[1]) / 2, (WB[2] + WB[3]) / 2, ZF, P);
  const sx = P[0];
  const sy = P[1];
  const cx = (sx + tx) / 2;
  const cy = Math.min(sy, ty) - 40 - Math.abs(tx - sx) * 0.18;
  const e = easeInOut(k);
  const q = bez;
  const p = PN;
  // A short trail behind the head.
  p.open(true);
  for (let j = 0; j <= 6; j++) {
    const u = Math.max(0, e - 0.12 + (0.12 * j) / 6);
    const x = q(u, sx, cx, tx);
    const y = q(u, sy, cy, ty);
    if (j === 0) p.mv(x, y);
    else p.ln(x, y);
  }
  p.stroke(0.7, 1.2, hot, 0.8);
  p.dot(q(e, sx, cx, tx), q(e, sy, cy, ty), 2, 1, true);
}

/* ─── The folio ledger ─── */

function ledgerRows(): number {
  return Math.max(3, Math.floor((L.ly1 - L.ly0 - 30) / L.row));
}

/** Rows posted by `prog`, as a continuous count, so the paper feeds smoothly. */
function postedCount(prog: number): number {
  let c = 0;
  for (const e of ENTRIES) c += smooth(seg(prog, e.at - 0.004, e.at + 0.004));
  return c;
}

function drawLedger(f: NightFrame): void {
  const p = PN;
  const prog = f.prog;
  const { lx0, lx1, ly0 } = L;
  const appear = smooth(seg(prog, 0.07, 0.11));
  const filed = smooth(seg(prog, FILE_LEDGER[0], FILE_LEDGER[1]));
  if (appear <= 0 || filed >= 1) return;
  const A = appear * (1 - filed);
  const lift = -36 * filed;

  // Header.
  const hy = ly0 + lift;
  p.label("FOLIO LEDGER", lx0, hy, 0.95 * A, { hot: true, size: 9 });
  if (!L.strip) p.label("AUTO-POST", lx1, hy, 0.55 * A, { align: "r", size: 9 });
  p.line(lx0, hy + 11, lx0 + (lx1 - lx0) * appear, hy + 11, 0.55 * A, 1, false, 0.3);

  const rows = L.strip ? 3 : ledgerRows();
  const count = postedCount(prog);
  const scroll = Math.max(0, count - rows) * L.row;
  const top = hy + 26;
  const bottomY = top + rows * L.row;

  for (let i = 0; i < ENTRIES.length; i++) {
    const e = ENTRIES[i];
    const k = smooth(seg(prog, e.at - 0.004, e.at + 0.004));
    if (k <= 0) break;
    const y = top + i * L.row - scroll;
    if (y < top - L.row * 0.6 || y > bottomY + 2) continue;
    // Rows feeding off the top fade as they go.
    const edgeA = clamp01((y - (top - L.row * 0.6)) / (L.row * 0.8));
    const fresh = 1 - smooth(seg(prog, e.at + 0.004, e.at + 0.03));
    const a = A * k * edgeA;
    if (e.kind === 3) {
      // The day, ruled off: an accountant's double rule, drawn by the head.
      // Hot while the pen is on it, then two crisp lines in the ink.
      const rk = easeInOut(seg(prog, RULE_OFF[0], RULE_OFF[1]));
      const x = lx0 + (lx1 - lx0) * rk;
      const warm = 1 - smooth(seg(prog, RULE_OFF[1], RULE_OFF[1] + 0.03));
      p.line(lx0, y - 2.5, x, y - 2.5, 0.95 * a, 1, warm > 0.5, 0.2 + 0.45 * warm);
      p.line(lx0, y + 1.5, x, y + 1.5, 0.95 * a, 1, warm > 0.5, 0.2 + 0.45 * warm);
      if (rk < 1) p.head(x, y - 0.5, a);
      continue;
    }
    if (e.kind === 2) {
      p.label(e.left, lx0, y, (0.7 + 0.3 * fresh) * a, { hot: fresh > 0.3, size: 9 });
      continue;
    }
    p.label(e.left, lx0, y, (0.62 + 0.38 * fresh) * a, { hot: fresh > 0.4, size: 9 });
    p.label(e.right, lx1, y, (0.5 + 0.5 * fresh) * a, { align: "r", hot: fresh > 0.4, size: 9 });
    // The ledger's own ruling.
    p.line(lx0, y + L.row / 2, lx1, y + L.row / 2, 0.12 * a, 1, false, 0);
    if (fresh > 0.05) p.bloom(lx0 + 2, y, 14, 0.5 * fresh * a);
  }

  // Packets in flight, aimed at their rows.
  for (let i = 0; i < ENTRIES.length; i++) {
    const e = ENTRIES[i];
    if (e.room < 0) continue;
    const span = e.kind === 0 ? 0.022 : 0.016;
    const k = seg(prog, e.at - span, e.at);
    if (k <= 0 || k >= 1) continue;
    const y = top + i * L.row - scroll;
    packet(e.room, lx0 - 6, Math.max(top, Math.min(bottomY, y)), k, e.kind === 1);
  }
}

/* ─── The drafts, and their ink ─── */

/** Ink on a draft: 0 while dashed, 1 once the tap's ink has reached it. */
function inkOf(prog: number, order: number): number {
  const a = INK[0] + order * 0.016;
  return smooth(seg(prog, a, a + 0.022));
}

function chip(text: string, x: number, y: number, a: number, hot: boolean, align: "l" | "r" | "c" = "l"): void {
  PN.label(text, x, y, a, { size: 8, hot, align });
}

const PERIM = new Float32Array(10);

/** Stroke the first `len` px of the rectangle in PERIM; the tip lands in TIP. */
function perimeter(len: number, alpha: number, hot: boolean, glow: number): void {
  const p = PN;
  let left = len;
  p.open(glow > 0);
  p.mv(PERIM[0], PERIM[1]);
  TIP[0] = PERIM[0];
  TIP[1] = PERIM[1];
  for (let s = 0; s < 4 && left > 0; s++) {
    const ax = PERIM[s * 2];
    const ay = PERIM[s * 2 + 1];
    const bx = PERIM[s * 2 + 2];
    const by = PERIM[s * 2 + 3];
    const l2 = Math.hypot(bx - ax, by - ay) || 1;
    const u = Math.min(1, left / l2);
    TIP[0] = ax + (bx - ax) * u;
    TIP[1] = ay + (by - ay) * u;
    p.ln(TIP[0], TIP[1]);
    left -= l2;
  }
  p.stroke(alpha, 1.1, hot, glow);
}

/** Dashed outline that turns solid as `ink` rises, drawn to its first `t`. */
function draftRect(x: number, y: number, w: number, h: number, t: number, ink: number, a: number): void {
  const p = PN;
  if (t <= 0) return;
  PERIM[0] = x;
  PERIM[1] = y;
  PERIM[2] = x + w;
  PERIM[3] = y;
  PERIM[4] = x + w;
  PERIM[5] = y + h;
  PERIM[6] = x;
  PERIM[7] = y + h;
  PERIM[8] = x;
  PERIM[9] = y;
  const len = 2 * (w + h) * clamp01(t);
  if (ink < 1) {
    p.dash([4, 4]);
    perimeter(len, 0.75 * a * (1 - ink), false, 0);
    p.dash(null);
  }
  if (ink > 0) perimeter(len, 0.95 * a * ink, true, 0.9);
  if (t < 1) p.head(TIP[0], TIP[1], 0.85 * a);
}

function bubblePath(x: number, y: number, w: number, h: number): void {
  const p = PN;
  p.mv(x + 4, y);
  p.ln(x + w - 4, y);
  p.ln(x + w, y + 4);
  p.ln(x + w, y + h - 4);
  p.ln(x + w - 4, y + h);
  p.ln(x + 10, y + h);
  p.ln(x + 4, y + h + 5);
  p.ln(x + 5, y + h);
  p.ln(x + 4, y + h);
  p.ln(x, y + h - 4);
  p.ln(x, y + 4);
  p.close();
}

/** A speech bubble: a rounded box with a tail at its lower left, dashed while it is a draft. */
function bubble(x: number, y: number, w: number, h: number, ink: number, a: number, t: number): void {
  const p = PN;
  if (t <= 0) return;
  const tt = clamp01(t);
  if (ink < 1) {
    p.dash([3, 3]);
    p.open(false);
    bubblePath(x, y, w, h);
    p.stroke(0.72 * a * (1 - ink) * tt, 1, false, 0);
    p.dash(null);
  }
  if (ink > 0) {
    p.open(true);
    bubblePath(x, y, w, h);
    p.stroke(0.95 * a * ink, 1.1, true, 0.8);
    p.open(false);
    bubblePath(x, y, w, h);
    p.fill(0.1 * a * ink, true);
  }
  // Two lines of message, drawn as rules.
  p.line(x + 6, y + h * 0.38, x + w * (0.4 + 0.4 * tt), y + h * 0.38, 0.4 * a * tt, 1, ink > 0.5, 0);
  p.line(x + 6, y + h * 0.66, x + w * (0.3 + 0.25 * tt), y + h * 0.66, 0.3 * a * tt, 1, ink > 0.5, 0);
}

function drawDrafts(f: NightFrame): void {
  const p = PN;
  const prog = f.prog;
  const { rcx, rcy, R } = L;
  const compact = f.layout === "phone";
  const replay = f.poke < 1.2 && prog > DRAFT_REPLIES[0] + 0.02 ? Math.sin(Math.PI * clamp01(f.poke / 1.2)) : 0;

  /* The sky over the roof is shared: the replies on the west, the rate tag
     on the east. The tag's place comes from the roof, so it is settled
     first, and on a smaller dial the replies (drawn a little smaller) move
     west to keep clear of it rather than run under it. */
  pt(HW * 0.72, PARAPET, ZF, P);
  const ax = P[0];
  const ay = P[1];
  const tw = 138;
  const tagX = Math.min(ax - tw * 0.35, rcx + R * 0.74 - tw);
  const sk = compact ? 1 : Math.max(0.78, Math.min(1, R / 205));

  /* Replies: six pre-arrival check-ins rising from the front desk into the
     night on the left, then sent. */
  const tr = seg(prog, DRAFT_REPLIES[0], DRAFT_REPLIES[1]);
  if (tr > 0) {
    const ink = inkOf(prog, 2);
    const bw = compact ? 24 : 30 * sk;
    const bh = compact ? 15 : 17 * sk;
    const gx = compact ? 6 : 8 * sk;
    const gyy = compact ? 9 : 10 * sk;
    const blockW = 3 * bw + 2 * gx;
    const cx0 = compact ? rcx - R * 0.6 : Math.min(rcx - R * 0.55, tagX - 16 - blockW);
    const cy0 = rcy - R * (compact ? 0.7 : 0.8);
    ANCH[4] = cx0 + (3 * bw + 2 * gx) / 2;
    ANCH[5] = cy0 + bh + gyy / 2;
    pt(0, 0.14, ZF + 0.1, P); // the front desk
    const dx = P[0];
    const dy = P[1];
    for (let b = 0; b < 6; b++) {
      const col = b % 3;
      const rowi = Math.floor(b / 3);
      const tx = cx0 + col * (bw + gx);
      const ty = cy0 + rowi * (bh + gyy);
      const k = easeOut(seg(tr, b * 0.09, b * 0.09 + 0.45));
      if (k <= 0) continue;
      // Rise from the desk; once sent, drift a little further out.
      const sent = smooth(seg(ink, 0.2, 1));
      const x = lerp(dx - bw / 2, tx, k) - 10 * sent;
      const y = lerp(dy, ty, k) - 6 * sent;
      if (k < 1) {
        p.line(dx, dy, x + bw / 2, y + bh, 0.18 * (1 - k), 1, false, 0);
      }
      bubble(x, y, bw, bh, Math.max(ink, replay), 1, k);
      if (ink > 0.02 && ink < 1 && b === 4) p.bloom(x + bw / 2, y, 70, 0.4 * Math.sin(Math.PI * ink));
    }
    const la = smooth(seg(tr, 0.5, 0.9));
    if (la > 0) {
      const lx = cx0;
      const ly = cy0 + 2 * (bh + gyy) + 6;
      // Short, so it stays clear of the rate tag across the sky.
      p.label("PRE-ARRIVAL · 6", lx, ly, 0.9 * la, { size: 8, hot: ink > 0.5 });
      chip(ink > 0.5 ? "WHATSAPP · SENT" : "WHATSAPP · DRAFT", lx, ly + 12, 0.8 * la, ink > 0.5);
    }
  }

  /* The rate: Saturday's, raised on demand. And the channels it would sync
     to, which stay a drawing: they come after launch. */
  const tt = seg(prog, DRAFT_RATE[0], DRAFT_RATE[1]);
  if (tt > 0 && !compact) {
    const ink = inkOf(prog, 1);
    const w = tw;
    const h = 50;
    const x = tagX;
    const y = ay - h - 26;
    // Leader from the roof.
    const lk = easeOut(seg(tt, 0, 0.3));
    p.dash([3, 3]);
    p.line(ax, ay - 4, ax, lerp(ay - 4, y + h, lk), 0.5 * (1 - ink), 1, false, 0);
    p.dash(null);
    if (ink > 0) p.line(ax, ay - 4, ax, y + h, 0.8 * ink, 1, true, 0.6);
    p.dot(ax, ay - 4, 1.8, lk, true);
    ANCH[2] = x + w / 2;
    ANCH[3] = y + h / 2;
    draftRect(x, y, w, h, easeOut(seg(tt, 0.2, 0.75)), Math.max(ink, replay), 1);
    const ta = smooth(seg(tt, 0.55, 0.9));
    p.label("SAT RATE", x + 8, y + 12, 0.7 * ta, { size: 8 });
    p.label("₹4,250 → ₹4,900", x + 8, y + 26, 0.95 * ta, { size: 10, hot: ink > 0.5 });
    p.label("DEMAND +18%", x + 8, y + 39, 0.6 * ta, { size: 8 });
    chip(ink > 0.5 ? "APPROVED" : "DRAFT", x + w - 6, y + 12, 0.85 * ta, ink > 0.5, "r");
    if (ink > 0.02 && ink < 1) p.bloom(x + w / 2, y + h / 2, 70, 0.45 * Math.sin(Math.PI * ink));

    // Channels: a dashed panel on the tag, the part not built yet. It never
    // inks: the copy says channel sync comes after launch.
    const ck = easeOut(seg(tt, 0.55, 1));
    if (ck > 0) {
      const ph = 17;
      p.dash([2, 3]);
      p.rect(x, y - ph - 3, w * ck, ph, 0.5, 1, false, 0);
      p.dash(null);
      if (ck >= 1) p.label("OTA · AFTER LAUNCH", x + 7, y - ph / 2 - 3, 0.62, { size: 8 });
    }
  }

  /* Housekeeping: rooms 301–303 first, for their 2pm arrivals. */
  const th = seg(prog, DRAFT_ROOMS[0], DRAFT_ROOMS[1]);
  if (th > 0) {
    const ink = inkOf(prog, 0);
    win(16, WB);
    const x0w = WB[0] - 0.03;
    win(18, WB);
    const x1w = WB[1] + 0.03;
    quad(x0w, x1w, WB[2] - 0.035, WB[3] + 0.035, ZF + 0.01);
    const minx = Math.min(QD[0], QD[6]);
    const maxx = Math.max(QD[2], QD[4]);
    const miny = Math.min(QD[5], QD[7]);
    const maxy = Math.max(QD[1], QD[3]);
    ANCH[0] = (minx + maxx) / 2;
    ANCH[1] = (miny + maxy) / 2;
    draftRect(minx, miny, maxx - minx, maxy - miny, easeOut(seg(th, 0, 0.6)), Math.max(ink, replay), 1);
    if (ink > 0.02 && ink < 1) p.bloom((minx + maxx) / 2, (miny + maxy) / 2, 60, 0.45 * Math.sin(Math.PI * ink));
    const la = smooth(seg(th, 0.45, 0.9));
    if (la > 0) {
      const lx = minx - 12;
      const ly = (miny + maxy) / 2;
      if (!compact) p.line(minx, ly, lx + 4, ly, 0.45 * la, 1, false, 0);
      if (compact) {
        // A phone has no margin beside the hotel: above the bracket instead.
        p.label("301–303 FIRST", minx, miny - 9, 0.9 * la, { size: 8, hot: ink > 0.5 });
      } else {
        p.label("301–303", lx, ly - 13, 0.95 * la, { size: 9, align: "r", hot: ink > 0.5 });
        p.label("2PM ARRIVALS", lx, ly, 0.8 * la, { size: 8, align: "r" });
        chip(ink > 0.5 ? "HOUSEKEEPING · RUNNING" : "HOUSEKEEPING · DRAFT", lx, ly + 13, 0.75 * la, ink > 0.5, "r");
      }
    }
  }
}

/* ─── The briefing ─── */

function drawReceipt(f: NightFrame): void {
  BTN[2] = 0;
  const p = PN;
  const prog = f.prog;
  const k = seg(prog, PRINT[0], PRINT[1]);
  if (k <= 0) return;
  const { lx0, lx1, ly0 } = L;
  const pad = L.strip ? 8 : 12;
  const rh = L.strip ? 15 : 17;
  // The whole card where it fits; on a short screen, the card cut down.
  const room = L.floor - (ly0 - 14) - 28;
  const rows = L.strip ? RECEIPT_SHORT : RECEIPT.length * rh <= room ? RECEIPT : RECEIPT_MID;
  const x0 = lx0 - pad;
  const x1 = lx1 + pad;
  const y0 = ly0 - 14;
  const n = rows.length;
  const shown = k * n;
  const head = Math.min(n, Math.floor(shown));
  const feedY = y0 + 18 + shown * rh;
  const bottomY = y0 + 18 + n * rh + 10;
  const paperY = Math.min(bottomY, feedY + 6);

  // The paper: its top, and its sides feeding down as it prints.
  p.line(x0, y0, x1, y0, 0.8, 1.1, false, 0.5);
  p.line(x0, y0, x0, paperY, 0.6, 1, false, 0.3);
  p.line(x1, y0, x1, paperY, 0.6, 1, false, 0.3);
  for (let i = 0; i < head + 1 && i < n; i++) {
    const r = rows[i];
    const rk = clamp01(shown - i);
    if (rk <= 0) break;
    const y = y0 + 18 + i * rh;
    const a = smooth(rk);
    if (r.kind === "head") {
      p.label(r.text, lx0, y, 0.98 * a, { hot: true, size: 9 });
      p.line(lx0, y + 9, lx0 + (lx1 - lx0) * a, y + 9, 0.4 * a, 1, false, 0);
    } else if (r.kind === "label") {
      p.label(r.text, lx0, y, 0.6 * a, { size: 8 });
    } else if (r.kind === "need") {
      p.label(r.text, lx0, y, 0.95 * a, { size: 8, hot: true });
    } else if (r.kind === "line") {
      p.label(r.text, lx0, y, 0.88 * a, { size: 9 });
    } else if (r.kind === "buttons") {
      const w1 = p.measure("REASSIGN", 8) + 18;
      const w2 = p.measure("ASK CLAVIS", 8) + 18;
      p.rect(lx0, y - 9, w1, 18, 0.9 * a, 1.1, true, 0.6);
      p.label("REASSIGN", lx0 + 9, y, 0.95 * a, { size: 8, hot: true });
      p.rect(lx0 + w1 + 8, y - 9, w2, 18, 0.5 * a, 1, false, 0);
      p.label("ASK CLAVIS", lx0 + w1 + 17, y, 0.6 * a, { size: 8 });
      BTN[0] = lx0 + w1 / 2;
      BTN[1] = y;
      BTN[2] = 1;
    }
  }
  if (k < 1) p.head(lx0 + (lx1 - lx0) * (shown % 1), feedY - rh + 4, 0.9);
  else {
    // Torn off: a perforated edge.
    p.dash([2, 3]);
    p.line(x0, bottomY, x1, bottomY, 0.6, 1, false, 0);
    p.dash(null);
  }

  // From the 08:00 mark on the ring to the head of the briefing.
  const la = easeOut(seg(prog, PRINT[0] - 0.005, PRINT[0] + 0.025));
  if (la > 0 && !L.strip) {
    const a = hourAngle(32);
    const mx = L.rcx + Math.cos(a) * L.R + 8;
    const my = L.rcy + Math.sin(a) * L.R;
    const ex = x0 - 4;
    const ey = y0 + 18;
    // Out from the mark, then up and across to the paper.
    const midx = lerp(mx, ex, 0.45);
    p.open(false);
    p.mv(mx, my);
    p.ln(lerp(mx, midx, clamp01(la * 2)), my);
    if (la > 0.5) {
      const u = (la - 0.5) * 2;
      p.ln(lerp(midx, ex, u), lerp(my, ey, u));
    }
    p.stroke(0.5, 1, false, 0.3);
  }
}

/** The one tap: a registration mark on the briefing's button, and the ink it sends out. */
function drawTap(f: NightFrame): void {
  if (!BTN[2]) return;
  const bx = BTN[0];
  const by = BTN[1];
  const p = PN;
  const prog = f.prog;
  const q = seg(prog, TAP - 0.004, TAP + 0.02);
  if (q > 0 && q < 1) {
    for (let r = 0; r < 3; r++) {
      const qq = q - r * 0.15;
      if (qq <= 0) continue;
      p.circle(bx, by, 4 + 34 * easeOut(qq), (1 - qq) * 0.9, 1.2, true, 1);
    }
    p.bloom(bx, by, 30, (1 - q) * 0.9);
  }
  const la = smooth(seg(prog, TAP, TAP + 0.012)) * (1 - smooth(seg(prog, 0.995, 1.2)));
  if (la > 0) p.label("ONE TAP", bx, by + 20, 0.9 * la, { align: "c", size: 8, hot: true });
}

/* ─── X-ray: the drawing's construction ─── */

function drawXray(): void {
  const p = PN;
  const { rcx, rcy, R } = L;
  // The hotel's height, dimensioned on its west side, with its plan.
  pt(-HW - 0.12, 0, ZF, P);
  pt(-HW - 0.12, LV[4], ZF, Q);
  p.line(P[0] - 14, P[1], Q[0] - 14, Q[1], 0.6, 1, false, 0);
  p.line(P[0] - 19, P[1], P[0] - 9, P[1], 0.6, 1, false, 0);
  p.line(Q[0] - 19, Q[1], Q[0] - 9, Q[1], 0.6, 1, false, 0);
  const my = (P[1] + Q[1]) / 2;
  p.label("G + 3", P[0] - 22, my - 7, 0.9, { align: "r", size: 9, hot: true });
  p.label("8 BAYS · 24 ROOMS", P[0] - 22, my + 7, 0.75, { align: "r", size: 8 });
  // The dial: its centre, and a leader out to its name, clear of the sky.
  p.line(rcx - 8, rcy, rcx + 8, rcy, 0.6, 1, false, 0);
  p.line(rcx, rcy - 8, rcx, rcy + 8, 0.6, 1, false, 0);
  const a = hourAngle(20.5);
  const ex = rcx + Math.cos(a) * R;
  const ey = rcy + Math.sin(a) * R;
  p.dash([6, 3, 1, 3]);
  p.line(rcx, rcy, ex, ey, 0.4, 1, false, 0);
  p.dash(null);
  p.line(ex, ey, ex - 26, ey - 22, 0.6, 1, false, 0);
  p.line(ex - 26, ey - 22, ex - 40, ey - 22, 0.6, 1, false, 0);
  p.label("DIAL · 24 H · 00 AT TOP", ex - 44, ey - 22, 0.9, { align: "r", size: 9, hot: true });
  // The ledger's column.
  if (!L.strip) {
    p.dash([3, 3]);
    p.rect(L.lx0 - 8, L.ly0 - 18, L.lx1 - L.lx0 + 16, L.ly1 - L.ly0 + 26, 0.4, 1, false, 0);
    p.dash(null);
  }
}

/* ─── Figure block ─── */

const READOUT = ["BACK OFFICE", "NIGHT AUDIT · 01:00", "FRONT OFFICE", "BRIEFING · 08:00"];

function drawFigure(f: NightFrame, a: number): void {
  if (a <= 0 || !f.figure) return;
  const p = PN;
  const y = f.top + 8;
  const x1 = f.edge;
  p.label("FIG. 02", x1, y, a, { hot: true, align: "r" });
  p.label("THE NIGHT SHIFT · ILLUSTRATIVE", x1, y + 16, a * 0.75, { align: "r" });
  const ry = y + 37;
  const x0 = x1 - 132;
  p.open(false);
  p.mv(x0, ry);
  p.ln(x1, ry);
  for (const c of [0, ...CUTS, 1]) {
    const tx = x0 + (x1 - x0) * c;
    const th = c === 0 || c === 1 ? 4 : 2.5;
    p.mv(tx, ry - th);
    p.ln(tx, ry + th);
  }
  p.stroke(0.3 * a, 1, false, 0);
  // The two named moments on the rule.
  for (const m of [AT_AUDIT, AT_BRIEFING]) {
    const tx = x0 + (x1 - x0) * m;
    p.open(false);
    p.mv(tx, ry - 4);
    p.ln(tx + 4, ry);
    p.ln(tx, ry + 4);
    p.ln(tx - 4, ry);
    p.close();
    p.stroke(0.55 * a, 1, f.prog >= m, 0);
  }
  const b = f.prog;
  if (b > 0) {
    p.line(x0, ry, x0 + (x1 - x0) * b, ry, 0.9 * a, 1, true, 0.55);
    if (b < 1) p.dot(x0 + (x1 - x0) * b, ry, 1.7, a, true);
  }
  const done = b >= 0.995;
  p.label(done ? "PLOT · COMPLETE" : READOUT[chapterAt(b)], x1, ry + 13, a * (done ? 0.9 : 0.75), { align: "r", size: 9, hot: done });
}

/* ─── Layout ─── */

function layout(f: NightFrame): void {
  const W = f.x1 - f.x0;
  // A band layout can hold the ledger column beside the copy, above the
  // band, when that column is wide enough; the dial then has the band's
  // whole width to itself.
  const column = f.layout === "band" && f.x1 - f.colX >= 170 && f.y0 - f.top > 200;
  if (f.layout === "phone") {
    L.strip = true;
    L.row = 15;
    const R = Math.min(W * 0.4, (f.y1 - f.y0) * 0.3);
    L.R = R;
    L.rcx = (f.x0 + f.x1) / 2;
    L.rcy = f.y0 + 26 + R;
    L.gy = L.rcy + 0.74 * R;
    L.lx0 = f.x0 + 14;
    L.lx1 = f.x1 - 14;
    L.ly0 = L.rcy + R + 30;
    L.ly1 = f.y1 - 6;
    L.floor = f.y1;
  } else if (column) {
    L.strip = false;
    L.row = 19;
    const LW = Math.min(228, f.x1 - f.colX);
    L.lx0 = f.x1 - LW;
    L.lx1 = f.x1;
    L.ly0 = f.top + (f.figure ? 84 : 20);
    L.ly1 = f.y0 - 18;
    L.floor = f.y0 - 6;
    const hAvail = f.bottom - f.y0 - 64;
    const R = Math.max(80, Math.min(W * 0.42, (hAvail + 6) / 1.74));
    L.R = R;
    L.rcx = (f.x0 + f.x1) / 2 + 10;
    L.rcy = f.y0 + 34 + R;
    L.gy = L.rcy + 0.74 * R;
  } else {
    L.strip = false;
    L.row = 19;
    const LW = Math.max(190, Math.min(228, W * 0.25));
    const gap = 70;
    const ax0 = f.x0;
    const ax1 = f.x1 - LW - gap;
    const hAvail = f.bottom - f.y0 - 64;
    const R = Math.max(80, Math.min((ax1 - ax0) * 0.45, (hAvail + 6) / 1.74));
    L.R = R;
    L.rcx = (ax0 + ax1) / 2 + 10;
    L.rcy = f.y0 + 34 + R;
    L.gy = L.rcy + 0.74 * R;
    L.lx0 = f.x1 - LW;
    L.lx1 = f.x1;
    L.ly0 = f.top + (f.figure ? 84 : 20);
    L.ly1 = Math.min(f.bottom - 8, L.gy + 40);
    L.floor = f.bottom;
  }
  // The hotel: about 1.6 R wide, standing on the ground line in front of
  // the ring, which it breaks.
  L.s = (1.55 * L.R) / 2.46;
}

/** The scan's ring, just proud of the walls. */
const SCAN_RING = [[-HW - 0.06, ZF + 0.06], [HW + 0.06, ZF + 0.06], [HW + 0.06, -ZF - 0.06], [-HW - 0.06, -ZF - 0.06]] as const;

/* ─── The frame ─── */

const REST_DIST = 6.5;

/** Draws one frame. Returns true while a tap is still playing out. */
export function drawNight(f: NightFrame): boolean {
  const { p, view, prog, t } = f;
  V = view;
  PN = p;
  layout(f);

  hourNow = hourAt(prog);
  dusk = duskAt(prog);
  dawn = dawnAt(prog);

  // Camera: starts close and pulls back as the hotel is drafted; leans in a
  // little while the audit runs; turns a little through the night; leans
  // after a fine pointer.
  const pull = smooth(seg(prog, 0, 0.13));
  const push = Math.sin(Math.PI * seg(prog, 0.285, 0.5));
  const dist = lerp(REST_DIST * 0.72, REST_DIST, pull) * (1 - 0.05 * push);
  const yaw = -0.31 + 0.13 * prog + 0.02 * Math.sin(t * 0.13) + f.px * 0.05;
  const pitch = 0.17 + 0.012 * Math.sin(t * 0.11 + 1) + f.py * 0.025;
  view.set(yaw, pitch, dist, L.s * REST_DIST, L.rcx, L.gy);
  view.radius = 1.4;
  buildHull();

  const hour = hourNow;

  // Which room is under a fine pointer.
  let hover = -1;
  if (f.mx === f.mx && f.layout !== "phone" && prog > BUILD[1] && inHull(f.mx, f.my, 0)) {
    // The whole room, wall to wall and slab to slab, not just its pane.
    for (let i = 0; i < ROOM_STATUS.length; i++) {
      const fl = Math.floor(i / BAYS) + 1;
      const bay = i % BAYS;
      quad(-HW + bay * BAY, -HW + (bay + 1) * BAY, LV[fl], LV[fl + 1], ZF);
      if (inQuad(f.mx, f.my)) {
        hover = i;
        break;
      }
    }
  }

  drawSky(smooth(seg(prog, 0.01, 0.09)));
  drawGround(easeOut(seg(prog, 0, 0.06)));
  drawRing(f, seg(prog, 0.02, 0.12), hour);
  drawShell(prog);
  drawSign(f);
  drawRooms(f, hover);

  // The in-room QR in 102, as its order goes in.
  const qk = seg(prog, CHARGES[0][2] - 0.03, CHARGES[0][2] + 0.01);
  if (qk > 0 && qk < 1) {
    win(QR_ROOM, WB);
    pt((WB[0] + WB[1]) / 2, (WB[2] + WB[3]) / 2, ZF, P);
    const a = Math.sin(Math.PI * qk);
    for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) {
      if ((r * 3 + c) % 2 === 1) continue;
      p.rect(P[0] - 6 + c * 4, P[1] - 6 + r * 4, 3, 3, 0.9 * a, 1, true, 0.4);
    }
    if (f.layout !== "phone") {
      p.line(P[0] + 9, P[1] - 9, P[0] + 26, P[1] - 30, 0.5 * a, 1, false, 0);
      p.label("IN-ROOM QR", P[0] + 30, P[1] - 32, a, { size: 9, hot: true });
    }
  }

  // The audit's scan: a band of light down the building, floor by floor.
  const sk = seg(prog, SCAN[0], SCAN[1]);
  if (sk > 0 && sk < 1) {
    const y = lerp(LV[4] + 0.05, 0, easeInOut(sk));
    const a = Math.sin(Math.PI * Math.min(1, sk * 1.5)) * (sk < 0.9 ? 1 : (1 - sk) * 10);
    p.open(true);
    for (let i = 0; i <= 4; i++) {
      const c = SCAN_RING[i % 4];
      pt(c[0], y, c[1], P);
      if (i === 0) p.mv(P[0], P[1]);
      else p.ln(P[0], P[1]);
    }
    p.stroke(0.95 * a, 1.6, true, 1.2);
    pt(-HW, y, ZF, P);
    pt(HW, y, ZF, Q);
    p.bloom((P[0] + Q[0]) / 2, (P[1] + Q[1]) / 2, (Q[0] - P[0]) * 0.55, 0.22 * a);
    if (f.layout !== "phone") {
      // West of the building: the dial's 06 is on the east.
      pt(-HW - 0.06, y, ZF + 0.06, P);
      p.label("NIGHT AUDIT", P[0] - 12, P[1], 0.9 * a, { size: 9, hot: true, align: "r" });
    }
  }

  drawLedger(f);
  drawDrafts(f);
  drawReceipt(f);
  drawTap(f);

  // The ink, carried from the tap to each draft.
  if (BTN[2]) {
    const bx = BTN[0];
    const by = BTN[1];
    const targets = 3;
    for (let k = 0; k < targets; k++) {
      // A phone draws no rate tag.
      if (k === 1 && f.layout === "phone") continue;
      const a0 = INK[0] + k * 0.016 - 0.014;
      const q = seg(prog, a0, a0 + 0.02);
      if (q <= 0 || q >= 1) continue;
      const tx = ANCH[k * 2];
      const ty = ANCH[k * 2 + 1];
      const e = easeInOut(q);
      const cx = (bx + tx) / 2;
      const cy = Math.min(by, ty) - 50;
      const x = (1 - e) * (1 - e) * bx + 2 * (1 - e) * e * cx + e * e * tx;
      const y = (1 - e) * (1 - e) * by + 2 * (1 - e) * e * cy + e * e * ty;
      p.dot(x, y, 2.4, 1, true);
      p.bloom(x, y, 18, 0.7);
    }
  }

  // Hovered room: its number and its state at this hour.
  if (hover >= 0) {
    win(hover, WB);
    pt(WB[1], WB[3], ZF, P);
    const settled = prog >= scannedAt(hover) ? 1 : 0;
    p.line(P[0] + 2, P[1] - 2, P[0] + 16, P[1] - 18, 0.7, 1, true, 0.4);
    p.label(RM_STATE[hover][settled], P[0] + 20, P[1] - 20, 1, { size: 9, hot: true });
  }

  // A tap anywhere on the scene: a registration ripple where it landed.
  if (f.poke < 1.1 && f.pokeX === f.pokeX) {
    const q = f.poke / 1.1;
    for (let r = 0; r < 2; r++) {
      const qq = q - r * 0.18;
      if (qq <= 0) continue;
      p.circle(f.pokeX, f.pokeY, 5 + 46 * easeOut(qq), (1 - qq) * 0.75, 1.1, true, 0.8);
    }
  }

  if (f.xray) drawXray();
  drawFigure(f, smooth(seg(prog, 0, 0.06)));

  return f.poke < 1.25;
}
