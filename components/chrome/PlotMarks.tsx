"use client";

import { useEffect, useRef } from "react";

/**
 * Wherever you click, the page plots the point: a registration mark opens out
 * from it and its coordinates print beside it, then both fade. One fixed
 * canvas for the whole site, drawn only while a mark is alive.
 *
 * Fine pointers only, never on form fields, and not at all under reduced
 * motion.
 */

const LIFE = 0.75;

type Mark = { x: number; y: number; t0: number };

export function PlotMarks() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const marks: Mark[] = [];
    let raf = 0;
    let dpr = 1;

    const resize = () => {
      dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(window.innerWidth * dpr);
      canvas.height = Math.round(window.innerHeight * dpr);
      canvas.style.width = `${window.innerWidth}px`;
      canvas.style.height = `${window.innerHeight}px`;
    };

    const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);

    const draw = () => {
      raf = 0;
      const now = performance.now() / 1000;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
      ctx.strokeStyle = "#fff";
      ctx.fillStyle = "#fff";
      ctx.lineWidth = 1;
      ctx.font = '500 9px "JetBrains Mono", ui-monospace, monospace';
      ctx.textBaseline = "middle";

      for (let i = marks.length - 1; i >= 0; i--) {
        const m = marks[i];
        const p = (now - m.t0) / LIFE;
        if (p >= 1) {
          marks.splice(i, 1);
          continue;
        }
        const e = easeOut(p);
        const a = 1 - p;

        // Four ticks opening out, and four shorter diagonals behind them.
        ctx.globalAlpha = a;
        ctx.beginPath();
        for (let k = 0; k < 8; k++) {
          const ang = (k * Math.PI) / 4;
          const long = k % 2 === 0;
          const r1 = (long ? 7 : 9) + 16 * e;
          const r2 = r1 + (long ? 10 : 5) * (1 - 0.4 * e);
          ctx.moveTo(m.x + Math.cos(ang) * r1, m.y + Math.sin(ang) * r1);
          ctx.lineTo(m.x + Math.cos(ang) * r2, m.y + Math.sin(ang) * r2);
        }
        ctx.stroke();

        ctx.globalAlpha = a * 0.7;
        ctx.beginPath();
        ctx.arc(m.x, m.y, 2 + 9 * e, 0, Math.PI * 2);
        ctx.stroke();

        // The coordinates, printed and gone.
        ctx.globalAlpha = Math.min(1, p * 6) * Math.max(0, 1 - Math.max(0, p - 0.45) / 0.55);
        const label = `X ${String(Math.round(m.x)).padStart(4, "0")}  Y ${String(Math.round(m.y)).padStart(4, "0")}`;
        ctx.fillText(label, m.x + 18, m.y - 16);
      }
      ctx.globalAlpha = 1;
      if (marks.length) raf = requestAnimationFrame(draw);
      else canvas.classList.remove("is-live");
    };

    const onDown = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" || e.button !== 0) return;
      const el = e.target as Element | null;
      if (el?.closest("input, textarea, select, [contenteditable='true']")) return;
      marks.push({ x: e.clientX, y: e.clientY, t0: performance.now() / 1000 });
      if (marks.length > 12) marks.shift();
      canvas.classList.add("is-live");
      if (!raf) raf = requestAnimationFrame(draw);
    };

    resize();
    window.addEventListener("resize", resize);
    window.addEventListener("pointerdown", onDown, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointerdown", onDown);
    };
  }, []);

  return <canvas ref={canvasRef} className="plot-marks" aria-hidden />;
}
