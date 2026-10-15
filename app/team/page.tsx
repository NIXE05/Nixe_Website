"use client";

import { motion } from "framer-motion";
import Link from "next/link";
import { useEffect, useState } from "react";

import { Button } from "@/components/Button";
import { Plate, PlateInner, SectionHead } from "@/components/Plate";
import { SmoothScroll } from "@/components/SmoothScroll";
import { WordReveal } from "@/components/WordReveal";

/* ─────────────────────────────────────────────────────────────
   THE BIO COPY BELOW IS PLACEHOLDER AND MUST NOT SHIP AS-IS.

   These are real, named people. Nothing here was written from
   knowledge of either founder, because there was none to draw on:
   the repo knows only that Harish Sivaram is listed as NIXE Labs'
   proprietor in the two privacy policies, and nothing at all
   about Akash Lakshmipathy. Invented credentials on a consultancy
   site are false claims about real individuals, so every bio is
   bracketed until the real text arrives.

   To finish: replace `role`, `bio` and `focus` for each founder,
   plus FOUNDING_STORY, then delete the DraftNotice component and
   its render call.
   ───────────────────────────────────────────────────────────── */

const CONTENT_IS_PLACEHOLDER = true;

type Founder = {
  initials: string;
  name: string;
  role: string;
  bio: string[];
  focus: string[];
};

const FOUNDERS: Founder[] = [
  {
    initials: "AL",
    name: "Akash Lakshmipathy",
    role: "[ Co-founder · discipline to confirm ]",
    bio: [
      "[ Placeholder. Replace with Akash's background: what they were doing before NIXE, and what brought them to this work. ]",
      "[ Placeholder. Replace with what Akash owns at NIXE day to day, and the kind of problem they most like being handed. ]",
    ],
    focus: ["[ focus area ]", "[ focus area ]", "[ focus area ]"],
  },
  {
    initials: "HS",
    name: "Harish Sivaram",
    role: "[ Co-founder · discipline to confirm ]",
    bio: [
      "[ Placeholder. Replace with Harish's background: what they were doing before NIXE, and what brought them to this work. ]",
      "[ Placeholder. Replace with what Harish owns at NIXE day to day, and the kind of problem they most like being handed. ]",
    ],
    focus: ["[ focus area ]", "[ focus area ]", "[ focus area ]"],
  },
];

const FOUNDING_STORY: string[] = [
  "[ Placeholder. Replace with why NIXE was started: the gap the two of you saw, and what you wanted to do differently. ]",
  "[ Placeholder. Replace with how the work splits between you, and why a two-person firm is the point rather than a stage you are passing through. ]",
];

const PRINCIPLES = [
  {
    num: "01",
    title: "You get the founders",
    body: "Every engagement is run by the people who do the work. Nothing is handed down to a bench you never meet.",
  },
  {
    num: "02",
    title: "A few at a time",
    body: "We take on a small number of engagements per quarter. Depth over volume, and the calendar to actually think.",
  },
  {
    num: "03",
    title: "We stay past launch",
    body: "Shipping is the middle of the job. We stay for the version that matters and the month-end that has to reconcile.",
  },
] as const;

/* ─── Draft banner: removed once real copy lands ─── */

function DraftNotice() {
  return (
    <div
      className="fixed bottom-0 left-0 right-0 z-[2000] px-6 py-3 text-center"
      style={{ background: "#0A0A0A", color: "#F5F4EF" }}
    >
      <span className="mono-label" style={{ fontSize: "0.58rem" }}>
        Draft: founder bios are placeholder text and must be replaced before this page ships
      </span>
    </div>
  );
}

/* ─── Typographic portrait ─── */

