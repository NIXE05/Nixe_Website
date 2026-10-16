"use client";

import { motion } from "framer-motion";
import type { ReactNode } from "react";

import { Plate, PlateInner, SectionHead } from "@/components/Plate";
import { Dimension } from "@/components/schematic/Dimension";

import { AMBER } from "./brand";
import { BRIEFING_BLOCK, GUEST_BLOCK, SHOWCASE_KICKER } from "./content";

const EASE = [0.22, 1, 0.36, 1] as const;

/* ─── Mockups ────────────────────────────────────────────────────────────────
   These depict the product's own UI, so inside them the product's colours
   stay (WhatsApp green, the amber rule that marks AI output). Only the frames
   are restyled: on an ink plate a drop shadow vanishes, so each frame gets a
   hairline ring in the plate's line colour and a deep, soft falloff. */

const FRAME_SHADOW =
  "0 0 0 1px var(--tone-line), 0 30px 80px -24px color-mix(in srgb, var(--shadow-tint) 65%, transparent), 0 10px 24px -12px color-mix(in srgb, var(--shadow-tint) 50%, transparent)";

function WhatsAppMockup() {
  return (
    <div className="w-full max-w-[380px] overflow-hidden" style={{ borderRadius: 20, boxShadow: FRAME_SHADOW }}>
      {/* Header */}
      <div className="flex items-center gap-3 px-4" style={{ height: 58, background: "#075E54" }}>
        <div
          className="flex shrink-0 items-center justify-center"
          style={{ width: 36, height: 36, borderRadius: "50%", background: "#FFFFFF" }}
        >
          <span style={{ width: 11, height: 11, borderRadius: "50%", background: AMBER }} />
        </div>
        <div className="flex-1">
          <div style={{ color: "#FFFFFF", fontWeight: 600, fontSize: "0.88rem", lineHeight: 1.2 }}>
            Clavis · Grand Marina
          </div>
          <div style={{ color: "rgba(255,255,255,0.7)", fontSize: "0.7rem" }}>online</div>
        </div>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="rgba(255,255,255,0.85)" aria-hidden>
          <path d="M12 8a2 2 0 1 0 0-4 2 2 0 0 0 0 4zm0 2a2 2 0 1 0 0 4 2 2 0 0 0 0-4zm0 6a2 2 0 1 0 0 4 2 2 0 0 0 0-4z" />
        </svg>
      </div>

      {/* Body */}
      <div className="flex flex-col gap-2.5 px-3.5 py-4" style={{ background: "#E5DDD4", minHeight: 300 }}>
        <Bubble side="in">
          Hi! Can I check in early? Reaching by 11.
          <Time>10:42</Time>
        </Bubble>
        <Bubble side="out">
          Welcome, Mr. Sharma 👋 Room 204 will be ready by 11. I&apos;ve flagged early
          check-in with housekeeping.
          <Time out>10:42 ✓✓</Time>
        </Bubble>
        <Bubble side="in">
          Amazing, thank you!
          <Time>10:43</Time>
        </Bubble>
        <Bubble side="out">
          Anytime. I&apos;ll send your invoice on WhatsApp at checkout, no front-desk
          queue. 🔑
          <Time out>10:43 ✓✓</Time>
        </Bubble>
      </div>

      {/* Footer caption */}
      <div className="flex items-center gap-2 px-4" style={{ height: 42, background: "#F0F0F0" }}>
        <span style={{ width: 7, height: 7, borderRadius: "50%", background: AMBER }} />
        <span className="mono-label" style={{ color: "rgba(10,10,10,0.5)", fontSize: "0.55rem" }}>
          CLAVIS AI · REPLIED IN 4S
        </span>
      </div>
    </div>
  );
}

function Bubble({ side, children }: { side: "in" | "out"; children: ReactNode }) {
  const out = side === "out";
  return (
    <div
      style={{
        alignSelf: out ? "flex-end" : "flex-start",
        maxWidth: "82%",
        background: out ? "#DCF8C6" : "#FFFFFF",
        borderRadius: 9,
        borderTopRightRadius: out ? 2 : 9,
        borderTopLeftRadius: out ? 9 : 2,
        padding: "7px 10px 5px",
        fontSize: "0.82rem",
        lineHeight: 1.4,
        color: "#0F172A",
        boxShadow: "0 1px 1px rgba(10,10,10,0.08)",
      }}
    >
      {children}
    </div>
  );
}

