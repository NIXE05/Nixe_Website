/**
 * What the /pico globe draws on top of its cities: a home, three trips and
 * their paths, exactly as Pico's own demo book has them.
 *
 * Sources (pico-ios repo, read-only):
 *   Pico/Pico/Core/Services/SeedData.swift, "Trips & events" (seedSamples, the
 *     same demo data the site's screenshots were taken with): Kyoto autumn
 *     (flight, 35.0116, 135.7681), Vancouver (flight, 49.2827, −123.1207),
 *     Montreal weekend (train, 45.5019, −73.5674), and Sister's wedding, an
 *     event with no destination, which "stays off the globe". Each total is
 *     the sum of that trip's seeded entries (Kyoto 820 + 1,450 + 260; Vancouver
 *     540 + 180; Montreal 210 + 95), and public/apps/pico/screen-6.png and
 *     screen-7.png show the same figures ($2,530, $720, $305, $3,555 in all).
 *   Pico/Pico/Core/Domain/Destination.swift, HomeDefaults: with no home set,
 *     the arcs start from the COUNTRY of the book's main currency, never a
 *     guessed city. CAD is Canada at (60.324, −101.911). The screenshots'
 *     caption reads "Home · Canada, from your main currency".
 *   Pico/Pico/Core/DesignSystem/Globe/GlobeScene.swift, GlobeArc.Style: a
 *     flight arcs over the earth (lift 0.12); car, train and ship run along
 *     the ground (surface 1.006), solid, dashed (every fourth piece left out)
 *     and dotted (every other piece). The tour visits one stop per country,
 *     sorted by longitude, turning forward and holding each for 5 s, and
 *     starts after 1.4 s of stillness.
 *   Pico/Pico/Features/Trips/TripDetail.swift: a trip reads "From <home> ·
 *     <km> · by plane", the distance by Geo.distanceKm (haversine, radius
 *     6,371.0088 km). The kilometres below are that sum, worked out here.
 *   The no-location claim: /pico/privacy ("Location, contacts, microphone:
 *     never requested") and app/pico/page.tsx.
 */

import { EARTH_KM, angle } from "./sphere";

export type Mode = "flight" | "car" | "train" | "ship";

export type Place = { lat: number; lon: number };

export type Trip = {
  id: string;
  /** The trip's name in the demo book. */
  name: string;
  /** Destination name and country, as SeedData sets them. */
  place: string;
  country: string;
  lat: number;
  lon: number;
  mode: Mode;
  /** Sum of its seeded entries, in the book's currency. */
  total: string;
};

/** Home when none is set: the main currency's country (HomeDefaults, CAD). */
export const HOME = { name: "Canada", lat: 60.324, lon: -101.911 } as const;

export const TRIPS: Trip[] = [
  { id: "montreal", name: "Montreal weekend", place: "Montreal", country: "Canada", lat: 45.5019, lon: -73.5674, mode: "train", total: "$305" },
  { id: "vancouver", name: "Vancouver", place: "Vancouver", country: "Canada", lat: 49.2827, lon: -123.1207, mode: "flight", total: "$720" },
  { id: "kyoto", name: "Kyoto autumn", place: "Kyoto", country: "Japan", lat: 35.0116, lon: 135.7681, mode: "flight", total: "$2,530" },
];

/** The event in the same book: no destination, so no pin. */
export const OFF_GLOBE = { name: "Sister's wedding", kind: "event" } as const;

/** How each mode lies on the globe (GlobeArc.Style): a flight lifted off
 *  it, the rest on the ground. Their line styles are in scene.ts (DASH). */
export const STYLE: Record<Mode, { lift: number; surface: number }> = {
  flight: { lift: 0.12, surface: 1 },
  car: { lift: 0, surface: 1.006 },
  train: { lift: 0, surface: 1.006 },
  ship: { lift: 0, surface: 1.006 },
};

export const BY: Record<Mode, string> = {
  flight: "by plane",
  car: "by car",
  train: "by train",
  ship: "by ship",
};

/** "8,188 km": the app's distance from home, rounded as it prints it. */
export function km(t: Place): string {
  const d = angle(HOME.lat, HOME.lon, t.lat, t.lon) * EARTH_KM;
  return `${Math.round(d).toLocaleString("en-US")} km`;
}

/** Tour stops: one per country, sorted by longitude, descending, as the app
 *  sorts them (it then turns forward, yaw increasing). Each stop is one of
 *  that country's trips (TripGlobeHero.stops); for Canada the drawing turns
 *  to Montreal, which keeps Vancouver and home in the same view. */
export const STOPS: { country: string; lat: number; lon: number }[] = [
  { country: "Japan", lat: 35.0116, lon: 135.7681 },
  { country: "Canada", lat: 45.5019, lon: -73.5674 },
];

export const TOUR_HOLD_S = 5;
export const TOUR_DELAY_S = 1.4;
