"use client";

import { useEffect, useRef, type RefObject } from "react";

import { View } from "@/components/services/scene/engine";
import { isXray, onXray } from "@/lib/xray";

import { Painter } from "./painter";

export type HostFrame = {
  p: Painter;
  view: View;
  /** Canvas size in CSS px. */
  w: number;
  h: number;
  /** Seconds since mount. */
  t: number;
  /** This frame's timestamp, ms. */
  now: number;
  /** Seconds since the previous frame (0 on a still). */
  dt: number;
  /** Smoothed pointer, -1..1 across the viewport (0 without a fine pointer). */
  px: number;
  py: number;
  /** True while the pointer is still easing toward where it is. */
  swaying: boolean;
  xray: boolean;
  reduced: boolean;
  /** ms since the page last scrolled. */
  sinceScroll: number;
};

/**
 * Hosts a court drawing on a crisp + glow canvas pair (painter.ts).
 *
 * The loop SLEEPS. A frame is scheduled only while the canvas is near the
 * viewport, the tab is visible, and something is changing: `draw` returns
 * true while it still has motion to finish (a plot settling, the intro, the
 * pointer easing). Scrolling, the pointer, a resize and the X-ray switch wake
 * it. A resting page with a finished drawing costs nothing per frame.
 *
 * Under reduced motion the drawing is a still: `t` is frozen and the pointer
 * is ignored, but it is redrawn whenever the page scrolls, since the scroll
 * still decides which court is shown.
 */
export function useCourtCanvas(opts: {
  wrap: RefObject<HTMLElement | null>;
  crisp: RefObject<HTMLCanvasElement | null>;
  glow: RefObject<HTMLCanvasElement | null>;
  /** The element whose visibility gates the loop; the wrap by default. */
  gate?: RefObject<HTMLElement | null>;
  draw: (f: HostFrame) => boolean;
  measure?: (w: number, h: number) => void;
  /** Answer the pointer (fine pointers only). */
  sway?: boolean;
  /** Redraw as the page scrolls: off for a drawing the scroll does not move. */
  scroll?: boolean;
}): void {
  const drawRef = useRef(opts.draw);
  drawRef.current = opts.draw;
  const measureRef = useRef(opts.measure);
  measureRef.current = opts.measure;
  const swayOn = opts.sway ?? true;
  const scrollOn = opts.scroll ?? true;
  const { wrap: wrapRef, crisp: crispRef, glow: glowRef } = opts;
  const gateRef = opts.gate ?? opts.wrap;

  useEffect(() => {
    const wrap = wrapRef.current;
    const crisp = crispRef.current;
    const glow = glowRef.current;
    const gate = gateRef.current ?? wrap;
    if (!wrap || !crisp || !glow || !gate) return;

    let painter: Painter;
    try {
      painter = new Painter(crisp, glow);
    } catch {
      return;
    }
    const view = new View();
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;

    let w = 1;
    let h = 1;
    let raf = 0;
    let onscreen = false;
    let docVisible = document.visibilityState === "visible";
    let xray = isXray();
    let tx = 0;
    let ty = 0;
    let sx = 0;
    let sy = 0;
    let scrollAt = -1e9;
    const t0 = performance.now();
    let last = 0;
    let alive = true;

    const resize = () => {
      const r = wrap.getBoundingClientRect();
      w = Math.max(1, Math.round(r.width));
      h = Math.max(1, Math.round(r.height));
      painter.resize(w, h, Math.min(2, window.devicePixelRatio || 1));
      measureRef.current?.(w, h);
    };

    const frame = (now: number) => {
      raf = 0;
      if (!alive || !onscreen || !docVisible) return;
      const dt = last ? Math.min(0.1, Math.max(0, (now - last) / 1000)) : 0;
      last = now;
      const k = 1 - Math.exp(-dt * 3.2);
      sx += (tx - sx) * k;
      sy += (ty - sy) * k;
      const swaying = Math.abs(tx - sx) + Math.abs(ty - sy) > 0.002;
      if (!swaying) {
        sx = tx;
        sy = ty;
      }
      painter.begin();
      const more = drawRef.current({
        p: painter,
        view,
        w,
        h,
        t: reduced ? 2.4 : (now - t0) / 1000,
        now,
        dt: reduced ? 0 : dt,
        px: sx,
        py: sy,
        swaying,
        xray,
        reduced,
        sinceScroll: now - scrollAt,
      });
      if ((more || swaying) && !reduced) raf = requestAnimationFrame(frame);
      else last = 0;
    };

    const kick = () => {
      if (!raf && alive && onscreen && docVisible) raf = requestAnimationFrame(frame);
    };

    resize();

    const ro = new ResizeObserver(() => {
      resize();
      kick();
    });
    ro.observe(wrap);

    // One observed element, so the newest entry is its state now (a batch can
    // carry a stale "out" ahead of the "in" that superseded it).
    const io = new IntersectionObserver(
      (entries) => {
        const e = entries[entries.length - 1];
        onscreen = e.isIntersecting;
        if (onscreen) kick();
      },
      { rootMargin: "120px 0px" },
    );
    io.observe(gate);

    const onVis = () => {
      docVisible = document.visibilityState === "visible";
      kick();
    };
    document.addEventListener("visibilitychange", onVis);

    const onScroll = () => {
      scrollAt = performance.now();
      kick();
    };
    if (scrollOn) window.addEventListener("scroll", onScroll, { passive: true });

    const onPointer = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      tx = (e.clientX / window.innerWidth) * 2 - 1;
      ty = (e.clientY / window.innerHeight) * 2 - 1;
      kick();
    };
    const onLeave = () => {
      tx = 0;
      ty = 0;
      kick();
    };
    if (fine && !reduced && swayOn) {
      window.addEventListener("pointermove", onPointer, { passive: true });
      document.documentElement.addEventListener("pointerleave", onLeave);
    }

    const offXray = onXray((on) => {
      xray = on;
      kick();
    });
    // Labels are bitmaps cut from the mono face: redraw once it is in.
    document.fonts?.ready.then(() => {
      if (!alive) return;
      measureRef.current?.(w, h);
      kick();
    });

    return () => {
      alive = false;
      if (raf) cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("pointermove", onPointer);
      document.documentElement.removeEventListener("pointerleave", onLeave);
      offXray();
      painter.dispose();
    };
  }, [wrapRef, crispRef, glowRef, gateRef, swayOn, scrollOn]);
}
