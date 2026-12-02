"use client";

import "./model.css";
import { memo, useEffect, useRef } from "react";

import { P } from "../iso";
import { LIFE, crownBox, exteriorBox, lifeAtlas, lifeSrc, moverBox, type Sky, type Way } from "./layout";
import { exteriorWidth } from "./paint";

/**
 * The forecourt's life, over the model outside: cars that pull in under the
 * canopy and leave, guests who walk in and out through the doors, and the
 * trees' crowns in a breeze (the owner's ask: "car parking, people coming in
 * and out, trees breeze"). Nothing here is drawn on the visitor's device:
 * each mover and each crown was cut out of the model's own render, lit for
 * the time of day, and is a small canvas moved by a transform, so it runs on
 * the compositor like every other move of the stage. `live` runs it (the
 * stage says when the model outside is, or is about to be, what is on
 * screen); it also rests whenever the stage itself has been scrolled away.
 */
const VB = exteriorBox();
const pct = (n: number) => `${Math.round(n * 1e4) / 100}%`;
const place = (b: { x: number; y: number; w: number; h: number }) => ({ left: pct((b.x - VB.x) / VB.w), top: pct((b.y - VB.y) / VB.h), width: pct(b.w / VB.w), height: pct(b.h / VB.h) });

/** A mover's way as keyframes: each move is its own box's width and height times these, so it holds at any size of stage. */
function wayFrames(m: (typeof LIFE.movers)[number]): Keyframe[] {
  const box = moverBox(m.kind, m.at);
  const home = P(m.at[0], m.at[1], 0);
  return (m.way as Way).map((k, i, all) => {
    const [x, y] = P(k.at[0], k.at[1], 0);
    const next = all[i + 1];
    // A car slows into its stop and gathers speed out of it; everything else keeps its pace.
    const still = next && next.at[0] === k.at[0] && next.at[1] === k.at[1];
    const before = all[i - 1];
    const wasStill = before && before.at[0] === k.at[0] && before.at[1] === k.at[1];
    const easing = m.kind !== "car" || still ? "linear" : next && all[i + 2] && all[i + 2].at[0] === next.at[0] && all[i + 2].at[1] === next.at[1] ? "cubic-bezier(0.2, 0.6, 0.35, 1)" : wasStill ? "cubic-bezier(0.5, 0, 0.8, 0.5)" : "linear";
    return { offset: k.t, opacity: k.gone ? 0 : 1, transform: `translate(${pct((x - home[0]) / box.w)}, ${pct((y - home[1]) / box.h)})`, easing };
  });
}

type Cut = { canvas: HTMLCanvasElement; box: { x: number; y: number; w: number; h: number } };
const ATLAS = { life: lifeAtlas("life"), leaf: lifeAtlas("leaf") };

/**
 * A part's cut-outs, each drawn on its own small canvas at the size the
 * model's picture is on this screen (`width`). They come side by side in one
 * small picture (layout.ts `lifeAtlas` says why), which is decoded from its
 * bytes, off the main thread where the browser can, and let go once it is
 * cut. A piece is drawn from exactly where its box lies in the exterior's
 * pixels, so it lands on the model's own picture to the pixel.
 */
async function cutOut(sky: Sky, part: "life" | "leaf", width: number | undefined, cuts: Cut[], wanted: () => boolean) {
  try {
    if (!("createImageBitmap" in window)) return;
    const r = await fetch(lifeSrc(sky, part));
    if (!r.ok) return;
    const sheet = await createImageBitmap(await r.blob());
    const atlas = ATLAS[part];
    const k = atlas.scale;
    const full = Math.round(VB.w * k);
    const out = (width && width < full ? width : full) / VB.w;
    for (const [i, { canvas, box: b }] of cuts.entries()) {
      if (!wanted()) break;
      const a = atlas.cuts[i];
      canvas.width = Math.max(1, Math.round(b.w * out));
      canvas.height = Math.max(1, Math.round(b.h * out));
      canvas.getContext("2d")?.drawImage(sheet, a.ax + (b.x - VB.x) * k - a.sx, a.ay + (b.y - VB.y) * k - a.sy, b.w * k, b.h * k, 0, 0, canvas.width, canvas.height);
    }
    sheet.close();
  } catch {
    /* no forecourt, then: the model stands as its picture has it */
  }
}

