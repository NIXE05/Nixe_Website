"use client";

import {
  AnimatePresence,
  motion,
  useInView,
  useReducedMotion,
  useScroll,
  useTransform,
} from "framer-motion";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

import { Button } from "@/components/Button";
import { PLATE_PAD, Plate, PlateInner, SectionHead } from "@/components/Plate";
import { Dimension } from "@/components/schematic/Dimension";
import { Exposure } from "@/components/schematic/Exposure";
import { BookingLedger, RegiaDashboard } from "@/components/RegiaScreens";
import { lockScroll } from "@/lib/scroll";

/** The lower half of Services' floor glow, mirrored into this plate's top
 *  (see the Exposure at the end of the plate). Same radii and fall-off as
 *  .svc-atmos's; its blue is the drawing colour at the same alpha. */
const SERVICES_FLOOR =
  "radial-gradient(80vw 22vh at 50% 0, color-mix(in srgb, var(--th-schem) 11%, transparent), color-mix(in srgb, var(--th-schem) 0%, transparent) 75%)";

const COURTSY_SHOTS = [
  "/apps/courtsy/screen-1.png",
  "/apps/courtsy/screen-2.png",
  "/apps/courtsy/screen-3.png",
  "/apps/courtsy/screen-4.png",
  "/apps/courtsy/screen-5.png",
];

const PICO_SHOTS = [
  "/apps/pico/screen-1.png",
  "/apps/pico/screen-2.png",
  "/apps/pico/screen-3.png",
  "/apps/pico/screen-4.png",
  "/apps/pico/screen-5.png",
  "/apps/pico/screen-6.png",
  "/apps/pico/screen-7.png",
];

/** Longer than the Work carousel's cadence: a datasheet takes more than a
 *  glance, and this one is also held while hovered, so it only ever advances
 *  on someone who has stopped reading. */
const AUTOPLAY_MS = 9000;

/* ─── Shared slide furniture ─── */

function SlideCopy({
  name,
  meta,
  blurb,
  specs,
  children,
}: {
  name: string;
  meta: string;
  blurb: string;
  specs: ReadonlyArray<readonly [string, string]>;
  children: React.ReactNode;
}) {
  return (
    <div>
      <h3
        className="font-bold mb-2"
        style={{
          fontFamily: "var(--font-jakarta), system-ui, sans-serif",
          fontSize: "clamp(1.5rem, 2.5vw, 2.75rem)",
          letterSpacing: "-0.02em",
          fontWeight: 800,
          color: "var(--tone-fg)",
        }}
      >
        {name}
      </h3>
      <div className="mono-label mb-7" style={{ color: "var(--tone-fg-3)" }}>
        {meta}
      </div>

      <p className="mb-9 leading-relaxed max-w-[48ch]" style={{ fontSize: "1rem", color: "var(--tone-fg-2)" }}>
        {blurb}
      </p>

      <dl
        className="grid grid-cols-2 gap-y-4 gap-x-8 mb-10 pt-7"
        style={{ borderTop: "1px solid var(--tone-line)" }}
      >
        {specs.map(([k, v]) => (
          <div key={k} className="flex flex-col gap-1">
            <dt className="mono-label" style={{ color: "var(--tone-fg-4)", fontSize: "0.58rem" }}>
              {k}
            </dt>
            <dd className="mono-label m-0" style={{ color: "var(--tone-fg-2)" }}>
              {v}
            </dd>
          </div>
        ))}
      </dl>

      <div className="flex gap-4 items-center flex-wrap">{children}</div>
    </div>
  );
}

/* ─── Courtsy ─── */

const COURTSY_SPECS = [
  ["Platform", "iOS 26+"],
  ["Price", "Free"],
  ["Status", "Coming Soon"],
  ["Category", "Sports"],
] as const;

function AppScreenshot({
  src,
  alt,
  offsetY = 0,
  onClick,
}: {
  src: string;
  alt: string;
  offsetY?: number;
  onClick: () => void;
}) {
  return (
    <motion.div
      className="relative shrink-0 cursor-pointer overflow-hidden rounded-[24px]"
      style={{
        width: 172,
        aspectRatio: "9 / 19.5",
        marginTop: offsetY,
        boxShadow:
          "0 24px 64px color-mix(in srgb, var(--shadow-tint) 16%, transparent), 0 0 0 1px var(--tone-line-soft)",
      }}
      whileHover={{ y: -10, scale: 1.02 }}
      transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
      onClick={onClick}
      data-cursor="Expand"
    >
      <Image src={src} alt={alt} fill className="object-cover object-top" sizes="172px" />
    </motion.div>
  );
}