function Monogram({ initials }: { initials: string }) {
  return (
    <div
      aria-hidden
      className="relative flex items-center justify-center shrink-0 overflow-hidden"
      style={{
        aspectRatio: "1 / 1",
        border: "1px solid var(--tone-line)",
        background: "var(--tone-fill)",
      }}
    >
      <div className="absolute inset-0 blueprint-dot opacity-70" />
      <span
        className="relative select-none"
        style={{
          fontFamily: "var(--font-jakarta), system-ui, sans-serif",
          fontSize: "clamp(3.5rem, 8vw, 6.5rem)",
          fontWeight: 800,
          letterSpacing: "-0.04em",
          lineHeight: 1,
          color: "var(--tone-fg)",
        }}
      >
        {initials}
      </span>
      {(["top-3 left-3", "top-3 right-3 rotate-90", "bottom-3 right-3 rotate-180", "bottom-3 left-3 -rotate-90"] as const).map(
        (pos) => (
          <svg
            key={pos}
            className={`absolute size-[10px] ${pos}`}
            style={{ color: "var(--tone-fg-4)" }}
            viewBox="0 0 10 10"
            fill="none"
          >
            <path d="M0.5 0.2L0.5 9.2M0.2 0.5L9.2 0.5" stroke="currentColor" />
          </svg>
        ),
      )}
    </div>
  );
}

/* ─── Page chrome ─── */

function TeamNav() {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > window.innerHeight / 4);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <nav
      className="fixed top-0 left-0 right-0 z-[1000] flex items-center justify-between"
      style={{
        transition: "padding 0.5s cubic-bezier(0.76,0,0.24,1)",
        padding: scrolled ? "14px 16px" : "26px 40px",
      }}
    >
      <div
        className="relative flex w-full items-center justify-between transition-all duration-500"
        style={
          scrolled
            ? {
                background: "rgba(250,250,247,0.92)",
                backdropFilter: "blur(16px)",
                WebkitBackdropFilter: "blur(16px)",
                borderRadius: "10px",
                padding: "8px 16px",
                border: "1px solid rgba(10,10,10,0.08)",
                boxShadow: "0 2px 20px rgba(10,10,10,0.06)",
              }
            : {}
        }
      >
        <Link href="/" aria-label="NIXE home" className="no-underline">
          <span
            className="select-none tracking-[0.12em] inline-block"
            style={{
              fontFamily: "var(--font-jakarta), system-ui, sans-serif",
              fontSize: scrolled ? "1.05rem" : "1.25rem",
              fontWeight: 800,
              color: "var(--tone-fg)",
              transition: "font-size 0.5s cubic-bezier(0.76,0,0.24,1)",
            }}
          >
            NIXE
          </span>
        </Link>

        <div className="flex items-center gap-6">
          <Link
            href="/"
            className="mono-label no-underline transition-opacity duration-200 hover:opacity-60"
            style={{ color: "var(--tone-fg-3)" }}
          >
            ← Back
          </Link>
          <a
            href="/#contact"
            className="mono-label no-underline px-4 py-2.5 transition-opacity duration-200 hover:opacity-85"
            style={{ background: "var(--tone-fg)", color: "var(--tone-bg)" }}
          >
            Get in Touch
          </a>
        </div>
      </div>
    </nav>
  );
}

function TeamFooter() {
  return (
    <footer data-tone="ink" className="plate plate-ink relative">
      <div className="px-6 md:px-10 max-w-[1440px] mx-auto">
        <div
          className="flex flex-col md:flex-row items-center justify-between gap-8 py-12"
          style={{ borderTop: "1px solid var(--tone-line)" }}
        >
          <span
            className="select-none tracking-[0.12em]"
            style={{
              fontFamily: "var(--font-jakarta), system-ui, sans-serif",
              fontSize: "1.2rem",
              fontWeight: 800,
              color: "var(--tone-fg)",
            }}
          >
            NIXE
          </span>
          <div className="mono-label text-center space-y-1" style={{ color: "var(--tone-fg-3)" }}>
            <p>© 2026 NIXE</p>
            <p>nixe.in · Bangalore · Markham</p>
          </div>
          <Link
            href="/"
            className="mono-label no-underline transition-opacity duration-200 hover:opacity-60"
            style={{ color: "var(--tone-fg-3)" }}
          >
            ← Back to NIXE
          </Link>
        </div>
      </div>
    </footer>
  );
}

