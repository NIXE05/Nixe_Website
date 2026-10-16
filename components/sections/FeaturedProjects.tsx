"use client";

import { motion, useReducedMotion } from "framer-motion";
import Image from "next/image";
import { useCallback, useEffect, useRef, useState, type CSSProperties, type RefObject } from "react";

import { PLATE_PAD, Plate, PlateInner, SectionHead, SectionHeadDrawing, SheetCorner } from "@/components/Plate";
import { Exposure } from "@/components/schematic/Exposure";
import { Lens } from "@/components/schematic/Lens";
import { CardSchematic } from "@/components/sections/CardSchematic";
import { isXray, onXray } from "@/lib/xray";

type Project = {
  id: string;
  name: string;
  year: string;
  category: string;
  description: string;
  link?: string;
  /**
   * Label for the ribbon in the card's top-left. Set it on anything not yet
   * generally available. Kept as free text rather than a boolean so each card
   * states its ACTUAL status — Pico is a TestFlight beta, not "coming soon",
   * and the /pico chip and the Shipped datasheet both say so.
   */
  status?: string;
  /**
   * Renders the card muted (dimmer wash, slightly lowered opacity). Reserved for
   * products with nothing to show yet — NOT implied by `status`, or three of the
   * four cards would go grey and the signal would stop meaning anything.
   */
  comingSoon?: boolean;
  iconSrc?: string;
  /** URL shown in the browser chrome when iconKind === "browser". */
  url?: string;
  /**
   * "app"      → square iOS-app-icon styling (white rounded square + shadow). Default.
   * "wordmark" → horizontal logo rendered centered on the card bg, no container.
   * "browser"  → framed inside a browser window (for multiplatform web apps). Falls
   *              back to a typographic wordmark when the product has no logo asset.
   */
  iconKind?: "app" | "wordmark" | "browser";
};

const PROJECTS: Project[] = [
  {
    id: "courtsy",
    name: "Courtsy",
    year: "2026",
    category: "iOS App",
    description:
      "Match tracking and performance analytics for racquet sports. Live scoring, player insights, and match history.",
    link: "/courtsy",
    status: "Coming Soon",
    iconSrc: "/apps/courtsy/icon.png",
  },
  {
    id: "regia",
    name: "Regia",
    year: "2026",
    category: "Venue Management",
    description:
      "Venue management for marriage halls. Bookings, advances, itemised billing, expenses and deposits, with the books reconciled as you go.",
    link: "/regia",
    iconKind: "browser",
    url: "nixe.in/regia",
  },
  {
    id: "pico",
    name: "Pico",
    year: "2026",
    category: "iOS App",
    description:
      "Personal finance for iPhone. Every account in one wallet, budgets that show their pace, and a net worth that never invents a past. No account, no analytics, no servers of ours.",
    link: "/pico",
    status: "TestFlight Beta",
    iconSrc: "/apps/pico/icon.png",
  },
  {
    id: "clavis",
    name: "Clavis",
    year: "TBA",
    category: "Hospitality PMS",
    description:
      "AI-native hotel property management with WhatsApp guest comms, automated billing, and multi-tenant support from day one. In private development.",
    status: "Coming Soon",
    comingSoon: true,
    link: "/clavis",
    iconSrc: "/apps/clavis/wordmark-hd.png",
    iconKind: "browser",
    url: "clavis.app",
  },
];

/* ─── Colours ────────────────────────────────────────────────────────────────
   Everything here reads the plate's tone and the theme: a card on drafting
   paper is a raised sheet with a blue-cast shadow, its image well is the
   paper's own family with the drafting grid in it, and the chips keep their
   hairline borders (the card itself never has one; see CLAUDE.md "Work cards
   have no borders"). */
const tint = (pct: number) => `color-mix(in srgb, var(--shadow-tint) ${pct}%, transparent)`;
const CARD_SHADOW = `0 1px 2px ${tint(6)}, 0 6px 14px ${tint(6.5)}, 0 18px 40px ${tint(7.5)}`;
const CARD_SHADOW_HOVER = `0 2px 4px ${tint(7)}, 0 12px 28px ${tint(10)}, 0 36px 80px ${tint(13)}`;

