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
  /** Smoothed pointer, -1..1 across the viewport (0 without a fine pointer),
   *  plus the sway of a sideways touch drag. */
  px: number;
  py: number;
  /** Raw pointer in client px; NaN without a fine pointer over the page. */
  mx: number;
  my: number;
  /** The latest tap or click on the scene, in client px, with its time in
   *  ms (performance.now()); null before the first. */
  poke: { x: number; y: number; at: number } | null;
  /** True while any pointer is down anywhere: nothing moves the page then. */
  pressed: boolean;
  xray: boolean;
  reduced: boolean;
};

/** Taps on these are theirs, not the scene's. */
const NOT_A_POKE = "a,button,input,select,textarea,label,summary,[role=tab],[data-svc-copy]";

/**
 * Hosts a scene on a crisp + glow canvas pair and runs its frame loop.
 *
 * The loop only exists while `gate` intersects the viewport and the tab is
 * visible; otherwise nothing is scheduled at all. Under reduced motion there
 * is no loop: the scene is drawn as one complete still, and redrawn only when
 * the page scrolls (the stage still changes panels), resizes, or flips X-ray.
 *
 * Pointer input, all passive: a fine pointer's position (hover reactions), a
 * tap or click inside `pokeRoot` (each scene's beat), and a sideways touch
 * drag, which sways the camera and springs back on release.
 *
 * `draw` is read through a ref, so it can close over fresh props without
 * restarting the loop. `measure` runs on every resize, before the redraw.
 */
export function useSceneCanvas(opts: {
  wrap: RefObject<HTMLElement | null>;
  crisp: RefObject<HTMLCanvasElement | null>;
  glow: RefObject<HTMLCanvasElement | null>;
  gate: RefObject<HTMLElement | null>;
  /** The element whose taps the scene answers; the wrap by default. */
  pokeRoot?: () => HTMLElement | null;
  draw: (f: HostFrame) => void;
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
    let poke: HostFrame["poke"] = null;
    const down = new Set<number>();
    let drag: { id: number; x: number; y: number; lx: number; at: number; moved: number; touch: boolean } | null = null;
    let swayT = 0;
    let sway = 0;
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
      // A released sway springs back to centre.
      if (!drag) swayT *= Math.exp(-dt * 2.4);
      sway += (swayT - sway) * (1 - Math.exp(-dt * 7));
      painter.begin();
      drawRef.current({
        p: painter,
        view,
        w,
        h,
        t: reduced ? 2.4 : (now - t0) / 1000,
        now,
        px: sx + sway,
        py: sy,
        mx,
        my,
        poke,
        pressed: down.size > 0,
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

    // One observed element, so the newest entry is its current state. A
    // batch can carry a stale "out" ahead of the "in" that superseded it;
    // acting on the first one left the loop parked over a visible canvas.
    const io = new IntersectionObserver(
      (entries) => {
        const e = entries[entries.length - 1];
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

    // Taps and drags. Window listeners, all passive: the scene never takes
    // an event from the page.
    const onDown = (e: PointerEvent) => {
      down.add(e.pointerId);
      if (reduced || e.button !== 0 || drag) return;
      const target = e.target as Element | null;
      const root = pokeRootRef.current?.() ?? wrap;
      if (!target || !root.contains(target) || target.closest(NOT_A_POKE)) return;
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, lx: e.clientX, at: performance.now(), moved: 0, touch: e.pointerType !== "mouse" };
    };
    const onDrag = (e: PointerEvent) => {
      // A mouse released outside the window never sends its pointerup.
      if (e.pointerType === "mouse" && e.buttons === 0) down.delete(e.pointerId);
      if (!drag || e.pointerId !== drag.id) return;
      drag.moved = Math.max(drag.moved, Math.hypot(e.clientX - drag.x, e.clientY - drag.y));
      if (drag.touch) {
        swayT = Math.max(-1, Math.min(1, swayT + (e.clientX - drag.lx) / (window.innerWidth * 0.45)));
        drag.lx = e.clientX;
      }
    };
    const onUp = (e: PointerEvent) => {
      down.delete(e.pointerId);
      if (!drag || e.pointerId !== drag.id) return;
      if (drag.moved < 10 && performance.now() - drag.at < 450) {
        poke = { x: e.clientX, y: e.clientY, at: performance.now() };
        // A tap on a still scene (off screen moments ago) still deserves a
        // frame.
        redraw();
      }
      drag = null;
    };
    const onCancel = (e: PointerEvent) => {
      down.delete(e.pointerId);
      if (drag && e.pointerId === drag.id) drag = null;
    };
    window.addEventListener("pointerdown", onDown, { passive: true });
    window.addEventListener("pointermove", onDrag, { passive: true });
    window.addEventListener("pointerup", onUp, { passive: true });
    window.addEventListener("pointercancel", onCancel, { passive: true });
    const onBlur = () => {
      down.clear();
      drag = null;
    };
    window.addEventListener("blur", onBlur);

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
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointermove", onDrag);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onCancel);
      window.removeEventListener("blur", onBlur);
      window.removeEventListener("scroll", onScroll);
      offXray();
      painter.dispose();
    };
  }, [wrapRef, crispRef, glowRef, gateRef]);
}
