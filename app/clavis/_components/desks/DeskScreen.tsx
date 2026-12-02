"use client";

/* One screen in 01 What it runs, worked by the visitor (the owner's pick, 2026-11-15: "You do it").

   Nothing plays by itself. What to press next glows on the app's own capture,
   or on the phone beside it, and the site's cursor names it. The press does
   it: the app answers in a few beats (scenes.tsx), and the camera follows.
   The line on the screen says what to press, and names the result in gold at
   the end. The screen rises out of a tilt as it scrolls in; over it, a light
   follows a mouse across the glass and the shadow under it moves away from
   the mouse, as if the screen tipped toward it. The screen itself never tips:
   rotated even 2°, Chromium redraws the capture at a lower resolution and its
   text goes soft (measured 2026-11-15). Pointing at a tick in the copy moves
   the camera to that part of the screen. Under reduced motion the steps still
   work, with no rise, no light and the camera cutting.

   Smoothness, as the night taught it (CLAUDE.md):
   - In Chromium the capture is shown on a canvas, from a bitmap decoded off
     the main thread (bitmaprenderer): there an <img> is decoded again at each
     new scale, which is the first frame of a zoom, while a canvas is a texture
     the camera only scales. Its pieces (scenes.tsx) are cut from that bitmap.
   - WebKit decodes createImageBitmap on the main thread (34 to 47 ms a
     capture, and 25 more for the ticket's cut: a missed frame each, measured
     2026-11-15), so there the capture stays an <img> in a layer of its own,
     which WebKit composites directly and the camera scales without decoding
     it again; the pieces are cut from the decoded <img>.
   - Only transform and opacity move, and hidden is 0.001, never 0.
   - The light and the shadow are motion values: no React render per frame.
   - Canvases are let go when their row is far off screen. */

import "./desks.css";

import { motion, useInView, useMotionValue, useMotionValueEvent, useScroll, useSpring, useTransform } from "framer-motion";
import localFont from "next/font/local";
import Image from "next/image";
import { useEffect, useRef, useState, type CSSProperties, type MouseEvent, type PointerEvent } from "react";

import { useReducedMotionSafe } from "@/lib/useReducedMotionSafe";

import { box, CAP, frame, transformOf, u, type Rect } from "./camera";
import type { Act, Beat, Figure, Note, Scene } from "./scenes";

/** The app's own face (Inter, SIL OFL, _fonts/OFL-Inter.txt), for what is set over its screens. Served from here
 *  for the reason Caveat is (layout.tsx): next/font/google fails Turbopack's build. Not preloaded: nothing set in
 *  it shows before a row has scrolled in. */
const inter = localFont({ src: "../../_fonts/inter-latin.woff2", weight: "400 700", variable: "--font-app", display: "swap", preload: false });

const ZOOM = 1.7;
/** Enough pixels for the camera's 1.7× and no more: the whole 2400 on a desktop, 1920 on a phone. In WebKit each
 *  first shows as a layer of its own, and on a phone the 2400 cost a missed frame or two as it scrolled in. */
const SIZES = "(min-width: 1024px) 1300px, 150vw";
/** How far the shadow moves away from a mouse, in px. */
const SHADE = { x: 14, y: 10 } as const;
const SPRING = { stiffness: 140, damping: 20, mass: 0.7 };

type State = {
  /** The step waiting for the visitor (its acts glow), or the one being reached while `busy`. */
  at: string;
  /** The app is answering a press: nothing glows until it has. */
  busy: boolean;
  phase: number;
  cam: Rect | null;
  ms: number;
  note: Note | null;
  say: string | null;
  /** The last press, where it landed on the frame, for its ring. */
  tap: { x: number; y: number; k: number } | null;
};

const begin = (scene: Scene): State => ({ at: "start", busy: false, phase: 0, cam: scene.rest ?? null, ms: 900, note: null, say: null, tap: null });

function beat(s: State, b: Beat): State {
  return {
    ...s,
    phase: b.phase ?? s.phase,
    cam: b.cam === undefined ? s.cam : b.cam,
    ms: b.ms ?? (b.cam === undefined ? s.ms : 1100),
    note: b.note === undefined ? s.note : b.note,
    say: b.say ?? s.say,
  };
}

