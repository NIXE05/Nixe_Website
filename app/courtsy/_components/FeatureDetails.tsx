"use client";

import { motion, type Variants } from "framer-motion";
import type { CSSProperties, ReactNode } from "react";

/**
 * 01 · Features as a sheet of details: each feature drawn as the part of the
 * app that does it, the way a drawing set carries detail views of an
 * assembly. The detail is plotted in the drawing colour as it comes into
 * view (a plotter head wipes the outline in), then the finished figures are
 * inked over their wireframe: the drawing, then the system, in one cell.
 *
 * Sources (every word and figure drawn here):
 *   01 Performance ...... public/apps/courtsy/screen-5.png: the win-rate card
 *                         ("25%", "Win rate", "Building Up", "4 matches
 *                         played", "1 best") and By Format ("Singles",
 *                         "1W · 3L", "25%").
 *   02 Add match ........ ~/Developer/nixe/internal/courtly-ios, Courtly/
 *                         Features/Matches/Views/AddMatchView.swift: a
 *                         section per team headed "Team 1" / "Team 2" with
 *                         its count ("1 / 1" in singles), a check circle per
 *                         player, and the ScoreCircleButton: "—" in a grey
 *                         ring until set, then filled, its number in white.
 *                         21 : 15 is the badminton singles result in
 *                         screen-1.png (third row), as the court below uses.
 *   03 Expenses ......... screen-3.png: "You owe · CAD 0.00" and the row
 *                         "Court Fee · Paid by You · CAD 128.00 · Settled".
 *   04 Session .......... Courtly/Features/Sessions/Views/
 *                         SessionDetailView.swift: the "I'm In" and "I'm Out"
 *                         buttons, the confirmed players against the
 *                         session's max players, and the waitlist numbered
 *                         "#1", and "Respond by" over the response
 *                         deadline. No capture shows a session, so no count
 *                         or date is lettered: they stay wireframe.
 *   05 Player insights .. screen-5.png: "Rival" ("They lead 3–1
 *                         head-to-head", "3 wins vs you") and "Your Edge"
 *                         ("25%").
 *   06 Recent form ...... screen-5.png: "Recent Form", "Last 4", L W L L,
 *                         and the win-rate card's "1 best"; "broke it" is
 *                         this page's feature copy ("the matches that broke
 *                         it").
 *   The player names in the captures are left as wireframe bars.
 *
 * Every detail is aria-hidden: the feature's title and copy beside it are the
 * text. Colours are the plate's: the drawing in --schem*, the ink in
 * --tone-*. Under X-ray (xray.css) the whole drawing becomes hairlines like
 * every other inline SVG on the site.
 *
 * Motion is two transforms (the wipe and its counter-move, so the drawing
 * stays put under a moving window) and two opacities, composited; nothing
 * repaints per frame. Under reduced motion the global transition rule makes
 * the reveal instant: the cell lands complete.
 */

const W = 320;
const H = 120;

const DRAW = [0.16, 1, 0.3, 1] as const;

const MONO: CSSProperties = {
  fontFamily: "var(--font-jetbrains), ui-monospace, monospace",
  fontWeight: 500,
  letterSpacing: "0.12em",
};
const SANS: CSSProperties = { fontFamily: "var(--font-jakarta), system-ui, sans-serif" };

/* ─── Drawing kit (user units; the cell scales 1 unit ≈ 1–1.4 px) ─── */

function Box({
  x,
  y,
  w,
  h,
  r = 0,
  tone = 1,
  fill = false,
  dash,
}: {
  x: number;
  y: number;
  w: number;
  h: number;
  r?: number;
  tone?: 1 | 2 | 3;
  fill?: boolean;
  dash?: string;
}) {
  return (
    <rect
      x={x}
      y={y}
      width={w}
      height={h}
      rx={r}
      ry={r}
      fill={fill ? "var(--schem-4)" : "none"}
      stroke={tone === 1 ? "var(--schem)" : tone === 2 ? "var(--schem-2)" : "var(--schem-3)"}
      strokeWidth={0.8}
      strokeDasharray={dash}
    />
  );
}

/** A text run, drawn as the bar a wireframe uses for it (PhoneSchematic's). */
function Bar({ x, y, w, h = 7 }: { x: number; y: number; w: number; h?: number }) {
  return <rect x={x} y={y} width={w} height={h} rx={2} fill="var(--schem-4)" stroke="var(--schem-3)" strokeWidth={0.7} />;
}

