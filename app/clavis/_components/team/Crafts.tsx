"use client";

import Link from "next/link";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";

import { scrollToY } from "@/lib/scroll";
import { useReducedMotionSafe } from "@/lib/useReducedMotionSafe";

import { CRAFT, LAND, nameBox, rgbOf, type Act } from "./acts/stage";
import { DIRECTORS, teamPath } from "./directors";

/**
 * The people behind Clavis, each revealed by their own craft (the owner, 2026-12-01: "I need that wow factor … I am
 * expecting more"; they chose this over a kinetic sculpture and an unveiling, with no photos). One pinned stage, one
 * scroll gesture a person, the way a TV opening gives each of its cast a shot that says who they are:
 *
 *   01 Akash, Generated: his name is denoised out of static, step by step, and his bio streams in like a reply;
 *   02 Abishek, Arriving: his name clatters onto a split-flap arrivals board;
 *   03 Sivaram, Connected: a globe of 3,274 cities, arcs from Coimbatore to India, Europe and the US, and then the
 *      world's dots pour into his name;
 *   04 Harish, Decrypted: his name decrypts from ciphertext, stands as a wireframe, then inks in.
 *
 * Then the four names fall into Clavis's amber dot and the NIXE × AHG partnership draws itself (`lockup`). The acts
 * are in team/acts/, loaded as the stage nears; each plays on its own clock, and the pointer plays with each.
 *
 * Moving through it is the night's: while the stage is pinned, a wheel gesture, a swipe or a key steps one person,
 * and the rest of the gesture is swallowed; a step asked for while an act plays waits for it to land (DWELL after).
 * Past either end the page scrolls on. Under reduced motion it is a still list; without JS, the same (NO_SCRIPT).
 */

const LAST = DIRECTORS.length;
/** The part of the track the stops are spread over: the finale is reached before the stage lets go. */
const REACH = 0.9;
const DWELL = 700;
const pad = (n: number) => String(n).padStart(2, "0");
const craftOf = (i: number) => CRAFT[DIRECTORS[i].slug];
const landOf = (i: number) => (i >= LAST ? LAND.finale : LAND[craftOf(i).act]);
const onGL = (i: number) => i < LAST && (craftOf(i).act === "generated" || craftOf(i).act === "connected");
/** The stop the scroll is at: the nearest, with a margin so a small nudge back and forth changes nothing. */
const stopFor = (v: number, at: number) => {
  const f = Math.min(1, Math.max(0, v) / REACH) * LAST;
  return Math.abs(f - at) < 0.62 ? at : Math.round(f);
};
const scrollAt = (track: HTMLElement, i: number) =>
  track.getBoundingClientRect().top + window.scrollY + (i / LAST) * REACH * (track.offsetHeight - window.innerHeight);

/* Without JS there is no stage: the list shows, and the partnership under it, finished. */
const NO_SCRIPT =
  '<style>[data-theme="clavis"] .cf-still{display:block}[data-theme="clavis"] .cf-track{height:auto}[data-theme="clavis"] .cf-stage{position:static;height:auto;overflow:visible}[data-theme="clavis"] .cf-stage>:not(.cf-finale){display:none}[data-theme="clavis"] .cf-finale{position:static;opacity:1}[data-theme="clavis"] .cf-four,[data-theme="clavis"] .cf-dot{display:none}[data-theme="clavis"] .cf-sign{position:static;padding:48px 24px 96px}</style>';