function CourtsySlide({ onOpenLightbox }: { onOpenLightbox: (i: number) => void }) {
  const phonesRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: phonesRef,
    offset: ["start end", "end start"],
  });
  const y1 = useTransform(scrollYProgress, [0, 1], [26, -26]);
  const y2 = useTransform(scrollYProgress, [0, 1], [64, -8]);
  const y3 = useTransform(scrollYProgress, [0, 1], [42, -18]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[1fr_1fr] gap-14 lg:gap-20 items-center">
      <div
        ref={phonesRef}
        className="relative flex gap-4 md:gap-5 items-start justify-center lg:justify-start"
      >
        <motion.div className="relative" style={{ y: y1 }}>
          <Dimension axis="h" label="9 : 19.5" style={{ left: 0, right: 0, top: -30 }} />
          <Dimension axis="v" label="iOS 26+" delay={0.15} style={{ top: 0, bottom: 0, left: -26 }} className="hidden md:block" />
          <AppScreenshot src={COURTSY_SHOTS[0]} alt="Courtsy home" onClick={() => onOpenLightbox(0)} />
        </motion.div>
        <motion.div style={{ y: y2 }}>
          <AppScreenshot src={COURTSY_SHOTS[1]} alt="Courtsy matches" offsetY={48} onClick={() => onOpenLightbox(1)} />
        </motion.div>
        <motion.div style={{ y: y3 }}>
          <AppScreenshot src={COURTSY_SHOTS[2]} alt="Courtsy stats" offsetY={18} onClick={() => onOpenLightbox(2)} />
        </motion.div>
      </div>

      <SlideCopy
        name="Courtsy"
        meta="Sports · iOS · 2026"
        blurb="Match tracking and performance analytics for racquet sports. Live scoring, player insights, expense splitting, and match history. Built for competitive players who want to level up."
        specs={COURTSY_SPECS}
      >
        <Button href="/courtsy">Visit Courtsy Site →</Button>
        <Button variant="outline" onClick={() => onOpenLightbox(0)}>
          View Screenshots
        </Button>
      </SlideCopy>
    </div>
  );
}

/* ─── Regia ─── */

const REGIA_SPECS = [
  ["Platform", "Web, iOS, Android"],
  ["Status", "Live at its first venue"],
  ["Sector", "Marriage halls"],
  ["Region", "Tamil Nadu"],
] as const;

function RegiaSlide() {
  const stackRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: stackRef,
    offset: ["start end", "end start"],
  });
  const yBack = useTransform(scrollYProgress, [0, 1], [40, -18]);
  const yFront = useTransform(scrollYProgress, [0, 1], [18, -40]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[1fr_1fr] gap-14 lg:gap-20 items-center">
      {/* A composed product shot: the dashboard behind, a booking in front.
          Two windows, not three. A third crowded the column and covered the
          chart and the upcoming list, which are the point of the dashboard. */}
      <div ref={stackRef} className="relative" style={{ minHeight: 400 }}>
        <motion.div className="relative" style={{ y: yBack, width: "92%", marginLeft: "auto" }}>
          <Dimension axis="h" label="Illustrative · drawn in code" style={{ left: 0, right: 0, top: -30 }} />
          <RegiaDashboard />
        </motion.div>

        <motion.div
          className="absolute"
          style={{ y: yFront, left: 0, bottom: "-6%", width: "52%", zIndex: 2 }}
        >
          <BookingLedger compact />
        </motion.div>
      </div>

      <SlideCopy
        name="Regia"
        meta="Venue Management · Web · 2026"
        blurb="Venue management for marriage halls and event venues. Bookings and advances, itemised billing, the expenses against each event and the deposits that follow, with the books reconciled as you go."
        specs={REGIA_SPECS}
      >
        <Button href="/regia">Visit Regia Site →</Button>
        <Button href="/?intent=regia#contact" variant="outline">
          Request a Demo
        </Button>
      </SlideCopy>
    </div>
  );
}

/* ─── Pico ─── */

