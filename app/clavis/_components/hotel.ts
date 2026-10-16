/**
 * The illustrative hotel this page draws: "Grand Marina", 24 rooms on three
 * floors (101–108, 201–208, 301–308). Invented, and labelled so wherever it
 * appears. The hero's dashboard shows its rooms in the morning; the Night
 * Shift draws the night that ends there, so both read the same list.
 *
 * The story the page tells about it, kept consistent everywhere:
 *   - rooms 301–303 are the dirty ones that won't be ready for their 2pm
 *     check-ins (the morning briefing, the housekeeping agent);
 *   - room 204 is the guest on WhatsApp (the Showcase thread).
 */

export type RoomStatus = "occ" | "avail" | "dirty" | "clean" | "maint";

export const HOTEL_NAME = "Grand Marina";
export const FLOORS = 3;
export const BAYS = 8;

/** 101–108, 201–208, 301–308: the morning, as the dashboard shows it. */
export const ROOM_STATUS: RoomStatus[] = [
  "occ", "occ", "avail", "dirty", "clean", "occ", "avail", "occ",
  "maint", "occ", "clean", "avail", "occ", "dirty", "occ", "avail",
  "dirty", "dirty", "dirty", "avail", "occ", "occ", "clean", "occ",
];

export const roomNumber = (i: number) => `${Math.floor(i / BAYS) + 1}0${(i % BAYS) + 1}`;

/** Slept in last night: in-house now, or due a clean this morning. */
export const sleptIn = (s: RoomStatus) => s === "occ" || s === "dirty";

/** The dashboard legend's words, plus the app's own for a blocked room. */
export const STATUS_WORD: Record<RoomStatus, string> = {
  occ: "Occupied",
  avail: "Available",
  dirty: "Dirty",
  clean: "Clean",
  maint: "Blocked",
};
