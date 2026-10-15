/**
 * Runs before first paint. Marks the visit for the homepage cold open
 * (components/intro/ColdOpen.tsx), whose CSS keys off html[data-intro]:
 * the homepage only, once per session, never under reduced motion, and never
 * on a deep link (a visitor arriving at /#contact wants the form, not a film).
 */
export const INTRO_SCRIPT = `try{var d=document.documentElement;if(location.pathname==="/"&&!location.hash&&!matchMedia("(prefers-reduced-motion: reduce)").matches&&!sessionStorage.getItem("nixe-intro")){d.setAttribute("data-intro","play");window.__nixeIntroT0=performance.now();sessionStorage.setItem("nixe-intro","1")}}catch(e){}`;
