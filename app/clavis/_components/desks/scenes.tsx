/* The screens of 01 What it runs, as the visitor works them (desks/DeskScreen.tsx).

   Nothing plays by itself (the owner's call, 2026-11-15: "this scroll looks
   like a video, it has to feel when people move with the cursor"). Each
   screen waits on a step: what to press glows, and the visitor's own press
   does it. The app then answers the press, in a few beats that move the camera
   and step a phase, and the layers below show what that phase has changed.
   Every change is one the app makes itself, made where it would show:

   - 2002 is the capture's one room ready. The desk checks a walk-in into it
     (the specimen passport, FORM_FIELDS), and the check-in makes it occupied,
     never a key card: Clavis has no lock integration.
   - 2010 is the one room being cleaned. The floor app marks it clean, and the
     board shows it once the desk presses the board's own reload: nothing on a
     Clavis screen changes by itself.
   - The desk puts 2002's order in from the Rooms panel (which posts the charge
     to the folio itself). The kitchen screen polls every 5 s and chimes; here
     the visitor presses its own refresh. (No WhatsApp on /clavis for now: the
     owner, 2026-11-19.)
   - The accountant opens Room service sales, where that order is posted, its
     GST split. The figures are invented, as are the guests' names.

   Pieces of the capture (the occupied tile, the ticket, a digit) are cut from
   its own bitmap, so they match it to the pixel. Numbers that had to change
   are drawn into the capture at its own resolution, in the app's own face
   (Inter) over a patch of the ground they sit on: set as page text, a figure
   is laid out at the screen's resting size (5 to 7 px) and its rounding shows
   once the camera is in, a few pixels off its line. */

import type { CSSProperties, ReactNode } from "react";

import { FORM_FIELDS, MRZ } from "../parts";
import { assistant } from "./assistant";
import { at, box, u, type Rect } from "./camera";

export type Pt = readonly [number, number];

/** What the visitor reads when a step ends: the result, named. */
export type Note = { label: string; text: string };

/** One beat of the app answering a press, timed from the press. */
export type Beat = {
  at: number;
  phase?: number;
  /** The camera's framing; null is the whole screen. */
  cam?: Rect | null;
  /** How long the camera takes (1100 ms when a beat moves it). */
  ms?: number;
  note?: Note | null;
  /** What the line under the screen says while the app is busy. */
  say?: string;
};

/** Where an act is pressed: a box on the capture, in its pixels, or a place on the phone beside it, in the phone's
 *  own units (cqw for its width, % for its height). */
export type Hit = { r: Rect; round?: number } | { phone: CSSProperties };

/** Something the visitor can press: its name (the cursor's label and the button's), the step it leads to, and how
 *  the app answers it. */
export type Act = { hit: Hit; label: string; go: string; then: readonly Beat[] };

/** A step waits for the visitor: `say` is the line under the screen, `acts` what glows. No acts is an end. */
export type Step = { say: string; acts: readonly Act[] };

/** What pointing at a tick shows: a framing, gold outlines, and the phone brought forward or put away. */
export type Tick = { cam: Rect | null; rings?: readonly Rect[]; device?: "focus" | "hide" };

export type Show = { phase: number; focus: number | null };

/** A piece cut from the capture's own bitmap and laid at `to`. */
export type Crop = { from: Rect; to: Pt; on: (s: Show) => boolean; spin?: number };

/** A figure the moment changes: drawn over `patch` (filled with `bg`), `text` on the baseline `base` at `x`
 *  (its left edge, or its middle when centred), all in capture pixels, as measured on the capture. */
export type Figure = { patch: Rect; bg: string; text: string; x: number; base: number; f: number; weight?: number; centre?: boolean; color: string; on: (s: Show) => boolean };

