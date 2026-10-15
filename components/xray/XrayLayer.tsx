"use client";

import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";

import { classify } from "@/components/xray/classify";
import { XrayOverlay, type Boot, type SheetInfo } from "@/components/xray/XrayOverlay";
import { whenIntroHandsOver } from "@/lib/intro";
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
 *   (550ms), or whose old snapshot closes back into it (450ms), with a
 *   luminous ring riding the edge. Instant without the API and under reduced
 *   motion. The class, the nixe:xray event and the overlay all change inside
 *   the transition's update, so the first frame of the wipe is already the
 *   finished drawing.
 *
 * While off it costs the key and pointer listeners, one IntersectionObserver
 * on the footer's back-to-top, and the dock. No overlay DOM, no frame loop.
 */

const HINT_KEY = "nixe-xray-hint";
const IN_MS = 550;
const OUT_MS = 450;
/** Opens with a little weight, then arrives decisively (ease-out tail). */
const EASE_IN = "cubic-bezier(0.45, 0, 0.12, 1)";
/** Closes accelerating into the point it came from. */
const EASE_OUT = "cubic-bezier(0.55, 0, 0.8, 0.35)";

type Source = "key" | "button";
type Pt = { x: number; y: number };
/** `ang`: the radius dimension's bearing, toward the farthest corner. */
type Ring = { dir: "in" | "out"; x: number; y: number; r: number; ang: number; id: number };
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
      const k = Math.min(text.length, Math.floor((performance.now() - t0) / 24) + 1);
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

const fx = (n: number) => n.toFixed(1);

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
 * Mounted inside the transition's update and animated from the same `ready`
 * callback as the clip, so the two share a start time and an easing and stay
 * locked together. The edge and bezel scale as one group (transform only);
 * the dimension is unscaled and placed each frame, so its type stays legible.
 */