function Mono({
  x,
  y,
  children,
  anchor = "start",
  size = 6.6,
  fill = "var(--schem)",
}: {
  x: number;
  y: number;
  children: ReactNode;
  anchor?: "start" | "middle" | "end";
  size?: number;
  fill?: string;
}) {
  return (
    <text x={x} y={y} textAnchor={anchor} fontSize={size} fill={fill} style={MONO}>
      {children}
    </text>
  );
}

function Ink({
  x,
  y,
  children,
  size,
  weight = 700,
  anchor = "start",
  fill = "var(--tone-fg)",
  track = "-0.01em",
}: {
  x: number;
  y: number;
  children: ReactNode;
  size: number;
  weight?: number;
  anchor?: "start" | "middle" | "end";
  fill?: string;
  track?: string;
}) {
  return (
    <text x={x} y={y} textAnchor={anchor} fontSize={size} fontWeight={weight} fill={fill} style={{ ...SANS, letterSpacing: track }}>
      {children}
    </text>
  );
}

/** `see`: the screen it is drawn from, in plate 03 below ("In the app"),
 *  cross-referenced the way a drawing set refers a detail to its sheet. */
type Detail = { caption: string; see?: string; outline: ReactNode; fade?: ReactNode; ink: ReactNode };

/* ─── 01 · Stats: the win-rate card and its format row (screen-5) ─── */
const PERFORMANCE: Detail = {
  caption: "Performance",
  see: "05",
  outline: (
    <>
      <Box x={12} y={20} w={296} h={58} r={12} fill />
      <Mono x={27} y={70} size={6}>
        WIN RATE
      </Mono>
      <Box x={150} y={58} w={44} h={12} r={6} tone={2} />
      <Box x={12} y={86} w={296} h={28} r={9} />
      <circle cx={27} cy={100} r={5.5} fill="none" stroke="var(--schem-2)" strokeWidth={0.8} />
      <Box x={252} y={93.5} w={44} h={13} r={6.5} tone={2} />
    </>
  ),
  fade: (
    <>
      <Bar x={26} y={34} w={62} h={24} />
      <Bar x={150} y={30} w={88} h={11} />
      <Bar x={150} y={45} w={70} h={7} />
      <Bar x={40} y={96} w={38} h={8} />
      <Bar x={196} y={96} w={46} h={8} />
    </>
  ),
  ink: (
    <>
      <Ink x={25} y={57} size={27} weight={800} track="-0.03em">
        25%
      </Ink>
      <Ink x={150} y={40} size={11}>
        Building Up
      </Ink>
      <Ink x={150} y={52} size={7.5} weight={500} fill="var(--tone-fg-3)">
        4 matches played
      </Ink>
      <Ink x={172} y={66.5} size={6.6} weight={600} anchor="middle" fill="var(--tone-fg-2)">
        1 best
      </Ink>
      <Ink x={40} y={103} size={8.5} weight={600}>
        Singles
      </Ink>
      <Ink x={243} y={103} size={7.5} weight={500} anchor="end" fill="var(--tone-fg-3)">
        1W · 3L
      </Ink>
      <Ink x={274} y={103} size={7} weight={700} anchor="middle">
        25%
      </Ink>
    </>
  ),
};

/* ─── 02 · Tap a score: AddMatchView's team sections ─── */
function scoreRow(y: number, team: string): ReactNode {
  return (
    <>
      <Mono x={12} y={y - 6}>
        {team}
      </Mono>
      <Mono x={308} y={y - 6} anchor="end" fill="var(--schem-2)">
        1 / 1
      </Mono>
      <Box x={12} y={y} w={296} h={30} r={9} />
      <circle cx={28} cy={y + 15} r={6} fill="none" stroke="var(--schem-2)" strokeWidth={0.8} />
      <path d={`M${25} ${y + 15.2}l2 2.2 4.2-4.6`} fill="none" stroke="var(--schem)" strokeWidth={0.9} />
      <Bar x={42} y={y + 11} w={48} h={8} />
    </>
  );
}
const SCORE_Y = [20, 76] as const;
const SCORE: Detail = {
  caption: "Add match",
  outline: (
    <>
      {scoreRow(SCORE_Y[0], "TEAM 1")}
      {scoreRow(SCORE_Y[1], "TEAM 2")}
      {/* The score circles before they are set: a grey ring and a dash. */}
      {SCORE_Y.map((y) => (
        <g key={y}>
          <circle cx={287} cy={y + 15} r={10.5} fill="var(--schem-4)" stroke="var(--schem-2)" strokeWidth={0.8} />
          <Mono x={287} y={y + 17.4} anchor="middle" size={7.5} fill="var(--schem-2)">
            —
          </Mono>
        </g>
      ))}
      <path d="M287 50V62" stroke="var(--schem-3)" strokeWidth={0.7} strokeDasharray="2 2" fill="none" />
      <Mono x={278} y={58.5} anchor="end" size={5.8} fill="var(--schem-2)">
        TAP · 0–100 · DONE
      </Mono>
    </>
  ),
  ink: (
    <>
      {(
        [
          [SCORE_Y[0], "21"],
          [SCORE_Y[1], "15"],
        ] as const
      ).map(([y, v]) => (
        <g key={y}>
          <circle cx={287} cy={y + 15} r={10.5} fill="var(--tone-fg)" />
          <Ink x={287} y={y + 18.3} size={9} weight={700} anchor="middle" fill="var(--tone-bg)">
            {v}
          </Ink>
        </g>
      ))}
    </>
  ),
};