export type Scene = {
  /** The visitor's way through it, from "start". */
  steps: Readonly<Record<string, Step>>;
  /** Where the camera rests before anything is pressed; none is the whole screen. */
  rest?: Rect;
  /** One per point in the copy, in order; null where the screen has nothing to show for it. */
  ticks: readonly (Tick | null)[];
  crops?: readonly Crop[];
  figures?: readonly Figure[];
  /** Drawn on the capture, inside the camera. */
  Layer?: (p: Show) => ReactNode;
  /** Drawn on the window, outside the camera: the app's own chrome that sits over the page. */
  Chrome?: (p: Show) => ReactNode;
  Device?: (p: Show) => ReactNode;
  /** Under the screen: what is drawn over it. */
  caption?: string;
};

/* ── Placing things ─────────────────────────────────────────── */

const on = (b: boolean) => b || undefined;

const Pulse = ({ show, r, radius }: { show: boolean; r: Rect; radius: number }) => <i className="dk-pulse" data-on={on(show)} style={{ ...box(r.x, r.y, r.w, r.h), borderRadius: u(radius) }} />;

const StatusBar = ({ dark }: { dark?: boolean }) => (
  <div className="dk-ph-bar" data-dark={on(!!dark)}>
    <b>9:41</b>
    <i />
  </div>
);

/* ── 1 · Front desk: a walk-in into 2002 ─────────────────────── */

const DESK: Rect = { x: 560, y: 470, w: 720, h: 560 };

function Passport({ show }: { show: boolean }) {
  return (
    <div className="dk-pp" data-on={on(show)} style={at(36, 100, 150, 100)}>
      <b>Passport · Utopia</b>
      <i className="dk-pp-photo" />
      <i className="dk-pp-l" style={{ top: "34%", width: "46%" }} />
      <i className="dk-pp-l" style={{ top: "46%", width: "38%" }} />
      <i className="dk-pp-l" style={{ top: "58%", width: "42%" }} />
      <span className="dk-pp-mrz">
        {MRZ[0].slice(0, 30)}
        <br />
        {MRZ[1].slice(0, 30)}
      </span>
    </div>
  );
}

function CheckIn({ step }: { step: number }) {
  return (
    <>
      <p className="dk-pop-title" style={at(26, 20)}>
        Check in <span>· Room 2002</span>
      </p>
      <span className="dk-chip" style={at(470, 22, 104, 32)}>
        Walk-in
      </span>
      <i className="dk-rule" style={at(26, 70, 548, 1.5)} />
      <div className="dk-slot" style={at(26, 90, 170, 120)}>
        <span data-on={on(step < 3)}>Scan ID</span>
      </div>
      <Passport show={step >= 3} />
      <i className="dk-beam" data-on={on(step === 3)} style={at(30, 96, 162, 6)} />
      {FORM_FIELDS.map(([label, value], i) => (
        <p key={label} className="dk-field" style={{ ...at(222, 92 + i * 30, 352, 26), ["--i" as string]: i }}>
          <span>{label}</span>
          <b data-on={on(step >= 4)}>{value}</b>
        </p>
      ))}
      <p className="dk-formc" data-on={on(step >= 5)} style={at(26, 258, 548, 26)}>
        ✓ Form C · the passport details, filled
      </p>
      <span className="dk-btn" data-on={on(step >= 6)} style={at(404, 322, 170, 52)}>
        Check in
      </span>
    </>
  );
}

function Search() {
  return (
    <>
      <i className="dk-patch" data-on style={{ ...box(546, 36, 170, 44), background: "#fcfefe" }} />
      <span className="dk-patch dk-txt dk-typed" data-on style={{ ...box(550, 43), fontSize: u(22), color: "#0f172a" }}>
        Kav
      </span>
      <div className="dk-drop" style={box(480, 104, 720, 196)}>
        <p style={at(28, 22)}>
          <b>Kavya Raman</b>
          <span>3 past stays · last in October</span>
        </p>
        <span className="dk-chip" style={at(560, 30, 130, 32)}>
          Returning
        </span>
        <i className="dk-rule" style={at(28, 104, 664, 1.5)} />
        <p style={at(28, 118)}>
          <b>Kavin Sharma</b>
          <span>1 past stay · last in September</span>
        </p>
      </div>
    </>
  );
}

