"use client";

import { useEffect, useRef, type RefObject } from "react";

import { useHallCanvas } from "../hall/useHallCanvas";
import { drawMonth, primeMonth, type MonthCam, type MonthFrame } from "./month";

/**
 * Hosts THE MONTH (month.ts) on a crisp + glow canvas pair behind the hero's
 * ledger, through the hall's sleeping host: it draws while the entrance
 * runs, then rests on its last frame and schedules nothing. The month does
 * not depend on the scroll or the pointer, so neither wakes it.
 *
 * `drawing` is the lens's copy: the same month in lines and labels only,
 * drawn once (and on resize), registered to the surface because both measure
 * the same stage and the same ledger. In X-ray the surface itself turns to
 * its drawing and the lens copy is hidden (`data-xray-dup`), so the sheet
 * does not print it twice.
 *
 * On lg+ the entrance shares a clock with the ledger's CSS entrance
 * (regia.css, `.rg-ledger-*`): it starts from that animation's own start
 * time, read through the Web Animations API, so the month always leads the
 * ledger by the same beat however long the page took to hydrate. Below lg the
 * month lies under the ledger, below the fold, so it waits for a sentinel at
 * its own position to scroll into view and plays then.
 */

const CAM: MonthCam = { yaw: -0.32, pitch: 0.66, dist: 15 };
const CAM_PHONE: MonthCam = { yaw: -0.3, pitch: 0.78, dist: 16 };

type Box = { l: number; t: number; r: number; b: number; w: number; h: number; rail: number; ok: boolean };

/** Where the month goes, from the ledger's box: the 14th just under the
 *  ledger's foot, the weeks behind it running back under the ledger, the
 *  weeks in front coming forward, lit, into the open floor. */
function place(B: Box) {
  const phone = B.w < 768;
  const wide = B.w >= 1024;
  const lw = B.r - B.l;
  const ax = B.l + lw * (phone ? 0.7 : 0.64);
  // Below lg the ledger's drawing prints the rest of the model under its
  // foot, so the month starts a step further down.
  const ay = B.b + (wide ? 54 : phone ? 104 : 112);
  const cell = phone ? Math.max(30, lw / 9.4) : wide ? Math.min(84, Math.max(56, lw / 8.6)) : Math.min(76, lw / 10.5);
  const fadeT = wide ? B.b - 46 : B.b + 38;
  const fadeB = B.rail === B.rail && B.rail > ay + 40 ? B.rail - 6 : NaN;
  return { phone, wide, ax, ay, cell, fadeT, fadeB };
}

export function HeroMonth({
  stageRef,
  ledgerRef,
  drawing = false,
}: {
  stageRef: RefObject<HTMLElement | null>;
  ledgerRef: RefObject<HTMLElement | null>;
  drawing?: boolean;
}) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const crispRef = useRef<HTMLCanvasElement>(null);
  const glowRef = useRef<HTMLCanvasElement>(null);
  const box = useRef<Box>({ l: 0, t: 0, r: 0, b: 0, w: 0, h: 0, rail: NaN, ok: false });
  const clock = useRef<{ origin: number; seen: boolean }>({ origin: NaN, seen: false });
  const frameRef = useRef<MonthFrame | null>(null);
  const sentRef = useRef<HTMLDivElement>(null);
  const wake = useRef<(() => void) | null>(null);

  const measure = () => {
    const stage = stageRef.current;
    const ledger = ledgerRef.current;
    if (!stage || !ledger) return;
    const s = stage.getBoundingClientRect();
    const l = ledger.getBoundingClientRect();
    const rail = stage.querySelector<HTMLElement>(".rg-hero-rail")?.getBoundingClientRect();
    box.current = {
      rail: rail ? rail.top - s.top : NaN,
      l: l.left - s.left,
      t: l.top - s.top,
      r: l.right - s.left,
      b: l.bottom - s.top,
      w: s.width,
      h: s.height,
      ok: s.width > 0 && l.width > 0,
    };
    // The sentinel sits where the month will be drawn.
    const sent = sentRef.current;
    if (sent && box.current.ok) {
      const q = place(box.current);
      sent.style.transform = `translate(${Math.round(q.ax)}px, ${Math.round(q.ay)}px)`;
    }
  };

  // Below lg: the month plays when it scrolls into view, not on load.
  useEffect(() => {
    const sent = sentRef.current;
    if (drawing || !sent) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (!entries[entries.length - 1].isIntersecting) return;
        clock.current.seen = true;
        io.disconnect();
        wake.current?.();
      },
      { rootMargin: "0px 0px -18% 0px" },
    );
    io.observe(sent);
    return () => io.disconnect();
  }, [drawing]);

  useHallCanvas({
    wrap: wrapRef,
    crisp: crispRef,
    glow: glowRef,
    gate: stageRef,
    scroll: false,
    pointer: false,
    wake,
    measure,
    prime: (p) => primeMonth(p, (box.current.w || 1440) < 768, drawing),
    draw: (h) => {
      const B = box.current;
      if (!B.ok) measure();
      if (!B.ok) return false;
      const q = place(B);
      const C = clock.current;
      if (!(C.origin === C.origin) && !drawing && !h.reduced) {
        if (q.wide) {
          // One clock with the ledger's entrance: its draw-in's start time.
          C.origin = h.now;
          const el = stageRef.current?.querySelector<HTMLElement>(".rg-ledger-draw");
          const anim = el?.getAnimations?.().find((a) => (a as CSSAnimation).animationName === "rgDrawIn");
          const st = anim?.startTime;
          if (typeof st === "number" && st <= h.now) C.origin = st;
        } else if (C.seen) {
          C.origin = h.now;
        } else {
          // Not yet in view: nothing drawn, nothing scheduled.
          return false;
        }
      }
      const t = drawing || h.reduced ? Infinity : (h.now - C.origin) / 1000;
      const { phone, ax, ay, cell, fadeT, fadeB } = q;
      const F =
        frameRef.current ??
        (frameRef.current = {
          p: h.p, view: h.view, t: 0, ax: 0, ay: 0, cell: 1, fadeT: NaN, fadeB: NaN, cam: CAM, drawing,
          bl: NaN, bt: 0, br: 0, bb: 0, compact: false,
        });
      F.p = h.p;
      F.view = h.view;
      F.t = t;
      F.ax = ax;
      F.ay = ay;
      F.cell = cell;
      F.fadeT = fadeT;
      F.fadeB = fadeB;
      F.cam = phone ? CAM_PHONE : CAM;
      F.drawing = drawing || h.xray;
      F.bl = B.l;
      F.bt = B.t;
      F.br = B.r;
      F.bb = B.b;
      F.compact = phone;
      const moving = drawMonth(F);
      return moving && !drawing;
    },
  });

  return (
    <div
      ref={wrapRef}
      className={drawing ? "rg-month rg-month-lens" : "rg-month"}
      aria-hidden
      data-xray-dup={drawing ? "" : undefined}
    >
      <canvas ref={glowRef} className="rg-month-glow" />
      <canvas ref={crispRef} className="rg-month-crisp" />
      {!drawing && <div ref={sentRef} className="rg-month-sentinel" />}
    </div>
  );
}