function VisualPlaceholder({ project, hovered }: { project: Project; hovered: boolean }) {
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    if (hovered) setArmed(true);
  }, [hovered]);
  // X-ray shows every card's drawing at once, so it arms them all.
  useEffect(() => {
    if (isXray()) setArmed(true);
    return onXray((on) => {
      if (on) setArmed(true);
    });
  }, []);
  const index = PROJECTS.indexOf(project);
  return (
    <div className={`card-well relative aspect-[2/1] overflow-hidden ${project.comingSoon ? "is-muted" : ""}`}>
      {/* The drawing, always faintly present under the finished card: the
          same schematic the lens and X-ray show, at a whisper. Static, so it
          costs one paint, not a layer. */}
      <div className="card-hint" aria-hidden>
        <CardSchematic id={project.id} name={project.name} url={project.url} index={index} hovered={hovered} />
      </div>

      {/* Centered icon — browser window for web apps, iOS app-icon for square assets, wordmark for horizontal logos, monogram fallback */}
      <div className="absolute inset-0 flex items-center justify-center">
        {project.iconKind === "browser" ? (
          <motion.div
            className="relative w-[68%] max-w-[420px]"
            animate={{ y: hovered ? -5 : 0, scale: hovered ? 1.03 : 1 }}
            transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
          >
            <div className="card-mock overflow-hidden rounded-[12px]">
              {/* Title bar */}
              <div className="card-mock-bar flex items-center px-3.5" style={{ height: 34 }}>
                {/* Traffic-light dots */}
                <div className="flex items-center gap-[6px]" style={{ width: 40 }}>
                  {[0, 1, 2].map((i) => (
                    <span key={i} style={{ width: 9, height: 9, borderRadius: "50%", background: "var(--tone-line)" }} />
                  ))}
                </div>
                {/* URL pill */}
                <div className="flex flex-1 justify-center">
                  <div
                    className="mono-label inline-flex items-center gap-1.5"
                    style={{
                      height: 19,
                      padding: "0 11px",
                      borderRadius: 999,
                      background: "var(--tone-fill)",
                      border: "1px solid var(--tone-line-soft)",
                      color: "var(--tone-fg-3)",
                      fontSize: "0.6rem",
                      letterSpacing: "0.02em",
                    }}
                  >
                    <svg width="9" height="9" viewBox="0 0 24 24" fill="none" aria-hidden>
                      <rect x="5" y="11" width="14" height="9" rx="2" stroke="currentColor" strokeWidth="2" />
                      <path d="M8 11V8a4 4 0 0 1 8 0v3" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                    </svg>
                    <span>{project.url ?? "app"}</span>
                  </div>
                </div>
                {/* Spacer to balance the dots */}
                <div style={{ width: 40 }} />
              </div>

              {/* Viewport */}
              <div className="card-mock-view flex items-center justify-center" style={{ aspectRatio: "16 / 9" }}>
                {project.iconSrc ? (
                  <div className="relative" style={{ width: "62%", aspectRatio: "1947 / 808" }}>
                    <Image
                      src={project.iconSrc}
                      alt={`${project.name} logo`}
                      fill
                      className="object-contain"
                      sizes="240px"
                      priority={false}
                    />
                  </div>
                ) : (
                  <span
                    className="select-none uppercase"
                    style={{
                      fontFamily: "var(--font-jakarta), system-ui, sans-serif",
                      fontSize: "clamp(1.1rem, 2.2vw, 1.75rem)",
                      fontWeight: 800,
                      letterSpacing: "0.16em",
                      color: "var(--tone-fg)",
                    }}
                  >
                    {project.name}
                  </span>
                )}
              </div>
            </div>
          </motion.div>
        ) : project.iconSrc && project.iconKind === "wordmark" ? (
          <motion.div
            className="relative"
            style={{ width: 240, height: 76 }}
            animate={{ y: hovered ? -4 : 0, scale: hovered ? 1.05 : 1 }}
            transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
          >
            <Image
              src={project.iconSrc}
              alt={`${project.name} logo`}
              fill
              className="object-contain"
              sizes="220px"
              priority={false}
            />
          </motion.div>
        ) : project.iconSrc ? (
          <motion.div
            className="card-tile relative overflow-hidden"
            style={{
              // Scales with the 2:1 box: 176px on a desktop card, ~100px on a
              // phone, where a fixed size overflowed the box into the copy.
              width: "clamp(96px, 30%, 176px)",
              aspectRatio: "1 / 1",
              borderRadius: "26%",
            }}
            animate={{ y: hovered ? -6 : 0, scale: hovered ? 1.05 : 1 }}
            transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
          >
            <Image
              src={project.iconSrc}
              alt={`${project.name} icon`}
              fill
              className="object-cover"
              sizes="164px"
            />
          </motion.div>
        ) : (
          <motion.div
            className="flex items-center justify-center rounded-full"
            style={{
              width: 110,
              height: 110,
              border: "1px solid var(--tone-line)",
              background: "color-mix(in srgb, var(--tone-raise) 80%, transparent)",
            }}
            animate={{ rotate: hovered ? 8 : 0, scale: hovered ? 1.06 : 1 }}
            transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
          >
            <span
              style={{
                fontFamily: "var(--font-jakarta), system-ui, sans-serif",
                fontSize: "1.85rem",
                fontWeight: 800,
                letterSpacing: "-0.02em",
                color: "var(--tone-fg-2)",
              }}
            >
              {project.name.charAt(0)}
            </span>
          </motion.div>
        )}
      </div>

      {/* Status ribbon */}
      {project.status && (
        <div className="card-chip absolute top-4 left-4 mono-label inline-flex items-center gap-2 px-2.5 py-1">
          <span aria-hidden className="card-blip size-[5px] rounded-full shrink-0" />
          {project.status}
        </div>
      )}

      {/* Hover sheen */}
      <motion.div
        className="card-sheen absolute inset-0 pointer-events-none"
        initial={{ opacity: 0 }}
        animate={{ opacity: hovered ? 1 : 0 }}
        transition={{ duration: 0.4 }}
      />

      {/* X-ray: under the pointer, the card shows how the product is built.
          Mounted on the card's first hover, not before: the track renders
          every card three times, and twelve idle drawings in the page cost
          dropped frames as the carousel scrolled into view. */}
      {armed && (
        <Lens mode="hover" radius={118} label={`Fig. ${String(index + 1).padStart(2, "0")}`}>
          <CardSchematic
            id={project.id}
            name={project.name}
            url={project.url}
            index={index}
            hovered={hovered}
          />
        </Lens>
      )}
    </div>
  );
}

