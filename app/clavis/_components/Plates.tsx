"use client";

import { motion, useInView } from "framer-motion";
import Link from "next/link";
import { useRef, type CSSProperties, type ReactNode } from "react";

import { Button } from "@/components/Button";
import { ClavisWaitlistButton } from "@/components/ClavisWaitlistButton";
import { Plate, PlateInner, SectionHead } from "@/components/Plate";
import { Dimension } from "@/components/schematic/Dimension";

import { ClavisWordmark } from "./brand";
import { Horizon, HZ_PAD } from "./Horizon";
import {
  CONTACT_EMAIL,
  EARLY_ACCESS_BODY,
  FEATURES,
  FEATURES_LEDE,
  FINANCE_LEDE,
  HOW_LEDE,
  LEDGERS,
  MODULES,
  PLATFORM_LEDE,
  PLATFORM_POINTS,
  PROPERTY_TYPES,
  STEPS,
  TEMPLATES_LEDE,
  WHY_NOW_LEDE,
} from "./content";

const EASE = [0.22, 1, 0.36, 1] as const;
const JAKARTA = "var(--font-jakarta), system-ui, sans-serif";

function Rise({
  children,
  className,
  style,
  delay = 0,
  as = "div",
}: {
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
  delay?: number;
  as?: "div" | "li";
}) {
  const M = as === "li" ? motion.li : motion.div;
  return (
    <M
      className={className}
      style={style}
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-60px" }}
      transition={{ duration: 0.75, delay, ease: EASE }}
    >
      {children}
    </M>
  );
}

function Lede({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <Rise className={className}>
      <p className="max-w-[60ch] leading-relaxed" style={{ fontSize: "1.1rem", color: "var(--tone-fg-2)" }}>
        {children}
      </p>
    </Rise>
  );
}

function H3({ children, size = "clamp(1.3rem, 1.9vw, 1.65rem)" }: { children: ReactNode; size?: string }) {
  return (
    <h3
      className="mb-3"
      style={{
        fontFamily: JAKARTA,
        fontSize: size,
        fontWeight: 800,
        letterSpacing: "-0.02em",
        lineHeight: 1.12,
        color: "var(--tone-fg)",
      }}
    >
      {children}
    </h3>
  );
}

/* ─── 01 · Why now (paper) ────────────────────────────────────────────── */

/**
 * The accent's one highlight on this page, laid on as a highlighter would:
 * a mark swiped in under the words, the ink on top. Amber type on ivory
 * would not hold its contrast; amber under ink does.
 */
