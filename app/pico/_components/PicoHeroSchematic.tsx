"use client";

import type { CSSProperties, ReactNode } from "react";

/**
 * What the /pico hero lens sees: a cutaway. The two phones are drawn in
 * outline over the hero's own drawing, with their interface regions dashed in
 * where the screenshots have them, and through the glass you can see the one
 * thing the screenshots cannot show: where the books actually are.
 *
 *   01  your books, on this iPhone (SwiftData, no account)
 *   02  mirrored to your own private CloudKit database, if you are signed in;
 *       Apple's infrastructure, and we cannot read it
 *   03  NIXE server: none. We never receive any of it, and no request the app
 *       makes carries a body
 *
 * All of it is stated on /pico (plate 06 and the datasheet). Deliberately NOT
 * here: the exchange-rate download, which is disclosed in the privacy policy
 * and not sold as a feature, and so no list of the app's read-only requests
 * either, because a list without it would read as complete. iPhone only.
 *
 * LAYOUT CONTRACT: this mirrors PicoHero (_components/PicoHero.tsx: the
 * section's padding and centring, PlateInner, the grid, chip, headline, both
 * paragraphs, the 48px buttons, the phone row with its widths and the second
 * phone's 56px drop, the dimensions, the figure block and each phone's
 * construction marks). The class strings live in PICO_HERO so both sides use the same ones.
 * The interface regions are measured off screen-1.png and screen-2.png as
 * percentages of the phone; retake those screenshots and re-measure them.
 */

export const PICO_HERO_LINES = ["A calm,", "precise home", "for your", "money."];
export const PICO_HERO_LH = 0.94;
export const PICO_HERO_H1: CSSProperties = {
  fontFamily: "var(--font-jakarta), system-ui, sans-serif",
  fontSize: "clamp(2.4rem, 5.6vw, 5.4rem)",
  fontWeight: 800,
  letterSpacing: "-0.035em",
};
export const PICO_HERO_LEDE =
  "Every account in one wallet. Entries in seconds, or without opening the app at all. Budgets that show their pace, and a net worth that never invents a past it does not have. Pico is a personal finance app for iPhone that treats the decimal place as the point.";
export const PICO_HERO_ASIDE =
  "A pico is a trillionth: the smallest unit anyone bothers to name. Money is the domain where small errors compound, so the name is the promise.";
export const PICO_HERO_PAD: CSSProperties = {
  paddingTop: "clamp(140px, 18vh, 210px)",
  paddingBottom: "clamp(80px, 10vh, 120px)",
};
export const PICO_HERO_CHIP = "TestFlight beta · iOS 26";
export const PICO_HERO = {
  inner: "relative z-10 w-full",
  grid: "grid grid-cols-1 items-center gap-14 lg:grid-cols-[1.05fr_0.95fr] lg:gap-20",
  phones: "flex items-start justify-center gap-5 lg:justify-end",
  phoneA: "relative w-[68%] max-w-[244px] sm:w-[46%]",
  phoneB: "relative hidden w-[46%] max-w-[244px] sm:block",
  /** Phone B sits this much lower than phone A. */
  drop: 56,
  /** Where the phone's two dimensions sit, px from its screen: clear of the
   *  corner brackets, which stand 20px off it (bezel 8 + 12). */
  dimH: -46,
  dimV: -42,
  /** gap-5 */
  gap: 20,
  ratio: "1206 / 2622",
} as const;

/* ─── Interface regions, as % of the phone (measured off the captures) ─── */

export type Box = { x: number; y: number; w: number; h: number; r?: number | string };
type Label = { x: number; y: number; t: string; right?: boolean };

export const HOME_UI: Box[] = [
  { x: 36.3, y: 8.6, w: 28, h: 2.4, r: 4 }, // ledger picker
  { x: 24.2, y: 13.7, w: 51.6, h: 4.3, r: 999 }, // month pill
  { x: 4, y: 21.7, w: 91.7, h: 20.9, r: 14 }, // left to spend
  { x: 8, y: 31.4, w: 84, h: 0.7, r: 2 }, // its pace bar
  { x: 4, y: 49, w: 91.7, h: 14.4, r: 14 }, // owed
  { x: 4, y: 70, w: 34.8, h: 14.6, r: 12 }, // bills
  { x: 41.9, y: 70, w: 34.8, h: 14.6, r: 12 },
  { x: 79.8, y: 70, w: 20.2, h: 14.6, r: "12px 0 0 12px" },
  { x: 5.6, y: 84, w: 88.8, h: 5.7, r: 999 }, // quick bar
  { x: 5.6, y: 90.4, w: 88.8, h: 7.9, r: 999 }, // tab bar
];
const HOME_LABELS: Label[] = [
  { x: 8, y: 23.5, t: "Left to spend" },
  { x: 4, y: 46.4, t: "Owed" },
  { x: 4, y: 67.5, t: "Upcoming bills" },
];

