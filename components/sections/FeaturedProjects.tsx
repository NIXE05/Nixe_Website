"use client";

import Image from "next/image";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";

import { Button } from "@/components/Button";
import { PLATE_PAD, Plate, PlateInner, SectionHead, SectionHeadDrawing, SheetCorner } from "@/components/Plate";
import { Exposure } from "@/components/schematic/Exposure";
import { Lens } from "@/components/schematic/Lens";
import { CardSchematic } from "@/components/sections/CardSchematic";
import { requestIntent } from "@/lib/intent";
import { isXray, onXray } from "@/lib/xray";

type Project = {
  id: "clavis" | "pico" | "regia" | "courtsy";
  name: string;
  year: string;
  category: string;
  description: string;
  link: string;
  /**
   * The status chip. Free text, so each card states its ACTUAL status: Pico
   * is a TestFlight beta, not "coming soon", and the /pico chip and the
   * Shipped datasheet both say so. No card is dimmed for its status any more:
   * that was for Clavis when it had nothing to show.
   */
  status?: string;
  /** Regia's browser window shows this in its address pill. */
  url?: string;
};

/* ─── The four, in two tiers ─────────────────────────────────────────────────
   Clavis and Pico lead, large, with the real product in their wells. Regia
   and Courtsy follow, smaller, in the plate's own idiom. Every line is a
   claim: Clavis is pre-launch and onboarding pilot hotels (/clavis, whose
   WhatsApp and AI are "next", so neither is claimed here; the clavis.app
   address the old card showed was never confirmed, so it shows none); Pico's
   copy is checked against the app (CLAUDE.md, /pico); Regia is live for a
   client who is never named. */
const FEATURED: Project[] = [
  {
    id: "clavis",
    name: "Clavis",
    year: "2026",
    category: "Hotel operating system",
    description:
      "Front desk, housekeeping, room service and accounts on one record, so nothing is typed twice. Now onboarding its first pilot hotels.",
    link: "/clavis",
    status: "Pre-launch",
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
  },
];

const MORE: Project[] = [
  {
    id: "regia",
    name: "Regia",
    year: "2026",
    category: "Venue Management",
    description:
      "Venue management for marriage halls. Bookings, advances, itemised billing, expenses and deposits, with the books reconciled as you go.",
    link: "/regia",
    status: "Live",
    url: "nixe.in/regia",
  },
  {
    id: "courtsy",
    name: "Courtsy",
    year: "2026",
    category: "iOS App",
    description:
      "Match tracking and performance analytics for racquet sports. Live scoring, player insights, and match history.",
    link: "/courtsy",
    status: "Coming Soon",
  },
];

/** Reading order, which is also the figure numbering (Fig. 01 is Clavis). */
const ORDER = [...FEATURED, ...MORE];

/** The lens over a card: a loupe, not a spotlight. It was 118px, which on a
 *  card's well read as a second picture rather than a glass held over it.
 *  A smaller card on its side has a thumbnail as little as 140px tall, so
 *  its lens is smaller again. */
const LENS_R = { featured: 78, more: 60 };

const HEAD = {
  index: "01",
  label: "Selected Work",
  headline: ["Products we", "build and run."],
  kicker:
    "A hotel operating system onboarding its first pilots, a personal-finance app in beta, and the software that runs a marriage hall in Tamil Nadu. We build client work the way we build our own.",
  className: "mb-10 md:mb-14",
};

const ASK = {
  line: "Want something like this built for your business?",
  cta: "Start a project",
};

/** The plate's foot, deepened a little so the night rising into it from
 *  Services (the bath's shore) sits clear of the closing ask. */
const WORK_PAD_BOTTOM = `calc(${PLATE_PAD} + 24px)`;