/* ─── 03 · The court fee, settled (screen-3) ─── */
const EXPENSES: Detail = {
  caption: "Expenses",
  see: "03",
  outline: (
    <>
      <Box x={12} y={20} w={296} h={38} r={10} fill />
      <Mono x={24} y={33} size={6}>
        YOU OWE
      </Mono>
      <Box x={12} y={66} w={296} h={48} r={10} />
      <Box x={248} y={93} w={48} h={13} r={6.5} tone={2} />
    </>
  ),
  fade: (
    <>
      <Bar x={24} y={38} w={54} h={13} />
      <Bar x={24} y={76} w={52} h={10} />
      <Bar x={24} y={93} w={44} h={7} />
      <Bar x={232} y={76} w={64} h={10} />
    </>
  ),
  ink: (
    <>
      <Ink x={24} y={50.5} size={8} weight={600} fill="var(--tone-fg-3)">
        CAD
      </Ink>
      <Ink x={44} y={51} size={14} weight={800} track="-0.02em">
        0.00
      </Ink>
      <Ink x={24} y={85} size={10}>
        Court Fee
      </Ink>
      <Ink x={24} y={99} size={7.5} weight={500} fill="var(--tone-fg-3)">
        Paid by You
      </Ink>
      <Ink x={296} y={85} size={10} anchor="end">
        CAD 128.00
      </Ink>
      <Mono x={272} y={101.8} anchor="middle" size={5.8} fill="var(--tone-fg-2)">
        SETTLED
      </Mono>
    </>
  ),
};

/* ─── 04 · A session's RSVPs (SessionDetailView) ─── */
const SEATS = [24, 48, 72, 96] as const;
const SESSION: Detail = {
  caption: "Session",
  outline: (
    <>
      <Box x={12} y={20} w={142} h={26} r={13} />
      <Box x={166} y={20} w={142} h={26} r={13} tone={2} />
      <Mono x={12} y={64}>
        CONFIRMED
      </Mono>
      {SEATS.map((cx) => (
        <g key={cx}>
          <circle cx={cx} cy={84} r={9.5} fill="var(--schem-4)" stroke="var(--schem-2)" strokeWidth={0.8} />
          <path d={`M${cx - 3.8} ${84.2}l2.6 2.7 5-5.4`} fill="none" stroke="var(--schem)" strokeWidth={0.9} />
        </g>
      ))}
      {/* The session's max players: what the confirmed list fills to. */}
      <path d={`M${SEATS[0] - 9.5} 100V106M${SEATS[3] + 9.5} 100V106M${SEATS[0] - 9.5} 103H${SEATS[3] + 9.5}`} stroke="var(--schem-2)" strokeWidth={0.7} fill="none" />
      <Mono x={(SEATS[0] + SEATS[3]) / 2} y={114} anchor="middle" size={6}>
        MAX PLAYERS
      </Mono>
      <Mono x={128} y={64}>
        WAITLIST
      </Mono>
      <circle cx={140} cy={84} r={9.5} fill="none" stroke="var(--schem-2)" strokeWidth={0.8} strokeDasharray="2.4 2" />
      <Mono x={188} y={64}>
        RESPOND BY
      </Mono>
      <circle cx={195} cy={84} r={6.5} fill="none" stroke="var(--schem-2)" strokeWidth={0.8} />
      <path d="M195 80.2V84l2.6 1.8" fill="none" stroke="var(--schem)" strokeWidth={0.8} strokeLinecap="round" />
      <Bar x={208} y={80} w={88} h={8} />
    </>
  ),
  fade: (
    <>
      <Bar x={64} y={29} w={38} h={8} />
      <Bar x={216} y={29} w={42} h={8} />
    </>
  ),
  ink: (
    <>
      <rect x={12} y={20} width={142} height={26} rx={13} fill="none" stroke="var(--tone-fg)" strokeWidth={1.1} />
      <Ink x={83} y={36} size={9.5} anchor="middle">
        I&apos;m In
      </Ink>
      <Ink x={237} y={36} size={9.5} weight={600} anchor="middle" fill="var(--tone-fg-3)">
        I&apos;m Out
      </Ink>
      <Ink x={140} y={87} size={7.5} weight={700} anchor="middle" fill="var(--tone-fg-2)">
        #1
      </Ink>
    </>
  ),
};