export const WALLET_UI: Box[] = [
  { x: 70.8, y: 7.1, w: 24.9, h: 4.9, r: 999 }, // + account
  { x: 4, y: 14.1, w: 38, h: 3.9, r: 3 }, // title
  { x: 76.4, y: 20.3, w: 19.3, h: 2.6, r: 999 }, // ledger filter
  { x: 4, y: 25.1, w: 59, h: 5.8, r: 3 }, // net worth figure
  { x: 71.4, y: 26.4, w: 24.6, h: 6.2, r: 3 }, // its line
  { x: 4, y: 38.6, w: 91.7, h: 4, r: 3 }, // in / out
  { x: 4, y: 48, w: 91.7, h: 18.9, r: 14 }, // cash card
  { x: 4, y: 72.7, w: 91.7, h: 11.3, r: "14px 14px 0 0" }, // bank card, under the bar
  { x: 5.6, y: 84, w: 88.8, h: 5.7, r: 999 },
  { x: 5.6, y: 90.4, w: 88.8, h: 7.9, r: 999 },
];
const WALLET_LABELS: Label[] = [
  { x: 4, y: 21, t: "Total net worth" },
  { x: 4, y: 45.5, t: "Cash" },
  { x: 4, y: 70.1, t: "Bank" },
];

/**
 * The sheet's figure block, as the globe's is (FIG. 04): which figure this
 * is, a rule that fills while the phones are plotted and exposed, and what
 * the figures are. Right-aligned over the second phone, on wide screens
 * only; below that the caption under the first phone says the same. `still`
 * is its finished state, for the lens.
 *
 * Sources: CLAUDE.md's record of the captures (iPhone 17 Pro, iOS 26.5);
 * the two figures are screen-1.png (Home) and screen-2.png (the wallet).
 */
export function HeroFigure({ still = false }: { still?: boolean }) {
  return (
    <span className={`pk-fig mono-label ${still ? "is-still" : ""}`} aria-hidden>
      <span className="pk-fig-hot">Fig. 01</span>
      <span className="pk-fig-lit">Home · Wallet</span>
      <span className="pk-fig-rule">
        <span className="pk-fig-fill" />
        <span className="pk-fig-head" />
      </span>
      <span className="pk-fig-state">
        <span className="pk-fig-run">
          Exposure · <span className="pk-fig-pct" />%
        </span>
        <span className="pk-fig-done">Exposure · complete</span>
      </span>
      <span className="pk-fig-dim">Simulator captures</span>
      <span className="pk-fig-dim">iPhone 17 Pro · iOS 26.5</span>
    </span>
  );
}

/* ─── Drawing parts ─── */

function Note({ children, style }: { children: ReactNode; style?: CSSProperties }) {
  return (
    <span className="schem-label absolute whitespace-nowrap" style={style}>
      {children}
    </span>
  );
}

