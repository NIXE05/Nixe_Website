"use client";

import "./stage.css";
import { useMotionValueEvent, useScroll } from "framer-motion";
import { useCallback, useEffect, useRef, useState, type MouseEvent as ReactMouseEvent } from "react";

import { ClavisWaitlistButton } from "@/components/ClavisWaitlistButton";
import { Plate } from "@/components/Plate";
import { CLAVIS_DEMO_HREF } from "@/lib/booking";
import { scrollToY } from "@/lib/scroll";
import { useReducedMotionSafe } from "@/lib/useReducedMotionSafe";

import { CARDS, FloorBoard } from "./cards";
import { HERO, NOTE, captions, floorCaption, type Caption } from "./copy";
import { FLOORS, ROOM_COLOURS, STORY_FLOOR, storyOf, type Story } from "./hotel";
import { MarinaStatic } from "./MarinaStatic";
import { Alive } from "./model/Alive";
import { cameraAt, cover, css, onto, seated, vb, type Cam, type Fit } from "./model/camera";
import { Cutaway, cutawayViewBox } from "./model/Cutaway";
import { EXTERIOR_VIEWBOX, Exterior, ExteriorHits, paneKey } from "./model/Exterior";
import { SKIES, TOWER, doorStop, floorOverview, floorSeat, roomStop, skyAt, type Sky, type Stop } from "./model/layout";
import { Life } from "./model/Life";
import { floorPictures } from "./model/paint";
import { stillSize } from "./model/live";
import { FRAME, MARK, OPEN, STOP, framingOf, project, type Framing, type StopId } from "./model/walk";
import { createPlayer, type Player } from "./model/walkPlayer";
import { DIVE_MS, FLASH, FLASH_DOWN_MS, FLASH_UP_MS, HIDE, HURRY, SHOW, closeLid, crossfade, dawn, dive, dusk, fade, hurry, park, settled, type Layers } from "./moves";
import { play as cue } from "./sound";
import { SoundToggle } from "./SoundToggle";
import { TonightPanel } from "./TonightPanel";
import { CHAPTERS, STOPS, diveFloor, done, isStop, nextClips, openClip, request, start, targetIndex, walkClip, zone, type Effect, type Place, type WalkClip } from "./tour";

/* ─────────────────────────────────────────────────────────────
   CLAVIS HOTEL, AS CLAVIS SEES IT: a white architectural model of the
   hotel (the owner's calls, 2026-11-13: "a hotel view and a walkthrough",
   not a photo of a hotel, so it reads as software for hotels; then "these
   models should feel like real", so the model is rendered, with real light,
   ahead of time: tools/clavis-model). Outside, the tower, every occupied
   room lit; point at a floor and its windows take Clavis's status colours.

   Scrolling walks the night, at eye level (the owner: "a room route vibe
   instead of this stack"). The floors above lift off like a model's lid and
   the camera goes in, in one zoom, to the open ground floor, then drops
   into it: the walls rise, the ceiling closes over, and it is standing at
   the front desk (00:40). From there it travels from room to room: the
   arrival's room (00:42), the corridor where a request comes from (00:57),
   the back office at the night audit (02:00), and up out of the open floor
   again to the model at dawn for the owner's morning. Between floors it
   goes through light, never by a lift. The eye-level moves are film,
   rendered ahead of time like the model (model/walk.ts, walkPlayer.ts).

   Nothing stands still for long (the owner: "that live element throughout
   the scroll"). Outside, the forecourt's cars and guests and the trees keep
   moving through the zoom, by night and at the morning's dawn (model/Life).
   Inside, each place has a life of its own while the camera rests there: the
   scan at the desk, the city beyond the room's window, a guest at the far end
   of the corridor, the audit working down its rows (model/Alive, live.ts).
   None of it is drawn here: it is film and cut-outs, moved by the compositor,
   and one control pauses all of it.

   Choosing a floor means something: the night happens there. Entering a
   floor from the tower is a detour to its board, and from then on the
   arrival's room and the request are on that floor (hotel.ts `storyOf`);
   a visitor who only scrolls gets floor 3.

   The never-stuck rules (spec §5.7, memory never-stuck-scroll): scroll only
   chooses the next place (tour.ts); every move plays on its own clock to its
   end (moves.ts on transform and opacity; a clip to its last frame); a fling
   hurries the running move and keeps only the latest target; a clip that is
   not here, or will not play, becomes a cut through light at once; the stage
   never captures a wheel or a touch. React renders only when a move starts
   or lands.

   data-at / data-state on the stage are read by the CSS and by the harness.
   ───────────────────────────────────────────────────────────── */

const NO_SCRIPT =
  '<style>[data-theme="clavis"] .mr-track{height:auto}[data-theme="clavis"] .mr-stage{position:relative;height:100vh}[data-theme="clavis"] .mr-night{position:static;width:auto;height:auto;max-width:1440px;margin:0 auto;padding:48px 24px 96px;overflow:visible;clip:auto;clip-path:none;white-space:normal;color:#f4f1ec;line-height:1.6}[data-theme="clavis"] .mr-night li+li{margin-top:1rem}</style>';

function CaptionView({ c }: { c: Caption | null }) {
  if (!c) return null;
  return (
    <div className="mr-caption">
      <p className="mr-log">{c.log}</p>
      <h2 className="mr-title">{c.title}</h2>
      <p className="mr-sub">{c.sub}</p>
    </div>
  );
}

/**
 * The hotel's time of day, by the visitor's own clock. The gate script (intro/gate.ts) has marked it on <html>
 * before the first paint; the server, which cannot know it, draws the night.
 */
const skyNow = (): Sky => {
  if (typeof document === "undefined") return "night";
  const marked = document.documentElement.getAttribute("data-clavis-sky") as Sky | null;
  if (marked && SKIES.includes(marked)) return marked;
  const t = new Date();
  return skyAt(t.getHours() + t.getMinutes() / 60);
};
/** The windows on the model with a light on: every occupied room the camera can see (N01–N05). */
const LIT = FLOORS.flatMap((f) => f.rooms.slice(0, 5).flatMap((r, i) => (r.state === "occupied" ? [paneKey(f.n, i + 1)] : [])));

