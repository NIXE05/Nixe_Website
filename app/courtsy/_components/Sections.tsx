"use client";

import { AnimatePresence, motion } from "framer-motion";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

import { Button } from "@/components/Button";
import { Plate, PlateInner, SectionHead } from "@/components/Plate";
import { Dimension } from "@/components/schematic/Dimension";
import { WaitlistButton } from "@/components/WaitlistButton";
import { lockScroll } from "@/lib/scroll";

import { AppIcon } from "./AppIcon";
import {
  CONTACT,
  DOWNLOAD_NOTE,
  FEATURES,
  FEATURES_KICKER,
  META,
  RELEASE,
  SCREENS,
  SCREENS_KICKER,
  STEPS,
  STEPS_KICKER,
} from "./content";
import { CourtsyWordmark } from "./CourtsyWordmark";
import { FeatureDetail } from "./FeatureDetails";
import { PhoneShot, SHOT_RATIO } from "./Phone";

const EASE = [0.22, 1, 0.36, 1] as const;
const DRAW = [0.16, 1, 0.3, 1] as const;

const pad = (n: number) => String(n).padStart(2, "0");

/**
 * A hairline that is drawn left to right rather than simply present.
 *
 * The in-view margin is vertical only. At scaleX(0) with a left origin the
 * line's box collapses to a point on the left gutter (x = 24 or 40 px), and a
 * margin that also insets the sides puts that point outside the root, so the
 * line would never be seen and never drawn.
 */
const SEEN = { once: true, margin: "0px 0px -60px 0px" } as const;

function Rule({ delay = 0, className }: { delay?: number; className?: string }) {
  return (
    <motion.span
      aria-hidden
      className={`absolute left-0 right-0 top-0 h-px origin-left ${className ?? ""}`}
      style={{ background: "var(--tone-line)" }}
      initial={{ scaleX: 0 }}
      whileInView={{ scaleX: 1 }}
      viewport={SEEN}
      transition={{ duration: 1.1, delay, ease: DRAW }}
    />
  );
}

/* ─── 01 · Features ─── */

