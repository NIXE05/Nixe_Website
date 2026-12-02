"use client";

import { memo, useEffect, useRef } from "react";

import { CITY, LIVE, PLANE, isLive, liveRect, liveSrc, stillSize } from "./live";
import { STOP, project, type Framing, type StopId, type Vec3 } from "./walk";
import { fetched } from "./walkPlayer";

/**
 * What moves at a place of the walk while the camera rests there (the owner:
 * "that live element throughout the scroll"; live.ts says what, place by
 * place). It lies over the place's still, inside the walk's frame.
 *
 * Nothing here is drawn on the visitor's device, and nothing costs the page a
 * frame: a place's film is a small video of only the part of the picture that
 * moves (the still itself, to the pixel, wherever nothing has; the walk's
 * frame is laid out in the still's pixels so that it lies there exactly), and
 * the city's lights are dots whose opacity the compositor fades. It starts a
 * moment after the camera has landed, when the words and the card are
 * already coming up, and it is let go the moment the next move starts: the
 * layer fades over the first frames of the clip, which begins on the same
 * still. A film that has not arrived, or that the browser will not play, is
 * simply not there.
 */
const HIDE = "0.001";
/**
 * How long after landing a place comes to life, and how long before its film is asked for: a visitor passing
 * through is not sent film they will not see.
 */