/* ─── Sections ─── */

function TeamHero() {
  return (
    <section
      data-tone="paper"
      className="plate plate-paper relative flex min-h-[70vh] flex-col justify-center overflow-hidden"
      style={{ paddingTop: "clamp(150px, 20vh, 230px)", paddingBottom: "clamp(70px, 9vh, 110px)" }}
    >
      <div className="absolute inset-0 blueprint-dot pointer-events-none" />
      <PlateInner className="relative z-10">
        <div className="mono-label mb-8" style={{ color: "var(--tone-fg-3)" }}>
          Team
        </div>
        <h1
          className="uppercase mb-10"
          style={{
            fontFamily: "var(--font-jakarta), system-ui, sans-serif",
            fontSize: "clamp(2.6rem, 6.4vw, 6.4rem)",
            fontWeight: 800,
            letterSpacing: "-0.035em",
            lineHeight: 0.93,
            color: "var(--tone-fg)",
          }}
        >
          <WordReveal delay={0.15}>Two people.</WordReveal>
          <WordReveal delay={0.3}>No bench.</WordReveal>
        </h1>
        <motion.p
          className="max-w-[52ch] leading-relaxed"
          style={{ fontSize: "1.08rem", color: "var(--tone-fg-2)" }}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.55 }}
        >
          NIXE is two co-founders. The people you meet are the people who architect the
          system, write the code and answer the phone when something breaks.
        </motion.p>
      </PlateInner>
    </section>
  );
}

function FoundingStory() {
  return (
    <Plate id="story" tone="bone" index="01">
      <PlateInner>
        <SectionHead
          index="01"
          label="Why NIXE"
          headline={["How this", "started."]}
          className="mb-14 md:mb-20"
        />
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_1fr] gap-12 lg:gap-24">
          <div className="flex flex-col gap-7">
            {FOUNDING_STORY.map((para, i) => (
              <motion.p
                key={i}
                className="leading-relaxed"
                style={{
                  fontSize: i === 0 ? "clamp(1.15rem, 1.7vw, 1.45rem)" : "1rem",
                  color: i === 0 ? "var(--tone-fg)" : "var(--tone-fg-2)",
                }}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: "-60px" }}
                transition={{ duration: 0.7, delay: i * 0.1 }}
              >
                {para}
              </motion.p>
            ))}
          </div>

          <div className="flex flex-col">
            {PRINCIPLES.map((pr, i) => (
              <motion.div
                key={pr.num}
                className="py-7"
                style={{ borderTop: "1px solid var(--tone-line)" }}
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: "-50px" }}
                transition={{ duration: 0.6, delay: i * 0.09 }}
              >
                <div
                  className="mono-label mb-3"
                  style={{ color: "var(--tone-fg-4)", fontSize: "0.58rem" }}
                >
                  {pr.num}
                </div>
                <h3
                  className="mb-3"
                  style={{
                    fontFamily: "var(--font-jakarta), system-ui, sans-serif",
                    fontSize: "1.2rem",
                    fontWeight: 800,
                    letterSpacing: "-0.02em",
                    color: "var(--tone-fg)",
                  }}
                >
                  {pr.title}
                </h3>
                <p style={{ fontSize: "0.95rem", color: "var(--tone-fg-2)", lineHeight: 1.6 }}>
                  {pr.body}
                </p>
              </motion.div>
            ))}
            <div style={{ borderTop: "1px solid var(--tone-line)" }} />
          </div>
        </div>
      </PlateInner>
    </Plate>
  );
}