/**
 * A card's copy. Shared by the finished card and its blueprint so the two lay
 * out identically: the blueprint sits under the card in the Exposure's bath
 * and must not drift off it as the waterline passes.
 */
function CardCopy({
  project,
  hovered = false,
  drawing = false,
}: {
  project: Project;
  hovered?: boolean;
  drawing?: boolean;
}) {
  const interactive = !!project.link;
  const Name = drawing ? "div" : "h3";
  return (
    <div className="p-7 md:p-8">
      <div className="mono-label mb-3" style={{ color: drawing ? "var(--schem)" : "var(--tone-fg-3)" }}>
        {project.category} · {project.year}
      </div>

      <Name
        className={`font-bold mb-3 ${drawing ? "card-bp-name" : ""}`}
        style={{
          fontFamily: "var(--font-jakarta), system-ui, sans-serif",
          fontSize: "clamp(1.65rem, 2.6vw, 2.1rem)",
          fontWeight: 800,
          letterSpacing: "-0.02em",
          lineHeight: 1.05,
        }}
      >
        {project.name}
      </Name>

      <p className="leading-relaxed" style={{ fontSize: "0.98rem", color: drawing ? "var(--tone-fg-3)" : "var(--tone-fg-2)" }}>
        {project.description}
      </p>

      <div
        className="mono-label mt-7 inline-flex items-center gap-2 transition-all duration-300"
        style={{
          color: drawing ? "var(--schem-2)" : interactive ? "var(--tone-fg-3)" : "var(--tone-fg-4)",
          transform: hovered && interactive ? "translateX(6px)" : "translateX(0)",
        }}
      >
        {interactive ? "View Project" : "In Development"}
        {interactive && <span aria-hidden>→</span>}
      </div>
    </div>
  );
}

function ProjectCard({ project, inactive }: { project: Project; inactive?: boolean }) {
  const [hovered, setHovered] = useState(false);
  const interactive = !!project.link;

  const Wrapper = interactive ? motion.a : motion.div;
  const wrapperProps = interactive
    ? ({ href: project.link } as Record<string, string>)
    : ({} as Record<string, string>);

  return (
    <Wrapper
      {...wrapperProps}
      data-cursor={interactive ? "View ↗" : undefined}
      aria-hidden={inactive || undefined}
      tabIndex={inactive ? -1 : undefined}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      className="block h-full overflow-hidden rounded-[20px] no-underline"
      style={{
        background: "var(--tone-raise)",
        color: "inherit",
        opacity: project.comingSoon && !hovered ? 0.94 : 1,
        transform: hovered && interactive ? "translateY(-6px)" : "translateY(0)",
        // Layered, no outline. Three stacked shadows read as one soft falloff;
        // a single blur at this size goes muddy, and a 1px ring reads as a box.
        // Tinted by the theme, so the depth is the paper's own blue air.
        boxShadow: hovered && interactive ? CARD_SHADOW_HOVER : CARD_SHADOW,
        transition:
          "transform 0.5s var(--ease-out), box-shadow 0.5s var(--ease-out), opacity 0.3s",
      }}
      draggable={false}
    >
      <VisualPlaceholder project={project} hovered={hovered} />
      <CardCopy project={project} hovered={hovered} />
    </Wrapper>
  );
}

/**
 * A card as its blueprint, for the Exposure's bath: the card's outline, its
 * image well as the lens's drawing (CardSchematic: the icon's keylines or the
 * browser in outline, with the product's stack), the status chip in outline,
 * and the copy in the drawing's ink with the name as outline type.
 *
 * LAYOUT CONTRACT: same boxes as ProjectCard (rounded 20px, a 2:1 well, the
 * shared CardCopy), with every line drawn as an inset shadow or an absolute
 * hairline so no border shifts the layout by a pixel.
 */
function CardBlueprint({ project }: { project: Project }) {
  const index = PROJECTS.indexOf(project);
  return (
    <div className={`card-bp block h-full overflow-hidden rounded-[20px] ${project.comingSoon ? "is-muted" : ""}`}>
      <div className="card-bp-well relative aspect-[2/1] overflow-hidden">
        <CardSchematic id={project.id} name={project.name} url={project.url} index={index} hovered={false} />
        {project.status && (
          <div className="card-bp-chip absolute top-4 left-4 mono-label inline-flex items-center gap-2 px-2.5 py-1">
            <span className="size-[5px] shrink-0 rounded-full" style={{ boxShadow: "inset 0 0 0 1px var(--schem)" }} />
            {project.status}
          </div>
        )}
      </div>
      <CardCopy project={project} drawing />
    </div>
  );
}