const START_MS = 900;
const FILM_MS = 1500;
const pct = (v: number) => `${Math.round(v * 1e5) / 1e3}%`;
const saving = () => (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData === true;
/** The browser has refused to play a film (an iPhone in Low Power Mode does): it is not sent the others. */
let refused = false;

export const Alive = memo(function Alive({ stop, framing, still }: { stop: StopId | null; framing: Framing; still: boolean }) {
  const root = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const plane = useRef<HTMLDivElement>(null);
  /** The visitor has paused what moves: read by whatever is about to start something. */
  const held = useRef(still);
  /** The film in hand: how to hold it and let it run again. */
  const film = useRef<{ hold: () => void; run: () => void } | null>(null);
  const flight = useRef<Animation | null>(null);

  const { W, H } = stillSize(framing);
  const pin = (p: Vec3) => project(STOP.room[framing], W / H, p);

  /* ── The aircraft: one light across the window, out of sight behind the post between the panes ── */
  useEffect(() => {
    const el = plane.current;
    const [a, b] = [pin(PLANE.from), pin(PLANE.to)];
    if (!el || !a || !b || !("animate" in el)) return;
    const part = PLANE.seconds / (PLANE.seconds + PLANE.wait);
    // Where the post is along the way, as the light crosses the picture.
    const along = (p: Vec3) => ((pin(p)?.[0] ?? a[0]) - a[0]) / (b[0] - a[0] || 1);
    // Kept inside the way, in order, whatever the framing: keyframes out of order are an error.
    const g0 = Math.min(0.9, Math.max(0.07, along(PLANE.post[0])));
    const g1 = Math.min(0.93, Math.max(g0, along(PLANE.post[1])));
    const to = `translate(100%, ${b[1] < a[1] ? "-100%" : "100%"})`;
    const anim = el.animate(
      [
        { offset: 0, transform: "translate(0, 0)", opacity: 0 },
        { offset: 0.04 * part, opacity: 1 },
        { offset: (g0 - 0.012) * part, opacity: 1 },
        { offset: g0 * part, opacity: 0 },
        { offset: g1 * part, opacity: 0 },
        { offset: (g1 + 0.012) * part, opacity: 1 },
        { offset: 0.96 * part, opacity: 1 },
        { offset: part, transform: to, opacity: 0 },
        { offset: 1, transform: to, opacity: 0 },
      ],
      { duration: (PLANE.seconds + PLANE.wait) * 1000, iterations: Infinity, delay: -5000 },
    );
    anim.pause();
    flight.current = anim;
    return () => {
      anim.cancel();
      flight.current = null;
    };
    // `pin` is this framing's own.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [framing]);

  /* ── A place comes to life a moment after the camera lands there, and is let go when it leaves ── */
  useEffect(() => {
    const el = root.current;
    const v = video.current;
    if (!el || !v || !stop) return;
    let on = true;
    let again = 0;
    const start = window.setTimeout(() => {
      // The last place's film, if it is still in the video, is not this place's.
      v.style.opacity = HIDE;
      el.dataset.on = stop;
      if (stop === "room" && !held.current) flight.current?.play();
    }, START_MS);
    const screen = window.setTimeout(() => {
      const rect = isLive(stop) ? liveRect(stop, framing) : null;
      if (!isLive(stop) || !rect || saving() || refused) return;
      const live = LIVE[stop];
      // The frame is laid out in the still's own pixels (stage.css), so the film sits on whole ones: in the still, to the pixel.
      Object.assign(v.style, { left: `${rect.x}px`, top: `${rect.y}px`, width: `${rect.w}px`, height: `${rect.h}px` });
      // A film the card stands in front of (the corridor's, on a phone) would play unseen: it is not asked for.
      const card = el.closest(".mr-stage")?.querySelector(".mr-slab")?.getBoundingClientRect();
      const box = v.getBoundingClientRect();
      const under = card ? Math.max(0, Math.min(box.right, card.right) - Math.max(box.left, card.left)) * Math.max(0, Math.min(box.bottom, card.bottom) - Math.max(box.top, card.top)) : 0;
      if (under > 0.8 * box.width * box.height) return;
      void fetched(liveSrc(framing, stop)).then((url) => {
        if (!url || !on) return;
        if (v.dataset.film !== url) {
          v.dataset.film = url;
          v.src = url;
        }
        v.loop = live.loop && !live.wait;
        const run = () => {
          if (!on || held.current) return;
          window.clearTimeout(again);
          if (v.ended) v.currentTime = 0;
          v.muted = true;
          // Its first frame is the still: it is shown once it is really playing, and nothing is seen to change.
          v.play().then(
            () => on && (v.style.opacity = "1"),
            (e: unknown) => {
              if ((e as Error)?.name === "NotAllowedError") refused = true;
            },
          );
        };
        // Played to its end it rests on the still again, for a while that is never twice the same.
        v.onended = () => {
          if (!on || !live.wait) return;
          again = window.setTimeout(run, (live.wait[0] + Math.random() * (live.wait[1] - live.wait[0])) * 1000);
        };
        film.current = {
          run,
          hold: () => {
            window.clearTimeout(again);
            v.pause();
          },
        };
        // Left part-way through the last time, it goes back to its start (the still) before it is seen again.
        if (v.currentTime > 0) {
          v.addEventListener("seeked", run, { once: true });
          v.currentTime = 0;
        } else run();
      });
    }, FILM_MS);
    return () => {
      on = false;
      window.clearTimeout(start);
      window.clearTimeout(screen);
      window.clearTimeout(again);
      film.current = null;
      v.onended = null;
      v.pause();
      // Out of sight under the layer's own fade, well before the next place's layer comes up: its own fade is slower,
      // and left for then it showed this place's film over the next place for a moment.
      v.style.opacity = HIDE;
      flight.current?.pause();
      delete el.dataset.on;
    };
  }, [stop, framing, W, H]);

  /* ── The visitor's pause holds all of it where it is ── */
  useEffect(() => {
    held.current = still;
    if (still) {
      film.current?.hold();
      flight.current?.pause();
    } else {
      film.current?.run();
      if (root.current?.dataset.on === "room") flight.current?.play();
    }
  }, [still]);

  const [a, b] = [pin(PLANE.from), pin(PLANE.to)];
  return (
    <div ref={root} className="mr-alive">
      <video ref={video} className="mr-live" muted playsInline preload="auto" disablePictureInPicture disableRemotePlayback tabIndex={-1} />
      {/* Beyond the room's window: lights of the city that come on and go off, and an aircraft's. */}
      <div className="mr-sky">
        {CITY.map((c, i) => {
          const p = pin(c.at);
          return p && <i key={i} className="mr-city" data-tone={c.tone} style={{ left: pct(p[0]), top: pct(p[1]), width: pct(c.size), animationDuration: `${c.every}s`, animationDelay: `${-c.from}s` }} />;
        })}
        {a && b && (
          <div ref={plane} className="mr-plane" style={{ left: pct(a[0]), top: pct(Math.min(a[1], b[1])), width: pct(Math.abs(b[0] - a[0])), height: pct(Math.abs(b[1] - a[1])) }}>
            <i style={{ top: b[1] < a[1] ? "100%" : 0 }} />
          </div>
        )}
      </div>
    </div>
  );
});
