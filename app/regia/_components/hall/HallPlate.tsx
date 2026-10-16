"use client";

import {
  motion,
  useMotionValueEvent,
  useScroll,
  useTransform,
  type MotionValue,
} from "framer-motion";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";

import { lerp, seg, smooth } from "@/components/services/scene/engine";
import { Plate } from "@/components/Plate";
import { DraftHeadline } from "@/components/schematic/DraftHeadline";
import { scrollToY } from "@/lib/scroll";

import { CHAPTERS, COUNT, DATE, EVENT, RENT, SLOT, rupees } from "./booking";
import { beatsAfter, booksAt, type Books } from "./ledger";
import { camAt, drawHall, primeLabels, type Beats, type Cam, type HallFrame } from "./scene";
import { useHallCanvas, type HostFrame } from "./useHallCanvas";

/**
 * 01 · THE HALL. The page's set piece, on Regia's night: a marriage hall's
 * plan, plotted in copper, and one booking flowing through it as the visitor
 * scrolls (scene.ts draws it; booking.ts holds every figure and its source).
 *
 * Desktop pins it, as the homepage's Services plate pins: the track is
 * COUNT × PANEL_VH tall around a sticky stage, the copy CUTS from chapter to
 * chapter (HOLD / FADE_END, never two titles at once; each title re-plots as
 * its chapter takes over), and the drawing is a
 * pure function of the scroll, so scrolling back un-tells the story. Where
 * the visitor stops, the chapter they are on finishes itself (the settle),
 * and a stop inside a cut glides on to the chapter the scroll was heading
 * for. The ledger strip under the plan is the finished system: the booking's
 * own totals, posted the moment each line lands in the drawing.
 *
 * Below md, and under reduced motion at any width, nothing pins: the five
 * chapters stack, each with its own view of the hall that builds as it
 * scrolls in (or stands complete, under reduced motion).
 */

const HOLD = 0.4;
const FADE_END = 0.5;
/** Scroll per chapter, in viewport heights. */
const PANEL_VH = 68;
/** Still for this long counts as resting. */
const REST_MS = 240;
/** How long a resting visitor waits for a chapter to finish itself. */
const SETTLE_S = 0.7;

/* ─── The books, shared between the scene's loop and the strip ─── */

type Store = { get: () => Books; set: (b: Books) => void; sub: (cb: () => void) => () => void };

function createStore(initial: Books): Store {
  let v = initial;
  const subs = new Set<() => void>();
  return {
    get: () => v,
    set: (b) => {
      if (b.key === v.key) return;
      v = b;
      subs.forEach((cb) => cb());
    },
    sub: (cb) => {
      subs.add(cb);
      return () => subs.delete(cb);
    },
  };
}

const ZERO: Beats = { plot: 0, held: 0, adv: 0, event: 0, bill: 0, books: 0 };

/* ─── The ledger strip: the booking as the app keeps it ─── */

type CellKey = "booking" | "rent" | "total" | "paid" | "pending" | "net";
const CELLS: readonly CellKey[] = ["booking", "rent", "total", "paid", "pending", "net"];

/**
 * What each chapter posts, in the stacked layout on a phone: only the cells
 * it changes, so the figure that moved is the one on screen. The last
 * chapter shows the whole strip, reconciled. On wider stacks every cell
 * shows, in one row.
 */
const FOCUS: readonly (readonly CellKey[] | null)[] = [
  ["booking", "rent", "pending"],
  ["paid", "pending"],
  ["booking"],
  ["total", "pending"],
  null,
];

/** Where a cell sits in the phone's two-column strip: across the top (the
 *  booking), left, right, or not shown. `first` marks the top row. */
function placeCells(focus: readonly CellKey[] | null | undefined) {
  const shown = CELLS.filter((k) => !focus || focus.includes(k));
  const rest = shown.filter((k) => k !== "booking");
  const out = {} as Record<CellKey, { col: "full" | "l" | "r" | "off"; first: boolean }>;
  for (const k of CELLS) {
    if (!shown.includes(k)) out[k] = { col: "off", first: false };
    else if (k === "booking") out[k] = { col: "full", first: true };
    else {
      const i = rest.indexOf(k);
      out[k] = { col: i % 2 === 0 ? "l" : "r", first: !shown.includes("booking") && i < 2 };
    }
  }
  return out;
}