function Marked({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLSpanElement>(null);
  const seen = useInView(ref, { once: true, margin: "0px 0px -80px 0px" });
  return (
    <span ref={ref} className={`cw-mark ${seen ? "is-on" : ""}`}>
      {children}
    </span>
  );
}

export function ClavisWhyNow() {
  return (
    <Plate id="why-now" tone="paper" index="01" style={{ paddingTop: HZ_PAD, paddingBottom: HZ_PAD }}>
      {/* The working day, between the hero's night and the Night Shift's. */}
      <Horizon edge="top" light="dawn" from="hero" />
      <Horizon edge="bottom" light="dusk" from="stage-top" />
      <PlateInner>
        <SectionHead
          index="01"
          label="Why now"
          headline={["Costs keep climbing.", "Payroll doesn't have to."]}
          className="mb-14 md:mb-20"
        />

        <div className="grid grid-cols-1 items-end gap-12 lg:grid-cols-[1fr_1fr] lg:gap-20">
          <Rise>
            <p
              className="max-w-[46ch] leading-relaxed"
              style={{ fontSize: "clamp(1.1rem, 1.45vw, 1.3rem)", color: "var(--tone-fg-2)" }}
            >
              {WHY_NOW_LEDE}
            </p>
          </Rise>
          <Rise delay={0.1}>
            <p
              className="max-w-[24ch]"
              style={{
                fontFamily: JAKARTA,
                fontSize: "clamp(1.7rem, 3vw, 2.7rem)",
                fontWeight: 700,
                letterSpacing: "-0.03em",
                lineHeight: 1.14,
                color: "var(--tone-fg)",
              }}
            >
              Fewer manual hours. <Marked>Lower labour costs.</Marked> The same service, or better.
            </p>
          </Rise>
        </div>
      </PlateInner>
    </Plate>
  );
}

/* ─── 03 · What it does (bone) ────────────────────────────────────────── */

export function ClavisFeatures() {
  return (
    <Plate id="features" tone="bone" index="03" style={{ paddingTop: HZ_PAD }}>
      {/* The morning after the Night Shift's 08:00. */}
      <Horizon edge="top" light="dawn" from="stage-foot" />
      <PlateInner>
        <SectionHead
          index="03"
          label="What it does"
          headline={["Everything your", "hotel runs on."]}
          className="mb-10 md:mb-12"
        />
        <Lede className="mb-16 md:mb-20">{FEATURES_LEDE}</Lede>

        <div className="grid grid-cols-1 gap-x-10 gap-y-12 md:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f, i) => (
            <Rise key={f.num} delay={(i % 3) * 0.08} className="relative pt-7">
              {/* A feature still on the drawing board is drawn, not inked:
                  its rule is a dashed construction line. */}
              <span
                aria-hidden
                className="absolute left-0 right-0 top-0 h-px"
                style={
                  f.roadmap
                    ? {
                        backgroundImage:
                          "repeating-linear-gradient(90deg, var(--schem-2) 0 6px, transparent 6px 11px)",
                      }
                    : { background: "var(--tone-line)" }
                }
              />
              <div className="mb-5 flex items-center justify-between gap-3">
                <span className="mono-label" style={{ color: "var(--tone-fg-4)", fontSize: "0.58rem" }}>
                  {f.num} / Feature
                </span>
                {f.roadmap && (
                  <span
                    className="mono-label inline-flex items-center gap-1.5 px-2 py-1"
                    style={{ border: "1px solid var(--tone-line)", color: "var(--tone-fg-2)", fontSize: "0.54rem" }}
                  >
                    <span aria-hidden className="size-[5px] rounded-full" style={{ background: "var(--th-accent)" }} />
                    {f.roadmap}
                  </span>
                )}
              </div>
              <H3>{f.title}</H3>
              <p className="leading-relaxed" style={{ fontSize: "0.97rem", color: "var(--tone-fg-2)" }}>
                {f.desc}
              </p>
            </Rise>
          ))}
        </div>
      </PlateInner>
    </Plate>
  );
}

/* ─── 04 · One system (paper) ─────────────────────────────────────────── */

