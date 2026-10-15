"use client";

import { useEffect, useRef, type CSSProperties } from "react";

import { DONE_MS, introPlaying, introRemainingMs, skipIntro } from "@/lib/intro";
import { INK, MARK_H, MARK_W, SKELETON, STEM_GUIDES, X_NODE } from "@/lib/mark";

/**
 * The cold open: the NIXE mark is drafted on a blueprint sheet, inked, and
 * then the sheet opens like an aperture from the point where the X's strokes
 * cross while the mark flies up into the nav.
 *
 * All of the choreography is CSS (see "Cold open" in globals.css), so it
 * starts at first paint rather than at hydration. It is server-rendered here
 * and stays display:none unless the inline script in app/layout.tsx marked
 * this visit with html[data-intro="play"]: the homepage only, once per
 * session, never under reduced motion.
 *
 * This component only: measures where the nav mark really is so the flight
 * lands exactly on it, lets any key/click/wheel/touch skip, and marks the
 * intro done afterwards so the overlay leaves the render tree.
 */

const SK_T = [0.42, 0.58, 0.68, 0.78, 0.86, 0.92, 0.96, 1.0];
const INK_T = [1.3, 1.37, 1.42, 1.46, 1.5, 1.52, 1.54, 1.56];

function RegMark({ style }: { style: CSSProperties }) {
  return (
    <svg className="co-reg" style={style} viewBox="0 0 22 22" fill="none" aria-hidden>
      <circle cx="11" cy="11" r="6" stroke="currentColor" />
      <path d="M11 0V22M0 11H22" stroke="currentColor" />
    </svg>
  );
}

export function ColdOpen() {
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!introPlaying()) return;
    const root = rootRef.current;
    if (!root) return;

    // Land the flight exactly on the nav mark, whatever the bar's height.
    const target = document.querySelector<HTMLElement>("[data-nav-wordmark]");
    if (target) {
      const r = target.getBoundingClientRect();
      if (r.width > 0) {
        root.style.setProperty("--nav-x", `${r.left}px`);
        root.style.setProperty("--nav-y", `${r.top}px`);
        root.style.setProperty("--nav-w", `${r.width}px`);
      }
    }

    const finish = () => {
      if (document.documentElement.dataset.intro !== "done") {
        document.documentElement.dataset.intro = "done";
      }
    };

    let skipTimer = 0;
    const onSkip = () => {
      teardown();
      skipIntro();
      skipTimer = window.setTimeout(finish, 420);
    };
    const events = ["keydown", "pointerdown", "wheel", "touchstart"] as const;
    const teardown = () => {
      events.forEach((e) => window.removeEventListener(e, onSkip));
    };
    events.forEach((e) => window.addEventListener(e, onSkip, { passive: true }));

    const doneTimer = window.setTimeout(() => {
      teardown();
      finish();
    }, introRemainingMs(DONE_MS) + 60);

    return () => {
      teardown();
      window.clearTimeout(doneTimer);
      window.clearTimeout(skipTimer);
    };
  }, []);

  return (
    <div ref={rootRef} className="cold-open" aria-hidden>
      <div className="co-sheet">
        <div className="co-grid" />

        <RegMark style={{ left: 22, top: 22 }} />
        <RegMark style={{ right: 22, top: 22 }} />
        <RegMark style={{ left: 22, bottom: 22 }} />
        <RegMark style={{ right: 22, bottom: 22 }} />

        <span className="co-label" style={{ left: 58, top: 28, "--t": "0.12s" } as CSSProperties}>
          NIXE Labs · Drawing 00 · Identity
        </span>
        <span className="co-label hidden sm:block" style={{ right: 58, top: 28, "--t": "0.2s" } as CSSProperties}>
          Rev 2.0 · 2026
        </span>
        <span className="co-label hidden sm:block" style={{ left: 58, bottom: 28, "--t": "0.28s" } as CSSProperties}>
          43.8561° N · 79.2673° W / 12.9716° N · 77.5946° E
        </span>
        <span className="co-label" style={{ right: 58, bottom: 28, "--t": "0.34s" } as CSSProperties}>
          Scale 1:1 · Sheet 00
        </span>

        <div className="co-stage">
          {/* Cap line, baseline, and the X's waist */}
          <div className="co-gh" style={{ top: 0, "--t": "0.08s" } as CSSProperties} />
          <div className="co-gh" style={{ top: "100%", "--t": "0.16s" } as CSSProperties} />
          <div className="co-gh" style={{ top: "50%", opacity: 0.5, "--t": "0.26s" } as CSSProperties} />
          {STEM_GUIDES.map((f, i) => (
            <div
              key={f}
              className="co-gv"
              style={{ left: `${f * 100}%`, "--t": `${0.3 + i * 0.05}s` } as CSSProperties}
            />
          ))}

          {/* Cap height, left */}
          <svg
            className="co-dim"
            style={{ left: -44, top: 0, height: "100%", width: 30, "--t": "0.95s" } as CSSProperties}
            viewBox="0 0 30 100"
            preserveAspectRatio="none"
            fill="none"
            aria-hidden
          >
            <path d="M15 0V100M8 0H22M8 100H22" stroke="currentColor" vectorEffect="non-scaling-stroke" />
          </svg>
          <span
            className="co-label hidden sm:block"
            style={{ left: -44, top: "50%", transform: "translate(-100%, -50%)", "--t": "1s" } as CSSProperties}
          >
            CAP 100
          </span>

          {/* Overall width, above */}
          <svg
            className="co-dim"
            style={{ left: 0, top: -40, width: "100%", height: 20, "--t": "1.02s" } as CSSProperties}
            viewBox="0 0 100 20"
            preserveAspectRatio="none"
            fill="none"
            aria-hidden
          >
            <path d="M0 10H100M0 3V17M100 3V17" stroke="currentColor" vectorEffect="non-scaling-stroke" />
          </svg>
          <span
            className="co-label"
            style={{ left: "50%", top: -40, transform: "translate(-50%, -110%)", "--t": "1.06s" } as CSSProperties}
          >
            345 · STEM 21
          </span>

          {/* The X's angle */}
          <span
            className="co-label"
            style={{
              left: `${(X_NODE.x / MARK_W) * 100}%`,
              top: "100%",
              transform: "translate(-50%, 70%)",
              "--t": "1.1s",
            } as CSSProperties}
          >
            ∠ 32.6°
          </span>
        </div>
      </div>

      <svg className="co-mark" viewBox={`0 0 ${MARK_W} ${MARK_H}`} aria-hidden>
        <defs>
          <clipPath id="co-clip">
            <rect x={-10} y={0} width={MARK_W + 20} height={MARK_H} />
          </clipPath>
        </defs>
        <g>
          {SKELETON.map((s, i) => (
            <path
              key={s.d}
              className="co-sk"
              d={s.d}
              pathLength={1}
              style={{ "--t": `${SK_T[i]}s` } as CSSProperties}
            />
          ))}
        </g>
        <g
          clipPath="url(#co-clip)"
          fill="none"
          stroke="currentColor"
          strokeLinejoin="miter"
          strokeMiterlimit={10}
        >
          {INK.map((s, i) => (
            <path
              key={s.d}
              className="co-ink"
              d={s.d}
              style={{ "--sw": s.w, "--t": `${INK_T[i]}s` } as CSSProperties}
            />
          ))}
        </g>
        <circle className="co-node" cx={X_NODE.x} cy={X_NODE.y} r={3.4} />
      </svg>
    </div>
  );
}