/* ─── The bath (components/schematic/Exposure.tsx) ───────────────────────────
   The night hero's dark carries straight on into this plate, and the plate
   arrives in it as its own drawing: the headline in outline on its guides,
   the cards as their blueprints. It used to stay dark until the plate's top
   reached the top of the screen, which kept the products in the dark for a
   whole screen of scrolling ("feels kinda off", 2026-10-25). Now it sets off
   while the hero is still on screen: once the plate's top is WORK_START of
   the way down the screen, a lit line ignites just under the boundary and
   parts, the hero's dark draining up into the boundary as a lip and the
   waterline sweeping down through the plate at about twice the scroll's
   pace. The line has passed the bottom of the screen before the featured
   cards' tops reach its middle, and the nav's Work and the hero's View Work
   land on the plate's own top, developed. WORK_LAND is the descent's length
   to the shore at the foot; its first 30% (0.36 of a screen) is the steady
   on-screen run, enough for the 0.34 of a screen the line has left to cross
   from WORK_START. The rest eases out to the shore out of sight, and comes
   to rest before the foot is on screen, except on a screen taller than
   about 1200px: there the foot arrives first, and the line shows again for
   its last few dozen pixels in the plate's empty foot, well under the ask
   (120px under it at 2560 × 1440). All of it is scrubbed by the scroll and
   reversible. */
const WORK_START = 0.66;
const WORK_LAND = 1.2;

/* ─── The product in the well ──────────────────────────────────────────────── */

function ClavisShot() {
  return (
    <div className="wk-win card-win">
      {/* Window chrome: the capture's alt says what it shows. */}
      <div className="wk-win-bar card-win-bar" aria-hidden>
        {[0, 1, 2].map((i) => (
          <span key={i} className="wk-win-dot card-win-dot" />
        ))}
        <span className="wk-win-title card-win-title">Clavis · Front desk</span>
      </div>
      <div className="wk-win-view">
        <Image
          src="/apps/clavis/screens/dashboard.png"
          alt="The Clavis front-desk dashboard: the hotel floor by floor with every room coloured by status, today's arrivals and departures, and revenue."
          fill
          sizes="(min-width: 1440px) 546px, (min-width: 1024px) 38vw, 82vw"
          className="object-cover object-top"
        />
      </div>
    </div>
  );
}

/* The trips globe in front (/pico's headline feature), with Siri's capture
   and the keypad behind it. screen-1 to screen-5 (home, wallet,
   transactions, plan, net worth) run on demo data that is over budget and
   below zero ("$0 left to spend", a net worth of −$13,047), which on a card
   selling the app read as money in trouble, so none of them is used here. */
const PICO_SHOTS = [
  {
    at: "wk-phone--l",
    src: "/apps/pico/capture-siri.png",
    alt: "Pico's home screen, with a spend Siri has just logged",
  },
  { at: "wk-phone--r", src: "/apps/pico/keypad.png", alt: "Pico's keypad for a new entry" },
  {
    at: "wk-phone--c",
    src: "/apps/pico/screen-6.png",
    alt: "Pico's trips on a globe, with a flight path to Vancouver and a train to Montreal",
  },
];

function PicoShot() {
  return (
    <>
      {PICO_SHOTS.map((s) => (
        <div key={s.src} className={`wk-phone ${s.at} card-phone`}>
          <Image
            src={s.src}
            alt={s.alt}
            fill
            sizes={
              s.at === "wk-phone--c"
                ? "(min-width: 1440px) 168px, (min-width: 1024px) 13vw, 27vw"
                : "(min-width: 1440px) 153px, (min-width: 1024px) 12vw, 26vw"
            }
            className="object-cover object-top"
          />
        </div>
      ))}
    </>
  );
}

function RegiaShot({ url }: { url?: string }) {
  // A drawn window with the name in it: the card's heading already says it.
  return (
    <div className="wk-center" aria-hidden>
      <div className="wk-mock card-mock">
        <div className="wk-mock-bar card-mock-bar">
          <div className="wk-mock-dots">
            {[0, 1, 2].map((i) => (
              <span key={i} style={{ background: "var(--tone-line)" }} />
            ))}
          </div>
          <div className="flex flex-1 justify-center">
            <span
              className="wk-mock-url"
              style={{
                background: "var(--tone-fill)",
                border: "1px solid var(--tone-line-soft)",
                color: "var(--tone-fg-3)",
              }}
            >
              {url}
            </span>
          </div>
          <div className="w-[30px] flex-none" />
        </div>
        {/* Regia has no logo: its name is set as type, never an invented mark. */}
        <div className="wk-mock-view card-mock-view">
          <span
            className="select-none uppercase"
            style={{
              fontFamily: "var(--font-jakarta), system-ui, sans-serif",
              fontSize: "clamp(1rem, 1.9vw, 1.6rem)",
              fontWeight: 800,
              letterSpacing: "0.16em",
              color: "var(--tone-fg)",
            }}
          >
            Regia
          </span>
        </div>
      </div>
    </div>
  );
}

