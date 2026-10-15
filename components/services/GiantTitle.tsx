"use client";

import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from "react";

/**
 * A practice name set across the full width of the plate and DRAFTED there:
 *
 *   1. cap and baseline guides run out edge to edge, and a dimension line
 *      above the word annotates its own type spec
 *   2. a luminous plotter head sweeps the measure, leaving a glowing outline
 *   3. the ink follows, near-white with its own bloom
 *   4. the outline lifts off; a faint baseline stays as the floor line
 *
 * It re-plots every time `active` turns true (each panel takeover) when
 * `replay` is set.
 *
 * Size is pure CSS: `em` is the word's advance width in ems at this tracking,
 * measured once in the browser, so `100cqw / em` fits it to its container
 * exactly, server-rendered, with no measuring script and no flash. `cap`
 * bounds it on short screens.
 *
 * Every reveal is a slider (an overflow-clipped box moving one way while its
 * content moves the other), so the wipes are transforms the compositor runs
 * on its own. The only filter is the outline's glow, and the outline is
 * `visibility: hidden` once it has lifted off, so a resting title costs
 * nothing per frame.
 */
export function GiantTitle({
  text,
  em,
  label,
  active = true,
  replay = false,
  cap,
  as: Tag = "h3",
  className,
}: {
  text: string;
  /** Advance width of `text` in em at -0.04em tracking. */
  em: number;
  /** Annotation printed on the dimension line above the word. */
  label: string;
  active?: boolean;
  replay?: boolean;
  /** Upper bound on the font size, any CSS length. */
  cap?: string;
  as?: "h2" | "h3";
  className?: string;
}) {
  const ref = useRef<HTMLHeadingElement>(null);
  // Plotted once most of the word is on screen; with `replay`, reset only
  // once it is entirely off it. A single "55% in view" flag reset the word
  // while a third of it was still showing at the top of the screen as the
  // plate scrolled away.
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (entries) => {
        // One observed element, so the newest entry is its state now. A batch
        // can carry a stale "out" ahead of the "in" that replaced it; acting
        // on the first left the word blank for the rest of the visit, since
        // nothing crosses a threshold again while it sits in view.
        const e = entries[entries.length - 1];
        if (e.intersectionRatio >= 0.55) setSeen(true);
        else if (!e.isIntersecting && replay) setSeen(false);
      },
      { threshold: [0, 0.55] },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [replay]);
  // A pinned title never moves while its plate is pinned, so the observer
  // only reports arrivals and departures. When a panel takes over, ask the
  // layout directly as well: one read per handover.
  useEffect(() => {
    if (!active) return;
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const shown = Math.min(r.bottom, window.innerHeight) - Math.max(r.top, 0);
    if (r.height > 0 && shown / r.height >= 0.55) setSeen(true);
  }, [active]);
  const drafted = seen && active;

  const onMove = (e: PointerEvent<HTMLElement>) => {
    if (!drafted || e.pointerType !== "mouse") return;
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    el.style.setProperty("--mx", `${e.clientX - r.left}px`);
    el.style.setProperty("--my", `${e.clientY - r.top}px`);
    if (el.dataset.x !== "on") el.dataset.x = "on";
  };
  const onLeave = () => {
    const el = ref.current;
    if (el) el.dataset.x = "";
  };

  return (
    <div
      className={`gt-fit ${className ?? ""}`}
      style={{ "--gt-em": em, "--gt-cap": cap ?? "100vh" } as CSSProperties}
    >
      <Tag
        ref={ref}
        className={`gt ${drafted ? "is-drafted" : "is-reset"}`}
        onPointerMove={onMove}
        onPointerLeave={onLeave}
      >
        <span className="gt-guides" aria-hidden>
          <span className="gt-g gt-g-cap" />
          <span className="gt-g gt-g-base" />
          <span className="gt-tick gt-tick-l" />
          <span className="gt-tick gt-tick-r" />
        </span>
        <span className="gt-dim" aria-hidden>
          <span className="gt-dim-rule" />
          <span className="gt-dim-label">{label}</span>
        </span>
        <span className="gt-wipe gt-wipe-ink">
          <span className="gt-wipe-in">
            <span className="gt-ink">{text}</span>
          </span>
        </span>
        <span className="gt-wipe gt-wipe-outline" aria-hidden>
          <span className="gt-wipe-in">
            <span className="gt-outline">{text}</span>
          </span>
        </span>
        <span className="gt-headtrack" aria-hidden>
          <span className="gt-head">
            <span className="gt-nib gt-nib-cap" />
            <span className="gt-nib gt-nib-base" />
          </span>
        </span>
        <span className="gt-xray" aria-hidden>
          {text}
        </span>
      </Tag>
    </div>
  );
}