function put(c: HTMLCanvasElement, b: ImageBitmap) {
  c.width = b.width;
  c.height = b.height;
  const ctx = c.getContext("bitmaprenderer");
  if (ctx) ctx.transferFromImageBitmap(b);
  else {
    c.getContext("2d")?.drawImage(b, 0, 0);
    b.close();
  }
}

function drop(c: HTMLCanvasElement | null) {
  if (!c) return;
  (c.getContext("bitmaprenderer") as ImageBitmapRenderingContext | null)?.transferFromImageBitmap(null);
  c.width = 0;
  c.height = 0;
}

/** WebKit, on any device (every iPhone browser is WebKit). */
const isWebKit = () => /AppleWebKit/.test(navigator.userAgent) && !/Chrome|Chromium|Edg|OPR/.test(navigator.userAgent);

/** A piece of the capture cut from a decoded image, at the capture's own resolution. The image must have no srcset:
 *  WebKit reads drawImage's source in the file's pixels, while a srcset image's naturalWidth is density-corrected. */
function cut(c: HTMLCanvasElement, img: HTMLImageElement, r: Rect) {
  const k = img.naturalWidth / CAP.w;
  c.width = r.w;
  c.height = r.h;
  c.getContext("2d")?.drawImage(img, r.x * k, r.y * k, r.w * k, r.h * k, 0, 0, r.w, r.h);
}

/** A changed figure, drawn at the capture's own resolution (a canvas pixel is a capture pixel). */
function write(c: HTMLCanvasElement, g: Figure) {
  c.width = g.patch.w;
  c.height = g.patch.h;
  const ctx = c.getContext("2d");
  if (!ctx) return;
  ctx.fillStyle = g.bg;
  ctx.fillRect(0, 0, g.patch.w, g.patch.h);
  ctx.font = `${g.weight ?? 400} ${g.f}px ${inter.style.fontFamily}`;
  ctx.fillStyle = g.color;
  ctx.textAlign = g.centre ? "center" : "left";
  ctx.textBaseline = "alphabetic";
  ctx.fillText(g.text, g.x - g.patch.x, g.base - g.patch.y);
}

type Props = { scene: Scene; src: string; alt: string; focus: number | null };

