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
 * and fires OPEN_EVENT, so nothing waits on an intro that is gone.
 * clavis.css hides it at the same moment (`cv-gone`).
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

/**
 * The hotel's time of day, by the visitor's own clock (no place, no season):
 * marked on <html> before the first paint, so the model outside is drawn for
 * it from the start, and its picture asked for at once. The hours are
 * layout.ts `skyAt`'s; `?sky=day` (night, dawn, dusk) shows another. Without
 * motion the page shows the night's model (MarinaStatic), so it is the night.
 */
export const SKY_ATTR = "data-clavis-sky";
export const SKY_SCRIPT = `try{var t=new Date,h=t.getHours()+t.getMinutes()/60,m=/[?&]sky=(night|dawn|day|dusk)/.exec(location.search),s=matchMedia("(prefers-reduced-motion: reduce)").matches?"night":m?m[1]:h<5.5||h>=20?"night":h<7.5?"dawn":h<17.5?"day":"dusk";document.documentElement.setAttribute("${SKY_ATTR}",s);var l=document.createElement("link");l.rel="preload";l.as="image";l.href="/apps/clavis/model/exterior-"+s+".webp";l.fetchPriority="high";document.head.appendChild(l)}catch(e){}`;

export function introPlaying(): boolean {
  return typeof document !== "undefined" && document.documentElement.getAttribute(INTRO_ATTR) === "play";
}
