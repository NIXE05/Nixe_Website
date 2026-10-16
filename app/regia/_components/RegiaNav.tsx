"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { NixeMark } from "@/components/brand/NixeMark";

/**
 * Regia's own nav. It behaves as NIXE's does (components/Nav.tsx): the pill
 * condenses past a quarter screen, hides on the way down and returns on the
 * way up, stays put while a pinned plate covers the screen, and inverts
 * itself over the dark plates so it reads on Regia's night and on its paper.
 *
 * What differs is how it knows what it is over. NIXE's nav measures every
 * plate on every scroll event; this one measures them once (and again when
 * the page's size changes) as document offsets, and on scroll only compares
 * those numbers with scrollY. No layout is read while the page scrolls.
 * Where a seam carries a dark plate on into a light one (Seam.tsx), the bar
 * reads the band's reach with the seam's own arithmetic, so it turns dark
 * over the band and not only once the plate itself arrives.
 *
 * Colours come from the theme primitives (--th-*), not from a plate: the nav
 * sits outside every plate. Regia has no logo file, so the name is type.
 */

const DEMO_HREF = "/?intent=regia#contact";
/** The point under the bar the nav samples. */
const PROBE_Y = 42;
const THRESHOLD = 50;

type Span = { top: number; bottom: number; dark: boolean; pinned: boolean };
/** A seam's boundary (document y), its band's full depth, and which side of
 *  the boundary its dark lies in (Seam.tsx). */
type SeamAt = { at: number; depth: number; top: boolean };

export function RegiaWordmark({ size = 1.15, color = "var(--tone-fg)" }: { size?: number; color?: string }) {
  return (
    <span
      className="select-none inline-block"
      style={{
        fontFamily: "var(--font-jakarta), system-ui, sans-serif",
        fontSize: `${size}rem`,
        fontWeight: 800,
        letterSpacing: "0.14em",
        color,
        transition: "color 0.4s ease, font-size 0.5s var(--ease-out-x)",
      }}
    >
      REGIA
    </span>
  );
}