const PICO_SPECS = [
  ["Platform", "iPhone · iPad · iOS 26"],
  ["Status", "Version 2"],
  ["Price", "Free · Pico Plus optional"],
  ["Data", "Stays on your device"],
] as const;

function PicoSlide({ onOpenLightbox }: { onOpenLightbox: (i: number) => void }) {
  const phonesRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: phonesRef,
    offset: ["start end", "end start"],
  });
  const y1 = useTransform(scrollYProgress, [0, 1], [26, -26]);
  const y2 = useTransform(scrollYProgress, [0, 1], [64, -8]);
  const y3 = useTransform(scrollYProgress, [0, 1], [42, -18]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[1fr_1fr] gap-14 lg:gap-20 items-center">
      <div
        ref={phonesRef}
        className="relative flex gap-4 md:gap-5 items-start justify-center lg:justify-start"
      >
        <motion.div className="relative" style={{ y: y1 }}>
          <Dimension axis="h" label="9 : 19.5" style={{ left: 0, right: 0, top: -30 }} />
          <Dimension axis="v" label="iPhone · iOS 26" delay={0.15} style={{ top: 0, bottom: 0, left: -26 }} className="hidden md:block" />
          <AppScreenshot src={PICO_SHOTS[0]} alt="Pico home" onClick={() => onOpenLightbox(0)} />
        </motion.div>
        <motion.div style={{ y: y2 }}>
          <AppScreenshot src={PICO_SHOTS[1]} alt="Pico wallet" offsetY={48} onClick={() => onOpenLightbox(1)} />
        </motion.div>
        <motion.div style={{ y: y3 }}>
          <AppScreenshot src={PICO_SHOTS[5]} alt="Pico trips globe" offsetY={18} onClick={() => onOpenLightbox(5)} />
        </motion.div>
      </div>

      <SlideCopy
        name="Pico"
        meta="Personal Finance · iPhone · iPad · 2026"
        blurb="Every account in one wallet, entries in seconds, budgets that show their pace, trips drawn on a globe, and a net worth that never invents a past it does not have. No account to create, no analytics, and no servers of ours. Your books stay on your device."
        specs={PICO_SPECS}
      >
        <Button href="/pico">Visit Pico Site →</Button>
        <Button variant="outline" onClick={() => onOpenLightbox(0)}>
          View Screenshots
        </Button>
      </SlideCopy>
    </div>
  );
}

/* ─── Lightbox (shared by the phone-screenshot slides) ─── */

function Lightbox({
  images,
  product,
  onClose,
}: {
  images: string[];
  product: string;
  onClose: () => void;
}) {
  const closeRef = useRef<HTMLButtonElement>(null);

  // A modal that the page cannot scroll behind, that Escape closes, and that
  // hands focus to its close control so a keyboard user is not left on the
  // phone they tapped, underneath the overlay. The close control is its only
  // focusable element, so Tab stays on it.
  useEffect(() => {
    lockScroll(true);
    const previous = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "Tab") {
        e.preventDefault();
        closeRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      lockScroll(false);
      previous?.focus?.();
    };
  }, [onClose]);

  // Two layers, as in /pico's lightbox: a shell that does not scroll and
  // holds the close control, and a scroll area inside it. The shell's
  // backdrop-filter makes it the containing block for anything `fixed`
  // inside it, so a close button in the scroll area scrolled away and the
  // tiles painted over it on phones. `my-auto` centres the grid when it fits
  // and top-aligns it when it does not (`items-center` cut off the first row).
  // `data-lenis-prevent` lets the wheel scroll the overlay, not lenis.
  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-label={`${product} screenshots`}
      className="plate-paper fixed inset-0 z-[10000]"
      style={{
        background: "color-mix(in srgb, var(--tone-bg) 97%, transparent)",
        backdropFilter: "blur(20px)",
        WebkitBackdropFilter: "blur(20px)",
      }}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.3 }}
      onClick={onClose}
    >
      <div
        data-lenis-prevent
        className="absolute inset-0 flex items-start justify-center overflow-y-auto overscroll-contain p-6 md:p-10"
      >
        <div className="my-auto w-full max-w-5xl" onClick={(e) => e.stopPropagation()}>
          <div className="grid grid-cols-2 gap-5 pt-14 md:grid-cols-3 md:pt-8 lg:grid-cols-5">
            {images.map((src, i) => (
              <motion.div
                key={src}
                className="relative rounded-[20px] overflow-hidden"
                style={{
                  aspectRatio: "9/19.5",
                  boxShadow: "0 8px 32px color-mix(in srgb, var(--shadow-tint) 12%, transparent)",
                }}
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: i * 0.05, ease: [0.22, 1, 0.36, 1] }}
              >
                <Image
                  src={src}
                  alt={`${product} screenshot ${i + 1}`}
                  fill
                  className="object-cover object-top"
                  sizes="(max-width: 768px) 45vw, 20vw"
                />
              </motion.div>
            ))}
          </div>
        </div>
      </div>

      <button
        ref={closeRef}
        type="button"
        onClick={onClose}
        className="absolute right-6 top-6 z-10 flex h-12 w-12 items-center justify-center transition-colors duration-200 md:right-10 md:top-10"
        style={{ color: "var(--tone-fg-3)", background: "var(--tone-bg)", border: "1px solid var(--tone-line)" }}
        aria-label="Close screenshots"
      >
        ✕
      </button>
    </motion.div>
  );
}