function Time({ children, out }: { children: ReactNode; out?: boolean }) {
  return (
    <span
      style={{
        display: "block",
        textAlign: "right",
        fontSize: "0.6rem",
        marginTop: 2,
        color: out ? "rgba(15,23,42,0.45)" : "rgba(15,23,42,0.4)",
      }}
    >
      {children}
    </span>
  );
}

function BriefingCard() {
  const lines = [
    { label: "OVERNIGHT", text: "All 14 in-house guests settled. ₹48,200 collected. Night audit closed clean." },
    { label: "TODAY", text: "12 arrivals, 8 departures. 2 VIPs: Mr. Rao (anniversary), Ms. Khan (late checkout)." },
    { label: "THE NUMBERS", text: "Occupancy 87% · ADR ₹4,250 · RevPAR ₹3,698." },
    { label: "NEEDS YOU", text: "Rooms 301-303 won't be ready before their 2pm check-ins. Reassign housekeeping?" },
  ];
  return (
    <div
      className="w-full max-w-[440px]"
      style={{
        background: "#FFFFFF",
        border: "1px solid rgba(245,158,11,0.28)",
        borderLeft: `3px solid ${AMBER}`,
        borderRadius: 16,
        padding: "22px 24px 24px",
        boxShadow: FRAME_SHADOW,
      }}
    >
      <div className="mb-5 flex items-center gap-2">
        <span style={{ width: 8, height: 8, borderRadius: "50%", background: AMBER }} />
        <span className="mono-label" style={{ color: "rgba(10,10,10,0.55)", fontSize: "0.6rem" }}>
          MORNING BRIEFING · 8:00 AM
        </span>
      </div>

      <div className="mb-6 flex flex-col gap-4">
        {lines.map((l) => (
          <div key={l.label} className="grid grid-cols-[88px_1fr] items-start gap-3">
            <span
              className="mono-label"
              style={{
                color: l.label === "NEEDS YOU" ? "#B45309" : "rgba(10,10,10,0.4)",
                fontSize: "0.55rem",
                paddingTop: 2,
              }}
            >
              {l.label}
            </span>
            <span style={{ fontSize: "0.92rem", lineHeight: 1.45, color: "#1E293B" }}>{l.text}</span>
          </div>
        ))}
      </div>

      {/* Illustrative only — not real controls, so kept out of the tab/AT tree. */}
      <div className="flex items-center gap-2.5" aria-hidden="true">
        <span className="inline-flex h-[34px] items-center justify-center px-4" style={{ background: AMBER, borderRadius: 8 }}>
          <span className="mono-label" style={{ color: "#fff", fontSize: "0.58rem" }}>
            Reassign
          </span>
        </span>
        <span
          className="inline-flex h-[34px] items-center justify-center px-4"
          style={{ border: "1px solid rgba(10,10,10,0.18)", borderRadius: 8 }}
        >
          <span className="mono-label" style={{ color: "rgba(10,10,10,0.6)", fontSize: "0.58rem" }}>
            Ask Clavis
          </span>
        </span>
      </div>
    </div>
  );
}

/** A printed QR: a physical sticker, so it stays black on white on any plate. */
function QrGlyph() {
  return (
    <div
      className="grid shrink-0 grid-cols-3 gap-[3px] p-2"
      aria-hidden="true"
      style={{ background: "#FFFFFF", borderRadius: 6 }}
    >
      {[1, 0, 1, 0, 1, 0, 1, 1, 1].map((on, i) => (
        <span
          key={i}
          style={{ width: 7, height: 7, borderRadius: 1.5, background: on ? "#0A0A0A" : "transparent" }}
        />
      ))}
    </div>
  );
}

/* ─── Plate ─────────────────────────────────────────────────────────────── */

