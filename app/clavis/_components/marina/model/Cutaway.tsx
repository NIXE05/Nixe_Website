"use client";

import "./model.css";
import { memo, useEffect, useRef } from "react";

import { floorBox } from "./layout";
import { floorPictures, monoFamily, paintFloor } from "./paint";

/**
 * One floor of the model with everything above it lifted off, as its own
 * layer filling the stage: the ground floor (n = 0), or a guest floor (1–20).
 * `checkedIn`: the floor the night happens on, after its arrival has checked
 * in.
 *
 * The floor is a picture, rendered ahead of time from scene.ts by
 * tools/clavis-model on this drawing's viewBox; paint.ts lays what Clavis
 * knows under and over it (the rooms' states, the room numbers, the people
 * of the night) on one canvas, once. A phone takes the small picture: it
 * shows the floor at about 18 px a metre, and the small one has 28.
 */
export function cutawayViewBox(n: number): string {
  const b = floorBox(n);
  return `${b.x} ${b.y} ${b.w} ${b.h}`;
}

export const Cutaway = memo(function Cutaway({ n, checkedIn = false }: { n: number; checkedIn?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    let live = true;
    void Promise.all([floorPictures(n), document.fonts?.ready]).then(([[floor, folk]]) => {
      const ctx = live && floor ? canvas.getContext("2d") : null;
      if (!ctx || !floor) return;
      const b = floorBox(n);
      canvas.width = floor.width;
      canvas.height = floor.height;
      const k = canvas.width / b.w;
      ctx.setTransform(k, 0, 0, k, -b.x * k, -b.y * k);
      paintFloor(ctx, n, checkedIn, floor, folk, monoFamily(canvas));
    });
    return () => {
      live = false;
    };
  }, [n, checkedIn]);
  return <canvas ref={ref} aria-hidden className="mx-img" />;
});
