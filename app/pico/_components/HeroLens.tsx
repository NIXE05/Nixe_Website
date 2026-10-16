"use client";

import { useEffect, useRef, type ReactNode } from "react";

/**
 * The /pico hero's lens: components/schematic/Lens.tsx in roam mode, the
 * same look and mechanics, except that its idle wander PARKS.
 *
 * The shared lens wanders for as long as its stage is on screen and
 * rewrites its readout ten times a second, so a hero nobody is touching
 * costs a style pass every frame, for good (measured on /pico: 180 style
 * recalcs and 30 layouts in 3 s at rest). This one wanders for WANDER_MS
 * after the last sign of life (the page arriving, the hero coming back into
 * view, the tab coming back, the pointer over it, a tap), then comes to
 * rest where it is and schedules nothing more. The lens stays up, put down
 * rather than put away; any input picks it up again, and the wander carries
 * on from where it stopped. While it rests it marks its stage
 * `data-resting`, so whatever else idles there can rest with it (on /pico,
 * the status chip's pulse).
 *
 * Following the pointer reads no layout per frame: the stage's place in the
 * document is measured on entry and on resize, and the scroll does the rest.
 *
 * Same classes as the shared lens (.lens-layer, .lens, .lens-content,
 * .lens-ring, .lens-readout), so globals.css draws it and X-ray lays its
 * drawing over the stage as it does every other lens. /regia has the same
 * variant (its HeroLens): the two are candidates to fold back into Lens.tsx
 * as an option, which is not this route's file to change.
 */

const WANDER_MS = 9000;
/** Room the readout needs beside the lens, px. */
const READ_W = 190;

