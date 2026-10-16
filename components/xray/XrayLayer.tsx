"use client";

import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";

import { classify } from "@/components/xray/classify";
import { XrayOverlay, type Boot, type SheetInfo } from "@/components/xray/XrayOverlay";
import { whenIntroHandsOver } from "@/lib/intro";
import { checkThemeMarker } from "@/lib/theme";
import { setXray } from "@/lib/xray";

/**
 * Site-wide X-ray mode. Mounted once in the root layout, so it works on every
 * page (and survives client-side navigation: an X-rayed page stays X-rayed).
 *
 * Triggers
 *   - HOLD X: on while held, off on release. Ignored in form fields, with
 *     modifiers, on auto-repeat, and while the cold open is playing (any key
 *     skips the cold open; that press is the skip).
 *   - Esc exits, whatever turned it on.
 *   - The dock (bottom-right on every page) toggles it, and is the only
 *     trigger on touch. It grows into the drawing's title block while on.
 *   - Losing focus with X held turns it off, since the keyup never arrives.
 *
 * Transition
 *   A View Transition whose new snapshot opens as a circle from the pointer
 *   (650ms), or whose old snapshot closes back into it (320ms), both on the
 *   site's out-quint, so the page answers on the first frame either way. A
 *   compass rides the edge. When the pointer is looking through a lens, the
 *   circle starts as that lens and grows (or closes back into it), so the
 *   loupe you were holding becomes the whole drawing.
 *
 *   The clip and the compass are stepped by one frame loop from one clock, so
 *   the edge can never run ahead of the page it reveals. A scroll that starts
 *   mid-wipe ends the wipe at once (the outside of the circle is a frozen
 *   snapshot and would slide against the live inside), and a press made while
 *   the page is still moving switches without one.
 *
 *   Instant without the API and under reduced motion. The class, the
 *   nixe:xray event and the overlay all change inside the transition's update,
 *   so the first frame of the wipe is already the finished drawing.
 *
 * While off it costs the key, pointer and scroll listeners (each writes one
 * number), two IntersectionObservers on the footer, and the dock. No overlay
 * DOM, no frame loop.
 */

const HINT_KEY = "nixe-xray-hint";
const IN_MS = 650;
const OUT_MS = 320;
/** --ease-out (out-quint): moves on the first frame, then settles. */
const EASE = "cubic-bezier(0.22, 1, 0.36, 1)";
/** A press this soon after the page last scrolled switches without a wipe. */
const SCROLL_QUIET_MS = 140;

type Source = "key" | "button";
type Pt = { x: number; y: number };
/**
 * One wipe. `r` is the full radius (to the farthest corner), `r0` the small
 * end: 0 at a point, or a lens's radius when it grows out of (or closes into)
 * one. `ang` is the radius dimension's bearing, toward the farthest corner.
 */
type Ring = { dir: "in" | "out"; x: number; y: number; r: number; r0: number; ang: number; id: number };
type RingParts = {
  g: SVGGElement | null;
  hud: SVGGElement | null;
  arm: SVGLineElement | null;
  head: SVGPathElement | null;
  chip: SVGGElement | null;
  text: SVGTextElement | null;
};

/**
 * The X key: the character x on Latin layouts (so Dvorak and AZERTY users
 * press the key that says X), and the physical X key on layouts that do not
 * type Latin letters at all.
 */
const isX = (e: KeyboardEvent) =>
  e.key === "x" || e.key === "X" || (e.code === "KeyX" && !/^[a-z]$/i.test(e.key));

const isEditable = (t: EventTarget | null) => {
  const el = t instanceof Element ? t : null;
  const a = document.activeElement;
  const probe = (n: Element | null) =>
    !!n?.closest('input, textarea, select, [contenteditable=""], [contenteditable="true"], [contenteditable="plaintext-only"]');
  return probe(el) || probe(a);
};

const clamp01 = (t: number) => (t < 0 ? 0 : t > 1 ? 1 : t);
const fx = (n: number) => n.toFixed(1);

/**
 * The lens a point is looking through, if any: a roaming loupe (Lens.tsx) or
 * the 3D hero's lens, shown, round, and containing the point.
 */