function FrontDesk({ phase, focus }: Show) {
  const done = phase >= 7;
  return (
    <>
      <i className="dk-sel" data-on={on(focus === null && phase >= 1 && phase <= 6)} style={box(695, 504, 58, 94)} />
      <Pulse show={done && focus === null} r={{ x: 693, y: 502, w: 62, h: 98 }} radius={10} />
      <div className="dk-pop" data-on={on(focus === 0 || (focus === null && phase >= 2 && phase <= 6))} style={box(640, 612, 600, 400)}>
        <CheckIn step={focus === 0 ? 5 : phase} />
      </div>
      {focus === 2 && <Search />}
    </>
  );
}

const frontDesk: Scene = {
  steps: {
    start: {
      say: "Press 2002, the one room ready, to check a walk-in in.",
      acts: [{ hit: { r: { x: 695, y: 504, w: 58, h: 94 }, round: 9 }, label: "Check in 2002", go: "scan", then: [{ at: 0, cam: DESK, ms: 1100, phase: 1 }, { at: 300, phase: 2 }] }],
    },
    scan: {
      say: "Press Scan ID: one scan of the guest's passport.",
      acts: [{ hit: { r: { x: 666, y: 702, w: 170, h: 120 }, round: 12 }, label: "Scan the passport", go: "confirm", then: [{ at: 0, phase: 3 }, { at: 900, phase: 4 }, { at: 2000, phase: 5 }] }],
    },
    confirm: {
      say: "Clavis did the typing. Press Check in.",
      acts: [
        {
          hit: { r: { x: 1044, y: 934, w: 170, h: 52 }, round: 12 },
          label: "Check in",
          go: "end",
          then: [
            { at: 0, phase: 6 },
            { at: 260, phase: 7 },
            { at: 600, note: { label: "Room 2002 · Checked in", text: "One scan did the typing. 2002 is occupied, for housekeeping and for the bill." } },
          ],
        },
      ],
    },
    end: { say: "", acts: [] },
  },
  ticks: [
    { cam: { x: 600, y: 480, w: 680, h: 560 } },
    { cam: { x: 600, y: 470, w: 1080, h: 290 }, rings: [{ x: 636, y: 498, w: 1004, h: 214 }] },
    { cam: { x: 470, y: 10, w: 1100, h: 330 }, rings: [{ x: 476, y: 18, w: 1072, h: 80 }] },
  ],
  crops: [
    // 1002 is occupied, in the same column one floor down: its tile is 2002's, checked in.
    { from: { x: 699, y: 617, w: 50, h: 87 }, to: [699, 508], on: (s) => s.phase >= 7 },
  ],
  figures: [
    // The legend after the check-in: Ready 1 → 0, Occupied 2 → 3.
    { patch: { x: 1066, y: 862, w: 16, h: 22 }, bg: "#f9f6f1", text: "0", x: 1073.5, base: 880, f: 18, weight: 700, centre: true, color: "#0b0f19", on: (s) => s.phase >= 7 },
    { patch: { x: 1217, y: 862, w: 16, h: 22 }, bg: "#f8f6f1", text: "3", x: 1225, base: 880, f: 18, weight: 700, centre: true, color: "#0b0f19", on: (s) => s.phase >= 7 },
  ],
  Layer: FrontDesk,
};

/* ── 2 · Housekeeping: 2010 marked clean on the floor app ────── */

const HK: Rect = { x: 780, y: 200, w: 1440, h: 520 };

function Housekeeping({ phase, focus }: Show) {
  const done = phase >= 4;
  return (
    <>
      <Pulse show={done && focus === null} r={{ x: 788, y: 622, w: 192, h: 54 }} radius={27} />
      <Pulse show={done && focus === null} r={{ x: 997, y: 622, w: 158, h: 54 }} radius={27} />
    </>
  );
}

