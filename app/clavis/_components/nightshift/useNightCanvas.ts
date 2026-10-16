"use client";

import { useEffect, useRef, type RefObject } from "react";

import { View } from "@/components/services/scene/engine";
import { isXray, onXray } from "@/lib/xray";

import { Pen, readPalette } from "./pen";

/**
 * Hosts the Night Shift on a crisp + glow canvas pair and runs its frames.
 * A variant of components/services/useSceneCanvas.ts (left untouched), with
 * three differences:
 *
 *   - it paints with `Pen`, in the page's theme, read at activation;
 *   - the scene clock `t` only advances while frames are being drawn, so a
 *     loop that wakes after a long sleep carries on where it stopped;
 *   - it SLEEPS. A frame is drawn only while the stage is on screen, the tab
 *     is visible, and something is happening: the scroll moved, the pointer
 *     moved over the page, a tap is playing out, or the scene says it is
 *     still busy (a chapter settling). Otherwise nothing is scheduled at all.
 *
 * Under reduced motion there is no loop: one complete still is drawn, and
 * redrawn when the page scrolls (the chapter changes), resizes or flips X-ray.
 */

export type NightHostFrame = {
  p: Pen;
  view: View;
  w: number;
  h: number;
  /** Scene seconds: advances only while frames are drawn; frozen under reduced motion. */
  t: number;
  dt: number;
  now: number;
  /** Smoothed pointer, -1..1 across the viewport (0 without a fine pointer). */
  px: number;
  py: number;
  /** Raw pointer in client px; NaN without a fine pointer over the page. */
  mx: number;
  my: number;
  /** The latest tap on the scene, in client px, with its time (performance.now()). */
  poke: { x: number; y: number; at: number } | null;
  pressed: boolean;
  xray: boolean;
  reduced: boolean;
};

/** Taps on these are theirs, not the scene's. */
const NOT_A_POKE = "a,button,input,select,textarea,label,summary,[role=tab],[data-ns-copy]";
/** Keep drawing this long after the last input, for the idle life to settle. */
const AWAKE_MS = 2600;