function Cell({
  label,
  value,
  note,
  strong,
  at,
}: {
  label: string;
  value: string;
  note: string;
  strong?: boolean;
  at: { col: string; first: boolean };
}) {
  return (
    <div className="rg-cell" data-strong={strong ? "" : undefined} data-col={at.col} data-first={at.first ? "" : undefined}>
      <div className="rg-cell-label mono-label">{label}</div>
      <div className="rg-cell-value" key={value}>
        {value}
      </div>
      <div className="rg-cell-note">{note}</div>
    </div>
  );
}

export function Strip({
  books,
  className,
  focus,
}: {
  books: Books;
  className?: string;
  /** The stacked layout's phone view: the cells this chapter changes. */
  focus?: readonly CellKey[] | null;
}) {
  const b = books;
  const dash = "—";
  const at = placeCells(focus);
  return (
    <div className={`rg-strip ${className ?? ""}`} data-reconciled={b.reconciled ? "" : undefined}>
      <div className="rg-cell rg-cell-booking" data-col={at.booking.col} data-first={at.booking.first ? "" : undefined}>
        <div className="rg-cell-head">
          <span className="rg-cell-label mono-label">Booking</span>
          {b.held && (
            <span className="rg-status mono-label" data-done={b.completed ? "" : undefined} key={b.completed ? "c" : "u"}>
              {b.completed ? "Completed" : "Upcoming"}
            </span>
          )}
        </div>
        <div className="rg-cell-value" key={b.held ? "held" : "open"}>
          {b.held ? DATE : dash}
        </div>
        <div className="rg-cell-note">{b.held ? `${EVENT} · ${SLOT}` : "Not yet held"}</div>
      </div>
      <Cell at={at.rent} label="Hall rent" value={b.held ? rupees(RENT) : dash} note="On the booking" />
      <Cell
        at={at.total}
        label="Total bill"
        value={b.held ? rupees(b.total) : dash}
        note={b.items > 0 ? `Rent + ${b.items} bill item${b.items > 1 ? "s" : ""}` : "Rent + bill items"}
      />
      <Cell
        at={at.paid}
        label="Total paid"
        value={b.paid > 0 ? rupees(b.paid) : dash}
        note={`${b.advances} of 3 advances${b.deposit ? " + deposit" : ""}`}
      />
      <Cell
        at={at.pending}
        label="Pending balance"
        value={b.held ? rupees(b.pending) : dash}
        note="Total bill − total paid"
        strong={b.held && b.pending === 0}
      />
      <Cell
        at={at.net}
        label="Net profit"
        value={b.reconciled ? rupees(b.net) : dash}
        note={b.expenses > 0 ? `Expenses ${rupees(b.spent)}` : "Total bill − expenses"}
        strong={b.reconciled}
      />
    </div>
  );
}

function LiveStrip({ store }: { store: Store }) {
  const books = useSyncExternalStore(store.sub, store.get, store.get);
  return <Strip books={books} />;
}

/* ─── Desktop: the pinned stage ─── */

/** A chapter's title: the lede, drafted. It re-plots each time its chapter
 *  takes over the pinned stage, as the Services panels' titles do. */
function ChapterTitle({ index, active, replay }: { index: number; active?: boolean; replay?: boolean }) {
  return (
    <DraftHeadline
      as="h3"
      lines={[...CHAPTERS[index].title]}
      lh={0.95}
      active={active}
      replay={replay}
      amount={0.2}
      className="rg-hall-title uppercase"
    />
  );
}

function Panel({ index, progress, active }: { index: number; progress: MotionValue<number>; active: boolean }) {
  const span = COUNT - 1;
  const c = CHAPTERS[index];
  const opacity = useTransform(
    progress,
    [(index - FADE_END) / span, (index - HOLD) / span, (index + HOLD) / span, (index + FADE_END) / span],
    [0, 1, 1, 0],
  );
  const y = useTransform(progress, [(index - 1) / span, (index + 1) / span], [40, -40]);
  return (
    <motion.div data-hall-copy className="rg-hall-copy" style={{ opacity, y, willChange: "transform, opacity" }}>
      <div className="mono-label rg-hall-num mb-6">
        {String(index + 1).padStart(2, "0")} / {c.name}
      </div>
      <ChapterTitle index={index} active={active} replay />
      <p className="rg-hall-body">{c.body}</p>
    </motion.div>
  );
}

