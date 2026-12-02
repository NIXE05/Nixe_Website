"use client";

import "./cards.css";
import { useLayoutEffect, useState, type ReactNode, type RefObject } from "react";

import { ROOM_COLOURS, ROOM_LABEL, type Room } from "../hotel";

/**
 * The pieces every drawn Clavis screen shares: the app's window (its light
 * glass pane, the dot-and-word mark and the hotel's name) and its room
 * tiles. Drawn from the app, not captured, so they can move and match the
 * Clavis Hotel; every one is aria-hidden, and the stage reads the night out
 * once in its sr-only list.
 */
/** `floor`: the floor the night happens on (hotel.ts `storyOf`); floor 3 unless the visitor chose one. */
export type CardProps = { active: boolean; reduced: boolean; floor?: number };

export function AppFrame({ title, children, className }: { title: string; children: ReactNode; className?: string }) {
  return (
    <div aria-hidden className={`cd-app ${className ?? ""}`}>
      <div className="cd-top">
        <span className="cd-mark">
          <i />
          Clavis
        </span>
        <span className="cd-hotel">Clavis Hotel</span>
        <span className="cd-title">{title}</span>
      </div>
      <div className="cd-body">{children}</div>
    </div>
  );
}

/** A floor's rooms in their status colours; `mark` pops one tile to draw the eye (it changes no status). */
export function Tiles({ rooms, mark }: { rooms: readonly Room[]; mark?: { number: string; on: boolean } }) {
  return (
    <ol className="cd-tiles">
      {rooms.map((r) => (
        <li key={r.number} style={{ ["--c" as string]: ROOM_COLOURS[r.state] }} data-on={(mark?.on && mark.number === r.number) || undefined}>
          <b>{r.number}</b>
          <span>{ROOM_LABEL[r.state]}</span>
        </li>
      ))}
    </ol>
  );
}

/** Where a control sits inside a screen, as % of it: what the guide's ring and hand need. Measured once per step. */
export function useAnchor(
  container: RefObject<HTMLElement | null>,
  target: RefObject<HTMLElement | null>,
  key: unknown,
): { box: { x: number; y: number; w: number; h: number }; tip: { x: number; y: number } } | null {
  const [anchor, setAnchor] = useState<ReturnType<typeof useAnchor>>(null);
  useLayoutEffect(() => {
    const c = container.current;
    const t = target.current;
    if (!c || !t) return setAnchor(null);
    const cr = c.getBoundingClientRect();
    const tr = t.getBoundingClientRect();
    if (!cr.width || !cr.height) return setAnchor(null);
    const x = ((tr.left - cr.left) / cr.width) * 100;
    const y = ((tr.top - cr.top) / cr.height) * 100;
    const w = (tr.width / cr.width) * 100;
    const h = (tr.height / cr.height) * 100;
    setAnchor({ box: { x, y, w, h }, tip: { x: x + w * 0.62, y: y + h * 0.58 } });
  }, [container, target, key]);
  return anchor;
}
