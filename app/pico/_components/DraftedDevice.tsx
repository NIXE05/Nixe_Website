"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";

import { Device } from "./Device";
import type { Box } from "./PicoHeroSchematic";

/**
 * A device that is DRAWN before it is finished, the site's one idea acted
 * out on a phone: its outline is plotted, the regions of its interface are
 * dashed in where the real screen has them, and then a scan passes down the
 * glass and leaves the real capture behind it. The bezel and its lit edge
 * develop as the screen is exposed, and the construction around it (corner
 * brackets, centre line) stays. All of it is CSS (pico.css, "DRAFTED
 * DEVICE"), keyed off `is-drawn` on the device, with `--t0` as its start.
 *
 * `drawn` drives it from outside (the hero, on load); without it the device
 * draws itself the first time it is mostly in view.
 *
 * The interface regions are measured off each capture, as percentages of the
 * screen. Retake a capture and its regions must be re-measured.
 *
 * Sources: public/apps/pico/keypad.png for KEYPAD_UI below; the hero's two
 * (screen-1.png, screen-2.png) are measured in PicoHeroSchematic.tsx.
 */

/** keypad.png (1206 × 2622), measured: the sheet's close control, the
 *  Expense / Income / Transfer switch, the amount, the chip row, the − + C
 *  row, the twelve keys and Save. */
export const KEYPAD_UI: Box[] = [
  { x: 4.2, y: 9.0, w: 8, h: 3.7, r: 999 },
  { x: 4.7, y: 15.0, w: 90.6, h: 3.8, r: 999 },
  { x: 27.9, y: 23.8, w: 44.8, h: 6.2, r: 4 },
  { x: 4.2, y: 34.4, w: 18.9, h: 3.7, r: 999 },
  { x: 25.6, y: 34.4, w: 31.6, h: 3.7, r: 999 },
  { x: 60, y: 34.4, w: 17.7, h: 3.7, r: 999 },
  { x: 80.1, y: 34.4, w: 19.9, h: 3.7, r: "999px 0 0 999px" },
  { x: 18.4, y: 41, w: 18.4, h: 3.9, r: 999 },
  { x: 40.8, y: 41, w: 18.4, h: 3.9, r: 999 },
  { x: 63.2, y: 41, w: 18.4, h: 3.9, r: 999 },
  ...[45.8, 55.4, 65, 74.6].flatMap((y) =>
    [18.4, 40.8, 63.2].map((x) => ({ x, y, w: 18.4, h: 8.5, r: "50%" }) as Box),
  ),
  { x: 19.7, y: 86.7, w: 60.7, h: 6.5, r: 999 },
];

/** The drawing over a phone before it is exposed. */
function Wire({ ui }: { ui: Box[] }) {
  return (
    <span className="pk-wire" aria-hidden>
      <svg className="pk-plot" viewBox="0 0 100 217.4" preserveAspectRatio="none">
        {/* The screen's own outline, plotted: a rounded rect at 13% / 6.2%. */}
        <rect x="0.5" y="0.5" width="99" height="216.4" rx="13" ry="13.5" pathLength={1} />
      </svg>
      {ui.map((b, i) => (
        <span
          key={i}
          className="pk-wire-box"
          style={
            {
              left: `${b.x}%`,
              top: `${b.y}%`,
              width: `${b.w}%`,
              height: `${b.h}%`,
              borderRadius: b.r ?? 10,
              "--i": i,
            } as CSSProperties
          }
        />
      ))}
    </span>
  );
}

/**
 * Construction that stays once the device is finished: the measured box, as
 * corner brackets (the site cursor's idiom for a measured thing), and the
 * device's centre line, dash-dot as a drawing's centre lines are, run out
 * past its top and bottom. None of it crosses the capture itself.
 */
function Marks() {
  return (
    <span className="pk-marks" aria-hidden>
      <span className="pk-cl pk-cl-t" />
      <span className="pk-cl pk-cl-b" />
      <span className="pk-br pk-br-tl" />
      <span className="pk-br pk-br-tr" />
      <span className="pk-br pk-br-bl" />
      <span className="pk-br pk-br-br" />
    </span>
  );
}

/** The capture, behind a slider that a scan line draws down the glass. */
const expose = (img: ReactNode) => (
  <>
    <span className="pk-expose">
      <span className="pk-expose-in">{img}</span>
    </span>
    <span className="pk-scan-track" aria-hidden>
      <span className="pk-scan" />
    </span>
  </>
);

type Props = {
  src: string;
  alt: string;
  ui: Box[];
  /** Seconds after `drawn` (or the view) that this device starts. */
  t0?: number;
  drawn?: boolean;
  width?: number | string;
  sizes?: string;
  priority?: boolean;
  onClick?: () => void;
  lift?: boolean;
  bezel?: number;
};

export function DraftedDevice({ src, alt, ui, t0 = 0, drawn, width, sizes, priority, onClick, lift, bezel }: Props) {
  const ref = useRef<HTMLSpanElement>(null);
  const [seen, setSeen] = useState(false);

  useEffect(() => {
    if (drawn !== undefined) return;
    const el = ref.current?.parentElement;
    if (!el) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries[entries.length - 1].intersectionRatio >= 0.45) {
          setSeen(true);
          io.disconnect();
        }
      },
      { threshold: [0, 0.45] },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [drawn]);

  const on = drawn ?? seen;
  return (
    <>
      <span ref={ref} hidden />
      <Device
        src={src}
        alt={alt}
        width={width}
        sizes={sizes}
        priority={priority}
        onClick={onClick}
        lift={lift}
        bezel={bezel}
        className={`pk-drafted ${on ? "is-drawn" : ""}`}
        style={{ "--t0": `${t0}s` } as CSSProperties}
        overlay={<Wire ui={ui} />}
        marks={<Marks />}
        wrapImage={expose}
      />
    </>
  );
}