type Geo = { top: number; run: number; at: number };
type Region = {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
  edge: number;
  top: number;
  colX: number;
  colTop: number;
  /** The canvas's placement in the stage: it covers only what the plan
   *  uses (from just inside the copy column to the right edge, between the
   *  rails), not the whole stage. */
  ox: number;
  oy: number;
  ob: number;
};

function HallPinned() {
  const trackRef = useRef<HTMLDivElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const crispRef = useRef<HTMLCanvasElement>(null);
  const glowRef = useRef<HTMLCanvasElement>(null);
  const [active, setActive] = useState(0);
  const storeRef = useRef<Store | null>(null);
  if (!storeRef.current) storeRef.current = createStore(booksAt(ZERO));
  const store = storeRef.current;

  const { scrollYProgress } = useScroll({ target: trackRef, offset: ["start start", "end end"] });
  useMotionValueEvent(scrollYProgress, "change", (p) => {
    const next = Math.min(COUNT - 1, Math.max(0, Math.round(p * (COUNT - 1))));
    setActive((prev) => (prev === next ? prev : next));
  });
  const fill = useTransform(scrollYProgress, [0, 1], [0, 1]);

  const geo = useRef<Geo>({ top: 0, run: 1, at: 0 });
  const region = useRef<Region>({
    x0: 0, x1: 1, y0: 0, y1: 1, edge: 1, top: 0, colX: 0, colTop: 0, ox: 0, oy: 0, ob: 0,
  });
  const st = useRef({
    prevY: NaN,
    moveAt: 0,
    lastDir: 1,
    settle: Array.from({ length: COUNT }, () => 0),
    glideAt: -1e9,
    pressed: 0,
    cam: { yaw: 0, pitch: 0, zoom: 1, fx: 0, fz: 0, w: 0 } as Cam,
    beats: { ...ZERO } as Beats,
    F: null as HallFrame | null,
  });

  const measureTrack = () => {
    const el = trackRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    geo.current.top = r.top + window.scrollY;
    geo.current.run = Math.max(1, r.height - window.innerHeight);
    geo.current.at = performance.now();
  };

  const measure = () => {
    measureTrack();
    const wrap = wrapRef.current;
    const stage = wrap?.parentElement;
    if (!wrap || !stage) return;
    const s = stage.getBoundingClientRect();
    const q = (sel: string) => stage.querySelector<HTMLElement>(sel)?.getBoundingClientRect();
    const head = q("[data-hall-head]");
    const strip = q("[data-hall-strip]");
    const copies = Array.from(stage.querySelectorAll<HTMLElement>("[data-hall-copy]")).map((e) => e.getBoundingClientRect());
    if (!head || !strip) return;
    const copyRight = Math.max(0, ...copies.map((r) => r.right - s.left));
    const copyBottom = Math.max(0, ...copies.map((r) => r.bottom - s.top));
    const R = region.current;
    const left = head.left - s.left;
    const right = head.right - s.left;
    R.x1 = right;
    R.y1 = strip.top - s.top - 22;
    R.edge = right;
    R.colX = right - Math.min(250, Math.max(220, s.width * 0.18));
    R.ob = Math.max(0, Math.round(s.height - (strip.top - s.top) - 2));
    if (s.width >= 1024 || s.height < s.width * 0.9) {
      // Beside the copy: the canvas reaches a little under the copy's right
      // edge, where it is feathered away, and stops at the books.
      R.x0 = copyRight + 36;
      R.y0 = head.bottom - s.top + 26;
      R.top = head.bottom - s.top + 14;
      R.ox = Math.max(0, Math.round(copyRight - 110));
      R.oy = Math.max(0, Math.round(head.bottom - s.top - 8));
    } else {
      // A tablet held upright: the copy across the top, the plan in the band
      // below it, the full width of the stage.
      R.x0 = left;
      R.y0 = copyBottom + 34;
      R.top = copyBottom + 18;
      R.ox = 0;
      R.oy = Math.max(0, Math.round(copyBottom + 4));
    }
    R.colTop = R.top + 104;
    const css = { left: `${R.ox}px`, top: `${R.oy}px`, bottom: `${R.ob}px` };
    if (wrap.style.left !== css.left) wrap.style.left = css.left;
    if (wrap.style.top !== css.top) wrap.style.top = css.top;
    if (wrap.style.bottom !== css.bottom) wrap.style.bottom = css.bottom;
  };

  /** Scroll so chapter `i` is centred in its hold. */
  const jumpTo = useCallback((i: number) => {
    const el = trackRef.current;
    if (!el) return;
    const top = el.getBoundingClientRect().top + window.scrollY;
    const run = el.offsetHeight - window.innerHeight;
    scrollToY(top + (run * i) / (COUNT - 1), { duration: 1.1 });
  }, []);

  // Arrow keys step the chapters while the plate covers the viewport.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = trackRef.current;
      if (!el || e.altKey || e.metaKey || e.ctrlKey) return;
      const t = e.target as HTMLElement | null;
      if (t && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) return;
      const r = el.getBoundingClientRect();
      if (r.top > 24 || r.bottom < window.innerHeight - 24) return;
      if (e.key === "ArrowRight" || e.key === "ArrowDown") {
        if (active >= COUNT - 1) return;
        e.preventDefault();
        jumpTo(active + 1);
      } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
        if (active <= 0) return;
        e.preventDefault();
        jumpTo(active - 1);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [active, jumpTo]);

  // A pointer held down (a scrollbar drag) is the visitor steering: no glide.
  useEffect(() => {
    const down = () => (st.current.pressed = performance.now());
    const up = () => (st.current.pressed = 0);
    window.addEventListener("pointerdown", down, { passive: true });
    window.addEventListener("pointerup", up, { passive: true });
    window.addEventListener("pointercancel", up, { passive: true });
    return () => {
      window.removeEventListener("pointerdown", down);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
    };
  }, []);

  useHallCanvas({
    wrap: wrapRef,
    crisp: crispRef,
    glow: glowRef,
    gate: trackRef,
    measure,
    prime: (p) => primeLabels(p, false),
    draw: (h: HostFrame) => {
      if (performance.now() - geo.current.at > 1000) measureTrack();
      const { top, run } = geo.current;
      const span = COUNT - 1;
      const sy = window.scrollY;
      const u = ((sy - top) / run) * span;
      const S = st.current;
      const now = h.now;
      const dt = h.dt;
      const first = !(S.prevY === S.prevY);
      const dy = first ? 0 : sy - S.prevY;
      S.prevY = sy;
      if (first || Math.abs(dy) > 0.25) {
        S.moveAt = now;
        if (dy !== 0) S.lastDir = Math.sign(dy);
      }
      const resting = now - S.moveAt > REST_MS;
      let easing = false;

      // Settle: wherever the visitor stops, the chapter they are reading
      // finishes; scrolling back up hands it to the scroll again.
      if (!h.reduced) {
        for (let i = 0; i < COUNT; i++) {
          const d = u - i;
          const before = S.settle[i];
          if (d < 0 && dy < -0.25) S.settle[i] = Math.max(0, S.settle[i] - dt * 2.4);
          else if (resting && d > (i === 0 ? -1.05 : -0.5) && d < 0.5) S.settle[i] = Math.min(1, S.settle[i] + dt / SETTLE_S);
          if (d < (i === 0 ? -1.4 : -0.9)) S.settle[i] = 0;
          if (S.settle[i] !== before && S.settle[i] > 0 && S.settle[i] < 1) easing = true;
        }
        // A stop inside a cut glides on to the chapter the scroll was
        // heading for, so nobody rests on a plate with no copy.
        if (resting && !S.pressed && now - S.glideAt > 1400 && u > 0 && u < span) {
          const j = Math.floor(u);
          const fr = u - j;
          if (fr > 0.4 && fr < 0.6) {
            S.glideAt = now;
            const to = S.lastDir > 0 ? j + 1 : j;
            scrollToY(top + (run * to) / span, { duration: 0.6 });
          }
        }
      }
      const k = (i: number) => smooth(S.settle[i]);
      const B = S.beats;
      if (h.reduced) {
        const c = Math.round(Math.min(span, Math.max(0, u)));
        Object.assign(B, beatsAfter(c));
      } else {
        B.plot = lerp(seg(u, -0.95, -0.15), 1, k(0));
        B.held = lerp(seg(u, -0.22, 0.04), 1, k(0));
        B.adv = lerp(seg(u, 0.52, 0.97), 1, k(1));
        B.event = lerp(seg(u, 1.52, 1.97), 1, k(2));
        B.bill = lerp(seg(u, 2.52, 2.97), 1, k(3));
        B.books = lerp(seg(u, 3.52, 3.97), 1, k(4));
      }
      store.set(booksAt(B));

      const R = region.current;
      // The canvas covers only the plan's region; the scene draws in stage
      // coordinates through the painter's offset.
      if (h.p.ox !== R.ox || h.p.oy !== R.oy) {
        h.p.ox = R.ox;
        h.p.oy = R.oy;
        h.p.begin();
      }
      camAt(h.reduced ? Math.round(Math.min(span, Math.max(0, u))) : u, S.cam);
      // From the bill on, the drawing keeps its own schedule at the right:
      // the plan moves over to make room.
      const sched = smooth(seg(u, 2.35, 2.85));
      const x1 = lerp(R.x1, R.colX - 54, sched);
      // The pointer in stage coordinates. The stage is sticky, so its top is
      // only off zero while the plate arrives or leaves.
      const rel = sy - top;
      const stageTop = rel < 0 ? -rel : rel > run ? run - rel : 0;
      const F =
        S.F ??
        (S.F = {
          p: h.p, view: h.view, t: 0, w: 0, h: 0, x0: 0, x1: 0, y0: 0, y1: 0, edge: 0, colX: 0, colTop: 0, top: 0,
          cam: S.cam, beats: B, px: 0, py: 0, mx: NaN, my: NaN, fadeL: NaN, fadeB: NaN,
          xray: false, compact: false, reduced: false, fig: "FIG. 01",
        });
      F.mx = h.mx;
      F.my = h.my - stageTop;
      F.fadeL = R.ox > 0 ? R.ox : NaN;
      F.fadeB = R.y1 + 22;
      F.p = h.p;
      F.view = h.view;
      F.t = h.t;
      F.w = h.w;
      F.h = h.h;
      F.x0 = R.x0;
      F.x1 = x1;
      F.y0 = R.y0;
      F.y1 = R.y1;
      F.edge = R.edge;
      F.colX = R.colX;
      F.colTop = R.colTop;
      F.top = R.top;
      F.px = h.px;
      F.py = h.py;
      F.xray = h.xray;
      F.reduced = h.reduced;
      drawHall(F);
      // The evening flickers while it is lit; otherwise the scene is still
      // between inputs and the host lets it sleep.
      const lit = B.event > 0.05 && B.bill < 0.4 && !h.xray;
      return easing || (lit && now - S.moveAt < 2500);
    },
  });

  return (
    <div ref={trackRef} data-hall-track className="rg-hall-track relative" style={{ height: `${COUNT * PANEL_VH}vh` }}>
      <div className="rg-hall-stage sticky top-0 h-dvh flex flex-col">
        <div className="rg-hall-atmos" aria-hidden />
        <div ref={wrapRef} className="rg-hall-scene" aria-hidden>
          <canvas ref={glowRef} className="rg-hall-glow" />
          <canvas ref={crispRef} className="rg-hall-crisp" />
        </div>

        {/* Header rail */}
        <div className="relative z-[4] px-6 md:px-10 pt-28 shrink-0">
          <div data-hall-head className="max-w-[1440px] mx-auto">
            <div className="flex items-baseline justify-between gap-6 pb-4" style={{ borderBottom: "1px solid var(--tone-line)" }}>
              <span className="mono-label" style={{ color: "var(--schem)" }}>
                01 / The hall
              </span>
              <span className="mono-label hidden lg:block" style={{ color: "var(--tone-fg-4)" }}>
                One booking, end to end
              </span>
              <span className="mono-label" style={{ color: "var(--tone-fg-4)" }}>
                Illustrative · drawn in code
              </span>
            </div>
          </div>
        </div>

        {/* The chapters' copy, cutting from one to the next */}
        <div className="relative z-[3] flex-1 px-6 md:px-10">
          <div className="relative max-w-[1440px] mx-auto h-full">
            {CHAPTERS.map((c, i) => (
              <div
                key={c.key}
                className="absolute left-0 top-0 pt-[4vh]"
                style={{ pointerEvents: active === i ? "auto" : "none" }}
                aria-hidden={active !== i}
              >
                <Panel index={i} progress={scrollYProgress} active={active === i} />
              </div>
            ))}
          </div>
        </div>

        {/* The finished system: the booking's books */}
        <div className="relative z-[4] px-6 md:px-10 shrink-0">
          <div data-hall-strip className="max-w-[1440px] mx-auto">
            <LiveStrip store={store} />
          </div>
        </div>

        {/* Footer rail: the booking's life as a timeline */}
        <div className="relative z-[4] px-6 md:px-10 pb-8 pt-4 shrink-0">
          <div className="max-w-[1440px] mx-auto md:pr-[104px]">
            <div className="rg-timeline" role="tablist" aria-label="The booking, chapter by chapter">
              <div className="rg-timeline-rule" aria-hidden>
                <motion.span className="rg-timeline-fill" style={{ scaleX: fill }} />
              </div>
              {CHAPTERS.map((c, i) => (
                <button
                  key={c.key}
                  type="button"
                  role="tab"
                  aria-selected={i === active}
                  onClick={() => jumpTo(i)}
                  className="rg-tick mono-label"
                  style={{ left: `${(i / (COUNT - 1)) * 100}%` }}
                >
                  <span className="rg-tick-mark" aria-hidden />
                  <span className="rg-tick-label">
                    {String(i + 1).padStart(2, "0")}
                    <span className="rg-tick-name"> · {c.name}</span>
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ─── Below md, and under reduced motion: the chapters stack ─── */

const CAMS_STACK: Cam[] = [
  { yaw: -0.3, pitch: 1.0, zoom: 1.02, fx: 4, fz: 0.5, w: 0 },
  { yaw: -0.42, pitch: 0.92, zoom: 1.9, fx: -7.4, fz: 7.4, w: 0.95 },
  { yaw: -0.18, pitch: 0.84, zoom: 1.55, fx: 0, fz: -1.5, w: 0.9 },
  { yaw: -0.26, pitch: 1.0, zoom: 1.04, fx: 4, fz: 0.5, w: 0 },
  { yaw: -0.32, pitch: 1.04, zoom: 1.0, fx: 4, fz: 0.5, w: 0 },
];

/** One chapter's view of the hall: it builds as it rises up the screen. */
function HallStill({ index }: { index: number }) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const crispRef = useRef<HTMLCanvasElement>(null);
  const glowRef = useRef<HTMLCanvasElement>(null);
  const geo = useRef({ top: 0, at: 0 });
  const st = useRef({ beats: { ...ZERO } as Beats, F: null as HallFrame | null, settle: 0, prevY: NaN, moveAt: 0 });

  const measureTop = () => {
    const el = wrapRef.current;
    if (!el) return;
    geo.current.top = el.getBoundingClientRect().top + window.scrollY;
    geo.current.at = performance.now();
  };

  useHallCanvas({
    wrap: wrapRef,
    crisp: crispRef,
    glow: glowRef,
    measure: measureTop,
    prime: (p) => primeLabels(p, true),
    draw: (h) => {
      if (performance.now() - geo.current.at > 1000) measureTop();
      const S = st.current;
      const vh = window.innerHeight;
      const sy = window.scrollY;
      const rel = geo.current.top - sy;
      const now = h.now;
      const first = !(S.prevY === S.prevY);
      const dy = first ? 0 : sy - S.prevY;
      S.prevY = sy;
      if (first || Math.abs(dy) > 0.25) S.moveAt = now;
      const resting = now - S.moveAt > REST_MS;
      // Builds from entering the screen to about a third of the way up it,
      // and finishes itself if the visitor stops with it in view.
      const raw = h.reduced ? 1 : seg(vh * 0.95 - rel, 0, vh * 0.6);
      let easing = false;
      if (!h.reduced) {
        const before = S.settle;
        if (dy < -0.25 && raw < 1) S.settle = Math.max(0, S.settle - h.dt * 2.4);
        else if (resting && rel < vh * 0.8 && rel > -h.h * 0.7) S.settle = Math.min(1, S.settle + h.dt / SETTLE_S);
        if (rel > vh * 1.1) S.settle = 0;
        easing = S.settle !== before && S.settle > 0 && S.settle < 1;
      }
      const b = lerp(raw, 1, smooth(S.settle));
      const B = S.beats;
      Object.assign(B, beatsAfter(index - 1));
      if (index === 0) {
        B.adv = 0;
        B.plot = seg(b, 0, 0.75);
        B.held = seg(b, 0.6, 1);
      } else {
        const key = (["held", "adv", "event", "bill", "books"] as const)[index];
        B[key] = b;
      }
      const pad = 14;
      const F =
        S.F ??
        (S.F = {
          p: h.p, view: h.view, t: 0, w: 0, h: 0, x0: 0, x1: 0, y0: 0, y1: 0, edge: 0, colX: 0, colTop: 0, top: 0,
          cam: CAMS_STACK[index], beats: B, px: 0, py: 0, mx: NaN, my: NaN, fadeL: NaN, fadeB: NaN,
          xray: false, compact: true, reduced: false, fig: "",
        });
      F.p = h.p;
      F.view = h.view;
      F.t = h.t;
      F.w = h.w;
      F.h = h.h;
      F.x0 = pad;
      F.x1 = h.w - pad;
      F.y0 = pad + 8;
      F.y1 = h.h - pad - 8;
      F.edge = h.w - pad;
      F.top = pad;
      F.xray = h.xray;
      F.reduced = h.reduced;
      drawHall(F);
      const lit = index === 2 && b > 0.05 && !h.xray;
      return easing || (lit && now - S.moveAt < 2500);
    },
  });

  return (
    <div ref={wrapRef} className="rg-hall-still" aria-hidden>
      <canvas ref={glowRef} className="rg-hall-glow" />
      <canvas ref={crispRef} className="rg-hall-crisp" />
    </div>
  );
}

function HallStack() {
  return (
    <div className="rg-hall-stack px-6 md:px-10 py-24">
      <div className="max-w-[1440px] mx-auto">
        <div className="flex items-baseline justify-between gap-6 pb-4" style={{ borderBottom: "1px solid var(--tone-line)" }}>
          <span className="mono-label whitespace-nowrap" style={{ color: "var(--schem)" }}>
            01 / The hall
          </span>
          <span className="mono-label whitespace-nowrap" style={{ color: "var(--tone-fg-4)" }}>
            Illustrative
          </span>
        </div>
        <p className="mt-8 mb-14 max-w-[34ch]" style={{ fontSize: "1.05rem", color: "var(--tone-fg-2)" }}>
          One booking, end to end, through a hall drawn for the purpose.
        </p>

        <div className="flex flex-col gap-20">
          {CHAPTERS.map((c, i) => (
            <section key={c.key} className="rg-stack-chapter pt-8" style={{ borderTop: "1px solid var(--tone-line)" }} aria-label={c.name}>
              <div className="rg-stack-copy">
                <div className="mono-label rg-hall-num mb-5">
                  {String(i + 1).padStart(2, "0")} / {c.name}
                </div>
                <ChapterTitle index={i} />
                <p className="rg-hall-body">{c.body}</p>
              </div>
              <div className="rg-stack-art -mx-6 md:mx-0 my-7 md:my-0">
                <HallStill index={i} />
              </div>
              <Strip books={booksAt(beatsAfter(i))} focus={FOCUS[i]} className="rg-strip-stack" />
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}

export function HallPlate() {
  return (
    <Plate id="hall" tone="night" bare pinned className="rg-hall">
      {/* The plate's heading, for assistive tech: on screen the rail and the
          drawing's own title block carry it. */}
      <h2 className="sr-only">The hall: one booking, end to end. Illustrative, drawn in code.</h2>
      <HallPinned />
      <HallStack />
    </Plate>
  );
}
