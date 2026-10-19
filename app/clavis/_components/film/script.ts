/**
 * The film's script: the screens, their captions, and the shot the camera
 * takes for each, as a function of the film stage's scroll progress. Shared
 * by the scene (FilmScene.ts) and the captions (Film.tsx).
 *
 * Every caption restates what that screen itself shows (its own headings:
 * "Track stock levels, purchases, and consumption"; "Periodic filings (GST,
 * TDS, PF, ESI, licences) and per-event FRRO Form C records"; length of
 * stay, lead time, most-booked rooms). The screens are the real app on its
 * "Clavis Test Hotel" demo property, guest names painted out.
 */

/** A camera shot: orbit angles (deg), distance as a multiple of the framing fit, aim offset. */
export type Shot = { az: number; el: number; dist: number; tx: number; ty: number };

export type Screen = {
  key: string;
  tex: string;
  label: string;
  title: string;
  sub: string;
  shot: Shot;
  /** Keep the screen that is already up (the WhatsApp scene brings a phone, not a screen). */
  keep?: boolean;
  phone?: boolean;
};

const T = "/apps/clavis/screens/tex";

export const SCREENS: Screen[] = [
  {
    key: "dashboard",
    tex: `${T}/dashboard.jpg`,
    label: "Front desk",
    title: "The whole day. One glance.",
    sub: "Arrivals, departures, rooms to clean, and how the week is selling.",
    shot: { az: -8, el: 9, dist: 1, tx: 0, ty: 0 },
  },
  {
    key: "housekeeping",
    tex: `${T}/housekeeping.jpg`,
    label: "Housekeeping",
    title: "Every room, in colour.",
    sub: "Dirty, cleaning, ready: one board the whole team works from.",
    shot: { az: 22, el: 7, dist: 1.02, tx: 0, ty: 0 },
  },
  {
    key: "whatsapp",
    tex: `${T}/housekeeping.jpg`,
    label: "WhatsApp",
    title: "Your front desk, on WhatsApp.",
    sub: "Questions answered on the spot. Requests become tickets.",
    shot: { az: -18, el: 6, dist: 1.12, tx: 0.42, ty: 0 },
    keep: true,
    phone: true,
  },
  {
    key: "fnb",
    tex: `${T}/fnb.jpg`,
    label: "F&B",
    title: "Room service, on the folio.",
    sub: "Orders land with the kitchen, room number and total on them.",
    shot: { az: 3, el: 3, dist: 1.02, tx: 0, ty: 0.03 },
  },
  {
    key: "inventory",
    tex: `${T}/inventory.jpg`,
    label: "Inventory",
    title: "Every towel, counted.",
    sub: "Stock levels, purchases and consumption, item by item.",
    shot: { az: 26, el: 14, dist: 1.06, tx: 0, ty: 0 },
  },
  {
    key: "compliance",
    tex: `${T}/compliance.jpg`,
    label: "Compliance",
    title: "Filings, on time.",
    sub: "GST, TDS, PF, ESI, licences, and Form C for every foreign guest.",
    shot: { az: -15, el: 11, dist: 1.02, tx: 0, ty: 0 },
  },
  {
    key: "statistics",
    tex: `${T}/statistics.jpg`,
    label: "Statistics",
    title: "Your week, in numbers.",
    sub: "Length of stay, lead time, the rooms guests book most.",
    shot: { az: 0, el: 6, dist: 0.98, tx: 0, ty: 0 },
  },
];

/** The lid opens and the screen comes on before START; the screens play to END; then the camera pulls away. */
export const START = 0.1;
export const END = 0.95;
const N = SCREENS.length;
export const SPAN = (END - START) / N;
export const span = (i: number): [number, number] => [START + i * SPAN, START + (i + 1) * SPAN];

const CLOSED: Shot = { az: -40, el: 27, dist: 1.55, tx: 0, ty: -0.35 };
const OUTRO: Shot = { az: 14, el: 20, dist: 1.7, tx: 0, ty: -0.15 };

const clamp = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const smooth = (t: number) => t * t * (3 - 2 * t);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const mix = (a: Shot, b: Shot, k: number): Shot => ({
  az: lerp(a.az, b.az, k),
  el: lerp(a.el, b.el, k),
  dist: lerp(a.dist, b.dist, k),
  tx: lerp(a.tx, b.tx, k),
  ty: lerp(a.ty, b.ty, k),
});

/** Which screen is up, how far the arriving one has scanned in, and the camera's shot. */
export function sceneAt(p: number): { index: number; reveal: number; shot: Shot } {
  if (p < START) return { index: 0, reveal: 1, shot: mix(CLOSED, SCREENS[0].shot, smooth(clamp(p / START))) };
  const i = Math.min(N - 1, Math.floor((p - START) / SPAN));
  const local = clamp((p - START - i * SPAN) / SPAN);
  const reveal = i === 0 || SCREENS[i].keep ? 1 : smooth(clamp(local / 0.24));
  const prev = i === 0 ? SCREENS[0].shot : SCREENS[i - 1].shot;
  let shot = mix(prev, SCREENS[i].shot, smooth(clamp(local / 0.34)));
  // A slow push-in while the screen holds.
  shot = { ...shot, dist: shot.dist * (1 - 0.05 * smooth(local)) };
  if (p > END) shot = mix(shot, OUTRO, smooth(clamp((p - END) / (1 - END))));
  return { index: i, reveal, shot };
}