export function RegiaNav() {
  const [scrolled, setScrolled] = useState(false);
  const [hidden, setHidden] = useState(false);
  // The page opens on the night hero, so the bar starts dressed for it; the
  // first scroll check corrects it if the page loads further down.
  const [dark, setDark] = useState(true);
  const progressRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let spans: Span[] = [];
    let seams: SeamAt[] = [];
    let max = 1;
    let last = window.scrollY;
    // The seams move with the scroll only where scroll-driven animations run
    // and motion is welcome; elsewhere each band sits at its full depth.
    const moving =
      typeof CSS !== "undefined" &&
      CSS.supports("animation-timeline: view()") &&
      !window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const measure = () => {
      const y = window.scrollY;
      spans = Array.from(document.querySelectorAll<HTMLElement>("[data-tone]")).map((el) => {
        const r = el.getBoundingClientRect();
        const tone = el.dataset.tone;
        return {
          top: r.top + y,
          bottom: r.bottom + y,
          dark: tone === "ink" || tone === "night",
          pinned: el.dataset.pinned !== undefined,
        };
      });
      seams = Array.from(document.querySelectorAll<HTMLElement>("[data-rg-seam]")).map((el) => ({
        at: el.getBoundingClientRect().top + y,
        depth: el.querySelector<HTMLElement>(".rg-seam-slide")?.offsetHeight ?? 0,
        top: el.dataset.rgSeam === "top",
      }));
      max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    };

    const onScroll = () => {
      const y = window.scrollY;
      const vh = window.innerHeight;
      const delta = y - last;
      setScrolled(y > vh / 4);
      progressRef.current?.style.setProperty("transform", `scaleX(${Math.min(1, y / max)})`);

      const probe = y + PROBE_Y;
      let isDark = false;
      let pinned = false;
      // The innermost plate under the probe wins (a plate can hold one).
      let best = Infinity;
      for (const s of spans) {
        if (s.top <= probe && s.bottom > probe && s.bottom - s.top < best) {
          best = s.bottom - s.top;
          isDark = s.dark;
        }
        if (s.pinned && s.top <= y && s.bottom >= y + vh) pinned = true;
      }
      // A seam's dark reaches into the light plate beside it: the band's
      // reach, by the same arithmetic as its view timeline (the boundary's
      // travel up the screen, 0 at the foot to 1 at the top).
      for (const s of seams) {
        const p = moving ? Math.min(1, Math.max(0, (vh - (s.at - y)) / vh)) : s.top ? 0 : 1;
        const reach = s.depth * (s.top ? 1 - p : p);
        if (s.top ? probe >= s.at && probe < s.at + reach : probe < s.at && probe >= s.at - reach) isDark = true;
      }
      setDark((prev) => (prev === isDark ? prev : isDark));

      if (y > vh && !pinned) {
        if (delta > THRESHOLD) setHidden(true);
        if (delta < -THRESHOLD) setHidden(false);
      } else {
        setHidden(false);
      }
      if (Math.abs(delta) > THRESHOLD) last = y;
    };

    measure();
    onScroll();
    const ro = new ResizeObserver(() => {
      measure();
      onScroll();
    });
    ro.observe(document.body);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", measure);
    return () => {
      ro.disconnect();
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", measure);
    };
  }, []);

  const fg = dark ? "var(--th-night-fg)" : "var(--th-fg)";
  const ground = dark ? "var(--th-night)" : "var(--th-paper)";
  const fgDim = `color-mix(in srgb, ${fg} 62%, transparent)`;

  return (
    <nav
      className="rg-nav fixed top-0 left-0 right-0 z-[1000] flex items-center justify-between"
      style={{
        transform: hidden ? "translateY(-100%)" : "translateY(0)",
        transition: "transform 0.45s var(--ease-out-x), padding 0.5s var(--ease-out-x)",
        padding: scrolled ? "14px 16px" : "22px 24px",
      }}
      data-dark={dark ? "" : undefined}
    >
      <div
        className="rg-nav-pill relative flex w-full items-center justify-between transition-all duration-500 md:px-4"
        style={
          scrolled
            ? {
                background: dark
                  ? "color-mix(in srgb, var(--th-ink) 74%, transparent)"
                  : "color-mix(in srgb, var(--th-paper) 92%, transparent)",
                backdropFilter: "blur(16px)",
                WebkitBackdropFilter: "blur(16px)",
                borderRadius: "10px",
                padding: "8px 10px 8px 16px",
                border: `1px solid color-mix(in srgb, ${fg} ${dark ? 14 : 8}%, transparent)`,
                boxShadow: dark ? "none" : "0 2px 20px color-mix(in srgb, var(--shadow-tint) 8%, transparent)",
              }
            : {}
        }
      >
        {/* Journey progress, along the pill's foot once it condenses */}
        <div
          ref={progressRef}
          aria-hidden
          className="absolute bottom-0 left-[14px] right-[14px] h-px origin-left pointer-events-none"
          style={{
            background: fgDim,
            transform: "scaleX(0)",
            opacity: scrolled ? 0.5 : 0,
            transition: "opacity 0.5s ease, background-color 0.4s ease",
          }}
        />

        <Link href="/regia" aria-label="Regia home" className="no-underline" style={{ color: fg, transition: "color 0.4s ease" }}>
          <RegiaWordmark size={scrolled ? 1 : 1.15} color={fg} />
        </Link>

        <div className="flex items-center gap-6">
          {/* "By NIXE", with the logotype rather than the word. */}
          <Link
            href="/"
            className="hidden items-baseline gap-2 no-underline transition-opacity duration-200 hover:opacity-60 sm:inline-flex"
            style={{ color: fgDim, transition: "color 0.4s ease, opacity 0.2s" }}
          >
            <span className="mono-label">By</span>
            <NixeMark title="NIXE" style={{ height: 8, width: "auto" }} />
          </Link>
          <a
            href={DEMO_HREF}
            className="rg-nav-cta mono-label whitespace-nowrap no-underline px-4 py-2.5"
            style={{ background: fg, color: ground, transition: "background-color 0.4s ease, color 0.4s ease, opacity 0.2s" }}
          >
            Request a Demo
          </a>
        </div>
      </div>
    </nav>
  );
}
