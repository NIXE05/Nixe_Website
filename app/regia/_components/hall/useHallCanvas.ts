"use client";

import { useEffect, useRef, type MutableRefObject, type RefObject } from "react";

import { View } from "@/components/services/scene/engine";
import { isXray, onXray } from "@/lib/xray";

import { Painter, readPalette } from "./painter";

export type HostFrame = {
  p: Painter;
  view: View;
  /** Canvas size in CSS px. */
  w: number;
  h: number;
  /** Seconds since mount (frozen under reduced motion). */
  t: number;
  /** This frame's timestamp, ms. */
  now: number;
  /** Seconds since the previous frame (0 on a wake-up frame). */
  dt: number;
  /** Smoothed pointer, -1..1 across the viewport; 0 without a fine pointer. */
  px: number;
  py: number;
  /** The pointer in client px, eased; NaN without a fine pointer on the page. */
  mx: number;
  my: number;
  xray: boolean;
  reduced: boolean;
};

/**
 * Hosts the hall on a crisp + glow canvas pair, after
 * components/services/useSceneCanvas.ts, with one difference that matters
 * for a page that is mostly read rather than watched: the frame loop SLEEPS.
 *
 * It runs only while the canvas is on screen and the tab is visible, AND
 * something is changing: the page scrolled or the pointer moved in the last
 * moments, or the scene itself asked for another frame (`draw` returns true
 * while a settle or a beat is still easing). Otherwise it draws a last frame
 * and schedules nothing at all, so a reader who stops on the hall costs no
 * CPU. Any input wakes it.
 *
 * Under reduced motion there is no loop: one complete still is drawn, and
 * redrawn only when the page scrolls (the chapter can change), resizes or
 * flips X-ray.
 *
 * The palette is read from the theme (lib/theme.ts) at mount and again on
 * every X-ray switch, never cached across a navigation: the canvas unmounts
 * with the page.
 */
