"use client";

import { useScript } from "../assistant/useScript";
import { AppFrame, type CardProps } from "./parts";

/**
 * 00:42, the arrival's room (304), as the night tells it from 2026-11-15: not that the room is theirs (every hotel
 * system tracks occupancy) but the housekeeping work that made it ready, as the app keeps it on the room's record.
 * Cleaned and its checklist ticked on the floor app, inspected and marked ready; then the check-in at the desk made it
 * occupied. The check-in, never the key card: Clavis has no lock integration, and nothing it shows turns on a key card.
 * Invented names, a sample hotel.
 */
const STEPS = [
  { at: "22:31", what: "Cleaning started", who: "Meena, on the floor app" },
  { at: "22:52", what: "Clean", who: "checklist 14 of 14" },
  { at: "23:05", what: "Inspected, marked ready", who: "Ravi, on the floor app" },
  { at: "00:40", what: "Checked in at the desk", who: "occupied" },
];

export function HousekeepingCard({ active, reduced }: CardProps) {
  const { ms } = useScript(2000, active, reduced);
  return (
    <AppFrame title="Room 304 · Housekeeping" className="cd-close">
      <ul className="cd-facts">
        {STEPS.map((s, i) => (
          <li key={s.at} data-on={ms >= 200 + i * 320 || undefined}>
            <b>{s.at}</b> {s.what} · {s.who}
          </li>
        ))}
      </ul>
      <p className="cd-status" data-on={ms >= 1600 || undefined}>
        <span className="cd-dot" />
        Room 304 · Occupied · ready since 23:05
      </p>
    </AppFrame>
  );
}
