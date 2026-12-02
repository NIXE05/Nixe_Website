"use client";

import { FLOORS, floorRead, storyOf } from "../hotel";
import { AppFrame, Tiles } from "./parts";

/**
 * A floor's own board, where the reel's "pick a floor" lands: the floor's
 * read and its rooms as the app's tiles. Choosing a floor puts the night
 * there: its arrival's room is marked, and the board leads on to the front
 * desk, where that guest is checking in.
 */
export function FloorBoard({ n, onContinue }: { n: number; onContinue?: () => void }) {
  const floor = FLOORS[n - 1];
  if (!floor) return null;
  const read = floorRead(n, n);
  return (
    <div className="cd-floor">
      <AppFrame title={`Rooms · Floor ${n}`}>
        <p className="cd-floor-read">{read.lines.join(" · ")}</p>
        <Tiles rooms={floor.rooms} mark={{ number: storyOf(n).arrival, on: true }} />
      </AppFrame>
      {onContinue && (
        <button type="button" className="cd-continue" onClick={onContinue}>
          Follow the night on floor {n} <span aria-hidden>→</span>
        </button>
      )}
    </div>
  );
}
