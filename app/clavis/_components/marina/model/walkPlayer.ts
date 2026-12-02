/**
 * The walk's pictures on the page: a still for each place the camera rests,
 * painted on a canvas (paint.ts says why), and the clips between them, played
 * in two <video> elements.
 *
 * A clip is a move, so it obeys the never-stuck rules (MarinaStage): it plays
 * on its own clock to its end, a hurry only quickens it, and it is never
 * started on hope. If it is not already here, if the browser will not play it
 * (an iPhone in Low Power Mode refuses), or if it stalls, `play` says so at
 * once and the stage makes the same move as a cut through light instead.
 *
 * Clips are fetched whole, ahead of the move that needs them, and played from
 * memory: a move never waits on the network.
 */
import type { WalkClip } from "../tour";
import type { Framing, StopId } from "./walk";

export const stillSrc = (f: Framing, stop: StopId) => `/apps/clavis/walk/${f}/${stop}.webp`;
export const clipSrc = (f: Framing, c: WalkClip) => `/apps/clavis/walk/${f}/${c.id}${c.reverse ? "-r" : ""}.mp4`;

const HIDE = "0.001";
const wait = (ms: number) => new Promise<null>((r) => window.setTimeout(() => r(null), ms));

const blobs = new Map<string, Promise<string | null>>();
/** The clips that are here, in memory, by address: only these are ever played. */
const here = new Map<string, string>();
/** A clip (or a place's own film, Alive.tsx), fetched once and held in memory. */
export function fetched(src: string): Promise<string | null> {
  let p = blobs.get(src);
  if (!p) {
    p = fetch(src)
      .then((r) => (r.ok ? r.blob() : Promise.reject(new Error(String(r.status)))))
      .then((b) => {
        const url = URL.createObjectURL(b);
        here.set(src, url);
        return url;
      })
      .catch(() => {
        blobs.delete(src); // asked for again, it is tried again
        return null;
      });
    blobs.set(src, p);
  }
  return p;
}

/**
 * A still, decoded off the main thread and handed to its canvas whole. The canvas takes the bitmap itself
 * (no copy): drawing a picture this size onto a 2D canvas cost WebKit a 33 ms frame each time, measured.
 */
async function show(canvas: HTMLCanvasElement, src: string): Promise<boolean> {
  try {
    const r = await fetch(src);
    if (!r.ok) return false;
    const bitmap = await createImageBitmap(await r.blob());
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const direct = canvas.getContext("bitmaprenderer");
    if (direct) direct.transferFromImageBitmap(bitmap);
    else {
      canvas.getContext("2d")?.drawImage(bitmap, 0, 0);
      bitmap.close();
    }
    return true;
  } catch {
    return false;
  }
}

/** The frame a playing video is showing has reached the screen (or, on a browser that cannot say, time has moved). */
function firstFrame(v: HTMLVideoElement): Promise<void> {
  return new Promise((res) => {
    if ("requestVideoFrameCallback" in v) v.requestVideoFrameCallback(() => res());
    else (v as HTMLVideoElement).addEventListener("timeupdate", () => res(), { once: true });
  });
}

export type Player = ReturnType<typeof createPlayer>;