function ModuleBus() {
  return (
    <div className="relative">
      <ul className="m-0 grid list-none grid-cols-2 gap-3 p-0 sm:grid-cols-4 lg:grid-cols-8">
        {MODULES.map((m, i) => (
          <li key={m} className="flex flex-col items-center">
            <motion.span
              className="flex w-full items-center justify-center gap-2 px-3 py-3 text-center"
              style={{
                border: "1px solid var(--tone-line)",
                background: "var(--tone-raise)",
                color: "var(--tone-fg-2)",
                fontSize: "0.9rem",
              }}
              initial={{ opacity: 0, y: 14 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-40px" }}
              transition={{ duration: 0.6, delay: i * 0.05, ease: EASE }}
            >
              {m}
            </motion.span>
            {/* Each module's tap into the shared core (wide screens) */}
            <motion.span
              aria-hidden
              className="hidden h-10 w-px origin-top lg:block"
              style={{ background: "var(--schem-2)" }}
              initial={{ scaleY: 0 }}
              whileInView={{ scaleY: 1 }}
              viewport={{ once: true, margin: "0px 0px -40px 0px" }}
              transition={{ duration: 0.5, delay: 0.45 + i * 0.05, ease: EASE }}
            />
            <span
              aria-hidden
              className="hidden size-[7px] rounded-full lg:block"
              style={{ border: "1px solid var(--schem)", background: "var(--tone-bg)", marginBottom: -4, position: "relative", zIndex: 1 }}
            />
          </li>
        ))}
      </ul>

      {/* The core they all read and write: drawn, because it is the part
          nobody sees. */}
      <div aria-hidden className="relative mt-6 lg:mt-0">
        <motion.div
          className="h-px origin-left"
          style={{ background: "var(--schem)" }}
          initial={{ scaleX: 0 }}
          whileInView={{ scaleX: 1 }}
          viewport={{ once: true, margin: "0px 0px -40px 0px" }}
          transition={{ duration: 1.2, delay: 0.2, ease: [0.16, 1, 0.3, 1] }}
        />
        <div className="mt-2.5 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
          <span className="schem-label">One live core · read and write</span>
          <span className="schem-label" style={{ color: "var(--schem-2)" }}>
            Every module · in step
          </span>
        </div>
      </div>
    </div>
  );
}

export function ClavisPlatform() {
  return (
    <Plate id="platform" tone="paper" index="04">
      <PlateInner>
        <SectionHead
          index="04"
          label="One system"
          headline={["Every module,", "one live core."]}
          className="mb-10 md:mb-12"
        />
        <Lede className="mb-14 md:mb-20">{PLATFORM_LEDE}</Lede>

        <ModuleBus />

        <div className="mt-16 grid grid-cols-1 gap-x-10 gap-y-10 sm:grid-cols-3 md:mt-24">
          {PLATFORM_POINTS.map((p, i) => (
            <Rise key={p.title} delay={i * 0.08} className="pt-6" style={{ borderTop: "1px solid var(--tone-line)" }}>
              <H3 size="clamp(1.15rem, 1.5vw, 1.4rem)">{p.title}</H3>
              <p className="leading-relaxed" style={{ fontSize: "0.97rem", color: "var(--tone-fg-2)" }}>
                {p.desc}
              </p>
            </Rise>
          ))}
        </div>
      </PlateInner>
    </Plate>
  );
}

/* ─── 05 · Finance & payroll (bone) ───────────────────────────────────── */

function Ledger({ ledger, delay }: { ledger: (typeof LEDGERS)[number]; delay: number }) {
  return (
    <Rise
      delay={delay}
      className="flex flex-col"
      style={{
        background: "var(--tone-raise)",
        boxShadow:
          "0 1px 2px color-mix(in srgb, var(--shadow-tint) 5%, transparent), 0 8px 22px color-mix(in srgb, var(--shadow-tint) 6%, transparent), 0 26px 60px color-mix(in srgb, var(--shadow-tint) 7%, transparent)",
      }}
    >
      <div className="px-7 pb-7 pt-8 md:px-10 md:pt-10">
        <div className="mono-label mb-6" style={{ color: "var(--tone-fg-3)" }}>
          {ledger.label}
        </div>
        <h3
          className="mb-4"
          style={{
            fontFamily: JAKARTA,
            fontSize: "clamp(1.6rem, 2.6vw, 2.2rem)",
            fontWeight: 800,
            letterSpacing: "-0.025em",
            lineHeight: 1.08,
            color: "var(--tone-fg)",
          }}
        >
          {ledger.title}
        </h3>
        <p className="max-w-[44ch] leading-relaxed" style={{ fontSize: "1rem", color: "var(--tone-fg-2)" }}>
          {ledger.lead}
        </p>
      </div>
      {/* Ruled like a ledger: one line per entry */}
      <ol className="m-0 mt-auto list-none p-0">
        {ledger.points.map((pt, i) => (
          <li
            key={pt}
            className="grid grid-cols-[2.25rem_1fr] items-baseline gap-3 px-7 py-4 md:px-10"
            style={{ borderTop: "1px solid var(--tone-line-soft)" }}
          >
            <span className="mono-label" style={{ color: "var(--tone-fg-4)", fontSize: "0.56rem" }}>
              {String(i + 1).padStart(2, "0")}
            </span>
            <span style={{ fontSize: "0.97rem", lineHeight: 1.5, color: "var(--tone-fg)" }}>{pt}</span>
          </li>
        ))}
      </ol>
    </Rise>
  );
}

export function ClavisFinance() {
  return (
    <Plate id="finance" tone="bone" index="05" style={{ paddingBottom: HZ_PAD }}>
      <Horizon edge="bottom" dark="ink" dots={0.7} />
      <PlateInner>
        <SectionHead
          index="05"
          label="Finance & payroll"
          headline={["The money side,", "handled."]}
          className="mb-10 md:mb-12"
        />
        <Lede className="mb-14 md:mb-20">{FINANCE_LEDE}</Lede>

        <div className="grid grid-cols-1 gap-7 md:gap-8 lg:grid-cols-2">
          {LEDGERS.map((l, i) => (
            <Ledger key={l.label} ledger={l} delay={i * 0.1} />
          ))}
        </div>
      </PlateInner>
    </Plate>
  );
}

/* ─── 07 · Built for your property (paper) ────────────────────────────── */

export function ClavisTemplates() {
  return (
    <Plate id="templates" tone="paper" index="07" style={{ paddingTop: HZ_PAD }}>
      <Horizon edge="top" dark="ink" dots={0.7} />
      <PlateInner>
        <SectionHead
          index="07"
          label="Built for your property"
          headline={["Not one rigid", "layout."]}
          className="mb-10 md:mb-12"
        />
        <Lede className="mb-14 md:mb-20">{TEMPLATES_LEDE}</Lede>

        <ol className="m-0 list-none p-0">
          {PROPERTY_TYPES.map((t, i) => (
            <Rise
              as="li"
              key={t.name}
              delay={(i % 3) * 0.05}
              className="grid grid-cols-[2.5rem_1fr] items-baseline gap-x-4 gap-y-2 py-7 md:grid-cols-[4.5rem_minmax(0,0.9fr)_minmax(0,1.3fr)] md:gap-x-10"
              style={{ borderTop: "1px solid var(--tone-line)" }}
            >
              <span className="mono-label" style={{ color: "var(--tone-fg-4)", fontSize: "0.58rem" }}>
                {String(i + 1).padStart(2, "0")}
              </span>
              <h3
                style={{
                  fontFamily: JAKARTA,
                  fontSize: "clamp(1.25rem, 2vw, 1.75rem)",
                  fontWeight: 800,
                  letterSpacing: "-0.02em",
                  lineHeight: 1.1,
                  color: "var(--tone-fg)",
                }}
              >
                {t.name}
              </h3>
              <p
                className="col-start-2 leading-relaxed md:col-start-auto"
                style={{ fontSize: "0.97rem", color: "var(--tone-fg-2)" }}
              >
                {t.note}
              </p>
            </Rise>
          ))}
        </ol>
        <div aria-hidden style={{ borderTop: "1px solid var(--tone-line)" }} />
      </PlateInner>
    </Plate>
  );
}

/* ─── 08 · How it works (bone) ────────────────────────────────────────── */

export function ClavisHowItWorks() {
  return (
    <Plate id="how" tone="bone" index="08" style={{ paddingBottom: HZ_PAD }}>
      <Horizon edge="bottom" dark="ink" dots={1} />
      <PlateInner>
        <SectionHead
          index="08"
          label="How it works"
          headline={["From spreadsheets", "to autopilot."]}
          className="mb-10 md:mb-12"
        />
        <Lede className="mb-20 md:mb-24">{HOW_LEDE}</Lede>

        <div className="relative pt-12">
          {/* The span the four steps cover, measured like a drawing */}
          <Dimension
            axis="h"
            label="Live the same day · autopilot within the week"
            className="hidden md:block"
            style={{ left: 0, right: 0, top: 0 }}
          />
          <Dimension axis="h" label="Same day → within the week" className="md:hidden" style={{ left: 0, right: 0, top: 0 }} />

          <div className="relative">
            {/* Construction line through the step nodes */}
            <motion.span
              aria-hidden
              className="absolute left-0 right-0 hidden h-px origin-left md:block"
              style={{ top: 7, background: "var(--schem-3)" }}
              initial={{ scaleX: 0 }}
              whileInView={{ scaleX: 1 }}
              // Bottom margin only: at scaleX(0) the line has no width, and a
              // side margin would shrink the root past its left edge.
              viewport={{ once: true, margin: "0px 0px -60px 0px" }}
              transition={{ duration: 1.4, ease: [0.16, 1, 0.3, 1] }}
            />
            <ol className="m-0 grid list-none grid-cols-1 gap-12 p-0 sm:grid-cols-2 md:grid-cols-4 md:gap-10">
              {STEPS.map((s, i) => (
                <Rise as="li" key={s.num} delay={0.15 + i * 0.1} className="relative">
                  <span
                    aria-hidden
                    className="relative block size-[15px] rounded-full"
                    style={{ border: "1px solid var(--schem)", background: "var(--tone-bg)" }}
                  />
                  <div
                    aria-hidden
                    className="schem-outline mt-7 select-none"
                    style={{
                      fontFamily: JAKARTA,
                      fontSize: "clamp(2.6rem, 4.4vw, 4.2rem)",
                      fontWeight: 800,
                      letterSpacing: "-0.04em",
                      lineHeight: 1,
                    }}
                  >
                    {s.num}
                  </div>
                  <h3
                    className="mb-3 mt-6"
                    style={{
                      fontFamily: JAKARTA,
                      fontSize: "clamp(1rem, 1.3vw, 1.2rem)",
                      fontWeight: 800,
                      letterSpacing: "0.04em",
                      color: "var(--tone-fg)",
                    }}
                  >
                    {s.title}
                  </h3>
                  <p className="leading-relaxed" style={{ fontSize: "0.96rem", color: "var(--tone-fg-2)" }}>
                    {s.desc}
                  </p>
                </Rise>
              ))}
            </ol>
          </div>
        </div>
      </PlateInner>
    </Plate>
  );
}

/* ─── 09 · Early access (ink) ─────────────────────────────────────────── */

export function ClavisEarlyAccess() {
  return (
    <Plate id="early-access" tone="ink" index="09" className="overflow-hidden">
      <div aria-hidden className="blueprint-dot pointer-events-none absolute inset-0" />
      <PlateInner className="relative">
        <SectionHead
          index="09"
          label="Early access"
          headline={["Run your first", "pilot with us."]}
          className="mb-10 md:mb-14"
        />
        <div className="grid grid-cols-1 items-end gap-10 lg:grid-cols-[1fr_auto] lg:gap-16">
          <Rise>
            <p className="max-w-[52ch] leading-relaxed" style={{ fontSize: "1.1rem", color: "var(--tone-fg-2)" }}>
              {EARLY_ACCESS_BODY}
            </p>
          </Rise>
          <Rise delay={0.1} className="flex flex-wrap items-center gap-3">
            <ClavisWaitlistButton>Request Early Access</ClavisWaitlistButton>
            <Button href={`mailto:${CONTACT_EMAIL}`} variant="outline">
              {CONTACT_EMAIL}
            </Button>
          </Rise>
        </div>
      </PlateInner>
    </Plate>
  );
}

/* ─── Product row: a slim ink band above the site footer ─────────────── */

export function ClavisProductRow() {
  return (
    <div data-tone="ink" className="plate plate-ink relative">
      <PlateInner>
        <div
          className="flex flex-col items-center justify-between gap-6 py-10 md:flex-row"
          style={{ borderTop: "1px solid var(--tone-line)" }}
        >
          <ClavisWordmark size={1.15} />
          <span className="mono-label text-center" style={{ color: "var(--tone-fg-3)" }}>
            A NIXE product · Hospitality PMS
          </span>
          <div className="flex items-center gap-6">
            <Link
              href="/clavis/privacy"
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
      </PlateInner>
    </div>
  );
}
