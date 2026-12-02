"use client";

import "./model.css";
import { memo, useEffect, useRef, useState, type PointerEvent } from "react";

import { FLOORS, ROOM_COLOURS } from "../hotel";
import { box, pts, type Face } from "../iso";
import { PODIUM, TOWER, exteriorBox, exteriorImage, floorBandFaces, modelSrc, windowPanes, type Sky } from "./layout";
import { exteriorPicture, floorPictures, monoFamily, paintExterior, paintPane, type ExteriorPart, type Picture } from "./paint";

/**
 * Clavis Hotel from outside: a white architectural model on its plinth, lit
 * for the time of day (by night a room is lit when hotel.ts has it occupied;
 * `asleep` are the lit rooms whose guests have turned the light off). The model
 * is a picture, rendered ahead of time from scene.ts by tools/clavis-model on
 * this drawing's viewBox, and painted on a canvas (paint.ts says why). What
 * the page adds is drawn over it: the picked floor's windows in Clavis's
 * room colours.
 *
 * A dive opens a floor (`open`): "top" is everything above that floor's
 * sill, which lifts off like the lid of a model, and "base" is the rest,
 * with the open floor itself seated in the tower where the lid was
 * (`checkedIn`: the story's floor as it is after the arrival has checked in).
 */
export type Variant = Sky;
/** A window on the model: its floor and the room behind it. */
export const paneKey = (floor: number, room: number) => `${floor}-${room}`;

const VB = exteriorBox();
export const EXTERIOR_VIEWBOX = `${VB.x} ${VB.y} ${VB.w} ${VB.h}`;

