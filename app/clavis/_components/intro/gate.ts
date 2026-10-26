/**
 * The Clavis intro's gate: an inline script that runs as /clavis is parsed,
 * before its first paint, and marks the visit with html[data-clavis-intro]:
 *
 *   play   the intro is showing (first visit per session, no deep link, no
 *          reduced motion; `?intro` replays it)
 *   open   the visitor opened the door: the intro fades into the hotel's
 *          opening shot
 *   done   gone
 *
 * The intro's drawing is pure CSS keyed off "play", so it runs before React
 * arrives; ClavisIntro.tsx only wires the button, the keys and the timers.
 *
 * Its timers all count from the page's load, never from hydration, which can
 * land late: the intro opens itself at INTRO_AUTO_OPEN_MS, and if it is still
 * playing at INTRO_FAILSAFE_MS (no script ever wired it) the gate clears it
 * and fires OPEN_EVENT, so the corridor's lights never wait on an intro that
 * is gone. clavis.css hides it at the same moment (`cv-gone`).
 */
export const INTRO_ATTR = "data-clavis-intro";
export const OPEN_EVENT = "clavis:open";
export const INTRO_AUTO_OPEN_MS = 10500;
/** By here the intro has drawn itself (its "Open the door" has faded in, clavis.css): the hotel is built after it. */
export const INTRO_DRAWN_MS = 6900;
export const INTRO_FAILSAFE_MS = 14000;

// The timer is set before the session flag: a storage that throws on write
// must not leave the intro without its failsafe.
export const GATE_SCRIPT = `try{var d=document.documentElement,q=/[?&]intro(=|&|$)/.test(location.search);if(/^\\/clavis\\/?$/.test(location.pathname)&&!location.hash&&!matchMedia("(prefers-reduced-motion: reduce)").matches&&(q||!sessionStorage.getItem("clavis-intro"))){d.setAttribute("${INTRO_ATTR}","play");setTimeout(function(){if(d.getAttribute("${INTRO_ATTR}")==="play"){d.setAttribute("${INTRO_ATTR}","done");window.dispatchEvent(new Event("${OPEN_EVENT}"))}},${INTRO_FAILSAFE_MS});sessionStorage.setItem("clavis-intro","1")}}catch(e){}`;

export function introPlaying(): boolean {
  return typeof document !== "undefined" && document.documentElement.getAttribute(INTRO_ATTR) === "play";
}