/* ─── 05 · Rival and edge: Player Insights (screen-5) ─── */
const INSIGHTS: Detail = {
  caption: "Player insights",
  see: "05",
  outline: (
    <>
      <Box x={12} y={20} w={296} h={94} r={12} />
      <circle cx={32} cy={44} r={10} fill="var(--schem-4)" stroke="var(--schem-2)" strokeWidth={0.8} />
      <path d="M33.5 37.5l-5 7.4h4.2l-1.5 6.6 5.3-8h-4.3z" fill="none" stroke="var(--schem)" strokeWidth={0.8} strokeLinejoin="round" />
      <Mono x={50} y={36} size={6}>
        RIVAL
      </Mono>
      <Bar x={50} y={40} w={42} h={9} />
      <Box x={236} y={37} w={60} h={14} r={7} tone={2} />
      <path d="M50 68H296" stroke="var(--schem-3)" strokeWidth={0.7} fill="none" />
      <circle cx={32} cy={92} r={10} fill="var(--schem-4)" stroke="var(--schem-2)" strokeWidth={0.8} />
      <path d="M26.5 96.5h11l1.2-8.4-3.7 3.1-2.5-4.8-2.5 4.8-3.7-3.1z" fill="none" stroke="var(--schem)" strokeWidth={0.8} strokeLinejoin="round" />
      <Mono x={50} y={84} size={6}>
        YOUR EDGE
      </Mono>
      <Bar x={50} y={88} w={42} h={9} />
      <Box x={262} y={85} w={34} h={14} r={7} tone={2} />
    </>
  ),
  fade: <Bar x={50} y={53} w={92} h={6} />,
  ink: (
    <>
      <Ink x={50} y={59} size={7} weight={500} fill="var(--tone-fg-3)">
        They lead 3–1 head-to-head
      </Ink>
      <Ink x={266} y={46.6} size={6.6} weight={600} anchor="middle">
        3 wins vs you
      </Ink>
      <Ink x={279} y={94.6} size={6.8} weight={700} anchor="middle">
        25%
      </Ink>
    </>
  ),
};

/* ─── 06 · Recent form, and the run (screen-5) ─── */
const FORM = [
  { cx: 34, r: "L" },
  { cx: 62, r: "W" },
  { cx: 90, r: "L" },
  { cx: 118, r: "L" },
] as const;
const RECENT: Detail = {
  caption: "Recent form",
  see: "05",
  outline: (
    <>
      <Box x={12} y={20} w={296} h={62} r={12} />
      <Mono x={296} y={36} anchor="end" size={6} fill="var(--schem-2)">
        LAST 4
      </Mono>
      {/* Earlier matches, off the card: the form runs on before "last 4". */}
      <path d="M6 60H18" stroke="var(--schem-3)" strokeWidth={0.7} strokeDasharray="1.5 2.5" fill="none" />
      {FORM.map((f) => (
        <circle key={f.cx} cx={f.cx} cy={60} r={10} fill="var(--schem-4)" stroke="var(--schem-2)" strokeWidth={0.8} />
      ))}
      {/* The run, and the match that broke it: leaders out to the margin. */}
      <path d="M62 71V100H136" stroke="var(--schem-2)" strokeWidth={0.7} fill="none" />
      <circle cx={62} cy={71} r={1.4} fill="var(--schem)" />
      <Mono x={142} y={102.2} size={6}>
        1 BEST
      </Mono>
      <path d="M90 71V90H136" stroke="var(--schem-3)" strokeWidth={0.7} strokeDasharray="2 2" fill="none" />
      <circle cx={90} cy={71} r={1.4} fill="var(--schem-2)" />
      <Mono x={142} y={92.2} size={6} fill="var(--schem-2)">
        BROKE IT
      </Mono>
    </>
  ),
  fade: <Bar x={26} y={30} w={58} h={9} />,
  ink: (
    <>
      <Ink x={26} y={38} size={9}>
        Recent Form
      </Ink>
      {FORM.map((f) =>
        f.r === "W" ? (
          <g key={f.cx}>
            <circle cx={f.cx} cy={60} r={10} fill="var(--tone-fg)" />
            <Ink x={f.cx} y={63.3} size={8.5} anchor="middle" fill="var(--tone-bg)">
              W
            </Ink>
          </g>
        ) : (
          <Ink key={f.cx} x={f.cx} y={63.3} size={8.5} anchor="middle" fill="var(--tone-fg-2)">
            L
          </Ink>
        ),
      )}
    </>
  ),
};

