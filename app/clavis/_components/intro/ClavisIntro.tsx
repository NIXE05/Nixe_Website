"use client";

import { useEffect, useRef } from "react";

import { SoundToggle } from "../desk/SoundToggle";
import { INTRO_ATTR, OPEN_EVENT } from "./gate";

/**
 * The Clavis intro, in the spirit of jyxdi's and NIXE's: on a dark, warm
 * ground the wordmark draws itself stroke by stroke, the amber dot drops into
 * place and its light blooms, a hand writes the line, "the key to running it
 * all, intelligently.", and underlines its last word, and the visitor is asked
 * in: "Open the front desk →" (or wait a moment). Opening clicks the desk lamp
 * on and plays the desk's opening shot (DeskStage listens for OPEN_EVENT).
 *
 * The drawing is CSS (clavis.css, "THE INTRO"), so it starts during parse.
 * Any key or wheel opens it at once; it opens by itself after a while; a CSS
 * failsafe and the gate's own timer clear it if script never runs.
 */
const LETTERS = ["C", "l", "a", "v", "i", "s"];

export function ClavisIntro() {
  const opener = useRef<() => void>(() => {});

  useEffect(() => {
    const d = document.documentElement;
    if (d.getAttribute(INTRO_ATTR) !== "play") return;
    let done = false;
    const timers: number[] = [];
    const open = () => {
      if (done) return;
      done = true;
      d.setAttribute(INTRO_ATTR, "open");
      window.dispatchEvent(new Event(OPEN_EVENT));
      timers.push(window.setTimeout(() => d.setAttribute(INTRO_ATTR, "done"), 1000));
      off();
    };
    opener.current = open;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Tab" || e.key === "Shift") return;
      open();
    };
    const onWheel = () => open();
    const off = () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("wheel", onWheel);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("wheel", onWheel, { passive: true });
    timers.push(window.setTimeout(open, 10500));
    return () => {
      off();
      timers.forEach((t) => window.clearTimeout(t));
    };
  }, []);

  return (
    <div className="cv-intro" role="dialog" aria-label="Clavis" data-lenis-prevent>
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
            Open the front desk <span aria-hidden>→</span>
          </button>
          <span className="cv-wait">or wait a moment</span>
        </div>
      </div>
      <div className="cv-corner">
        <SoundToggle />
      </div>
    </div>
  );
}