export const Life = memo(function Life({ sky, live, drawn = true }: { sky: Sky; live: boolean; drawn?: boolean }) {
  const root = useRef<HTMLDivElement>(null);
  const running = useRef<Animation[]>([]);
  /** Asked to run, and on the screen: it moves only while both hold. */
  const want = useRef({ live, seen: true });
  const apply = () => {
    for (const a of running.current) if (want.current.live && want.current.seen) a.play();
    else a.pause();
  };

  // The box the movers stand in is the model's own drawing, set on the stage as its canvas is ("meet").
  useEffect(() => {
    const el = root.current;
    const box = el?.firstElementChild as HTMLElement | null;
    if (!el || !box) return;
    const ro = new ResizeObserver(() => {
      const [W, H] = [el.clientWidth, el.clientHeight];
      const k = Math.min(W / VB.w, H / VB.h);
      Object.assign(box.style, { left: `${(W - VB.w * k) / 2}px`, top: `${(H - VB.h * k) / 2}px`, width: `${VB.w * k}px`, height: `${VB.h * k}px` });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Each small picture is cut from its sheet once, for this time of day; not before `drawn` (the dawn's are not
  // asked for until the night is nearly over).
  useEffect(() => {
    const el = root.current;
    if (!el || !drawn) return;
    let on = true;
    const w = exteriorWidth();
    const wanted = () => on;
    const movers = [...el.querySelectorAll<HTMLCanvasElement>("canvas[data-mover]")].map((canvas, i) => ({ canvas, box: moverBox(LIFE.movers[i].kind, LIFE.movers[i].at) }));
    const crowns = [...el.querySelectorAll<HTMLCanvasElement>("canvas[data-crown]")].map((canvas, i) => ({ canvas, box: crownBox(LIFE.trees[i]) }));
    void Promise.all([cutOut(sky, "life", w, movers, wanted), cutOut(sky, "leaf", w, crowns, wanted)]).then(() => on && (el.dataset.ready = ""));
    return () => {
      on = false;
    };
  }, [sky, drawn]);

  // The moves are made once and only paused and resumed: a paused animation costs nothing.
  useEffect(() => {
    const el = root.current;
    if (!el || !("animate" in el)) return;
    const list: Animation[] = [];
    el.querySelectorAll<HTMLCanvasElement>("canvas[data-mover]").forEach((c, i) => {
      const m = LIFE.movers[i];
      list.push(c.animate(wayFrames(m), { duration: m.seconds * 1000, delay: m.delay * 1000, iterations: Infinity }));
    });
    el.querySelectorAll<HTMLCanvasElement>("canvas[data-crown]").forEach((c, i) => {
      // A breeze: each crown leans a little about the top of its trunk, in its own time.
      const lean = 1.6 + (i % 3) * 0.5;
      list.push(
        c.animate([{ transform: `rotate(${-lean}deg) skewX(${-lean * 0.6}deg)` }, { transform: `rotate(${lean}deg) skewX(${lean * 0.6}deg)` }], {
          duration: 2600 + ((i * 370) % 1400),
          delay: -i * 600,
          iterations: Infinity,
          direction: "alternate",
          easing: "ease-in-out",
        }),
      );
    });
    for (const a of list) a.pause();
    running.current = list;
    return () => list.forEach((a) => a.cancel());
  }, []);
  useEffect(() => {
    want.current.live = live;
    apply();
  }, [live]);
  // The page goes on below the stage: once that is what the visitor is reading, nothing here is left running.
  useEffect(() => {
    const el = root.current;
    if (!el || !("IntersectionObserver" in window)) return;
    const io = new IntersectionObserver(([e]) => {
      want.current.seen = e.isIntersecting;
      apply();
    });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <div ref={root} aria-hidden className="mx-life mx-fit">
      <div className="mx-life-box">
        {LIFE.movers.map((m) => (
          <canvas key={m.id} data-mover={m.id} className="mx-sprite" style={{ ...place(moverBox(m.kind, m.at)), opacity: 0 }} />
        ))}
        {LIFE.trees.map((t, i) => {
          const b = crownBox(t);
          return <canvas key={i} data-crown={i} className="mx-sprite" style={{ ...place(b), transformOrigin: `${pct(b.pivot[0])} ${pct(b.pivot[1])}` }} />;
        })}
      </div>
    </div>
  );
});