function FloorApp({ phase, focus }: Show) {
  const clean = phase >= 2;
  return (
    <div className="dk-ph dk-floor">
      <StatusBar />
      <p className="dk-fl-head">
        <span className="dk-fl-mark">
          <i />
          Clavis
        </span>
        Floor 2
      </p>
      <div className="dk-fl-room">
        <b>2010</b>
        <span>STD-D</span>
        <em data-clean={on(clean)}>{clean ? "Clean" : "Cleaning"}</em>
      </div>
      <div className="dk-fl-list" data-focus={on(focus === 1)}>
        <p>
          Checklist <span>14 / 14</span>
        </p>
        <i className="dk-fl-bar" />
        {["Bed made", "Bathroom cleaned", "Towels and toiletries", "Minibar checked"].map((t) => (
          <p key={t} className="dk-fl-item">
            ✓ {t}
          </p>
        ))}
      </div>
      <span className="dk-fl-btn" data-clean={on(clean)}>
        {clean ? "Marked clean ✓" : "Mark clean"}
      </span>
      <p className="dk-fl-saved" data-on={on(clean)}>
        Saved
      </p>
    </div>
  );
}

const housekeeping: Scene = {
  steps: {
    start: {
      say: "2010 is done. Press Mark clean on the floor app.",
      acts: [{ hit: { phone: { left: "6cqw", right: "6cqw", top: "80%", height: "8%", borderRadius: "3.4cqw" } }, label: "Mark 2010 clean", go: "reload", then: [{ at: 0, phase: 2 }, { at: 600, cam: HK, ms: 1300 }] }],
    },
    reload: {
      say: "Now press the board's reload, as the front desk would.",
      acts: [
        {
          hit: { r: { x: 2088, y: 263, w: 30, h: 30 }, round: 15 },
          label: "Reload the board",
          go: "end",
          then: [{ at: 0, phase: 3 }, { at: 700, phase: 4 }, { at: 1000, note: { label: "Room 2010 · Clean", text: "Marked on the floor app, and on the board the front desk reads." } }],
        },
      ],
    },
    end: { say: "", acts: [] },
  },
  ticks: [{ cam: null, device: "focus" }, { cam: null, device: "focus" }, { cam: { x: 1940, y: 500, w: 450, h: 500 }, rings: [{ x: 1966, y: 526, w: 400, h: 455 }], device: "hide" }],
  crops: [
    // The board's own reload button, turned once when it is pressed.
    { from: { x: 2088, y: 263, w: 30, h: 30 }, to: [2088, 263], on: (s) => s.phase >= 3, spin: 3 },
  ],
  figures: [
    // The board after its reload: Cleaning 1 → 0, Clean 0 → 1.
    { patch: { x: 834, y: 636, w: 18, h: 26 }, bg: "#e9e7e2", text: "0", x: 843, base: 658, f: 23, weight: 500, centre: true, color: "#111111", on: (s) => s.phase >= 4 },
    { patch: { x: 1044, y: 636, w: 20, h: 26 }, bg: "#e9e7e2", text: "1", x: 1053.5, base: 658, f: 23, weight: 500, centre: true, color: "#111111", on: (s) => s.phase >= 4 },
  ],
  Layer: Housekeeping,
  Device: FloorApp,
};

/* ── 3 · Room service: 2002 calls the desk, the order reaches the kitchen ── */

const LINE: Rect = { x: 440, y: 160, w: 1880, h: 600 };
const TICKET: Rect = { x: 440, y: 440, w: 700, h: 320 };

function Kitchen({ phase, focus }: Show) {
  const landed = phase >= 5;
  return (
    <>
      <Pulse show={landed && focus === null} r={{ x: 460, y: 485, w: 627, h: 245 }} radius={20} />
      {/* The kitchen hears it: the screen's sound, at its speaker. */}
      <i className="dk-chime" data-on={on(landed && focus === null)} style={box(2213, 242, 40, 40)} />
      <i className="dk-chime is-late" data-on={on(landed && focus === null)} style={box(2213, 242, 40, 40)} />
    </>
  );
}

