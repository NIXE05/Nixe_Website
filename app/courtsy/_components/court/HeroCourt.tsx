"use client";

import { useRef, type RefObject } from "react";

import { drawHeroCourt, heroLayout } from "./heroDrawing";
import { useCourtCanvas } from "./useCourtCanvas";

/** Offset of `el` within `root`, from layout boxes: transforms (the phone's
 *  entrance) do not move it. */
function offsetIn(el: HTMLElement, root: HTMLElement): { x: number; y: number } {
  let x = 0;
  let y = 0;
  let n: HTMLElement | null = el;
  while (n && n !== root) {
    x += n.offsetLeft;
    y += n.offsetTop;
    n = n.offsetParent as HTMLElement | null;
  }
  return { x, y };
}

/**
 * The hero's court, behind the copy and the phone (heroCourt.ts). Plotted
 * once, the first time the hero is on screen; still afterwards, apart from a
 * slight sway with a fine pointer. A complete still under reduced motion.
 */
export function HeroCourt({ phoneRef }: { phoneRef: RefObject<HTMLElement | null> }) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const crispRef = useRef<HTMLCanvasElement>(null);
  const glowRef = useRef<HTMLCanvasElement>(null);
  const lay = useRef({ cx: 0, cy: 0, k: 40, yaw: -0.52, pitch: 0.62 });
  const t0 = useRef(-1);

  const measure = (w: number, h: number) => {
    const wrap = wrapRef.current;
    const phone = phoneRef.current;
    const root = wrap?.parentElement;
    if (!wrap || !root) return;
    let box: { x: number; y: number; w: number; h: number } | null = null;
    if (phone) {
      const o = offsetIn(phone, root);
      box = { x: o.x - wrap.offsetLeft, y: o.y - wrap.offsetTop, w: phone.offsetWidth, h: phone.offsetHeight };
    }
    lay.current = heroLayout(w, h, box);
  };

  useCourtCanvas({
    wrap: wrapRef,
    crisp: crispRef,
    glow: glowRef,
    measure,
    scroll: false,
    draw: (h) => {
      if (t0.current < 0) t0.current = h.now;
      const t = h.reduced ? Infinity : (h.now - t0.current) / 1000;
      const L = lay.current;
      const more = drawHeroCourt({
        p: h.p,
        view: h.view,
        t,
        w: h.w,
        h: h.h,
        cx: L.cx,
        cy: L.cy,
        k: L.k,
        yaw: L.yaw,
        pitch: L.pitch,
        px: h.px,
        py: h.py,
        xray: h.xray,
      });
      // The far court melts into the night above it.
      h.p.fadeTop(0, h.h * 0.3);
      return more;
    },
  });

  return (
    <div ref={wrapRef} className="courtsy-hero-court" aria-hidden data-xray-skip>
      <canvas ref={glowRef} className="court-glow" />
      <canvas ref={crispRef} className="court-crisp" />
    </div>
  );
}