/* ─── Carousel ───────────────────────────────────────────────────────────────

   FULL-BLEED. The stage spans the whole viewport, outside PlateInner: the
   track starts at the plate's inner gutter so card N lines up with the
   headline and the control strip at counter N, the previous card peeks in
   from the left edge, the next runs off the right, and both edges fade into
   the plate with a mask. The row is part of the section, not a box placed in
   it. Card width is pinned near 600px, so a wider screen shows MORE cards
   rather than bigger ones (`perViewFor`).

   Since 2026-09-10 it is a CONTINUOUS track, not a stepper: a position in
   card units that a frame loop integrates from whichever input currently owns
   it.

     · edge pan   — a fine pointer near the left/right edge of the viewport
                    pushes the track that way; speed ramps with proximity and
                    the middle THREE-QUARTERS is a dead zone where it settles
     · drag       — direct manipulation, released into momentum
     · wheel      — horizontal trackpad delta, when it outweighs the vertical
     · arrows/keys— a step to the next whole card
     · autoplay   — the 7s step, ONLY while no pointer is over the track;
                    steering and a timer cannot both own the same position

   When nothing owns it, it eases to the nearest whole card, so the counter is
   always exact and card N sits flush against the plate gutter at counter N.

   The loop is still three copies of the list with the position kept inside
   the middle band; a wrap by ±count is invisible because the copies are
   identical, and it happens per frame so nothing ever has to "rebase".

   The OFFSET is still a percentage of the track and needs no measurement.
   The one measurement in here converts POINTER PIXELS to card units for drag
   and wheel (`stage.clientWidth / perView`); it never feeds the transform.

   Framer is deliberately kept out of the track. It applies a percentage `x`
   once and stops re-animating it, which froze the cards under a moving
   counter; per-frame style writes through a ref are exact and cheap.

   Deliberately NOT the same chrome as the Shipped carousel: bare counter and
   bare text arrows here, labelled tabs and boxed arrows there.

   THE EXPOSURE (2026-10-16). The night hero's dark carries straight on into
   this plate, and the plate arrives in it as its own drawing: the headline in
   outline on its guides, the cards as their blueprints (CardSchematic, the
   drawing the lens and X-ray show). Nothing light is on screen while the hero
   is. Once the plate's top reaches the top of the screen, the bath drains: a
   lit waterline comes in at the top of the screen and descends the plate at
   a steady pace, about twice the scroll's. Above the line is the finished
   plate and below it the drawing, so the headline inks and then the cards
   develop as the line passes them, from their tops down. Over its last
   stretch it eases out and comes to rest in the plate's foot as the shore of
   Services' night, which deepens as Services comes up. All of it is scrubbed
   by the scroll and reversible.

   WORK_LAND sets the descent's length so the line has passed the cards by
   the time their tops start leaving the screen, and anchor jumps (the nav's
   Work, the hero's "See our work") land just after that, on the developed
   row, rather than on the drawing the plate shows at its top.

   The drawing is the same layout rendered a second time (WorkDrawing:
   SectionHeadDrawing, the strip, a track of CardBlueprints), and the frame
   loop writes the track's transform to both tracks, so the blueprint row
   moves with the real one. See components/schematic/Exposure.tsx.
   ───────────────────────────────────────────────────────────────────────── */

const AUTOPLAY_MS = 7000;
const GAP_PX = 28;
/** Vertical room inside the clip box so card shadows are not sliced. */
const SHADOW_ROOM = 52;
/** Pointer travel that counts as a swipe rather than a click. */
const SWIPE_PX = 60;
/** Cards across the full viewport width. Desktop keeps a card near 600px and
 *  lets the count grow with the screen; mobile is one card and a peek. */
const CARD_PX = 600;
const perViewFor = (vw: number) => (vw < 768 ? 1.16 : Math.max(2.35, vw / CARD_PX));

/** Edge pan. Nothing until the pointer is past PAN_DEAD toward an edge; at the
 *  very edge the row moves at PAN_MAX cards/second.
 *
 *  Both were more than halved on 2026-09-10 ("the scroll has to be natural, no
 *  sudden jerks"). At 0.5 / 1.5 the row began drifting halfway out from the
 *  centre and moved fast enough that the card you were reaching for slid away
 *  before you got there. The dead zone is now the middle three-quarters. */
const PAN_MAX = 0.62;
const PAN_DEAD = 0.74;
/** Rate the pan velocity blends IN and, just as importantly, OUT. Leaving the
 *  zone glides to a stop over about a second instead of handing straight to
 *  the spring, which is the handover that read as a jerk. */
const PAN_BLEND = 3;
/** Critically damped springs onto the landing card, as angular frequency
 *  (settle ≈ 4/w seconds). A step has to start from rest, so it is the slower
 *  of the two; a release already carries the speed of the flick. */
const SPRING_STEP = 3.4;
const SPRING_DRAG = 5.2;

/** The plate's foot, deepened a little so the night rising into it from
 *  Services (the bath's shore) sits clear of the cards' shadows. */
const WORK_PAD_BOTTOM = `calc(${PLATE_PAD} + 24px)`;

/** The bath's descent, in viewport heights of scroll after the plate's top
 *  reaches the top of the screen. The line passes the cards' foot at about
 *  0.79 of it (the steady 60% plus most of the ease-out), when the control
 *  strip still sits ~65px below the top of the screen at every size
 *  measured (1280x720 to 1920x1080, and 390x844). */
const WORK_LAND = 0.5;
/** Anchor jumps land there, on the developed row. Lenis adds its own -8px
 *  anchor offset, hence the 8px back. Applied only while the bath animates
 *  (app/styles/daylight.css); otherwise the plate is finished at its top. */
