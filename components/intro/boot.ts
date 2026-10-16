/* eslint-disable @typescript-eslint/no-explicit-any */

/**
 * Starts the cold open film. Runs on the main thread from an inline <script>
 * inside the overlay, while the HTML is still being parsed, so the film does
 * not wait for React.
 *
 * SELF-CONTAINED, like film.ts: ColdOpen serialises it with toString().
 *
 * - Clock: stamps `window.__nixeIntroT0` when the film starts; lib/intro.ts
 *   times the hero's handover from it. The film re-stamps it on its first
 *   drawn frame and again whenever a stall in its opening pauses it (the
 *   elastic opening, film.ts loop()); each time, every waiter re-times
 *   itself (CLOCK_EVENT) and so do the film's own cues here.
 * - Engine: in a Web Worker on an OffscreenCanvas when the browser can (so
 *   hydration and the 3D hero's start-up cannot stall a frame), otherwise on
 *   this thread. A worker that fails or never reports a frame is replaced by
 *   the main-thread engine on a fresh canvas.
 * - Type: rasterises the glyphs the film needs from the page's own JetBrains
 *   Mono, once it has loaded, into an atlas the engine draws from (a worker
 *   cannot see the document's fonts). Each type size gets only its own
 *   characters.
 * - The letterbox: the bars' closed height goes on the overlay as `--co-bar`,
 *   so the skip affordance (markup, cold-open.css) sits in the bottom bar the
 *   film draws. It stays put while the bars open for the dive, and steps out
 *   of the way only when the X opens onto the page (`is-open`).
 * - The aperture: just before the film opens its X onto the page, the
 *   overlay's own backstop colour is dropped, so the canvas's cut-out shows
 *   the page and not the overlay.
 * - Input: any key, click, wheel or touch skips (an immediate handover, a
 *   0.24 s fade, the page released at 0.26 s). Until then nothing scrolls it:
 *   scroll keys, wheel and touch moves are cancelled, and the wheel never
 *   reaches lenis. The click a tap synthesises after its touchstart is
 *   swallowed, so the tap that skips never also presses whatever was under
 *   it. If the engine fails, the film skips. Nothing can hold the page.
 *
 * Review aids, development only (or with sessionStorage nixe-review=1):
 * `?intro=2.4` freezes the film at 2.4 s, `&film=main` forces the
 * main-thread engine, `&costats` leaves the film's frame times on
 * `window.__nixeFilmStats` (wall-clock pairs from its first frame, so a
 * pause shows) and the opening's total pause in ms on
 * `window.__nixeFilmSlip`. A bare `?intro` replays it anywhere (the head
 * gate in lib/introScript.ts).
 */
