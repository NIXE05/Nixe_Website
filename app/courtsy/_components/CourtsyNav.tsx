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
    const onScroll = () => {
      const vh = window.innerHeight;
      const y = window.scrollY;
      const delta = y - lastY.current;

      setScrolled(y > vh / 4);

      const max = Math.max(1, document.documentElement.scrollHeight - vh);
      progressRef.current?.style.setProperty("transform", `scaleX(${Math.min(1, y / max)})`);

      let onDark = false;
      let pinned = false;
      for (const el of document.querySelectorAll<HTMLElement>("[data-tone]")) {
        if (el.closest("nav")) continue;
        const r = el.getBoundingClientRect();
        if (r.top <= PROBE_Y && r.bottom > PROBE_Y) onDark = el.dataset.tone === "ink" || el.dataset.tone === "night";
        if (el.dataset.pinned !== undefined && r.top <= 0 && r.bottom >= vh) pinned = true;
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

    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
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
