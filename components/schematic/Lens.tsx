"use client";

import { useEffect, useRef, type ReactNode } from "react";

import { isXray, onXray } from "@/lib/xray";

/**
 * The lens: a loupe over a finished surface that shows the drawing underneath
 * it, registered to the page, so moving it reads as looking THROUGH the
 * surface rather than at a picture of something else.
 *
 * Drop it as the last child of a `position: relative` element (the stage).
 * `children` is the drawing, laid out at the stage's full size exactly as the
 * surface is, so the two line up.
 *
 * Mechanics: the lens moves by `transform`, and the drawing inside it moves by
 * the inverse transform, so the drawing stays fixed to the stage and nothing
 * repaints per frame. A crisp circular edge, a ring with ticks and a
 * coordinate readout make it an instrument rather than a torch.
 *
 *   mode "roam"   always on. Follows a fine pointer over the stage, and when
 *                 the pointer is away or idle it wanders a Lissajous path
 *                 through `wander` (fractions of the stage). On touch it
 *                 wanders, and a tap moves it.
 *   mode "hover"  on only while a fine pointer is over the stage (cards).
 *
 * The frame loop sleeps when the stage is off screen, the tab is hidden, or
 * (in hover mode) nothing is moving. Under reduced motion it never wanders.
 */

interface LensProps {
  children: ReactNode;
  /** Lens radius in px. */
  radius?: number;
  mode?: "roam" | "hover";
  /** Region the idle lens wanders through, as fractions of the stage. */
  wander?: { x: [number, number]; y: [number, number] };
  /** Gate: the lens stays hidden until this is true. */
  active?: boolean;
  /** Second line of the readout. */
  label?: string;
  /** Extra class on the drawing layer, e.g. a plate tone for the blueprint. */
  contentClassName?: string;
}