export function DeskScreen({ scene, src, alt, focus }: Props) {
  const reduced = useReducedMotionSafe();
  const stage = useRef<HTMLDivElement>(null);
  const frameEl = useRef<HTMLDivElement>(null);
  const img = useRef<HTMLImageElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const pieces = useRef<(HTMLCanvasElement | null)[]>([]);
  const figs = useRef<(HTMLCanvasElement | null)[]>([]);
  const timers = useRef<number[]>([]);
  const refocus = useRef(false);
  const lastSay = useRef("");

  const [mounted, setMounted] = useState(false);
  const [direct, setDirect] = useState(false);
  const [armed, setArmed] = useState(false);
  /** "canvas": the capture is on the canvas; "img": it stays the <img> (WebKit); "failed": no pieces, the steps still work. */
  const [painted, setPainted] = useState<"no" | "canvas" | "img" | "failed">("no");
  const [s, setS] = useState<State>(() => begin(scene));

  const near = useInView(stage, { margin: "120% 0px 120% 0px" });

  /* The rise: flat by the time the screen's middle is 62% down the window. What to press glows only once it is. */
  const { scrollYProgress: p } = useScroll({ target: stage, offset: ["start end", "center 0.62"] });
  const rotateX = useTransform(p, [0, 1], [18, 0]);
  const y = useTransform(p, [0, 1], [64, 0]);
  const scale = useTransform(p, [0, 1], [0.94, 1]);
  const glareX = useTransform(p, [0.35, 1], ["-90%", "250%"]);
  const glareO = useTransform(p, [0.35, 0.7, 1], [0, 0.6, 0]);
  useMotionValueEvent(p, "change", (v) => {
    if (v > 0.9) setArmed(true);
  });
  useEffect(() => {
    setMounted(true);
    setDirect(isWebKit());
    if (p.get() > 0.9) setArmed(true);
  }, [p]);
  const live = armed || reduced;

  /* The light that follows a mouse, and the shadow that moves away from it. */
  const shadeX = useSpring(0, SPRING);
  const shadeY = useSpring(0, SPRING);
  const lightX = useMotionValue("50%");
  const lightY = useMotionValue("50%");
  const lightO = useSpring(0, { stiffness: 160, damping: 26 });
  const fine = useRef(false);
  useEffect(() => {
    fine.current = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  }, []);
  const follow = (e: PointerEvent<HTMLDivElement>) => {
    const el = stage.current;
    if (reduced || !fine.current || e.pointerType !== "mouse" || !el) return;
    // The stage is not transformed, so its box holds still under the rise; the window is its top, 16:10.
    const r = el.getBoundingClientRect();
    const nx = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
    const ny = Math.min(1, Math.max(0, (e.clientY - r.top) / (r.width / 1.6)));
    shadeX.set(-(nx - 0.5) * 2 * SHADE.x);
    shadeY.set(-(ny - 0.5) * 2 * SHADE.y);
    lightX.set(`${(nx * 100).toFixed(2)}%`);
    lightY.set(`${(ny * 100).toFixed(2)}%`);
    lightO.set(1);
  };
  const leave = () => {
    shadeX.set(0);
    shadeY.set(0);
    lightO.set(0);
  };

  /* The visitor's presses, and the app answering them. */
  const clear = () => {
    timers.current.forEach((t) => window.clearTimeout(t));
    timers.current = [];
  };
  useEffect(() => clear, []);

  const press = (a: Act, e: MouseEvent<HTMLButtonElement>) => {
    clear();
    const f = frameEl.current?.getBoundingClientRect();
    const b = e.currentTarget.getBoundingClientRect();
    // A key press has no pointer: its ring goes to the middle of what was pressed.
    const key = e.detail === 0;
    const x = (key ? b.left + b.width / 2 : e.clientX) - (f?.left ?? 0);
    const y = (key ? b.top + b.height / 2 : e.clientY) - (f?.top ?? 0);
    refocus.current = document.activeElement === e.currentTarget;
    setS((v) => a.then.filter((t) => t.at <= 0).reduce(beat, { ...v, at: a.go, busy: true, say: null, tap: { x, y, k: (v.tap?.k ?? 0) + 1 } }));
    for (const t of a.then) if (t.at > 0) timers.current.push(window.setTimeout(() => setS((v) => beat(v, t)), t.at));
    // The next target glows once the app has answered: once the camera has as good as arrived (70% of its time is
    // 98% of its way), or it would still be moving under the cursor; and once what a phase brought in has finished
    // coming in (0.5 s at most, desks.css), as a glow starting over a card still sliding in cost WebKit a missed frame.
    const end = a.then.reduce((m, t) => Math.max(m, t.at + (t.cam === undefined ? 0 : 0.7 * (t.ms ?? 1100)), t.phase === undefined ? 0 : t.at + 380), 0) + 220;
    timers.current.push(window.setTimeout(() => setS((v) => ({ ...v, busy: false, say: null })), end));
  };
  const again = () => {
    clear();
    refocus.current = false;
    setS(begin(scene));
  };
  /* The pressed control goes with its step: a keyboard's focus follows to the next one (or to Start again). */
  useEffect(() => {
    if (s.busy || !refocus.current) return;
    refocus.current = false;
    stage.current?.querySelector<HTMLElement>(".dk-hot, .dk-again")?.focus({ preventScroll: true });
  }, [s.busy]);

  /* The bitmap: decoded off the main thread once the row is near, and let go when it is far. */
  useEffect(() => {
    if (!near) return;
    const el = img.current;
    const cv = canvas.current;
    if (!el || !cv || typeof createImageBitmap !== "function") {
      setPainted("failed");
      return;
    }
    let off = false;
    (async () => {
      try {
        if (!el.complete || !el.naturalWidth)
          await new Promise((res, rej) => {
            el.addEventListener("load", res, { once: true });
            el.addEventListener("error", rej, { once: true });
          });
        const faces = [...new Set((scene.figures ?? []).map((g) => `${g.weight ?? 400} ${g.f}px ${inter.style.fontFamily}`))];
        if (isWebKit()) {
          // The same file, from the cache, decoded off the main thread by decode().
          const src = document.createElement("img");
          src.src = el.currentSrc || el.src;
          await Promise.all([el.decode(), src.decode(), ...faces.map((f) => document.fonts.load(f))]);
          if (off) return;
          scene.crops?.forEach((c, i) => {
            const to = pieces.current[i];
            if (to) cut(to, src, c.from);
          });
          scene.figures?.forEach((g, i) => {
            const to = figs.current[i];
            if (to) write(to, g);
          });
          setPainted("img");
          return;
        }
        const blob = await (await fetch(el.currentSrc || el.src)).blob();
        const full = await createImageBitmap(blob);
        const k = full.width / CAP.w;
        const cuts = await Promise.all((scene.crops ?? []).map((c) => createImageBitmap(full, Math.round(c.from.x * k), Math.round(c.from.y * k), Math.round(c.from.w * k), Math.round(c.from.h * k))));
        await Promise.all(faces.map((f) => document.fonts.load(f)));
        if (off) {
          full.close();
          cuts.forEach((c) => c.close());
          return;
        }
        put(cv, full);
        cuts.forEach((c, i) => {
          const to = pieces.current[i];
          if (to) put(to, c);
          else c.close();
        });
        scene.figures?.forEach((g, i) => {
          const to = figs.current[i];
          if (to) write(to, g);
        });
        setPainted("canvas");
      } catch {
        if (!off) setPainted("failed");
      }
    })();
    return () => {
      off = true;
      drop(cv);
      pieces.current.forEach(drop);
      figs.current.forEach((c) => c && (c.width = c.height = 0));
      setPainted("no");
    };
  }, [near, scene]);

  const tick = focus === null ? null : (scene.ticks[focus] ?? null);
  const shot = frame(tick ? tick.cam : s.cam, ZOOM);
  const step = scene.steps[s.at];
  const acts = live && !s.busy && focus === null ? step.acts : [];
  const solo = acts.length === 1 || undefined;
  const say = s.busy ? s.say : step.acts.length ? step.say : null;
  if (say) lastSay.current = say;
  const show = { phase: s.phase, focus };
  const cutReady = painted === "canvas" || painted === "img";
  const { Layer, Chrome, Device } = scene;
  const deviceOn = !!Device && ((live && tick?.device !== "hide") || tick?.device === "focus");

  const started = s.at !== "start" || s.phase !== 0;
  const hot = (a: Act, i: number, style: CSSProperties) => (
    <button key={`${s.at}-${i}`} type="button" className="dk-hot" data-solo={solo} style={style} aria-label={a.label} data-cursor={a.label} onClick={(e) => press(a, e)} />
  );

  return (
    // --acts never changes: it sizes the room for the line on a phone (desks.css).
    <div ref={stage} className="dk-stage" style={{ ["--acts" as string]: Math.max(...Object.values(scene.steps).map((t) => t.acts.length)) }} onPointerMove={follow} onPointerLeave={leave}>
      <motion.div className="dk-tilt" style={mounted && !reduced ? { rotateX, y, scale, transformPerspective: 1600 } : undefined}>
        <div ref={frameEl} className="dk-frame">
          <motion.i className="dk-shade" aria-hidden style={mounted ? { x: shadeX, y: shadeY } : undefined} />
          <div className={`dk-window ${inter.variable}`}>
            <div className="dk-cam" style={{ transform: transformOf(shot), transitionDuration: `${reduced ? 0 : tick ? 900 : s.ms}ms` }}>
              {/* Fetched a screen and more ahead (near), so it is decoded before it scrolls in, not as it does. */}
              <Image ref={img} src={src} alt={alt} width={CAP.w} height={CAP.h} sizes={SIZES} loading={near ? "eager" : "lazy"} className="dk-img" data-off={painted === "canvas" || undefined} data-direct={direct || undefined} />
              <canvas ref={canvas} className="dk-canvas" data-on={painted === "canvas" || undefined} aria-hidden />
              <div className="dk-layer" aria-hidden>
                {(scene.crops ?? []).map((c, i) => (
                  <canvas
                    key={i}
                    ref={(el) => {
                      pieces.current[i] = el;
                    }}
                    className="dk-piece"
                    data-on={(cutReady && c.on(show)) || undefined}
                    data-spin={(c.spin !== undefined && s.phase === c.spin) || undefined}
                    style={box(c.to[0], c.to[1], c.from.w, c.from.h)}
                  />
                ))}
                {(scene.figures ?? []).map((g, i) => (
                  <canvas
                    key={`f${i}`}
                    ref={(el) => {
                      figs.current[i] = el;
                    }}
                    className="dk-piece"
                    data-on={(cutReady && g.on(show)) || undefined}
                    style={box(g.patch.x, g.patch.y, g.patch.w, g.patch.h)}
                  />
                ))}
                {Layer && <Layer {...show} />}
                {tick?.rings?.map((r, i) => <i key={`${focus}-${i}`} className="dk-ring" style={box(r.x, r.y, r.w, r.h)} />)}
              </div>
              <div className="dk-hots">
                {/* --k is the camera's zoom, so a lone target is never under 44 px on screen (desks.css). */}
                {acts.map((a, i) => "r" in a.hit && hot(a, i, { ...box(a.hit.r.x, a.hit.r.y, a.hit.r.w, a.hit.r.h), borderRadius: u(a.hit.round ?? 10), ["--k" as string]: shot.s }))}
              </div>
            </div>
            {Chrome && (
              <div className="dk-chrome" aria-hidden>
                <Chrome {...show} />
              </div>
            )}
            <motion.i className="dk-light" aria-hidden style={mounted ? { x: lightX, y: lightY, opacity: lightO } : undefined} />
            <motion.i className="dk-glare" aria-hidden style={mounted ? { x: glareX, opacity: glareO } : undefined} />
          </div>
          {Device && (
            <div className={`dk-device ${inter.variable}`} data-on={deviceOn || undefined} data-focus={tick?.device === "focus" || undefined}>
              <div className="dk-device-screen">
                <div className="dk-ph-draw" aria-hidden>
                  <Device {...show} />
                </div>
                {acts.map((a, i) => "phone" in a.hit && hot(a, i, a.hit.phone))}
              </div>
            </div>
          )}
          {s.tap && <i key={s.tap.k} className="dk-tap" style={{ left: s.tap.x, top: s.tap.y }} aria-hidden />}
        </div>
        <div className="dk-line" data-on={(focus === null && (s.note || say)) || undefined} data-note={s.note ? true : undefined}>
          {s.note ? (
            <p aria-hidden>
              <b>{s.note.label}</b>
              <span>{s.note.text}</span>
            </p>
          ) : (
            <p key={say ?? lastSay.current} className="dk-say" aria-hidden>
              <i />
              {say ?? lastSay.current}
            </p>
          )}
          {/* On a phone the targets are small: the same presses, as buttons that can be read. */}
          {acts.length > 0 && (
            <div className="dk-line-acts">
              {acts.map((a, i) => (
                <button key={`${s.at}-${i}`} type="button" className="dk-line-act" onClick={(e) => press(a, e)}>
                  {a.label}
                </button>
              ))}
            </div>
          )}
        </div>
      </motion.div>
      <div className="dk-foot">
        {/* Always there, so its coming does not move the caption beside it. */}
        <button type="button" className="dk-ctl dk-again mono-label" style={{ visibility: started ? undefined : "hidden" }} onClick={again}>
          Start again ↺
        </button>
        <span className="mono-label">{scene.caption ?? "The app's own screen · the steps drawn over it"}</span>
      </div>
      <p className="sr-only" aria-live="polite">
        {s.note ? `${s.note.label}. ${s.note.text}` : (say ?? "")}
      </p>
    </div>
  );
}
