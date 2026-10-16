/**
 * The globe's story, as one coordinate `s`: the beat the visitor is on.
 *
 *   s < 0   the plate rising into view: the limb, the graticule, the cities
 *   0       01 Places       3,274 cities, built in
 *   1       02 Home         the main currency's country, never a location
 *   2       03 Paths        each trip drawn the way it went
 *   3       04 Every pin    the tour
 *
 * On the pinned desktop plate `s` comes from the scroll, so scrolling back
 * un-draws; on a phone it comes from the clock once the globe is in view.
 * Either way, a visitor who stops mid-beat sees that beat finish (the
 * settle), and one who rests on the last beat hands the globe to the app's
 * own tour: one stop per country, turning forward, holding each for five
 * seconds, re-riding that country's paths on arrival.
 *
 * Sources for the tour's numbers: app/pico/_globe/trips.ts.
 */
import { DEG, dAngle } from "./sphere";
import { STOPS, TOUR_DELAY_S, TOUR_HOLD_S, TRIPS } from "./trips";
import type { GlobeFrame } from "./scene";

export const BEATS = 4;

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const seg = (v: number, a: number, b: number) => clamp01((v - a) / (b - a));
const smooth = (t: number) => t * t * (3 - 2 * t);
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

/**
 * Camera keys: [s, lon, lat] of the point at the centre of the view. The
 * longitudes run continuously west (the globe turns forward, as the app's
 * does), so -212 is 148° E.
 */
const CAM: [number, number, number][] = [
  [-1.2, 44, 16],
  [-0.2, 32, 22],
  [0.35, 16, 28],
  [0.95, -94, 47],
  [1.62, -100, 48],
  [2.28, -172, 50],
  [2.85, -210, 40],
  [3.4, -212, 40],
];

/** How far left of centre a tour stop is framed, radians of yaw. */
const FRAME_LEFT = 0.22;

/** One frame, everything in view: used as the reduced-motion still. */
export const STILL = { lon: -150, lat: 50 };

/** Where each beat's composition is complete: a resting visitor is carried
 *  there (never back). */
const REST = [0.3, 1.0, 2.34, 3.0];

export function camAt(s: number, out: { lon: number; lat: number }): void {
  if (s <= CAM[0][0]) {
    out.lon = CAM[0][1];
    out.lat = CAM[0][2];
    return;
  }
  for (let i = 1; i < CAM.length; i++) {
    if (s <= CAM[i][0]) {
      const a = CAM[i - 1];
      const b = CAM[i];
      const k = easeInOut((s - a[0]) / (b[0] - a[0]));
      out.lon = a[1] + (b[1] - a[1]) * k;
      out.lat = a[2] + (b[2] - a[2]) * k;
      return;
    }
  }
  const z = CAM[CAM.length - 1];
  out.lon = z[1];
  out.lat = z[2];
}

/** Fill a frame's build values from the story coordinate. */
export function buildAt(s: number, f: GlobeFrame): void {
  f.limb = seg(s, -1.05, -0.62);
  f.grid = seg(s, -0.85, -0.3);
  f.print = seg(s, -0.5, 0.26);
  f.home = seg(s, 0.55, 0.92);
  f.homeLabel = seg(s, 0.72, 0.98) * (1 - 0.35 * seg(s, 2.2, 2.6));
  f.path[0] = seg(s, 1.48, 1.7);
  f.path[1] = seg(s, 1.6, 1.84);
  f.path[2] = seg(s, 1.86, 2.32);
  f.tripLabel = seg(s, 1.62, 1.84);
  f.legend = seg(s, 1.5, 1.8);
  f.plot = clamp01((s + 1.05) / 4.05);
}

/** The beat a story coordinate belongs to. */
export const beatOf = (s: number) => Math.max(0, Math.min(BEATS - 1, Math.round(s)));

type Tour = {
  on: boolean;
  /** Index into STOPS of the stop being flown to or held. */
  stop: number;
  flying: boolean;
  /** Turn from, to (yaw, radians) and pitch. */
  y0: number;
  y1: number;
  p0: number;
  p1: number;
  t0: number;
  dur: number;
  /** When the hold began. */
  holdAt: number;
};

/**
 * The state that is not a function of `s`: the settle, the tour, the drag,
 * and the smoothed camera. One per host.
 */