export const Exterior = memo(function Exterior({
  variant,
  part = "all",
  open = null,
  checkedIn = false,
  picked = null,
  story = null,
  asleep,
}: {
  variant: Variant;
  part?: ExteriorPart;
  /** The floor a dive opens (0 the ground floor), or null with the building whole. */
  open?: number | null;
  checkedIn?: boolean;
  picked?: number | null;
  /** The floor the night happens on: its band is drawn in amber while no other floor is pointed at. */
  story?: number | null;
  /** Lit rooms gone dark (`paneKey`): the picture has them lit, and the canvas repaints each as the same room unlit. */
  asleep?: readonly string[];
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [painted, setPainted] = useState(false);
  const whole = useRef<Picture | null>(null);
  /** The rooms painted dark on this canvas, and the latest asked for. */
  const dark = useRef<Set<string>>(new Set());
  const wanted = useRef(asleep);
  wanted.current = asleep;
  /** Bring this canvas's dark windows into line with those asked for: only the windows that changed are painted. */
  const dim = () => {
    const canvas = ref.current;
    const pic = whole.current;
    if (!canvas || !pic || part === "top" && open === null) return;
    const cutNow = open !== null && part !== "all";
    const here = (n: number) => (!cutNow ? part !== "top" : part === "top" ? n >= open : n < open);
    const want = new Set((wanted.current ?? []).filter((k) => here(Number(k.split("-")[0]))));
    for (const k of new Set([...dark.current, ...want])) {
      if (dark.current.has(k) === want.has(k)) continue;
      const [n, room] = k.split("-").map(Number);
      // The nearest floor where this room stands empty lends its unlit window.
      const empty = FLOORS.filter((f) => f.rooms[room - 1].state !== "occupied").sort((a, b) => Math.abs(a.n - n) - Math.abs(b.n - n))[0];
      if (want.has(k) && !empty) continue;
      paintPane(canvas, pic, n, room, want.has(k) ? empty.n : null);
    }
    dark.current = want;
  };
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    let live = true;
    // The lid waits for the open floor's picture as the base does, so the two are repainted in the same frame.
    const seat = open !== null && part !== "all" ? floorPictures(open) : null;
    void Promise.all([exteriorPicture(variant), seat, document.fonts?.ready]).then(([pic, floor]) => {
      if (!live || !pic) return;
      paintExterior(canvas, pic, part, open, part === "base" && floor?.[0] ? { floor: floor[0], folk: floor[1], checkedIn, family: monoFamily(canvas) } : null);
      whole.current = pic;
      dark.current = new Set();
      dim();
      setPainted(true);
    });
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [variant, part, open, checkedIn]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(dim, [asleep]);

  const cut = open !== null && part !== "all";
  // A floor's windows stand above its sill: once it is open they belong to the part that lifts.
  const mine = (n: number) => (!cut ? part !== "top" : part === "top" ? n >= open : n < open);
  return (
    <>
      {/* Until the canvas is painted (and with no script at all) the picture itself stands in. The server cannot
          know the visitor's time of day, so its stand-in is the night's. Where the hub shows another, model.css
          takes it out of the page, and being lazy it is then never fetched (most visits are by day). */}
      {part !== "top" && !painted && (
        // eslint-disable-next-line @next/next/no-img-element -- a stand-in for the canvas, on the same fit
        <img aria-hidden alt="" className="mx-img mx-fit mx-stand-in" src={modelSrc(exteriorImage(variant))} loading="lazy" decoding="async" draggable={false} suppressHydrationWarning />
      )}
      <canvas ref={ref} aria-hidden className="mx-img mx-fit" />
      {picked !== null && picked >= 1 && picked <= TOWER.floors && mine(picked) && (
        <svg aria-hidden className="mx-svg mx-fit" viewBox={EXTERIOR_VIEWBOX} preserveAspectRatio="xMidYMid meet">
          {windowPanes(picked).map(({ room, face }, i) => (
            <polygon key={i} points={pts(face)} fill={room === 0 ? "#fff1d6" : ROOM_COLOURS[FLOORS[picked - 1].rooms[room - 1].state]} fillOpacity={0.88} />
          ))}
          {floorBandFaces(picked).map((f, i) => (
            <polygon key={`b${i}`} points={pts(f)} className="mx-band" />
          ))}
        </svg>
      )}
      {story !== null && picked === null && mine(story) && (
        <svg aria-hidden className="mx-svg mx-fit" viewBox={EXTERIOR_VIEWBOX} preserveAspectRatio="xMidYMid meet">
          {floorBandFaces(story).map((f, i) => (
            <polygon key={i} points={pts(f)} className="mx-band mx-band-story" />
          ))}
        </svg>
      )}
    </>
  );
});

/**
 * The pointer's targets: one band per guest floor, and the podium (0). A
 * mouse picks by pointing; a tap reports itself with its pointer type, so the
 * stage can pick on a first tap and enter on a second. A click never follows
 * a scroll gesture, so a swipe across the model only scrolls the page.
 */
export function ExteriorHits({ onPick, onTap }: { onPick: (n: number | null) => void; onTap: (n: number, pointer: string) => void }) {
  const podium = box(PODIUM.x, PODIUM.y, 0, PODIUM.w, PODIUM.d, PODIUM.h);
  const pointer = useRef("mouse");
  // A floor is picked once the pointer has rested on it a moment: on its way across the tower to the panel it
  // crosses other floors, and those must not take the pick.
  const resting = useRef(0);
  useEffect(() => () => window.clearTimeout(resting.current), []);
  const point = (n: number) => {
    window.clearTimeout(resting.current);
    resting.current = window.setTimeout(() => onPick(n), 70);
  };
  const target = (n: number, f: Face, key: string) => (
    <polygon key={key} points={pts(f)} data-floor={n} onPointerEnter={(e) => e.pointerType === "mouse" && point(n)} onClick={() => onTap(n, pointer.current)} />
  );
  // Moving onto the panel to press its Enter keeps the floor that was pointed at.
  const leave = (e: PointerEvent<SVGSVGElement>) => {
    if (e.pointerType !== "mouse") return;
    window.clearTimeout(resting.current);
    if (!(e.relatedTarget instanceof Element && e.relatedTarget.closest(".mr-panel"))) onPick(null);
  };
  return (
    <svg
      aria-hidden
      className="mx-svg mx-fit mx-hits"
      viewBox={EXTERIOR_VIEWBOX}
      preserveAspectRatio="xMidYMid meet"
      onPointerDown={(e) => (pointer.current = e.pointerType)}
      onPointerLeave={leave}
    >
      {[podium.left, podium.right].map((f, i) => target(0, f, `p${i}`))}
      {Array.from({ length: TOWER.floors }, (_, k) => k + 1).map((n) => floorBandFaces(n).map((f, i) => target(n, f, `${n}-${i}`)))}
    </svg>
  );
}
