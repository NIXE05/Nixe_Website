/**
 * Runs in <head> before first paint. Marks the visit for the homepage cold
 * open (components/intro/ColdOpen.tsx), whose overlay keys off
 * html[data-intro]: the homepage only, once per session, never under reduced
 * motion, and never on a deep link (a visitor arriving at /#contact wants the
 * form, not a film).
 *
 * `/?intro` replays it regardless of the session flag, for review. In
 * development `/?intro=2.4` also freezes the film at 2.4 s (see
 * components/intro/boot.ts).
 *
 * Failsafe: the film's own script (inlined at the top of <body>) sets
 * `window.__nixeFilm` when it starts. If the document finishes parsing and it
 * never did, the page is released at once; and nothing holds the page longer
 * than 12.5 s, whatever happens (a skip that was never released included:
 * the skip state also locks scrolling). That is the ~7.8 s film plus about
 * 4.7 s: room for a worker that is slow to draw its first frame (1.5 s) and
 * for the most the film's opening can pause (1.2 s, lib/intro.ts), never
 * enough to trap anyone.
 */
export const INTRO_SCRIPT = `try{var d=document.documentElement,f=/[?&]intro(=|&|$)/.test(location.search);if(location.pathname==="/"&&!location.hash&&!matchMedia("(prefers-reduced-motion: reduce)").matches&&(f||!sessionStorage.getItem("nixe-intro"))){d.setAttribute("data-intro","play");window.__nixeIntroT0=performance.now();sessionStorage.setItem("nixe-intro","1");var x=function(){var a=d.getAttribute("data-intro");if(a==="play"||a==="skip"){d.setAttribute("data-intro","done");window.dispatchEvent(new Event("nixe:intro-skip"))}};document.addEventListener("DOMContentLoaded",function(){if(!window.__nixeFilm)x()});setTimeout(x,125e2)}}catch(e){}`;
