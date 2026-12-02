"use client";

import { useCallback, useLayoutEffect, useState } from "react";

/**
 * The clock behind a scripted demo: it runs from 0 to `total` ms while
 * `playing`, then stops. It updates about 30 times a second, which is enough
 * for streaming text and keeps a card from re-rendering every frame. When
 * `playing` turns off it holds where it is (a card fading out must not jump
 * back to its start), and it rewinds when it plays again, before paint, so the
 * held frame never shows. Reduced motion jumps straight to the end state.
 */
export function useScript(total: number, playing: boolean, reduced: boolean): { ms: number; replay: () => void } {
  const [ms, setMs] = useState(0);
  const [run, setRun] = useState(0);

  useLayoutEffect(() => {
    if (!playing) return;
    if (reduced) {
      setMs(total);
      return;
    }
    setMs(0);
    let raf = 0;
    let last = -Infinity;
    const t0 = performance.now();
    const tick = (now: number) => {
      const t = Math.min(total, now - t0);
      if (t - last >= 33 || t >= total) {
        last = t;
        setMs(t);
      }
      if (t < total) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, reduced, total, run]);

  const replay = useCallback(() => setRun((r) => r + 1), []);
  return { ms, replay };
}
