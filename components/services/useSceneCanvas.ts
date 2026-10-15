"use client";

import { useEffect, useRef, type RefObject } from "react";

import { Painter, View } from "@/components/services/scene/engine";
import { isXray, onXray } from "@/lib/xray";

export type HostFrame = {
  p: Painter;
  view: View;
  /** Canvas size in CSS px. */
  w: number;
  h: number;
  /** Seconds since mount; frozen under reduced motion. */
  t: number;
  /** The frame's timestamp, in ms. */
  now: number;
  /** Smoothed pointer, -1..1 across the viewport (0 without a fine pointer). */
  px: number;
  py: number;
  /** Raw pointer in client px; NaN without a fine pointer over the page. */
  mx: number;
  my: number;
  xray: boolean;
  reduced: boolean;
};

/**
 * Hosts a scene on a crisp + glow canvas pair and runs its frame loop.
 *
 * The loop only exists while `gate` intersects the viewport and the tab is
 * visible; otherwise nothing is scheduled at all. Under reduced motion there
 * is no loop: the scene is drawn as one complete still, and redrawn only when
 * the page scrolls (the stage still changes panels), resizes, or flips X-ray.
 *
 * `draw` is read through a ref, so it can close over fresh props without
 * restarting the loop. `measure` runs on every resize, before the redraw.
 */
export function useSceneCanvas(opts: {
  wrap: RefObject<HTMLElement | null>;
  crisp: RefObject<HTMLCanvasElement | null>;
  glow: RefObject<HTMLCanvasElement | null>;
  gate: RefObject<HTMLElement | null>;
  draw: (f: HostFrame) => void;
  measure?: (w: number, h: number) => void;
}): void {
  const drawRef = useRef(opts.draw);
  drawRef.current = opts.draw;
  const measureRef = useRef(opts.measure);
  measureRef.current = opts.measure;
  const { wrap: wrapRef, crisp: crispRef, glow: glowRef, gate: gateRef } = opts;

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
    let pending = 0;
    let running = false;
    let onscreen = false;
    let docVisible = document.visibilityState === "visible";
    let xray = isXray();
    let tx = 0;
    let ty = 0;
    let sx = 0;
    let sy = 0;
    let mx = NaN;
    let my = NaN;
    const t0 = performance.now();
    let last = t0;
    let alive = true;

    const resize = () => {
      const r = wrap.getBoundingClientRect();
      w = Math.max(1, Math.round(r.width));
      h = Math.max(1, Math.round(r.height));
      painter.resize(w, h, Math.min(2, window.devicePixelRatio || 1));
      measureRef.current?.(w, h);
    };

    const render = (now: number) => {
      const dt = Math.min(0.1, Math.max(0, (now - last) / 1000));
      last = now;
      const k = 1 - Math.exp(-dt * 2.6);
      sx += (tx - sx) * k;
      sy += (ty - sy) * k;
      painter.begin();
      drawRef.current({
        p: painter,
        view,
        w,
        h,
        t: reduced ? 2.4 : (now - t0) / 1000,
        now,
        px: sx,
        py: sy,
        mx,
        my,
        xray,
        reduced,
      });
    };

    const loop = (now: number) => {
      raf = 0;
      if (!running) return;
      render(now);
      raf = requestAnimationFrame(loop);
    };

    const redraw = () => {
      if (pending || running) return;
      pending = requestAnimationFrame((now) => {
        pending = 0;
        render(now);
      });
    };

    const update = () => {
      const should = onscreen && docVisible && !reduced;
      if (should && !running) {
        running = true;
        last = performance.now();
        if (!raf) raf = requestAnimationFrame(loop);
      } else if (!should && running) {
        running = false;
        if (raf) cancelAnimationFrame(raf);
        raf = 0;
      }
    };

    resize();
    redraw();

    const ro = new ResizeObserver(() => {
      resize();
      redraw();
    });
    ro.observe(wrap);

    const io = new IntersectionObserver(
      ([e]) => {
        onscreen = e.isIntersecting;
        update();
        if (onscreen) redraw();
      },
      { rootMargin: "80px 0px" },
    );
    io.observe(gate);

    const onVis = () => {
      docVisible = document.visibilityState === "visible";
      update();
    };
    document.addEventListener("visibilitychange", onVis);

    const onPointer = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      tx = (e.clientX / window.innerWidth) * 2 - 1;
      ty = (e.clientY / window.innerHeight) * 2 - 1;
      mx = e.clientX;
      my = e.clientY;
    };
    const onLeave = () => {
      tx = 0;
      ty = 0;
      mx = NaN;
      my = NaN;
    };
    if (fine && !reduced) {
      window.addEventListener("pointermove", onPointer, { passive: true });
      document.documentElement.addEventListener("pointerleave", onLeave);
    }

    // A still scene still has to follow the scroll (the stage changes panel)
    // and the X-ray switch.
    const onScroll = () => {
      if (onscreen) redraw();
    };
    if (reduced) window.addEventListener("scroll", onScroll, { passive: true });
    const offXray = onXray((on) => {
      xray = on;
      redraw();
    });
    // Labels are bitmaps cut from the mono face; redraw once it is in.
    document.fonts?.ready.then(() => {
      if (!alive) return;
      measureRef.current?.(w, h);
      redraw();
    });

    return () => {
      alive = false;
      running = false;
      if (raf) cancelAnimationFrame(raf);
      if (pending) cancelAnimationFrame(pending);
      ro.disconnect();
      io.disconnect();
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("pointermove", onPointer);
      document.documentElement.removeEventListener("pointerleave", onLeave);
      window.removeEventListener("scroll", onScroll);
      offXray();
      painter.dispose();
    };
  }, [wrapRef, crispRef, glowRef, gateRef]);
}
