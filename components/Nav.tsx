"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

import { NixeMark } from "@/components/brand/NixeMark";
import { lockScroll } from "@/lib/scroll";

const links = [
  { label: "Work", href: "#work" },
  { label: "Services", href: "#services" },
  { label: "Shipped", href: "#shipped" },
  { label: "About", href: "#about" },
  { label: "Contact", href: "#contact" },
];

/** Vertical point on screen the nav samples to decide what it's sitting over. */
const PROBE_Y = 42;

export function Nav() {
  const [scrolled, setScrolled] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [onInk, setOnInk] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  // The menu is portalled to <body>, which does not exist during SSR. Rendering
  // it only after mount keeps the server and client trees identical, so React
  // hydrates cleanly instead of reporting a mismatch.
  const [mounted, setMounted] = useState(false);
  const lastScrollY = useRef(0);
  const progressRef = useRef<HTMLDivElement>(null);
  const THRESHOLD = 50;

  useEffect(() => {
    const plates = () =>
      Array.from(document.querySelectorAll<HTMLElement>("[data-tone]"));

    const onScroll = () => {
      const vh = window.innerHeight;
      const y = window.scrollY;
      const delta = y - lastScrollY.current;

      setScrolled(y > vh / 4);

      // Journey progress hairline along the pill's bottom edge (ref write — no
      // re-render per scroll frame).
      const max = Math.max(
        1,
        document.documentElement.scrollHeight - window.innerHeight,
      );
      progressRef.current?.style.setProperty(
        "transform",
        `scaleX(${Math.min(1, y / max)})`,
      );

      // Which plate is under the nav right now? Plates are opaque and hard-
      // edged, so the nav has to invert to stay legible over the ink ones.
      let ink = false;
      let pinned = false;
      for (const el of plates()) {
        const r = el.getBoundingClientRect();
        if (r.top <= PROBE_Y && r.bottom > PROBE_Y)
          ink = el.dataset.tone === "ink" || el.dataset.tone === "night";
        // A plate taller than the viewport that is fully covering it is a pinned
        // one (Services). The nav stays put there: with the panels cutting in
        // place and no scroll motion visible, a vanishing nav reads as a glitch.
        if (el.dataset.pinned !== undefined && r.top <= 0 && r.bottom >= vh) pinned = true;
      }
      setOnInk((prev) => (prev === ink ? prev : ink));

      if (y > vh && !pinned) {
        if (delta > THRESHOLD) setHidden(true);
        if (delta < -THRESHOLD) setHidden(false);
      } else {
        setHidden(false);
      }
      if (Math.abs(delta) > THRESHOLD) lastScrollY.current = y;
    };

    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  useEffect(() => setMounted(true), []);

  useEffect(() => {
    lockScroll(menuOpen);
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    const mq = window.matchMedia("(min-width: 768px)");
    const onMq = () => mq.matches && setMenuOpen(false);
    window.addEventListener("keydown", onKey);
    mq.addEventListener("change", onMq);
    return () => {
      window.removeEventListener("keydown", onKey);
      mq.removeEventListener("change", onMq);
      lockScroll(false);
    };
  }, [menuOpen]);

  // While the menu is open the bar is sitting on its own ink takeover, so it
  // reads as if it were over an ink plate whatever is actually beneath. The
  // colours are the theme's (globals.css --th-*), not literals, so the bar
  // sits in the same air as the plates it crosses.
  const ink = onInk || menuOpen;
  const fg = ink ? "var(--th-night-fg)" : "var(--th-fg)";
  const fgDim = `color-mix(in srgb, ${fg} 72%, transparent)`;
  const rim = `color-mix(in srgb, ${fg} ${ink ? 20 : 12}%, transparent)`;

  return (
    <nav
      className="fixed top-0 left-0 right-0 z-[1000] flex items-center justify-between"
      style={{
        transform: hidden && !menuOpen ? "translateY(-100%)" : "translateY(0)",
        transition:
          "transform 0.45s var(--ease-out-x), padding 0.5s var(--ease-out-x)",
        padding: scrolled ? "14px 16px" : "28px 40px",
      }}
    >
      <div
        className="relative flex w-full items-center justify-between transition-all duration-500"
        style={
          scrolled
            ? {
                background: ink
                  ? "color-mix(in srgb, var(--th-ink) 72%, transparent)"
                  : "color-mix(in srgb, var(--th-paper) 92%, transparent)",
                backdropFilter: "blur(16px)",
                WebkitBackdropFilter: "blur(16px)",
                borderRadius: "10px",
                padding: "6px 14px",
                border: `1px solid color-mix(in srgb, ${fg} ${ink ? 14 : 8}%, transparent)`,
                boxShadow: ink
                  ? "none"
                  : "0 2px 20px color-mix(in srgb, var(--shadow-tint) 8%, transparent)",
              }
            : {}
        }
      >
        {/* Journey progress hairline — only visible once the pill condenses */}
        <div
          ref={progressRef}
          aria-hidden="true"
          className="absolute bottom-0 left-[14px] right-[14px] h-px origin-left pointer-events-none"
          style={{
            background: fgDim,
            transform: "scaleX(0)",
            opacity: scrolled ? 0.5 : 0,
            transition: "opacity 0.5s ease, background-color 0.4s ease",
          }}
        />

        {/* Wordmark */}
        <a href="#" aria-label="NIXE home">
          {/* The constructed mark (lib/mark.ts). The cold open flies its own
              copy onto this exact box, so keep it measurable: block-level,
              sized by height, aspect from the viewBox. */}
          <span
            data-nav-wordmark
            className="block select-none"
            style={{
              height: scrolled ? 12.5 : 15,
              aspectRatio: "345 / 100",
              color: fg,
              transition:
                "height 0.5s cubic-bezier(0.76,0,0.24,1), color 0.4s ease",
            }}
          >
            <NixeMark title="NIXE" style={{ width: "100%", height: "100%" }} />
          </span>
        </a>

        {/* Desktop links */}
        <ul className="hidden md:flex items-center list-none gap-1">
          {links.map(({ label, href }) => (
            <li key={href}>
              <a
                href={href}
                className="group/link relative isolate flex h-[40px] items-center px-5"
              >
                <div className="relative isolate flex overflow-hidden -translate-x-[4px] transition-transform duration-400 group-hover/link:translate-x-[4px]">
                  <span
                    className="mono-label transition-transform duration-400 group-hover/link:-translate-y-full"
                    style={{ color: fgDim, transitionProperty: "transform, color" }}
                  >
                    {label}
                  </span>
                  <span
                    className="mono-label absolute inset-0 translate-y-full transition-transform duration-400 group-hover/link:translate-y-0"
                    style={{ color: fg }}
                    aria-hidden="true"
                  >
                    {label}
                  </span>
                </div>
                {/* Corner accents */}
                {(
                  [
                    "top-0 left-0",
                    "top-0 right-0 rotate-90",
                    "bottom-0 right-0 rotate-180",
                    "bottom-0 left-0 -rotate-90",
                  ] as const
                ).map((pos) => (
                  <svg
                    key={pos}
                    className={`absolute size-[9px] opacity-0 group-hover/link:opacity-55 transition-opacity duration-300 ${pos}`}
                    style={{ color: fg }}
                    width="10"
                    height="10"
                    viewBox="0 0 10 10"
                    fill="none"
                    aria-hidden="true"
                  >
                    <path d="M0.5 0.2L0.5 9.2M0.2 0.5L9.2 0.5" stroke="currentColor" />
                  </svg>
                ))}
              </a>
            </li>
          ))}
        </ul>

        {/* Mobile */}
        <div className="md:hidden flex items-center gap-2">
          <a
            href="#contact"
            className="mono-label px-4 py-2"
            style={{
              color: fgDim,
              border: `1px solid ${rim}`,
              transition: "color 0.4s ease, border-color 0.4s ease",
            }}
          >
            Contact
          </a>
          <button
            type="button"
            onClick={() => setMenuOpen((o) => !o)}
            aria-expanded={menuOpen}
            aria-controls="nixe-menu"
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            className="mono-label flex h-[36px] w-[44px] items-center justify-center"
            style={{
              color: fg,
              border: `1px solid ${rim}`,
              transition: "color 0.4s ease, border-color 0.4s ease",
            }}
          >
            <span className="relative block h-[9px] w-[16px]" aria-hidden>
              <span
                className="absolute left-0 top-0 block h-px w-full"
                style={{
                  background: "currentColor",
                  transform: menuOpen ? "translateY(4px) rotate(45deg)" : "none",
                  transition: "transform 0.4s var(--ease-out)",
                }}
              />
              <span
                className="absolute bottom-0 left-0 block h-px w-full"
                style={{
                  background: "currentColor",
                  transform: menuOpen ? "translateY(-4px) rotate(-45deg)" : "none",
                  transition: "transform 0.4s var(--ease-out)",
                }}
              />
            </span>
          </button>
        </div>
      </div>

      {/* Mobile menu. An ink takeover with the same five links, the same
          drafting language as the plates, and no second design system. It is
          portalled out: the nav carries a transform for its hide/show, and a
          transformed ancestor turns `position: fixed` into "fixed to the bar". */}
      {mounted && createPortal(
      <div
        id="nixe-menu"
        role="dialog"
        aria-modal="true"
        aria-label="Site menu"
        // `plate-ink` alone, for the tone variables. NOT `plate`: that class
        // carries `position: relative` from unlayered CSS, which outranks the
        // `fixed` utility and drops the overlay into flow at the end of <body>.
        className="plate-ink fixed inset-0 z-[995] flex flex-col justify-between px-6 pb-8 pt-28 md:hidden"
        style={{
          background: "var(--tone-bg)",
          color: "var(--tone-fg)",
          opacity: menuOpen ? 1 : 0,
          pointerEvents: menuOpen ? "auto" : "none",
          transition: "opacity 0.4s var(--ease-io)",
        }}
      >
        <div className="blueprint-dot pointer-events-none absolute inset-0 opacity-70" />
        <ul className="relative m-0 flex list-none flex-col p-0">
          {menuOpen &&
            links.map(({ label, href }, i) => (
              <li
                key={href}
                className="menu-link"
                style={{ animationDelay: `${0.08 + i * 0.06}s`, borderTop: "1px solid var(--tone-line)" }}
              >
                <a
                  href={href}
                  onClick={() => setMenuOpen(false)}
                  className="flex items-baseline justify-between py-5 no-underline"
                  style={{ color: "var(--tone-fg)" }}
                >
                  <span
                    className="uppercase"
                    style={{
                      fontFamily: "var(--font-jakarta), system-ui, sans-serif",
                      fontSize: "clamp(2rem, 9vw, 2.6rem)",
                      fontWeight: 800,
                      letterSpacing: "-0.03em",
                      lineHeight: 1,
                    }}
                  >
                    {label}
                  </span>
                  <span className="mono-label" style={{ color: "var(--tone-fg-4)" }}>
                    {String(i + 1).padStart(2, "0")}
                  </span>
                </a>
              </li>
            ))}
        </ul>
        <div
          className="relative mono-label flex items-center justify-between pt-5"
          style={{ color: "var(--tone-fg-3)", borderTop: "1px solid var(--tone-line)" }}
        >
          <span>nixe.cxt@gmail.com</span>
          <span>Bangalore · Markham</span>
        </div>
      </div>,
      document.body)}
    </nav>
  );
}
