"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { NixeMark } from "@/components/brand/NixeMark";

/**
 * Pico's product nav. It behaves like the NIXE nav (components/Nav.tsx):
 * transparent at the top, a pill once the page is under way, hidden while
 * scrolling down and back on the way up, never hidden while a pinned plate
 * fills the screen, and inverted over the dark plates it crosses.
 *
 * Unlike the NIXE nav it does not read the plates' boxes on every scroll
 * frame: an IntersectionObserver watches a one-pixel band at the bar's
 * height and reports which plate crosses it, so the scroll costs nothing.
 * The pinned plates' extents are measured on resize, not per frame.
 *
 * It must stay a direct child of the route's theme marker (layout.tsx):
 * X-ray restyles `body > [data-theme] > nav`.
 */

/** Where on screen the bar samples what it is sitting over. */
const PROBE_Y = 42;
const THRESHOLD = 50;

export function PicoNav({ betaHref, betaLabel }: { betaHref: string; betaLabel: string }) {
  const [scrolled, setScrolled] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [dark, setDark] = useState(true);
  const progressRef = useRef<HTMLDivElement>(null);

  // Which plate is under the bar.
  useEffect(() => {
    let io: IntersectionObserver | null = null;
    const under = new Map<Element, boolean>();
    const build = () => {
      io?.disconnect();
      under.clear();
      const vh = window.innerHeight;
      io = new IntersectionObserver(
        (entries) => {
          for (const e of entries) under.set(e.target, e.isIntersecting);
          let tone: string | undefined;
          for (const [el, on] of under) if (on) tone = (el as HTMLElement).dataset.tone;
          if (tone) setDark(tone === "night" || tone === "ink");
        },
        { rootMargin: `-${PROBE_Y}px 0px -${Math.max(0, vh - PROBE_Y - 1)}px 0px` },
      );
      document.querySelectorAll("[data-tone]").forEach((el) => io!.observe(el));
    };
    build();
    window.addEventListener("resize", build);
    return () => {
      window.removeEventListener("resize", build);
      io?.disconnect();
    };
  }, []);

  // Condense, hide on the way down, and the journey hairline.
  useEffect(() => {
    let last = window.scrollY;
    let pinned: [number, number][] = [];
    let raf = 0;
    const measure = () => {
      pinned = Array.from(document.querySelectorAll<HTMLElement>("[data-pinned]")).map((el) => {
        // The plate's own pinned run (its sticky track), or the plate.
        const track = el.querySelector<HTMLElement>(".pk-globe-track");
        const box = (track && track.offsetHeight > 0 ? track : el).getBoundingClientRect();
        return [box.top + window.scrollY, box.bottom + window.scrollY];
      });
    };
    const onScroll = () => {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        const vh = window.innerHeight;
        const y = window.scrollY;
        setScrolled(y > vh / 4);
        const max = Math.max(1, document.documentElement.scrollHeight - vh);
        progressRef.current?.style.setProperty("transform", `scaleX(${Math.min(1, y / max).toFixed(4)})`);
        const onPin = pinned.some(([a, b]) => y >= a - 2 && y + vh <= b + 2);
        const delta = y - last;
        if (y > vh && !onPin) {
          if (delta > THRESHOLD) setHidden(true);
          if (delta < -THRESHOLD) setHidden(false);
        } else {
          setHidden(false);
        }
        if (Math.abs(delta) > THRESHOLD) last = y;
      });
    };
    measure();
    onScroll();
    const ro = new ResizeObserver(() => measure());
    ro.observe(document.body);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      if (raf) cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  return (
    <nav
      className={`pk-nav fixed left-0 right-0 top-0 z-[1000] ${dark ? "is-dark" : "is-light"} ${scrolled ? "is-scrolled" : ""}`}
      style={{ transform: hidden ? "translateY(-100%)" : "translateY(0)" }}
      aria-label="Pico"
    >
      <div className="pk-nav-bar relative flex w-full items-center justify-between">
        <div ref={progressRef} aria-hidden className="pk-nav-progress pointer-events-none absolute bottom-0 left-[14px] right-[14px] h-px origin-left" />

        <Link href="/pico" aria-label="Pico home" className="no-underline">
          <span className="pk-wordmark inline-flex select-none items-center">
            <Image src="/apps/pico/icon.png" alt="" width={30} height={30} className="pk-wordmark-icon rounded-[22%]" />
            <span className="pk-wordmark-text ml-3">PICO</span>
          </span>
        </Link>

        <div className="flex items-center gap-6">
          <Link href="/" className="pk-by hidden items-baseline gap-2 no-underline sm:inline-flex">
            <span className="mono-label">By</span>
            <NixeMark title="NIXE" style={{ height: 8, width: "auto" }} />
          </Link>
          <a href={betaHref} className="pk-nav-cta mono-label whitespace-nowrap px-4 py-2.5 no-underline">
            {betaLabel}
          </a>
        </div>
      </div>
    </nav>
  );
}
