"use client";

import { motion, useReducedMotion } from "framer-motion";
import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";

import { NixeMark } from "@/components/brand/NixeMark";

import { MUTED } from "./tokens";

const OUT_X = [0.16, 1, 0.3, 1] as const;

/**
 * A hairline that is drafted rather than simply present: a blueprint
 * construction line runs out first, the ink follows a beat behind it over the
 * same path, and the construction lifts off. It sits along the bottom edge of
 * its (relatively positioned) parent.
 *
 * Reduced motion changes only the timings, never the markup, so the server
 * and client renders stay identical: the line is simply there, already inked.
 *
 * The untransformed wrapper is what gets observed. Observing the strokes
 * themselves fails on phones: at scaleX(0) their box collapses to a point at
 * the 24px gutter, which a horizontal root margin puts outside the viewport,
 * so they never draw. For the same reason the margin is bottom-only.
 */
export function DrawnRule() {
  const reduced = useReducedMotion();
  return (
    <motion.span
      aria-hidden
      className="pointer-events-none absolute inset-x-0 bottom-0 h-px"
      initial="plan"
      whileInView="inked"
      viewport={{ once: true, margin: "0px 0px -40px 0px" }}
    >
      <motion.span
        className="absolute inset-0 origin-left"
        style={{ background: "var(--schem-2)" }}
        variants={{
          plan: { scaleX: 0, opacity: 1 },
          inked: {
            scaleX: 1,
            opacity: 0,
            transition: {
              scaleX: { duration: reduced ? 0 : 0.75, ease: OUT_X },
              opacity: { duration: reduced ? 0 : 0.7, delay: reduced ? 0 : 1, ease: "linear" },
            },
          },
        }}
      />
      <motion.span
        className="absolute inset-0 origin-left"
        style={{ background: "var(--tone-line)" }}
        variants={{
          plan: { scaleX: 0 },
          inked: {
            scaleX: 1,
            transition: { duration: reduced ? 0 : 1.05, delay: reduced ? 0 : 0.28, ease: OUT_X },
          },
        }}
      />
    </motion.span>
  );
}

/** A mono link whose label rolls up to an inked copy on hover (the footer's idiom). */
export function SlideLink({ href, label }: { href: string; label: string }) {
  return (
    <Link
      href={href}
      className="group/sl relative isolate inline-flex overflow-hidden transition-transform duration-400 ease-(--ease-out) hover:-translate-y-[2px]"
    >
      <span
        className="mono-label transition-transform duration-400 ease-(--ease-out) group-hover/sl:-translate-y-full"
        style={{ color: "var(--tone-fg-2)" }}
      >
        {label}
      </span>
      <span
        aria-hidden
        className="mono-label absolute inset-0 translate-y-full transition-transform duration-400 ease-(--ease-out) group-hover/sl:translate-y-0"
        style={{ color: "var(--tone-fg)" }}
      >
        {label}
      </span>
    </Link>
  );
}

/** The NIXE mark, home. */
export function HomeMark() {
  return (
    <Link
      href="/"
      aria-label="NIXE home"
      className="inline-flex transition-opacity duration-300 hover:opacity-60"
      style={{ color: "var(--tone-fg)" }}
    >
      <NixeMark style={{ height: 11, width: "auto" }} />
    </Link>
  );
}

export interface ContentsItem {
  num: string;
  title: string;
  id: string;
}

const pad = (n: number) => String(n).padStart(2, "0");

/**
 * The policy's contents, built from its own section headings (the sheet reads
 * them off the <Section> children, so the list cannot drift from the copy).
 * A sticky rail beside the text from `lg`, a fold-out list above it below that.
 * The rail marks the section whose label has crossed into the top third of
 * the viewport.
 */