export function createPlayer(root: HTMLElement) {
  const videos = [...root.querySelectorAll<HTMLVideoElement>("video.mr-clip")];
  const stills = new Map([...root.querySelectorAll<HTMLCanvasElement>("canvas[data-stop]")].map((c) => [c.dataset.stop as StopId, c]));
  let framing: Framing = "wide";
  /** The video whose clip is running, and the one a move has taken (from the moment it is chosen until it is off screen again). */
  let playing: HTMLVideoElement | null = null;
  let taken: HTMLVideoElement | null = null;
  /** How fast the move in hand plays: a hurry that comes before its clip has started is kept for it. */
  let speed = 1;
  /** Clips that did not start in time, in a row: after two, this browser is not asked again. */
  let misses = 0;
  /** Stills on their way to their canvases, by address. */
  const painting = new Map<string, Promise<boolean>>();
  /** The browser has refused to play: no clip is tried again. */
  let refused = false;
  const saving = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData === true;

  const holds = (v: HTMLVideoElement, src: string) => v.dataset.clip === src;
  const load = (v: HTMLVideoElement, src: string, url: string) => {
    v.dataset.clip = src;
    v.src = url;
    v.load();
  };

  return {
    /** Whether clips are played at all here: not once the browser has refused one, nor for a visitor saving data. */
    get clips() {
      return !refused && !saving;
    },
    /** A wide screen's pictures or an upright one's. Changing it lets go of what was loaded for the other. */
    frame(f: Framing) {
      if (f === framing) return;
      framing = f;
      for (const c of stills.values()) delete c.dataset.painted;
      for (const v of videos) if (v !== playing && v !== taken) delete v.dataset.clip;
    },
    /** Whether a clip is in memory, ready to be played at once. */
    holds(c: WalkClip | null) {
      return !!c && !refused && !saving && here.has(clipSrc(framing, c));
    },
    /** Paint a place's still, once it has arrived. True when it is on its canvas. */
    async still(stop: StopId): Promise<boolean> {
      const canvas = stills.get(stop);
      if (!canvas) return false;
      const src = stillSrc(framing, stop);
      if (canvas.dataset.painted === src) return true;
      // Asked for twice, it is fetched and painted once.
      let job = painting.get(src);
      if (!job) {
        job = show(canvas, src).then((ok) => {
          painting.delete(src);
          // A turn of the screen while it was on its way: the other framing's still is the one wanted now.
          if (ok && stillSrc(framing, stop) === src) canvas.dataset.painted = src;
          return ok && canvas.dataset.painted === src;
        });
        painting.set(src, job);
      }
      return job;
    },
    /** Whether a place's still is already painted. */
    has(stop: StopId) {
      return stills.get(stop)?.dataset.painted === stillSrc(framing, stop);
    },
    /** Which still is up: one, or none. */
    show(stop: StopId | null) {
      for (const [k, c] of stills) c.style.opacity = k === stop ? "1" : HIDE;
    },
    /** Fetch the clips most likely to be wanted next, and have them ready in the videos not in use (the first asked for first). */
    prime(list: (WalkClip | null)[]) {
      if (refused || saving) return;
      const wanted = list.filter((c): c is WalkClip => !!c).map((c) => clipSrc(framing, c));
      wanted.forEach((src) => {
        void fetched(src).then((url) => {
          if (!url || videos.some((v) => holds(v, src))) return;
          // A video that holds nothing still wanted, and is not the one a move has on screen (or is about to).
          const free = videos.find((v) => v !== playing && v !== taken && !wanted.includes(v.dataset.clip ?? ""));
          if (free) load(free, src, url);
        });
      });
    },
    /**
     * Play a clip to its end at `rate`. `onStart` runs when its first frame is on screen. True if it played
     * through; false, at once, if it could not: not fetched yet, refused, or stalled.
     */
    async play(c: WalkClip, rate: number, onStart: () => void): Promise<boolean> {
      if (refused || saving) return false;
      const src = clipSrc(framing, c);
      // Only what is already here: a clip still on its way is not waited for (it is asked for, for next time).
      const url = here.get(src);
      if (!url) {
        void fetched(src);
        return false;
      }
      const v = videos.find((x) => holds(x, src)) ?? videos.find((x) => x !== playing && x !== taken) ?? videos[0];
      taken = v;
      speed = rate;
      if (!holds(v, src)) load(v, src, url);
      v.muted = true;
      v.playbackRate = speed;
      if (v.currentTime > 0) v.currentTime = 0;
      const started = await Promise.race([
        v.play().then(
          () => true,
          (e: unknown) => {
            if ((e as Error)?.name === "NotAllowedError") refused = true;
            return false;
          },
        ),
        wait(900).then(() => false),
      ]);
      if (!started) {
        v.pause();
        taken = null;
        // A browser that neither plays nor refuses (it only never starts) is asked twice, not on every move.
        if (++misses >= 2) refused = true;
        return false;
      }
      misses = 0;
      v.playbackRate = speed;
      playing = v;
      await Promise.race([firstFrame(v), wait(300)]);
      for (const x of videos) x.style.opacity = x === v ? "1" : HIDE;
      onStart();
      const ended = await new Promise<boolean>((res) => {
        let last = -1;
        let still = 0;
        const done = (ok: boolean) => {
          window.clearInterval(watch);
          v.removeEventListener("ended", onEnd);
          v.removeEventListener("error", onError);
          res(ok);
        };
        const onEnd = () => done(true);
        const onError = () => done(false);
        v.addEventListener("ended", onEnd);
        v.addEventListener("error", onError);
        // A clip whose time stops moving for a second has stalled: the move goes on without it.
        const watch = window.setInterval(() => {
          if (v.ended) return done(true);
          if (v.currentTime === last) {
            if (++still >= 5) done(false);
          } else {
            still = 0;
            last = v.currentTime;
          }
        }, 200);
      });
      playing = null;
      return ended;
    },
    /** Quicken the clip in hand: the one playing, or the one about to. */
    hurry(rate: number) {
      speed = rate;
      if (taken) taken.playbackRate = rate;
    },
    /** Take the videos off screen (never one that is playing); the one that played goes back to its start, ready to be played again. */
    rest() {
      if (taken !== playing) taken = null;
      for (const v of videos) {
        if (v === playing) continue;
        v.style.opacity = HIDE;
        if (v.currentTime > 0) {
          v.pause();
          v.currentTime = 0;
        }
      }
    },
    /** Stop everything (the stage is going away). */
    stop() {
      for (const v of videos) v.pause();
      playing = null;
      taken = null;
    },
  };
}