/**
 * The walk's layer when it is up: never quite opaque, as the model outside is not (moves.ts SHOW). It has layers
 * of its own inside it (the stills, the clips, a place's life), and WebKit draws such a group differently at
 * exactly 1. Arriving there as its fade ended, and leaving it as the next move began, each cost a main-thread
 * frame of 40 to 55 ms once the life layer was inside it (measured; the log of what the page asked for in that
 * frame held nothing but the fade's `commitStyles`).
 */
const UP = String(SHOW);

/** How much quicker the zoom into (or out of) the open ground floor runs when a clip carries the move on. */
const WITH_CLIP = 1.4;

const ARRIVAL_CUES: Partial<Record<Place, () => void>> = {
  desk: () => cue("scan"),
  room: () => {
    cue("chime");
    window.setTimeout(() => cue("latch"), 160);
  },
  request: () => cue("ping"),
  close: () => cue("tick"),
};

/** How each move of the walk was made, counted where the harness can read it: by its clip, or through light. */
const tally = (how: "clip" | "light") => {
  const w = window as Window & { __clavisWalk?: Record<string, number> };
  w.__clavisWalk ??= { clip: 0, light: 0 };
  w.__clavisWalk[how]++;
};

/** Pause for everything that moves by itself (the forecourt, the lights, a place's own life): it starts unasked and goes on, so it can be stopped. */
function StillToggle({ still, onToggle }: { still: boolean; onToggle: () => void }) {
  return (
    <button type="button" className={`mr-sound mr-still-toggle ${still ? "is-on" : ""}`} aria-pressed={still} aria-label="Pause what moves in the hotel" title={still ? "Play" : "Pause"} onClick={onToggle}>
      <svg width="12" height="14" viewBox="0 0 12 14" aria-hidden>
        {still ? <path d="M1.5 1l9.5 6-9.5 6z" fill="currentColor" /> : <path d="M1.5 1h3v12h-3zM7.5 1h3v12h-3z" fill="currentColor" />}
      </svg>
    </button>
  );
}

const frames = (n: number) => new Promise<void>((r) => {
  const step = (k: number) => (k <= 0 ? r() : requestAnimationFrame(() => step(k - 1)));
  step(n);
});