export function coBoot(engine: any, cfg: any) {
  var d = document.documentElement;
  var w = window as any;
  if (d.getAttribute("data-intro") !== "play") return;
  var root: any = document.currentScript && document.currentScript.parentNode;
  var cv: any = root && root.querySelector("canvas");
  var state = "play";
  var timers: number[] = [];
  // The film's own cues (the push, the aperture, the exit), re-timed
  // whenever its clock moves.
  var cues: number[] = [];
  var wk: any = null, E: any = null, url = "";
  var guardUntil = 0;

  var review = !!cfg.dev;
  try { if (sessionStorage.getItem("nixe-review") === "1") review = true; } catch (e) { /* storage blocked */ }
  var qs = review ? location.search : "";

  // ── input ─────────────────────────────────────────────────────────────────
  var SCROLL_KEY = /^( |Spacebar|PageUp|PageDown|ArrowUp|ArrowDown|ArrowLeft|ArrowRight|Home|End)$/;
  var onKey = function (e: any) {
    if (SCROLL_KEY.test(e.key)) e.preventDefault();
    skip(false);
  };
  var onWheel = function (e: any) {
    if (e.cancelable) e.preventDefault();
    // Capture on window runs first of all, so lenis never sees it.
    e.stopPropagation();
    skip(false);
  };
  var onTouchMove = function (e: any) { if (e.cancelable) e.preventDefault(); };
  var onDown = function () {
    guardUntil = performance.now() + 700;
    skip(false);
  };
  var onClick = function (e: any) {
    if (performance.now() < guardUntil) {
      e.preventDefault();
      e.stopPropagation();
    }
  };
  var LIVE = { capture: true, passive: false };
  var QUIET = { capture: true, passive: true };
  var INPUTS: any[] = [
    ["keydown", onKey, LIVE],
    ["wheel", onWheel, LIVE],
    ["touchmove", onTouchMove, LIVE],
    ["pointerdown", onDown, QUIET],
    ["touchstart", onDown, QUIET],
  ];

  function release() {
    if (state === "done") return;
    state = "done";
    cleanup();
    if (d.getAttribute("data-intro") !== "done") d.setAttribute("data-intro", "done");
    // The overlay is display:none from here on; let its full-screen backing
    // store go. (React treats the overlay's contents as opaque.)
    if (cv && cv.parentNode) cv.parentNode.removeChild(cv);
  }
  function cleanup() {
    timers.concat(cues).forEach(function (t) { clearTimeout(t); });
    INPUTS.forEach(function (l) { removeEventListener(l[0], l[1], l[2]); });
    // The click guard outlives the overlay by as long as it has left to run.
    setTimeout(function () { removeEventListener("click", onClick, LIVE as any); }, Math.max(0, guardUntil - performance.now()) + 50);
    removeEventListener(cfg.ev, onExternalSkip);
    removeEventListener("resize", onResize);
    removeEventListener("pointermove", onMove);
    if (wk) { wk.onerror = null; wk.onmessage = null; wk.terminate(); wk = null; }
    if (E) { E.stop(); E = null; }
    if (url) URL.revokeObjectURL(url);
  }
  // Skip: hand over now, fade fast (0.24 s, cold-open.css), release just
  // after. The hero starts on the same event, so the main thread is busy
  // while the timer waits: it is set short enough that the page is usable
  // within ~0.4 s of the input even then.
  function skip(external?: boolean) {
    if (state !== "play") return;
    state = "skip";
    if (d.getAttribute("data-intro") === "play") d.setAttribute("data-intro", "skip");
    timers.push(setTimeout(release, 260) as any);
    if (!external) dispatchEvent(new Event(cfg.ev));
  }
  function onExternalSkip() { skip(true); }
  // Declared before the try, so cleanup() can always name them.
  var onResize = function () {};
  var onMove = function (e: any) { void e; };

  try {
    if (!root || !cv) throw 0;
    if (document.visibilityState === "hidden") {
      // Opened in a background tab: nobody would see it. Let a later,
      // visible load of this session play it instead.
      try { sessionStorage.removeItem("nixe-intro"); } catch (e) { /* storage blocked */ }
      throw 0;
    }
    w.__nixeFilm = 1;
    var T0 = performance.now();
    w.__nixeIntroT0 = T0;
    var fzm = /[?&]intro=([\d.]+)/.exec(qs);
    var FZ = fzm ? parseFloat(fzm[1]) : -1;

    // The luminous blueprint palette, read from .plate-night on the overlay
    // (its tones resolve to the theme's --th-* primitives). The CSS pipeline
    // may shorten a hex, so #rgb is read too; anything else keeps NIXE's own.
    var cs = getComputedStyle(root);
    var col = function (v: string, fb: number[]) {
      var s = cs.getPropertyValue(v).trim(), m;
      if ((m = /^#([0-9a-f]{3})$/i.exec(s))) s = "#" + m[1].replace(/./g, "$&$&");
      if ((m = /^#([0-9a-f]{6})$/i.exec(s))) {
        var n = parseInt(m[1], 16);
        return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
      }
      return fb;
    };
    var bg = col("--tone-bg", [5, 10, 28]);
    var pal = {
      bg: bg,
      // The dark before the light comes on: the night ground at 40%, as
      // cold-open.css paints it before the first frame.
      bg0: bg.map(function (v: number) { return Math.round(v * 0.4); }),
      sc: col("--schem", [142, 162, 255]),
      hot: col("--tone-fg", [238, 242, 255]),
      box: col("--tone-raise", [11, 18, 48]),
    };
    // Device pixels, up to 2x and within a budget of ~8.3 M pixels (a
    // 1920 × 1080 screen at 2x): a 5K display at 2x would otherwise ask for a
    // canvas past Safari's area limit, and every full-screen pass costs fill
    // rate. Fixed for the film: the glyph atlas is rasterised at this scale.
    var dpr = Math.min(2, w.devicePixelRatio || 1,
      Math.sqrt(8.3e6 / Math.max(1, (root.clientWidth || innerWidth) * (root.clientHeight || innerHeight))));
    var size = function () {
      return { w: root.clientWidth || innerWidth, h: root.clientHeight || innerHeight, dpr: dpr, vw: innerWidth };
    };
    // The layout for this screen, the letterbox's closed height and the
    // drawing's scale: the same sums as film.ts setup(), which the type
    // sizes and the skip affordance's place in the bottom bar follow.
    var layout = function () {
      var s = size(), lay = s.w / s.h < 0.8 ? cfg.port : cfg.land, b = lay.bar;
      var bar = Math.round(Math.max(b.min * s.h, Math.min(b.max * s.h, b.aspect ? (s.h - s.w / b.aspect) / 2 : 0)));
      var hi = s.h - 2 * bar;
      var ls = Math.max(Math.min(s.w / lay.ref[0], hi / lay.ref[1]), Math.min(1, s.w / 2 / lay.fit[0], hi / 2 / lay.fit[1]));
      return { lay: lay, bar: bar, ls: ls };
    };
    var setBar = function () { root.style.setProperty("--co-bar", layout().bar + "px"); };
    setBar();
    var abs0 = performance.timeOrigin + T0;
    var stats = /[?&]costats/.test(qs);
    var alive = false, clocked = false;
    // The aperture: the overlay's own ground goes, so the canvas's cut-out
    // shows the page, and the skip affordance steps out of the way.
    var open = function () {
      root.style.background = "transparent";
      root.classList.add("is-open");
    };
    // The film's clock starts on its first drawn frame (a worker takes a
    // moment to spin up), and a stall in its opening moves it back (film.ts
    // loop()). Until the first frame lib/intro.ts reads the stamp above;
    // each new start re-stamps it, tells any waiter to re-time itself, and
    // re-times the aperture and the exit from it.
    var clock = function (abs: number) {
      if (FZ >= 0) return;
      clocked = true;
      abs0 = abs;
      T0 = abs - performance.timeOrigin;
      w.__nixeIntroT0 = T0;
      dispatchEvent(new Event(cfg.cev));
      cues.forEach(function (c) { clearTimeout(c); });
      var at = function (ms: number) { return Math.max(0, ms - (performance.now() - T0)); };
      cues = [
        setTimeout(open, at(cfg.tm.hit * 1000 - 120)) as any,
        setTimeout(function () {
          if (state === "play") root.classList.add("is-out");
        }, at(cfg.tm.hand)) as any,
        setTimeout(release, at(cfg.tm.done)) as any,
      ];
    };
    if (FZ >= cfg.tm.hit - 0.05) open();
    var onMsg = function (m: any) {
      if (m.k === "alive") { alive = true; clock(m.t0); }
      else if (m.k === "slip") clock(m.t0);
      else if (m.k === "fail") fallback();
      else if (m.k === "stats") { w.__nixeFilmStats = m.f; w.__nixeFilmSlip = m.slip; }
    };
    var post: (m: any, tr?: any[]) => void;
    var startMain = function (canvas: any) {
      E = engine();
      post = function (m: any) { if (E && E[m.k]) E[m.k](m); };
      var s = size();
      // After a fallback the film carries on from where it is.
      E.init({ canvas: canvas, w: s.w, h: s.h, dpr: s.dpr, vw: s.vw, t0: abs0, keep: clocked, freeze: FZ, cfg: cfg, pal: pal, send: onMsg, stats: stats });
    };
    // A canvas that has been handed to a worker cannot come back: the main
    // thread draws on a fresh one.
    var freshCanvas = function () {
      var c2 = document.createElement("canvas");
      c2.className = cv.className;
      c2.setAttribute("aria-hidden", "true");
      cv.parentNode.replaceChild(c2, cv);
      cv = c2;
      return c2;
    };
    var fellBack = false;
    var fallback = function () {
      if (state !== "play") return;
      // A failure reported by the main-thread engine (or with no worker to
      // fall back from) ends the film.
      if (fellBack || !wk) { skip(false); return; }
      fellBack = true;
      // Silence the worker first: errors it has already queued must not
      // reach the engine that replaces it.
      wk.onerror = null;
      wk.onmessage = null;
      wk.terminate();
      wk = null;
      alive = false;
      try { startMain(freshCanvas()); } catch (e) { skip(false); return; }
      if (atlasMeta) post({ k: "atlas", img: atlasCanvas, meta: atlasMeta });
    };

    var canWorker = false;
    try {
      canWorker = !!(cv.transferControlToOffscreen && w.Worker && w.OffscreenCanvas &&
        new w.OffscreenCanvas(1, 1).getContext("2d")) && !/[?&]film=main/.test(qs);
    } catch (e) { canWorker = false; }
    if (canWorker) {
      var off: any = null;
      try {
        url = URL.createObjectURL(new Blob(
          ["var F=(" + engine.toString() + ")();onmessage=function(e){var m=e.data;if(F[m.k])F[m.k](m)};"],
          { type: "text/javascript" },
        ));
        wk = new Worker(url);
        off = cv.transferControlToOffscreen();
        wk.onmessage = function (e: any) { onMsg(e.data); };
        wk.onerror = function () { fallback(); };
        var s0 = size();
        wk.postMessage({ k: "init", canvas: off, w: s0.w, h: s0.h, dpr: s0.dpr, vw: s0.vw, t0: abs0, freeze: FZ, cfg: cfg, pal: pal, stats: stats }, [off]);
        post = function (m: any, tr?: any[]) { if (wk) wk.postMessage(m, tr || []); };
      } catch (e) {
        if (wk) { wk.onerror = null; wk.onmessage = null; wk.terminate(); wk = null; }
        if (off) freshCanvas();
        canWorker = false;
      }
    }
    if (!canWorker) startMain(cv);
    // A film that has not drawn a frame by now is not going to.
    timers.push(setTimeout(function () { if (!alive) fallback(); }, 1500) as any);

    // The glyph atlas, in the page's own JetBrains Mono once it has loaded.
    var atlasCanvas: any = null, atlasMeta: any = null, atlasFinal = false;
    var fam = (getComputedStyle(d).getPropertyValue("--font-jetbrains") || "").trim() || "ui-monospace, monospace";
    // Built at the latest by 0.9 s (fallback face if it must), and once more
    // when the real face arrives if that was later.
    var build = function (final: boolean) {
      if (state !== "play" || atlasFinal || (atlasMeta && !final)) return;
      atlasFinal = final;
      // Each type size rasterises only the characters it is used for.
      var keys = ["hud", "small", "layer", "cap", "slate"];
      var tracks: any = { hud: 0.18, small: 0.12, layer: 0.24, cap: 0.32, slate: 0.46 };
      var c = document.createElement("canvas");
      var x: any = c.getContext("2d");
      var MAXW = 2048, meta: any = {}, cx = 0, cy = 0, rowH = 0, plan: any[] = [];
      // The system's type shrinks with its layout only on a screen too small
      // for it (film.ts setup() computes the same layout scale). The sheet's
      // margin, the captions and the slate keep their size.
      var L = layout(), lay = L.lay, ls = L.ls;
      keys.forEach(function (k) {
        var chars: any = {}, s = cfg.text[k];
        for (var i = 0; i < s.length; i++) chars[s.charAt(i)] = 1;
        var list = Object.keys(chars);
        var fixed = k === "hud" || k === "cap" || k === "slate";
        var fs = lay.fs[k] * (fixed ? 1 : Math.max(0.78, Math.min(1, ls / 0.88))) * dpr;
        x.font = "500 " + fs + "px " + fam;
        var gw = x.measureText("0").width;
        var pad = Math.ceil(fs * 0.45) + 1;
        var asc = Math.ceil(fs * 0.95);
        var cw = Math.ceil(gw) + pad * 2, ch = asc + Math.ceil(fs * 0.3) + pad * 2;
        var gl: any = {};
        // Each size starts a new row, so a row's height is its own size's.
        if (cx > 0) { cx = 0; cy += rowH; rowH = 0; }
        list.forEach(function (chr) {
          if (cx + cw > MAXW) { cx = 0; cy += rowH; rowH = 0; }
          gl[chr] = [cx, cy];
          plan.push([k, chr, cx, cy]);
          cx += cw;
          rowH = Math.max(rowH, ch);
        });
        meta[k] = { fs: fs, adv: gw + tracks[k] * fs, tr: tracks[k] * fs, pad: pad, cw: cw, ch: ch, mid: pad + asc - fs * 0.365, asc: asc, gl: gl };
      });
      c.width = MAXW;
      c.height = cy + rowH;
      x = c.getContext("2d");
      x.textBaseline = "alphabetic";
      x.fillStyle = "rgb(" + pal.sc.join(",") + ")";
      x.shadowColor = "rgba(" + pal.sc.join(",") + ",0.5)";
      plan.forEach(function (p) {
        var m = meta[p[0]];
        x.font = "500 " + m.fs + "px " + fam;
        x.shadowBlur = m.fs * 0.35;
        // Centred in its slot. A glyph the subset lacks (→, ∠) falls back to
        // a wider face; squeeze it to the slot rather than let it collide.
        var gw0 = m.adv - m.tr, cw0 = x.measureText(p[1]).width || gw0, k = Math.min(1, gw0 / cw0);
        x.save();
        x.translate(p[2] + m.pad + gw0 / 2, p[3] + m.pad + m.asc);
        x.scale(k, 1);
        x.fillText(p[1], -cw0 / 2, 0);
        x.restore();
      });
      atlasCanvas = c;
      atlasMeta = meta;
      if (E) post({ k: "atlas", img: c, meta: meta });
      else if (wk && w.createImageBitmap) {
        w.createImageBitmap(c).then(function (bmp: any) {
          if (wk) post({ k: "atlas", img: bmp, meta: meta }, [bmp]);
          else if (E) post({ k: "atlas", img: c, meta: meta });
        });
      }
    };
    var fonts = (document as any).fonts;
    if (fonts && fonts.load) {
      var fin = function () { build(true); };
      fonts.load("500 16px " + fam, "NIXE0").then(fin, fin);
      timers.push(setTimeout(function () { build(false); }, 900) as any);
    } else build(true);

    // Hard stop, however the film is doing: its length, the most its
    // opening can pause, and room for a slow start.
    if (FZ < 0) timers.push(setTimeout(release, cfg.tm.done + cfg.tm.slip[1] * 1000 + 2000) as any);
    INPUTS.forEach(function (l) { addEventListener(l[0], l[1], l[2]); });
    addEventListener("click", onClick, LIVE as any);
    addEventListener(cfg.ev, onExternalSkip);
    onResize = function () {
      var s = size();
      setBar();
      post({ k: "size", w: s.w, h: s.h, dpr: s.dpr, vw: s.vw });
    };
    addEventListener("resize", onResize);
    // The drawing leans away from a mouse as it moves, lights the sheet
    // under it and measures what it points at. Moving the mouse does not skip.
    onMove = function (e: any) {
      if (e.pointerType === "mouse") post({ k: "ptr", x: e.clientX, y: e.clientY });
    };
    addEventListener("pointermove", onMove, { passive: true });
  } catch (e) {
    release();
  }
}