function CourtsyShot() {
  return (
    <div className="wk-center">
      <div className="wk-icon card-tile">
        <Image src="/apps/courtsy/icon.png" alt="Courtsy icon" fill sizes="176px" className="object-cover" />
      </div>
    </div>
  );
}

function ProductShot({ project }: { project: Project }) {
  switch (project.id) {
    case "clavis":
      return <ClavisShot />;
    case "pico":
      return <PicoShot />;
    case "regia":
      return <RegiaShot url={project.url} />;
    case "courtsy":
      return <CourtsyShot />;
  }
}

/* ─── Cards ───────────────────────────────────────────────────────────────── */

/** The status chip, finished or drawn. */
function Chip({ project, drawing = false }: { project: Project; drawing?: boolean }) {
  return (
    <div className={`${drawing ? "card-bp-chip" : "card-chip"} mono-label inline-flex items-center gap-2 px-2.5 py-1`}>
      {drawing ? (
        <span className="size-[5px] shrink-0 rounded-full" style={{ boxShadow: "inset 0 0 0 1px var(--schem)" }} />
      ) : (
        <span aria-hidden className="card-blip size-[5px] shrink-0 rounded-full" />
      )}
      {project.status}
    </div>
  );
}

function CardWell({ project, featured, armed }: { project: Project; featured: boolean; armed: boolean }) {
  const index = ORDER.indexOf(project);
  return (
    <div className={`card-well wk-well ${featured ? "wk-well--feat" : "wk-well--more"}`} data-lens-r={featured ? LENS_R.featured : LENS_R.more}>
      {/* The drawing, always faintly present under the finished card: the
          same schematic the lens and X-ray show, at a whisper. Static, so it
          costs one paint, not a layer. */}
      <div className="card-hint" aria-hidden>
        <CardSchematic id={project.id} name={project.name} url={project.url} index={index} />
      </div>

      <ProductShot project={project} />

      <div className="card-sheen pointer-events-none absolute inset-0" />

      {/* Under the pointer, the card shows how the product is built.
          Mounted on the card's first hover, not before: an idle lens is
          cheap, but four drawings in the page for nobody are not free. */}
      {armed && (
        <Lens
          mode="hover"
          radius={featured ? LENS_R.featured : LENS_R.more}
          label={`Fig. ${String(index + 1).padStart(2, "0")}`}
        >
          <CardSchematic id={project.id} name={project.name} url={project.url} index={index} />
        </Lens>
      )}
    </div>
  );
}

/** The ids a finished card's link names itself and describes itself by. */
type CopyIds = { name: string; status: string; category: string; desc: string };

/**
 * A card's copy. Shared by the finished card and its blueprint so the two lay
 * out identically: the blueprint sits under the card in the Exposure's bath
 * and must not drift off it as the waterline passes. "View project" sits at
 * the copy's foot, so two cards side by side line it up whatever their
 * descriptions run to.
 *
 * The status chip leads the copy on every card at every width. In a featured
 * well's corner it sat on the product wherever the well is under about 590px
 * wide (the Clavis window's corner, Pico's left phone): at lg, on an iPad held
 * landscape, and on phones.
 */