export class Story {
  s = -2;
  eff = -2;
  settle = 0;
  restBeat = 0;
  yaw = -34 * DEG;
  pitch = 16 * DEG;
  /** Added by a drag; eased back to the story's own framing when the story
   *  owns the camera, absorbed into the tour when the tour does. */
  dragYaw = 0;
  dragPitch = 0;
  dragVel = 0;
  lastDrag = -1e9;
  tour: Tour = { on: false, stop: 0, flying: false, y0: 0, y1: 0, p0: 0, p1: 0, t0: 0, dur: 1, holdAt: 0 };
  /** Re-ride start per trip (seconds), from tour arrivals. */
  ride = new Float32Array(TRIPS.length).fill(-1e9);
  private cam = { lon: 0, lat: 0 };
  private yawV = 0;
  private pitchV = 0;
  private first = true;

  /**
   * Advance one frame.
   *   s        the story coordinate from scroll or clock
   *   resting  nothing has moved the page for a beat
   *   back     the visitor is scrolling back
   *   t, dt    seconds
   *   dragging a finger or button is on the globe
   */
  step(s: number, resting: boolean, back: boolean, t: number, dt: number, dragging: boolean): void {
    this.s = s;
    // The settle: carried forward to the end of the current beat.
    const beat = beatOf(s);
    if (beat !== this.restBeat) {
      this.restBeat = beat;
      this.settle = 0;
    }
    const target = Math.max(s, REST[beat]);
    // Only a beat the visitor is properly on settles; anything else lets go,
    // so a settle can never be left hanging half way.
    const eligible = s > beat - 0.62;
    if (back || dragging || (resting && !eligible)) this.settle = Math.max(0, this.settle - dt * 2.4);
    else if (resting) this.settle = Math.min(1, this.settle + dt / 0.85);
    this.eff = s + (target - s) * smooth(this.settle);

    // The tour, once the last beat is reached and left alone.
    const tourReady = this.eff >= 2.9 && !back && t - this.lastDrag > TOUR_DELAY_S;
    if (tourReady && resting && !this.tour.on) this.startTour(t);
    if (this.tour.on && (back || this.eff < 2.75)) this.tour.on = false;

    // The drag rides on top; released, it coasts, then hands back.
    if (!dragging) {
      this.dragYaw += this.dragVel * dt;
      this.dragVel *= Math.exp(-dt * 3.2);
      if (this.tour.on) {
        // The tour carries on from where the finger left it.
        this.tour.y1 += this.dragYaw;
        this.tour.y0 += this.dragYaw;
        this.dragYaw = 0;
      } else if (t - this.lastDrag > 2.2) {
        this.dragYaw *= Math.exp(-dt * 1.6);
      }
      this.dragPitch *= Math.exp(-dt * 2.2);
    }

    // Where the camera wants to be.
    let yawT: number;
    let pitchT: number;
    if (this.tour.on && !dragging) {
      this.advanceTour(t);
      const T = this.tour;
      if (T.flying) {
        const k = easeInOut(clamp01((t - T.t0) / T.dur));
        yawT = T.y0 + (T.y1 - T.y0) * k;
        pitchT = T.p0 + (T.p1 - T.p0) * k;
      } else {
        yawT = T.y1;
        pitchT = T.p1;
      }
    } else {
      camAt(this.eff, this.cam);
      yawT = -this.cam.lon * DEG;
      pitchT = this.cam.lat * DEG;
    }

    yawT += this.dragYaw;
    pitchT = Math.max(-1.3, Math.min(1.3, pitchT + this.dragPitch));

    if (this.first) {
      this.yaw = yawT;
      this.pitch = pitchT;
      this.first = false;
      return;
    }
    // Critically damped, stiff: lenis has already smoothed the scroll, so
    // this only rounds off a hand-over (story to tour, drag release).
    const w = dragging ? 26 : 9;
    this.yawV += (w * w * (yawT - this.yaw) - 2 * w * this.yawV) * dt;
    this.pitchV += (w * w * (pitchT - this.pitch) - 2 * w * this.pitchV) * dt;
    this.yaw += this.yawV * dt;
    this.pitch += this.pitchV * dt;
  }

  /**
   * Would another frame differ from this one? The host's loop sleeps when
   * not: a globe at rest on a held beat costs nothing.
   */
  busy(t: number): boolean {
    if (this.tour.on) return true;
    if (Math.abs(this.yawV) > 2e-4 || Math.abs(this.pitchV) > 2e-4) return true;
    if (Math.abs(this.dragVel) > 1e-3 || Math.abs(this.dragYaw) > 2e-4 || Math.abs(this.dragPitch) > 2e-4) return true;
    if (this.settle > 0 && this.settle < 1) return true;
    for (let i = 0; i < this.ride.length; i++) {
      const since = t - this.ride[i];
      if (since >= 0 && since < 1.6) return true;
    }
    return false;
  }