const WORK_ANCHOR = `calc(-${Math.round(WORK_LAND * 79 * 10) / 10}vh - 8px)`;

const HEAD = {
  index: "01",
  label: "Selected Work",
  headline: ["Projects we're", "proud to ship."],
  kicker:
    "One already running a real business, two heading for the App Store, one compounding in private. We only ship things we'd want to use ourselves.",
  className: "mb-12 md:mb-16",
};

/**
 * The Work plate as its own drawing, for the Exposure's bath.
 *
 * LAYOUT CONTRACT: this is FeaturedProjects' layout box for box (the plate's
 * top padding, PlateInner, SectionHead's mirror, the control strip, the
 * full-bleed stage with its shadow room and mask, the track and its slots),
 * so every line lands under the thing it draws. Change one, change both.
 */
function WorkDrawing({
  current,
  count,
  perView,
  total,
  slides,
  trackRef,
}: {
  current: number;
  count: number;
  perView: number;
  total: number;
  slides: Project[];
  trackRef: RefObject<HTMLDivElement | null>;
}) {
  return (
    <div style={{ paddingTop: PLATE_PAD }}>
      <SheetCorner at="tl" />
      <SheetCorner at="tr" />
      <PlateInner>
        <SectionHeadDrawing {...HEAD} />
        <div className="flex items-center gap-5 md:gap-8">
          <span className="mono-label shrink-0 tabular-nums" style={{ color: "var(--tone-fg)" }}>
            {String(current + 1).padStart(2, "0")}
            <span style={{ color: "var(--tone-fg-4)" }}> / {String(count).padStart(2, "0")}</span>
          </span>
          <div className="relative h-px flex-1" style={{ background: "var(--tone-line)" }}>
            <div
              className="absolute left-0"
              style={{ top: -1, height: 3, background: "var(--schem)", width: `${((current + 1) / count) * 100}%` }}
            />
          </div>
          <div className="flex shrink-0 items-center gap-5">
            <span className="mono-label flex h-9 items-center gap-2" style={{ color: "var(--tone-fg-3)" }}>
              <span>←</span>
              <span className="hidden sm:inline">Prev</span>
            </span>
            <span className="mono-label flex h-9 items-center gap-2" style={{ color: "var(--tone-fg-3)" }}>
              <span className="hidden sm:inline">Next</span>
              <span>→</span>
            </span>
          </div>
        </div>
      </PlateInner>

      <div
        className="work-stage mt-8 w-full overflow-hidden md:mt-10"
        style={{ paddingBlock: SHADOW_ROOM, marginBlock: -SHADOW_ROOM }}
      >
        <div
          ref={trackRef}
          className="work-track flex"
          style={{
            width: `${(total * 100) / perView}%`,
            transform: `translate3d(${-count * (100 / total)}%, 0, 0)`,
          }}
        >
          {slides.map((p, i) => (
            <div key={`${p.id}-${i}`} className="shrink-0" style={{ width: `${100 / total}%`, paddingRight: GAP_PX }}>
              {/* The frame loop keeps the position inside the middle copy,
                  so the first copy's cards, bar its last, never reach the
                  screen: their slots stay empty. */}
              {i >= count - 1 && <CardBlueprint project={p} />}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function FeaturedProjects() {
  const count = PROJECTS.length;
  const slides = [...PROJECTS, ...PROJECTS, ...PROJECTS];
  const total = slides.length;
  const reduced = useReducedMotion();

  const stageRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  /** The blueprint's track, in the Exposure's bath. It follows trackRef. */
  const drawTrackRef = useRef<HTMLDivElement>(null);

  const [perView, setPerView] = useState(perViewFor(1440));
  const perViewRef = useRef(perViewFor(1440));
  const [current, setCurrent] = useState(0);

  // The whole engine lives in one ref so the frame loop never closes over
  // stale state and never re-renders.
  const eng = useRef({
    pos: count, // middle copy, so "previous" has somewhere to go on first tap
    vel: 0, // cards / second
    target: null as number | null,
    dragging: false,
    hovering: false,
    /** True from the moment the pointer enters an edge zone until the
     *  glide-out has bled the speed away. Without it the pan branch cannot
     *  tell its own residual velocity from the settle spring's, and it decays
     *  the spring every frame: the track creeps toward a card and stalls
     *  between two, which is exactly the off-card rest this had. */
    panning: false,
    pointerNorm: 0, // -1 (left edge) … 1 (right edge) while hovering
    finePointer: false,
    lastT: 0,
    lastWheel: 0,
    drag: { startX: 0, startPos: 0, samples: [] as Array<[number, number]> },
    swiped: false,
    /** When the last drag ended, so a click right after one can be ignored
     *  without a sticky flag that could swallow a later, genuine click. */
    swipeAt: 0,
    springW: SPRING_DRAG,
    shownIndex: -1,
  });

  /** Wakes the frame loop. The loop sleeps whenever the track is still, so
   *  every input has to knock. */
  const ensureRef = useRef<() => void>(() => {});
  const kick = useCallback(() => ensureRef.current(), []);

  // The viewport width sets how many cards fit; the offset itself stays a
  // percentage of the track and needs no measurement.
  useEffect(() => {
    const fine = window.matchMedia("(pointer: fine)");
    const apply = () => {
      const pv = perViewFor(window.innerWidth);
      perViewRef.current = pv;
      setPerView(pv);
      eng.current.finePointer = fine.matches;
    };
    apply();
    window.addEventListener("resize", apply);
    fine.addEventListener("change", apply);
    return () => {
      window.removeEventListener("resize", apply);
      fine.removeEventListener("change", apply);
    };
  }, []);

  /** Pixels per card, for turning pointer travel into card units. */
  const slidePx = () => {
    const el = stageRef.current;
    return el ? Math.max(1, el.clientWidth / perViewRef.current) : 1;
  };

  /** A whole-card step from wherever the track is heading. Arrows, keys and
   *  autoplay all come through here, and all get the slower spring. */
  const step = useCallback((delta: number) => {
    const e = eng.current;
    const from = e.target ?? Math.round(e.pos);
    e.target = from + delta;
    e.springW = SPRING_STEP;
    kick();
  }, [kick]);

  // ── The frame loop ────────────────────────────────────────────────────────
  // It runs ONLY while there is something to do, and stops itself the moment
  // the track is still and the pointer is elsewhere. The previous version
  // scheduled a frame forever and called getBoundingClientRect inside every
  // one of them to gate itself on visibility: a forced layout read on every
  // frame of every scroll, anywhere on the page. The visibility gate now lives
  // in the autoplay interval, which asks once every 7 seconds.
  useEffect(() => {
    const e = eng.current;
    let raf = 0;

    const frame = (t: number) => {
      const dt = e.lastT ? Math.min(0.05, (t - e.lastT) / 1000) : 0;
      e.lastT = t;
      const track = trackRef.current;
      if (!track) {
        raf = 0;
        return;
      }

      let steering = false;

      if (e.dragging) {
        steering = true; // position is written by the drag handlers
      } else if (e.hovering && e.finePointer && !reduced) {
        // A velocity field: full speed at the edge, zero inside the dead zone.
        // Crucially the ZERO case is handled here too, so leaving the zone
        // decays the velocity smoothly instead of dropping into the spring.
        const mag = Math.max(0, (Math.abs(e.pointerNorm) - PAN_DEAD) / (1 - PAN_DEAD));
        const want = mag > 0 ? Math.sign(e.pointerNorm) * PAN_MAX * mag * mag : 0;
        if (want !== 0) e.panning = true;
        if (e.panning) {
          e.vel += (want - e.vel) * (1 - Math.exp(-dt * PAN_BLEND));
          e.pos += e.vel * dt;
          e.target = null;
          steering = true;
          // Glide-out finished: let go, so the settle spring can take it.
          if (want === 0 && Math.abs(e.vel) <= 0.02) {
            e.vel = 0;
            e.panning = false;
          }
        }
      }

      if (!steering) {
        if (e.target === null && performance.now() - e.lastWheel > 160) {
          // Land where this velocity would actually carry to, then make sure
          // the spring can reach that card WITHOUT overshooting: a critically
          // damped spring only avoids overshoot when the distance is at least
          // vel/w. Rounding to a nearer card is what made a flick sail past
          // one and ease back, which reads as rubber-banding.
          const w = e.springW;
          let landing = Math.round(e.pos + e.vel / w);
          const d = landing - e.pos;
          if (
            e.vel !== 0 &&
            Math.sign(d) === Math.sign(e.vel) &&
            Math.abs(d) < Math.abs(e.vel) / w
          ) {
            landing += Math.sign(e.vel);
          }
          if (landing !== e.pos || Math.abs(e.vel) > 0.0005) e.target = landing;
        }
        if (e.target !== null) {
          if (reduced) {
            e.pos = e.target;
            e.vel = 0;
            e.target = null;
          } else {
            const w = e.springW;
            e.vel += (w * w * (e.target - e.pos) - 2 * w * e.vel) * dt;
            e.pos += e.vel * dt;
            if (Math.abs(e.target - e.pos) < 0.0015 && Math.abs(e.vel) < 0.02) {
              e.pos = e.target;
              e.vel = 0;
              e.target = null;
            }
          }
        }
      }

      // Keep the position inside the middle copy. Same cards either side, so
      // the wrap is invisible; the target (if any) rides along.
      if (e.pos >= 2 * count) {
        e.pos -= count;
        if (e.target !== null) e.target -= count;
      } else if (e.pos < count) {
        e.pos += count;
        if (e.target !== null) e.target += count;
      }

      const tx = `translate3d(${(-e.pos * (100 / total)).toFixed(4)}%, 0, 0)`;
      track.style.transform = tx;
      // The blueprint row in the bath moves with the real one.
      if (drawTrackRef.current) drawTrackRef.current.style.transform = tx;

      const shown = ((Math.round(e.pos) % count) + count) % count;
      if (shown !== e.shownIndex) {
        e.shownIndex = shown;
        setCurrent(shown);
      }

      const busy =
        e.dragging ||
        (e.hovering && e.finePointer && !reduced) ||
        e.target !== null ||
        Math.abs(e.vel) > 0.0005 ||
        performance.now() - e.lastWheel < 200;
      if (busy) {
        raf = requestAnimationFrame(frame);
      } else {
        raf = 0;
        e.lastT = 0; // next wake starts a fresh clock, so dt is never a gap
      }
    };

    const ensure = () => {
      if (raf) return;
      e.lastT = 0;
      raf = requestAnimationFrame(frame);
    };
    ensureRef.current = ensure;
    ensure(); // paint one frame, then sleep

    return () => {
      cancelAnimationFrame(raf);
      raf = 0;
      ensureRef.current = () => {};
    };
  }, [count, total, reduced]);

  // Autoplay: the 7s step, only while nothing is steering. Off-screen ticks
  // are skipped so a visitor always meets the section at 01, and reduced motion
  // stops it outright.
  useEffect(() => {
    if (reduced) return;
    const id = setInterval(() => {
      const e = eng.current;
      const el = stageRef.current;
      if (!el || e.hovering || e.dragging) return;
      const r = el.getBoundingClientRect();
      if (r.bottom <= 0 || r.top >= window.innerHeight) return;
      step(1);
    }, AUTOPLAY_MS);
    return () => clearInterval(id);
  }, [reduced, step]);

  // The status blips pulse only while the row is on screen: an infinite
  // animation anywhere keeps the page from ever going idle.
  const [onscreen, setOnscreen] = useState(false);
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const io = new IntersectionObserver(([entry]) => setOnscreen(entry.isIntersecting));
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // ── Inputs ────────────────────────────────────────────────────────────────
  const onKeyDown = useCallback(
    (ev: React.KeyboardEvent) => {
      if (ev.key === "ArrowRight") { ev.preventDefault(); step(1); }
      else if (ev.key === "ArrowLeft") { ev.preventDefault(); step(-1); }
    },
    [step],
  );

  const onStageMove = (ev: React.PointerEvent) => {
    if (ev.pointerType !== "mouse") return;
    const e = eng.current;
    const el = stageRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    e.hovering = true;
    e.springW = SPRING_DRAG;
    e.pointerNorm = Math.max(-1, Math.min(1, ((ev.clientX - r.left) / r.width) * 2 - 1));
    kick();
  };
  const onStageLeave = () => {
    const e = eng.current;
    e.hovering = false;
    e.panning = false; // whatever speed is left becomes the settle's approach
    e.pointerNorm = 0;
    kick(); // so the glide-out and the settle still run once the pointer is gone
  };

  const onWheel = (ev: React.WheelEvent) => {
    // Horizontal trackpad travel steers the track; vertical is the page's.
    if (Math.abs(ev.deltaX) <= Math.abs(ev.deltaY)) return;
    ev.preventDefault();
    const e = eng.current;
    e.target = null;
    e.vel = 0;
    e.springW = SPRING_DRAG;
    e.pos += ev.deltaX / slidePx();
    e.lastWheel = performance.now();
    kick();
  };

  /**
   * Drag start only. There is deliberately NO `setPointerCapture` here.
   *
   * Capturing the pointer on the track retargets the pointer events AND the
   * compatibility mouse events to the track, so `click` fires on the track and
   * the <a> underneath never receives it: every card stopped navigating.
   * Dragging beyond the stage is covered by the window listeners below, which
   * is the only thing capture was buying.
   */
  const onDown = (ev: React.PointerEvent<HTMLDivElement>) => {
    const e = eng.current;
    e.dragging = true;
    e.panning = false;
    e.swiped = false;
    e.target = null;
    e.vel = 0;
    e.drag = { startX: ev.clientX, startPos: e.pos, samples: [[performance.now(), e.pos]] };
    kick();
  };

  /** A drag that ends over a card is not a request to open it. Time-boxed, so
   *  a stale flag can never swallow a later, genuine click. */
  const onClickCapture = (ev: React.MouseEvent) => {
    if (performance.now() - eng.current.swipeAt < 300) {
      ev.preventDefault();
      ev.stopPropagation();
    }
  };

  // Drag move and release live on the window, so a drag that wanders off the
  // stage still tracks. This is what pointer capture used to do, without
  // breaking the click.
  useEffect(() => {
    const e = eng.current;

    const move = (ev: PointerEvent) => {
      if (!e.dragging) return;
      const dx = ev.clientX - e.drag.startX;
      if (Math.abs(dx) > SWIPE_PX) e.swiped = true;
      e.pos = e.drag.startPos - dx / slidePx();
      const now = performance.now();
      e.drag.samples.push([now, e.pos]);
      // Only the last ~90ms matter for the release velocity.
      while (e.drag.samples.length > 2 && now - e.drag.samples[0][0] > 90) e.drag.samples.shift();
      ensureRef.current();
    };

    const up = () => {
      if (!e.dragging) return;
      e.dragging = false;
      if (e.swiped) e.swipeAt = performance.now();
      const s2 = e.drag.samples;
      if (s2.length >= 2 && !reduced) {
        const [t0, p0] = s2[0];
        const [t1, p1] = s2[s2.length - 1];
        const dt = (t1 - t0) / 1000;
        e.vel = dt > 0 ? Math.max(-6, Math.min(6, (p1 - p0) / dt)) : 0;
      } else {
        e.vel = 0;
      }
      e.springW = SPRING_DRAG;
      e.target = null; // the frame loop chooses the landing card from the velocity
      ensureRef.current();
    };

    window.addEventListener("pointermove", move, { passive: true });
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reduced]);

  return (
    <Plate
      id="work"
      tone="bone"
      index="01"
      frame
      className={`work-plate ground-grid ${onscreen ? "is-onscreen" : ""}`}
      style={{ paddingBottom: WORK_PAD_BOTTOM, "--work-anchor": WORK_ANCHOR } as CSSProperties}
    >
      <PlateInner>
        <SectionHead {...HEAD} />

        {/* Control strip: counter, the progress rule as the connective tissue,
            then the arrows, all on one baseline directly above the cards.
            Lifted over the stage: the stage's shadow room (padding plus an
            equal negative margin) reaches up over this strip, and without
            the lift it took every click meant for Prev and Next. */}
        <div
          className="relative z-[2] flex items-center gap-5 md:gap-8"
          role="group"
          aria-label="Selected work carousel controls"
        >
          <span className="mono-label shrink-0 tabular-nums" style={{ color: "var(--tone-fg)" }} aria-live="polite">
            {String(current + 1).padStart(2, "0")}
            <span style={{ color: "var(--tone-fg-4)" }}> / {String(count).padStart(2, "0")}</span>
          </span>

          <div className="relative h-px flex-1" style={{ background: "var(--tone-line)" }}>
            <motion.div
              className="absolute left-0"
              style={{ top: -1, height: 3, background: "var(--tone-fg)" }}
              animate={{ width: `${((current + 1) / count) * 100}%` }}
              transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
            />
          </div>

          <div className="flex shrink-0 items-center gap-5">
            {(["prev", "next"] as const).map((dir) => (
              <button
                key={dir}
                type="button"
                onClick={() => step(dir === "prev" ? -1 : 1)}
                aria-label={dir === "prev" ? "Previous project" : "Next project"}
                className="group/arrow mono-label flex h-9 items-center gap-2"
                style={{ color: "var(--tone-fg-3)", transition: "color 0.3s" }}
                onMouseEnter={(ev) => (ev.currentTarget.style.color = "var(--tone-fg)")}
                onMouseLeave={(ev) => (ev.currentTarget.style.color = "var(--tone-fg-3)")}
              >
                {dir === "prev" ? (
                  <>
                    <span aria-hidden className="inline-block transition-transform duration-300 group-hover/arrow:-translate-x-1" style={{ transitionTimingFunction: "var(--ease-out)" }}>←</span>
                    <span className="hidden sm:inline">Prev</span>
                  </>
                ) : (
                  <>
                    <span className="hidden sm:inline">Next</span>
                    <span aria-hidden className="inline-block transition-transform duration-300 group-hover/arrow:translate-x-1" style={{ transitionTimingFunction: "var(--ease-out)" }}>→</span>
                  </>
                )}
              </button>
            ))}
          </div>
        </div>

      </PlateInner>

      {/* Stage: full-bleed, outside the plate's measure. The mask fades both
          edges into the plate, and `.work-track` starts the row at the plate's
          inner gutter so the current card lines up with everything above it.
          This is also the edge-pan sensor: the pointer's x across it is what
          the frame loop reads. */}
      <motion.div
        ref={stageRef}
        className="work-stage mt-8 w-full overflow-hidden outline-none md:mt-10"
        role="region"
        aria-roledescription="carousel"
        aria-label="Selected work"
        tabIndex={0}
        onKeyDown={onKeyDown}
        onPointerMove={onStageMove}
        onPointerLeave={onStageLeave}
        onWheel={onWheel}
        style={{ paddingBlock: SHADOW_ROOM, marginBlock: -SHADOW_ROOM }}
        initial={{ opacity: 0, y: 28 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: "-60px" }}
        transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
      >
          {/* Plain div. Its transform is written by the frame loop; no CSS
              transition, because the loop already produces the motion. */}
          <div
            ref={trackRef}
            className="work-track track-grab flex"
            style={{
              width: `${(total * 100) / perView}%`,
              // Only the INITIAL transform. The frame loop writes every one
              // after it straight to the node; React leaves this alone because
              // the string never changes between renders.
              transform: `translate3d(${-count * (100 / total)}%, 0, 0)`,
            }}
            onPointerDown={onDown}
            onClickCapture={onClickCapture}
          >
            {slides.map((p, i) => {
              // Only the middle copy is the real one; the outer two exist so the
              // loop can run off either end without a visible rewind.
              const duplicate = i < count || i >= 2 * count;
              return (
                <div
                  key={`${p.id}-${i}`}
                  className="shrink-0"
                  style={{ width: `${100 / total}%`, paddingRight: GAP_PX }}
                >
                  <ProjectCard project={p} inactive={duplicate} />
                </div>
              );
            })}
          </div>
      </motion.div>

      {/* The night hero's dark carries on into the plate, and the scroll
          develops it: see the note above the carousel constants. The bath
          lands as the shore of Services' night, so the plate takes no
          separate flood at its foot. */}
      <Exposure
        edge="top"
        from="var(--work-from)"
        fall="150px"
        foot="shore"
        shore="30px"
        depth={`calc(${PLATE_PAD} - 30px)`}
        land={WORK_LAND}
        label="Developing · Fig. 01–04"
      >
        <WorkDrawing
          current={current}
          count={count}
          perView={perView}
          total={total}
          slides={slides}
          trackRef={drawTrackRef}
        />
      </Exposure>
    </Plate>
  );
}
