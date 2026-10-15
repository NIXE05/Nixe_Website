"use client";

import type { CSSProperties, ReactNode } from "react";

import { SHOT_H, SHOT_R, SHOT_RATIO, SHOT_W, STAGE } from "./Phone";

/**
 * What the hero lens sees: the home screen as its own drawing. The phone frame
 * is mirrored exactly, every region of the interface is outlined where it sits
 * in the capture, and leader lines run from the regions to what feeds them.
 *
 * Every callout is a fact already stated on /courtsy or in /courtsy/privacy,
 * not written from memory:
 *   iOS 26+ ............................ /courtsy (download plate, footer)
 *   Win rate · streaks · formats ....... /courtsy feature 01
 *   Log every match .................... /courtsy hero
 *   Singles · doubles · mixed .......... /courtsy feature 02
 *   Push via APNs ...................... /courtsy/privacy §5, §11
 *   Derived from your match history .... /courtsy/privacy §2.2 (activity statistics)
 *   Balances roll up across every session  /courtsy feature 03
 *   Results update everyone's stats .... /courtsy feature 02 ("auto-update")
 *   Built for one-handed use ........... /courtsy "In the app"
 *   Supabase · Auth · Realtime · Storage   /courtsy/privacy §5
 *   No analytics SDKs .................. /courtsy/privacy §5
 * The UI framework is not stated anywhere, so it is not named here.
 *
 * LAYOUT CONTRACT: the stage block below must mirror CourtsyHero's phone stage
 * (same paddings from STAGE, same centred phone width, same dimension above
 * it), or the drawing will not sit under the screen it is a drawing of. The
 * region coordinates are pixels of public/apps/courtsy/screen-1.png, measured
 * from the image; if that capture is replaced, re-measure them.
 */

/* ─── Measured regions (px of the 1206 × 2622 capture) ─── */

type Box = readonly [x: number, y: number, w: number, h: number, r?: number];

const ISLAND: Box = [415, 42, 376, 110, 55];
const HEADER: Box = [867, 187, 291, 131, 65.5];

const CARDS = [
  { box: [49, 625, 541, 361, 54], label: "WIN RATE", icon: [100, 676, 62, 62, 12], value: [92, 786, 163, 64, 8], caption: [92, 889, 111, 26, 5] },
  { box: [616, 625, 541, 361, 54], label: "STREAK", icon: [658, 676, 62, 62, 12], value: [658, 786, 48, 64, 8], caption: [658, 889, 182, 26, 5] },
  { box: [49, 1024, 541, 352, 54], label: "MATCHES", icon: [98, 1068, 87, 64, 12], value: [92, 1174, 48, 62, 8], caption: [92, 1275, 118, 27, 5] },
  { box: [616, 1024, 541, 352, 54], label: "BALANCE", icon: [661, 1069, 81, 60, 12], value: [658, 1174, 290, 62, 8], caption: [658, 1275, 163, 27, 5] },
] as const;

const ROWS = [
  { y: 1534, sub: 375, score: 965 },
  { y: 1750, sub: 478, score: 940 },
  { y: 1966, sub: 478, score: 968 },
  { y: 2182, sub: 478, score: 960 },
] as const;
const ROW_H = 192;

const TABS = [
  { cx: 185, w: 85 },
  { cx: 390, w: 125 },
  { cx: 602, w: 140 },
  { cx: 815, w: 106 },
  { cx: 1019, w: 95 },
] as const;

/* ─── Callouts: region y, and the x the leader lands on ─── */

/**
 * `lines` are set by hand and kept to ~17 characters: the callout column is
 * only ~120 px wide on a 1280 screen, and left to wrap it breaks on a "·".
 */
type Note = { y: number; to: number; lines: string[] };

const LEFT: Note[] = [
  { y: 130, to: 426, lines: ["iOS 26+"] },
  { y: 805, to: 49, lines: ["Win rate", "streaks · formats"] },
  { y: 1200, to: 49, lines: ["Log every match"] },
  { y: 1846, to: 48, lines: ["Singles", "doubles · mixed"] },
];
const RIGHT: Note[] = [
  { y: 252, to: 1158, lines: ["Push via APNs"] },
  { y: 805, to: 1157, lines: ["Derived from your", "match history"] },
  { y: 1200, to: 1157, lines: ["Balances roll up", "across every", "session"] },
  { y: 1630, to: 1158, lines: ["Results update", "everyone's stats"] },
  { y: 2467, to: 1143, lines: ["Built for", "one-handed use"] },
];

/** Gap between the phone's edge and a callout's text, px. */
const GAP = 34;

const pct = (v: number, of: number) => `${(v / of) * 100}%`;

/* ─── SVG primitives (strokes stay 1 px at any phone size) ─── */

