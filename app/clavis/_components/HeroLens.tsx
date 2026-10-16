"use client";

import { useEffect, useRef, type ReactNode } from "react";

/**
 * The /clavis hero's lens. A variant of components/schematic/Lens.tsx (the
 * shared lens, roam mode only), identical in look and in its registration
 * trick (the lens moves by transform, its drawing by the inverse, so the
 * drawing stays fixed to the stage), with one difference: its wander PARKS.
 *
 * The shared lens wanders its Lissajous path for as long as its stage is on
 * screen and rewrites its readout ten times a second, so a hero nobody is
 * touching costs a style pass on every frame, indefinitely. This one wanders
 * for WANDER_MS after the last sign of life (the lens arriving, the hero
 * coming back into view, the tab coming back, the pointer over the stage, a
 * tap), then eases to a stop where it is and schedules nothing more. The
 * lens stays up, put down. Any of those signs picks it up again.
 *
 * It reads no layout per frame: the stage's place in the document is cached
 * on resize and on entry, and client coordinates become stage coordinates
 * with the scroll position alone.
 *
 * Same classes as the shared lens (.lens-layer, .lens, .lens-content,
 * .lens-ring, .lens-readout), so globals.css draws it and X-ray lays its
 * drawing over the stage exactly as it does every other lens. A candidate to
 * fold back into Lens.tsx as an option; it lives here because the shared
 * component is not this route's to change.
 */

const WANDER_MS = 9000;
/** A resting pointer hands the lens back to the wander after this long. */
const FOLLOW_MS = 2400;