export function Crafts({ lockup }: { lockup: ReactNode }) {
  const reduced = useReducedMotionSafe();
  const track = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const glc = useRef<HTMLCanvasElement>(null);
  const flat = useRef<HTMLCanvasElement>(null);
  const status = useRef<HTMLSpanElement>(null);
  const four = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState(0);
  const [run, setRun] = useState(0);
  const [gl, setGl] = useState<"wait" | "on" | "off">("wait");
  const [lockOn, setLockOn] = useState(false);
  const live = useRef({
    at: 0,
    acts: [] as (Act | null)[],
    landAt: 0,
    visible: false,
    playing: false,
    wants: false,
    raf: 0,
    queued: 0,
    entering: false,
  });
  const kickRef = useRef(() => {});

  useEffect(() => {
    if (reduced) return;
    const s = live.current;
    const tr = track.current!;
    const st = stage.current!;
    const glCanvas = glc.current!;
    const c2 = flat.current!;
    let gone = false;
    let lockTimer = 0;
    let later = 0;
    let renderer: {
      setPixelRatio(r: number): void;
      setSize(w: number, h: number, style: boolean): void;
      dispose(): void;
    } | null = null;

    const tick = (t: number) => {
      s.raf = 0;
      const a = s.at < LAST ? s.acts[s.at] : null;
      if (a && s.wants) s.wants = a.frame(t);
      if (s.visible && s.wants) s.raf = requestAnimationFrame(tick);
    };
    const kick = () => {
      s.wants = true;
      if (!s.raf && s.visible) s.raf = requestAnimationFrame(tick);
    };
    kickRef.current = kick;

    /** Puts the stage at stop i and plays its act from the start. */
    const begin = (i: number) => {
      s.at = i;
      setAt(i);
      setRun((r) => r + 1);
      const now = performance.now();
      s.landAt = now + landOf(i);
      window.clearTimeout(lockTimer);
      setLockOn(false);
      if (status.current) status.current.textContent = "";
      if (i >= LAST) lockTimer = window.setTimeout(() => setLockOn(true), 1900);
      else s.acts[i]?.start(now);
      kick();
    };

    const size = () => {
      const w = st.clientWidth;
      const h = st.clientHeight;
      if (!w || !h) return;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      renderer?.setPixelRatio(dpr);
      renderer?.setSize(w, h, false);
      c2.width = Math.round(w * dpr);
      c2.height = Math.round(h * dpr);
      const box = nameBox(w, h);
      s.acts.forEach((a) => a?.resize(w, h, dpr, box));
      // An act that had landed is redrawn finished; one still playing carries on.
      if (performance.now() >= s.landAt) s.acts[s.at]?.rest();
      kick();
    };
    const ro = new ResizeObserver(size);
    ro.observe(st);

    /* The acts load as the stage nears: three.js (already in /clavis for the night) and the fonts the names are set
       in. Making them is cut into four steps (the module; the renderer and the acts; their sizes, which draw the
       board's letters and Akash's mask; and `warm`, which compiles and draws each act's first frame off screen), and
       each waits for the scroll to rest, or goes if the stage is about to show. Each step is a task of its own (the
       wait always starts on a timer: a promise that settles at once runs on in the same task, and the scroll event
       for a move comes a frame after the move). All in one go they held a scroll frame for 78 to 183 ms in Chromium
       and 100 to 200 ms in WebKit. */
    let lastScroll = 0;
    let wait = 0;
    const rest = () =>
      new Promise<void>((done) => {
        const check = () => {
          if (gone) return;
          if (tr.getBoundingClientRect().top < window.innerHeight * 1.1 || performance.now() - lastScroll >= 180) done();
          else wait = window.setTimeout(check, 100);
        };
        wait = window.setTimeout(check, 120);
      });
    const near = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        near.disconnect();
        void create();
      },
      { rootMargin: "300% 0px" },
    );
    near.observe(tr);
    const create = async () => {
      const root = getComputedStyle(document.documentElement);
      const family = root.getPropertyValue("--font-jakarta").trim() || "sans-serif";
      const mono = root.getPropertyValue("--font-jetbrains").trim() || "monospace";
      await Promise.all([document.fonts.load(`800 100px ${family}`), document.fonts.load(`500 20px ${mono}`)]).catch(() => null);
      await rest();
      const m = await import("./acts");
      if (gone) return;
      await rest();
      const r = m.glRenderer(glCanvas);
      renderer = r;
      const g2 = c2.getContext("2d")!;
      const ink = rgbOf(getComputedStyle(st).backgroundColor);
      const onStatus = (text: string) => {
        if (status.current) status.current.textContent = text;
      };
      const acts = DIRECTORS.map((d) => {
        const first = d.given.toUpperCase();
        const last = d.family.toUpperCase();
        switch (CRAFT[d.slug].act) {
          case "generated":
            return r ? m.generated(r, { first, last, family, ink, onStatus }) : null;
          case "connected":
            return r ? m.connected(r, { first, last, family, onStatus }) : null;
          case "arriving":
            return m.arriving(g2, { first, last, role: d.role.toUpperCase(), family, onStatus });
          case "decrypted":
            return m.decrypted(g2, { first, last, family, mono, onStatus });
        }
      });
      await rest();
      if (gone) return acts.forEach((a) => a?.dispose());
      s.acts = acts;
      setGl(r ? "on" : "off");
      size();
      await rest();
      if (gone) return;
      s.acts.forEach((a) => a?.warm?.());
      if (s.playing) begin(s.at);
    };

    // The act in view plays from its start; leaving the stage stops the clock, and coming back plays it again.
    const seen = new IntersectionObserver(
      ([e]) => {
        s.visible = e.isIntersecting;
        if (!e.isIntersecting) {
          s.playing = false;
          cancelAnimationFrame(s.raf);
          s.raf = 0;
          return;
        }
        if (e.intersectionRatio >= 0.6 && !s.playing) {
          s.playing = true;
          begin(s.at);
        } else kick();
      },
      { threshold: [0, 0.6] },
    );
    seen.observe(st);

    const onScroll = () => {
      lastScroll = performance.now();
      const r = tr.getBoundingClientRect();
      const next = stopFor(-r.top / Math.max(1, tr.offsetHeight - window.innerHeight), s.at);
      // A scroll coming in from above stops at Akash however far its momentum carries: the stage is pinned there,
      // so the page's position inside the track never shows.
      if (next !== s.at && !(s.entering && s.at === 0)) begin(next);
    };
    window.addEventListener("scroll", onScroll, { passive: true });

    /* One gesture, one person (the night's rule, which the owner asked for). While the stage is pinned, a wheel
       gesture, a swipe or a key steps one stop and the page is set at it; the rest of the gesture is swallowed.
       A step asked for while an act plays is remembered and taken once it has landed and held for DWELL. A gesture
       that was already going when the stage pinned is taken over and stops at the stop it reached, so a long scroll
       in never flies past Akash. Coming up from below, the gesture brings the page to the finale. */
    const pinned = () => {
      const r = tr.getBoundingClientRect();
      return r.top <= 1 && r.bottom >= window.innerHeight - 1;
    };
    const stepBy = (dir: number): boolean => {
      const next = s.at + dir;
      const inside = next >= 0 && next <= LAST;
      if (performance.now() < s.landAt) {
        if (inside) {
          s.queued = dir;
          window.clearTimeout(later);
          later = window.setTimeout(
            () => {
              if (s.queued !== dir) return;
              s.queued = 0;
              if (pinned()) stepBy(dir);
            },
            s.landAt - performance.now() + DWELL,
          );
        }
        return true;
      }
      window.clearTimeout(later);
      s.queued = 0;
      if (!inside) return false;
      s.entering = false;
      scrollToY(scrollAt(tr, next), { immediate: true });
      return true;
    };
    const w = { last: -1e9, mag: 0, dir: 0, falling: false, owned: false };
    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
      const dir = Math.sign(e.deltaY);
      if (!dir) return;
      const mag = Math.abs(e.deltaY) * (e.deltaMode === 1 ? 16 : 1);
      // A new gesture: after a pause, the other way, or a fresh push on top of a momentum that was dying away.
      const fresh = e.timeStamp - w.last > 200 || dir !== w.dir || (w.falling && mag > 2 * w.mag && mag > 20);
      w.falling = !fresh && (w.falling || mag < 0.9 * w.mag);
      Object.assign(w, { last: e.timeStamp, mag, dir });
      const r = tr.getBoundingClientRect();
      if (fresh) {
        s.entering = dir > 0 && r.top > 1;
        if (pinned()) w.owned = stepBy(dir);
        else if (dir < 0 && r.bottom < window.innerHeight && r.bottom > 0) {
          w.owned = true;
          scrollToY(r.bottom + window.scrollY - window.innerHeight, {
            duration: 0.9,
          });
        } else w.owned = false;
      } else if (!w.owned && dir > 0 && pinned()) {
        // A scroll in from above has reached the stage: it stops here.
        w.owned = true;
        scrollToY(scrollAt(tr, s.at), { immediate: true });
      }
      if (!w.owned) return;
      e.preventDefault();
      e.stopPropagation();
    };
    const touch = { y: 0, owned: null as boolean | null, stepped: false };
    const onTouchStart = (e: TouchEvent) => {
      Object.assign(touch, {
        y: e.touches[0].clientY,
        owned: null,
        stepped: false,
      });
      s.entering = tr.getBoundingClientRect().top > 1;
    };
    const onTouchMove = (e: TouchEvent) => {
      if (e.touches.length > 1) return;
      const dy = touch.y - e.touches[0].clientY;
      if (touch.owned === null) {
        if (Math.abs(dy) < 6) return;
        const next = s.at + Math.sign(dy);
        touch.owned = pinned() && (performance.now() < s.landAt || (next >= 0 && next <= LAST));
      }
      if (!touch.owned) return;
      e.preventDefault();
      if (!touch.stepped && Math.abs(dy) > 28) touch.stepped = stepBy(Math.sign(dy));
    };
    const KEYS: Record<string, number> = {
      ArrowDown: 1,
      PageDown: 1,
      " ": 1,
      ArrowUp: -1,
      PageUp: -1,
    };
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (e.altKey || e.ctrlKey || e.metaKey || el?.closest("input, textarea, select, button, [contenteditable]")) return;
      const dir = KEYS[e.key] ? KEYS[e.key] * (e.key === " " && e.shiftKey ? -1 : 1) : 0;
      if (!dir || !pinned() || !stepBy(dir)) return;
      e.preventDefault();
    };
    const opts = { capture: true, passive: false } as const;
    document.addEventListener("wheel", onWheel, opts);
    document.addEventListener("touchstart", onTouchStart, {
      capture: true,
      passive: true,
    });
    document.addEventListener("touchmove", onTouchMove, opts);
    document.addEventListener("keydown", onKey, true);

    return () => {
      gone = true;
      ro.disconnect();
      near.disconnect();
      seen.disconnect();
      cancelAnimationFrame(s.raf);
      s.raf = 0;
      window.clearTimeout(lockTimer);
      window.clearTimeout(later);
      window.clearTimeout(wait);
      window.removeEventListener("scroll", onScroll);
      document.removeEventListener("wheel", onWheel, opts);
      document.removeEventListener("touchstart", onTouchStart, {
        capture: true,
      });
      document.removeEventListener("touchmove", onTouchMove, opts);
      document.removeEventListener("keydown", onKey, true);
      s.acts.forEach((a) => a?.dispose());
      s.acts = [];
      renderer?.dispose();
    };
  }, [reduced]);

  // The finale: each name falls to the middle, where the dot is.
  useLayoutEffect(() => {
    const row = four.current;
    if (at !== LAST || !row) return;
    const box = row.getBoundingClientRect();
    const mid = box.left + box.width / 2;
    for (const el of Array.from(row.children) as HTMLElement[]) {
      const r = el.getBoundingClientRect();
      el.style.setProperty("--dx", `${mid - (r.left + r.width / 2)}px`);
    }
  }, [at]);

  if (reduced) return <Still lockup={lockup} />;

  const d = at < LAST ? DIRECTORS[at] : null;
  const craft = d ? CRAFT[d.slug] : null;
  const point = (x: number, y: number) => {
    live.current.acts[live.current.at]?.pointer(x, y);
    kickRef.current();
  };
  return (
    <div className="cf">
      <noscript dangerouslySetInnerHTML={{ __html: NO_SCRIPT }} />
      <Still className="cf-still" />
      <div ref={track} className="cf-track">
        <div
          ref={stage}
          className="cf-stage"
          data-at={at}
          data-gl={gl}
          data-canvas={!d ? "none" : onGL(at) ? (gl === "off" ? "none" : "gl") : "2d"}
          onPointerMove={(e) => {
            if (e.pointerType === "touch") return;
            const r = e.currentTarget.getBoundingClientRect();
            point(e.clientX - r.left, e.clientY - r.top);
          }}
          onPointerLeave={() => point(NaN, NaN)}
          onPointerDown={(e) => {
            if (e.pointerType !== "touch") return;
            const r = e.currentTarget.getBoundingClientRect();
            point(e.clientX - r.left, e.clientY - r.top);
            window.setTimeout(() => point(NaN, NaN), 450);
          }}
        >
          <canvas ref={glc} className="cf-gl" aria-hidden />
          <canvas ref={flat} className="cf-2d" aria-hidden />
          {d && gl === "off" && onGL(at) && (
            <p className="cf-plain" aria-hidden>
              {d.given}
              <span>{d.family}</span>
            </p>
          )}
          <div className="cf-head">
            <p className="cf-kicker">
              The people behind Clavis <span>{d ? `${pad(at + 1)} / ${pad(LAST)}` : ""}</span>
            </p>
            <p className="cf-craft" hidden={!craft}>
              <i aria-hidden />
              {craft?.label}
              <span ref={status} className="cf-status" />
            </p>
            <button
              type="button"
              className="cf-skip"
              onClick={() => {
                const tr = track.current;
                if (tr) scrollToY(tr.getBoundingClientRect().bottom + window.scrollY, { immediate: true });
              }}
            >
              Skip <span aria-hidden>↓</span>
            </button>
          </div>
          {d && craft && (
            <div key={`${at}.${run}`} className="cf-details" style={{ "--in": `${landOf(at)}ms` } as CSSProperties}>
              <h3 className="sr-only">{d.name}</h3>
              <p className="cf-role">{d.role}</p>
              {craft.act === "generated" ? <Streamed text={d.bio} after={landOf(at)} /> : <p className="cf-bio">{d.bio}</p>}
              <Link href={teamPath(d.slug)} className="cf-card" data-cursor="Their card">
                Their card <span aria-hidden>→</span>
              </Link>
            </div>
          )}
          <div className="cf-progress" role="group" aria-label="The team">
            {DIRECTORS.map((p, i) => (
              <button
                key={p.slug}
                type="button"
                className="cf-seg"
                data-state={i < at ? "done" : i === at ? "now" : "next"}
                aria-current={i === at || undefined}
                aria-label={p.name}
                style={{ "--land": `${landOf(i)}ms` } as CSSProperties}
                onClick={() => track.current && scrollToY(scrollAt(track.current, i), { immediate: true })}
              >
                <span key={i === at ? run : -1} className="cf-seg-bar" />
                <span className="cf-seg-name">{p.given}</span>
              </button>
            ))}
          </div>
          <div className="cf-finale" data-on={at === LAST || undefined}>
            <div ref={four} className="cf-four" aria-hidden>
              {DIRECTORS.map((p, i) => (
                <span key={p.slug} style={{ "--i": i } as CSSProperties}>
                  <span>{p.given}</span>
                </span>
              ))}
            </div>
            <span className="cf-dot" aria-hidden />
            <div className="cs-sign cf-sign" data-on={lockOn || undefined}>
              <div aria-hidden className="cs-bloom" />
              {lockup}
            </div>
          </div>
          <p className="sr-only" aria-live="polite">
            {d ? `${pad(at + 1)} of ${pad(LAST)}: ${d.name}, ${d.role}` : "A NIXE × AHG partnership"}
          </p>
        </div>
      </div>
    </div>
  );
}

