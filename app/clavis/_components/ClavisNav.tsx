"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { NixeMark } from "@/components/brand/NixeMark";
import { ClavisWaitlistButton } from "@/components/ClavisWaitlistButton";
import { CLAVIS_DEMO_HREF } from "@/lib/booking";

import { ClavisWordmark } from "./brand";

/** Vertical point the nav samples to decide which plate it is over. */
const PROBE_Y = 42;
/** Scroll this far in one direction before the bar hides or comes back. */
const THRESHOLD = 50;

type Tone = "paper" | "ink" | "night";

/**
 * The product nav: the Clavis wordmark home, a "By NIXE" link carrying the
 * NIXE mark, and the early-access CTA. It behaves like the homepage nav: it
 * probes the plate beneath it and takes that plate's tone (paper, ink or the
 * night set pieces), hides on the way down and comes back on the way up, and
 * stays put while a pinned plate covers the screen (the Night Shift), where a
 * vanishing bar would read as a glitch.
 *
 * The tone comes from `plate-paper` / `plate-ink` / `plate-night` (variables
 * only, never `plate`), so the wordmark, the mark and the button invert with
 * no overrides of their own. On light the condensed pill casts a shadow in
 * the theme's tint; on dark it is a rim and nothing else.
 */
/** `demoHref`: where "Book a Demo" goes. "#book" glides to the plate on /clavis and /clavis/demo; a page without it
    (a director's card) sends it to /clavis/demo. */
