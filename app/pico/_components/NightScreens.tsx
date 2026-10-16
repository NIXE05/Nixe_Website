"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";

import { PlateInner } from "@/components/Plate";

import { Device } from "./Device";

/**
 * 03 · "Black by night", the second half of the screens plate.
 *
 * The plate acts out its own headline. Its day half is bone, which on /pico
 * is exactly the app's light canvas (#ECECEC), so the six light captures sit
 * on the same grey they were drawn on. Then dusk falls (pico.css, "DUSK"):
 * the ground drains to true black and the drafting grid carries through,
 * cooling to the drawing's teal. The night half is #000, the app's dark
 * canvas, so the two dark captures have no screen edge on it at all; only
 * the lit bezel says where the phone is. The page runs on into the globe,
 * the earth at night.
 *
 * Over the first dark capture, the drawing names what the copy claims,
 * plotted in when the figure is mostly in view: the canvas, the navy
 * surface lifted from the same ink, and the money colours, each with the
 * token value it has in the app. On narrow screens the callouts give way
 * to the phones.
 *
 * Sources:
 *   pico-ios Pico/Pico/Core/DesignSystem/Paper.swift: canvas dyn(0xECECEC,
 *     0x000000), "PURE BLACK canvas (OLED, the backdrop's pixels switch off
 *     entirely)"; surface dyn(0xFFFFFF, 0x1B2432), "DEEP INK-BLUE cards ...
 *     the navy cast is grounded in the palette's own ink (#222831)";
 *     income dyn(0x4F7A57, 0x86B58C) "sage"; expense dyn(0xA4513F,
 *     0xD78C76) "clay".
 *   app/pico/page.tsx, plate 03's copy ("drawn, not inverted", "sage for in,
 *     clay for out").
 *   public/apps/pico/dark-home.png (1206 × 2622), measured: canvas #000 in
 *     the gap at (2.2%, 44.6%); the "Left to spend" card's left edge at
 *     x 3.98%, y 21.5–42.6%; the sage arrow beside "Owed to you" at
 *     (11.3%, 52.7%); the clay arrow beside "You owe" at (11.3%, 59.8%).
 *     Retake the capture and these must be re-measured.
 */

type Shot = { src: string; alt: string };

/** A spec callout: a point on the capture (as % of the screen), and what
 *  is there. Its leader runs out of the phone's left edge to the label. */
type Spec = { x: number; y: number; head: string; sub: string };

const SPECS: Spec[] = [
  { x: 3.98, y: 30, head: "Surface · #1B2432", sub: "Navy, from the ink #222831" },
  { x: 2.2, y: 44.6, head: "Canvas · #000000", sub: "OLED pixels off" },
  { x: 11.3, y: 52.7, head: "In · sage #86B58C", sub: "Owed to you" },
  { x: 11.3, y: 59.8, head: "Out · clay #D78C76", sub: "You owe" },
];

function Specs() {
  return (
    <span className="pk-specs" aria-hidden>
      {SPECS.map((s, i) => (
        <span
          key={s.head}
          className="pk-spec"
          style={{ "--sx": `${s.x}%`, top: `${s.y}%`, "--i": i } as CSSProperties}
        >
          <span className="pk-spec-lead" />
          <span className="pk-spec-dot" />
          <span className="pk-spec-label mono-label">
            <span className="pk-spec-head">{s.head}</span>
            <span className="pk-spec-sub">{s.sub}</span>
          </span>
        </span>
      ))}
    </span>
  );
}

export function NightScreens({ shots, onOpen }: { shots: readonly Shot[]; onOpen: (at: number) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const [armed, setArmed] = useState(false);
  const [on, setOn] = useState(false);

  // The server renders the finished drawing. Arm the undrawn state only if
  // it will be played: not under reduced motion, and not when the figure is
  // already in view at mount (as FIG. 02 does).
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const r = el.getBoundingClientRect();
    if (r.top < window.innerHeight && r.bottom > 0) return;
    setArmed(true);
    const io = new IntersectionObserver(
      (entries) => {
        if (entries[entries.length - 1].intersectionRatio >= 0.45) {
          setOn(true);
          io.disconnect();
        }
      },
      { threshold: [0, 0.45] },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <section id="dark" data-tone="night" className="plate plate-night pk-night">
      {/* Dusk: the day half's bone drains to the night's black. Its upper
          half still reads as day to the nav, which inverts below it. */}
      <div className="pk-dusk" aria-hidden>
        <span className="pk-dusk-day" data-tone="bone" />
      </div>
      <div className="pk-night-atmos" aria-hidden />

      <PlateInner className="relative z-10">
        <div className="grid grid-cols-1 items-center gap-14 lg:grid-cols-[0.82fr_1.18fr] lg:gap-16">
          <div className="max-w-[46ch]">
            <div className="mono-label mb-5" style={{ color: "var(--schem)" }}>
              03b / Dark mode
            </div>
            <h3
              className="mb-5"
              style={{
                fontFamily: "var(--font-jakarta), system-ui, sans-serif",
                fontSize: "clamp(1.7rem, 3vw, 2.6rem)",
                fontWeight: 800,
                letterSpacing: "-0.03em",
                lineHeight: 1.02,
                color: "var(--tone-fg)",
              }}
            >
              True black, warm ink
            </h3>
            <p className="leading-relaxed" style={{ fontSize: "1rem", color: "var(--tone-fg-2)" }}>
              Dark mode is drawn, not inverted. The canvas goes to true black so an OLED
              screen actually switches those pixels off, while surfaces lift in a navy that
              is mixed from the same ink as the light palette. The money colours hold their
              meaning in both: sage for in, clay for out.
            </p>
            <p className="pk-night-note mono-label mt-9">
              <span className="pk-night-note-k">Plate · #000000</span>
              <span>The app&rsquo;s own dark canvas</span>
            </p>
          </div>

          <div
            ref={ref}
            className={`pk-night-figure flex items-start justify-center gap-5 sm:gap-6 lg:justify-end ${armed ? "is-armed" : ""} ${on ? "is-on" : ""}`}
          >
            <div className="pk-night-phone relative w-[45%] max-w-[248px]">
              {/* No hover lift on either: the drawing is registered to the
                  screen and would not follow it. */}
              <Device
                src={shots[0].src}
                alt={shots[0].alt}
                width="100%"
                sizes="(max-width: 640px) 45vw, 248px"
                bezel={8}
                lift={false}
                onClick={() => onOpen(0)}
              />
              <Specs />
            </div>
            <div className="pk-night-phone relative w-[45%] max-w-[248px]" style={{ marginTop: 64 }}>
              <Device
                src={shots[1].src}
                alt={shots[1].alt}
                width="100%"
                sizes="(max-width: 640px) 45vw, 248px"
                bezel={8}
                lift={false}
                onClick={() => onOpen(1)}
              />
              <span className="pk-night-cap mono-label" aria-hidden>
                Fig. 03 · Dark mode · Paper.swift
              </span>
            </div>
          </div>
        </div>
      </PlateInner>
    </section>
  );
}