function CardCopy({
  project,
  featured = false,
  drawing = false,
  ids,
}: {
  project: Project;
  featured?: boolean;
  drawing?: boolean;
  ids?: CopyIds;
}) {
  const Name = drawing ? "div" : "h3";
  return (
    <div className={`wk-copy ${featured ? "p-7 md:p-9" : "p-6 md:p-7"}`}>
      {project.status && (
        <div id={ids?.status} className="mb-4">
          <Chip project={project} drawing={drawing} />
        </div>
      )}
      <div
        id={ids?.category}
        className="mono-label mb-3"
        style={{ color: drawing ? "var(--schem)" : "var(--tone-fg-3)" }}
      >
        {project.category} · {project.year}
      </div>

      <Name
        id={ids?.name}
        className={drawing ? "card-bp-name" : undefined}
        style={{
          fontFamily: "var(--font-jakarta), system-ui, sans-serif",
          fontSize: featured ? "clamp(1.9rem, 2.8vw, 2.6rem)" : "clamp(1.45rem, 2vw, 1.75rem)",
          fontWeight: 800,
          letterSpacing: "-0.02em",
          lineHeight: 1.05,
          marginBottom: featured ? 14 : 10,
        }}
      >
        {project.name}
      </Name>

      <p
        id={ids?.desc}
        className="leading-relaxed"
        style={{
          fontSize: featured ? "1.02rem" : "0.94rem",
          maxWidth: featured ? "54ch" : "60ch",
          color: drawing ? "var(--tone-fg-3)" : "var(--tone-fg-2)",
        }}
      >
        {project.description}
      </p>

      <div
        className={`wk-go-row mono-label ${featured ? "pt-7" : "pt-5"}`}
        style={{ color: drawing ? "var(--schem-2)" : "var(--tone-fg-3)" }}
      >
        <span className="wk-go inline-flex items-center gap-2">
          View project
          <span aria-hidden>→</span>
        </span>
      </div>
    </div>
  );
}

function ProjectCard({ project, featured = false }: { project: Project; featured?: boolean }) {
  const [armed, setArmed] = useState(false);
  // X-ray shows every card's drawing at once, so it arms them all.
  useEffect(() => {
    if (isXray()) setArmed(true);
    return onXray((on) => {
      if (on) setArmed(true);
    });
  }, []);

  // The whole card is one link, so without a name of its own a screen
  // reader would read all of it as the name, starting with the captures'
  // alt text. It is named by its heading and described by its copy: the
  // status, the category and the description.
  const uid = useId();
  const ids: CopyIds = { name: `${uid}n`, status: `${uid}s`, category: `${uid}c`, desc: `${uid}d` };
  const describedBy = [project.status ? ids.status : null, ids.category, ids.desc].filter(Boolean).join(" ");

  return (
    <a
      href={project.link}
      data-cursor="View ↗"
      aria-labelledby={ids.name}
      aria-describedby={describedBy}
      className={`work-card wk-card ${featured ? "" : "wk-card--more"}`}
      // A pointer that hovers arms the lens. A finger landing on a card to
      // scroll fires this too, and on touch the lens only answers X-ray,
      // which arms every card itself.
      onPointerEnter={(e) => {
        if (e.pointerType !== "touch") setArmed(true);
      }}
    >
      <CardWell project={project} featured={featured} armed={armed} />
      <CardCopy project={project} featured={featured} ids={ids} />
    </a>
  );
}

/**
 * A card as its blueprint, for the Exposure's bath: the card's outline, its
 * well as the lens's drawing (CardSchematic), the status chip in outline,
 * and the copy in the drawing's ink with the name as outline type.
 *
 * LAYOUT CONTRACT: the same boxes as ProjectCard (the .wk-card and .wk-well
 * geometry, the shared CardCopy), with every line drawn as an inset shadow or
 * an absolute hairline so no border shifts the layout by a pixel. The chip is
 * the one border, because the finished chip has the same one: it sits in the
 * copy's flow, and a box 2px smaller drew everything under it 2px high.
 */
function CardBlueprint({ project, featured = false }: { project: Project; featured?: boolean }) {
  const index = ORDER.indexOf(project);
  return (
    <div className={`card-bp wk-card ${featured ? "" : "wk-card--more"}`}>
      <div className={`card-bp-well wk-well ${featured ? "wk-well--feat" : "wk-well--more"}`}>
        <CardSchematic id={project.id} name={project.name} url={project.url} index={index} />
      </div>
      <CardCopy project={project} featured={featured} drawing />
    </div>
  );
}

/* ─── The plate ────────────────────────────────────────────────────────────── */

/**
 * The two tiers. Shared by the plate and its drawing, so they cannot part.
 *
 * The smaller two must never match the featured two in size. From lg the
 * featured cards are two to a row, so the smaller ones lie on their side
 * (daylight.css, .wk-card--more), a row each at lg, where two on their side
 * would leave the copy a column 200px wide, and two to a row from xl. At md
 * the featured cards are a row each and the smaller two share one; at sm,
 * where every card is a row of its own, the smaller ones lie on their side.
 */
