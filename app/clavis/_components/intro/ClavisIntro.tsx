"use client";

import { useEffect, useRef } from "react";

import { lockScroll, scrollToY } from "@/lib/scroll";

import { SoundToggle } from "../corridor/SoundToggle";
import { INTRO_ATTR, INTRO_AUTO_OPEN_MS, OPEN_EVENT } from "./gate";

/**
 * The Clavis intro, in the spirit of jyxdi's and NIXE's: on a dark, warm
 * ground the wordmark draws itself stroke by stroke, the amber dot drops into
 * place and its light blooms, a hand writes the line, "the key to running it
 * all, intelligently.", and underlines its last word, and the visitor is asked
 * in: "Open the door →" (or wait a moment); "Skip intro" in the corner does the same from the first second. Opening switches the hotel's
 * lights on and plays its opening shot (CorridorStage listens for
 * OPEN_EVENT).
 *
 * The drawing is CSS (clavis.css, "THE INTRO"), so it starts during parse.
 * While it plays it is a modal dialog: the rest of the page is inert, so Tab
 * stays on its two buttons. Any key (other than a modifier, or one meant for
 * its buttons), a wheel, a swipe or a press outside its buttons opens it at
 * once; it opens by itself INTRO_AUTO_OPEN_MS into the page's load; a CSS
 * failsafe and the gate's own timer clear it if this script never runs.
 *
 * A wheel or a swipe that opens it must not also move the page: it used to
 * carry on scrolling underneath and skip the hero (measured 2026-11-13: y 600
 * on a desktop, y 1235 on a phone). So the page is held still through the
 * fade, and put back at the top if anything moved it.
 */
const LETTERS = ["C", "l", "a", "v", "i", "s"];
/** Keys that only modify another, or move between the intro's buttons. */
const QUIET = new Set(["Tab", "Shift", "Control", "Alt", "AltGraph", "Meta", "CapsLock", "Fn"]);

export function ClavisIntro() {
  const ref = useRef<HTMLDivElement>(null);
  const opener = useRef<() => void>(() => {});

  useEffect(() => {
    const d = document.documentElement;
    const root = ref.current;
    if (!root || d.getAttribute(INTRO_ATTR) !== "play") return;
    const timers: number[] = [];

    // Everything but the intro sits out while it plays: every sibling on the
    // way up to <body> goes inert, and comes back as it opens.
    const benched: Element[] = [];
    for (let el: Element = root; el.parentElement && el !== document.body; el = el.parentElement) {
      for (const sib of Array.from(el.parentElement.children)) {
        if (sib === el || sib.hasAttribute("inert")) continue;
        sib.setAttribute("inert", "");
        benched.push(sib);
      }
    }

    const ownButton = (t: EventTarget | null) => t instanceof Element && !!t.closest(".cv-intro button");
    const open = () => {
      if (d.getAttribute(INTRO_ATTR) !== "play") return;
      d.setAttribute(INTRO_ATTR, "open");
      window.dispatchEvent(new Event(OPEN_EVENT));
      timers.push(window.setTimeout(() => d.getAttribute(INTRO_ATTR) === "open" && d.setAttribute(INTRO_ATTR, "done"), 1000));
    };
    opener.current = open;
    let held = false;
    const openByGesture = () => {
      if (d.getAttribute(INTRO_ATTR) !== "play") return;
      held = true;
      lockScroll(true);
      open();
      timers.push(
        window.setTimeout(() => {
          held = false;
          lockScroll(false);
          if (window.scrollY > 0) scrollToY(0, { immediate: true });
        }, 900),
      );
    };
    const onKey = (e: KeyboardEvent) => {
      if (QUIET.has(e.key) || e.metaKey || e.ctrlKey || e.altKey) return;
      // Its buttons answer their own keys; Escape still closes it from them.
      if (e.key !== "Escape" && ownButton(e.target)) return;
      open();
    };
    const onPointer = (e: PointerEvent) => {
      if (!ownButton(e.target)) open();
    };
    // Leaving, whoever opened it (the gate's failsafe fires OPEN_EVENT too).
    const settle = () => {
      benched.splice(0).forEach((el) => el.removeAttribute("inert"));
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pointerdown", onPointer);
      window.removeEventListener("wheel", openByGesture);
      window.removeEventListener("touchmove", openByGesture);
      window.removeEventListener(OPEN_EVENT, settle);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointerdown", onPointer);
    window.addEventListener("wheel", openByGesture, { passive: true });
    window.addEventListener("touchmove", openByGesture, { passive: true });
    window.addEventListener(OPEN_EVENT, settle);
    timers.push(window.setTimeout(open, Math.max(0, INTRO_AUTO_OPEN_MS - performance.now())));
    return () => {
      settle();
      timers.forEach((t) => window.clearTimeout(t));
      if (held) lockScroll(false);
      // Gone mid-fade: finish it, or the page keeps a dead overlay.
      if (d.getAttribute(INTRO_ATTR) === "open") d.setAttribute(INTRO_ATTR, "done");
    };
  }, []);

  return (
    <div ref={ref} className="cv-intro" role="dialog" aria-modal="true" aria-label="Clavis" data-lenis-prevent>
      <div aria-hidden className="cv-orbs">
        <i />
        <i />
        <i />
      </div>
      <div aria-hidden className="cv-bloom" />
      <svg className="cv-mark" viewBox="0 0 1000 300" role="img" aria-label="Clavis">
        <circle className="cv-dot" cx="86" cy="168" r="34" fill="#F59E0B" />
        <text x="160" y="232" style={{ fontFamily: "var(--font-jakarta), system-ui, sans-serif", fontWeight: 800, fontSize: 236, letterSpacing: "-0.02em" }}>
          {LETTERS.map((l, i) => (
            <tspan key={i} style={{ ["--i" as string]: i }}>
              {l}
            </tspan>
          ))}
        </text>
      </svg>
      <div className="cv-below">
        <p className="cv-hand">
          <span className="cv-l1">the key to running it all,</span>{" "}
          <span className="cv-l2">
            intelligently.
            <svg aria-hidden className="cv-swash" viewBox="0 0 300 24" preserveAspectRatio="none">
              <path d="M4 15 C 70 7, 160 5, 296 11" />
            </svg>
          </span>
        </p>
        <div className="cv-cta">
          <button type="button" className="cv-open" onClick={() => opener.current()}>
            Open the door <span aria-hidden>→</span>
          </button>
          <span className="cv-wait">or wait a moment</span>
        </div>
      </div>
      <div className="cv-corner">
        <SoundToggle />
        {/* Shown from the intro's first second (2026-12-01): "Open the door" only comes once the line is written. */}
        <button type="button" className="cv-skip" onClick={() => opener.current()}>
          Skip intro <span aria-hidden>→</span>
        </button>
      </div>
    </div>
  );
}