/** The surface's Dimension, already drawn: the lens shows the finished state. */
function StaticDim({
  axis = "h",
  label,
  className,
  style,
}: {
  axis?: "h" | "v";
  label: string;
  className?: string;
  style: CSSProperties;
}) {
  const h = axis === "h";
  return (
    <div
      className={`absolute ${className ?? ""}`}
      style={{ ...(h ? { height: 12 } : { width: 12 }), color: "var(--schem)", ...style }}
    >
      <svg
        width="100%"
        height="100%"
        preserveAspectRatio="none"
        viewBox={h ? "0 0 100 12" : "0 0 12 100"}
        fill="none"
        style={{ position: "absolute", inset: 0, overflow: "visible" }}
      >
        <path
          d={h ? "M0 6H100M0 0V12M100 0V12" : "M6 0V100M0 0H12M0 100H12"}
          stroke="currentColor"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      <span
        className="schem-label"
        style={{
          position: "absolute",
          left: "50%",
          top: "50%",
          transform: h ? "translate(-50%, -50%)" : "translate(-50%, -50%) rotate(-90deg)",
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

const glyph = { fill: "none", stroke: "var(--schem)", strokeWidth: 1, style: { overflow: "visible" as const, flexShrink: 0 } };

export function DbGlyph({ size = 1 }: { size?: number }) {
  return (
    <svg width={11 * size} height={12 * size} viewBox="0 0 11 12" {...glyph}>
      <ellipse cx="5.5" cy="2.4" rx="4.8" ry="1.9" />
      <path d="M0.7 2.4V9.6C0.7 10.65 2.85 11.5 5.5 11.5S10.3 10.65 10.3 9.6V2.4" />
      <path d="M0.7 6C0.7 7.05 2.85 7.9 5.5 7.9S10.3 7.05 10.3 6" />
    </svg>
  );
}

export function CloudGlyph({ size = 1 }: { size?: number }) {
  return (
    <svg width={14 * size} height={10 * size} viewBox="0 0 14 10" {...glyph}>
      <path d="M3.6 9.3H10.7A2.6 2.6 0 0 0 11.1 4.1A3.9 3.9 0 0 0 3.7 3.4A2.95 2.95 0 0 0 3.6 9.3Z" />
    </svg>
  );
}

export function ServerNone({ size = 1 }: { size?: number }) {
  return (
    <svg width={11 * size} height={12 * size} viewBox="0 0 11 12" {...glyph}>
      <rect x="0.5" y="0.5" width="10" height="11" strokeDasharray="2 1.5" />
      <path d="M-1.5 -1.5L12.5 13.5M12.5 -1.5L-1.5 13.5" />
    </svg>
  );
}

/** A labelled box over the phone, like a node on a system drawing. */
function Callout({
  n,
  title,
  lines,
  icon,
  dashed = false,
  className,
  style,
}: {
  n: string;
  title: string;
  lines: string[];
  icon: ReactNode;
  dashed?: boolean;
  className?: string;
  style?: CSSProperties;
}) {
  const tick = "2px solid var(--schem)";
  return (
    <div
      className={`relative ${className ?? ""}`}
      style={{
        padding: "6px 8px 7px",
        background: "var(--schem-bg)",
        border: `1px ${dashed ? "dashed" : "solid"} var(--schem)`,
        ...style,
      }}
    >
      <div className="flex items-center gap-1.5" style={{ lineHeight: 1.35 }}>
        {icon}
        <span className="schem-label" style={{ fontSize: "0.46rem", opacity: 0.6 }}>
          {n}
        </span>
        <span className="schem-label" style={{ fontSize: "0.6rem", letterSpacing: "0.12em" }}>
          {title}
        </span>
      </div>
      {lines.map((l) => (
        <div
          key={l}
          className="schem-label"
          style={{ fontSize: "0.48rem", letterSpacing: "0.1em", lineHeight: 1.35, marginTop: 2, opacity: 0.85 }}
        >
          {l}
        </div>
      ))}
      <span className="absolute" style={{ left: -1, top: -1, width: 7, height: 7, borderLeft: tick, borderTop: tick }} />
      <span className="absolute" style={{ right: -1, bottom: -1, width: 7, height: 7, borderRight: tick, borderBottom: tick }} />
    </div>
  );
}

const BOOKS = (
  <Callout
    n="01"
    title="Your books"
    lines={["On this iPhone", "SwiftData · no account"]}
    icon={<DbGlyph />}
  />
);
const ICLOUD = (
  <Callout
    n="02"
    title="Your iCloud"
    lines={["Private CloudKit database", "If you are signed in", "We cannot read it"]}
    icon={<CloudGlyph />}
  />
);
const NIXE_NONE = (
  <Callout
    n="03"
    title="NIXE server: none"
    lines={["We never receive any of it", "No request carries a body"]}
    icon={<ServerNone />}
    dashed
  />
);

/** A vertical link between two stacked callouts. */
function Tie({ kind, label }: { kind: "mirror" | "none"; label?: string }) {
  return (
    <div className="relative mx-auto" style={{ width: 1, height: 26 }}>
      <span
        className="absolute inset-0"
        style={
          kind === "mirror"
            ? { background: "var(--schem)" }
            : { backgroundImage: "linear-gradient(var(--schem) 50%, transparent 50%)", backgroundSize: "1px 5px" }
        }
      />
      {kind === "none" && (
        <span
          className="schem-label absolute"
          style={{ left: "50%", top: "50%", transform: "translate(-50%, -50%)", background: "var(--schem-bg)", padding: "0 2px", fontSize: "0.6rem", lineHeight: 1 }}
        >
          ✕
        </span>
      )}
      {label && (
        <span
          className="schem-label absolute whitespace-nowrap"
          style={{ left: 8, top: "50%", transform: "translateY(-50%)", fontSize: "0.46rem" }}
        >
          {label}
        </span>
      )}
    </div>
  );
}

function PhoneDrawing({
  ui,
  labels,
  fig,
  children,
}: {
  ui: Box[];
  labels: Label[];
  fig: string;
  children?: ReactNode;
}) {
  return (
    <div className="relative" style={{ width: "100%", aspectRatio: PICO_HERO.ratio }}>
      <div className="absolute inset-0 rounded-[13%/6.2%]" style={{ boxShadow: "0 0 0 1px var(--schem)" }} />
      {/* The surface's construction marks (DraftedDevice), finished. */}
      <span className="pk-marks is-still" style={{ "--bz": "8px" } as CSSProperties}>
        <span className="pk-cl pk-cl-t" />
        <span className="pk-cl pk-cl-b" />
        <span className="pk-br pk-br-tl" />
        <span className="pk-br pk-br-tr" />
        <span className="pk-br pk-br-bl" />
        <span className="pk-br pk-br-br" />
      </span>
      <span className="schem-label absolute" style={{ left: "13.5%", top: "2.6%", fontSize: "0.56rem", letterSpacing: "0.04em" }}>
        9:41
      </span>
      <span className="schem-label absolute" style={{ right: "9%", top: "2.9%", fontSize: "0.42rem", opacity: 0.7 }}>
        {fig}
      </span>
      {ui.map((b, i) => (
        <span
          key={i}
          className="absolute"
          style={{
            left: `${b.x}%`,
            top: `${b.y}%`,
            width: `${b.w}%`,
            height: `${b.h}%`,
            borderRadius: b.r ?? 10,
            border: "1px dashed var(--schem-3)",
          }}
        />
      ))}
      {labels.map((l) => (
        <span
          key={l.t}
          className="schem-label absolute whitespace-nowrap"
          style={{ left: `${l.x}%`, top: `${l.y}%`, fontSize: "0.42rem", opacity: 0.75 }}
        >
          {l.t}
        </span>
      ))}
      {children}
    </div>
  );
}

/* ─── The drawing ─── */

export function PicoHeroSchematic({ ctas }: { ctas: readonly [string, string] }) {
  const across = { left: "8%", right: "8%" } as const;

  return (
    <div className="relative flex h-full flex-col justify-center" style={PICO_HERO_PAD}>
      {/* PlateInner */}
      <div className={`${PICO_HERO.inner} px-6 md:px-10 max-w-[1440px] mx-auto`}>
        <div className={PICO_HERO.grid}>
          {/* Copy column */}
          <div>
            <div className="mb-8">
              <span
                className="mono-label inline-flex items-center gap-2 px-3 py-1.5"
                style={{ border: "1px dashed var(--schem-2)", color: "var(--schem)", fontSize: "0.58rem" }}
              >
                <span className="size-[5px] shrink-0 rounded-full" style={{ boxShadow: "inset 0 0 0 1px var(--schem)" }} />
                {PICO_HERO_CHIP}
              </span>
            </div>

            <h1
              className="draft mb-8 uppercase"
              style={{ ...PICO_HERO_H1, lineHeight: PICO_HERO_LH, "--lh": PICO_HERO_LH } as CSSProperties}
            >
              <span className="draft-guides is-static" />
              {PICO_HERO_LINES.map((l) => (
                <span key={l} className="draft-line schem-outline">
                  {l}
                </span>
              ))}
              <span
                className="absolute"
                style={{ left: -16, top: "0.14em", bottom: "0.08em", width: 1, background: "var(--schem-2)" }}
              />
            </h1>

            <p className="relative mb-6 max-w-[48ch] leading-relaxed" style={{ fontSize: "1.08rem", color: "var(--schem)" }}>
              {PICO_HERO_LEDE}
            </p>
            <p className="relative mb-10 max-w-[48ch] leading-relaxed" style={{ fontSize: "0.95rem", color: "var(--schem)", opacity: 0.8 }}>
              {PICO_HERO_ASIDE}
              <span className="absolute left-0 right-0" style={{ bottom: -10, height: 1, background: "var(--schem-2)" }} />
              <Note style={{ right: 0, bottom: -26 }}>Measure · 48ch</Note>
            </p>

            <div className="flex flex-wrap items-center gap-3">
              {ctas.map((t) => (
                <span
                  key={t}
                  className="relative inline-flex items-center justify-center"
                  style={{ height: 48, paddingInline: 28, border: "1px dashed var(--schem)" }}
                >
                  <span className="mono-label" style={{ color: "var(--schem)" }}>
                    {t}
                  </span>
                  <Note style={{ left: 0, top: -18 }}>48 px</Note>
                </span>
              ))}
            </div>
          </div>

          {/* Phone row */}
          <div className={PICO_HERO.phones}>
            <div className={PICO_HERO.phoneA}>
              <StaticDim label="9 : 19.5" style={{ left: 0, right: 0, top: PICO_HERO.dimH }} />
              <StaticDim axis="v" label="iPhone · iOS 26" className="hidden md:block" style={{ top: 0, bottom: 0, left: PICO_HERO.dimV }} />
              <PhoneDrawing ui={HOME_UI} labels={HOME_LABELS} fig="Fig. 01">
                {/* Registered to the figures the card actually sets */}
                <span className="absolute" style={{ left: "20%", top: "28.2%", width: "4%", height: 1, background: "var(--schem-2)" }} />
                <Note style={{ left: "25%", top: "27.2%", fontSize: "0.42rem" }}>Tabular figures</Note>
                <span className="hidden sm:block">
                  <Note style={{ left: "42%", top: "67.5%", fontSize: "0.42rem", opacity: 0.75 }}>Confirm when due</Note>
                </span>

                {/* Two phones: the books here, the rest on the other one */}
                <div className="absolute hidden sm:block" style={{ ...across, top: "55.5%", transform: "translateY(-50%)" }}>
                  {BOOKS}
                </div>

                {/* One phone: the whole story stacks on it */}
                <div className="absolute flex flex-col sm:hidden" style={{ ...across, top: "37%" }}>
                  {BOOKS}
                  <Tie kind="mirror" label="Mirror" />
                  {ICLOUD}
                  <Tie kind="none" />
                  {NIXE_NONE}
                </div>
              </PhoneDrawing>
            </div>

            <div className={PICO_HERO.phoneB} style={{ marginTop: PICO_HERO.drop }}>
              <HeroFigure still />
              <PhoneDrawing ui={WALLET_UI} labels={WALLET_LABELS} fig="Fig. 02">
                {/* Mirror: from the books on phone A, across the gap, into the
                    iCloud box. Phone A's box centre is at 55.5% of ITS height,
                    which is 56px higher in this phone's frame. */}
                <span
                  className="absolute"
                  style={{
                    left: `calc(-8% - ${PICO_HERO.gap}px)`,
                    width: `calc(16% + ${PICO_HERO.gap}px)`,
                    top: `calc(55.5% - ${PICO_HERO.drop}px)`,
                    height: 1,
                    background: "var(--schem)",
                  }}
                />
                <Note
                  style={{
                    left: -PICO_HERO.gap / 2,
                    top: `calc(55.5% - ${PICO_HERO.drop}px)`,
                    transform: "translate(-50%, calc(-100% - 3px))",
                    fontSize: "0.44rem",
                    background: "var(--schem-bg)",
                    padding: "0 3px",
                  }}
                >
                  Mirror →
                </Note>

                {/* …and up and out of the phone, to Apple's servers */}
                <span
                  className="absolute"
                  style={{ left: "66%", top: -34, height: `calc(55.5% - ${PICO_HERO.drop + 20 - 34}px)`, width: 1, background: "var(--schem)" }}
                />
                <span className="schem-label absolute" style={{ left: "66%", top: -40, transform: "translateX(-50%)", fontSize: "0.6rem", lineHeight: 1 }}>
                  ↑
                </span>
                <span className="absolute" style={{ left: "66%", top: -60, transform: "translateX(-50%)" }}>
                  <CloudGlyph size={1.3} />
                </span>

                <div
                  className="absolute flex flex-col"
                  style={{ ...across, top: `calc(55.5% - ${PICO_HERO.drop + 20}px)` }}
                >
                  {ICLOUD}
                  <Tie kind="none" />
                  {NIXE_NONE}
                </div>
              </PhoneDrawing>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
