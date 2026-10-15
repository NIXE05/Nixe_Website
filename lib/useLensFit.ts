"use client";

import { useEffect, useState, type RefObject } from "react";

type Wander = { x: [number, number]; y: [number, number] };
export type LensFit = { wander: Wander; radius: number };

const DEFAULT_FIT: LensFit = { wander: { x: [0.62, 0.88], y: [0.3, 0.7] }, radius: 150 };

/**
 * Fits a roaming lens to the one thing on its stage it is there to look
 * through: the idle wander stays over `target` (inset, so the lens centre
 * never drifts off it), optionally running `below` px past its bottom edge,
 * and the radius steps down on narrow screens.
 *
 * Measured on mount, again when `active` flips (the hero's entrance has
 * settled by then), and whenever the stage resizes.
 */
export function useLensFit(
  stageRef: RefObject<HTMLElement | null>,
  targetRef: RefObject<HTMLElement | null>,
  active: boolean,
  { inset = 0.22, below = 0 }: { inset?: number; below?: number } = {},
): LensFit {
  const [fit, setFit] = useState<LensFit>(DEFAULT_FIT);

  useEffect(() => {
    const stage = stageRef.current;
    const target = targetRef.current;
    if (!stage || !target) return;

    const round = (v: number) => Math.round(Math.min(1, Math.max(0, v)) * 1000) / 1000;
    const measure = () => {
      const s = stage.getBoundingClientRect();
      const t = target.getBoundingClientRect();
      if (!s.width || !s.height || !t.width) return;
      const left = t.left - s.left;
      const top = t.top - s.top;
      const ix = t.width * inset;
      const iy = t.height * inset;
      const next: LensFit = {
        wander: {
          x: [round((left + ix) / s.width), round((left + t.width - ix) / s.width)],
          y: [round((top + iy) / s.height), round((top + t.height - iy + below) / s.height)],
        },
        radius: window.innerWidth < 640 ? 108 : window.innerWidth < 1024 ? 132 : 150,
      };
      setFit((prev) => (JSON.stringify(prev) === JSON.stringify(next) ? prev : next));
    };

    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(stage);
    return () => ro.disconnect();
  }, [active, stageRef, targetRef, inset, below]);

  return fit;
}
