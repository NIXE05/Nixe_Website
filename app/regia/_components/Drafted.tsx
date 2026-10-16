"use client";

import { useInView } from "framer-motion";
import { useRef, type CSSProperties, type ReactNode } from "react";

/**
 * A finished screen, drafted in when it first scrolls into view: the page's
 * idea (everything exists twice) acted out on the product's own UI, as the
 * hero acts it out on the ledger. The screen's drawing is plotted left to
 * right in the drawing colour, the finished screen (the ink) wipes in a beat
 * behind the plotter, and the drawing lifts off.
 *
 * LAYOUT CONTRACT: `drawing` must be the same screen in drawing mode
 * (RegiaScreens, `drawing`), so it lies exactly over `children`. Both are
 * laid in the same box; nothing here measures anything.
 *
 * Every move is a transform or an opacity (regia.css, `.rg-drafted`): each
 * reveal is a slider, a clipped box travelling one way while its content
 * travels the other, so the compositor runs it while the page scrolls. One
 * shot. Under reduced motion the screen is simply there, and X-ray shows the
 * screen its own way.
 */
export function Drafted({
  drawing,
  children,
  delay = 0,
  className,
}: {
  drawing: ReactNode;
  children: ReactNode;
  /** Seconds after it comes into view. */
  delay?: number;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const on = useInView(ref, { once: true, amount: 0.3 });
  return (
    <div
      ref={ref}
      className={`rg-drafted ${on ? "is-on" : ""} ${className ?? ""}`}
      style={{ "--d": `${delay}s` } as CSSProperties}
    >
      {/* X-ray reads the finished screen only: the drawing is this page's. */}
      <div className="rg-drafted-draw" aria-hidden data-xray-skip>
        <div className="rg-drafted-draw-in">{drawing}</div>
      </div>
      <div className="rg-drafted-ink">
        <div className="rg-drafted-ink-in">{children}</div>
      </div>
      <span className="rg-drafted-head" aria-hidden data-xray-skip />
    </div>
  );
}
