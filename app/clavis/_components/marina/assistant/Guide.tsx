"use client";

import "./assistant.css";

/**
 * Show me / Do it for me, drawn over a screen the way the app's guide runtime
 * lights the real one (lib/guide/light.ts and globals.css "SHOW ME" on
 * develop): an amber glow round the whole screen, the screen dimmed with the
 * one control cut out bright and ringed, a hand pointer that glides to it,
 * and the pill at the bottom centre. Positions are percentages of the
 * container, which must clip (overflow: hidden), or the dim would spill.
 *
 * The pill is the app's: the mode, "Step n of m", Take over only while Clavis
 * is acting, and Stop. There is no Next: a step moves on only when the person
 * presses the lit control (lib/guide/player.ts).
 *
 * On the site only transform and opacity animate: the app pulses its ring by
 * box-shadow, which repaints every frame. The hand rides a full-size layer,
 * so a translate in % of that layer is a % of the screen.
 */
export type Box = { x: number; y: number; w: number; h: number };

export function Guide({
  target,
  hand,
  step,
  of,
  mode,
  acting = false,
  pressing = false,
  onStop,
}: {
  target: Box | null;
  hand: { x: number; y: number } | null;
  step: number;
  of: number;
  mode: "Show me" | "Do it for me";
  acting?: boolean;
  pressing?: boolean;
  onStop?: () => void;
}) {
  return (
    <div className="as-guide" data-acting={acting || undefined}>
      <div aria-hidden className="as-guide-frame" />
      {target && (
        <div
          aria-hidden
          key={`${target.x}-${target.y}`}
          className="as-guide-ring"
          style={{ left: `${target.x}%`, top: `${target.y}%`, width: `${target.w}%`, height: `${target.h}%` }}
        >
          <i className="as-guide-ping" />
        </div>
      )}
      {hand && (
        <div aria-hidden className="as-hand-layer" style={{ transform: `translate(${hand.x}%, ${hand.y}%)` }}>
          <svg className="as-hand" data-pressing={pressing || undefined} viewBox="0 0 24 28" width="28" height="32">
            <path
              d="M9 2.5c0-1 .8-1.7 1.7-1.7s1.7.8 1.7 1.7v9.2l1.2-.4c1-.3 2 .3 2.3 1.3l.1.3 1.1-.2c1-.2 2 .5 2.2 1.5l.1.4 1 0c1.1 0 2 .9 2 2v4.4c0 3.8-3.1 6.9-6.9 6.9h-2.6c-2.1 0-4-1-5.3-2.6L2.6 19.6c-.7-.9-.6-2.2.3-2.9.9-.7 2.2-.6 2.9.3L9 20.2V2.5z"
              fill="#fff"
              stroke="#1f2329"
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
          </svg>
        </div>
      )}
      <div className="as-guide-pill" data-acting={acting || undefined}>
        <i className="as-guide-dot" />
        <b>{mode}</b>
        <span className="as-guide-count">
          <span className="as-guide-step">Step </span>
          {step} of {of}
        </span>
        {acting && <span className="as-guide-btn">Take over</span>}
        {onStop ? (
          <button type="button" className="as-guide-btn" onClick={onStop}>
            Stop
          </button>
        ) : (
          <span className="as-guide-btn">Stop</span>
        )}
      </div>
    </div>
  );
}
