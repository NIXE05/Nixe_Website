/* eslint-disable @typescript-eslint/no-explicit-any */

/**
 * Starts the cold open film. Runs on the main thread from an inline <script>
 * inside the overlay, while the HTML is still being parsed, so the film does
 * not wait for React.
 *
 * SELF-CONTAINED, like film.ts: ColdOpen serialises it with toString().
 *
 * - Clock: stamps `window.__nixeIntroT0` when the film starts; lib/intro.ts
 *   times the hero's handover from it.
 * - Engine: in a Web Worker on an OffscreenCanvas when the browser can (so
 *   hydration and the 3D hero's start-up cannot stall a frame), otherwise on
 *   this thread. A worker that fails or never reports a frame is replaced by
 *   the main-thread engine on a fresh canvas.
 * - Type: rasterises the glyphs the film needs from the page's own JetBrains
 *   Mono, once it has loaded, into an atlas the engine draws from (a worker
 *   cannot see the document's fonts).
 * - Exit: fades the overlay from the handover and releases the page at the
 *   end. Any key, click, wheel or touch skips: a 0.3 s fade and an immediate
 *   handover. If the engine fails, the film skips. Nothing can hold the page.
 *
 * Review aids (query params; the film still only plays where the head gate
 * lets it): `?intro` replays it, `?intro=2.4` freezes it at 2.4 s,
 * `&film=main` forces the main-thread engine, `&costats` leaves the film's
 * frame times on `window.__nixeFilmStats`.
 */