export function HeroLens({
  children,
  radius = 150,
  wander = { x: [0.15, 0.85], y: [0.25, 0.75] },
  active = true,
  label = "Schematic",
}: {
  children: ReactNode;
  radius?: number;
  /** Region the idle lens wanders through, as fractions of the stage. */
  wander?: { x: [number, number]; y: [number, number] };
  /** The lens stays hidden until this is true. */
  active?: boolean;
  /** Second line of the readout. */
  label?: string;
}) {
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
    if (!layer || !lens || !content || !ring || !read || !stage || !active) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const r = radius;
    let w = stage.clientWidth;
    let h = stage.clientHeight;
    let docX = 0;
    let docY = 0;
    const place = () => {
      const rect = stage.getBoundingClientRect();
      docX = rect.left + window.scrollX;
      docY = rect.top + window.scrollY;
    };
    const sizeContent = () => {
      w = stage.clientWidth;
      h = stage.clientHeight;
      content.style.width = `${w}px`;
      content.style.height = `${h}px`;
      place();
    };
    sizeContent();

    // Start where the wander starts, so the first frame is not a jump.
    const wd = wanderRef.current;
    let x = w * (wd.x[0] + wd.x[1]) / 2;
    let y = h * (wd.y[0] + wd.y[1]) / 2;
    let tx = x;
    let ty = y;

    let clientX = -1;
    let clientY = -1;
    let inside = false;
    let lastMove = -1e9;
    let lifeAt = performance.now();
    // The wander's clock runs only while it wanders, so picking the lens up
    // again carries on along the path instead of jumping to a new point.
    let wanderT = 0;
    let onscreen = true;
    let visible = document.visibilityState === "visible";
    let raf = 0;
    let last = performance.now();
    let readAt = 0;

    lens.classList.add("is-on");
    ring.classList.add("is-on");

    const write = () => {
      const lx = x - r;
      const ly = y - r;
      lens.style.transform = `translate3d(${lx}px, ${ly}px, 0)`;
      content.style.transform = `translate3d(${-lx}px, ${-ly}px, 0)`;
      ring.style.transform = `translate3d(${lx}px, ${ly}px, 0)`;
    };
    const readout = () => {
      read.textContent = `X ${String(Math.round(x)).padStart(4, "0")} · Y ${String(Math.round(y)).padStart(4, "0")}`;
    };

    const frame = (now: number) => {
      raf = 0;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;

      const following = inside && now - lastMove < FOLLOW_MS && clientX >= 0;
      const wandering = !following && !reduced && now - lifeAt < WANDER_MS;
      if (following) {
        tx = clientX + window.scrollX - docX;
        ty = clientY + window.scrollY - docY;
      } else if (wandering) {
        // A slow Lissajous through the interesting part of the stage.
        wanderT += dt;
        const g = wanderRef.current;
        const u = 0.5 + 0.5 * Math.sin(wanderT * 0.23);
        const v = 0.5 + 0.5 * Math.sin(wanderT * 0.37 + 1.1);
        tx = w * (g.x[0] + (g.x[1] - g.x[0]) * u);
        ty = h * (g.y[0] + (g.y[1] - g.y[0]) * v);
      }

      const k = reduced ? 1 : 1 - Math.exp(-dt * (following ? 13 : 2.2));
      x += (tx - x) * k;
      y += (ty - y) * k;
      write();

      const settled = Math.abs(tx - x) + Math.abs(ty - y) < 0.3;
      if (now - readAt > 90 || settled) {
        readAt = now;
        readout();
      }

      const keepGoing = onscreen && visible && (following || wandering || !settled);
      if (keepGoing) raf = requestAnimationFrame(frame);
    };
    const kick = () => {
      if (!raf && onscreen && visible) {
        last = performance.now();
        raf = requestAnimationFrame(frame);
      }
    };
    /** A sign of life: wander again for a while. */
    const wake = () => {
      lifeAt = performance.now();
      kick();
    };

    const onEnter = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" && e.pointerType !== "pen") return;
      inside = true;
      clientX = e.clientX;
      clientY = e.clientY;
      lastMove = performance.now();
      wake();
    };
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" && e.pointerType !== "pen") return;
      inside = true;
      clientX = e.clientX;
      clientY = e.clientY;
      lastMove = performance.now();
      wake();
    };
    const onLeave = (e: PointerEvent) => {
      // A touch fires pointerleave right after every tap; a tapped lens holds
      // where it was sent until the follow window lapses.
      if (e.pointerType === "touch") return;
      inside = false;
      wake();
    };
    const onTap = (e: PointerEvent) => {
      if (e.pointerType !== "touch") return;
      clientX = e.clientX;
      clientY = e.clientY;
      inside = true;
      lastMove = performance.now();
      wake();
    };

    const ro = new ResizeObserver(() => {
      sizeContent();
      wake();
    });
    ro.observe(stage);

    const io = new IntersectionObserver(
      (entries) => {
        // One observed element: the newest entry is its state now.
        const was = onscreen;
        onscreen = entries[entries.length - 1].isIntersecting;
        if (onscreen && !was) {
          place();
          wake();
        }
      },
      { rootMargin: "80px" },
    );
    io.observe(stage);

    const onVis = () => {
      visible = document.visibilityState === "visible";
      if (visible) wake();
    };

    stage.addEventListener("pointerenter", onEnter);
    stage.addEventListener("pointermove", onMove, { passive: true });
    stage.addEventListener("pointerleave", onLeave);
    stage.addEventListener("pointerdown", onTap, { passive: true });
    document.addEventListener("visibilitychange", onVis);

    write();
    readout();
    wake();

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      stage.removeEventListener("pointerenter", onEnter);
      stage.removeEventListener("pointermove", onMove);
      stage.removeEventListener("pointerleave", onLeave);
      stage.removeEventListener("pointerdown", onTap);
      document.removeEventListener("visibilitychange", onVis);
      lens.classList.remove("is-on");
      ring.classList.remove("is-on");
    };
  }, [active, radius]);

  const d = radius * 2;
  return (
    <div ref={layerRef} className="lens-layer" aria-hidden>
      <div ref={lensRef} className="lens" style={{ width: d, height: d }}>
        <div ref={contentRef} className="lens-content">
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
        {/* Reads off the lens's lower left: the lens roams the right of the
            hero, where a right-hand readout would run off the edge. */}
        <span className="lens-readout" style={{ right: d * 0.88, top: d * 0.9, textAlign: "right" }}>
          <span ref={readRef}>X 0000 · Y 0000</span>
          <br />
          <span style={{ opacity: 0.6 }}>{label}</span>
        </span>
      </div>
    </div>
  );
}