function Rect({
  b,
  stroke = "var(--schem)",
  fill = "none",
  dash,
}: {
  b: Box;
  stroke?: string;
  fill?: string;
  dash?: string;
}) {
  const [x, y, w, h, r = 0] = b;
  return (
    <rect
      x={x}
      y={y}
      width={w}
      height={h}
      rx={r}
      ry={r}
      fill={fill}
      stroke={stroke}
      strokeDasharray={dash}
      vectorEffect="non-scaling-stroke"
    />
  );
}

/** A text run, drawn as the bar a wireframe uses for it. */
function Bar({ b, strong = false }: { b: Box; strong?: boolean }) {
  return <Rect b={b} fill="var(--schem-4)" stroke={strong ? "var(--schem-2)" : "var(--schem-3)"} />;
}

const LABEL: CSSProperties = {
  fontFamily: "var(--font-jetbrains), monospace",
  fontSize: 27,
  fontWeight: 500,
  letterSpacing: 4.5,
  fill: "var(--schem)",
};

function ScreenDrawing() {
  return (
    <svg
      viewBox={`0 0 ${SHOT_W} ${SHOT_H}`}
      fill="none"
      className="absolute inset-0 h-full w-full"
      style={{ overflow: "visible" }}
    >
      {/* Frame, and the screen's fillet constructed at one corner */}
      <rect
        x={0}
        y={0}
        width={SHOT_W}
        height={SHOT_H}
        rx={SHOT_R}
        ry={SHOT_R}
        fill="var(--schem-4)"
        fillOpacity={0.45}
        stroke="var(--schem)"
        vectorEffect="non-scaling-stroke"
      />
      <g stroke="var(--schem-3)" strokeDasharray="3 3">
        <path d={`M${SHOT_W - SHOT_R} ${SHOT_R}H${SHOT_W}M${SHOT_W - SHOT_R} ${SHOT_R}V0`} vectorEffect="non-scaling-stroke" />
      </g>
      <path
        d={`M${SHOT_W - SHOT_R - 16} ${SHOT_R}h32M${SHOT_W - SHOT_R} ${SHOT_R - 16}v32`}
        stroke="var(--schem-2)"
        vectorEffect="non-scaling-stroke"
      />

      {/* Centre line, carried past the part as a drawing would */}
      <g stroke="var(--schem-3)" strokeDasharray="10 4 2 4">
        <path d={`M${SHOT_W / 2} -150V30`} vectorEffect="non-scaling-stroke" />
        <path d={`M${SHOT_W / 2} 2572V2770`} vectorEffect="non-scaling-stroke" />
      </g>

      {/* Status bar */}
      <Bar b={[172, 78, 102, 40, 6]} strong />
      <g stroke="var(--schem-2)">
        {[873, 889, 905, 921].map((x) => (
          <circle key={x} cx={x} cy={98} r={5} vectorEffect="non-scaling-stroke" />
        ))}
      </g>
      <Rect b={[948, 84, 49, 30, 8]} stroke="var(--schem-2)" />
      <Rect b={[1019, 82, 75, 34, 9]} stroke="var(--schem-2)" />
      <Rect b={[1098, 92, 6, 14, 2]} stroke="var(--schem-2)" />
      <Rect b={ISLAND} fill="var(--schem-4)" />
      <path d="M40 186H1166" stroke="var(--schem-3)" strokeDasharray="4 4" vectorEffect="non-scaling-stroke" />

      {/* Header: alerts and profile */}
      <Rect b={HEADER} />
      <Rect b={[905, 222, 60, 60, 14]} stroke="var(--schem-2)" />
      <circle cx={1083} cy={252} r={45} fill="var(--schem-4)" stroke="var(--schem-2)" vectorEffect="non-scaling-stroke" />

      {/* Greeting */}
      <Bar b={[50, 402, 280, 28, 4]} />
      <Bar b={[50, 470, 406, 66, 6]} strong />

      {/* Stats, two by two */}
      {CARDS.map((c) => {
        const [x, y, w] = c.box;
        return (
          <g key={c.label}>
            <Rect b={c.box} />
            <Rect b={c.icon} stroke="var(--schem-2)" />
            <text x={x + w - 44} y={y + (y < 1000 ? 69 : 70)} textAnchor="end" style={LABEL}>
              {c.label}
            </text>
            <Bar b={c.value} strong />
            <Bar b={c.caption} />
          </g>
        );
      })}
      <Rect b={[90, 936, 458, 10, 5]} stroke="var(--schem-3)" />
      <Rect b={[90, 936, 115, 10, 5]} fill="var(--schem-2)" stroke="var(--schem-2)" />

      {/* Recent matches */}
      <Bar b={[50, 1447, 383, 42, 6]} strong />
      <Rect b={[999, 1447, 157, 42, 6]} stroke="var(--schem-2)" dash="3 3" />
      {ROWS.map((r) => (
        <g key={r.y}>
          <Rect b={[48, r.y, 1110, ROW_H, 46]} />
          <circle cx={150} cy={r.y + ROW_H / 2} r={66} fill="var(--schem-4)" stroke="var(--schem-2)" vectorEffect="non-scaling-stroke" />
          <Bar b={[256, r.y + 51, 304, 41, 6]} strong />
          <Bar b={[256, r.y + 108, r.sub, 37, 5]} />
          <Bar b={[r.score, r.y + 51, 1121 - r.score, 41, 6]} strong />
          <Bar b={[984, r.y + 113, 137, 28, 4]} />
        </g>
      ))}

      {/* Tab bar */}
      <Rect b={[63, 2375, 1080, 184, 92]} />
      <Rect b={[75, 2388, 222, 158, 79]} stroke="var(--schem-2)" dash="3 3" />
      {TABS.map((t) => (
        <g key={t.cx}>
          <Rect b={[t.cx - 35, 2411, 70, 62, 12]} stroke="var(--schem-2)" />
          <Bar b={[t.cx - t.w / 2, 2497, t.w, 24, 4]} />
        </g>
      ))}
    </svg>
  );
}