function FounderProfile({ founder, index }: { founder: Founder; index: number }) {
  const flip = index % 2 === 1;

  return (
    <motion.div
      className="grid grid-cols-1 lg:grid-cols-[0.42fr_1fr] gap-10 lg:gap-16 items-start py-14 md:py-20"
      style={{ borderTop: "1px solid var(--tone-line)" }}
      initial={{ opacity: 0, y: 28 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-70px" }}
      transition={{ duration: 0.75, ease: [0.25, 0, 0.25, 1] }}
    >
      <div className={flip ? "lg:order-2" : ""}>
        <Monogram initials={founder.initials} />
      </div>

      <div className={flip ? "lg:order-1" : ""}>
        <h3
          className="uppercase mb-3"
          style={{
            fontFamily: "var(--font-jakarta), system-ui, sans-serif",
            fontSize: "clamp(1.8rem, 3.4vw, 3.2rem)",
            fontWeight: 800,
            letterSpacing: "-0.035em",
            lineHeight: 0.98,
            color: "var(--tone-fg)",
          }}
        >
          {founder.name}
        </h3>
        <div className="mono-label mb-8" style={{ color: "var(--tone-fg-3)" }}>
          {founder.role}
        </div>

        <div className="flex flex-col gap-5 mb-9 max-w-[58ch]">
          {founder.bio.map((para, i) => (
            <p key={i} className="leading-relaxed" style={{ fontSize: "1rem", color: "var(--tone-fg-2)" }}>
              {para}
            </p>
          ))}
        </div>

        <ul className="flex flex-wrap gap-2 list-none p-0 m-0">
          {founder.focus.map((f, i) => (
            <li
              key={`${f}-${i}`}
              className="mono-label px-3 py-2"
              style={{
                fontSize: "0.55rem",
                color: "var(--tone-fg-3)",
                border: "1px solid var(--tone-line)",
              }}
            >
              {f}
            </li>
          ))}
        </ul>
      </div>
    </motion.div>
  );
}

function Founders() {
  return (
    <Plate id="founders" tone="paper" index="02">
      <PlateInner>
        <SectionHead
          index="02"
          label="Co-founders"
          headline={["Who you", "work with."]}
          className="mb-10 md:mb-14"
        />
        <div className="flex flex-col">
          {FOUNDERS.map((f, i) => (
            <FounderProfile key={f.name} founder={f} index={i} />
          ))}
          <div style={{ borderTop: "1px solid var(--tone-line)" }} />
        </div>
      </PlateInner>
    </Plate>
  );
}

function TeamCTA() {
  return (
    <Plate id="talk" tone="ink" index="03">
      <div className="absolute inset-0 blueprint-dot pointer-events-none" />
      <PlateInner className="relative z-10">
        <div className="max-w-[44ch]">
          <div className="mono-label mb-8" style={{ color: "var(--tone-fg-3)" }}>
            03 / Get in touch
          </div>
          <h2
            className="uppercase mb-8"
            style={{
              fontFamily: "var(--font-jakarta), system-ui, sans-serif",
              fontSize: "clamp(2rem, 4.4vw, 4.2rem)",
              fontWeight: 800,
              letterSpacing: "-0.035em",
              lineHeight: 0.95,
              color: "var(--tone-fg)",
            }}
          >
            <WordReveal>Talk to</WordReveal>
            <WordReveal delay={0.16}>both of us.</WordReveal>
          </h2>
          <p className="leading-relaxed mb-11" style={{ fontSize: "1.05rem", color: "var(--tone-fg-2)" }}>
            There is no account manager to get past. Tell us what you are building and what
            is in the way, and you will hear back from one of us.
          </p>
          <Button href="/?intent=consultation#contact">Request a Consultation</Button>
        </div>
      </PlateInner>
    </Plate>
  );
}

export default function TeamPage() {
  return (
    <>
      <SmoothScroll />
      <TeamNav />
      <main className="relative">
        <TeamHero />
        <FoundingStory />
        <Founders />
        <TeamCTA />
      </main>
      <TeamFooter />
      {CONTENT_IS_PLACEHOLDER && <DraftNotice />}
    </>
  );
}
