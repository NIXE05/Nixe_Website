/**
 * Clavis Hotel, as Clavis would hold it at 00:40 on the night the page
 * tells. Illustrative: the hotel is invented, but the numbers add up, because
 * one table feeds the tower's lit floors, the Tonight panel, every floor's
 * board, the night audit and the owner's morning brief.
 *
 * Twenty guest floors of eight rooms (N01–N08) over the lobby, with the sky
 * bar on the roof. The night's story happens on the floor the visitor chooses
 * (`storyOf`), floor 3 if they only scroll: its arrival is checked in at
 * 00:40 to a room that is ready there (304), and a guest already in on that
 * floor asks for towels at 00:57 (307).
 *
 * Room colours are the app's live paint table (packages/shared/src/
 * housekeeping.ts on develop), not its older design doc.
 *
 * Pure: no runtime imports, so `node --test` loads it as it is.
 */

export type RoomState = "ready" | "clean" | "occupied" | "dirty" | "cleaning" | "blocked";

export const ROOM_COLOURS: Record<RoomState, string> = {
  ready: "#059669",
  clean: "#34D399",
  occupied: "#3B82F6",
  dirty: "#F43F5E",
  cleaning: "#FBBF24",
  blocked: "#94A3B8",
};

export const ROOM_LABEL: Record<RoomState, string> = {
  ready: "Ready",
  clean: "Clean",
  occupied: "Occupied",
  dirty: "Dirty",
  cleaning: "Cleaning",
  blocked: "Blocked",
};

export type Room = { number: string; state: RoomState };
export type Floor = { n: number; label: string; rooms: Room[]; event?: string };
export type FloorRead = { title: string; lines: string[]; counts: Partial<Record<RoomState, number>> };

export const FLOOR_COUNT = 20;
export const ROOMS_PER_FLOOR = 8;
export const GROUND = { label: "Lobby · Front desk" } as const;
export const ROOF = { label: "Sky bar" } as const;

/* One letter per room, N01 → N08: O occupied, R ready, K clean, D dirty, C
   cleaning. Hand-set so the hotel totals 118 occupied, 27 ready, 4 clean,
   9 dirty and 2 cleaning, no two floors look alike, and every floor has a
   room ready for the night's arrival. */
const PLAN: Record<number, string> = {
  1: "OOROOORO",
  2: "OROODOOO",
  3: "OOORODOO", // 304 ready for its arrival, 306 dirty
  4: "ROOOOOOO",
  5: "OOROOOOR",
  6: "OROOOOOO",
  7: "OODOCKDR", // 705 cleaning now
  8: "OOOROORO",
  9: "OODOOROO",
  10: "OOOOOOOR",
  11: "OOOROROO",
  12: "ODOOCKRO", // 1204 has asked for a late check-out
  13: "OOOOOROO",
  14: "OOROOODO",
  15: "OOROOOOO",
  16: "ORKDOKOR", // 1602 ready for an early arrival
  17: "OOOROOOO",
  18: "OOOOROOR",
  19: "DOOOROOO",
  20: "OOROROOO",
};

const LETTER: Record<string, RoomState> = { O: "occupied", R: "ready", K: "clean", D: "dirty", C: "cleaning", B: "blocked" };

const EVENTS: Record<number, string> = {
  7: "705 · being cleaned now",
  12: "1204 · late check-out asked",
  16: "1602 · ready for an early arrival",
  18: "1806 · extra bed delivered",
};

export const FLOORS: readonly Floor[] = Array.from({ length: FLOOR_COUNT }, (_, i) => {
  const n = i + 1;
  const rooms = [...PLAN[n]].map((c, j): Room => ({ number: `${n}0${j + 1}`, state: LETTER[c] }));
  return EVENTS[n] ? { n, label: `Floor ${n}`, rooms, event: EVENTS[n] } : { n, label: `Floor ${n}`, rooms };
});

/** The floor the night happens on when the visitor has not chosen one. */
export const STORY_FLOOR = 3;
/** The night on one floor: which room the arrival is given (`arrivalRoom` is its place on the floor, 1–8), and which asks for towels. */
export type Story = { floor: number; arrival: string; request: string; arrivalRoom: number; requestRoom: number };

