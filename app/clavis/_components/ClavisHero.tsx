"use client";

import { motion } from "framer-motion";
import { memo, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";

import { Button } from "@/components/Button";
import { ClavisWaitlistButton } from "@/components/ClavisWaitlistButton";
import { PlateInner } from "@/components/Plate";
import { Dimension } from "@/components/schematic/Dimension";
import { DraftHeadline } from "@/components/schematic/DraftHeadline";

import { StatusChip, Tag } from "./brand";
import { HERO_HEADLINE, HERO_LEDE, HERO_STATUS, HERO_TAGS, META_ITEMS } from "./content";
import { Dashboard, type Skin } from "./Dashboard";
import { HeroLens } from "./HeroLens";
import { PipelineOverlay } from "./Pipeline";

/**
 * The Clavis hero is the page's one lens moment. The finished surface is the
 * claim and the product's dashboard; under the lens the same hero is a
 * drawing, and the dashboard's regions turn out to be stations on a pipeline
 * (guest → WhatsApp → AI draft → approval → PMS → folio/GST → Razorpay).
 *
 * LAYOUT CONTRACT. `HeroLayout` renders BOTH layers: skin "ui" is the
 * surface, skin "drawing" is what the lens shows. They share every wrapper,
 * class, padding and type size; only colours, border styles and the motion
 * wrappers differ, and motion settles to no offset. Keep any change to
 * one inside HeroLayout so the other follows, or the drawing will drift off
 * the thing it is a drawing of. Nothing in the hero moves with the scroll for
 * the same reason.
 */

const EASE = [0.22, 1, 0.36, 1] as const;
const LH = 0.92;
const H1_STYLE: CSSProperties = {
  fontFamily: "var(--font-jakarta), system-ui, sans-serif",
  fontWeight: 800,
  letterSpacing: "-0.035em",
};
/* Size by class, not inline, so it can follow the layout: full width on one
   column, the left column's measure from lg. Both skins use it. */
const H1_SIZE = "text-[length:clamp(2.3rem,7.2vw,4.6rem)] lg:text-[length:clamp(2.3rem,4.5vw,4.6rem)]";

/** Fades in on the surface; a plain box in the drawing (already "there"). */
function Reveal({
  skin,
  show,
  delay = 0,
  y = 12,
  className,
  style,
  children,
  ...rest
}: {
  skin: Skin;
  show: boolean;
  delay?: number;
  y?: number;
  className?: string;
  style?: CSSProperties;
  children: ReactNode;
  "data-hero-figure"?: string;
}) {
  if (skin === "drawing") {
    return (
      <div className={className} style={style}>
        {children}
      </div>
    );
  }
  return (
    <motion.div
      className={className}
      style={style}
      initial={{ opacity: 0, y }}
      animate={show ? { opacity: 1, y: 0 } : { opacity: 0, y }}
      transition={{ duration: 0.8, delay, ease: EASE }}
      {...rest}
    >
      {children}
    </motion.div>
  );
}

function Note({ children, style }: { children: ReactNode; style?: CSSProperties }) {
  return (
    <span className="schem-label pointer-events-none absolute whitespace-nowrap" style={style}>
      {children}
    </span>
  );
}

/** The drawing's copy of a 48px button: same box, dashed. */
function DrawnButton({ children }: { children: string }) {
  return (
    <span
      className="relative inline-flex items-center justify-center"
      style={{ height: 48, paddingInline: 28, border: "1px dashed var(--schem)" }}
    >
      <span className="mono-label" style={{ color: "var(--schem)" }}>
        {children}
      </span>
      <Note style={{ left: 0, top: -17 }}>48 px</Note>
    </span>
  );
}

/** The drawing's copy of a Dimension: drawn already, on the blueprint. */
function DrawnDim({ axis, label, style, className }: { axis: "h" | "v"; label: string; style: CSSProperties; className?: string }) {
  const h = axis === "h";
  return (
    <div className={`absolute ${className ?? ""}`} style={{ ...(h ? { height: 12 } : { width: 12 }), color: "var(--schem)", ...style }}>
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
        className="schem-label absolute"
        style={{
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

const DIM_TOP = "Illustrative · drawn in code";
const DIM_SIDE = "Web · mobile · WhatsApp";

function Copy({ skin, ready }: { skin: Skin; ready: boolean }) {
  const d = skin === "drawing";
  return (
    <div className="relative">
      <Reveal skin={skin} show={ready} className="mb-9 flex flex-wrap items-center gap-2">
        <StatusChip drawing={d}>{HERO_STATUS}</StatusChip>
        {HERO_TAGS.map((t) => (
          <Tag key={t} drawing={d}>
            {t}
          </Tag>
        ))}
      </Reveal>

      {d ? (
        <div className="relative">
          <div
            className={`draft uppercase schem-outline ${H1_SIZE}`}
            style={{ ...H1_STYLE, lineHeight: LH, "--lh": LH } as CSSProperties}
          >
            <span className="draft-guides is-static" />
            {HERO_HEADLINE.map((l) => (
              <span key={l} className="draft-line">
                {l}
              </span>
            ))}
          </div>
          <Note style={{ left: 0, top: -22 }}>H1 · Jakarta 800 · track −0.035em · LH 0.92</Note>
          <span
            aria-hidden
            className="absolute"
            style={{ left: -14, top: "0.12em", bottom: "0.06em", width: 1, background: "var(--schem-2)" }}
          />
        </div>
      ) : (
        <DraftHeadline
          as="h1"
          lines={HERO_HEADLINE}
          lh={LH}
          className={`uppercase ${H1_SIZE}`}
          style={{ ...H1_STYLE, color: "var(--tone-fg)" }}
          active={ready}
          amount={0.05}
          xray={false}
        />
      )}

      <Reveal skin={skin} show={ready} delay={0.85} className="relative mt-8 max-w-[50ch]">
        <p
          className="leading-relaxed"
          style={{ fontSize: "1.06rem", color: d ? "var(--schem)" : "var(--tone-fg-2)" }}
        >
          {HERO_LEDE}
        </p>
        {d && (
          <>
            <span
              aria-hidden
              className="absolute left-0 right-0"
              style={{ bottom: -10, height: 1, background: "var(--schem-2)" }}
            />
            <Note style={{ right: 0, bottom: -26 }}>Measure · 50ch</Note>
          </>
        )}
      </Reveal>

      <Reveal skin={skin} show={ready} delay={1} className="mt-10 flex flex-wrap items-center gap-3">
        {d ? (
          <>
            <DrawnButton>Request Early Access</DrawnButton>
            <DrawnButton>See how it works</DrawnButton>
          </>
        ) : (
          <>
            <ClavisWaitlistButton>Request Early Access</ClavisWaitlistButton>
            <Button href="#fewer-mistakes" variant="outline">
              See how it works
            </Button>
          </>
        )}
      </Reveal>
    </div>
  );
}

/**
 * The dashboard as a lit instrument on the night. It arrives the way
 * everything on this site does, from its drawing to the finished thing:
 *
 *   1. its construction frame is drafted, the lines running past the
 *      corners as a draughtsman's do;
 *   2. the screen's own drawing (the lens's skin of it, box for box) is
 *      plotted down the frame under a scan line;
 *   3. the ink follows, wiped in left to right behind a luminous head, as
 *      the giant titles are inked, and covers the drawing;
 *   4. the screen's light falls on the slate around it.
 *
 * All four are CSS transitions on transforms and opacity (clavis.css, .ch-*),
 * so the compositor runs them; the drawing is hidden once it is covered. The
 * lens skin is the same box with none of that: no wrapper here adds a size,
 * so the lens stays registered.
 */
function Figure({ skin, lit }: { skin: Skin; lit: boolean }) {
  const d = skin === "drawing";
  if (d) {
    return (
      <div className="relative">
        <DrawnDim axis="h" label={DIM_TOP} style={{ left: 0, right: 0, top: -30 }} />
        <DrawnDim axis="v" label={DIM_SIDE} className="hidden lg:block" style={{ top: 0, bottom: 0, left: -30 }} />
        <div>
          <Dashboard skin="drawing" />
        </div>
        <PipelineOverlay />
      </div>
    );
  }
  return (
    <div className="relative" data-hero-figure="">
      <Dimension axis="h" label={DIM_TOP} delay={2.1} style={{ left: 0, right: 0, top: -30 }} />
      <Dimension axis="v" label={DIM_SIDE} delay={2.25} className="hidden lg:block" style={{ top: 0, bottom: 0, left: -30 }} />
      <div className={`ch-instrument ${lit ? "is-on" : ""}`}>
        <span aria-hidden className="ch-cons">
          <span className="ch-c ch-c-t" />
          <span className="ch-c ch-c-r" />
          <span className="ch-c ch-c-b" />
          <span className="ch-c ch-c-l" />
        </span>
        {/* The screen's drawing, plotted before it is inked. */}
        <div aria-hidden className="ch-plan" data-xray-skip>
          <div className="ch-plan-in">
            <Dashboard skin="drawing" />
          </div>
        </div>
        {/* The plotter's scan line and the ink's head: full-size sliders that
            move in step with the two wipes, their edges drawn by ::after. */}
        <span aria-hidden className="ch-scan" data-xray-skip />
        <span aria-hidden className="ch-inkhead" data-xray-skip />
        <div className="ch-wipe">
          <div className="ch-wipe-in">
            <div
              role="img"
              aria-label="Illustrative Clavis dashboard for a hotel: occupancy, rates, room status, the AI agent feed and a paid folio. Figures are examples."
            >
              <Dashboard skin="ui" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function Rail({ skin, ready, lensOn }: { skin: Skin; ready: boolean; lensOn: boolean }) {
  const d = skin === "drawing";
  return (
    <Reveal skin={skin} show={ready} delay={1.2} y={0} className="relative pb-7 md:pb-8">
      <PlateInner>
        <div
          className="flex flex-col gap-5 pt-5 md:flex-row md:items-end md:justify-between"
          style={{ borderTop: d ? "1px solid var(--schem-2)" : "1px solid var(--tone-line)" }}
        >
          <dl className="m-0 grid grid-cols-1 gap-4 sm:grid-cols-3 sm:gap-10">
            {META_ITEMS.map((m) => (
              <div key={m.label} className="flex flex-col gap-1.5">
                <dt className="mono-label" style={{ color: d ? "var(--schem)" : "var(--tone-fg-4)", fontSize: "0.56rem" }}>
                  {m.label}
                </dt>
                <dd className="m-0" style={{ fontSize: "0.92rem", color: d ? "var(--schem-2)" : "var(--tone-fg-2)" }}>
                  {m.value}
                </dd>
              </div>
            ))}
          </dl>
          <span
            aria-hidden
            className="hidden items-center gap-2 md:mr-[104px] md:flex"
            style={{ color: d ? "var(--schem)" : "var(--tone-fg-4)" }}
          >
            <span className="mono-label" style={{ fontSize: "0.54rem" }}>
              {d || lensOn ? "Move to inspect" : "Scroll"}
            </span>
            <span className="block h-px w-6" style={{ background: "currentColor" }} />
          </span>
        </div>
      </PlateInner>
    </Reveal>
  );
}

/* Memoised: the lens refits on resize, and that must not re-render the copy
   (it holds the early-access dialog) or the drawing. */
const HeroLayout = memo(function HeroLayout({
  skin,
  ready,
  lit = false,
  lensOn = false,
}: {
  skin: Skin;
  ready: boolean;
  /** The instrument has come into view: plot it, then ink it. */
  lit?: boolean;
  lensOn?: boolean;
}) {
  return (
    <div
      className={`relative flex flex-col ${skin === "drawing" ? "h-full" : "min-h-[100svh]"}`}
      style={{ paddingTop: "clamp(112px, 16vh, 168px)" }}
    >
      <div className="relative flex flex-1 items-center pb-14 md:pb-16">
        <PlateInner className="w-full">
          <div className="grid grid-cols-1 items-center gap-16 lg:grid-cols-[0.9fr_1.1fr]">
            <Copy skin={skin} ready={ready} />
            <Figure skin={skin} lit={lit} />
          </div>
        </PlateInner>
      </div>
      <Rail skin={skin} ready={ready} lensOn={lensOn} />
    </div>
  );
});

function Corner({ pos }: { pos: "tl" | "tr" | "bl" | "br" }) {
  const d = { tl: "M1 11L1 1L11 1", tr: "M1 1L11 1L11 11", br: "M11 1L11 11L1 11", bl: "M11 11L1 11L1 1" }[pos];
  const cls = {
    tl: "top-5 left-3 md:left-6",
    tr: "top-5 right-3 md:right-6",
    bl: "bottom-5 left-3 md:left-6",
    br: "bottom-5 right-3 md:right-6",
  }[pos];
  return (
    <svg
      aria-hidden
      className={`pointer-events-none absolute ${cls}`}
      width="14"
      height="14"
      viewBox="0 0 13 13"
      fill="none"
      style={{ color: "var(--schem-2)" }}
    >
      <path d={d} stroke="currentColor" strokeWidth="1.2" />
    </svg>
  );
}

type LensFit = { radius: number; wander: { x: [number, number]; y: [number, number] } };

export function ClavisHero() {
  const ref = useRef<HTMLElement>(null);
  const [ready, setReady] = useState(false);
  const [lit, setLit] = useState(false);
  const [lensOn, setLensOn] = useState(false);
  const [fit, setFit] = useState<LensFit>({ radius: 150, wander: { x: [0.62, 0.86], y: [0.36, 0.66] } });

  // No cold open on this page: start plotting once the first frame is up.
  useEffect(() => {
    const id = requestAnimationFrame(() => setReady(true));
    return () => cancelAnimationFrame(id);
  }, []);

  // The instrument is plotted and inked when it is on screen: at once beside
  // the claim on a wide screen, and on a phone, where it sits below the
  // claim, as it scrolls up into view rather than unseen at load.
  useEffect(() => {
    if (!ready) return;
    const fig = ref.current?.querySelector<HTMLElement>("[data-hero-figure]");
    if (!fig) return;
    const io = new IntersectionObserver(
      (entries) => {
        const e = entries[entries.length - 1];
        if (e.isIntersecting && e.intersectionRatio >= 0.3) {
          setLit(true);
          io.disconnect();
        }
      },
      { threshold: [0, 0.3] },
    );
    io.observe(fig);
    return () => io.disconnect();
  }, [ready]);

  // The lens arrives once the screen is inked: the claim and the finished
  // instrument first, then what is underneath it.
  useEffect(() => {
    if (!lit) return;
    const t = window.setTimeout(() => setLensOn(true), 2900);
    return () => window.clearTimeout(t);
  }, [lit]);

  // Keep the idle lens over the dashboard wherever the layout puts it.
  useEffect(() => {
    const stage = ref.current;
    const fig = stage?.querySelector<HTMLElement>("[data-hero-figure]");
    if (!stage || !fig) return;
    const update = () => {
      const s = stage.getBoundingClientRect();
      const f = fig.getBoundingClientRect();
      if (!s.width || !s.height) return;
      const fx = f.left - s.left;
      const fy = f.top - s.top;
      const mobile = window.innerWidth < 768;
      const next: LensFit = {
        radius: mobile ? 104 : 150,
        wander: {
          x: [(fx + f.width * 0.3) / s.width, (fx + f.width * 0.72) / s.width],
          y: [(fy + f.height * 0.3) / s.height, (fy + f.height * 0.8) / s.height],
        },
      };
      // Only a real change is worth a render.
      setFit((prev) =>
        prev.radius === next.radius &&
        [0, 1].every(
          (i) =>
            Math.abs(prev.wander.x[i] - next.wander.x[i]) < 0.002 &&
            Math.abs(prev.wander.y[i] - next.wander.y[i]) < 0.002,
        )
          ? prev
          : next,
      );
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(stage);
    return () => ro.disconnect();
  }, [lensOn]);

  return (
    <section ref={ref} data-tone="night" className="plate plate-night ch-hero relative overflow-hidden">
      {/* Without JS the screen would stay behind its wipe. */}
      <noscript
        dangerouslySetInnerHTML={{
          __html:
            '<style>[data-theme="clavis"] .ch-wipe,[data-theme="clavis"] .ch-wipe-in{transform:none!important}[data-theme="clavis"] .ch-plan,[data-theme="clavis"] .ch-inkhead{display:none!important}</style>',
        }}
      />
      <div aria-hidden className="ch-atmos" />
      <Corner pos="tl" />
      <Corner pos="tr" />
      <Corner pos="bl" />
      <Corner pos="br" />

      <HeroLayout skin="ui" ready={ready} lit={lit} lensOn={lensOn} />

      <HeroLens active={lensOn} radius={fit.radius} wander={fit.wander} label="Schematic · the pipeline">
        <HeroLayout skin="drawing" ready />
      </HeroLens>
    </section>
  );
}
