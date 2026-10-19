"use client";

import { motion, useInView } from "framer-motion";
import Link from "next/link";
import { useRef, type CSSProperties, type ReactNode } from "react";

import { Button } from "@/components/Button";
import { ClavisWaitlistButton } from "@/components/ClavisWaitlistButton";
import { Plate, PlateInner, SectionHead } from "@/components/Plate";

import { ClavisWordmark } from "./brand";
import { Horizon, HZ_PAD } from "./Horizon";
import { CONTACT_EMAIL, EARLY_ACCESS_BODY, WHY_NOW_LEDE } from "./content";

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
    <Plate id="why-now" tone="paper" index="01" style={{ paddingTop: HZ_PAD }}>
      {/* The working day after the hero's night. */}
      <Horizon edge="top" light="dawn" from="hero" />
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
              Automation where it's needed. <Marked>A leaner team.</Marked> Better service, through software.
            </p>
          </Rise>
        </div>
      </PlateInner>
    </Plate>
  );
}

/* ─── 08 · Early access (ink) ─────────────────────────────────────────── */

export function ClavisEarlyAccess() {
  return (
    <Plate id="early-access" tone="ink" index="08" className="overflow-hidden">
      <div aria-hidden className="blueprint-dot pointer-events-none absolute inset-0" />
      <PlateInner className="relative">
        <SectionHead
          index="08"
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