function WipeRing({ ring, parts }: { ring: Ring; parts: React.RefObject<RingParts> }) {
  const inward = ring.dir === "in";
  // The ring is its own view-transition group (xray.css), drawn above both
  // snapshots, so the edge sits exactly on the clip and the bloom straddles
  // it in both directions.
  const r = ring.r;
  const band = `xr-band-${ring.id}`;
  const set = <K extends keyof RingParts>(k: K) => (el: RingParts[K]) => {
    parts.current[k] = el;
  };
  const { x, y } = ring;
  return (
    <svg className="xr-own xr-ring" aria-hidden>
      <defs>
        {/* The wavefront: light gathered just behind the edge. */}
        <radialGradient id={band} cx="50%" cy="50%" r="50%">
          <stop offset="0.84" stopColor="rgb(77, 107, 255)" stopOpacity="0" />
          <stop offset="0.985" stopColor="rgb(77, 107, 255)" stopOpacity={inward ? 0.16 : 0.1} />
          <stop offset="1" stopColor="rgb(77, 107, 255)" stopOpacity="0" />
        </radialGradient>
      </defs>
      <g
        ref={set("g")}
        style={{
          transformOrigin: `${x}px ${y}px`,
          transformBox: "view-box",
          transform: inward ? "scale(0.001)" : "scale(1)",
          opacity: 0,
        }}
      >
        {/* Bloom as stacked strokes rather than a blur: no filter to
            re-rasterise on every frame of the wipe. A white-hot core inside
            saturated blue reads as light on the pale sheets and the dark. */}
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
        <g ref={set("chip")}>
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
 * Runs the ring for one wipe. Returns a cancel function. The radius dimension
 * reads the edge's own animation every frame (its eased progress), so the
 * number and the edge can never drift apart.
 */
function animateRing(ring: Ring, p: RingParts): () => void {
  const { g, hud } = p;
  if (!g || !hud) return () => {};
  const inward = ring.dir === "in";
  const duration = inward ? IN_MS : OUT_MS;
  const grow = g.animate(
    { transform: inward ? ["scale(0.001)", "scale(1)"] : ["scale(1)", "scale(0.001)"] },
    { duration, easing: inward ? EASE_IN : EASE_OUT, fill: "both" },
  );
  // It fades as it reaches the screen's edge (in) or the point (out).
  const fade = { opacity: [0, 1, 1, 0], offset: inward ? [0, 0.06, 0.62, 1] : [0, 0.12, 0.86, 1] };
  g.animate(fade, { duration, fill: "both" });
  hud.animate(fade, { duration, fill: "both" });

  const c = Math.cos(ring.ang);
  const s = Math.sin(ring.ang);
  const deg = (ring.ang * 180) / Math.PI;
  // Text reads left to right whichever way the arm points.
  const flip = c < 0;
  let raf = 0;
  const place = () => {
    const t = grow.effect?.getComputedTiming().progress;
    const k = typeof t === "number" ? (inward ? t : 1 - t) : inward ? 1 : 0;
    const rr = Math.max(0, k * ring.r);
    const ex = ring.x + rr * c;
    const ey = ring.y + rr * s;
    p.arm?.setAttribute("x2", fx(ex));
    p.arm?.setAttribute("y2", fx(ey));
    p.head?.setAttribute("transform", `translate(${fx(ex)} ${fx(ey)}) rotate(${fx(deg)})`);
    // The reading sits on the dimension line inside the circle, and only
    // once there is room for it.
    const cr = rr > 112 ? rr - 56 : rr * 0.5;
    p.chip?.setAttribute(
      "transform",
      `translate(${fx(ring.x + cr * c)} ${fx(ring.y + cr * s)}) rotate(${fx(flip ? deg + 180 : deg)})`,
    );
    p.chip?.setAttribute("opacity", fx(Math.min(1, Math.max(0, (rr - 48) / 64))));
    if (p.text) p.text.textContent = `R ${String(Math.round(rr)).padStart(4, "0")}`;
    if (grow.playState === "running" || grow.pending) raf = requestAnimationFrame(place);
  };
  place();
  return () => cancelAnimationFrame(raf);
}

export function XrayLayer() {
  const path = usePathname() ?? "/";
  const [on, setOn] = useState(false);
  const [source, setSource] = useState<Source>("key");
  const [touch, setTouch] = useState(false);
  const [reduced, setReduced] = useState(false);
  const [ready, setReady] = useState(false);
  const [tucked, setTucked] = useState(false);
  const [hint, setHint] = useState<"off" | "on" | "leaving">("off");
  const [sheet, setSheet] = useState<SheetInfo>({ name: "", n: 0, total: 0 });
  const [ring, setRing] = useState<Ring | null>(null);
  const [boot, setBoot] = useState<Boot | null>(null);

  const dockRef = useRef<HTMLButtonElement>(null);
  const ringParts = useRef<RingParts>({ g: null, hud: null, arm: null, head: null, chip: null, text: null });
  const ringStop = useRef<() => void>(() => {});
  const desired = useRef(false);
  const actual = useRef(false);
  const busy = useRef(false);
  const sourceRef = useRef<Source>("key");
  const origin = useRef<Pt | null>(null);
  const pointer = useRef<Pt | null>(null);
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
    setHint((h) => (h === "on" ? "leaving" : h));
    hintTimers.current.push(window.setTimeout(() => setHint("off"), 520));
  }, []);

  const run = useCallback(() => {
    if (busy.current) return;
    const want = desired.current;
    if (want === actual.current) return;
    const o = origin.current ?? dockCenter();
    const html = document.documentElement;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // The circle has to reach the farthest corner; the radius dimension
    // points at it, so it stays on screen for the whole wipe.
    const fxc = o.x < window.innerWidth / 2 ? window.innerWidth : 0;
    const fyc = o.y < window.innerHeight / 2 ? window.innerHeight : 0;
    const R = Math.hypot(fxc - o.x, fyc - o.y) + 8;
    const ang = Math.atan2(fyc - o.y, fxc - o.x);

    type VT = { ready: Promise<void>; finished: Promise<void> };
    const doc = document as Document & { startViewTransition?: (cb: () => void) => VT };
    const animated = !reduce && typeof doc.startViewTransition === "function" && document.visibilityState === "visible";

    const apply = (withRing: boolean) => {
      html.classList.add("xr-switching");
      flushSync(() => {
        setOn(want);
        setSource(sourceRef.current);
        setBoot(want ? { x: o.x, y: o.y, t: performance.now(), pointer: pointer.current } : null);
        if (withRing) {
          ringId.current += 1;
          setRing({ dir: want ? "in" : "out", x: o.x, y: o.y, r: R, ang, id: ringId.current });
        }
      });
      actual.current = want;
      setXray(want, o);
      if (want) classify();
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
        const at = `at ${o.x}px ${o.y}px`;
        html.animate(
          { clipPath: want ? [`circle(0px ${at})`, `circle(${R}px ${at})`] : [`circle(${R}px ${at})`, `circle(0px ${at})`] },
          {
            duration: want ? IN_MS : OUT_MS,
            easing: want ? EASE_IN : EASE_OUT,
            fill: "both",
            pseudoElement: want ? "::view-transition-new(root)" : "::view-transition-old(root)",
          },
        );
        ringStop.current();
        ringStop.current = animateRing(
          { dir: want ? "in" : "out", x: o.x, y: o.y, r: R, ang, id: ringId.current },
          ringParts.current,
        );
      })
      .catch(() => {});
    vt.finished
      .catch(() => {})
      .finally(() => {
        delete html.dataset.xrVt;
        busy.current = false;
        ringStop.current();
        ringStop.current = () => {};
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
      if (want) dismissHint();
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
  useEffect(() => {
    if (!ready) return;
    let seen = true;
    try {
      seen = !!sessionStorage.getItem(HINT_KEY);
    } catch {
      seen = true;
    }
    if (seen) return;
    const timers = hintTimers.current;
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
    };
  }, [ready, dismissHint]);

  // ── Keys, pointer, focus loss ──────────────────────────────────────────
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
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onBlur);
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("pointermove", onMove);
    };
  }, [request]);

  // ── Keep clear of the footer's back-to-top ─────────────────────────────
  // Desktop only (on phones that button sits at the left). One observer whose
  // root is the band of viewport the dock occupies.
  useEffect(() => {
    let io: IntersectionObserver | null = null;
    const setup = () => {
      io?.disconnect();
      setTucked(false);
      if (window.innerWidth < 768) return;
      const targets = Array.from(document.querySelectorAll("footer button"));
      if (!targets.length) return;
      const band = 96;
      io = new IntersectionObserver(
        (entries) => setTucked(entries.some((e) => e.isIntersecting)),
        { rootMargin: `-${Math.max(0, window.innerHeight - band)}px 0px 0px 0px` },
      );
      targets.forEach((t) => io!.observe(t));
    };
    setup();
    window.addEventListener("resize", setup);
    return () => {
      io?.disconnect();
      window.removeEventListener("resize", setup);
    };
  }, [path]);

  // Leaving with X-ray on (unmount) puts the page back.
  useEffect(
    () => () => {
      setXray(false);
    },
    [],
  );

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
            <span className="xr-cell">
              <span className="xr-k">§</span>
              <span className="xr-v xr-sect">
                <Printed text={sheet.name || "·"} reduced={reduced} />
              </span>
            </span>
            <span className="xr-cell">
              <span className="xr-k">Sheet</span>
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
