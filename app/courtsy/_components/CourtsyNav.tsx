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
 * the page exists for. It behaves like the homepage nav (condenses past a
 * quarter screen, hides on the way down, returns on the way up) and, like it,
 * probes the plate under it so it reads on ink as well as paper. Here the
 * probe swaps a tone class on the pill, so everything inside reads the same
 * --tone-* variables the plates do.
 */
export function CourtsyNav() {
  const [scrolled, setScrolled] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [onInk, setOnInk] = useState(false);
  const lastY = useRef(0);

  useEffect(() => {
    const onScroll = () => {
      const vh = window.innerHeight;
      const y = window.scrollY;
      const delta = y - lastY.current;

      setScrolled(y > vh / 4);

      let ink = false;
      for (const el of document.querySelectorAll<HTMLElement>("[data-tone]")) {
        const r = el.getBoundingClientRect();
        if (r.top <= PROBE_Y && r.bottom > PROBE_Y) ink = el.dataset.tone === "ink";
      }
      setOnInk((prev) => (prev === ink ? prev : ink));

      if (y > vh) {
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
        className={`${onInk ? "plate-ink" : "plate-paper"} relative flex w-full items-center justify-between gap-4`}
        style={{
          color: "var(--tone-fg)",
          borderRadius: 10,
          transition:
            "background-color 0.4s var(--ease-io), border-color 0.4s var(--ease-io), padding 0.5s var(--ease-out-x)",
          ...(scrolled
            ? {
                background: onInk ? "rgba(10,10,10,0.72)" : "rgba(250,250,247,0.92)",
                backdropFilter: "blur(16px)",
                WebkitBackdropFilter: "blur(16px)",
                border: "1px solid var(--tone-line-soft)",
                boxShadow: onInk ? "none" : "0 2px 20px rgba(10,10,10,0.06)",
                padding: "6px 6px 6px 14px",
              }
            : { border: "1px solid transparent", padding: 0 }),
        }}
      >
        <a href="#top" aria-label="Courtsy, back to top" className="block py-2.5">
          <CourtsyWordmark height={16} onInk={onInk} />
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
