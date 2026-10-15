"use client";

import { coldOpenMarkup } from "./markup";

/**
 * The cold open: a ~3.3 s luminous film on navy. A line ignites, the drawing
 * sheet assembles itself, plotter heads trace the NIXE mark across most of
 * the screen and ink it, then the camera pulls back hard to show that the
 * mark is the core of a whole system drawing. It pushes back in to the mark,
 * the X ignites and opens into a window onto the page, and the camera punches
 * through the X node until the page is all there is.
 *
 * The overlay is plain markup with a canvas and an inline script, so the film
 * starts while the HTML is still being parsed, never waiting for hydration.
 * React treats its contents as opaque (dangerouslySetInnerHTML, and
 * suppressHydrationWarning because the script resizes the canvas and clears
 * the overlay's background before React arrives) and never touches them.
 * `data-lenis-prevent` keeps lenis from scrolling the page under it.
 *
 * The markup is built only on the server (Next folds `typeof window` per
 * target), so neither the client bundle nor the RSC payload carries a second
 * copy of the film: hydration keeps the server's DOM as it is, and a client-
 * side visit to "/" renders an empty overlay, which is right, because the
 * film only ever plays on a first load.
 *
 * It only plays when the head script (lib/introScript.ts) marked the visit
 * with html[data-intro="play"]: the homepage, once per session, never under
 * reduced motion, never on a deep link. Otherwise the overlay is display:none
 * and the script returns at once. Timing and the aperture's framing:
 * lib/intro.ts.
 *
 *   components/intro/boot.ts    main thread: clock, worker, glyph atlas, input, exit
 *   components/intro/film.ts    the engine that draws every frame
 *   components/intro/system.ts  the architecture the pull-back reveals
 *   components/intro/markup.ts  assembles the canvas + inline script
 */
const MARKUP = typeof window === "undefined" ? coldOpenMarkup() : "";

export function ColdOpen() {
  return (
    <div
      className="cold-open plate-night"
      aria-hidden
      data-lenis-prevent
      suppressHydrationWarning
      dangerouslySetInnerHTML={{ __html: MARKUP }}
    />
  );
}