/** Akash's bio, streamed in a word at a time once his name is clean, like a model's reply. */
function Streamed({ text, after }: { text: string; after: number }) {
  const words = useMemo(() => text.split(" "), [text]);
  const [n, setN] = useState(0);
  useEffect(() => {
    let i = 0;
    let id = 0;
    const t = window.setTimeout(() => {
      id = window.setInterval(() => {
        setN(++i);
        if (i >= words.length) window.clearInterval(id);
      }, 55);
    }, after);
    return () => {
      window.clearTimeout(t);
      window.clearInterval(id);
    };
  }, [words, after]);
  return (
    <p className="cf-bio">
      <span className="sr-only">{text}</span>
      <span aria-hidden>
        {words.slice(0, n).join(" ")}
        {n < words.length && <span className="cf-caret" />}
      </span>
    </p>
  );
}

/** The four, still: under reduced motion, and (as .cf-still) without JS. */
function Still({ className, lockup }: { className?: string; lockup?: ReactNode }) {
  return (
    <div className={className}>
      <ol className="cf-list">
        {DIRECTORS.map((d) => (
          <li key={d.slug}>
            <p className="cf-list-craft">{CRAFT[d.slug].label}</p>
            <h3 className="cf-list-name">
              <Link href={teamPath(d.slug)}>
                {d.given} <span>{d.family}</span>
              </Link>
            </h3>
            <p className="cf-role">{d.role}</p>
            <p className="cf-bio">{d.bio}</p>
            <Link href={teamPath(d.slug)} className="cf-card">
              Their card <span aria-hidden>→</span>
            </Link>
          </li>
        ))}
      </ol>
      {lockup && (
        <div className="cs-sign" data-on>
          <div aria-hidden className="cs-bloom" />
          {lockup}
        </div>
      )}
    </div>
  );
}