const roomService: Scene = {
  steps: {
    start: {
      say: "2002 called the desk for a Veg fried rice, and the desk put it in from the Rooms panel. Press refresh on the kitchen screen.",
      acts: [
        {
          hit: { r: { x: 2304, y: 247, w: 32, h: 32 }, round: 16 },
          label: "Refresh the kitchen screen",
          go: "end",
          then: [
            { at: 0, phase: 4, cam: LINE, ms: 1200 },
            { at: 700, phase: 5 },
            { at: 1100, cam: TICKET, ms: 1300 },
            { at: 1500, note: { label: "Room 2002 · On the line", text: "Put in at the desk, with the room number. The charge is on the folio by itself." } },
          ],
        },
      ],
    },
    end: { say: "", acts: [] },
  },
  ticks: [
    { cam: null },
    { cam: { x: 450, y: 470, w: 1280, h: 780 }, rings: [{ x: 460, y: 485, w: 627, h: 245 }, { x: 1095, y: 990, w: 629, h: 245 }] },
    { cam: { x: 470, y: 60, w: 1500, h: 240 }, rings: [{ x: 482, y: 112, w: 1462, h: 76 }] },
  ],
  crops: [
    // The screen's own refresh, turning as it is pressed.
    { from: { x: 2304, y: 247, w: 32, h: 32 }, to: [2304, 247], on: (s) => s.phase === 4, spin: 3 },
    // The line's own "Room 2005 · 1× Veg fried rice" ticket, laid first: 2002's order.
    { from: { x: 1736, y: 994, w: 620, h: 238 }, to: [464, 489], on: (s) => s.phase >= 5 },
    // …its room number made 2002 with the chip's own "2".
    { from: { x: 1856, y: 1026, w: 12, h: 20 }, to: [620, 521], on: (s) => s.phase >= 5 },
  ],
  figures: [
    // The ticket's order number, today's.
    { patch: { x: 484, y: 605, w: 252, h: 24 }, bg: "#fbfcfd", text: "ORD-20261114-0004 · KOT #1", x: 487.5, base: 624, f: 17, color: "#3a3430", on: (s) => s.phase >= 5 },
    // 30 → 31 on the line, and in the count beside UNCATEGORISED.
    { patch: { x: 598, y: 275, w: 28, h: 22 }, bg: "#fbfcfd", text: "31", x: 600.5, base: 293, f: 18, color: "#3b3431", on: (s) => s.phase >= 5 },
    { patch: { x: 666, y: 452, w: 24, h: 19 }, bg: "#dedbd5", text: "31", x: 678, base: 467, f: 16, weight: 600, centre: true, color: "#4b4543", on: (s) => s.phase >= 5 },
  ],
  Layer: Kitchen,
};

/* ── 4 · Accounts: the order in Room service sales ────────────── */

const ROW: Rect = { x: 480, y: 470, w: 1420, h: 420 };

const SALES = [
  ["14 Nov", "2002", "Veg fried rice", "₹220.00", "₹5.50", "₹5.50"],
  ["13 Nov", "2005", "Veg fried rice", "₹220.00", "₹5.50", "₹5.50"],
  ["13 Nov", "2010", "Masala dosa", "₹180.00", "₹4.50", "₹4.50"],
  ["12 Nov", "1002", "Masala dosa", "₹180.00", "₹4.50", "₹4.50"],
] as const;
const COLS = [40, 190, 330, 1080, 1260, 1440] as const;