function Callout({ side, note }: { side: "l" | "r"; note: Note }) {
  const top = pct(note.y, SHOT_H);
  const at = note.to / SHOT_W;
  const leader: CSSProperties =
    side === "l"
      ? { left: -(GAP - 8), width: `calc(${GAP - 8}px + ${at * 100}%)` }
      : { left: `${at * 100}%`, width: `calc(${(1 - at) * 100}% + ${GAP - 8}px)` };
  return (
    <>
      <span className="absolute h-px" style={{ top, background: "var(--schem-2)", ...leader }} />
      <span
        className="absolute rounded-full"
        style={{
          top,
          left: `${at * 100}%`,
          width: 5,
          height: 5,
          transform: "translate(-50%, -50%)",
          background: "var(--schem)",
        }}
      />
      <span
        className="schem-label absolute whitespace-nowrap leading-snug"
        style={{
          top,
          transform: "translateY(-50%)",
          ...(side === "l"
            ? { right: `calc(100% + ${GAP}px)`, textAlign: "right" }
            : { left: `calc(100% + ${GAP}px)` }),
        }}
      >
        {note.lines.map((l, i) => (
          <span key={l} className="block" style={i > 0 ? { opacity: 0.75 } : undefined}>
            {l}
          </span>
        ))}
      </span>
    </>
  );
}

/** The surface's <Dimension>, already drawn: the drawing does not animate. */
function StaticDim({ label, style }: { label: string; style: CSSProperties }) {
  return (
    <div className="dim dim-h is-on" style={{ height: 12, ...style }}>
      <svg
        width="100%"
        height="100%"
        preserveAspectRatio="none"
        viewBox="0 0 100 12"
        fill="none"
        style={{ position: "absolute", inset: 0, overflow: "visible" }}
      >
        <path d="M0 6H100M0 0V12M100 0V12" stroke="currentColor" vectorEffect="non-scaling-stroke" />
      </svg>
      <span
        className="schem-label"
        style={{
          position: "absolute",
          left: "50%",
          top: "50%",
          transform: "translate(-50%, -50%)",
          padding: "0 6px",
          background: "var(--schem-bg)",
          whiteSpace: "nowrap",
        }}
      >
        {label}
      </span>
    </div>
  );
}

function Spec({ children, style }: { children: ReactNode; style: CSSProperties }) {
  return (
    <span className="schem-label absolute whitespace-nowrap" style={style}>
      {children}
    </span>
  );
}

export function PhoneSchematic() {
  return (
    <div
      className="relative h-full"
      style={{ paddingTop: STAGE.padTop, paddingBottom: STAGE.padBottom }}
    >
      {/* Mirrors the surface's phone: same width, same centring */}
      <div className="relative mx-auto" style={{ width: STAGE.phoneW, aspectRatio: SHOT_RATIO }}>
        <Spec style={{ left: 0, top: -56 }}>Fig. 01 · Courtsy · Home</Spec>
        <StaticDim label="9 : 19.5" style={{ left: 0, right: 0, top: -30 }} />

        <ScreenDrawing />

        <div className="hidden md:block">
          {LEFT.map((n) => (
            <Callout key={n.y} side="l" note={n} />
          ))}
          {RIGHT.map((n) => (
            <Callout key={n.y} side="r" note={n} />
          ))}
        </div>

        <span
          className="schem-label absolute left-1/2 whitespace-nowrap text-center leading-relaxed"
          style={{ top: "calc(100% + 16px)", transform: "translateX(-50%)" }}
        >
          Supabase · Auth · Realtime · Storage
          <br />
          <span style={{ opacity: 0.75 }}>No analytics SDKs</span>
        </span>
      </div>
    </div>
  );
}