/**
 * The night as it happens on a floor. The arrival takes the floor's last
 * ready room (a lower one may be kept for someone: 1602 is). The request
 * comes from N07 where it is occupied, as on floor 3, or else from the
 * floor's first occupied room.
 */
export function storyOf(floor: number = STORY_FLOOR): Story {
  // Anything that is not a guest floor (the lobby, the roof) leaves the night where it is told by default.
  const f = FLOORS[floor - 1] ?? FLOORS[STORY_FLOOR - 1];
  const arrivalRoom = f.rooms.map((r) => r.state).lastIndexOf("ready") + 1;
  const requestRoom = f.rooms[6].state === "occupied" ? 7 : f.rooms.findIndex((r) => r.state === "occupied") + 1;
  return { floor: f.n, arrival: f.rooms[arrivalRoom - 1].number, request: f.rooms[requestRoom - 1].number, arrivalRoom, requestRoom };
}

const all = () => FLOORS.flatMap((f) => f.rooms);
const countOf = (rooms: readonly Room[], s: RoomState) => rooms.filter((r) => r.state === s).length;

export type Tonight = {
  rooms: number;
  occupied: number;
  sellable: number;
  pct: number;
  toClean: number;
  requestsOpen: number;
  arrivalsLeft: number;
};

/** The whole hotel at 00:40 ("night"), or at 06:30 once the arrival is in and the towels have gone up ("morning"). */
export function tonight(at: "night" | "morning"): Tonight {
  const rooms = all();
  const sellable = rooms.length - countOf(rooms, "blocked");
  const occupied = countOf(rooms, "occupied") + (at === "morning" ? 1 : 0);
  return {
    rooms: rooms.length,
    occupied,
    sellable,
    pct: Math.round((occupied / sellable) * 100),
    toClean: countOf(rooms, "dirty"),
    requestsOpen: at === "night" ? 1 : 0,
    arrivalsLeft: at === "night" ? 1 : 0,
  };
}

/** The app's own dashboard line: "{occupied} of {sellable} rooms occupied right now · {pct}%". */
export function occupancyLine(t: Pick<Tonight, "occupied" | "sellable" | "pct">): string {
  return `${t.occupied} of ${t.sellable} rooms occupied right now · ${t.pct}%`;
}

/** What the Tonight panel says about one floor (0 is the lobby, 21 the roof); `story` is the floor the night happens on. */
export function floorRead(n: number, story: number = STORY_FLOOR): FloorRead {
  if (n === 0) return { title: GROUND.label, lines: ["1 arrival still to check in", "The night audit runs at 2 am"], counts: {} };
  if (n === FLOOR_COUNT + 1) return { title: ROOF.label, lines: ["Last orders went at 00:30", "3 tabs charged to rooms"], counts: {} };
  const floor = FLOORS[n - 1];
  const counts: Partial<Record<RoomState, number>> = {};
  for (const r of floor.rooms) counts[r.state] = (counts[r.state] ?? 0) + 1;
  const lines = [`${counts.occupied ?? 0} guests in`];
  if (counts.dirty) lines.push(`${counts.dirty} to clean`);
  if (n === story) {
    const s = storyOf(n);
    lines.push(`${s.arrival} checking in now`, `${s.request} asked for towels`);
  }
  if (floor.event) lines.push(floor.event);
  return { title: `Floor ${n} · ${ROOMS_PER_FLOOR} rooms`, lines, counts };
}

/** The 2 am close, as the app's night-audit strip reports it. */
export const NIGHT_CLOSE = { ranAt: "2:00 am", checkouts: 12, billed: 246800, noShows: 1, adr: 6450 } as const;

/** Revenue per available room after the close: ADR × occupancy (119 of 160, with the arrival in). */
export function revpar(): number {
  const m = tonight("morning");
  return Math.round((NIGHT_CLOSE.adr * m.occupied) / m.sellable);
}

/** The owner's morning: what the phone's Today and the desk's Ask Clavis say at 06:30. */
export const MORNING = { arrivals: 31, noRoomYet: 4, departures: 27, takenToday: 186400, approvals: 2 } as const;

/** Indian grouping, the way Clavis prints money: ₹2,46,800. */
export function formatINR(n: number): string {
  return `₹${new Intl.NumberFormat("en-IN").format(n)}`;
}