/* ─── Section ─── */

/** Pico leads: the site's highlights are Clavis and Pico, and Clavis is not
 *  shipped yet. The first slide is the one the plate opens on, and autoplay
 *  runs in this order. Everything below is keyed by name, not position, so
 *  reordering this list is the whole change. */
const SLIDES = ["Pico", "Regia", "Courtsy"] as const;
type SlideName = (typeof SLIDES)[number];

/** Which slides have a screenshot lightbox, and what it shows. Regia is absent
 *  on purpose: its interface is drawn in code, not screenshotted. */
const LIGHTBOX_SETS: Partial<Record<SlideName, string[]>> = {
  Pico: PICO_SHOTS,
  Courtsy: COURTSY_SHOTS,
};

export function Shipped() {
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  const [lightbox, setLightbox] = useState<{ product: string; images: string[] } | null>(null);

  const sectionRef = useRef<HTMLDivElement>(null);
  const inView = useInView(sectionRef, { amount: 0.3 });
  const reduced = useReducedMotion();

  const lightboxOpen = lightbox !== null;
  const slide = SLIDES[active];

  /** Opens the active slide's set, rotated so the tapped phone comes first. */
  const openLightbox = (from: number) => {
    const images = LIGHTBOX_SETS[slide];
    if (!images) return;
    setLightbox({
      product: slide,
      images: [...images.slice(from), ...images.slice(0, from)],
    });
  };

  const go = (next: number) => setActive((next + SLIDES.length) % SLIDES.length);

  // Auto-advance. Held while hovered or focused, while the lightbox is open,
  // while the section is off-screen, and entirely under reduced motion.
  useEffect(() => {
    if (reduced || paused || lightboxOpen || !inView) return;
    const id = setTimeout(() => setActive((a) => (a + 1) % SLIDES.length), AUTOPLAY_MS);
    return () => clearTimeout(id);
  }, [active, paused, lightboxOpen, inView, reduced]);

  return (
    // overflow-clip, never overflow-hidden: `hidden` makes the plate a scroll
    // container, and the Exposure's view timelines then measure against the
    // plate instead of the page and stand still (the lip sat fully drained).
    <Plate id="shipped" tone="paper" index="03" frame className="overflow-clip ground-grid">
      <PlateInner>
        {/* "App Store" never splits: at 320px a plain space left "Store."
            alone on a third line. */}
        <SectionHead
          index="03"
          label="Shipped"
          headline={["Out in", "the world."]}
          kicker={"Pico for iPhone and iPad, Regia running a real business, Courtsy bound for the App\u00A0Store."}
          className="mb-12 md:mb-16"
        />

        {/* Carousel controls */}
        <div
          className="flex items-center justify-between gap-6 mb-10 pb-4"
          style={{ borderBottom: "1px solid var(--tone-line-soft)" }}
        >
          <div
            className="flex items-center gap-2"
            role="tablist"
            aria-label="Shipped products"
            onKeyDown={(e) => {
              if (e.key === "ArrowRight") { e.preventDefault(); go(active + 1); }
              else if (e.key === "ArrowLeft") { e.preventDefault(); go(active - 1); }
            }}
          >
            {SLIDES.map((name, i) => (
              <button
                key={name}
                type="button"
                role="tab"
                tabIndex={i === active ? 0 : -1}
                aria-selected={i === active}
                aria-controls={`shipped-panel-${i}`}
                onClick={() => go(i)}
                className="mono-label px-3 py-2 transition-colors duration-300"
                style={{
                  color: i === active ? "var(--tone-fg)" : "var(--tone-fg-4)",
                  borderBottom: `2px solid ${i === active ? "var(--tone-fg)" : "transparent"}`,
                }}
              >
                {String(i + 1).padStart(2, "0")} {name}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            {(["prev", "next"] as const).map((dir) => (
              <button
                key={dir}
                type="button"
                onClick={() => go(dir === "prev" ? active - 1 : active + 1)}
                aria-label={dir === "prev" ? "Previous product" : "Next product"}
                className="flex items-center justify-center transition-colors duration-300"
                style={{
                  width: 38,
                  height: 38,
                  border: "1px solid var(--tone-line)",
                  color: "var(--tone-fg-2)",
                }}
                onMouseEnter={(e) => (e.currentTarget.style.borderColor = "var(--tone-fg)")}
                onMouseLeave={(e) => (e.currentTarget.style.borderColor = "var(--tone-line)")}
              >
                {dir === "prev" ? "←" : "→"}
              </button>
            ))}
          </div>
        </div>

        {/* Stage */}
        <div
          ref={sectionRef}
          onMouseEnter={() => setPaused(true)}
          onMouseLeave={() => setPaused(false)}
          onFocusCapture={() => setPaused(true)}
          onBlurCapture={() => setPaused(false)}
          className="relative"
          style={{ minHeight: 470 }}
        >
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={active}
              id={`shipped-panel-${active}`}
              role="tabpanel"
              aria-label={slide}
              initial={{ opacity: 0, x: 24 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -24 }}
              transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
              drag="x"
              dragConstraints={{ left: 0, right: 0 }}
              dragElastic={0.14}
              onDragEnd={(_, info) => {
                if (info.offset.x < -70) go(active + 1);
                else if (info.offset.x > 70) go(active - 1);
              }}
            >
              {slide === "Pico" ? (
                <PicoSlide onOpenLightbox={openLightbox} />
              ) : slide === "Regia" ? (
                <RegiaSlide />
              ) : (
                <CourtsySlide onOpenLightbox={openLightbox} />
              )}
            </motion.div>
          </AnimatePresence>
        </div>

        <motion.div
          className="mt-20 pt-8 text-center"
          style={{ borderTop: "1px solid var(--tone-line-soft)" }}
          initial={{ opacity: 0 }}
          whileInView={{ opacity: 1 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6 }}
        >
          {/* Clavis is one of the two highlights but is not shipped, so it
              has no slide; it gets its mention here. The two nowrap runs
              make a phone break between the sentences, never inside "Have
              an idea? →". */}
          <p style={{ fontSize: "0.95rem", color: "var(--tone-fg-3)" }}>
            More in development,{" "}
            <span className="whitespace-nowrap">
              <a
                href="/clavis"
                className="transition-opacity duration-200 hover:opacity-60"
                style={{ color: "var(--tone-fg)" }}
              >
                Clavis
              </a>{" "}
              among them.
            </span>{" "}
            <a
              href="#contact"
              className="whitespace-nowrap transition-opacity duration-200 hover:opacity-60"
              style={{ color: "var(--tone-fg)" }}
            >
              Have an idea? →
            </a>
          </p>
        </motion.div>
      </PlateInner>

      {/* Portal: the lightbox is position:fixed and must not be trapped by any
          transformed ancestor (the slide wrapper is one). */}
      {typeof document !== "undefined" &&
        createPortal(
          <AnimatePresence>
            {lightbox && (
              <Lightbox
                images={lightbox.images}
                product={lightbox.product}
                onClose={() => setLightbox(null)}
              />
            )}
          </AnimatePresence>,
          document.body,
        )}

      {/* The night Services plate carries on into this one's top padding
          and drains back up into the boundary as the plate rises. Services'
          stage ends on a floor glow under its title (app/styles/services.css,
          .svc-atmos: an ellipse 80% x 22% at its bottom centre), so the lip
          carries that light on from the boundary rather than starting flat. */}
      <Exposure edge="top" depth={`calc(${PLATE_PAD} - 18px)`} seed={3} light={SERVICES_FLOOR} />
    </Plate>
  );
}
