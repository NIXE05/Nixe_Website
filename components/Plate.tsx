"use client";

import { motion, useInView } from "framer-motion";
import { useEffect, useRef, type CSSProperties, type ReactNode, type RefObject } from "react";

import { ParallaxLayer } from "@/components/ParallaxLayer";
import { DraftHeadline } from "@/components/schematic/DraftHeadline";

/** `night` is the luminous blueprint used by the cinematic set pieces. */
export type Tone = "paper" | "bone" | "ink" | "night";

/** A plate's vertical rhythm. Exported for drawings that must sit exactly
 *  over a plate's contents (an Exposure's bath). */
export const PLATE_PAD = "clamp(88px, 13vh, 168px)";

/** The drafting lattice's major pitch, px. Must equal --grid-l in
 *  app/styles/daylight.css (the 40px minor pitch divides it). */
const GRID_MAJOR = 200;

/**
 * Registers a plate's drafting grid to the PAGE rather than to the plate:
 * publishes `--grid-y`, the offset that puts the lattice's lines at page y =
 * 200k, so the grid runs on unbroken from one plate into the next (About's
 * paper, the ink flooding into it, Contact, the footer). Measured on mount
 * and whenever the page's height changes, never per frame.
 */
export function useGridPhase(ref: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let last = "";
    const apply = () => {
      const top = el.getBoundingClientRect().top + window.scrollY;
      const y = `${(((-top % GRID_MAJOR) + GRID_MAJOR) % GRID_MAJOR).toFixed(1)}px`;
      if (y !== last) {
        last = y;
        el.style.setProperty("--grid-y", y);
      }
    };
    apply();
    const ro = new ResizeObserver(apply);
    ro.observe(document.body);
    return () => ro.disconnect();
  }, [ref]);
}

interface PlateProps {
  id?: string;
  tone: Tone;
  /**
   * Chapter number ("01"). When set, the plate gets its decorative depth layer:
   * a soft wash and an oversized watermark numeral that drift against the page
   * as it scrolls. Omit it for plates that supply their own (Services animates
   * a numeral per pinned panel).
   */
  index?: string;
  /** Skip the default vertical rhythm (the pinned Services plate sizes itself). */
  bare?: boolean;
  /**
   * Marks a plate that pins itself for a stretch of scroll. The nav reads it
   * (`[data-pinned]`) and stops auto-hiding while the plate covers the viewport,
   * because with nothing else on screen moving, a vanishing nav reads as a fault.
   */
  pinned?: boolean;
  /**
   * Draws the sheet's frame: corner brackets at the plate's top corners, the
   * hero's own frame carried down the page, so the homepage's plates read as
   * the sheets of one drawing set. Static and aria-hidden.
   */
  frame?: boolean;
  className?: string;
  style?: CSSProperties;
  children: ReactNode;
}

/** One corner of a sheet's frame (the hero's bracket, in the plate's ink).
 *  Exported for drawings that mirror a framed plate (an Exposure's bath). */
export function SheetCorner({ at }: { at: "tl" | "tr" }) {
  return (
    <svg
      className={`sheet-corner sheet-corner--${at}`}
      width="18"
      height="18"
      viewBox="0 0 13 13"
      fill="none"
      aria-hidden
    >
      <path d={at === "tl" ? "M1 11L1 1L11 1" : "M1 1L11 1L11 11"} stroke="currentColor" strokeWidth="1.2" />
    </svg>
  );
}

/**
 * A section is a PLATE: an opaque slab of colour with a hard edge against its
 * neighbours. This deliberately replaces the old SectionMorph/BackgroundMorph
 * pair, where every section was transparent over a shared 3D world and the page
 * colour was interpolated continuously — sections bled into one another by
 * design. Now each one paints its own background and stops dead at its border.
 *
 * `tone` publishes CSS variables (--tone-fg, --tone-line, …) that descendants
 * read instead of hard-coding ink colours, so the same markup stays legible
 * whether the plate is paper or near-black.
 *
 * Nothing here transforms its children — `position: sticky` inside a plate
 * works, which is what the pinned Services section relies on.
 */
export function Plate({
  id,
  tone,
  index,
  bare = false,
  pinned = false,
  frame = false,
  className,
  style,
  children,
}: PlateProps) {
  const ref = useRef<HTMLElement>(null);
  useGridPhase(ref);
  return (
    <section
      ref={ref}
      id={id}
      data-tone={tone}
      data-pinned={pinned ? "" : undefined}
      className={`plate plate-${tone} ${className ?? ""}`}
      style={
        bare
          ? style
          : {
              paddingTop: PLATE_PAD,
              paddingBottom: PLATE_PAD,
              ...style,
            }
      }
    >
      {/* zIndex -1 keeps the decor above the plate's own background but beneath
          the in-flow content, so children need no wrapper or stacking fixes. */}
      {index && (
        <ParallaxLayer travel={54} style={{ zIndex: -1 }}>
          <div
            className="absolute"
            style={{
              right: "-8%",
              top: "8%",
              width: "60%",
              height: "70%",
              background:
                "radial-gradient(circle at 50% 50%, var(--tone-fill), transparent 70%)",
            }}
          />
          <span
            className="absolute select-none"
            style={{
              right: "1.5%",
              bottom: "4%",
              fontFamily: "var(--font-jakarta), system-ui, sans-serif",
              fontSize: "clamp(8rem, 19vw, 20rem)",
              fontWeight: 800,
              lineHeight: 0.78,
              letterSpacing: "-0.06em",
              color: "var(--tone-fg)",
              opacity: 0.035,
            }}
          >
            {index}
          </span>
        </ParallaxLayer>
      )}
      {frame && (
        <>
          <SheetCorner at="tl" />
          <SheetCorner at="tr" />
        </>
      )}
      {children}
    </section>
  );
}