export function Features() {
  return (
    <Plate id="features" tone="paper" index="01">
      <PlateInner>
        <SectionHead
          index="01"
          label="Features"
          headline={["Everything after", "the match."]}
          kicker={FEATURES_KICKER}
          className="mb-14 md:mb-20"
        />

        {/* A sheet of details: each feature drawn as the part of the app
            that does it (FeatureDetails.tsx), its caption carrying the
            feature's number. Two to a row until xl, where three still leave
            each drawing legible. */}
        <div className="grid grid-cols-1 gap-x-10 gap-y-16 md:grid-cols-2 xl:grid-cols-3">
          {FEATURES.map((f, i) => (
            <motion.article
              key={f.num}
              className="relative pt-7"
              initial={{ opacity: 0, y: 22 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-60px" }}
              transition={{ duration: 0.7, delay: (i % 3) * 0.08, ease: EASE }}
            >
              <Rule delay={(i % 3) * 0.08} />
              {/* Plotted left to right along a row, the second row after the
                  first when a tall screen shows both at once. */}
              <FeatureDetail index={i} delay={0.2 + (i % 3) * 0.12 + Math.floor(i / 3) * 0.22} />
              <h3
                className="mb-4"
                style={{
                  fontFamily: "var(--font-jakarta), system-ui, sans-serif",
                  fontSize: "clamp(1.3rem, 1.9vw, 1.65rem)",
                  fontWeight: 800,
                  letterSpacing: "-0.02em",
                  lineHeight: 1.12,
                  color: "var(--tone-fg)",
                }}
              >
                {f.title}
              </h3>
              <p className="max-w-[42ch] leading-relaxed" style={{ fontSize: "0.97rem", color: "var(--tone-fg-2)" }}>
                {f.desc}
              </p>
            </motion.article>
          ))}
        </div>
      </PlateInner>
    </Plate>
  );
}

/* ─── 02 · In the app ─── */

/** A staggered collage on wide screens, as the page has always shown them. */
const STAGGER = ["lg:mt-0", "lg:mt-[56px]", "lg:mt-[22px]", "lg:mt-[72px]", "lg:mt-[10px]"];

export function Screens() {
  const [open, setOpen] = useState<number | null>(null);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  return (
    <Plate id="screens" tone="bone" index="03" className="overflow-hidden">
      <div aria-hidden className="blueprint-dot pointer-events-none absolute inset-0" />
      <PlateInner className="relative z-10">
        <SectionHead
          index="03"
          label="In the app"
          headline={["Five taps to", "match day."]}
          kicker={SCREENS_KICKER}
          className="mb-16 md:mb-24"
        />

        {/* Wraps rather than scrolls: a full-width overflow rail swallows the
            wheel while lenis drives the page. */}
        <ul className="m-0 flex list-none flex-wrap items-start justify-center gap-x-5 gap-y-14 p-0 pt-8 md:gap-x-7">
          {SCREENS.map((s, i) => (
            <motion.li
              key={s.src}
              className={`w-[43%] max-w-[228px] sm:w-[29%] lg:w-[17%] ${STAGGER[i]}`}
              initial={{ opacity: 0, y: 26 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-60px" }}
              transition={{ duration: 0.8, delay: i * 0.07, ease: EASE }}
            >
              <div className="relative">
                {i === 0 && (
                  <Dimension axis="h" label="9 : 19.5" delay={0.4} style={{ left: 0, right: 0, top: -30 }} />
                )}
                <button
                  type="button"
                  onClick={() => setOpen(i)}
                  data-cursor="Expand"
                  className="group block w-full text-left"
                >
                  <span className="sr-only">Expand: </span>
                  <span
                    className="block transition-transform duration-500 group-hover:-translate-y-2"
                    style={{ transitionTimingFunction: "var(--ease-out)" }}
                  >
                    <PhoneShot
                      src={s.src}
                      alt={s.alt}
                      ground="paper"
                      load={i === 0 ? "echo" : "lazy"}
                      sizes="(max-width: 640px) 43vw, (max-width: 1024px) 29vw, 228px"
                    />
                  </span>
                </button>
              </div>
              <div className="mt-5">
                <div className="mono-label" style={{ color: "var(--tone-fg-2)", fontSize: "0.58rem" }}>
                  {pad(i + 1)} · {s.label}
                </div>
                <p className="mt-1.5 leading-snug" style={{ fontSize: "0.84rem", color: "var(--tone-fg-3)" }}>
                  {s.note}
                </p>
              </div>
            </motion.li>
          ))}
        </ul>
      </PlateInner>

      {/* Portalled: the reveal wrappers are transformed, which would trap a
          fixed overlay inside them. */}
      {mounted &&
        createPortal(
          <AnimatePresence>
            {open !== null && (
              <Lightbox index={open} onIndex={setOpen} onClose={() => setOpen(null)} />
            )}
          </AnimatePresence>,
          document.body,
        )}
    </Plate>
  );
}

function Lightbox({
  index,
  onIndex,
  onClose,
}: {
  index: number;
  onIndex: (i: number) => void;
  onClose: () => void;
}) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const indexRef = useRef(index);
  indexRef.current = index;
  const n = SCREENS.length;
  const go = (d: number) => onIndex((indexRef.current + d + n) % n);
  const goRef = useRef(go);
  goRef.current = go;

  // A modal the page cannot scroll behind, that Escape closes, and that hands
  // focus back to the phone it was opened from.
  useEffect(() => {
    lockScroll(true);
    const previous = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      else if (e.key === "ArrowRight") goRef.current(1);
      else if (e.key === "ArrowLeft") goRef.current(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      lockScroll(false);
      previous?.focus?.();
    };
  }, [onClose]);

  const s = SCREENS[index];

  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-label="Courtsy screenshots"
      className="plate-paper fixed inset-0 z-[9500] flex flex-col"
      style={{
        background: "color-mix(in srgb, var(--th-paper) 97%, transparent)",
        backdropFilter: "blur(20px)",
        WebkitBackdropFilter: "blur(20px)",
        color: "var(--tone-fg)",
      }}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.3 }}
      onClick={onClose}
    >
      <div
        className="flex items-center justify-between px-6 py-5 md:px-10"
        style={{ borderBottom: "1px solid var(--tone-line-soft)" }}
        onClick={(e) => e.stopPropagation()}
      >
        <span className="mono-label" style={{ color: "var(--tone-fg-3)" }} aria-live="polite">
          {pad(index + 1)} / {pad(n)} · {s.label}
        </span>
        <button
          ref={closeRef}
          type="button"
          onClick={onClose}
          aria-label="Close screenshots"
          className="flex size-11 items-center justify-center"
          style={{ border: "1px solid var(--tone-line)", color: "var(--tone-fg-2)" }}
        >
          <svg width="13" height="13" viewBox="0 0 14 14" fill="none" aria-hidden>
            <path d="M1 1L13 13M13 1L1 13" stroke="currentColor" strokeWidth="1.4" />
          </svg>
        </button>
      </div>

      <div className="flex min-h-0 flex-1 items-center justify-center px-6 py-6">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={index}
            className="relative"
            style={{ height: "min(72vh, 760px)", aspectRatio: SHOT_RATIO, maxWidth: "100%" }}
            initial={{ opacity: 0, x: 18 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -18 }}
            transition={{ duration: 0.35, ease: EASE }}
            drag="x"
            dragConstraints={{ left: 0, right: 0 }}
            dragElastic={0.14}
            onDragEnd={(_, info) => {
              if (info.offset.x < -60) go(1);
              else if (info.offset.x > 60) go(-1);
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <PhoneShot src={s.src} alt={s.alt} sizes="(max-width: 768px) 80vw, 360px" />
          </motion.div>
        </AnimatePresence>
      </div>

      <div
        className="grid grid-cols-[auto_1fr_auto] items-center gap-4 px-6 py-5 md:px-10"
        style={{ borderTop: "1px solid var(--tone-line-soft)" }}
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={() => go(-1)}
          className="mono-label py-2 transition-opacity duration-200 hover:opacity-60"
          style={{ color: "var(--tone-fg)" }}
        >
          ← Prev
        </button>
        <p className="text-center leading-snug" style={{ fontSize: "0.9rem", color: "var(--tone-fg-3)" }}>
          {s.note}
        </p>
        <button
          type="button"
          onClick={() => go(1)}
          className="mono-label py-2 transition-opacity duration-200 hover:opacity-60"
          style={{ color: "var(--tone-fg)" }}
        >
          Next →
        </button>
      </div>
    </motion.div>
  );
}

/* ─── 03 · How it works ─── */

export function HowItWorks() {
  return (
    <Plate id="how" tone="paper" index="04">
      <PlateInner>
        <SectionHead
          index="04"
          label="How it works"
          headline={["From booking to", "bragging rights."]}
          kicker={STEPS_KICKER}
          className="mb-16 md:mb-24"
        />

        <ol className="relative m-0 grid list-none grid-cols-1 gap-x-10 gap-y-14 p-0 sm:grid-cols-2 md:grid-cols-4">
          {/* The run through all four stops, drawn left to right */}
          <motion.span
            aria-hidden
            className="absolute left-0 right-0 hidden h-px origin-left md:block"
            style={{ top: 5, background: "var(--tone-line)" }}
            initial={{ scaleX: 0 }}
            whileInView={{ scaleX: 1 }}
            viewport={SEEN}
            transition={{ duration: 1.5, ease: DRAW }}
          />
          {/* The plotter head riding the line's end as it draws: a full-width
              slider carrying the head at its right edge, so it moves by
              transform alone and lands exactly where the line stops. */}
          <motion.span
            aria-hidden
            className="pointer-events-none absolute left-0 right-0 hidden md:block"
            style={{ top: 5, height: 0 }}
            initial={{ x: "-100%", opacity: 0 }}
            whileInView={{ x: "0%", opacity: [0, 1, 1, 0] }}
            viewport={SEEN}
            transition={{ x: { duration: 1.5, ease: DRAW }, opacity: { duration: 1.5, times: [0, 0.04, 0.8, 1] } }}
          >
            <span className="courtsy-step-head" />
          </motion.span>
          {STEPS.map((s, i) => (
            <motion.li
              key={s.num}
              className="relative"
              initial={{ opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-60px" }}
              transition={{ duration: 0.65, delay: 0.15 + i * 0.12, ease: EASE }}
            >
              <span
                aria-hidden
                className="relative mb-9 block size-[11px]"
                style={{ border: "1px solid var(--tone-fg)", background: "var(--tone-bg)" }}
              />
              <div
                aria-hidden
                className="mb-6 select-none"
                style={{
                  fontFamily: "var(--font-jakarta), system-ui, sans-serif",
                  fontSize: "clamp(2.6rem, 4.2vw, 4.2rem)",
                  fontWeight: 800,
                  letterSpacing: "-0.04em",
                  lineHeight: 0.85,
                  color: "transparent",
                  WebkitTextStroke: "1px var(--tone-fg-4)",
                }}
              >
                {s.num}
              </div>
              <h3
                className="mb-3 uppercase"
                style={{
                  fontFamily: "var(--font-jakarta), system-ui, sans-serif",
                  fontSize: "clamp(1rem, 1.35vw, 1.2rem)",
                  fontWeight: 800,
                  letterSpacing: "0.05em",
                  color: "var(--tone-fg)",
                }}
              >
                <span className="sr-only">Step {s.num}: </span>
                {s.title}
              </h3>
              <p className="max-w-[34ch] leading-relaxed" style={{ fontSize: "0.95rem", color: "var(--tone-fg-2)" }}>
                {s.desc}
              </p>
            </motion.li>
          ))}
        </ol>
      </PlateInner>
    </Plate>
  );
}

/* ─── 04 · Download ─── */

/** Drafting corner marks at the four corners of the parent box, in the
 *  drawing colour, as the hero's frame carries. */
function SheetCorners() {
  const at = ["left-0 top-0", "right-0 top-0 rotate-90", "right-0 bottom-0 rotate-180", "left-0 bottom-0 -rotate-90"];
  return (
    <>
      {at.map((pos) => (
        <svg
          key={pos}
          aria-hidden
          className={`pointer-events-none absolute ${pos}`}
          width="14"
          height="14"
          viewBox="0 0 14 14"
          fill="none"
          style={{ color: "var(--schem-2)" }}
        >
          <path d="M0.5 13V0.5H13" stroke="currentColor" strokeWidth="1" />
        </svg>
      ))}
    </>
  );
}

const SPECS = [
  ["Platform", "iOS 26+"],
  ["Price", META[2].label],
  ["Sports", META[0].value],
  ["Release", RELEASE],
] as const;

export function Download() {
  return (
    <Plate id="download" tone="ink" index="05" className="overflow-hidden">
      <div aria-hidden className="blueprint-dot pointer-events-none absolute inset-0" />
      <PlateInner className="relative z-10">
        <SectionHead
          index="05"
          label="Download"
          headline={["Get Courtsy", "for iOS."]}
          kicker={DOWNLOAD_NOTE}
          className="mb-14 md:mb-20"
        />

        <div className="grid grid-cols-1 items-center gap-14 lg:grid-cols-[1.1fr_0.9fr] lg:gap-20">
          <motion.div
            className="flex flex-col gap-9 sm:flex-row sm:items-center sm:gap-10"
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-60px" }}
            transition={{ duration: 0.8, ease: EASE }}
          >
            <AppIcon size={120} echo />
            <div className="flex flex-wrap items-center gap-3">
              <WaitlistButton variant="tone">Join the Waitlist</WaitlistButton>
              <Button href={`mailto:${CONTACT}`} variant="outline">
                {CONTACT}
              </Button>
            </div>
          </motion.div>

          <motion.dl
            className="relative m-0 grid grid-cols-1 gap-x-8 gap-y-6 p-7 sm:grid-cols-2"
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-60px" }}
            transition={{ duration: 0.8, delay: 0.1, ease: EASE }}
          >
            {/* A datasheet on a drawing: its extent marked at the corners, not
                boxed in a hairline. */}
            <SheetCorners />
            {SPECS.map(([k, v]) => (
              <div key={k} className="flex flex-col gap-1.5">
                <dt className="mono-label" style={{ color: "var(--tone-fg-4)", fontSize: "0.55rem" }}>
                  {k}
                </dt>
                <dd className="m-0" style={{ fontSize: "0.95rem", color: "var(--tone-fg)" }}>
                  {v}
                </dd>
              </div>
            ))}
          </motion.dl>
        </div>
      </PlateInner>
    </Plate>
  );
}

/* ─── Product row, directly above the site footer ─── */

export function ProductRow() {
  return (
    <div data-tone="ink" className="plate plate-ink relative z-[1]">
      <div className="mx-auto max-w-[1440px] px-6 md:px-10">
        <div
          className="flex flex-col items-start gap-6 py-10 md:flex-row md:items-center md:justify-between"
          style={{ borderTop: "1px solid var(--tone-line)" }}
        >
          <a href="#top" aria-label="Courtsy, back to top" className="block">
            <CourtsyWordmark height={18} echo />
          </a>
          <span className="mono-label" style={{ color: "var(--tone-fg-3)" }}>
            A NIXE product · iOS 26+
          </span>
          <div className="flex items-center gap-6">
            <Link
              href="/courtsy/privacy"
              className="mono-label no-underline transition-opacity duration-200 hover:opacity-60"
              style={{ color: "var(--tone-fg-3)" }}
            >
              Privacy
            </Link>
            <Link
              href="/"
              className="mono-label no-underline transition-opacity duration-200 hover:opacity-60"
              style={{ color: "var(--tone-fg-3)" }}
            >
              ← Back to NIXE
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