export function MarinaStage() {
  const reduced = useReducedMotionSafe();

  const trackRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const extRef = useRef<HTMLDivElement>(null);
  const extTopRef = useRef<HTMLDivElement>(null);
  const dawnExtRef = useRef<HTMLDivElement>(null);
  const dawnBgRef = useRef<HTMLDivElement>(null);
  // The ground floor and the story's floor are always drawn (painted at load); a detour's floor is drawn when it is chosen.
  const cut0Ref = useRef<HTMLDivElement>(null);
  const cutSRef = useRef<HTMLDivElement>(null);
  const cutNRef = useRef<HTMLDivElement>(null);
  // The walk at eye level: its layer, the frame its pictures fill, its clips, and the light a cut goes through.
  const walkRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const marksRef = useRef<HTMLDivElement>(null);
  const clipsRef = useRef<HTMLDivElement>(null);
  const flashRef = useRef<HTMLDivElement>(null);
  const player = useRef<Player | null>(null);

  const [at, setAt] = useState<Place>("hub");
  const [shown, setShown] = useState<Place>("desk");
  const [detour, setDetour] = useState<number | null>(null);
  /**
   * The floor the tower is cut at, ready to open (0 the ground floor). Closed, the lid sits exactly on it and
   * nothing shows; it rests cut at the ground floor because that is where a scroll goes first, so the first
   * dive has nothing to redraw.
   */
  const [open, setOpen] = useState(0);
  /** Whether that floor is shown after the arrival's check-in. */
  const [openIn, setOpenIn] = useState(false);
  const [moving, setMoving] = useState(false);
  const [picked, setPicked] = useState<number | null>(null);
  /** The floor the night happens on: the one the visitor entered from the tower, floor 3 until they do. */
  const [storyFloor, setStoryFloor] = useState(STORY_FLOOR);
  const story = storyOf(storyFloor);
  const storyRef = useRef<Story>(story);
  storyRef.current = story;
  /** A wide screen's pictures of the walk, or an upright one's. */
  const [framing, setFraming] = useState<Framing>("wide");
  /** The time of day the model outside is lit for: the visitor's own. */
  const [sky] = useState<Sky>(skyNow);
  /** Lit rooms whose light has gone off (the picture has every occupied room lit). */
  const [asleep, setAsleep] = useState<string[]>([]);
  /** The visitor has stopped what moves by itself (the forecourt and the lights outside, a place's own life inside). */
  const [still, setStill] = useState(false);
  const toggleStill = useCallback(() => setStill((v) => !v), []);
  /** Where the move in hand is going: the model outside is alive from the moment the camera turns back to it. */
  const [heading, setHeading] = useState<Place | null>(null);
  /** The dawn's own forecourt is asked for once the night is nearly over, not before. */
  const [dawnLife, setDawnLife] = useState(false);
  /** The night's screens are all built, not only the one in view: set once the page (and the intro, if it is drawing) has gone quiet. */
  const [cards, setCards] = useState(false);

  const director = useRef(start());
  const running = useRef<Animation[]>([]);
  const chapter = useRef(0);
  /** A click's destination: scroll-chosen targets wait until it lands. */
  const navigating = useRef<Place | "skip" | null>(null);
  const alive = useRef(true);
  /** The stage has read where the page is and taken its place there: scroll steers it from then on, not before. */
  const placed = useRef(false);
  const catchingUp = useRef(false);
  /** Set by a click or a key that asks for a place: focus follows there when the move lands. */
  const focusNext = useRef(false);
  /** A still coming up late, at rest (`settle`). */
  const revealing = useRef<Animation[]>([]);
  /** The visitor has gone back along the night at least once: from then on the way back is fetched as readily as the way on. */
  const wentBack = useRef(false);
  // Where the stage is, as the moves themselves know it (state catches up on the next render).
  const atRef = useRef<Place>(at);
  const movingRef = useRef(moving);

  const layers = (): Layers | null => {
    const ext = extRef.current;
    const extTop = extTopRef.current;
    const dawnExt = dawnExtRef.current;
    const dawnBg = dawnBgRef.current;
    if (!ext || !extTop || !dawnExt || !dawnBg) return null;
    return { ext, extTop, dawnExt, dawnBg };
  };
  /** Which open floor a place is on (0 the ground floor). */
  const sceneOf = (p: Place): number => Math.max(0, diveFloor(p, storyRef.current.floor));
  /** Where the open guest floor's camera stops: over the arrival's room, at the request's door, or back for the whole floor. */
  const stopOf = (p: Place): Stop =>
    p === "room" ? roomStop(storyRef.current.arrivalRoom) : p === "request" ? doorStop(storyRef.current.requestRoom) : floorOverview();
  /** The open floor's layer for a place: a detour (even onto the story's floor, as it stood at 00:40) has its own. */
  const cutFor = (p: Place): HTMLElement | null =>
    p.startsWith("floor:") ? cutNRef.current : sceneOf(p) > 0 ? cutSRef.current : cut0Ref.current;

  const size = () => {
    const r = stageRef.current?.getBoundingClientRect();
    return { W: r?.width || window.innerWidth, H: r?.height || window.innerHeight };
  };
  const phone = () => window.matchMedia("(max-width: 767px)").matches;
  /** The frame the walk's pictures fill: it covers the stage, as a wide picture or an upright one. */
  const frameOf = () => {
    const { W, H } = size();
    const f = framingOf(W, H);
    return { f, W, H, box: cover(FRAME[f].w / FRAME[f].h, W, H) };
  };

  /** The open floor's camera for a place. */
  const camFor = (p: Place): Cam => {
    const { f, W, H, box } = frameOf();
    // The ground floor's picture sits exactly under the first frame of the clips that begin on it (walk.ts OPEN).
    if (!p.startsWith("floor:") && sceneOf(p) === 0) return onto(OPEN[f], box, vb(cutawayViewBox(0)), W, H);
    const s = stopOf(p);
    const narrow = phone();
    // A phone's stage is narrow and the floor is wide: it comes much closer there, to sit between the words and the card.
    const focus: [number, number] = narrow ? [0.5, 0.4] : [0.5, 0.42];
    return cameraAt(s.at, s.zoom * (narrow ? 1.9 : 1), vb(cutawayViewBox(sceneOf(p))), W, H, focus);
  };

  /** A place's open floor as it sits in the tower outside: where a dive into it starts. */
  const seatFor = (p: Place): Cam => {
    const { W, H } = size();
    const cs = stageRef.current ? getComputedStyle(stageRef.current) : null;
    const v = (name: string, or: number) => (cs ? parseFloat(cs.getPropertyValue(name)) : NaN) || or;
    // model.css sets the model on the stage with these three numbers.
    const fit: Fit = { s: v("--mx-s", 1), tx: v("--mx-tx", 0), ty: v("--mx-ty", 0) };
    const n = sceneOf(p);
    return seated(vb(cutawayViewBox(n)), vb(EXTERIOR_VIEWBOX), floorSeat(n), fit, W, H);
  };
  /** Open a place's floor in the tower, as the place shows it. */
  const openFor = (p: Place) => {
    setOpen(sceneOf(p));
    setOpenIn(p === "room" || p === "request");
  };

  const hurried = () => director.current.hurried || catchingUp.current;
  /** Run a set of animations to their end. `quick`: a zoom that a clip carries on runs a little faster. */
  const track = (list: Animation[], quick = 1) => {
    running.current = list;
    const rate = hurried() ? HURRY : quick;
    if (rate !== 1) hurry(list, rate);
    return settled(list);
  };

  /* ── The walk at eye level: clips where there are clips, light where there are not ── */

  const walking = () => walkRef.current?.style.opacity === UP;
  const hideCuts = () => {
    for (const c of [cut0Ref.current, cutSRef.current, cutNRef.current]) if (c) c.style.opacity = String(HIDE);
  };
  /** Play a clip of the walk to its end. False, at once, if it cannot be played: then the move is made through light. */
  const film = async (c: WalkClip | null, onStart: () => void = () => {}) => {
    const played = !!c && !!player.current && (await player.current.play(c, hurried() ? HURRY : 1, onStart));
    if (played) tally("clip");
    return played;
  };
  /** A clip has ended on its last frame, and the still it ends on is up underneath: let the clip go. */
  const handover = async () => {
    const c = clipsRef.current;
    if (c) await track(fade(c, SHOW, HIDE, 220));
    player.current?.rest();
    if (c) c.style.opacity = "";
  };
  /** A cut through light: the stage goes up into light, `swap` changes what is under it, and it comes back down. */
  const through = async (swap: () => void) => {
    const flash = flashRef.current;
    if (!flash) return swap();
    tally("light");
    await track(fade(flash, HIDE, FLASH, FLASH_UP_MS));
    swap();
    player.current?.rest();
    await track(fade(flash, FLASH, HIDE, FLASH_DOWN_MS));
  };

  /**
   * From an open floor's picture, on screen, to a place on it at eye level: down the clip that begins on that
   * picture (the front desk, the back office), or through light (the rooms upstairs). If the place's still has
   * not arrived yet, the open floor stays, and the still takes over when it has (`settle`).
   */
  const land = async (to: StopId, cut: HTMLElement) => {
    const w = walkRef.current;
    const p = player.current;
    if (!w || !p || !p.has(to)) return;
    const played = await film(openClip(to, true), () => {
      p.show(null);
      void fade(w, HIDE, SHOW, 180);
    });
    if (played) {
      p.show(to);
      cut.style.opacity = String(HIDE);
      await handover();
    } else
      await through(() => {
        p.show(to);
        w.style.opacity = UP;
        cut.style.opacity = String(HIDE);
      });
  };
  /** From a place at eye level back up to its open floor's picture, set at `cam`: up its clip, or through light. */
  const lift = async (from: StopId, cut: HTMLElement, cam: Cam) => {
    const w = walkRef.current;
    const p = player.current;
    cut.style.transform = css(cam);
    if (!w || !p || !walking()) {
      // The still never took over: the open floor is what is on screen already.
      cut.style.opacity = "1";
      return;
    }
    if (await film(openClip(from, false))) {
      cut.style.opacity = "1";
      p.show(null);
      // The clip's last frame is the open floor's own picture: it fades while the zoom out gathers speed under it,
      // rather than holding the camera still for the length of the fade.
      void settled(fade(w, SHOW, HIDE, 220)).then(() => p.rest());
    } else
      await through(() => {
        cut.style.opacity = "1";
        p.show(null);
        w.style.opacity = String(HIDE);
      });
  };
  /** Between two places at eye level: along the clip that joins them, or through light. */
  const travel = async (from: StopId, to: StopId) => {
    const w = walkRef.current;
    const p = player.current;
    if (!w || !p) return;
    if (!p.has(to)) {
      // Its still has not arrived: the place's open floor stands in, as it does after a dive, and `settle` brings
      // the still up when it has. (Never the last place's picture under this place's words.)
      const cut = cutFor(to);
      if (!cut) return;
      await through(() => {
        hideCuts();
        cut.style.transform = css(camFor(to));
        cut.style.opacity = "1";
        p.show(null);
        w.style.opacity = String(HIDE);
      });
      return;
    }
    if (walking() && (await film(walkClip(from, to)))) {
      p.show(to);
      await handover();
    } else
      await through(() => {
        hideCuts();
        p.show(to);
        w.style.opacity = UP;
      });
  };
  /**
   * At rest somewhere: fetch the clips and stills most likely to be wanted next, and, at a place of the walk,
   * have its still up (it may arrive after the move did, or the stage may have loaded here).
   */
  const settle = (here: Place) => {
    const p = player.current;
    const w = walkRef.current;
    if (!p || !w) return;
    // What is likely next is fetched a moment after landing, not in the frame the place's words and card come up in.
    const [onward, back] = nextClips(here);
    window.setTimeout(() => {
      if (!alive.current || atRef.current !== here) return;
      p.prime(wentBack.current ? [onward, back] : [onward]);
      // The stills are small (25 to 70 KB each): the nearest first, then the rest, so that even a fling across
      // the night lands on a picture that is already here.
      const i = STOPS.indexOf(here as StopId);
      const near: (StopId | undefined)[] = isStop(here) ? [STOPS[i + 1], STOPS[i - 1]] : [here === "morning" ? "close" : "desk"];
      for (const s of new Set([...near, ...STOPS])) if (s) void p.still(s);
      // (Not while a move that has already left is playing: the morning asks again when it lands.)
      if ((here === "close" || here === "morning") && !movingRef.current) setDawnLife(true);
    }, 350);
    // The way back, for a visitor who stays: someone skimming forwards is not sent film for moves they will not make.
    window.setTimeout(() => {
      if (alive.current && atRef.current === here && !movingRef.current) p.prime([onward, back]);
    }, 4000);
    if (!isStop(here)) return;
    void p.still(here).then((ok) => {
      if (!ok || !alive.current || atRef.current !== here || movingRef.current) return;
      p.show(here);
      if (walking()) return;
      // Kept, so that a move which starts before it is done can let go of it (`run`): left to finish on its own,
      // it would bring the walk's layer up over wherever the camera had gone since.
      revealing.current = fade(w, HIDE, SHOW, 320);
      void settled(revealing.current).then(() => atRef.current === here && !movingRef.current && walking() && hideCuts());
    });
  };

  const arrive = (p: Place) => {
    setAt(p);
    setMoving(false);
    setHeading(null);
    atRef.current = p;
    movingRef.current = false;
    if (zone(p) === "inside") {
      setShown(p);
      // A resize or a turn of the phone during the move: the open floor's camera lands where the stage is now.
      const cut = cutFor(p);
      if (cut && !isStop(p)) cut.style.transform = css(camFor(p));
    } else {
      // Outside again: ready for the lobby, the lid on.
      setOpen(0);
      setOpenIn(false);
    }
    settle(p);
    if (p !== "hub") setPicked(null);
    ARRIVAL_CUES[p]?.();
    if (navigating.current === p) {
      navigating.current = null;
      // The visitor may have scrolled on while a click's move played: go to where the page is now.
      const i = targetIndex(scrollYProgress.get(), chapter.current);
      if (i !== chapter.current) {
        chapter.current = i;
        goRef.current(CHAPTERS[i]);
      }
    }
  };

  // One move, start to end, then whatever the director says next.
  const run = async (e: Extract<Effect, { type: "start" }>, catchUp = false) => {
    const l = layers();
    if (!l) return;
    setMoving(true);
    setHeading(director.current.run?.to ?? e.to);
    movingRef.current = true;
    catchingUp.current = catchUp;
    for (const a of revealing.current) a.cancel();
    revealing.current = [];
    // Out of the floor and the dawn touch different layers, so a two-step plan
    // (inside ↔ morning) plays both at once rather than one after the other.
    const r = director.current.run;
    const nextKind = r && r.index + 1 < r.kinds.length ? r.kinds[r.index + 1] : null;
    const paired = (e.kind === "diveOut" && nextKind === "dawn") || (e.kind === "undawn" && nextKind === "dive");
    const here = director.current.at;
    // The next place's words and card are set once the last ones have faded (220 ms), while the camera is on
    // its way: by then they are out of sight, and the move itself runs on the compositor, so the work of
    // building a card costs it nothing. (At the start it flashed the next caption; on arrival it cost a frame.)
    const coming = paired ? r?.to : e.to;
    if (coming && zone(coming) === "inside") window.setTimeout(() => alive.current && director.current.run && setShown(coming), 260);
    try {
      await play(e, l, paired, here);
    } catch (err) {
      // A move that fails must still end, or the director would wait on it for good.
      console.error(err);
    }
    if (!alive.current) return;
    if (!director.current.run) {
      // The director was set somewhere else while this move played: nothing follows from it, and the stage is at rest.
      setMoving(false);
      setHeading(null);
      movingRef.current = false;
      return;
    }
    // The paired step already played: step the director past it.
    if (paired) director.current = done(director.current)[0];
    const [next, effects] = done(director.current);
    director.current = next;
    let arrived = false;
    for (const ef of effects) {
      if (ef.type === "arrived") {
        arrived = true;
        arrive(ef.at);
      }
      if (ef.type === "start") void run(ef, arrived || catchUp);
    }
  };

  const play = async (e: Extract<Effect, { type: "start" }>, l: Layers, paired: boolean, here: Place) => {
    // A zoom to or from the open ground floor runs a little faster, and lands later, when its clip is here to
    // carry the move on.
    const quick = (p: Place, inward: boolean) => (player.current?.holds(openClip(p, inward)) ? WITH_CLIP : 1);
    switch (e.kind) {
      case "dive": {
        openFor(e.to);
        if (e.to.startsWith("floor:")) setDetour(sceneOf(e.to));
        await frames(3); // the opened model (and a detour's floor) are painted before the move starts
        const cut = cutFor(e.to);
        if (!cut) break;
        cue("whoosh");
        await track(dive(l, cut, seatFor(e.to), camFor(e.to), { flow: quick(e.to, true) > 1 }), quick(e.to, true));
        park(l);
        if (isStop(e.to)) {
          // The stage may have changed size on the way in (a phone's toolbar folding away): the open floor sits
          // under the clip's frame as that frame now is.
          cut.style.transform = css(camFor(e.to));
          await land(e.to, cut);
        }
        break;
      }
      case "diveOut": {
        openFor(e.from);
        await frames(3);
        const cut = cutFor(e.from);
        if (!cut) break;
        const cam = camFor(e.from);
        if (isStop(e.from)) await lift(e.from, cut, cam);
        cue(paired ? "swell" : "whoosh");
        // Out to the morning, the model at dawn comes up whole while the camera is still inside: the lid stays off.
        const fast = isStop(e.from) && player.current?.clips ? WITH_CLIP : 1;
        await track([...dive(l, cut, seatFor(e.from), cam, { reverse: true, lid: !paired, dawn: paired, flow: fast > 1 }), ...(paired ? dawn(l, DIVE_MS, 0.5) : [])], fast);
        if (paired) closeLid(l);
        break;
      }
      case "cut": {
        if (e.to.startsWith("floor:")) {
          setDetour(sceneOf(e.to));
          await frames(2);
        }
        // The caption and card change on arrival (arrive), never while the old ones are still fading out.
        if (isStop(here) && isStop(e.to)) {
          await travel(here, e.to);
          break;
        }
        const a = cutFor(here);
        const b = cutFor(e.to);
        const w = walkRef.current;
        const p = player.current;
        if (!b) break;
        if (isStop(e.to)) {
          // From a floor's board. To the ground floor: its open picture comes up, and the camera drops into it.
          // To a room upstairs: through light.
          if (a && a !== b && openClip(e.to, true)) {
            await track(crossfade(a, b, camFor(here), camFor(e.to)));
            await land(e.to, b);
          } else if (w && p?.has(e.to))
            await through(() => {
              hideCuts();
              p.show(e.to as StopId);
              w.style.opacity = UP;
            });
          else if (a && a !== b) await track(crossfade(a, b, camFor(here), camFor(e.to)));
          break;
        }
        if (isStop(here) && walking()) {
          // From a place at eye level to a floor's board.
          await through(() => {
            b.style.transform = css(camFor(e.to));
            b.style.opacity = "1";
            p?.show(null);
            if (w) w.style.opacity = String(HIDE);
          });
          break;
        }
        if (a && a !== b) await track(crossfade(a, b, camFor(here), camFor(e.to)));
        break;
      }
      case "dawn":
        cue("swell");
        await track(dawn(l));
        break;
      case "undawn": {
        if (paired) {
          openFor(e.to);
          if (e.to.startsWith("floor:")) setDetour(sceneOf(e.to));
          await frames(3);
        }
        const cut = paired ? cutFor(e.to) : null;
        // Into a floor from the morning, the night comes back first, before the lid has lifted far.
        await track(cut ? [...dusk(l, DIVE_MS, 0.3), ...dive(l, cut, seatFor(e.to), camFor(e.to), { dawn: true, flow: quick(e.to, true) > 1 })] : dusk(l), cut ? quick(e.to, true) : 1);
        if (cut) {
          park(l);
          if (isStop(e.to)) {
            cut.style.transform = css(camFor(e.to));
            await land(e.to, cut);
          }
        }
        break;
      }
    }
  };

  const go = (to: Place) => {
    const [next, e] = request(director.current, to);
    director.current = next;
    if (e.type === "hurry") {
      hurry(running.current);
      player.current?.hurry(HURRY);
    }
    if (e.type === "start") void run(e);
  };
  const goRef = useRef(go);
  goRef.current = go;

  /* ── Scroll chooses the chapter ── */
  const { scrollYProgress } = useScroll({ target: trackRef, offset: ["start start", "end end"] });
  useMotionValueEvent(scrollYProgress, "change", (v) => {
    // A scroll the browser restores can be reported before the stage has placed itself (below): a move started
    // then would be orphaned when it does, and the stage left "moving" for good (seen in Chromium on a reload).
    if (!placed.current || navigating.current) return;
    const i = targetIndex(v, chapter.current);
    if (i === chapter.current) return;
    if (i < chapter.current) wentBack.current = true;
    chapter.current = i;
    goRef.current(CHAPTERS[i]);
  });

  /** Where chapter i rests on the page. */
  const restY = (i: number) => {
    const t = trackRef.current;
    if (!t) return 0;
    const top = t.getBoundingClientRect().top + window.scrollY;
    return top + ((t.offsetHeight - window.innerHeight) * i) / (CHAPTERS.length - 1);
  };

  const navigate = useCallback((to: Place, i: number) => {
    focusNext.current = true;
    navigating.current = to;
    chapter.current = i;
    goRef.current(to);
    scrollToY(restY(i), { duration: 1.2 });
    // If the visitor takes over mid-way, scroll steers again soon anyway.
    window.setTimeout(() => {
      if (navigating.current === to) navigating.current = null;
    }, 6000);
  }, []);

  /** Into the lobby, or onto a guest floor's board: and from then on the night happens on that floor. */
  const enterFloor = (n: number) => {
    if (n === 0) return navigate("desk", 1);
    if (n > TOWER.floors) return;
    setStoryFloor(n);
    storyRef.current = storyOf(n);
    navigate(`floor:${n}`, 0);
  };
  // A mouse enters on its click; a finger picks a floor first and enters on a second tap.
  const tapFloor = (n: number, pointer: string) => (pointer === "mouse" || picked === n ? enterFloor(n) : setPicked(n));

  /* ── A page loaded mid-track starts where it is, without a move ── */
  useEffect(() => {
    alive.current = true;
    director.current = start();
    chapter.current = 0;
    atRef.current = "hub";
    movingRef.current = false;
    const w = walkRef.current;
    player.current = w ? createPlayer(w) : null;
    // Any floor may be chosen from the tower: have a guest floor's picture in hand before one is.
    void floorPictures(STORY_FLOOR);
    // Read from the page itself: the scroll's motion value has not measured anything yet.
    const t = trackRef.current;
    const span = t ? t.offsetHeight - window.innerHeight : 0;
    const i = targetIndex(t && span > 0 ? Math.min(1, Math.max(0, -t.getBoundingClientRect().top / span)) : 0, 0);
    const l = layers();
    if (i > 0 && l) {
      const place = CHAPTERS[i];
      chapter.current = i;
      director.current = { at: place, run: null, queued: null, hurried: false };
      atRef.current = place;
      const cut = cutFor(place);
      if (zone(place) === "inside" && cut) {
        // The open floor first; the place's own still takes over as soon as it is here (settle).
        l.ext.style.opacity = String(HIDE);
        l.extTop.style.opacity = String(HIDE);
        cut.style.opacity = "1";
        cut.style.transform = css(camFor(place));
        setShown(place);
      } else if (place === "morning") {
        l.dawnExt.style.opacity = String(SHOW);
        l.dawnBg.style.opacity = String(SHOW);
      }
      setAt(place);
      player.current?.frame(frameOf().f);
      settle(place);
    }
    placed.current = true;
    return () => {
      alive.current = false;
      placed.current = false;
      running.current.forEach((a) => a.cancel());
      player.current?.stop();
    };
    // Mount only: the scroll position at load.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reduced]);

  /* ── Once the page (and the intro, if it is drawing) has gone quiet: the night's screens, and the walk's first pictures ── */
  useEffect(() => {
    const intro = document.documentElement.getAttribute("data-clavis-intro") === "play";
    const t = window.setTimeout(() => {
      setCards(true);
      if (!movingRef.current) settle(atRef.current);
    }, intro ? Math.max(2500, 7500 - performance.now()) : 2500);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reduced]);

  /* ── After dark the hotel is awake: now and then a guest turns a light off, or one comes back on ── */
  useEffect(() => {
    if ((sky !== "night" && sky !== "dusk") || at !== "hub" || moving || still) return;
    let t = 0;
    const tick = () => {
      if (!document.hidden)
        setAsleep((was) => {
          // Mostly a light goes off; once a good few are, as often one comes back on.
          if (was.length > 3 && (was.length > LIT.length * 0.16 || Math.random() < 0.4)) {
            const i = Math.floor(Math.random() * was.length);
            return was.filter((_, j) => j !== i);
          }
          const lit = LIT.filter((k) => !was.includes(k));
          return lit.length ? [...was, lit[Math.floor(Math.random() * lit.length)]] : was;
        });
      t = window.setTimeout(tick, 1300 + Math.random() * 2600);
    };
    t = window.setTimeout(tick, 1600);
    return () => window.clearTimeout(t);
  }, [sky, at, moving, still]);

  /* ── The stage's size: the walk's frame covers it, and a resize at rest keeps the open floor's camera on its moment ── */
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    let last: Framing | null = null;
    const ro = new ResizeObserver(() => {
      const { f, box } = frameOf();
      // The frame is laid out in the still's own pixels and scaled onto its box of the stage (stage.css says why);
      // the marks, which are words, take the box itself.
      const fr = frameRef.current;
      const px = stillSize(f);
      if (fr) Object.assign(fr.style, { width: `${px.W}px`, height: `${px.H}px`, transform: `translate(${box.x}px, ${box.y}px) scale(${box.w / px.W})` });
      const mk = marksRef.current;
      if (mk) Object.assign(mk.style, { left: `${box.x}px`, top: `${box.y}px`, width: `${box.w}px`, height: `${box.h}px` });
      player.current?.frame(f);
      setFraming(f);
      const turned = last !== null && last !== f;
      last = f;
      if (movingRef.current) return; // a move lands on the stage as it then is (arrive)
      const here = atRef.current;
      // Outside there is no open floor on screen: both wait at the size they will first be shown.
      const cut = zone(here) === "inside" ? cutFor(here) : null;
      if (cut) cut.style.transform = css(camFor(here));
      // The ground floor and the story's floor wait, unseen, at the size they will first be shown: a browser draws
      // a layer for the scale it is at, and drawing one again at 1.5× in the first frame of a move is a dropped frame.
      if (cut0Ref.current && cut0Ref.current !== cut) cut0Ref.current.style.transform = css(camFor("desk"));
      if (cutSRef.current && cutSRef.current !== cut) cutSRef.current.style.transform = css(camFor("room"));
      // A phone turned on its side takes the other framing's pictures.
      if (turned) settle(here);
    });
    ro.observe(stage);
    return () => ro.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reduced]);

  /* ── On a phone the card, and the morning's phone, are scaled to the room they have ── */
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const slab = stage.querySelector<HTMLElement>(".mr-slab");
    const caption = stage.querySelector<HTMLElement>(".mr-inside-caption");
    const shade = stage.querySelector<HTMLElement>(".mr-shade");
    const brief = stage.querySelector<HTMLElement>(".mr-morning-brief");
    // Written on the element that uses it, and only when it changes: a custom property set on the stage itself
    // had WebKit restyle everything in it (up to 52 ms, measured), every time a move landed.
    const write = (el: HTMLElement, name: string, value: string) => {
      if (el.style.getPropertyValue(name) !== value) el.style.setProperty(name, value);
    };
    const fit = () => {
      const narrow = phone();
      const scale = (el: HTMLElement, room: number) => {
        const natural = el.offsetHeight;
        write(el, "--mr-fit", narrow && natural > 0 ? String(Math.min(1, Math.max(0.5, room / natural))) : "1");
      };
      // The card stands on its own bottom edge, under the caption; the morning's phone hangs from the asks above it.
      if (slab && caption) scale(slab, slab.offsetTop + slab.offsetHeight - (caption.offsetTop + caption.offsetHeight) - 10);
      // On a phone the shade under the caption is as tall as the caption, however long that runs.
      if (shade && caption) write(shade, "height", narrow ? `${caption.offsetTop + caption.offsetHeight + 90}px` : "");
      if (brief) scale(brief, stage.clientHeight - brief.offsetTop - 52);
    };
    fit();
    // A transform changes no one's size, so observing these cannot loop.
    const ro = new ResizeObserver(fit);
    for (const el of [stage, slab, caption, brief]) if (el) ro.observe(el);
    return () => ro.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reduced, shown]);

  /* ── After a click or a key, focus goes with the visitor to the place they asked for ── */
  useEffect(() => {
    if (moving || !focusNext.current) return;
    focusNext.current = false;
    const first = at === "hub" ? ".mr-enter" : at === "morning" ? ".mr-morning-cta a, .mr-morning-cta button" : ".mr-back";
    stageRef.current?.querySelector<HTMLElement>(first)?.focus({ preventScroll: true });
  }, [at, moving]);

  /* ── Keys step the night while the stage covers the screen ── */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const keys: Record<string, number> = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 };
      const step = keys[e.key];
      if (!step || e.metaKey || e.ctrlKey || e.altKey) return;
      const t = e.target as HTMLElement | null;
      if (t && t.closest("input, textarea, select, [role='tablist'], [contenteditable='true']")) return;
      const s = stageRef.current?.getBoundingClientRect();
      if (!s || s.top > 1 || s.bottom < window.innerHeight - 1) return;
      const i = Math.min(CHAPTERS.length - 1, Math.max(0, chapter.current + step));
      if (i === chapter.current) return;
      e.preventDefault();
      focusNext.current = true;
      scrollToY(restY(i), { duration: 0.9 });
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const skip = (e: ReactMouseEvent) => {
    e.preventDefault();
    const m = document.getElementById("modules");
    if (!m) return;
    navigating.current = "skip";
    scrollToY(m.getBoundingClientRect().top + window.scrollY, { duration: 1.2 });
    window.setTimeout(() => {
      if (navigating.current === "skip") navigating.current = null;
    }, 1600);
  };

  if (reduced) return <MarinaStatic />;

  const rest = !moving;
  const inside = zone(at) === "inside";
  const Morning = CARDS.morning;
  const words = captions(story);
  const captionOf = (p: Place): Caption | null => (p.startsWith("floor:") ? floorCaption(Number(p.slice(6))) : p === "hub" ? null : words[p as keyof typeof words]);
  const said = (p: Place): string => {
    const c = captionOf(p);
    return c ? `${c.log}. ${c.title} ${c.sub}${c.note ? ` ${c.note}` : ""}` : "";
  };
  // What Clavis knows about the room in the picture, pinned to it: the rooms are the story floor's own.
  const aspect = FRAME[framing].w / FRAME[framing].h;
  const marks = (
    [
      ["room", story.arrival, "Occupied"],
      ["request", story.request, "Asked for towels"],
    ] as const
  ).map(([stop, number, word]) => {
    const pin = project(STOP[stop][framing], aspect, MARK[stop][framing]);
    return (
      pin && (
        <span key={stop} className="mr-mark" data-stop={stop} style={{ left: `${pin[0] * 100}%`, top: `${pin[1] * 100}%`, ["--c" as string]: ROOM_COLOURS.occupied }}>
          <i />
          <b>{number}</b> {word}
        </span>
      )
    );
  });

  return (
    <Plate id="marina" tone="night" bare pinned>
      <noscript dangerouslySetInnerHTML={{ __html: NO_SCRIPT }} />
      <div ref={trackRef} className="mr-track">
        <div ref={stageRef} className="mr-stage" data-xray-skip data-at={at} data-state={rest ? "rest" : "moving"} data-framing={framing} data-still={still || undefined}>
          <div aria-hidden ref={dawnBgRef} className="mr-bg-dawn" />

          {/* The model outside. A dive opens a floor: below its sill, the open floor seated in the tower, and above it the lid that lifts. */}
          <div aria-hidden ref={extRef} className="mr-ext" data-asleep={asleep.length}>
            <Exterior variant={sky} part="base" open={open} checkedIn={openIn} picked={at === "hub" ? picked : null} story={at === "hub" ? story.floor : null} asleep={asleep} />
            <div ref={extTopRef} className="mr-ext-top">
              <Exterior variant={sky} part="top" open={open} picked={at === "hub" ? picked : null} story={at === "hub" ? story.floor : null} asleep={asleep} />
            </div>
            {/* What comes and goes on the forecourt, once the page has gone quiet: it keeps on through the zoom in, and is under way again before a zoom out (from inside, or from the morning) shows it. */}
            {cards && <Life sky={sky} live={(at === "hub" || heading === "hub" || (at === "morning" && heading !== null)) && !still} />}
          </div>
          <div aria-hidden ref={dawnExtRef} className="mr-ext-dawn">
            <Exterior variant="dawn" />
            {/* The dawn's own forecourt is built with the rest (`cards`), but its pictures are not asked for until the night is nearly over. */}
            {cards && <Life sky="dawn" live={(at === "morning" || heading === "morning") && !still} drawn={dawnLife} />}
          </div>

          {/* The open floors, and the camera across them. */}
          <div aria-hidden ref={cut0Ref} className="mr-cut">
            <Cutaway n={0} />
          </div>
          <div aria-hidden ref={cutSRef} className="mr-cut">
            <Cutaway n={story.floor} checkedIn />
          </div>
          {detour !== null && (
            <div aria-hidden ref={cutNRef} className="mr-cut">
              <Cutaway n={detour} />
            </div>
          )}

          {/* The walk at eye level: a still for each place the camera rests, and the clips that take it from one to the next. */}
          <div aria-hidden ref={walkRef} className="mr-walk">
            <div ref={frameRef} className="mr-walk-frame">
              {STOPS.map((s) => (
                <canvas key={s} data-stop={s} className="mr-still" />
              ))}
              <div ref={clipsRef} className="mr-clips">
                {[0, 1].map((k) => (
                  <video key={k} className="mr-clip" muted playsInline preload="auto" disablePictureInPicture disableRemotePlayback tabIndex={-1} />
                ))}
              </div>
              <Alive stop={rest && isStop(at) ? at : null} framing={framing} still={still} />
            </div>
            <div ref={marksRef} className="mr-marks">
              {marks}
            </div>
          </div>
          <div aria-hidden ref={flashRef} className="mr-flash" />

          {at === "hub" && rest && (
            <div className="mr-hits">
              <ExteriorHits onPick={setPicked} onTap={tapFloor} />
            </div>
          )}

          <div className="mr-inside" inert={!(inside && rest) || undefined}>
            <div aria-hidden className="mr-shade" />
            <div className="mr-inside-top">
              <button type="button" className="mr-back" onClick={() => navigate("hub", 0)}>
                <span aria-hidden>←</span> Back to the tower
              </button>
              <StillToggle still={still} onToggle={toggleStill} />
            </div>
            <div aria-hidden className="mr-inside-caption">
              <CaptionView c={captionOf(shown)} />
            </div>
            <div className="mr-slab">
              {shown.startsWith("floor:") && <FloorBoard n={Number(shown.slice(6))} onContinue={() => navigate("desk", 1)} />}
              {/* All four of the night's screens are built once (`cards`), then only shown and hidden: building one as it was needed cost WebKit a 30–40 ms frame each time. */}
              {STOPS.map((k) => {
                const Card = CARDS[k];
                return cards || shown === k ? (
                  <div key={k} hidden={shown !== k}>
                    <Card active={rest && at === k} reduced={false} floor={story.floor} />
                  </div>
                ) : null;
              })}
            </div>
          </div>

          <div className="mr-hub" inert={!(at === "hub" && rest) || undefined}>
            <div className="mr-hero">
              <span className="mr-chip">{HERO.chip}</span>
              <h1 className="mr-name">
                {/* eslint-disable-next-line @next/next/no-img-element -- the brand kit's outline logo */}
                <img src="/apps/clavis/brand/clavis-logo-reversed.svg" alt="Clavis" className="mr-logo" width={3086} height={695} />
              </h1>
              <p className="mr-tagline">{HERO.tagline}</p>
              <div className="mr-hero-cta">
                <ClavisWaitlistButton href={CLAVIS_DEMO_HREF} />
                <SoundToggle />
                <StillToggle still={still} onToggle={toggleStill} />
              </div>
            </div>
            <TonightPanel picked={picked} story={story.floor} onPick={setPicked} onEnter={enterFloor} shown={at === "hub" && rest} />
            <p aria-hidden className="mr-hint">
              {HERO.hint}
            </p>
          </div>

          <div className="mr-morning" inert={!(at === "morning" && rest) || undefined}>
            <div aria-hidden className="mr-morning-caption">
              <CaptionView c={words.morning} />
            </div>
            <div className="mr-morning-brief">
              <Morning active={at === "morning" && rest} reduced={false} />
            </div>
            <div className="mr-morning-cta">
              <ClavisWaitlistButton href={CLAVIS_DEMO_HREF} />
              <button type="button" className="mr-again" onClick={() => navigate("hub", 0)}>
                Choose another floor <span aria-hidden>↑</span>
              </button>
              <StillToggle still={still} onToggle={toggleStill} />
            </div>
          </div>

          {/* Where the walk has arrived, said once for a screen reader (the captions themselves are aria-hidden). */}
          <p className="sr-only" role="status">
            {rest ? said(at) : ""}
          </p>
          <p className="mr-note">
            <span className="mr-note-long">{NOTE.long}</span>
            <span className="mr-note-short">{NOTE.short}</span>
          </p>
          <a className="mr-skip" href="#modules" onClick={skip}>
            Skip the tour <span aria-hidden>↓</span>
          </a>
        </div>
      </div>

      {/* For screen readers: the night, read once. */}
      <ol className="mr-night sr-only">
        {(["desk", "room", "request", "close", "morning"] as const).map((k) => (
          <li key={k}>
            {words[k].log}. {words[k].title} {words[k].sub} {words[k].note}
          </li>
        ))}
      </ol>
    </Plate>
  );
}
