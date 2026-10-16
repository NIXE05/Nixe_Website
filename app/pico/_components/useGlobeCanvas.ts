"use client";

import { useEffect, useRef, type RefObject } from "react";

import { GlobePainter } from "@/app/pico/_globe/paint";
import { readTheme } from "@/lib/theme";
import { isXray, onXray } from "@/lib/xray";

export type GlobeHostFrame = {
  p: GlobePainter;
  /** Canvas size in CSS px. */
  w: number;
  h: number;
  /** Seconds since mount; frozen under reduced motion. */
  t: number;
  dt: number;
  now: number;
  /** A fine pointer in client px; NaN when there is none. */
  mx: number;
  my: number;
  /** Drag travel since the last frame, client px, and whether one is on. */
  dx: number;
  dy: number;
  dragging: boolean;
  xray: boolean;
  reduced: boolean;
  /** Set when the frame is a one-off redraw rather than the loop. */
  still: boolean;
};

/**
 * Hosts the globe on a crisp + glow canvas pair (the homepage Services
 * pattern, components/services/useSceneCanvas.ts, with the page's theme and
 * a grab to spin the earth).
 *
 * The loop exists only while `gate` is within reach of the viewport and the
 * tab is visible, and `loop()` can ask it to sleep when nothing would change
 * (`wants`). Under reduced motion there is no loop: one complete still is
 * drawn, and redrawn on resize, on X-ray, and on scroll while in view.
 *
 * `grab` is the element a pointer can take the globe by: dragging it spins
 * the earth. Touch drags spin it sideways and leave vertical drags to the
 * page (touch-action: pan-y on the element).
 */