export function coBoot(engine: any, cfg: any) {
  var d = document.documentElement;
  var w = window as any;
  if (d.getAttribute("data-intro") !== "play") return;
  var root: any = document.currentScript && document.currentScript.parentNode;
  var cv: any = root && root.querySelector("canvas");
  var state = "play";
  var timers: number[] = [];
  var wk: any = null, E: any = null, url = "";
  var EVS = ["keydown", "pointerdown", "wheel", "touchstart"];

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
    timers.forEach(function (t) { clearTimeout(t); });
    EVS.forEach(function (e) { removeEventListener(e, onInput); });
    removeEventListener(cfg.ev, onExternalSkip);
    removeEventListener("resize", onResize);
    removeEventListener("pointermove", onMove);
    if (wk) { wk.terminate(); wk = null; }
    if (E) { E.stop(); E = null; }
    if (url) URL.revokeObjectURL(url);
  }
  // Skip: hand over now, fade fast, release.
  function skip(external?: boolean) {
    if (state !== "play") return;
    state = "skip";
    if (d.getAttribute("data-intro") === "play") d.setAttribute("data-intro", "skip");
    if (!external) dispatchEvent(new Event(cfg.ev));
    timers.push(setTimeout(function () { state = "skip"; release(); }, 320) as any);
  }
  function onInput() { skip(false); }
  function onExternalSkip() { skip(true); }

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
    var fzm = /[?&]intro=([\d.]+)/.exec(location.search);
    var FZ = fzm ? parseFloat(fzm[1]) : -1;

    // The luminous blueprint palette, read from .plate-night on the overlay.
    var cs = getComputedStyle(root);
    var col = function (v: string, fb: number[]) {
      var s = cs.getPropertyValue(v).trim(), m;
      if ((m = /^#([0-9a-f]{6})$/i.exec(s))) {
        var n = parseInt(m[1], 16);
        return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
      }
      return fb;
    };
    var pal = {
      bg: col("--tone-bg", [5, 10, 28]),
      bg0: [2, 5, 13],
      sc: col("--schem", [142, 162, 255]),
      hot: col("--tone-fg", [238, 242, 255]),
      box: col("--tone-raise", [11, 18, 48]),
    };
    var dpr = Math.min(2, w.devicePixelRatio || 1);
    var size = function () {
      return { w: root.clientWidth || innerWidth, h: root.clientHeight || innerHeight, dpr: dpr };
    };
    var abs0 = performance.timeOrigin + T0;
    var stats = /[?&]costats/.test(location.search);
    var alive = false, clocked = false;
    // The film's clock starts on its first drawn frame (a worker takes a
    // moment to spin up). Until then lib/intro.ts reads the stamp above;
    // this re-stamps it, tells any waiter to re-time itself, and times the
    // exit from the real start.
    var clock = function (abs: number) {
      if (clocked || FZ >= 0) return;
      clocked = true;
      abs0 = abs;
      T0 = abs - performance.timeOrigin;
      w.__nixeIntroT0 = T0;
      dispatchEvent(new Event(cfg.cev));
      var at = function (ms: number) { return Math.max(0, ms - (performance.now() - T0)); };
      timers.push(setTimeout(function () {
        if (state === "play") root.classList.add("is-out");
      }, at(cfg.tm.hand)) as any);
      timers.push(setTimeout(release, at(cfg.tm.done)) as any);
    };
    var onMsg = function (m: any) {
      if (m.k === "alive") { alive = true; clock(m.t0); }
      else if (m.k === "fail") fallback();
      else if (m.k === "stats") w.__nixeFilmStats = m.f;
    };
    var post: (m: any, tr?: any[]) => void;
    var startMain = function (canvas: any) {
      E = engine();
      post = function (m: any) { if (E && E[m.k]) E[m.k](m); };
      var s = size();
      // After a fallback the film carries on from where it is.
      E.init({ canvas: canvas, w: s.w, h: s.h, dpr: s.dpr, t0: abs0, keep: clocked, freeze: FZ, cfg: cfg, pal: pal, send: onMsg, stats: stats });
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
      if (fellBack || !wk) { skip(false); return; }
      fellBack = true;
      wk.terminate();
      wk = null;
      alive = false;
      try { startMain(freshCanvas()); } catch (e) { skip(false); return; }
      if (atlasMeta) post({ k: "atlas", img: atlasCanvas, meta: atlasMeta });
    };

    var canWorker = false;
    try {
      canWorker = !!(cv.transferControlToOffscreen && w.Worker && w.OffscreenCanvas &&
        new w.OffscreenCanvas(1, 1).getContext("2d")) && !/[?&]film=main/.test(location.search);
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
        wk.postMessage({ k: "init", canvas: off, w: s0.w, h: s0.h, dpr: s0.dpr, t0: abs0, freeze: FZ, cfg: cfg, pal: pal, stats: stats }, [off]);
        post = function (m: any, tr?: any[]) { if (wk) wk.postMessage(m, tr || []); };
      } catch (e) {
        if (wk) { wk.terminate(); wk = null; }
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
      var chars: any = {};
      var add = function (s: string) { for (var i = 0; i < s.length; i++) chars[s.charAt(i)] = 1; };
      add("0123456789.:·∠° " + cfg.text);
      var list = Object.keys(chars);
      var keys = ["hud", "box", "small"];
      var tracks: any = { hud: 0.18, box: 0.1, small: 0.12 };
      var c = document.createElement("canvas");
      var x: any = c.getContext("2d");
      var MAXW = 2048, meta: any = {}, cx = 0, cy = 0, rowH = 0, plan: any[] = [];
      keys.forEach(function (k) {
        var lay = innerWidth / innerHeight < 0.8 ? cfg.port : cfg.land;
        var fs = lay.fs[k] * dpr;
        x.font = "500 " + fs + "px " + fam;
        var gw = x.measureText("0").width;
        var pad = Math.ceil(fs * 0.45) + 1;
        var asc = Math.ceil(fs * 0.95);
        var cw = Math.ceil(gw) + pad * 2, ch = asc + Math.ceil(fs * 0.3) + pad * 2;
        var gl: any = {};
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

    // Hard stop, however the film is doing.
    if (FZ < 0) timers.push(setTimeout(release, cfg.tm.done + 2500) as any);
    EVS.forEach(function (e) { addEventListener(e, onInput, { passive: true }); });
    addEventListener(cfg.ev, onExternalSkip);
    var onResize = function () { post({ k: "size", ...size() }); };
    addEventListener("resize", onResize);
    // The drawing leans away from a mouse as it moves: it is alive, and it
    // is looking at you. Moving the mouse does not skip.
    var onMove = function (e: any) {
      if (e.pointerType === "mouse") post({ k: "ptr", x: (e.clientX / innerWidth) * 2 - 1, y: (e.clientY / innerHeight) * 2 - 1 });
    };
    addEventListener("pointermove", onMove, { passive: true });
  } catch (e) {
    release();
  }
}
