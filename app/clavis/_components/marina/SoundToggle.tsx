"use client";

import { useSound } from "./sound";

/** The speaker toggle: sound is off until the visitor turns it on. A toggle:
 *  its name stays put and aria-pressed carries the state; the icon shows it. */
export function SoundToggle({ className }: { className?: string }) {
  const [on, toggle] = useSound();
  return (
    <button type="button" onClick={toggle} aria-pressed={on} className={`mr-sound ${on ? "is-on" : ""} ${className ?? ""}`}>
      <svg width="16" height="14" viewBox="0 0 16 14" aria-hidden>
        <path d="M1 5h3l4-3.5v11L4 9H1z" fill="currentColor" />
        {on ? (
          <>
            <path d="M10.5 4.2a4 4 0 0 1 0 5.6" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
            <path d="M12.6 2.2a7 7 0 0 1 0 9.6" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
          </>
        ) : (
          <path d="M11 4.5l4 5M15 4.5l-4 5" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
        )}
      </svg>
      <span>Sound</span>
    </button>
  );
}