export function useNightCanvas(opts: {
  wrap: RefObject<HTMLElement | null>;
  crisp: RefObject<HTMLCanvasElement | null>;
  glow: RefObject<HTMLCanvasElement | null>;
  gate: RefObject<HTMLElement | null>;
  pokeRoot?: () => HTMLElement | null;
  /** Draw one frame. Return true while the scene still needs frames. */
  draw: (f: NightHostFrame) => boolean;
  measure?: (w: number, h: number) => void;
}): void {
  const drawRef = useRef(opts.draw);
  drawRef.current = opts.draw;
  const measureRef = useRef(opts.measure);
  measureRef.current = opts.measure;
  const pokeRootRef = useRef(opts.pokeRoot);
  pokeRootRef.current = opts.pokeRoot;
  const { wrap: wrapRef, crisp: crispRef, glow: glowRef, gate: gateRef } = opts;

  useEffect(() => {
    const wrap = wrapRef.current;
    const crisp = crispRef.current;
    const glow = glowRef.current;
    const gate = gateRef.current ?? wrap;
    if (!wrap || !crisp || !glow || !gate) return;

    let pen: Pen;
    try {
      pen = new Pen(crisp, glow, readPalette());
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
    let onscreen = false;
    let docVisible = document.visibilityState === "visible";
    let xray = isXray();
    let tx = 0;
    let ty = 0;
    let sx = 0;
    let sy = 0;
    let mx = NaN;
    let my = NaN;
    let poke: NightHostFrame["poke"] = null;
    const down = new Set<number>();
    let drag: { id: number; x: number; y: number; at: number; moved: number } | null = null;
    let t = reduced ? 2.4 : 0;
    let last = performance.now();
    let wakeAt = performance.now();
    let busy = true;
    let alive = true;

    const resize = () => {
      const r = wrap.getBoundingClientRect();
      w = Math.max(1, Math.round(r.width));
      h = Math.max(1, Math.round(r.height));
      pen.resize(w, h, Math.min(2, window.devicePixelRatio || 1));
      measureRef.current?.(w, h);
    };

    const render = (now: number, advance: boolean) => {
      const dt = advance ? Math.min(0.1, Math.max(0, (now - last) / 1000)) : 0;
      last = now;
      if (!reduced) t += dt;
      const k = 1 - Math.exp(-dt * 2.6);
      sx += (tx - sx) * k;
      sy += (ty - sy) * k;
      pen.begin();
      busy = drawRef.current({
        p: pen,
        view,
        w,
        h,
        t,
        dt,
        now,
        px: sx,
        py: sy,
        mx,
        my,
        poke,
        pressed: down.size > 0,
        xray,
        reduced,
      });
    };

    const wanted = (now: number) =>
      onscreen && docVisible && !reduced && (busy || now - wakeAt < AWAKE_MS || Math.abs(tx - sx) + Math.abs(ty - sy) > 0.004);

    const loop = (now: number) => {
      raf = 0;
      render(now, true);
      if (wanted(now)) raf = requestAnimationFrame(loop);
    };

    /** Something happened: draw, and keep drawing for a while. */
    const wake = () => {
      wakeAt = performance.now();
      if (reduced) {
        redraw();
        return;
      }
      if (!raf && onscreen && docVisible) {
        last = performance.now();
        raf = requestAnimationFrame(loop);
      }
    };

    /** One frame without advancing the clock (a still that must follow the page). */
    const redraw = () => {
      if (pending || raf) return;
      pending = requestAnimationFrame((now) => {
        pending = 0;
        render(now, false);
      });
    };

    resize();
    redraw();

    const ro = new ResizeObserver(() => {
      resize();
      redraw();
      wake();
    });
    ro.observe(wrap);

    // One observed element: the newest entry is its state now.
    const io = new IntersectionObserver(
      (entries) => {
        const e = entries[entries.length - 1];
        onscreen = e.isIntersecting;
        if (onscreen) wake();
      },
      { rootMargin: "120px 0px" },
    );
    io.observe(gate);

    const onVis = () => {
      docVisible = document.visibilityState === "visible";
      if (docVisible) wake();
    };
    document.addEventListener("visibilitychange", onVis);

    const onScroll = () => {
      if (onscreen) wake();
    };
    window.addEventListener("scroll", onScroll, { passive: true });

    const onPointer = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      tx = (e.clientX / window.innerWidth) * 2 - 1;
      ty = (e.clientY / window.innerHeight) * 2 - 1;
      mx = e.clientX;
      my = e.clientY;
      if (onscreen) wake();
    };
    const onLeave = () => {
      tx = 0;
      ty = 0;
      mx = NaN;
      my = NaN;
      if (onscreen) wake();
    };
    if (fine && !reduced) {
      window.addEventListener("pointermove", onPointer, { passive: true });
      document.documentElement.addEventListener("pointerleave", onLeave);
    }

    // Taps: window listeners, all passive. The scene never takes an event
    // from the page.
    const onDown = (e: PointerEvent) => {
      down.add(e.pointerId);
      if (e.button !== 0 || drag) return;
      const target = e.target as Element | null;
      const root = pokeRootRef.current?.() ?? wrap;
      if (!target || !root.contains(target) || target.closest(NOT_A_POKE)) return;
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, at: performance.now(), moved: 0 };
    };
    const onMoveDrag = (e: PointerEvent) => {
      if (e.pointerType === "mouse" && e.buttons === 0) down.delete(e.pointerId);
      if (!drag || e.pointerId !== drag.id) return;
      drag.moved = Math.max(drag.moved, Math.hypot(e.clientX - drag.x, e.clientY - drag.y));
    };
    const onUp = (e: PointerEvent) => {
      down.delete(e.pointerId);
      if (!drag || e.pointerId !== drag.id) return;
      if (drag.moved < 10 && performance.now() - drag.at < 450) {
        poke = { x: e.clientX, y: e.clientY, at: performance.now() };
        wake();
      }
      drag = null;
    };
    const onCancel = (e: PointerEvent) => {
      down.delete(e.pointerId);
      if (drag && e.pointerId === drag.id) drag = null;
    };
    window.addEventListener("pointerdown", onDown, { passive: true });
    window.addEventListener("pointermove", onMoveDrag, { passive: true });
    window.addEventListener("pointerup", onUp, { passive: true });
    window.addEventListener("pointercancel", onCancel, { passive: true });
    const onBlur = () => {
      down.clear();
      drag = null;
    };
    window.addEventListener("blur", onBlur);

    const offXray = onXray((on) => {
      xray = on;
      redraw();
      wake();
    });
    // Labels are bitmaps cut from the mono face; redraw once it is in.
    document.fonts?.ready.then(() => {
      if (!alive) return;
      measureRef.current?.(w, h);
      redraw();
    });

    return () => {
      alive = false;
      if (raf) cancelAnimationFrame(raf);
      if (pending) cancelAnimationFrame(pending);
      ro.disconnect();
      io.disconnect();
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("pointermove", onPointer);
      document.documentElement.removeEventListener("pointerleave", onLeave);
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointermove", onMoveDrag);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onCancel);
      window.removeEventListener("blur", onBlur);
      offXray();
      pen.dispose();
    };
  }, [wrapRef, crispRef, glowRef, gateRef]);
}