export function Contents({ items }: { items: ContentsItem[] }) {
  const [active, setActive] = useState<string | null>(null);
  const [overflows, setOverflows] = useState(false);
  const railRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const live = new Set<string>();
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) live.add(e.target.id);
          else live.delete(e.target.id);
        }
        let current: string | null = null;
        for (const it of items) if (live.has(it.id)) current = it.id;
        setActive(current);
      },
      { rootMargin: "0px 0px -66% 0px" },
    );
    for (const it of items) {
      const el = document.getElementById(it.id);
      if (el) io.observe(el);
    }
    return () => io.disconnect();
  }, [items]);

  // Only a rail taller than the viewport needs to scroll on its own, and only
  // then should it keep the wheel from lenis. Otherwise wheeling over it moves
  // the page, smoothly, like anywhere else.
  useEffect(() => {
    const el = railRef.current;
    if (!el) return;
    const check = () => setOverflows(el.scrollHeight > el.clientHeight + 1);
    check();
    window.addEventListener("resize", check);
    return () => window.removeEventListener("resize", check);
  }, []);

  if (!items.length) return null;

  return (
    <>
      <nav
        ref={railRef}
        aria-label="Contents"
        data-lenis-prevent={overflows ? "" : undefined}
        className="sticky top-10 -ml-4 hidden max-h-[calc(100dvh-5rem)] overflow-y-auto pl-4 lg:block"
        style={{ scrollbarWidth: overflows ? "thin" : "none" }}
      >
        <div className="relative flex items-baseline justify-between pb-3">
          <span className="mono-label" style={{ color: MUTED }}>
            Contents
          </span>
          <span aria-hidden className="mono-label" style={{ color: "var(--tone-fg-4)", fontSize: "0.56rem" }}>
            {pad(items.length)}
          </span>
          <DrawnRule />
        </div>
        <ol className="mt-3 pb-2">
          {items.map((it) => {
            const on = it.id === active;
            return (
              <li key={it.id}>
                <a
                  href={`#${it.id}`}
                  aria-current={on ? "location" : undefined}
                  className={`relative grid grid-cols-[1.9rem_1fr] items-baseline py-[5px] transition-colors duration-300 ${
                    on
                      ? "text-[color:var(--tone-fg)]"
                      : "text-[color:var(--tone-fg-2)] hover:text-[color:var(--tone-fg)]"
                  }`}
                >
                  <span
                    aria-hidden
                    className="absolute -left-4 top-[1.05em] h-px w-2.5 origin-left transition-transform duration-500 ease-(--ease-out)"
                    style={{ background: "var(--tone-fg)", transform: on ? "scaleX(1)" : "scaleX(0)" }}
                  />
                  <span className="mono-label" style={{ fontSize: "0.56rem" }}>
                    {it.num}
                  </span>
                  <span style={{ fontSize: "0.8rem", lineHeight: 1.4, fontWeight: 500 }}>{it.title}</span>
                </a>
              </li>
            );
          })}
        </ol>
      </nav>

      <details
        className="group/toc lg:hidden"
        style={{ borderTop: "1px solid var(--tone-line)", borderBottom: "1px solid var(--tone-line)" }}
      >
        <summary className="flex cursor-pointer list-none items-center justify-between py-4 [&::-webkit-details-marker]:hidden">
          <span className="mono-label" style={{ color: "var(--tone-fg-2)" }}>
            Contents
          </span>
          <span aria-hidden className="mono-label flex items-center gap-3" style={{ color: MUTED }}>
            {pad(items.length)}
            <span
              className="inline-block transition-transform duration-300 ease-(--ease-out) group-open/toc:rotate-45"
              style={{ fontSize: "0.95rem", letterSpacing: 0 }}
            >
              +
            </span>
          </span>
        </summary>
        <ol className="pb-4">
          {items.map((it) => (
            <li key={it.id}>
              <a
                href={`#${it.id}`}
                className="grid grid-cols-[2rem_1fr] items-baseline py-2"
                style={{ color: "var(--tone-fg-2)" }}
              >
                <span className="mono-label" style={{ fontSize: "0.56rem" }}>
                  {it.num}
                </span>
                <span style={{ fontSize: "0.9rem", lineHeight: 1.4 }}>{it.title}</span>
              </a>
            </li>
          ))}
        </ol>
      </details>
    </>
  );
}

/**
 * The slim ink row that closes a product's page above the site footer:
 * wordmark, provenance, and the two ways back.
 */
export function ProductRow({
  wordmark,
  back,
}: {
  wordmark: ReactNode;
  back: { href: string; label: string };
}) {
  return (
    <div data-tone="ink" className="plate plate-ink print:hidden">
      <div className="mx-auto max-w-[1440px] px-6 md:px-10">
        <div className="flex flex-col gap-6 py-10 md:flex-row md:items-center md:justify-between md:py-12">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            {wordmark}
            <span className="mono-label" style={{ color: "var(--tone-fg-3)" }}>
              A NIXE product · Privacy Policy
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
            <SlideLink href={back.href} label={back.label} />
            <SlideLink href="/" label="← Back to NIXE" />
          </div>
        </div>
      </div>
    </div>
  );
}
