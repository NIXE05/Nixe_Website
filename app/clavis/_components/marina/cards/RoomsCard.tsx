"use client";

import { useScript } from "../assistant/useScript";
import { FLOORS, storyOf } from "../hotel";
import { AppFrame, Tiles, type CardProps } from "./parts";

/**
 * 00:42, the arrival's room (304, on floor 3): the guest's key card opens the
 * door (the hotel's own locks; Clavis has no lock integration). Clavis already
 * has the room as occupied, since the check-in at 00:40, for housekeeping and
 * for the bill: the board shows it so from the start, and the room's tile only
 * pops as the guest goes in. It never turns on the key card, which would claim
 * the lock told Clavis.
 */
const MARK_AT = 800;

export function RoomsCard({ active, reduced, floor }: CardProps) {
  const { ms } = useScript(1600, active, reduced);
  const on = ms >= MARK_AT;
  const story = storyOf(floor);
  const rooms = FLOORS[story.floor - 1].rooms.map((r) => (r.number === story.arrival ? { ...r, state: "occupied" as const } : r));
  return (
    <AppFrame title={`Rooms · Floor ${story.floor}`} className="cd-rooms">
      <Tiles rooms={rooms} mark={{ number: story.arrival, on }} />
      <p className="cd-status" data-on={on || undefined}>
        <span className="cd-dot" />
        Room {story.arrival} · Occupied · Anna Maria Eriksson · 2 nights
      </p>
    </AppFrame>
  );
}