export function HeroLens({
  children,
  radius = 150,
  wander = { x: [0.15, 0.85], y: [0.25, 0.75] },
  active = true,
  label = "Schematic",
}: {
  children: ReactNode;
  radius?: number;
  wander?: { x: [number, number]; y: [number, number] };
  active?: boolean;
  label?: string;
}) {
  const layerRef = useRef<HTMLDivElement>(null);
  const lensRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const ringRef = useRef<HTMLDivElement>(null);
  const readRef = useRef<HTMLSpanElement>(null);
  const readBoxRef = useRef<HTMLSpanElement>(null);

  const wanderRef = useRef(wander);
  wanderRef.current = wander;

  useEffect(() => {
    const layer = layerRef.current;
    const lens = lensRef.current;
    const content = contentRef.current;
    const ring = ringRef.current;
    const read = readRef.current;
    const readBox = readBoxRef.current;
    const stage = layer?.parentElement;
    if (!layer || !lens || !content || !ring || !read || !readBox || !stage) return;
    if (!active) return;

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
    let x = (w * (wd.x[0] + wd.x[1])) / 2;
    let y = (h * (wd.y[0] + wd.y[1])) / 2;
    let tx = x;
    let ty = y;

    let clientX = -1;
    let clientY = -1;
    let inside = false;
    let lastMove = -1e9;
    let lifeUntil = performance.now() + WANDER_MS;
    let onscreen = true;
    let visible = document.visibilityState === "visible";
    let raf = 0;
    let last = performance.now();
    let readAt = 0;
    // The wander's own clock only runs while it wanders, so a lens picked up
    // again carries on from where it was put down instead of jumping.
    let wanderT = 0;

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
    // The readout hangs off the lens's lower left; near the stage's left edge
    // it swaps to the right, whichever side has the room. Written only when
    // the side changes.
    let side = "";
    const placeReadout = () => {
      const next = x - r >= READ_W || w - (x + r) < READ_W ? "l" : "r";
      if (next === side) return;
      side = next;
      const off = `${Math.round(r * 2 * 0.88)}px`;
      readBox.style.right = next === "l" ? off : "auto";
      readBox.style.left = next === "r" ? off : "auto";
      readBox.style.textAlign = next === "l" ? "right" : "left";
    };

    const frame = (now: number) => {
      raf = 0;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;

      const following = inside && now - lastMove < 2400;
      const wandering = !following && !reduced && now < lifeUntil;
      if (following && clientX >= 0) {
        tx = clientX - (docX - window.scrollX);
        ty = clientY - (docY - window.scrollY);
      } else if (wandering) {
        wanderT += dt;
        const wd = wanderRef.current;
        const u = 0.5 + 0.5 * Math.sin(wanderT * 0.23);
        const v = 0.5 + 0.5 * Math.sin(wanderT * 0.37 + 1.1);
        tx = w * (wd.x[0] + (wd.x[1] - wd.x[0]) * u);
        ty = h * (wd.y[0] + (wd.y[1] - wd.y[0]) * v);
      } else if (!following) {
        // Put down: come to rest where it is.
        tx = x;
        ty = y;
      }

      const k = reduced ? 1 : 1 - Math.exp(-dt * (following ? 13 : 2.2));
      x += (tx - x) * k;
      y += (ty - y) * k;
      write();
      if (now - readAt > 90) {
        readAt = now;
        readout();
        placeReadout();
      }

      const settled = Math.abs(tx - x) + Math.abs(ty - y) < 0.3;
      if (onscreen && visible && (wandering || following || !settled)) raf = requestAnimationFrame(frame);
      else {
        readout();
        // Put down for want of input (not merely scrolled away): the whole
        // stage rests, so anything else idling on it can stop too.
        if (onscreen && visible) stage.dataset.resting = "";
      }
    };
    const kick = (life = false) => {
      if (life) {
        lifeUntil = performance.now() + WANDER_MS;
        delete stage.dataset.resting;
      }
      if (!raf && onscreen && visible) {
        last = performance.now();
        raf = requestAnimationFrame(frame);
      }
    };

    const onEnter = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" && e.pointerType !== "pen") return;
      place();
      inside = true;
      clientX = e.clientX;
      clientY = e.clientY;
      lastMove = performance.now();
      kick(true);
    };
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" && e.pointerType !== "pen") return;
      inside = true;
      clientX = e.clientX;
      clientY = e.clientY;
      lastMove = performance.now();
      kick(true);
    };
    const onLeave = (e: PointerEvent) => {
      // A touch fires pointerleave right after every tap: a tapped lens holds.
      if (e.pointerType === "touch") return;
      inside = false;
      kick(true);
    };
    const onTap = (e: PointerEvent) => {
      if (e.pointerType !== "touch") return;
      place();
      clientX = e.clientX;
      clientY = e.clientY;
      inside = true;
      lastMove = performance.now();
      kick(true);
    };

    const ro = new ResizeObserver(() => {
      sizeContent();
      kick();
    });
    ro.observe(stage);

    const io = new IntersectionObserver(
      ([entry]) => {
        const was = onscreen;
        onscreen = entry.isIntersecting;
        // Coming back into view counts as a sign of life.
        kick(onscreen && !was);
      },
      { rootMargin: "80px" },
    );
    io.observe(stage);

    const onVis = () => {
      visible = document.visibilityState === "visible";
      kick(visible);
    };

    stage.addEventListener("pointerenter", onEnter);
    stage.addEventListener("pointermove", onMove, { passive: true });
    stage.addEventListener("pointerleave", onLeave);
    stage.addEventListener("pointerdown", onTap, { passive: true });
    document.addEventListener("visibilitychange", onVis);

    write();
    readout();
    placeReadout();
    kick(true);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      stage.removeEventListener("pointerenter", onEnter);
      stage.removeEventListener("pointermove", onMove);
      stage.removeEventListener("pointerleave", onLeave);
      stage.removeEventListener("pointerdown", onTap);
      document.removeEventListener("visibilitychange", onVis);
      delete stage.dataset.resting;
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
        <span ref={readBoxRef} className="lens-readout" style={{ right: d * 0.88, top: d * 0.9, textAlign: "right" }}>
          <span ref={readRef}>X 0000 · Y 0000</span>
          <br />
          <span style={{ opacity: 0.6 }}>{label}</span>
        </span>
      </div>
    </div>
  );
}
