"use client";

import { motion, useInView } from "framer-motion";
import Image from "next/image";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";

import { ClavisWaitlistButton } from "@/components/ClavisWaitlistButton";
import { CLAVIS_DEMO_HREF } from "@/lib/booking";
import { Plate, PlateInner, SectionHead } from "@/components/Plate";

import { ClavisWordmark } from "./brand";
import { DeskScreen } from "./desks/DeskScreen";
import { SCENES } from "./desks/scenes";
import { Horizon, HZ_PAD } from "@/components/Horizon";
import { CONTACT_EMAIL, EARLY_ACCESS_ASSISTANT, EARLY_ACCESS_BODY, MISTAKES, MISTAKES_KICKER, MODULES, MODULES_KICKER, VERSUS, VERSUS_KICKER, type Module } from "./content";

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

/* ─── 01 · What it runs (paper) ───────────────────────────────────────────
   The sell, straight after the night has shown it: one row per desk, in the
   owner's words, with the app's own screen beside it, then the ask. Rows
   alternate sides on wide screens and stack on phones. What isn't shipped is
   shown in a "next" note, never in the claim (content.ts).
   Clavis Assistant leads, on the dashboard's own search bar (desks/
   assistant.tsx): it "comes with the pilot", and its row says so.
   Each screen is the visitor's to work (desks/DeskScreen.tsx): it rises flat
   as it scrolls in, what to press glows, and each press does that step;
   pointing at a tick moves its camera to that part of the screen (a tap does,
   on a phone). */

function ModuleRow({ m, i }: { m: Module; i: number }) {
  const scene = SCENES[m.key];
  const [focus, setFocus] = useState<number | null>(null);
  const leave = useRef(0);
  const touch = useRef(false);
  // A short grace on leaving, so running the pointer down the list doesn't send the camera home between ticks.
  const aim = (n: number | null) => {
    window.clearTimeout(leave.current);
    if (n === null) leave.current = window.setTimeout(() => setFocus(null), 160);
    else setFocus(n);
  };
  useEffect(() => () => window.clearTimeout(leave.current), []);
  return (
    <li className={`md-row ${i % 2 ? "is-flip" : ""}`}>
      <Rise className="md-copy">
        <span className="md-area mono-label">
          {String(i + 1).padStart(2, "0")} · {m.area}
          {m.pilot && " · comes with the pilot"}
        </span>
        <h3 className="md-title">{m.title}</h3>
        <p className="md-body">{m.body}</p>
        <ul className="md-points m-0 list-none p-0">
          {m.points.map((pt, n) => {
            const live = !!scene?.ticks[n];
            return (
              <li
                key={pt}
                data-live={live || undefined}
                data-active={focus === n || undefined}
                data-cursor={live ? "See it" : undefined}
                onPointerDown={(e) => {
                  touch.current = e.pointerType !== "mouse";
                }}
                // Only a pointer that moves: scrolling the page under a resting one sends hover events too.
                onPointerMove={live ? (e) => e.pointerType === "mouse" && (e.movementX || e.movementY) && focus !== n && aim(n) : undefined}
                onPointerLeave={live ? (e) => e.pointerType === "mouse" && aim(null) : undefined}
                onClick={live ? () => touch.current && setFocus((f) => (f === n ? null : n)) : undefined}
              >
                {pt}
              </li>
            );
          })}
        </ul>
        {m.next && (
          <p className="md-next">
            <span className="mono-label">Next</span>
            {m.next}
          </p>
        )}
      </Rise>
      {scene ? (
        <DeskScreen scene={scene} src={m.shot.src} alt={m.shot.alt} focus={focus} />
      ) : (
        <Rise className="md-shot" delay={0.08}>
          <Image src={m.shot.src} alt={m.shot.alt} width={2400} height={1500} sizes="(min-width: 1024px) 760px, 94vw" className="block h-auto w-full" />
        </Rise>
      )}
    </li>
  );
}

export function ClavisModules() {
  return (
    <Plate id="modules" tone="paper" index="01" style={{ paddingTop: HZ_PAD }}>
      {/* Dawn after the hotel's night. */}
      <Horizon edge="top" kind="sun" />
      <PlateInner>
        <SectionHead index="01" label="What it runs" headline={["One assistant.", "Four desks. One record."]} kicker={MODULES_KICKER} className="mb-14 md:mb-20" />
        <ol className="m-0 list-none p-0">
          {MODULES.map((m, i) => (
            <ModuleRow key={m.key} m={m} i={i} />
          ))}
        </ol>
        <Rise className="md-cta">
          <p className="md-cta-line">See it run a hotel like yours.</p>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
            <ClavisWaitlistButton href={CLAVIS_DEMO_HREF} />
            <a href="#try" className="md-cta-link mono-label">
              Or try it here first <span aria-hidden>↓</span>
            </a>
          </div>
        </Rise>
      </PlateInner>
    </Plate>
  );
}

/* ─── 03 · Why switch (paper) ─────────────────────────────────────────────
   The rational case, after the walkthrough has shown it: the usual modern
   setup (a PMS with tools round it) against Clavis, row by row. No competitor is named (the owner's call), and
   every line in the Clavis column is something the app does today or a
   promise the owner stands behind (content.ts). The Clavis column is one
   raised card (.vs-card) behind the rows; on phones each row stacks. */

