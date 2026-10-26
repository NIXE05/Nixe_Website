"use client";

import { useEffect, useRef } from "react";

/**
 * The drafting cursor. A dot that is exactly where the pointer is, and a
 * reticle that follows it with a short lag. Over anything you can act on, the
 * reticle lets go of the pointer and MEASURES the target instead: four corner
 * brackets snap to its box with a W × H readout beneath, the way a CAD tool
 * highlights the thing under the pick.
 *
 * `data-cursor="View"` (any label) swaps the brackets for a label chip.
 * Form fields get the native caret and the custom cursor stands aside.
 *
 * Fine pointers only. Mounted once in the root layout. White through
 * `mix-blend-mode: difference`, so it reads on paper and on ink alike. The
 * frame loop sleeps whenever everything has settled.
 */

const INTERACTIVE =
  'a[href], button, [role="button"], [role="tab"], label[for], summary, [data-cursor]';
const FIELD = 'input:not([type="submit"]):not([type="button"]):not([type="checkbox"]):not([type="radio"]), textarea, select, [contenteditable="true"]';
/** Targets bigger than this get measured without the box snapping to them. */
const PAD = 6;

export function Cursor() {
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;

    const html = document.documentElement;
    html.classList.add("has-cursor");

    const dot = root.querySelector<HTMLElement>(".cur-dot")!;
    const ring = root.querySelector<HTMLElement>(".cur-ring")!;
    const label = root.querySelector<HTMLElement>(".cur-label")!;
    const dims = root.querySelector<HTMLElement>(".cur-dims")!;
    const corners = Array.from(root.querySelectorAll<HTMLElement>(".cur-corner"));

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const k = reduced ? 1 : 0.22;

    let px = -100;
    let py = -100;
    let rx = px;
    let ry = py;
    // Box corners: current and target, [l, t, r, b].
    const box = [0, 0, 0, 0];
    const boxT = [0, 0, 0, 0];
    let target: Element | null = null;
    let mode: "free" | "boxed" | "labelled" | "hidden" = "free";
    let raf = 0;
    let lastDims = "";
    // Over a Work card's image the label chip is pushed out past the loupe (data-lens-r on the well), or it
    // sits inside the lens and covers the drawing it is showing. 0.72r puts its corner on the rim at 45°.
    let labelOff = 0;

    const setMode = (m: typeof mode) => {
      if (m === mode) return;
      mode = m;
      root.classList.toggle("is-boxed", m === "boxed");
      root.classList.toggle("is-labelled", m === "labelled");
      root.classList.toggle("is-hidden", m === "hidden");
    };

    const measure = () => {
      if (!target) return;
      const r = target.getBoundingClientRect();
      boxT[0] = r.left - PAD;
      boxT[1] = r.top - PAD;
      boxT[2] = r.right + PAD;
      boxT[3] = r.bottom + PAD;
      const d = `${Math.round(r.width)} × ${Math.round(r.height)}`;
      if (d !== lastDims) {
        dims.textContent = d;
        lastDims = d;
      }
    };

    const frame = () => {
      raf = 0;
      dot.style.transform = `translate3d(${px}px, ${py}px, 0)`;

      rx += (px - rx) * k;
      ry += (py - ry) * k;
      ring.style.transform = `translate3d(${rx}px, ${ry}px, 0)`;
      label.style.transform = `translate3d(${rx + 16 + labelOff}px, ${ry + 14 + labelOff}px, 0)`;

      let moving = Math.abs(px - rx) + Math.abs(py - ry) > 0.2;

      if (mode === "boxed") {
        // Targets inside moving things (a lifted Work card, the Shipped
        // carousel) move under a still pointer, so re-measure every frame
        // while boxed.
        measure();
        for (let i = 0; i < 4; i++) {
          const d = boxT[i] - box[i];
          box[i] += d * (reduced ? 1 : 0.3);
          if (Math.abs(d) > 0.2) moving = true;
        }
        const [l, t, r, b] = box;
        corners[0].style.transform = `translate3d(${l}px, ${t}px, 0)`;
        corners[1].style.transform = `translate3d(${r}px, ${t}px, 0)`;
        corners[2].style.transform = `translate3d(${l}px, ${b}px, 0)`;
        corners[3].style.transform = `translate3d(${r}px, ${b}px, 0)`;
        dims.style.transform = `translate3d(${l}px, ${b + 8}px, 0)`;
        // Keep the box alive while the target is still on screen.
        moving = true;
      }

      if (moving) raf = requestAnimationFrame(frame);
    };
    const kick = () => {
      if (!raf) raf = requestAnimationFrame(frame);
    };

    const resolve = (el: Element | null) => {
      // Difference-blended white inverts navy into a pale yellow, so over the
      // night plates (and the cold-open film) the cursor drops the blend and
      // glows pearl instead, like the rest of the luminous drawing.
      root.classList.toggle("is-night", !!el?.closest('[data-tone="night"], .cold-open'));
      if (!el) {
        target = null;
        setMode("free");
        return;
      }
      if (el.closest(FIELD)) {
        target = null;
        setMode("hidden");
        return;
      }
      const hit = el.closest(INTERACTIVE);
      if (!hit) {
        target = null;
        setMode("free");
        return;
      }
      const text = hit.getAttribute("data-cursor");
      labelOff = 0;
      if (text) {
        target = null;
        labelOff = Number(el.closest("[data-lens-r]")?.getAttribute("data-lens-r") ?? 0) * 0.72;
        label.textContent = text;
        setMode("labelled");
        return;
      }
      if (hit !== target) {
        const first = target === null;
        target = hit;
        measure();
        if (first || mode !== "boxed") {
          // Spring out from the reticle rather than from the last box.
          box[0] = rx - 15;
          box[1] = ry - 15;
          box[2] = rx + 15;
          box[3] = ry + 15;
        }
      }
      setMode("boxed");
    };

    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" && e.pointerType !== "pen") return;
      px = e.clientX;
      py = e.clientY;
      root.classList.remove("is-away");
      resolve(e.target as Element);
      kick();
    };
    const onDown = () => {
      dot.style.opacity = "0.45";
    };
    const onUp = () => {
      dot.style.opacity = "";
    };
    const onLeave = () => {
      // The container is display:contents, so hide the parts, not the box.
      root.classList.add("is-away");
    };
    const onScroll = () => {
      // The element under a still pointer changes as the page scrolls.
      if (px < 0) return;
      resolve(document.elementFromPoint(px, py));
      kick();
    };

    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerdown", onDown, { passive: true });
    window.addEventListener("pointerup", onUp, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true });
    document.documentElement.addEventListener("mouseleave", onLeave);

    return () => {
      cancelAnimationFrame(raf);
      html.classList.remove("has-cursor");
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("scroll", onScroll);
      document.documentElement.removeEventListener("mouseleave", onLeave);
    };
  }, []);

  return (
    <div ref={rootRef} className="cur" aria-hidden>
      <svg className="cur-ring" viewBox="0 0 30 30" fill="none">
        <circle cx="15" cy="15" r="11" stroke="currentColor" strokeWidth="1" />
        <path
          d="M15 0V6M15 24V30M0 15H6M24 15H30"
          stroke="currentColor"
          strokeWidth="1"
        />
      </svg>
      <div className="cur-corner tl" />
      <div className="cur-corner tr" />
      <div className="cur-corner bl" />
      <div className="cur-corner br" />
      <div className="cur-dims" />
      <div className="cur-label" />
      <div className="cur-dot" />
    </div>
  );
}