function Sheet({ lit }: { lit: boolean }) {
  return (
    <>
      <p className="dk-sh-back" style={at(40, 30)}>
        ← Reports
      </p>
      <p className="dk-sh-back" style={{ ...at(1400, 30, 420), textAlign: "right" }}>
        01 Nov – 14 Nov 2026
      </p>
      <p className="dk-sh-title" style={at(40, 66)}>
        Room service sales
      </p>
      {["Date", "Room", "Item", "Amount", "CGST", "SGST"].map((h, c) => (
        <span key={h} className="dk-sh-th" style={{ ...at(COLS[c], 150, c >= 3 ? 160 : undefined), textAlign: c >= 3 ? "right" : undefined, marginLeft: c >= 3 ? u(-160) : undefined }}>
          {h}
        </span>
      ))}
      <span className="dk-sh-th" style={at(1520, 150)}>
        Folio
      </span>
      <i className="dk-rule" style={at(24, 186, 1812, 1.5)} />
      <i className="dk-sh-lit" data-on={on(lit)} style={at(24, 196, 1812, 68)} />
      {SALES.map((r, i) => (
        <div key={r[1]} className="dk-sh-row" style={at(0, 214 + i * 76, 1860, 32)}>
          {r.map((v, c) => (
            <span key={c} style={{ ...at(COLS[c], 0, c >= 3 ? 160 : undefined), textAlign: c >= 3 ? "right" : undefined, marginLeft: c >= 3 ? u(-160) : undefined, fontWeight: c === 1 ? 600 : undefined }}>
              {v}
            </span>
          ))}
          <em style={at(1520, -4)}>Posted ✓</em>
        </div>
      ))}
      <i className="dk-rule" style={at(24, 520, 1812, 1.5)} />
      <div className="dk-sh-row is-total" style={at(0, 540, 1860, 32)}>
        <span style={at(40, 0)}>Total</span>
        {["₹800.00", "₹20.00", "₹20.00"].map((v, c) => (
          <span key={c} style={{ ...at(COLS[c + 3], 0, 160), textAlign: "right", marginLeft: u(-160) }}>
            {v}
          </span>
        ))}
      </div>
      <p className="dk-sh-foot" style={at(40, 610)}>
        In the sales register, GSTR-1 and the Tally feed. Nothing re-entered.
      </p>
    </>
  );
}

function Accounts({ phase, focus }: Show) {
  return (
    <>
      <i className="dk-press" data-on={on(focus === null && phase >= 1)} style={box(1417, 933, 922, 63)} />
      <div className="dk-sheet" data-on={on(focus === null && phase >= 2)} style={box(480, 430, 1860, 1010)}>
        <Sheet lit={phase >= 3} />
      </div>
    </>
  );
}

const accounts: Scene = {
  steps: {
    start: {
      say: "Press Room service sales.",
      acts: [{ hit: { r: { x: 1417, y: 933, w: 922, h: 63 }, round: 14 }, label: "Open Room service sales", go: "row", then: [{ at: 0, phase: 1 }, { at: 250, phase: 2 }, { at: 450, cam: ROW, ms: 1300 }] }],
    },
    row: {
      say: "There is 2002's order. Press its line.",
      // The sheet's first line (Sheet: the band at 24, 196 in a sheet at 480, 430).
      acts: [
        {
          hit: { r: { x: 504, y: 626, w: 1812, h: 68 }, round: 12 },
          label: "See 2002's line",
          go: "end",
          then: [{ at: 0, phase: 3 }, { at: 350, note: { label: "Room service sales", text: "2002's order, posted once with its GST split, for the ledger, GSTR-1 and the Tally feed." } }],
        },
      ],
    },
    end: { say: "", acts: [] },
  },
  ticks: [
    { cam: { x: 460, y: 300, w: 1000, h: 180 }, rings: [{ x: 1044, y: 356, w: 206, h: 56 }] },
    { cam: { x: 880, y: 330, w: 1480, h: 340 }, rings: [{ x: 896, y: 356, w: 128, h: 56 }, { x: 1415, y: 581, w: 926, h: 67 }] },
    null,
  ],
  Layer: Accounts,
};

export const SCENES: Readonly<Record<string, Scene>> = { assistant, "front-desk": frontDesk, housekeeping, fnb: roomService, accounts };

// Every act must lead to a step the scene has, or the visitor is left with nothing to press.
if (process.env.NODE_ENV !== "production")
  for (const [key, scene] of Object.entries(SCENES)) {
    console.assert(!!scene.steps.start, `desks: ${key} has no "start" step`);
    for (const [id, step] of Object.entries(scene.steps)) for (const a of step.acts) console.assert(!!scene.steps[a.go], `desks: ${key}'s "${id}" leads to "${a.go}", which it does not have`);
  }