export function useGlobeCanvas(opts: {
  wrap: RefObject<HTMLElement | null>;
  crisp: RefObject<HTMLCanvasElement | null>;
  glow: RefObject<HTMLCanvasElement | null>;
  gate: RefObject<HTMLElement | null>;
  grab?: RefObject<HTMLElement | null>;
  draw: (f: GlobeHostFrame) => void;
  measure?: (w: number, h: number) => void;
  /** Called when the gate comes into reach (load data here, and warm the
   *  painter's labels). */
  onNear?: (p: GlobePainter) => void;
  /** After a frame: does the loop need another one? Defaults to yes. */
  wants?: () => boolean;
  /** While true, the loop draws every other frame: slow motion (a held
   *  stop's pulse) does not need sixty. */
  slow?: () => boolean;
  /** Root margin for the reach observer. */
  margin?: string;
}): { kick: () => void } {
  const drawRef = useRef(opts.draw);
  drawRef.current = opts.draw;
  const measureRef = useRef(opts.measure);
  measureRef.current = opts.measure;
  const nearRef = useRef(opts.onNear);
  nearRef.current = opts.onNear;
  const wantsRef = useRef(opts.wants);
  wantsRef.current = opts.wants;
  const slowRef = useRef(opts.slow);
  slowRef.current = opts.slow;
  const kickRef = useRef<() => void>(() => {});
  const { wrap: wrapRef, crisp: crispRef, glow: glowRef, gate: gateRef, grab: grabRef } = opts;
  const margin = opts.margin ?? "120px 0px";

  useEffect(() => {
    const wrap = wrapRef.current;
    const crisp = crispRef.current;
    const glow = glowRef.current;
    const gate = gateRef.current ?? wrap;
    if (!wrap || !crisp || !glow || !gate) return;

    let painter: GlobePainter;
    try {
      painter = new GlobePainter(crisp, glow, readTheme());
    } catch {
      return;
    }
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
    let mx = NaN;
    let my = NaN;
    let dx = 0;
    let dy = 0;
    let drag: { id: number; x: number; y: number } | null = null;
    const t0 = performance.now();
    let last = t0;
    let alive = true;
    let near = false;

    const resize = () => {
      w = Math.max(1, wrap.clientWidth);
      h = Math.max(1, wrap.clientHeight);
      painter.resize(w, h, Math.min(2, window.devicePixelRatio || 1));
      measureRef.current?.(w, h);
    };

    const render = (now: number, still: boolean) => {
      const dt = Math.min(0.1, Math.max(0, (now - last) / 1000));
      last = now;
      painter.begin();
      const fx = dx;
      const fy = dy;
      dx = 0;
      dy = 0;
      drawRef.current({
        p: painter,
        w,
        h,
        t: reduced ? 0 : (now - t0) / 1000,
        dt,
        now,
        mx,
        my,
        dx: fx,
        dy: fy,
        dragging: !!drag,
        xray,
        reduced,
        still,
      });
    };

    let drewAt = 0;
    const loop = (now: number) => {
      raf = 0;
      if (!running) return;
      if (!drag && slowRef.current?.() && now - drewAt < 28) {
        raf = requestAnimationFrame(loop);
        return;
      }
      drewAt = now;
      render(now, false);
      // Asleep when nothing would change; any input wakes it.
      if (wantsRef.current && !wantsRef.current() && !drag) {
        running = false;
        return;
      }
      raf = requestAnimationFrame(loop);
    };

    const redraw = () => {
      if (pending || running) return;
      pending = requestAnimationFrame((now) => {
        pending = 0;
        render(now, true);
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
    const kick = () => {
      if (reduced) redraw();
      else update();
    };
    kickRef.current = kick;

    resize();
    redraw();

    const ro = new ResizeObserver(() => {
      resize();
      redraw();
    });
    ro.observe(wrap);

    // One observed element: the newest entry is its state now.
    const io = new IntersectionObserver(
      (entries) => {
        const e = entries[entries.length - 1];
        onscreen = e.isIntersecting;
        update();
        if (onscreen) redraw();
      },
      { rootMargin: margin },
    );
    io.observe(gate);
    // Data comes in a little earlier than the loop starts.
    const nearIo = new IntersectionObserver(
      (entries) => {
        if (near || !entries[entries.length - 1].isIntersecting) return;
        near = true;
        nearRef.current?.(painter);
        nearIo.disconnect();
      },
      { rootMargin: "150% 0px" },
    );
    nearIo.observe(gate);

    const onVis = () => {
      docVisible = document.visibilityState === "visible";
      update();
    };
    document.addEventListener("visibilitychange", onVis);

    const onPointer = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      mx = e.clientX;
      my = e.clientY;
      if (onscreen) kick();
    };
    const onLeave = () => {
      mx = NaN;
      my = NaN;
    };
    if (fine && !reduced) {
      window.addEventListener("pointermove", onPointer, { passive: true });
      document.documentElement.addEventListener("pointerleave", onLeave);
    }

    // Spinning the earth by hand.
    const grabEl = grabRef?.current ?? null;
    const onDown = (e: PointerEvent) => {
      if (reduced || e.button !== 0 || drag) return;
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
      grabEl?.classList.add("is-grabbing");
      kick();
    };
    const onMove = (e: PointerEvent) => {
      if (!drag || e.pointerId !== drag.id) return;
      // A mouse released outside the window never sends its pointerup.
      if (e.pointerType === "mouse" && e.buttons === 0) {
        onUp(e);
        return;
      }
      dx += e.clientX - drag.x;
      // Vertical drags on touch belong to the page.
      dy += e.pointerType === "mouse" ? e.clientY - drag.y : 0;
      drag.x = e.clientX;
      drag.y = e.clientY;
    };
    const onUp = (e: PointerEvent) => {
      if (!drag || e.pointerId !== drag.id) return;
      drag = null;
      grabEl?.classList.remove("is-grabbing");
      kick();
    };
    if (grabEl) {
      grabEl.addEventListener("pointerdown", onDown);
      window.addEventListener("pointermove", onMove, { passive: true });
      window.addEventListener("pointerup", onUp, { passive: true });
      window.addEventListener("pointercancel", onUp, { passive: true });
    }

    // The scroll moves the story: it wakes a sleeping loop, and a still
    // scene (reduced motion) redraws for it.
    const onScroll = () => {
      if (!onscreen) return;
      if (reduced) redraw();
      else update();
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    const offXray = onXray((on) => {
      xray = on;
      kick();
      redraw();
    });
    document.fonts?.ready.then(() => {
      if (!alive) return;
      measureRef.current?.(w, h);
      redraw();
    });

    return () => {
      alive = false;
      running = false;
      kickRef.current = () => {};
      if (raf) cancelAnimationFrame(raf);
      if (pending) cancelAnimationFrame(pending);
      ro.disconnect();
      io.disconnect();
      nearIo.disconnect();
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("pointermove", onPointer);
      document.documentElement.removeEventListener("pointerleave", onLeave);
      if (grabEl) {
        grabEl.removeEventListener("pointerdown", onDown);
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerup", onUp);
        window.removeEventListener("pointercancel", onUp);
      }
      window.removeEventListener("scroll", onScroll);
      offXray();
      painter.dispose();
    };
  }, [wrapRef, crispRef, glowRef, gateRef, grabRef, margin]);

  return { kick: () => kickRef.current() };
}