  /** Jump straight to a pose (reduced motion, first paint). */
  pose(lon: number, lat: number): void {
    this.yaw = -lon * DEG;
    this.pitch = lat * DEG;
    this.first = false;
  }

  drag(dx: number, dy: number, R: number, t: number, dt: number): void {
    const d = dx / Math.max(80, R);
    this.dragYaw += d;
    this.dragPitch = Math.max(-0.5, Math.min(0.5, this.dragPitch + dy / Math.max(80, R) * 0.6));
    if (dt > 0) this.dragVel = this.dragVel * 0.6 + (d / dt) * 0.4;
    this.lastDrag = t;
  }

  /** Path progress, pings and the home pulse for this frame. */
  decorate(f: GlobeFrame, t: number): void {
    for (let i = 0; i < TRIPS.length; i++) {
      const since = t - this.ride[i];
      if (since >= 0 && since < 1.5) f.path[i] = Math.min(f.path[i], since / 1.5);
      f.ping[i] = 0;
    }
    if (this.tour.on && !this.tour.flying) {
      const held = t - this.tour.holdAt;
      const stop = STOPS[this.tour.stop];
      for (let i = 0; i < TRIPS.length; i++) {
        if (TRIPS[i].country !== stop.country) continue;
        f.ping[i] = held > 1.5 && held < TOUR_HOLD_S ? ((held - 1.5) % 1.7) / 1.7 : 0;
      }
    }
    f.homePing = 0;
  }

  private startTour(t: number): void {
    // Begin with whichever stop is next in the turning direction.
    let best = 0;
    let bestD = Infinity;
    for (let i = 0; i < STOPS.length; i++) {
      let d = (-STOPS[i].lon * DEG - FRAME_LEFT - this.yaw) % (Math.PI * 2);
      if (d < 0) d += Math.PI * 2;
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
    this.tour.on = true;
    // Already framed on a stop (the last beat ends on Japan): hold there
    // first, and ride its paths, rather than lapping the earth to reach it.
    for (let i = 0; i < STOPS.length; i++) {
      if (Math.abs(dAngle(this.yaw, -STOPS[i].lon * DEG - FRAME_LEFT)) < 0.3) {
        const T = this.tour;
        T.stop = i;
        T.flying = true;
        T.y0 = this.yaw;
        T.y1 = this.yaw + dAngle(this.yaw, -STOPS[i].lon * DEG - FRAME_LEFT);
        T.p0 = this.pitch;
        T.p1 = STOPS[i].lat * DEG * 0.9;
        T.t0 = t;
        T.dur = 0.6;
        return;
      }
    }
    this.fly(best, t);
  }

  private fly(i: number, t: number): void {
    const T = this.tour;
    const stop = STOPS[i];
    // A shown place sits a little left of centre, so its callout has the
    // right-hand side (GlobeScene.stopYawOffset, scaled to this frame).
    let d = (-stop.lon * DEG - FRAME_LEFT - this.yaw) % (Math.PI * 2);
    if (d < 0) d += Math.PI * 2;
    // Back to the same place means a lap, not standing still.
    if (d < 0.05) d = Math.PI * 2;
    T.stop = i;
    T.flying = true;
    T.y0 = this.yaw;
    T.y1 = this.yaw + d;
    T.p0 = this.pitch;
    T.p1 = stop.lat * DEG * 0.9;
    T.t0 = t;
    // The app's own pacing: 0.9 s plus up to 1.7 s for a whole turn.
    T.dur = 0.9 + 1.7 * (d / (Math.PI * 2));
    T.dur *= 1.6; // a page is larger than a phone; give the turn room
  }

  private advanceTour(t: number): void {
    const T = this.tour;
    if (T.flying && t - T.t0 >= T.dur) {
      T.flying = false;
      T.holdAt = t;
      const stop = STOPS[T.stop];
      for (let i = 0; i < TRIPS.length; i++) if (TRIPS[i].country === stop.country) this.ride[i] = t;
    } else if (!T.flying && t - T.holdAt >= TOUR_HOLD_S) {
      this.fly((T.stop + 1) % STOPS.length, t);
    }
  }
}

/** Shortest-way difference, re-exported for the host's pointer maths. */
export { dAngle };
