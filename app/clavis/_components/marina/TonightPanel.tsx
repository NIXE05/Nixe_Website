"use client";

import "./panel.css";
import { FLOORS, FLOOR_COUNT, ROOM_COLOURS, ROOM_LABEL, floorRead, occupancyLine, tonight } from "./hotel";

/**
 * The glass panel beside the tower (a sheet along the bottom on phones): the
 * reel's "Choose your floor", made Clavis's. With no floor picked it is
 * tonight's read of the whole hotel, in the app's own phrasing; with one
 * picked, that floor's read and its rooms as the app's room tiles, and Enter:
 * the floor entered is the floor the night then happens on.
 * The slider is the keyboard's and the thumb's way to a floor, as in the reel.
 */
const NIGHT = tonight("night");
const ROOF = FLOOR_COUNT + 1;

function name(n: number): string {
  if (n === 0) return "Lobby";
  if (n === ROOF) return "Sky bar";
  return `Floor ${n}`;
}

export function TonightPanel({
  picked,
  story,
  onPick,
  onEnter,
  shown,
}: {
  picked: number | null;
  /** The floor the night happens on: entering another floor moves it there. */
  story: number;
  onPick: (n: number | null) => void;
  onEnter: (n: number) => void;
  shown: boolean;
}) {
  const read = picked === null ? null : floorRead(picked, story);
  const floor = picked !== null && picked >= 1 && picked <= FLOOR_COUNT ? FLOORS[picked - 1] : null;
  const target = picked ?? 0;
  const enterable = target <= FLOOR_COUNT;

  return (
    <section className="mr-panel" aria-label="Tonight at Clavis Hotel" data-shown={shown || undefined} inert={!shown || undefined}>
      <p className="mr-panel-kicker">{read ? name(target) : "Tonight at Clavis Hotel"}</p>
      <div aria-live="polite">
        <h2 className="mr-panel-title">{read ? read.title : occupancyLine(NIGHT)}</h2>
        <ul className="mr-panel-lines">
          {(read ? read.lines : [`${NIGHT.arrivalsLeft} arrival still to check in, for floor ${story}`, `${NIGHT.toClean} rooms to clean`, `${NIGHT.requestsOpen} request open`]).map((l) => (
            <li key={l}>{l}</li>
          ))}
        </ul>
        {floor && (
          <ol className="mr-tiles" aria-label={`Rooms on floor ${floor.n}`}>
            {floor.rooms.map((r) => (
              <li key={r.number} style={{ ["--c" as string]: ROOM_COLOURS[r.state] }} title={`${r.number} · ${ROOM_LABEL[r.state]}`}>
                <b>{r.number}</b>
                <span>{ROOM_LABEL[r.state]}</span>
              </li>
            ))}
          </ol>
        )}
        {target === ROOF && <p className="mr-panel-note">The sky bar has closed for the night.</p>}
      </div>

      <label className="mr-slider">
        <span className="mr-slider-label">Floor</span>
        <input
          type="range"
          min={0}
          max={ROOF}
          step={1}
          value={target}
          aria-valuetext={name(target)}
          onChange={(e) => onPick(Number(e.target.value))}
        />
        <span className="mr-slider-value">{name(target)}</span>
      </label>

      <button type="button" className="mr-enter" disabled={!enterable} onClick={() => onEnter(target)}>
        {target === 0 ? "Enter the lobby" : `Enter ${name(target).toLowerCase()}`} <span aria-hidden>→</span>
      </button>
      <p className="mr-panel-hint">
        <span className="mr-hint-fine">Enter a floor and the night happens there. Or scroll.</span>
        <span className="mr-hint-touch">Enter a floor and the night happens there. Or scroll.</span>
      </p>
    </section>
  );
}
