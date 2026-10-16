"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { NixeMark } from "@/components/brand/NixeMark";
import { WaitlistButton } from "@/components/WaitlistButton";

import { CourtsyWordmark } from "./CourtsyWordmark";

/** Vertical point on screen the nav samples to decide what it is sitting over. */
const PROBE_Y = 42;
const THRESHOLD = 50;

/**
 * The product nav: Courtsy's wordmark, a way back to NIXE, and the one action
 * the page exists for. It behaves like the NIXE nav: it condenses past a
 * quarter screen, hides on the way down and returns on the way up, stays put
 * while a pinned plate covers the screen (the court), and probes the plate
 * under it so it reads on the dark plates (ink and night) as well as the light
 * ones. The probe swaps a tone class on the pill, so everything inside,
 * wordmark included, reads the same --tone-* variables the plates do.
 */
export function CourtsyNav() {
  const [scrolled, setScrolled] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [dark, setDark] = useState(true);
  const lastY = useRef(0);
  const progressRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // The plates' extents in page coordinates, measured off the scroll path:
    // reading every plate's rect (and the page's height) inside the scroll
    // handler forced a style and layout flush on every scroll event, the
    // largest script cost of a scroll down this page. Plates only move when
    // the page's layout changes, which the observer below sees; a stale read
    // is also refreshed when the browser is idle.
    type Box = { top: number; bottom: number; dark: boolean; pinned: boolean };
    let boxes: Box[] = [];
    let max = 1;
    let measuredAt = -1e9;
    let pending = 0;
    const measure = () => {
      pending = 0;
      const sy = window.scrollY;
      boxes = [];
      for (const el of document.querySelectorAll<HTMLElement>("[data-tone]")) {
        if (el.closest("nav")) continue;
        const r = el.getBoundingClientRect();
        boxes.push({
          top: r.top + sy,
          bottom: r.bottom + sy,
          dark: el.dataset.tone === "ink" || el.dataset.tone === "night",
          pinned: el.dataset.pinned !== undefined,
        });
      }
      max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      measuredAt = performance.now();
    };
    // Safari has no requestIdleCallback: a short timeout stands in for it.
    const hasIdle = typeof window.requestIdleCallback === "function";
    const idle = (fn: () => void) => (hasIdle ? window.requestIdleCallback(fn, { timeout: 600 }) : window.setTimeout(fn, 200));
    const unidle = (h: number) => (hasIdle ? window.cancelIdleCallback(h) : window.clearTimeout(h));

    const onScroll = () => {
      const vh = window.innerHeight;
      const y = window.scrollY;
      const delta = y - lastY.current;
      if (!pending && performance.now() - measuredAt > 2000) pending = idle(measure);

      setScrolled(y > vh / 4);
      progressRef.current?.style.setProperty("transform", `scaleX(${Math.min(1, y / max)})`);

      // Later boxes are nested deeper, so the innermost plate under the probe wins.
      const probe = y + PROBE_Y;
      let onDark = false;
      let pinned = false;
      for (const b of boxes) {
        if (b.top <= probe && b.bottom > probe) onDark = b.dark;
        if (b.pinned && b.top <= y && b.bottom >= y + vh) pinned = true;
      }
      setDark((prev) => (prev === onDark ? prev : onDark));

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

    remeasure();
    // The body's box changes whenever a plate's does (fonts, images, a
    // resize), so one observer keeps the extents true.
    const ro = new ResizeObserver(remeasure);
    ro.observe(document.body);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", remeasure);
    return () => {
      ro.disconnect();
      if (pending) unidle(pending);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", remeasure);
    };
  }, []);

  return (
    <nav
      aria-label="Courtsy"
      className={`fixed inset-x-0 top-0 z-[1000] ${
        scrolled ? "px-3 pt-3 md:px-4 md:pt-3.5" : "px-6 pt-6 md:px-10 md:pt-7"
      }`}
      style={{
        transform: hidden ? "translateY(-110%)" : "translateY(0)",
        transition: "transform 0.45s var(--ease-out-x), padding 0.5s var(--ease-out-x)",
      }}
    >
      <div
        className={`${dark ? "plate-ink" : "plate-paper"} relative flex w-full items-center justify-between gap-4`}
        style={{
          color: "var(--tone-fg)",
          borderRadius: 10,
          transition:
            "background-color 0.4s var(--ease-io), border-color 0.4s var(--ease-io), box-shadow 0.4s var(--ease-io), padding 0.5s var(--ease-out-x)",
          ...(scrolled
            ? {
                background: dark
                  ? "color-mix(in srgb, var(--th-ink) 72%, transparent)"
                  : "color-mix(in srgb, var(--th-paper) 92%, transparent)",
                backdropFilter: "blur(16px)",
                WebkitBackdropFilter: "blur(16px)",
                border: "1px solid var(--tone-line-soft)",
                // --shadow-tint is the theme's navy on light and black on the
                // dark tones: over night the pill lifts off the court's glow.
                boxShadow: dark
                  ? "0 10px 32px -8px color-mix(in srgb, var(--shadow-tint) 55%, transparent)"
                  : "0 2px 20px color-mix(in srgb, var(--shadow-tint) 8%, transparent)",
                padding: "6px 6px 6px 14px",
              }
            : { border: "1px solid transparent", padding: 0 }),
        }}
      >
        {/* Journey progress, along the pill's foot once it condenses. */}
        <div
          ref={progressRef}
          aria-hidden
          className="pointer-events-none absolute bottom-0 left-[14px] right-[14px] h-px origin-left"
          style={{
            background: "var(--tone-fg-2)",
            transform: "scaleX(0)",
            opacity: scrolled ? 0.5 : 0,
            transition: "opacity 0.5s ease",
          }}
        />

        <a href="#top" aria-label="Courtsy, back to top" className="block py-2.5">
          <CourtsyWordmark height={16} />
        </a>

        <div className="flex items-center gap-4 md:gap-6">
          <Link
            href="/"
            aria-label="By NIXE"
            className="flex items-center gap-2 py-2 no-underline transition-opacity duration-200 hover:opacity-60"
            style={{ color: "var(--tone-fg-2)" }}
          >
            <span className="mono-label" aria-hidden style={{ fontSize: "0.6rem" }}>
              By
            </span>
            <NixeMark title="NIXE" style={{ height: 10, width: "auto" }} />
          </Link>
          <WaitlistButton size="sm" variant="tone">
            Join Waitlist
          </WaitlistButton>
        </div>
      </div>
    </nav>
  );
}