function Tiers({ card }: { card: (p: Project, featured: boolean) => ReactNode }) {
  return (
    <>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 lg:gap-7">{FEATURED.map((p) => card(p, true))}</div>
      <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-2 lg:mt-7 lg:grid-cols-1 lg:gap-7 xl:grid-cols-2">
        {MORE.map((p) => card(p, false))}
      </div>
    </>
  );
}

const ASK_CLASS = "mt-14 flex flex-col items-start gap-6 pt-8 md:mt-16 md:flex-row md:items-center md:justify-between md:gap-10 md:pt-10";
const ASK_TYPE = {
  fontFamily: "var(--font-jakarta), system-ui, sans-serif",
  fontSize: "clamp(1.35rem, 2.3vw, 2.15rem)",
  fontWeight: 700,
  letterSpacing: "-0.02em",
  lineHeight: 1.15,
} as const;

/**
 * The Work plate as its own drawing, for the Exposure's bath.
 *
 * LAYOUT CONTRACT: this is FeaturedProjects' layout box for box (the plate's
 * top padding, PlateInner, SectionHead's mirror, the two tiers, the ask), so
 * every line lands under the thing it draws. Change one, change both.
 */
function WorkDrawing() {
  return (
    <div style={{ paddingTop: PLATE_PAD }}>
      <SheetCorner at="tl" />
      <SheetCorner at="tr" />
      <PlateInner>
        <SectionHeadDrawing {...HEAD} />
        <Tiers card={(p, featured) => <CardBlueprint key={p.id} project={p} featured={featured} />} />
        <div className={`wk-ask-bp ${ASK_CLASS}`}>
          <p className="max-w-[26ch] md:max-w-none" style={{ ...ASK_TYPE, color: "var(--schem)" }}>
            {ASK.line}
          </p>
          <span
            className="inline-flex shrink-0 items-center justify-center"
            style={{ height: 48, paddingInline: 28, border: "1px dashed var(--schem-2)" }}
          >
            <span className="mono-label" style={{ color: "var(--schem)" }}>
              {ASK.cta}
            </span>
          </span>
        </div>
      </PlateInner>
    </div>
  );
}

export function FeaturedProjects() {
  // The status blips pulse only while the cards are on screen: an infinite
  // animation anywhere keeps the page from ever going idle. The class is
  // set on the node, not through state, so the cards coming into view does
  // not re-render the plate and its drawing.
  const cardsRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = cardsRef.current;
    if (!el) return;
    const io = new IntersectionObserver(([entry]) => el.classList.toggle("is-onscreen", entry.isIntersecting));
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <Plate
      id="work"
      tone="bone"
      index="01"
      frame
      className="ground-grid"
      style={{ paddingBottom: WORK_PAD_BOTTOM }}
    >
      <PlateInner>
        <SectionHead {...HEAD} />

        <div ref={cardsRef} className="wk-cards">
          <Tiers card={(p, featured) => <ProjectCard key={p.id} project={p} featured={featured} />} />
        </div>

        {/* The plate closes on the ask: what the cards are evidence of. */}
        <div className={`wk-ask ${ASK_CLASS}`}>
          <p className="max-w-[26ch] md:max-w-none" style={{ ...ASK_TYPE, color: "var(--tone-fg)" }}>
            {ASK.line}
          </p>
          <Button className="shrink-0" href="#contact" onClick={() => requestIntent("applications")}>
            {ASK.cta}
          </Button>
        </div>
      </PlateInner>

      {/* The night hero's dark carries on into the plate, and the scroll
          develops it: see the note above WORK_START. The bath lands as the
          shore of Services' night, so the plate takes no separate flood at
          its foot. */}
      <Exposure
        edge="top"
        from="var(--work-from)"
        fall="150px"
        foot="shore"
        shore="30px"
        depth={`calc(${PLATE_PAD} - 30px)`}
        start={WORK_START}
        land={WORK_LAND}
        label="Developing · Fig. 01–04"
      >
        <WorkDrawing />
      </Exposure>
    </Plate>
  );
}