function lensAt(p: Pt): (Pt & { r: number }) | null {
  const els = document.querySelectorAll<HTMLElement>(".lens.is-on, .hero-lens.is-on");
  for (const el of Array.from(els)) {
    if (el.closest("[data-xray-skip]")) continue;
    const v = el as HTMLElement & { checkVisibility?: (o?: object) => boolean };
    if (v.checkVisibility && !v.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
    const b = el.getBoundingClientRect();
    // Round lenses only: an X-rayed lens is laid over its whole stage.
    if (b.width < 40 || Math.abs(b.width - b.height) > 2) continue;
    const c = { x: b.left + b.width / 2, y: b.top + b.height / 2, r: b.width / 2 };
    if (Math.hypot(p.x - c.x, p.y - c.y) <= c.r) return c;
  }
  return null;
}

/**
 * A title-block value that is printed rather than swapped: when it changes,
 * the new text runs out left to right behind a cursor, like the plotter
 * lettering it. Instant under reduced motion.
 */
function Printed({ text, reduced }: { text: string; reduced: boolean }) {
  const [shown, setShown] = useState(text);
  const last = useRef(text);
  useEffect(() => {
    if (text === last.current) return;
    last.current = text;
    if (reduced) {
      setShown(text);
      return;
    }
    const t0 = performance.now();
    let raf = 0;
    const step = () => {
      const k = Math.min(text.length, Math.floor((performance.now() - t0) / 22) + 1);
      setShown(k < text.length ? `${text.slice(0, k)}_` : text);
      if (k < text.length) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [text, reduced]);
  return <>{shown}</>;
}

function Crosshair() {
  return (
    <svg className="xr-cross" viewBox="0 0 14 14" fill="none" aria-hidden>
      <circle cx="7" cy="7" r="4.25" stroke="currentColor" />
      <path d="M7 0V4.5M7 9.5V14M0 7H4.5M9.5 7H14" stroke="currentColor" />
    </svg>
  );
}

/** A protractor bezel: a tick every 2°, longer every 10°, longest every 30°. */
function bezelPath(cx: number, cy: number, r: number, inward: boolean): string {
  let d = "";
  for (let deg = 0; deg < 360; deg += 2) {
    const len = deg % 30 === 0 ? 18 : deg % 10 === 0 ? 10 : 5;
    const a = (deg * Math.PI) / 180;
    const c = Math.cos(a);
    const s = Math.sin(a);
    const r0 = inward ? r - len : r;
    const r1 = inward ? r : r + len;
    d += `M${fx(cx + r0 * c)} ${fx(cy + r0 * s)}L${fx(cx + r1 * c)} ${fx(cy + r1 * s)}`;
  }
  return d;
}

/**
 * The wipe is drawn the way a draughtsman draws a circle: a compass. A centre
 * mark where it started, a hot edge with a graduated bezel, and a radius
 * dimension whose value runs with the edge.
 *
 * Mounted inside the transition's update and painted by the same frame loop
 * that steps the clip (`paintRing`), so the edge sits on the clip every frame.
 * The edge and bezel scale as one group; the dimension is unscaled and placed
 * each frame, so its type stays legible.
 */
function WipeRing({ ring, parts }: { ring: Ring; parts: React.RefObject<RingParts> }) {
  const inward = ring.dir === "in";
  // The ring is its own view-transition group (xray.css), drawn above both
  // snapshots, so the edge sits exactly on the clip and the bloom straddles
  // it in both directions.
  const { x, y, r } = ring;
  const band = `xr-band-${ring.id}`;
  const set = <K extends keyof RingParts>(k: K) => (el: RingParts[K]) => {
    parts.current[k] = el;
  };
  const s0 = inward ? Math.max(0.0005, ring.r0 / r) : 1;
  return (
    <svg className="xr-own xr-ring" aria-hidden>
      <defs>
        {/* The wavefront: light gathered behind the edge, brightest at it,
            so the drawing is lit as it is uncovered (and a frame of jitter
            between the edge and the page it reveals reads as light). In the
            page's drawing colour (the --xr-wave* tones, xray.css), set as
            style rather than as attributes so var() resolves. */}
        <radialGradient id={band} cx="50%" cy="50%" r="50%">
          <stop offset="0.86" style={{ stopColor: "var(--xr-wave)" }} stopOpacity="0" />
          <stop offset="0.965" style={{ stopColor: "var(--xr-wave-2)" }} stopOpacity={inward ? 0.2 : 0.12} />
          <stop offset="0.995" style={{ stopColor: "var(--xr-wave-lit)" }} stopOpacity={inward ? 0.5 : 0.2} />
          <stop offset="1" style={{ stopColor: "var(--xr-wave-hot)" }} stopOpacity={inward ? 0.55 : 0.2} />
        </radialGradient>
      </defs>
      <g
        ref={set("g")}
        transform={`matrix(${s0} 0 0 ${s0} ${fx(x * (1 - s0))} ${fx(y * (1 - s0))})`}
        style={{ opacity: 0 }}
      >
        {/* Bloom as stacked strokes rather than a blur: no filter to
            re-rasterise on every frame of the wipe. A white-hot core inside
            the saturated drawing colour reads as light on the pale sheets
            and the dark. */}
        <circle cx={x} cy={y} r={r} style={{ fill: `url(#${band})`, stroke: "none" }} />
        <circle className="xr-ring-b3" cx={x} cy={y} r={r} />
        <circle className="xr-ring-b2" cx={x} cy={y} r={r} />
        <circle className="xr-ring-b1" cx={x} cy={y} r={r} />
        <circle className="xr-ring-core" cx={x} cy={y} r={r} />
        <path className="xr-ring-bezel" d={bezelPath(x, y, r + 8, false)} />
      </g>
      <g ref={set("hud")} className="xr-ring-hud" style={{ opacity: 0 }}>
        <circle className="xr-ring-centre" cx={x} cy={y} r={3.5} />
        <path
          className="xr-ring-centre"
          d={`M${x - 13} ${y}H${x - 6}M${x + 6} ${y}H${x + 13}M${x} ${y - 13}V${y - 6}M${x} ${y + 6}V${y + 13}`}
        />
        <line ref={set("arm")} className="xr-ring-arm" x1={x} y1={y} x2={x} y2={y} />
        <path ref={set("head")} className="xr-ring-arrow" d="M0 0L-11 -4L-11 4Z" />
        <g ref={set("chip")} opacity={0}>
          <rect className="xr-ring-chip" x={-37} y={-10} width={74} height={20} />
          <text ref={set("text")} className="xr-ring-text" x={0} y={0.5}>
            R 0000
          </text>
        </g>
      </g>
    </svg>
  );
}

/**
 * Paints the compass at radius `rr`, `u` (0..1) of the way through the wipe's
 * time. In: it arrives on the first frame and fades once it is mostly past
 * the screen's edges. Out: it holds until it lands, then hands over to the
 * point (or the lens) it closed into.
 */
function paintRing(ring: Ring, p: RingParts, rr: number, u: number): void {
  const { g, hud } = p;
  if (!g || !hud) return;
  const s = Math.max(0.0005, rr / ring.r);
  g.setAttribute("transform", `matrix(${s} 0 0 ${s} ${fx(ring.x * (1 - s))} ${fx(ring.y * (1 - s))})`);
  const op =
    ring.dir === "in"
      ? clamp01(u / 0.03) * (1 - clamp01((u - 0.4) / 0.52))
      : 1 - clamp01((u - 0.7) / 0.3);
  const o = op.toFixed(3);
  g.style.opacity = o;
  hud.style.opacity = o;

  const c = Math.cos(ring.ang);
  const sn = Math.sin(ring.ang);
  const deg = (ring.ang * 180) / Math.PI;
  // Text reads left to right whichever way the arm points.
  const flip = c < 0;
  const ex = ring.x + rr * c;
  const ey = ring.y + rr * sn;
  p.arm?.setAttribute("x2", fx(ex));
  p.arm?.setAttribute("y2", fx(ey));
  p.head?.setAttribute("transform", `translate(${fx(ex)} ${fx(ey)}) rotate(${fx(deg)})`);
  // The reading sits on the dimension line inside the circle, and only
  // once there is room for it.
  const cr = rr > 112 ? rr - 56 : rr * 0.5;
  p.chip?.setAttribute(
    "transform",
    `translate(${fx(ring.x + cr * c)} ${fx(ring.y + cr * sn)}) rotate(${fx(flip ? deg + 180 : deg)})`,
  );
  p.chip?.setAttribute("opacity", fx(clamp01((rr - 48) / 64)));
  if (p.text) p.text.textContent = `R ${String(Math.round(rr)).padStart(4, "0")}`;
}

export function XrayLayer() {
  const path = usePathname() ?? "/";
  const [on, setOn] = useState(false);
  const [source, setSource] = useState<Source>("key");
  const [touch, setTouch] = useState(false);
  const [reduced, setReduced] = useState(false);
  const [ready, setReady] = useState(false);
  const [tucked, setTucked] = useState(false);
  /** px the dock rises by to clear the footer's last line of lettering. */
  const [lift, setLift] = useState(0);
  const [hint, setHint] = useState<"off" | "on" | "leaving">("off");
  const [sheet, setSheet] = useState<SheetInfo>({ name: "", n: 0, total: 0, page: "", chName: 12, chPage: 0 });
  const [ring, setRing] = useState<Ring | null>(null);
  const [boot, setBoot] = useState<Boot | null>(null);

  const dockRef = useRef<HTMLButtonElement>(null);
  const ringParts = useRef<RingParts>({ g: null, hud: null, arm: null, head: null, chip: null, text: null });
  const wipeStop = useRef<() => void>(() => {});
  const desired = useRef(false);
  const actual = useRef(false);
  const busy = useRef(false);
  const sourceRef = useRef<Source>("key");
  const origin = useRef<Pt | null>(null);
  const pointer = useRef<Pt | null>(null);
  const lastScroll = useRef(-1e9);
  const ringId = useRef(0);
  const hintTimers = useRef<number[]>([]);

  const dockCenter = (): Pt => {
    const r = dockRef.current?.getBoundingClientRect();
    if (r && r.width) return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    return { x: window.innerWidth - 60, y: window.innerHeight - 40 };
  };

  const dismissHint = useCallback(() => {
    hintTimers.current.forEach((t) => window.clearTimeout(t));
    hintTimers.current = [];
    delete document.documentElement.dataset.xrInvite;
    setHint((h) => (h === "on" ? "leaving" : h));
    hintTimers.current.push(window.setTimeout(() => setHint("off"), 520));
  }, []);

  const run = useCallback(() => {
    if (busy.current) return;
    const want = desired.current;
    if (want === actual.current) return;
    const p0 = origin.current ?? dockCenter();
    const html = document.documentElement;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    // In: if the pointer is looking through a lens, the circle IS that lens.
    const from = want ? lensAt(p0) : null;
    let c: Pt = from ?? p0;
    let r0 = from?.r ?? 0;
    // The circle has to reach the farthest corner; the radius dimension
    // points at it, so it stays on screen for the whole wipe.
    const span = (q: Pt) => {
      const fxc = q.x < window.innerWidth / 2 ? window.innerWidth : 0;
      const fyc = q.y < window.innerHeight / 2 ? window.innerHeight : 0;
      return { R: Math.hypot(fxc - q.x, fyc - q.y) + 8, ang: Math.atan2(fyc - q.y, fxc - q.x) };
    };

    type VT = { ready: Promise<void>; finished: Promise<void>; skipTransition?: () => void };
    const doc = document as Document & { startViewTransition?: (cb: () => void) => VT };
    const scrolling = performance.now() - lastScroll.current < SCROLL_QUIET_MS;
    const animated =
      !reduce && !scrolling && typeof doc.startViewTransition === "function" && document.visibilityState === "visible";

    let geo = { ...span(c), r0 };
    const apply = (withRing: boolean) => {
      html.classList.add("xr-switching");
      flushSync(() => {
        setOn(want);
        setSource(sourceRef.current);
        setBoot(want ? { x: c.x, y: c.y, t: performance.now(), pointer: pointer.current } : null);
      });
      actual.current = want;
      setXray(want, c);
      if (want) classify();
      else if (withRing) {
        // Out: close back into the lens the pointer will be looking through
        // on the page we return to, when there is one.
        const into = lensAt(p0);
        c = into ?? p0;
        r0 = into?.r ?? 0;
        geo = { ...span(c), r0 };
      }
      if (withRing) {
        ringId.current += 1;
        const id = ringId.current;
        flushSync(() => setRing({ dir: want ? "in" : "out", x: c.x, y: c.y, r: geo.R, r0: geo.r0, ang: geo.ang, id }));
      }
      requestAnimationFrame(() => requestAnimationFrame(() => html.classList.remove("xr-switching")));
    };

    if (!animated || !doc.startViewTransition) {
      apply(false);
      return;
    }

    busy.current = true;
    html.dataset.xrVt = want ? "in" : "out";
    let vt: VT;
    try {
      vt = doc.startViewTransition(() => apply(true));
    } catch {
      delete html.dataset.xrVt;
      busy.current = false;
      apply(false);
      return;
    }
    vt.ready
      .then(() => {
        const dur = want ? IN_MS : OUT_MS;
        const at = `at ${fx(c.x)}px ${fx(c.y)}px`;
        const a = want ? geo.r0 : geo.R;
        const b = want ? geo.R : geo.r0;
        const clip = html.animate(
          { clipPath: [`circle(${fx(a)}px ${at})`, `circle(${fx(b)}px ${at})`] },
          {
            duration: dur,
            easing: EASE,
            fill: "both",
            pseudoElement: want ? "::view-transition-new(root)" : "::view-transition-old(root)",
          },
        );
        // Stepped by hand, with the compass, from one clock: two animations
        // started separately can land a frame apart, and early in an
        // out-quint a frame is over a hundred pixels of edge. Frozen
        // mid-wipe, the clip and the compass coincide to the pixel.
        clip.pause();
        clip.currentTime = 0;
        const ringNow: Ring = { dir: want ? "in" : "out", x: c.x, y: c.y, r: geo.R, r0: geo.r0, ang: geo.ang, id: ringId.current };
        paintRing(ringNow, ringParts.current, a, 0);
        const t0 = (document.timeline?.currentTime as number | null) ?? performance.now();
        const sy0 = window.scrollY;
        let raf = 0;
        let guard = 0;
        let done = false;
        const end = (skip: boolean) => {
          if (done) return;
          done = true;
          cancelAnimationFrame(raf);
          window.clearTimeout(guard);
          if (skip) vt.skipTransition?.();
          try {
            clip.finish();
          } catch {}
        };
        const step = (ts: number) => {
          raf = 0;
          if (done) return;
          // A scroll mid-wipe: the outside of the circle is a frozen
          // snapshot, so end the wipe rather than let the halves slide apart.
          if (Math.abs(window.scrollY - sy0) > 1) {
            end(true);
            return;
          }
          const t = Math.min(dur, Math.max(0, ts - t0));
          clip.currentTime = t;
          const k = clip.effect?.getComputedTiming().progress;
          const e = typeof k === "number" ? k : t >= dur ? 1 : 0;
          paintRing(ringNow, ringParts.current, a + (b - a) * e, t / dur);
          if (t >= dur) {
            end(false);
            return;
          }
          raf = requestAnimationFrame(step);
        };
        raf = requestAnimationFrame(step);
        // A hidden tab stops frames; never leave the transition hanging.
        guard = window.setTimeout(() => end(false), dur + 700);
        wipeStop.current = () => end(true);
      })
      .catch(() => {});
    vt.finished
      .catch(() => {})
      .finally(() => {
        delete html.dataset.xrVt;
        busy.current = false;
        wipeStop.current = () => {};
        // Gone before the next transition captures its old state, or that
        // capture would hold a second element named xr-ring.
        flushSync(() => setRing(null));
        // A release that came in mid-wipe is honoured now.
        run();
      });
  }, []);

  const request = useCallback(
    (want: boolean, at: Pt | null, src?: Source) => {
      if (src) sourceRef.current = src;
      desired.current = want;
      origin.current = at;
      if (want) {
        dismissHint();
        // Found it: no need to be told again this session.
        try {
          sessionStorage.setItem(HINT_KEY, "1");
        } catch {}
      }
      run();
    },
    [run, dismissHint],
  );

  // ── Environment, after mount (the server knows neither) ─────────────────
  useEffect(() => {
    const coarse = window.matchMedia("(hover: none), (pointer: coarse)");
    const rm = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => {
      setTouch(coarse.matches);
      setReduced(rm.matches);
    };
    sync();
    coarse.addEventListener("change", sync);
    rm.addEventListener("change", sync);
    return () => {
      coarse.removeEventListener("change", sync);
      rm.removeEventListener("change", sync);
    };
  }, []);

  // ── The dock arrives with the page (after the cold open hands over) ────
  useEffect(() => {
    let t = 0;
    const cancel = whenIntroHandsOver(() => {
      t = window.setTimeout(() => setReady(true), 900);
    });
    return () => {
      cancel();
      window.clearTimeout(t);
    };
  }, []);

  // ── Once a session: the hint ───────────────────────────────────────────
  // Two places at once. Lettered into any lens's caption, where the eye
  // already is (fine pointers: it says to hold X), and a chip at the dock.
  useEffect(() => {
    if (!ready) return;
    let seen = true;
    try {
      seen = !!sessionStorage.getItem(HINT_KEY);
    } catch {
      seen = true;
    }
    if (seen) return;
    const html = document.documentElement;
    const timers = hintTimers.current;
    if (!touch && !desired.current) {
      html.dataset.xrInvite = "";
      timers.push(window.setTimeout(() => delete html.dataset.xrInvite, 11000));
    }
    timers.push(
      window.setTimeout(() => {
        if (desired.current) return;
        try {
          sessionStorage.setItem(HINT_KEY, "1");
        } catch {}
        setHint("on");
        timers.push(window.setTimeout(dismissHint, 6500));
      }, 1600),
    );
    return () => {
      timers.forEach((id) => window.clearTimeout(id));
      delete html.dataset.xrInvite;
    };
  }, [ready, touch, dismissHint]);

  // ── Keys, pointer, scroll, focus loss ──────────────────────────────────
  useEffect(() => {
    const introBusy = () => {
      const s = document.documentElement.dataset.intro;
      return s === "play" || s === "skip";
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (desired.current) request(false, pointer.current);
        return;
      }
      if (!isX(e)) return;
      if (e.repeat || e.isComposing) return;
      if (e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return;
      if (isEditable(e.target)) return;
      if (introBusy()) return;
      if (desired.current) return;
      request(true, pointer.current, "key");
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (!isX(e)) return;
      if (sourceRef.current !== "key" || !desired.current) return;
      request(false, pointer.current);
    };
    const onBlur = () => {
      if (sourceRef.current === "key" && desired.current) request(false, pointer.current);
    };
    const onVis = () => {
      if (document.visibilityState !== "visible") onBlur();
    };
    const onMove = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      pointer.current = { x: e.clientX, y: e.clientY };
    };
    const onScroll = () => {
      lastScroll.current = performance.now();
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onBlur);
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("scroll", onScroll);
      wipeStop.current();
    };
  }, [request]);

  // ── Keep clear of the footer ───────────────────────────────────────────
  // Two observers whose root is the band of viewport the dock occupies.
  //  - The back-to-top row only passes behind the dock: it tucks away
  //    (desktop only; on phones that button sits at the left).
  //  - The footer's last line of lettering (the mark's construction caption)
  //    is where every page comes to rest, so the dock rises above it instead
  //    of hiding: it stays in reach at the end of the page.
  // Each line's horizontal extent is kept from its last entry (it does not
  // change with scroll), so the overlap is re-checked when the dock changes
  // width without waiting for the next crossing.
  const rows = useRef(new Map<Element, DOMRectReadOnly>());
  const liftBy = useRef(0);
  const relift = useCallback(() => {
    const d = dockRef.current?.getBoundingClientRect();
    const a = d && d.width ? d.left - 12 : window.innerWidth - 220;
    const b = d && d.width ? d.right + 12 : window.innerWidth;
    let hit = false;
    for (const r of rows.current.values()) if (r.right > a && r.left < b) hit = true;
    setLift(hit ? liftBy.current : 0);
  }, []);

  useEffect(() => {
    let io: IntersectionObserver | null = null;
    let io2: IntersectionObserver | null = null;
    const setup = () => {
      io?.disconnect();
      io2?.disconnect();
      rows.current.clear();
      setTucked(false);
      setLift(0);
      const band = 104;
      const rootMargin = `-${Math.max(0, window.innerHeight - band)}px 0px 0px 0px`;
      const backs = Array.from(document.querySelectorAll("footer button"));
      if (window.innerWidth >= 768 && backs.length) {
        io = new IntersectionObserver((entries) => setTucked(entries.some((e) => e.isIntersecting)), { rootMargin });
        backs.forEach((t) => io!.observe(t));
      }
      // Lettering in the footer, outside its buttons: the lines that can end
      // up under the dock when the page has scrolled to its end.
      const footer = document.querySelector("footer");
      if (!footer) return;
      const lines = Array.from(footer.querySelectorAll<HTMLElement>("span, p")).filter(
        (el) => !el.closest("button, a, [aria-hidden='true']") && el.children.length === 0 && /\S/.test(el.textContent ?? ""),
      );
      if (!lines.length) return;
      // How far the dock must rise to clear the highest of the closing
      // lines when the page is at its end: measured once, in page space.
      const docH = document.documentElement.scrollHeight;
      const last = lines.filter((el) => {
        const r = el.getBoundingClientRect();
        return docH - (r.top + window.scrollY) < 220;
      });
      const top = Math.max(0, ...last.map((el) => docH - (el.getBoundingClientRect().top + window.scrollY)));
      const base = window.innerWidth >= 768 ? 24 : 16;
      liftBy.current = Math.max(0, Math.round(top + 10 - base));
      io2 = new IntersectionObserver(
        (entries) => {
          for (const e of entries) {
            if (e.isIntersecting) rows.current.set(e.target, e.boundingClientRect);
            else rows.current.delete(e.target);
          }
          relift();
        },
        { rootMargin },
      );
      last.forEach((t) => io2!.observe(t));
    };
    // After layout settles (fonts, the footer mark's own sizing).
    const t = window.setTimeout(setup, 300);
    window.addEventListener("resize", setup);
    return () => {
      window.clearTimeout(t);
      io?.disconnect();
      io2?.disconnect();
      window.removeEventListener("resize", setup);
    };
  }, [path, relift]);

  // The dock changes width when it turns into the title block.
  useEffect(() => {
    const id = requestAnimationFrame(relift);
    return () => cancelAnimationFrame(id);
  }, [on, sheet.name, relift]);

  // Leaving with X-ray on (unmount) puts the page back.
  useEffect(
    () => () => {
      setXray(false);
    },
    [],
  );

  // Development only: a product route's theme, and X-ray's rules for its nav,
  // need its data-theme marker to be a direct child of <body> (lib/theme.ts).
  useEffect(() => {
    if (process.env.NODE_ENV !== "production") checkThemeMarker();
  }, [path]);

  const onDock = (e: React.MouseEvent<HTMLButtonElement>) => {
    // A pointer click wipes from the click; a keyboard press from the dock.
    const at = e.detail > 0 ? { x: e.clientX, y: e.clientY } : dockCenter();
    request(!desired.current, at, "button");
  };

  const exitText = touch ? "Tap to exit" : source === "key" ? "Release X to exit" : "Click · Esc to exit";

  return (
    <>
      <button
        ref={dockRef}
        type="button"
        className={`xr-own xr-dock ${ready ? "is-ready" : ""} ${on ? "is-on" : ""} ${tucked && !on ? "is-tucked" : ""}`}
        style={
          {
            "--xr-lift": `${lift}px`,
            "--xr-sect-ch": sheet.chName,
            "--xr-page-ch": sheet.chPage,
          } as React.CSSProperties
        }
        // A toggle: the name stays put and aria-pressed carries the state.
        aria-pressed={on}
        aria-label="X-ray view: see how this site is built"
        title={touch || on ? undefined : "Hold X to see how it's built"}
        onClick={onDock}
      >
        {on && (
          <span className="xr-info" aria-hidden>
            <span className="xr-cell">
              <span className="xr-live" />
              <span className="xr-v">X-ray</span>
            </span>
            <span className="xr-cell xr-cell-sect">
              <span className="xr-k">§</span>
              <span className="xr-v xr-sect">
                {sheet.page && <span className="xr-page">{sheet.page} · </span>}
                <Printed text={sheet.name || "·"} reduced={reduced} />
              </span>
            </span>
            <span className="xr-cell">
              <span className="xr-k xr-k-sheet">Sheet</span>
              <span className="xr-v">
                {String(sheet.n).padStart(2, "0")}/{String(sheet.total).padStart(2, "0")}
              </span>
            </span>
          </span>
        )}
        <span className="xr-cell xr-cell-action" aria-hidden>
          {on ? (
            <span>{exitText}</span>
          ) : (
            <>
              <Crosshair />
              <span>X-ray</span>
            </>
          )}
        </span>
      </button>

      {hint !== "off" && !on && (
        <div className={`xr-own xr-hint ${hint === "leaving" ? "is-leaving" : ""}`} aria-hidden>
          <div className="xr-hint-chip">
            {touch ? (
              <span>Tap to see how it&apos;s built</span>
            ) : (
              <>
                <span>Hold</span>
                <span className="xr-hint-key">X</span>
                <span>to see how it&apos;s built</span>
              </>
            )}
          </div>
          <span className="xr-hint-lead" />
        </div>
      )}

      {on && (
        <XrayOverlay
          key={path}
          boot={boot}
          reduced={reduced}
          fine={!touch}
          path={path}
          onSheet={setSheet}
        />
      )}

      {ring && <WipeRing key={ring.id} ring={ring} parts={ringParts} />}
    </>
  );
}