/** Standard inner width + gutters. Every plate uses the same measure. */
export function PlateInner({
  className,
  style,
  children,
}: {
  className?: string;
  style?: CSSProperties;
  children: ReactNode;
}) {
  return (
    <div
      className={`px-6 md:px-10 max-w-[1440px] mx-auto ${className ?? ""}`}
      style={style}
    >
      {children}
    </div>
  );
}

interface SectionHeadProps {
  /** "01" */
  index: string;
  /** "SELECTED WORK" */
  label: string;
  /** One entry per headline line — each reveals on its own beat. */
  headline: string[];
  /** Short right-aligned note that sits opposite the headline. */
  kicker?: string;
  className?: string;
}

/**
 * SectionHead as its own drawing, for an Exposure's bath (the plate before
 * it has developed): the rule drawn, the headline as its outline on its
 * cap and baseline guides, the kicker in the drawing's ink. Static and
 * aria-hidden; nothing in it is a heading.
 *
 * LAYOUT CONTRACT: every box mirrors SectionHead's below (the rail's flex
 * row and pb-4, the headline block's pt-10/md:pt-14 and flex direction, the
 * kicker's measure and padding), and each headline line is a block of the
 * same type, so the drawing sits exactly under the finished head.
 */
export function SectionHeadDrawing({
  index,
  label,
  headline,
  kicker,
  className,
}: SectionHeadProps) {
  return (
    <div className={className}>
      <div className="relative flex items-baseline justify-between gap-6 pb-4">
        <span
          className="absolute bottom-0 left-0 right-0 h-px"
          style={{ background: "var(--tone-line)" }}
        />
        <span className="mono-label" style={{ color: "var(--schem)" }}>
          {index} / {label}
        </span>
        <span className="mono-label" style={{ color: "var(--tone-fg-4)", fontSize: "0.58rem" }}>
          NIXE
        </span>
      </div>
      <div className="flex flex-col gap-6 pt-10 md:pt-14 md:flex-row md:items-end md:justify-between">
        <div
          className="draft sh-drawn display-xl uppercase"
          style={{ lineHeight: 0.95, "--lh": 0.95 } as CSSProperties}
        >
          <span className="draft-guides is-static" />
          {headline.map((line, i) => (
            <span key={`${line}-${i}`} className="draft-line">
              <span className="sh-outline">{line}</span>
            </span>
          ))}
        </div>
        {kicker && (
          <p
            className="max-w-[34ch] text-sm leading-relaxed md:pb-3 md:text-right"
            style={{ color: "var(--tone-fg-3)" }}
          >
            {kicker}
          </p>
        )}
      </div>
    </div>
  );
}

/**
 * The consistent chrome every plate opens with: a hairline rule carrying the
 * chapter index on the left and the chapter name on the right, then the
 * headline beneath it. Identical framing across sections is what lets the
 * *contents* differ wildly without the page falling apart.
 */
export function SectionHead({
  index,
  label,
  headline,
  kicker,
  className,
}: SectionHeadProps) {
  const railRef = useRef<HTMLDivElement>(null);
  const railSeen = useInView(railRef, { once: true, margin: "0px 0px -80px 0px" });
  return (
    <div className={className}>
      {/* Index rail */}
      <motion.div
        ref={railRef}
        className="relative flex items-baseline justify-between gap-6 pb-4"
        initial={{ opacity: 0 }}
        animate={{ opacity: railSeen ? 1 : 0 }}
        transition={{ duration: 0.6 }}
      >
        {/* The rule is drawn, left to right, rather than simply present. It is
            triggered by the rail, not by itself: at scaleX(0) the rule has no
            area, and an observer watching it never fires. */}
        <motion.span
          aria-hidden
          className="absolute bottom-0 left-0 right-0 h-px origin-left"
          style={{ background: "var(--tone-line)" }}
          initial={{ scaleX: 0 }}
          animate={{ scaleX: railSeen ? 1 : 0 }}
          transition={{ duration: 1.1, ease: [0.16, 1, 0.3, 1] }}
        />
        <span className="mono-label" style={{ color: "var(--tone-fg-3)" }}>
          {index} / {label}
        </span>
        <span
          className="mono-label"
          style={{ color: "var(--tone-fg-4)", fontSize: "0.58rem" }}
        >
          NIXE
        </span>
      </motion.div>

      {/* Headline + kicker */}
      <div className="flex flex-col gap-6 pt-10 md:pt-14 md:flex-row md:items-end md:justify-between">
        <DraftHeadline
          as="h2"
          lines={headline}
          lh={0.95}
          className="display-xl uppercase"
          style={{ color: "var(--tone-fg)" }}
        />

        {kicker && (
          <motion.p
            className="max-w-[34ch] text-sm leading-relaxed md:pb-3 md:text-right"
            style={{ color: "var(--tone-fg-3)" }}
            initial={{ opacity: 0, y: 10 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-80px" }}
            transition={{ duration: 0.7, delay: 0.25 }}
          >
            {kicker}
          </motion.p>
        )}
      </div>
    </div>
  );
}
