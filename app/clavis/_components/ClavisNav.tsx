"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { NixeMark } from "@/components/brand/NixeMark";
import { ClavisWaitlistButton } from "@/components/ClavisWaitlistButton";

import { ClavisWordmark } from "./brand";

/** Vertical point the nav samples to decide which plate it is over. */
const PROBE_Y = 42;

/**
 * The product nav: the Clavis wordmark home, a "By NIXE" link carrying the
 * NIXE mark, and the early-access CTA. Like the homepage nav it probes the
 * plate beneath it and takes that plate's tone, so over an ink plate it turns
 * pearl-on-ink instead of sitting there as a paper sticker. The tone comes
 * from `plate-paper` / `plate-ink` (variables only, never `plate`), so the
 * wordmark and the button invert with no overrides of their own.
 */
export function ClavisNav() {
  const [scrolled, setScrolled] = useState(false);
  const [onInk, setOnInk] = useState(false);
  const progressRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY;
      setScrolled(y > window.innerHeight / 4);

      const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      progressRef.current?.style.setProperty("transform", `scaleX(${Math.min(1, y / max)})`);

      let ink = false;
      for (const el of document.querySelectorAll<HTMLElement>("[data-tone]")) {
        const r = el.getBoundingClientRect();
        if (r.top <= PROBE_Y && r.bottom > PROBE_Y) ink = el.dataset.tone === "ink";
      }
      setOnInk((prev) => (prev === ink ? prev : ink));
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
      aria-label="Clavis"
      className={`fixed left-0 right-0 top-0 z-[1000] ${onInk ? "plate-ink" : "plate-paper"} ${
        scrolled ? "px-3 py-3 md:px-4 md:py-3.5" : "px-6 py-5 md:px-10 md:py-[26px]"
      }`}
      style={{ transition: "padding 0.5s var(--ease-out-x)" }}
    >
      <div
        className="relative flex w-full items-center justify-between"
        style={{
          padding: scrolled ? "7px 8px 7px 14px" : "0",
          borderRadius: 10,
          border: `1px solid ${scrolled ? "var(--tone-line-soft)" : "transparent"}`,
          background: scrolled ? "color-mix(in srgb, var(--tone-bg) 88%, transparent)" : "transparent",
          backdropFilter: scrolled ? "blur(16px)" : "none",
          WebkitBackdropFilter: scrolled ? "blur(16px)" : "none",
          boxShadow: scrolled && !onInk ? "0 2px 20px rgba(10,10,10,0.06)" : "none",
          transition:
            "padding 0.5s var(--ease-out-x), background-color 0.4s var(--ease-io), border-color 0.4s var(--ease-io)",
        }}
      >
        {/* Journey hairline, once the pill has condensed */}
        <div
          ref={progressRef}
          aria-hidden
          className="pointer-events-none absolute bottom-0 left-[14px] right-[14px] h-px origin-left"
          style={{
            background: "var(--tone-fg-3)",
            transform: "scaleX(0)",
            opacity: scrolled ? 0.6 : 0,
            transition: "opacity 0.5s var(--ease-io)",
          }}
        />

        <Link href="/clavis" aria-label="Clavis home" className="no-underline">
          <ClavisWordmark
            size={scrolled ? 1 : 1.15}
            style={{ transition: "font-size 0.5s var(--ease-out-x)" }}
          />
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
          <ClavisWaitlistButton size="sm">Request Access</ClavisWaitlistButton>
        </div>
      </div>
    </nav>
  );
}