function Rise({ children, className, delay = 0 }: { children: ReactNode; className?: string; delay?: number }) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 28 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-60px" }}
      transition={{ duration: 0.8, delay, ease: EASE }}
    >
      {children}
    </motion.div>
  );
}

function BlockCopy({ label, title, children }: { label: string; title: string; children: ReactNode }) {
  return (
    <div>
      <div className="mono-label mb-5" style={{ color: "var(--tone-fg-3)" }}>
        {label}
      </div>
      <h3
        className="mb-5"
        style={{
          fontFamily: "var(--font-jakarta), system-ui, sans-serif",
          fontSize: "clamp(1.8rem, 3.2vw, 2.6rem)",
          fontWeight: 800,
          letterSpacing: "-0.03em",
          lineHeight: 1.05,
          color: "var(--tone-fg)",
        }}
      >
        {title}
      </h3>
      {children}
    </div>
  );
}

export function ClavisShowcase() {
  return (
    <Plate id="showcase" tone="ink" index="06" className="overflow-hidden">
      <div aria-hidden className="blueprint-dot pointer-events-none absolute inset-0 opacity-70" />
      <PlateInner className="relative">
        <SectionHead
          index="06"
          label="See it work"
          headline={["The calmest thing", "in the building."]}
          kicker={SHOWCASE_KICKER}
          className="mb-20 md:mb-28"
        />

        {/* Guests on WhatsApp */}
        <div className="mb-24 grid grid-cols-1 items-center gap-14 md:mb-32 lg:grid-cols-2 lg:gap-20">
          <BlockCopy label={GUEST_BLOCK.label} title={GUEST_BLOCK.title}>
            <p className="max-w-[46ch] leading-relaxed" style={{ fontSize: "1.05rem", color: "var(--tone-fg-2)" }}>
              {GUEST_BLOCK.body}
            </p>
            <div className="mt-9 flex items-start gap-4 p-4" style={{ border: "1px solid var(--tone-line)" }}>
              <QrGlyph />
              <div>
                <div className="mono-label mb-2" style={{ color: "var(--tone-fg-3)" }}>
                  {GUEST_BLOCK.qrLabel}
                </div>
                <p style={{ fontSize: "0.95rem", lineHeight: 1.55, color: "var(--tone-fg-2)" }}>
                  {GUEST_BLOCK.qrBody}
                </p>
              </div>
            </div>
          </BlockCopy>

          <Rise className="flex justify-center lg:justify-end">
            <div className="relative w-full max-w-[380px]">
              <Dimension axis="h" label="WhatsApp Business · Cloud API" style={{ left: 0, right: 0, top: -30 }} />
              <Dimension
                axis="v"
                label="No app · no portal"
                delay={0.15}
                className="hidden md:block"
                style={{ top: 0, bottom: 0, right: -30 }}
              />
              <div
                role="img"
                aria-label="Illustrative WhatsApp conversation: a guest asks to check in early and Clavis replies, flags housekeeping, and offers the invoice on WhatsApp at checkout."
              >
                <div aria-hidden>
                  <WhatsAppMockup />
                </div>
              </div>
            </div>
          </Rise>
        </div>

        {/* The morning briefing */}
        <div className="grid grid-cols-1 items-center gap-14 lg:grid-cols-2 lg:gap-20">
          <Rise className="order-2 flex justify-center lg:order-1 lg:justify-start">
            <div className="relative w-full max-w-[440px]">
              <Dimension axis="h" label="The last 24 hours · in plain English" style={{ left: 0, right: 0, top: -30 }} />
              <div
                role="img"
                aria-label="Illustrative morning briefing: overnight, today, the numbers, and one decision that needs the manager."
              >
                <div aria-hidden>
                  <BriefingCard />
                </div>
              </div>
            </div>
          </Rise>
          <div className="order-1 lg:order-2">
            <BlockCopy label={BRIEFING_BLOCK.label} title={BRIEFING_BLOCK.title}>
              <p className="max-w-[46ch] leading-relaxed" style={{ fontSize: "1.05rem", color: "var(--tone-fg-2)" }}>
                {BRIEFING_BLOCK.body}
              </p>
            </BlockCopy>
          </div>
        </div>
      </PlateInner>
    </Plate>
  );
}