export function ClavisNav({ demoHref = CLAVIS_DEMO_HREF }: { demoHref?: string } = {}) {
  const [scrolled, setScrolled] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [tone, setTone] = useState<Tone>("night");
  const progressRef = useRef<HTMLDivElement>(null);
  const lastY = useRef(0);

  useEffect(() => {
    // The plates' spans in document coordinates, measured on resize (and
    // whenever the page's height changes), so a scroll frame reads no layout.
    let spans: { top: number; bottom: number; tone: Tone; pinned: boolean }[] = [];
    // Horizons (Horizon.tsx): the dark carried into a light plate's edge. The
    // band's depth follows the boundary up the screen, so it is recomputed
    // here with the same arithmetic as the CSS timeline: the boundary's travel
    // from the bottom of the screen (0) to the top (1).
    let seams: { b: number; d: number; top: boolean; tone: Tone }[] = [];
    const moving =
      typeof CSS !== "undefined" &&
      CSS.supports?.("animation-timeline: view()") &&
      !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let docH = 1;
    const measure = () => {
      const y = window.scrollY;
      spans = Array.from(document.querySelectorAll<HTMLElement>("[data-tone]"))
        .filter((el) => !el.closest("nav"))
        .map((el) => {
          const r = el.getBoundingClientRect();
          const t = el.dataset.tone;
          return {
            top: r.top + y,
            bottom: r.bottom + y,
            tone: t === "night" ? "night" : t === "ink" ? "ink" : "paper",
            pinned: el.dataset.pinned !== undefined,
          };
        });
      seams = Array.from(document.querySelectorAll<HTMLElement>("[data-hz]")).map((el) => ({
        b: el.getBoundingClientRect().top + y,
        d: el.querySelector<HTMLElement>(".hz-reach")?.offsetHeight ?? 0,
        top: el.dataset.hz !== "bottom",
        tone: el.dataset.hzDark === "ink" ? "ink" : "night",
      }));
      docH = document.documentElement.scrollHeight;
    };

    const onScroll = () => {
      const y = window.scrollY;
      const vh = window.innerHeight;
      const delta = y - lastY.current;
      setScrolled(y > vh / 4);

      const max = Math.max(1, docH - vh);
      progressRef.current?.style.setProperty("transform", `scaleX(${Math.min(1, y / max)})`);

      let next: Tone = "paper";
      let pinned = false;
      for (const s of spans) {
        if (s.top - y <= PROBE_Y && s.bottom - y > PROBE_Y) next = s.tone;
        // A few px of slack: the pin's last frame leaves the plate's bottom a
        // fraction of a pixel above the fold.
        if (s.pinned && s.top - y <= 4 && s.bottom - y >= vh - 4) pinned = true;
      }
      const probe = y + PROBE_Y;
      for (const h of seams) {
        // Still, the dark rests past the boundary (clavis.css HORIZON): reaching nothing.
        const k = moving ? Math.min(1, Math.max(0, 1 - (h.b - y) / vh)) : h.top ? 1 : 0;
        const depth = h.top ? h.d * (1 - k) : h.d * k;
        if (h.top ? probe >= h.b && probe < h.b + depth : probe >= h.b - depth && probe < h.b) next = h.tone;
      }
      setTone((prev) => (prev === next ? prev : next));

      if (y > vh && !pinned) {
        if (delta > THRESHOLD) setHidden(true);
        if (delta < -THRESHOLD) setHidden(false);
      } else {
        setHidden(false);
      }
      if (Math.abs(delta) > THRESHOLD) lastY.current = y;
    };

    const remeasure = () => {
      measure();
      onScroll();
    };
    measure();
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", remeasure);
    // Fonts and lazy layout move the plates after load.
    const ro = new ResizeObserver(remeasure);
    ro.observe(document.body);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", remeasure);
      ro.disconnect();
    };
  }, []);

  const dark = tone !== "paper";

  return (
    <nav
      aria-label="Clavis"
      className={`fixed left-0 right-0 top-0 z-[1000] plate-${tone} ${
        scrolled ? "px-3 py-3 md:px-4 md:py-3.5" : "px-6 py-5 md:px-10 md:py-[26px]"
      }`}
      style={{
        transform: hidden ? "translateY(-100%)" : "translateY(0)",
        transition: "padding 0.5s var(--ease-out-x), transform 0.45s var(--ease-out-x)",
      }}
    >
      <div
        className="relative flex w-full items-center justify-between"
        style={{
          padding: scrolled ? "7px 8px 7px 14px" : "0",
          borderRadius: 10,
          border: `1px solid ${scrolled ? (dark ? "var(--tone-line)" : "var(--tone-line-soft)") : "transparent"}`,
          background: scrolled ? `color-mix(in srgb, var(--tone-bg) ${dark ? 78 : 88}%, transparent)` : "transparent",
          backdropFilter: scrolled ? "blur(16px)" : "none",
          WebkitBackdropFilter: scrolled ? "blur(16px)" : "none",
          boxShadow: scrolled && !dark ? "0 2px 20px color-mix(in srgb, var(--shadow-tint) 8%, transparent)" : "none",
          transition:
            "padding 0.5s var(--ease-out-x), background-color 0.4s var(--ease-io), border-color 0.4s var(--ease-io), box-shadow 0.4s var(--ease-io)",
        }}
      >
        {/* Journey hairline, once the pill has condensed */}
        <div
          ref={progressRef}
          aria-hidden
          className="pointer-events-none absolute bottom-0 left-[14px] right-[14px] h-px origin-left"
          style={{
            background: dark ? "var(--schem-2)" : "var(--tone-fg-3)",
            transform: "scaleX(0)",
            opacity: scrolled ? 0.6 : 0,
            transition: "opacity 0.5s var(--ease-io)",
          }}
        />

        <Link href="/clavis" aria-label="Clavis home" className="no-underline">
          <ClavisWordmark size={scrolled ? 1 : 1.15} style={{ transition: "font-size 0.5s var(--ease-out-x)" }} />
        </Link>

        <div className="flex items-center gap-4 md:gap-6">
          <Link
            href="/"
            className="inline-flex items-center gap-2 no-underline transition-opacity duration-200 hover:opacity-60"
            style={{ color: "var(--tone-fg)" }}
          >
            <span className="mono-label" style={{ color: "var(--tone-fg-3)" }}>
              By
            </span>
            <NixeMark style={{ height: 10, width: "auto" }} />
          </Link>
          <ClavisWaitlistButton size="sm" href={demoHref} />
        </div>
      </div>
    </nav>
  );
}