export function useHallCanvas(opts: {
  wrap: RefObject<HTMLElement | null>;
  crisp: RefObject<HTMLCanvasElement | null>;
  glow: RefObject<HTMLCanvasElement | null>;
  /** The element whose visibility gates the loop; the wrap by default. */
  gate?: RefObject<HTMLElement | null>;
  /** Draw one frame. Return true to ask for another (an ease in progress). */
  draw: (f: HostFrame) => boolean;
  /** Runs on every resize, before the redraw. */
  measure?: (w: number, h: number) => void;
  /** Runs once when the browser is next idle after the fonts are in: cut
   *  label bitmaps ahead of the first frame that needs them. */
  prime?: (p: Painter) => void;
  /** Redraw while the page scrolls (default). Off for a scene that does not
   *  depend on the scroll: it then draws only when it asks to, on resize,
   *  on X-ray and on wake. */
  scroll?: boolean;
  /** Track a fine pointer for the scene (default). */
  pointer?: boolean;
  /** Filled with a function that wakes the loop, for a scene whose next
   *  change comes from outside it (a sentinel scrolling into view). */
  wake?: MutableRefObject<(() => void) | null>;
}): void {
  const drawRef = useRef(opts.draw);
  drawRef.current = opts.draw;
  const measureRef = useRef(opts.measure);
  measureRef.current = opts.measure;
  const primeRef = useRef(opts.prime);
  primeRef.current = opts.prime;
  const { wrap: wrapRef, crisp: crispRef, glow: glowRef } = opts;
  const gateRef = opts.gate ?? opts.wrap;
  const useScroll = opts.scroll !== false;
  const usePointer = opts.pointer !== false;
  const wakeRef = opts.wake;

  useEffect(() => {
    const wrap = wrapRef.current;
    const crisp = crispRef.current;
    const glow = glowRef.current;
    const gate = gateRef.current ?? wrap;
    if (!wrap || !crisp || !glow || !gate) return;

    let painter: Painter;
    try {
      painter = new Painter(crisp, glow, readPalette());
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
    // The raw pointer, and an eased copy for the lamp.
    let rx = NaN;
    let ry = NaN;
    let ex = NaN;
    let ey = NaN;
    /** Until when input counts as recent (ms). */
    let liveUntil = 0;
    let wantMore = false;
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

    const render = (now: number) => {
      const dt = last ? Math.min(0.1, Math.max(0, (now - last) / 1000)) : 0;
      last = now;
      const k = 1 - Math.exp(-dt * 3.2);
      sx += (tx - sx) * k;
      sy += (ty - sy) * k;
      if (rx === rx) {
        if (!(ex === ex) || !dt) {
          ex = rx;
          ey = ry;
        } else {
          const kk = 1 - Math.exp(-dt * 14);
          ex += (rx - ex) * kk;
          ey += (ry - ey) * kk;
        }
      } else {
        ex = NaN;
        ey = NaN;
      }
      painter.begin();
      wantMore = drawRef.current({
        p: painter,
        view,
        w,
        h,
        t: reduced ? 2.4 : (now - t0) / 1000,
        now,
        dt,
        px: sx,
        py: sy,
        mx: ex,
        my: ey,
        xray,
        reduced,
      });
    };

    const frame = (now: number) => {
      raf = 0;
      if (!alive || !onscreen || !docVisible) {
        last = 0;
        return;
      }
      render(now);
      // The pointer's smoothing is an ease of its own.
      const easing =
        Math.abs(tx - sx) + Math.abs(ty - sy) > 0.002 || (rx === rx && Math.abs(rx - ex) + Math.abs(ry - ey) > 0.5);
      if (!reduced && (wantMore || easing || now < liveUntil)) {
        raf = requestAnimationFrame(frame);
      } else {
        last = 0;
      }
    };

    const kick = (live = 0) => {
      if (live) liveUntil = Math.max(liveUntil, performance.now() + live);
      if (!raf && onscreen && docVisible && alive) raf = requestAnimationFrame(frame);
    };

    resize();
    if (wakeRef) wakeRef.current = () => kick(300);

    const ro = new ResizeObserver(() => {
      resize();
      kick();
    });
    ro.observe(wrap);

    // One observed element, so the newest entry is its current state.
    const io = new IntersectionObserver(
      (entries) => {
        const e = entries[entries.length - 1];
        onscreen = e.isIntersecting;
        if (onscreen) kick(600);
      },
      { rootMargin: "120px 0px" },
    );
    io.observe(gate);

    const onVis = () => {
      docVisible = document.visibilityState === "visible";
      if (docVisible) kick(300);
    };
    document.addEventListener("visibilitychange", onVis);

    // Scroll drives the scene. 450ms of grace after the last scroll event
    // lets lenis's inertia and the scene's own easing land before it sleeps.
    const onScroll = () => kick(450);
    if (useScroll) window.addEventListener("scroll", onScroll, { passive: true });

    const onPointer = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      tx = (e.clientX / window.innerWidth) * 2 - 1;
      ty = (e.clientY / window.innerHeight) * 2 - 1;
      rx = e.clientX;
      ry = e.clientY;
      if (onscreen) kick(250);
    };
    const onLeave = () => {
      tx = 0;
      ty = 0;
      rx = NaN;
      ry = NaN;
      if (onscreen) kick(250);
    };
    if (fine && !reduced && usePointer) {
      window.addEventListener("pointermove", onPointer, { passive: true });
      document.documentElement.addEventListener("pointerleave", onLeave);
    }

    const offXray = onXray((on) => {
      xray = on;
      painter.setPalette(readPalette());
      kick();
    });
    // Labels are bitmaps cut from the mono face; redraw once it is in, and
    // cut the ones the scene will need while nothing else is happening.
    let idleId = 0;
    // Safari has no idle callback; fall back to a timer there.
    const idle = window as unknown as {
      requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    const ric = idle.requestIdleCallback?.bind(window);
    const cic = idle.cancelIdleCallback?.bind(window);
    document.fonts?.ready.then(() => {
      if (!alive) return;
      measureRef.current?.(w, h);
      kick();
      const prime = () => {
        idleId = 0;
        // Not for a canvas that is not laid out (the pinned or the stacked
        // version, whichever this width hides).
        if (alive && w > 1 && h > 1) primeRef.current?.(painter);
      };
      // The font-loaded handler in the painter clears its cache on a
      // microtask; prime after it.
      idleId = ric ? ric(prime, { timeout: 2500 }) : window.setTimeout(prime, 1200);
    });

    return () => {
      alive = false;
      if (wakeRef) wakeRef.current = null;
      if (raf) cancelAnimationFrame(raf);
      if (idleId) {
        if (ric && cic) cic(idleId);
        else window.clearTimeout(idleId);
      }
      ro.disconnect();
      io.disconnect();
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("pointermove", onPointer);
      document.documentElement.removeEventListener("pointerleave", onLeave);
      offXray();
      painter.dispose();
    };
  }, [wrapRef, crispRef, glowRef, gateRef, useScroll, usePointer, wakeRef]);
}
