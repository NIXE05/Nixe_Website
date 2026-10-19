/**
 * The Clavis intro's gate: an inline script that runs as /clavis is parsed,
 * before its first paint, and marks the visit with html[data-clavis-intro]:
 *
 *   play   the intro is showing (first visit per session, no deep link, no
 *          reduced motion; `?intro` replays it)
 *   open   the visitor opened the front desk: the intro fades into the desk
 *   done   gone
 *
 * The intro's drawing is pure CSS keyed off "play", so it runs before React
 * arrives; ClavisIntro.tsx only wires the button, the keys and the timers.
 */
export const INTRO_ATTR = "data-clavis-intro";
export const OPEN_EVENT = "clavis:open";

export const GATE_SCRIPT = `try{var d=document.documentElement,q=/[?&]intro(=|&|$)/.test(location.search);if(/^\\/clavis\\/?$/.test(location.pathname)&&!location.hash&&!matchMedia("(prefers-reduced-motion: reduce)").matches&&(q||!sessionStorage.getItem("clavis-intro"))){d.setAttribute("${INTRO_ATTR}","play");sessionStorage.setItem("clavis-intro","1");setTimeout(function(){if(d.getAttribute("${INTRO_ATTR}")==="play")d.setAttribute("${INTRO_ATTR}","done")},16000)}}catch(e){}`;

export function introPlaying(): boolean {
  return typeof document !== "undefined" && document.documentElement.getAttribute(INTRO_ATTR) === "play";
}