export function ClavisVersus() {
  return (
    <Plate id="why-switch" tone="paper" index="03">
      <PlateInner>
        <SectionHead
          index="03"
          label="Why switch"
          headline={["Your PMS keeps records.", "Clavis does the work."]}
          kicker={VERSUS_KICKER}
          className="mb-12 md:mb-16"
        />
        <Rise className="vs-table">
          <div aria-hidden className="vs-card" />
          <div aria-hidden className="vs-row vs-head">
            <span className="vs-topic" />
            <span className="vs-usual mono-label">The usual setup</span>
            <span className="vs-clavis">
              <ClavisWordmark size={1.05} />
            </span>
          </div>
          <ul className="m-0 list-none p-0">
            {VERSUS.map((r) => (
              <li key={r.topic} className="vs-row">
                <span className="vs-topic mono-label">{r.topic}</span>
                <span className="vs-usual">
                  <span className="vs-tag mono-label">The usual setup</span>
                  {r.usual}
                </span>
                <span className="vs-clavis">
                  <span className="vs-tag mono-label">Clavis</span>
                  {r.clavis}
                </span>
              </li>
            ))}
          </ul>
        </Rise>
      </PlateInner>
    </Plate>
  );
}

/* ─── 04 · Fewer mistakes (bone) ───────────────────────────────────────────
   Each habit is struck out the way a draughtsman strikes a superseded note:
   a construction line drawn through it (cl-strike, clavis.css), and the
   fix inked beside it. */

function MistakeRow({ before, after, i }: { before: string; after: string; i: number }) {
  const ref = useRef<HTMLLIElement>(null);
  const seen = useInView(ref, { once: true, margin: "0px 0px -90px 0px" });
  return (
    <li
      ref={ref}
      className={`grid grid-cols-1 items-start gap-4 py-8 md:grid-cols-[3.5rem_1fr_4.5rem_1.15fr] md:gap-8 md:py-10 ${seen ? "is-on" : ""}`}
      style={{ borderTop: "1px solid var(--tone-line)" }}
    >
      <span className="mono-label hidden md:block" style={{ color: "var(--tone-fg-4)", fontSize: "0.58rem", paddingTop: 6 }}>
        {String(i + 1).padStart(2, "0")}
      </span>
      <div>
        <span className="mono-label mb-2 block" style={{ color: "var(--tone-fg-4)", fontSize: "0.54rem" }}>
          Before
        </span>
        <span className="cl-strike" style={{ fontSize: "clamp(1.02rem, 1.25vw, 1.15rem)", lineHeight: 1.5, color: "var(--tone-fg-3)" }}>
          {before}
        </span>
      </div>
      <span aria-hidden className="cl-arrow hidden md:block" />
      <div>
        <span className="mono-label mb-2 block" style={{ color: "var(--schem)", fontSize: "0.54rem" }}>
          With Clavis
        </span>
        <span
          className="cl-ink block"
          style={{
            fontFamily: JAKARTA,
            fontSize: "clamp(1.25rem, 1.9vw, 1.7rem)",
            fontWeight: 700,
            letterSpacing: "-0.02em",
            lineHeight: 1.18,
            color: "var(--tone-fg)",
          }}
        >
          {after}
        </span>
      </div>
    </li>
  );
}

export function ClavisFewerMistakes() {
  return (
    <Plate id="fewer-mistakes" tone="bone" index="04" style={{ paddingBottom: HZ_PAD }}>
      {/* The early-access plate below is ink. */}
      <Horizon edge="bottom" dark="ink" />
      <PlateInner>
        <SectionHead
          index="04"
          label="Fewer mistakes"
          headline={["Fewer mistakes.", "By design."]}
          kicker={MISTAKES_KICKER}
          className="mb-12 md:mb-16"
        />
        <ol className="m-0 list-none p-0">
          {MISTAKES.map((m, i) => (
            <MistakeRow key={m.after} before={m.before} after={m.after} i={i} />
          ))}
        </ol>
        <div aria-hidden style={{ borderTop: "1px solid var(--tone-line)" }} />
      </PlateInner>
    </Plate>
  );
}

/* ─── 05 · The pilot (ink) ────────────────────────────────────────────────
   The closing offer. The page's ask everywhere else is a demo; here, for the
   visitor who has seen enough, it is the pilot, with the demo beside it. */

export function ClavisEarlyAccess() {
  return (
    <Plate id="early-access" tone="ink" index="05" className="overflow-hidden">
      <div aria-hidden className="blueprint-dot pointer-events-none absolute inset-0" />
      <PlateInner className="relative">
        <SectionHead
          index="05"
          label="Early access"
          headline={["Run your first", "pilot with us."]}
          className="mb-10 md:mb-14"
        />
        <div className="grid grid-cols-1 items-end gap-10 lg:grid-cols-[1fr_auto] lg:gap-16">
          <Rise>
            <p className="max-w-[52ch] leading-relaxed" style={{ fontSize: "1.1rem", color: "var(--tone-fg-2)" }}>
              {EARLY_ACCESS_BODY}
            </p>
            <p className="mt-4 max-w-[52ch] leading-relaxed" style={{ fontSize: "1.1rem", color: "var(--tone-fg-2)" }}>
              {EARLY_ACCESS_ASSISTANT}
            </p>
          </Rise>
          <Rise delay={0.1} className="flex flex-col gap-4 lg:items-end">
            <div className="flex flex-wrap items-center gap-3">
              <ClavisWaitlistButton intent="pilot" />
              <ClavisWaitlistButton variant="outline" href={CLAVIS_DEMO_HREF} />
            </div>
            <a href={`mailto:${CONTACT_EMAIL}`} className="mono-label no-underline transition-opacity duration-200 hover:opacity-60" style={{ color: "var(--tone-fg-3)" }}>
              Or write to {CONTACT_EMAIL}
            </a>
          </Rise>
        </div>
      </PlateInner>
    </Plate>
  );
}