export function Lens({
  children,
  radius = 150,
  mode = "roam",
  wander = { x: [0.15, 0.85], y: [0.25, 0.75] },
  active = true,
  label = "Schematic",
  contentClassName,
}: LensProps) {
  const layerRef = useRef<HTMLDivElement>(null);
  const lensRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const ringRef = useRef<HTMLDivElement>(null);
  const readRef = useRef<HTMLSpanElement>(null);

  const wanderRef = useRef(wander);
  wanderRef.current = wander;

  useEffect(() => {
    const layer = layerRef.current;
    const lens = lensRef.current;
    const content = contentRef.current;
    const ring = ringRef.current;
    const read = readRef.current;
    const stage = layer?.parentElement;
    if (!layer || !lens || !content || !ring || !read || !stage) return;
    if (!active) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    if (mode === "hover" && !fine) {
      // No pointer to follow on touch, but X-ray lays every drawing over
      // its stage (app/styles/xray.css), so a card lens still answers it.
      const sync = () => {
        content.style.width = `${stage.clientWidth}px`;
        content.style.height = `${stage.clientHeight}px`;
        lens.classList.toggle("is-on", isXray());
        ring.classList.toggle("is-on", isXray());
      };
      sync();
      const offXray = onXray(sync);
      return () => {
        offXray();
        lens.classList.remove("is-on");
        ring.classList.remove("is-on");
      };
    }

    const r = radius;
    let w = stage.clientWidth;
    let h = stage.clientHeight;
    const sizeContent = () => {
      w = stage.clientWidth;
      h = stage.clientHeight;
      content.style.width = `${w}px`;
      content.style.height = `${h}px`;
    };
    sizeContent();

    // Start where the wander path starts, so the first frame is not a jump.
    const wd = wanderRef.current;
    let x = w * (wd.x[0] + wd.x[1]) / 2;
    let y = h * (wd.y[0] + wd.y[1]) / 2;
    let tx = x;
    let ty = y;

    let clientX = -1;
    let clientY = -1;
    let inside = false;
    let lastMove = -1e9;
    let onscreen = true;
    let visible = document.visibilityState === "visible";
    let raf = 0;
    let last = performance.now();
    let readAt = 0;
    const t0 = performance.now();

    const on = (v: boolean) => {
      lens.classList.toggle("is-on", v);
      ring.classList.toggle("is-on", v);
    };
    if (mode === "roam") on(true);
    // X-ray shows every drawing at once, hovered or not.
    if (mode === "hover" && isXray()) on(true);
    const offXray =
      mode === "hover" ? onXray((x) => on(x || inside)) : () => {};

    const write = () => {
      const lx = x - r;
      const ly = y - r;
      lens.style.transform = `translate3d(${lx}px, ${ly}px, 0)`;
      content.style.transform = `translate3d(${-lx}px, ${-ly}px, 0)`;
      ring.style.transform = `translate3d(${lx}px, ${ly}px, 0)`;
    };

    const frame = (now: number) => {
      raf = 0;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;

      // In roam mode a pointer that rests for a while hands the lens back to
      // the wander; in hover mode the lens belongs to the pointer.
      const following = inside && (mode === "hover" || now - lastMove < 2400);
      if (following && clientX >= 0) {
        const rect = stage.getBoundingClientRect();
        tx = clientX - rect.left;
        ty = clientY - rect.top;
      } else if (mode === "roam" && !reduced) {
        // Idle: a slow Lissajous through the interesting part of the stage.
        const s = (now - t0) / 1000;
        const wd = wanderRef.current;
        const u = 0.5 + 0.5 * Math.sin(s * 0.23);
        const v = 0.5 + 0.5 * Math.sin(s * 0.37 + 1.1);
        tx = w * (wd.x[0] + (wd.x[1] - wd.x[0]) * u);
        ty = h * (wd.y[0] + (wd.y[1] - wd.y[0]) * v);
      }

      const k = reduced ? 1 : 1 - Math.exp(-dt * (following ? 13 : 2.2));
      x += (tx - x) * k;
      y += (ty - y) * k;
      write();

      if (now - readAt > 90) {
        readAt = now;
        read.textContent = `X ${String(Math.round(x)).padStart(4, "0")} · Y ${String(Math.round(y)).padStart(4, "0")}`;
      }

      const settled = Math.abs(tx - x) + Math.abs(ty - y) < 0.3;
      const keepGoing =
        onscreen &&
        visible &&
        (mode === "roam" ? !reduced || !settled || inside : inside || !settled);
      if (keepGoing) raf = requestAnimationFrame(frame);
    };
    const kick = () => {
      if (!raf && onscreen && visible) {
        last = performance.now();
        raf = requestAnimationFrame(frame);
      }
    };

    const onEnter = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" && e.pointerType !== "pen") return;
      inside = true;
      clientX = e.clientX;
      clientY = e.clientY;
      lastMove = performance.now();
      if (mode === "hover") {
        // Appear under the pointer, not slide in from the last spot.
        const rect = stage.getBoundingClientRect();
        x = tx = clientX - rect.left;
        y = ty = clientY - rect.top;
        write();
        on(true);
      }
      kick();
    };
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" && e.pointerType !== "pen") return;
      // A lens mounted lazily, after the pointer was already inside, never
      // saw the pointerenter: treat the first move as the entrance.
      if (mode === "hover" && !inside) {
        onEnter(e);
        return;
      }
      inside = true;
      clientX = e.clientX;
      clientY = e.clientY;
      lastMove = performance.now();
      kick();
    };
    const onLeave = (e: PointerEvent) => {
      // A touch fires pointerleave right after every tap. Ignore it: a tapped
      // lens should hold where it was sent until the idle timeout hands it
      // back to the wander.
      if (e.pointerType === "touch") return;
      inside = false;
      if (mode === "hover") on(isXray());
      kick();
    };
    const onTap = (e: PointerEvent) => {
      if (e.pointerType !== "touch" || mode !== "roam") return;
      clientX = e.clientX;
      clientY = e.clientY;
      inside = true;
      lastMove = performance.now();
      kick();
    };

    const ro = new ResizeObserver(() => {
      sizeContent();
      kick();
    });
    ro.observe(stage);

    const io = new IntersectionObserver(
      ([entry]) => {
        onscreen = entry.isIntersecting;
        kick();
      },
      { rootMargin: "80px" },
    );
    io.observe(stage);

    const onVis = () => {
      visible = document.visibilityState === "visible";
      kick();
    };

    stage.addEventListener("pointerenter", onEnter);
    stage.addEventListener("pointermove", onMove, { passive: true });
    stage.addEventListener("pointerleave", onLeave);
    stage.addEventListener("pointerdown", onTap, { passive: true });
    document.addEventListener("visibilitychange", onVis);

    write();
    kick();

    return () => {
      offXray();
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      stage.removeEventListener("pointerenter", onEnter);
      stage.removeEventListener("pointermove", onMove);
      stage.removeEventListener("pointerleave", onLeave);
      stage.removeEventListener("pointerdown", onTap);
      document.removeEventListener("visibilitychange", onVis);
      on(false);
    };
  }, [active, mode, radius]);

  const d = radius * 2;
  return (
    <div ref={layerRef} className="lens-layer" aria-hidden>
      <div ref={lensRef} className="lens" style={{ width: d, height: d }}>
        <div ref={contentRef} className={`lens-content ${contentClassName ?? ""}`}>
          {children}
        </div>
      </div>
      <div ref={ringRef} className="lens-ring" style={{ width: d, height: d }}>
        <svg
          width={d + 24}
          height={d + 24}
          viewBox={`0 0 ${d + 24} ${d + 24}`}
          fill="none"
          style={{ position: "absolute", left: -12, top: -12, overflow: "visible" }}
        >
          <path
            d={`M${12 + radius} 0V9M${12 + radius} ${d + 15}V${d + 24}M0 ${12 + radius}H9M${d + 15} ${12 + radius}H${d + 24}`}
            stroke="currentColor"
          />
        </svg>
        {/* Reads off the lens's lower LEFT: lenses roam the right of their
            stages, where a right-hand readout would run off the edge. */}
        <span
          className="lens-readout"
          style={{ right: d * 0.88, top: d * 0.9, textAlign: "right" }}
        >
          <span ref={readRef}>X 0000 · Y 0000</span>
          <br />
          <span style={{ opacity: 0.6 }}>{label}</span>
        </span>
      </div>
    </div>
  );
}