const DETAILS: Detail[] = [PERFORMANCE, SCORE, EXPENSES, SESSION, INSIGHTS, RECENT];

/* ─── The cell ─── */

const wipe: Variants = { off: { x: "-101%" }, on: { x: "0%" } };
const wipeIn: Variants = { off: { x: "101%" }, on: { x: "0%" } };
const head: Variants = { off: { opacity: 0 }, on: { opacity: [0, 1, 1, 0] } };
const inked: Variants = { off: { opacity: 0 }, on: { opacity: 1 } };
const faded: Variants = { off: { opacity: 1 }, on: { opacity: 0 } };

/** Corner ticks of the detail's view, as a crop on a sheet is marked. */
function Ticks() {
  const t = 7;
  return (
    <path
      d={`M0.5 ${t}V0.5H${t}M${W - t} 0.5H${W - 0.5}V${t}M${W - 0.5} ${H - t}V${H - 0.5}H${W - t}M${t} ${H - 0.5}H0.5V${H - t}`}
      fill="none"
      stroke="var(--schem-3)"
      strokeWidth={0.8}
    />
  );
}

export function FeatureDetail({ index, delay = 0 }: { index: number; delay?: number }) {
  const d = DETAILS[index];
  if (!d) return null;
  const plot = { duration: 1.15, ease: DRAW, delay };
  const ink = delay + 0.85;
  return (
    <motion.div
      aria-hidden
      className="courtsy-detail relative mb-7"
      initial="off"
      whileInView="on"
      viewport={{ once: true, margin: "0px 0px -80px 0px" }}
    >
      <div className="relative w-full" style={{ aspectRatio: `${W} / ${H}` }}>
        {/* The outline, wiped in under a plotter head. */}
        <motion.div className="absolute inset-0 overflow-hidden" variants={wipe} transition={plot}>
          <motion.div className="absolute inset-0" variants={wipeIn} transition={plot}>
            <svg viewBox={`0 0 ${W} ${H}`} className="absolute inset-0 h-full w-full" fill="none" style={{ overflow: "visible" }}>
              <Ticks />
              {d.outline}
              {d.fade && (
                <motion.g variants={faded} transition={{ duration: 0.5, delay: ink }}>
                  {d.fade}
                </motion.g>
              )}
            </svg>
          </motion.div>
        </motion.div>
        {/* The plotter head on the wipe's edge: a full-width slider carrying
            it at its right edge, moved with the wipe, unclipped. */}
        <motion.div className="pointer-events-none absolute inset-0" variants={wipe} transition={plot}>
          <motion.span
            className="courtsy-detail-head"
            variants={head}
            transition={{ duration: 1.15, delay, times: [0, 0.06, 0.8, 1] }}
          />
        </motion.div>
        {/* The finished figures, inked over their drawing. */}
        <motion.svg
          viewBox={`0 0 ${W} ${H}`}
          className="absolute inset-0 h-full w-full"
          fill="none"
          style={{ overflow: "visible" }}
          variants={inked}
          transition={{ duration: 0.55, delay: ink, ease: "easeOut" }}
        >
          {d.ink}
        </motion.svg>
      </div>
      <div className="mono-label mt-3 flex items-center justify-between" style={{ fontSize: "0.52rem", color: "var(--schem)" }}>
        <span>
          Detail {String(index + 1).padStart(2, "0")} · {d.caption}
        </span>
        {d.see && <span style={{ color: "var(--tone-fg-3)" }}>See 03 · Screen {d.see}</span>}
      </div>
    </motion.div>
  );
}
