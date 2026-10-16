/* eslint-disable @typescript-eslint/no-explicit-any */

/**
 * The cold open: an ~8 s trailer, a luminous blueprint drawn on a full-screen
 * canvas in the grammar of a title sequence.
 *
 *   0.00  LEADER     the letterbox closes in, its edges lit while they
 *                    travel. The sheet's zone ruler runs along the top bar
 *                    with a playhead that registers the film's progress; a
 *                    frame counter ticks at 24 fps
 *   0.42  IGNITION   one line streaks across, a vertical crosses it, a
 *                    crosshair blooms where they meet; the grid lights up
 *   1.04  SLATE      the drawing's title block draws itself on the
 *                    ignition's line: NIXE LABS, and the footer's own cells
 *                    (project, drawn, sheet 00 / 06, rev 2.0 · 2026). At
 *                    1.96 it shuts back onto its line like a shutter, and
 *                    the line flashes as it closes
 *   1.88  THE SHEET  construction lines sweep in at the mark's real angles
 *   2.04  THE MARK   slow, heavy plotter pens trace the NIXE skeleton at
 *                    ~80vw while the camera pushes in and drifts onto the
 *                    mark (on a phone it starts close and follows the pen);
 *                    dimensions snap in
 *   3.36  INK        each letter thickens to its ink weight; a bloom at the X node
 *   4.20  PULL-BACK  the camera pulls back ~6.6x through five depth planes
 *                    while the system draws outward from the mark (system.ts):
 *                    01 SECURITY, 02 INTELLIGENCE, 03 PRODUCT, each labelled
 *                    as it lands, and named in the bottom bar
 *   5.75  BREATH     held on the whole system: the dial turns, the graph
 *                    drifts, packets run, the camera leans in a little
 *   6.10  SELECT     brackets leave the core frame and snap onto the mark,
 *                    measuring it, the way the site's cursor measures a target
 *   6.60  PUSH       the camera goes back in to the mark: the planes tear
 *                    apart, the system sinks, the bars open out, the X ignites
 *   7.28  APERTURE   the mark sits at the aperture's framing (lib/intro.ts
 *                    introXFrame); the X's ink becomes a window onto the live
 *                    page, where the hero's own X is waiting, in a flash
 *                    streaked like the ignition's: it ends on its first light
 *   7.37  PUNCH      the camera punches through the X node; the other letters
 *                    come too close to hold and pass as streaks of light, and
 *                    the window's lit edges sweep out past the frame until
 *                    only the page is left
 *   7.68  HANDOVER   the canvas is transparent; the overlay goes
 *
 * SELF-CONTAINED. markup.ts serialises this function with toString() into an
 * inline <script> (so the film starts during HTML parse, not at hydration) and
 * boot.ts may hand the same source to a Web Worker that draws on an
 * OffscreenCanvas, where hydration and the 3D hero's start-up cannot stall it.
 * It must not reference anything outside its own body, and it must run in
 * both a window and a worker: no DOM, no document.
 *
 * Everything is a function of the film clock, so ?intro=T can freeze any
 * frame, and after the opening a late frame skips ahead rather than slowing
 * the film down. The opening is elastic (loop()): until the pull-back a
 * stall pauses the film instead, up to T.slip[1] s in all, so the page's own
 * start-up (hydration, the GPU process creating the hero's WebGL context)
 * cannot cost it its ignition. Vectors are redrawn every frame at the
 * current camera scale, so lines stay one device pixel wide at any zoom.
 *
 * Costs. Glows are blurred in small buffers (halo(), trail()) and laid back
 * scaled up; the ground, its light pool and the vignette are one image
 * (ground()). A full-screen pass is the unit of cost on a slow GPU, and the
 * film keeps them to a handful per frame.
 *
 * Sources. Every word and number it draws arrives in cfg: markup.ts lists
 * where each comes from (the slate, the sheet's margin, the mark's
 * dimensions), and system.ts does the same for the layers and their tags.
 * Nothing is invented here; the scale readout, the frame counter and the
 * "W × H" measurements are computed live from the camera and the clock.
 */
export function coFilm() {
  var M = Math;
  var cv: any, g: any;
  var W = 0, H = 0, R = 1, VW = 0, A0 = 0, FZ = -1;
  var cfg: any, pal: any, T: any;
  var send: (m: any) => void = function () {};
  var atl: any = null, atm: any = null;
  var run = false, first = true;
  var S: any = {};

  // ── maths ────────────────────────────────────────────────────────────────
  function cl(v: number) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  function lerp(a: number, b: number, t: number) { return a + (b - a) * t; }
  function ph(t: number, s: number, d: number) { return cl((t - s) / d); }
  function oX(t: number) { return t >= 1 ? 1 : 1 - M.pow(2, -10 * t); }
  function oC(t: number) { return 1 - M.pow(1 - t, 3); }
  // Out-expo with a gentler exponent, so a streak is seen to travel.
  function oE(t: number) { return t >= 1 ? 1 : (1 - M.pow(2, -6 * t)) / (1 - M.pow(2, -6)); }
  function sm(a: number, b: number, x: number) { var u = cl((x - a) / (b - a)); return u * u * (3 - 2 * u); }
  function bez(x1: number, y1: number, x2: number, y2: number) {
    var cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx;
    var cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by;
    return function (x: number) {
      if (x <= 0) return 0;
      if (x >= 1) return 1;
      var lo = 0, hi = 1, u = x;
      for (var i = 0; i < 18; i++) {
        var v = ((ax * u + bx) * u + cx) * u;
        if (v < x) lo = u; else hi = u;
        u = (lo + hi) / 2;
      }
      return ((ay * u + by) * u + cy) * u;
    };
  }
  var eTrace = bez(0.45, 0, 0.12, 1);
  // The mark's pens are heavier: a slower start, a longer landing.
  var ePen = bez(0.55, 0, 0.16, 1);
  // The pull-back leaves fast and settles long, so each layer lands as it
  // comes into frame (security, then intelligence, then product).
  var ePull = bez(0.4, 0, 0.1, 1);
  var ePush = bez(0.6, 0, 0.2, 1);
  var eFocus = bez(0.45, 0, 0.2, 1);
  var eDrift = bez(0.42, 0, 0.32, 1);
  var eBars = bez(0.3, 0, 0.1, 1);
  // The punch only ever accelerates: it is still gaining speed as it goes through.
  function ePunch(u: number) { return M.pow(cl(u), 2.2); }
  function rgba(c: number[], a: number) { return "rgba(" + c[0] + "," + c[1] + "," + c[2] + "," + a + ")"; }
  function mix(a: number[], b: number[], k: number) { return [M.round(lerp(a[0], b[0], k)), M.round(lerp(a[1], b[1], k)), M.round(lerp(a[2], b[2], k))]; }
  function mk(w: number, h: number) {
    if (typeof OffscreenCanvas !== "undefined") return new OffscreenCanvas(w, h) as any;
    var c = (globalThis as any).document.createElement("canvas");
    c.width = w; c.height = h;
    return c;
  }
  // A rotation that eases up to `w` rad/s from rest at t0.
  function spin(t: number, t0: number, w: number) {
    var x = t - t0;
    return x <= 0 ? 0 : w * (x - 0.5 * (1 - M.exp(-x / 0.5)));
  }
  // Signed angle from the top of a circle (screen y down), in [-PI, PI].
  function fromTop(a: number) {
    var d = (a + M.PI / 2) % (2 * M.PI);
    if (d > M.PI) d -= 2 * M.PI;
    if (d < -M.PI) d += 2 * M.PI;
    return d;
  }

  // ── camera ───────────────────────────────────────────────────────────────
  // World units are mark units (the mark is 345 × 100). The near plane maps
  // world x to ox + x · cz. The X node anchors the camera; the system is
  // centred on the mark's centre (S.sx, S.sy).
  //
  // Depth. The system sits on planes behind the mark: plane k zooms as
  // cz^KP[k] about the system's centre, and all planes agree at Ze, the end
  // of the pull-back, so the finished drawing is flat and every move opens
  // real parallax. The grid is a farther sheet still, anchored at the first
  // frame. The pointer leans each plane by PG[k] of the near plane's lean.
  var NP = 5;
  var KP = [1, 0.8, 0.64, 0.5, 0.4];
  var PG = [1, 0.62, 0.46, 0.34, 0.26];
  var cz = 1, ox = 0, oy = 0;
  var PZ = [1, 1, 1, 1, 1], PX = [0, 0, 0, 0, 0], PY = [0, 0, 0, 0, 0];
  var bz = 1, bx0 = 0, by0 = 0;
  var pnx = 0, pny = 0, ptx = 0, pty = 0, pmx = -1e4, pmy = -1e4, lastT = -1, hasPtr = false;
  function X(x: number) { return ox + x * cz; }
  function Y(y: number) { return oy + y * cz; }
  function BX(x: number) { return bx0 + x * bz; }
  function BY(y: number) { return by0 + y * bz; }
  function KX(x: number, k: number) { return PX[k] + (x - S.sx) * PZ[k]; }
  function KY(y: number, k: number) { return PY[k] + (y - S.sy) * PZ[k]; }

  // Phones: the camera starts close and follows the pen, then steps back to
  // frame the whole mark for the ink.
  function closeUp(t: number) { return S.port ? lerp(S.cu, 1, eFocus(ph(t, T.cu0, 0.3))) : 1; }
  // The mark x placed at the centre of the screen. The ignition and the
  // slate are centred on the X node; while the mark is drafted the camera
  // drifts onto the mark's centre, and stays there.
  function focusX(t: number) {
    if (!S.port) return lerp(S.nx, S.mw / 2, eDrift(ph(t, T.dr[0], T.dr[1] - T.dr[0])));
    var f = lerp(S.nx, 41, eFocus(ph(t, T.fo[0], 0.3)));
    f = lerp(f, 311.5, eFocus(ph(t, T.fo[1], T.fo[2] - T.fo[1])));
    return lerp(f, S.mw / 2, eFocus(ph(t, T.cu0, 0.3)));
  }
  function slowPush(t: number) { return 1 + T.push[2] * eDrift(ph(t, T.push[0], T.push[1] - T.push[0])); }
  function zoomAt(t: number) {
    var z0 = S.Z0 * closeUp(t) * slowPush(t);
    if (t < T.pull0) return z0;
    if (t < T.pull1) return z0 * M.pow(S.Ze / z0, ePull(ph(t, T.pull0, T.pull1 - T.pull0)));
    var zb = S.Ze * (1 + T.breath * sm(T.pull1, T.push0, t));
    if (t < T.push0) return zb;
    if (t < T.hit) return zb * M.pow(S.Zid / zb, ePush(ph(t, T.push0, T.hit - T.push0)));
    if (t < T.punch0) return S.Zid;
    return S.Zid * M.pow(S.Zend / S.Zid, ePunch(ph(t, T.punch0, T.dive1 - T.punch0)));
  }
  function camera(t: number) {
    var z = zoomAt(t);
    // The node's screen x. From the hit the mark is square at the
    // aperture's framing, which puts the node at S.xid exactly.
    var nxs = t < T.hit ? W / 2 + (S.nx - focusX(t)) * z : S.xid;
    // The drawing leans away from the pointer, and is square to the screen
    // again by the aperture, so the X opens exactly where the hero's X is.
    var gain = S.lite ? 0 : 1 - sm(T.push0, T.hit - 0.08, t);
    var px = -pnx * 40 * gain, py = -pny * 26 * gain;
    S.lx = px;
    cz = z;
    ox = nxs + px - S.nx * z;
    oy = S.cy + py - S.ny * z;
    var sxs = nxs + (S.sx - S.nx) * z, sys = S.cy + (S.sy - S.ny) * z;
    var lz = M.log(z / S.Ze);
    for (var i = 0; i < NP; i++) {
      PZ[i] = i ? S.Ze * M.exp(KP[i] * lz) : z;
      PX[i] = sxs + px * PG[i];
      PY[i] = sys + py * PG[i];
    }
    // The sheet: zooms at a fraction of the camera's rate, and on a phone
    // follows the pan at a fraction of its speed.
    bz = S.Z0 * M.pow(z / S.Z0, 0.62);
    bx0 = W / 2 + (nxs - W / 2) * S.lag + px * 0.3 - S.nx * bz;
    by0 = S.cy + py * 0.3 - S.ny * bz;
  }
  // The pointer eases on the wall clock, not the film's: it is the visitor's
  // hand, and it keeps easing on a frozen review frame.
  function pointer() {
    var n = now() / 1000;
    var dt = lastT < 0 ? 0 : M.max(0, M.min(0.1, n - lastT));
    lastT = n;
    var k = 1 - M.exp(-dt / 0.28);
    pnx += (ptx - pnx) * k;
    pny += (pty - pny) * k;
  }

  // ── setup (on init and resize) ──────────────────────────────────────────
  function setup() {
    var mw = cfg.mw, mh = cfg.mh;
    var port = W / H < 0.8;
    var lay = port ? cfg.port : cfg.land;
    S = { mw: mw, mh: mh, nx: cfg.node[0], ny: cfg.node[1], sx: mw / 2, sy: mh / 2, port: port, lay: lay, lite: W < 700 };
    S.cy = H / 2;
    // The letterbox, closed: the picture at the layout's aspect, the bars
    // clamped to a share of the screen (boot.ts computes the same).
    var b = lay.bar;
    S.bar = M.round(M.max(b.min * H, M.min(b.max * H, b.aspect ? (H - W / b.aspect) / 2 : 0)));
    var hi = H - 2 * S.bar;
    // The mark at ~80vw while it is drafted, unless that would make it
    // taller than about half the picture.
    S.Z0 = M.min((0.8 * W) / mw, (0.52 * hi) / mh);
    S.cu = port ? 1.5 : 1;
    S.lag = port ? 0.6 : 1;
    // The layout's scale: the reference fit, or (for another aspect) as large
    // as the drawing's own extents allow, up to the design scale.
    var s = M.max(M.min(W / lay.ref[0], hi / lay.ref[1]), M.min(1, W / 2 / lay.fit[0], hi / 2 / lay.fit[1]));
    S.ls = s;
    S.Ze = (lay.markW * s) / mw;
    S.U = mw / lay.markW;
    S.hd = M.hypot(W, H) / 2;
    // The aperture: the mark centred at min(64vw, 900px) (lib/intro.ts introXFrame).
    var cw = M.min(cfg.xf[0] * (VW || W), cfg.xf[1]);
    S.Zid = cw / mw;
    S.xid = W / 2 + (S.nx - mw / 2) * S.Zid;
    xOutline();
    // Each horizontal bar that starts on a stem's ink edge (the E's) knows
    // that stem, so inkPath() can keep the bar inside it while both grow.
    cfg.ink.forEach(function (st: any) {
      if (st.q.length !== 4 || st.q[1] !== st.q[3]) return;
      cfg.ink.forEach(function (sv: any, k: number) {
        if (sv.l === st.l && sv.q.length === 4 && sv.q[0] === sv.q[2] && M.abs(sv.q[0] - sv.w / 2 - st.q[0]) < 0.01) st.st = k;
      });
    });
    // The punch ends when the X covers the screen: each notch between its
    // arms has been carried past its edge, with room for the lit rim.
    S.Zend = M.max(S.xid / S.xnx, (W - S.xid) / S.xnx, S.cy / S.xny) * 1.12;

    // Sprites: a plotter head, and the vignette.
    var hs = 96;
    var hc = mk(hs, hs), hx = hc.getContext("2d");
    var gr = hx.createRadialGradient(hs / 2, hs / 2, 0, hs / 2, hs / 2, hs / 2);
    gr.addColorStop(0, "rgba(255,255,255,1)");
    gr.addColorStop(0.07, rgba(pal.hot, 0.95));
    gr.addColorStop(0.2, rgba(pal.sc, 0.5));
    gr.addColorStop(0.5, rgba(pal.sc, 0.12));
    gr.addColorStop(1, rgba(pal.sc, 0));
    hx.fillStyle = gr;
    hx.fillRect(0, 0, hs, hs);
    S.head = hc;

    var vw = M.max(8, M.round(W / 6)), vh = M.max(8, M.round(H / 6));
    var vc = mk(vw, vh), vx = vc.getContext("2d");
    var vg = vx.createRadialGradient(vw / 2, vh / 2, 0, vw / 2, vh / 2, M.hypot(vw, vh) / 2);
    vg.addColorStop(0, "rgba(0,0,0,0)");
    vg.addColorStop(0.55, "rgba(0,0,0,0.12)");
    vg.addColorStop(1, "rgba(0,0,0,0.55)");
    vx.fillStyle = vg;
    vx.fillRect(0, 0, vw, vh);
    S.vig = vc;
    // The ground, its light pool and the vignette, baked together at the
    // vignette's size whenever any of them changes (ground()), so a frame
    // starts with one opaque pass.
    S.gnd = mk(vw, vh); S.gx = S.gnd.getContext("2d", { alpha: false }); S.gkey = "";

    // The wake buffers: the zoom blur is built at a fraction of the screen's
    // resolution (it is a blur), so it costs a handful of small draws.
    var q = W < 700 ? 3 : 4;
    S.bq = q;
    S.bw = M.max(4, M.ceil(W / q));
    S.bh = M.max(4, M.ceil(H / q));
    S.bA = mk(S.bw, S.bh); S.gA = S.bA.getContext("2d");
    S.bB = mk(S.bw, S.bh); S.gB = S.bB.getContext("2d");
    S.bC = mk(S.bw, S.bh); S.gC = S.bC.getContext("2d");
    // The halo buffer, at half the screen's resolution (halo()).
    S.hw = M.max(4, M.ceil(W / 2));
    S.hh = M.max(4, M.ceil(H / 2));
    S.hb = mk(S.hw, S.hh); S.hg = S.hb.getContext("2d");

    buildLines();
    buildSystem();
  }

  // The X's own outline: the union of its two strokes, clipped to the cap
  // band, a 12-gon. It is the shape the aperture opens in.
  function xOutline() {
    var a = cfg.ink[2], b = cfg.ink[3], h = a.w / 2, mh = S.mh;
    function edge(st: any, sg: number) {
      var q = st.q, dx = q[2] - q[0], dy = q[3] - q[1], d = M.hypot(dx, dy);
      dx /= d; dy /= d;
      return [q[0] + dy * h * sg, q[1] - dx * h * sg, dx, dy];
    }
    function atY(e: number[], y: number) { return [e[0] + ((y - e[1]) * e[2]) / e[3], y]; }
    function cross(e: number[], f: number[]) {
      var den = e[2] * f[3] - e[3] * f[2];
      var u = ((f[0] - e[0]) * f[3] - (f[1] - e[1]) * f[2]) / den;
      return [e[0] + e[2] * u, e[1] + e[3] * u];
    }
    var Am = edge(a, -1), Ap = edge(a, 1), Bm = edge(b, -1), Bp = edge(b, 1);
    var P = [atY(Am, 0), atY(Ap, 0), cross(Ap, Bm), atY(Bm, 0), atY(Bp, 0), cross(Bp, Ap),
      atY(Ap, mh), atY(Am, mh), cross(Am, Bp), atY(Bp, mh), atY(Bm, mh), cross(Bm, Am)];
    var o: number[] = [];
    for (var i = 0; i < P.length; i++) o.push(P[i][0], P[i][1]);
    S.xo = o;
    var xl = 1e9, yt = 1e9, xr = -1e9, yb = -1e9;
    for (i = 0; i < P.length; i++) {
      xl = M.min(xl, P[i][0]); yt = M.min(yt, P[i][1]);
      xr = M.max(xr, P[i][0]); yb = M.max(yb, P[i][1]);
    }
    S.xb = [xl, yt, xr, yb];
    // How far the left/right notches and the top/bottom notches sit from the node.
    S.xnx = S.nx - P[11][0];
    S.xny = S.ny - P[2][1];
  }

  // Construction lines: infinite world lines (a point and an angle), each
  // swept in by a plotter head from the edge of the screen.
  function buildLines() {
    var L: any[] = [];
    var lite = S.lite;
    var nx = S.nx, ny = S.ny;
    var xa = (cfg.ang * M.PI) / 180;
    var dX = M.PI / 2 - xa; // X stroke direction from horizontal
    var nA = M.atan2(100, 61); // the N's diagonal
    // The sheet's lines start as the slate goes, at a draughtsman's pace.
    var o = T.c0 - 0.17, sl = 1.25;
    function add(px: number, py: number, a: number, al: number, s: number, d: number, dir: number, k: number, keep: number) {
      var ign = k === 3;
      L.push({ px: px, py: py, c: M.cos(a), s: M.sin(a), al: al, t0: ign ? s : s + o, d: ign ? d : d * sl, dir: dir, k: k, keep: keep });
    }
    var H0 = 0, V = M.PI / 2;
    // The waist and the X node's vertical are drawn by the ignition itself.
    add(0, ny, H0, 0.55, T.h0, T.h1 - T.h0, 1, 3, 0.5);
    add(nx, 0, V, 0.55, T.v0, T.v1 - T.v0, 1, 3, 0.5);
    // Cap line and baseline, the E's bars.
    add(0, 0, H0, 0.42, 0.17, 0.5, -1, 0, 0.16);
    add(0, 100, H0, 0.42, 0.2, 0.5, 1, 0, 0.16);
    if (!lite) {
      add(0, 9.5, H0, 0.16, 0.36, 0.5, 1, 1, 0);
      add(0, 90.5, H0, 0.16, 0.4, 0.5, -1, 1, 0);
    }
    // Stem centre-lines, overall extents.
    [10.5, 71.5, 126.5, 288.5].forEach(function (x, i) {
      add(x, 0, V, 0.34, 0.24 + i * 0.04, 0.5, i % 2 ? -1 : 1, 0, 0);
    });
    add(0, 0, V, 0.2, 0.44, 0.45, 1, 1, 0);
    add(S.mw, 0, V, 0.2, 0.48, 0.45, -1, 1, 0);
    // The X's two strokes, run out across the sheet: the axes of the film.
    add(nx, ny, dX, 0.46, 0.2, 0.55, -1, 0, 0.42);
    add(nx, ny, M.PI - dX, 0.46, 0.23, 0.55, -1, 0, 0.42);
    add(10.5, 0, nA, 0.32, 0.32, 0.55, -1, 0, 0);
    if (!lite) {
      // Stem edges and stroke edges: the weight being decided.
      [21, 61, 82, 116, 137, 278, 299].forEach(function (x, i) {
        add(x, 0, V, 0.1, 0.5 + i * 0.03, 0.42, i % 2 ? 1 : -1, 2, 0);
      });
      [-1, 1].forEach(function (sg, i) {
        var h = 10.5;
        add(nx + sg * h * M.cos(dX + M.PI / 2), ny + sg * h * M.sin(dX + M.PI / 2), dX, 0.12, 0.56 + i * 0.04, 0.45, 1, 2, 0);
        add(nx + sg * h * M.cos(M.PI - dX + M.PI / 2), ny + sg * h * M.sin(M.PI - dX + M.PI / 2), M.PI - dX, 0.12, 0.6 + i * 0.04, 0.45, 1, 2, 0);
        add(10.5 + sg * h * M.cos(nA + M.PI / 2), sg * h * M.sin(nA + M.PI / 2), nA, 0.1, 0.64 + i * 0.04, 0.45, 1, 2, 0);
      });
    }
    // The hero field's two lattice families, swept in as a wave.
    var fams = [
      { a: 0.42, sp: 78, al: 0.085, dir: 1 },
      { a: -0.3, sp: 124, al: 0.07, dir: -1 },
    ];
    fams.forEach(function (f) {
      var sp = (f.sp * (lite ? 1.5 : 1)) / S.Z0;
      var n = M.ceil(S.hd / (sp * S.Z0)) + 1;
      var nxv = -M.sin(f.a), nyv = M.cos(f.a);
      for (var k = -n; k <= n; k++) {
        var u = (k + n) / (2 * n);
        L.push({
          px: nx + nxv * k * sp, py: ny + nyv * k * sp, c: M.cos(f.a), s: M.sin(f.a),
          al: f.al, t0: o + 0.26 + (f.dir > 0 ? u : 1 - u) * 0.5, d: 0.56, dir: f.dir, k: 4, keep: 0, sp: sp,
        });
      }
    });
    S.lines = L;
  }

  // ── the system ──────────────────────────────────────────────────────────
  // Converted from end px to world (mark units) once, about the mark's
  // centre. Times come from the layers' windows in the timeline: each layer
  // draws from T.L[i][0] and lands at T.L[i][1].
  function buildSystem() {
    var lay = S.lay, U = S.U, Lt = T.L;
    function w(p: number[]) { return [S.sx + p[0] * U, S.sy + p[1] * U]; }
    function flat(ps: number[][]) { var o: number[] = []; ps.forEach(function (p) { var q = w(p); o.push(q[0], q[1]); }); return o; }
    function arcPts(out: number[][], cx: number, cy: number, r: number, a0: number, a1: number, n: number) {
      for (var i = 0; i <= n; i++) {
        var a = ((a0 + ((a1 - a0) * i) / n) * M.PI) / 180;
        out.push([cx + r * M.cos(a), cy + r * M.sin(a)]);
      }
    }
    // A rounded rectangle as a closed polyline, from the middle of its top
    // edge, clockwise.
    function rrect(c: number[], w0: number, h0: number, r: number) {
      var x0 = c[0] - w0 / 2, x1 = c[0] + w0 / 2, y0 = c[1] - h0 / 2, y1 = c[1] + h0 / 2;
      var p: number[][] = [[c[0], y0]];
      arcPts(p, x1 - r, y0 + r, r, -90, 0, 4);
      arcPts(p, x1 - r, y1 - r, r, 0, 90, 4);
      arcPts(p, x0 + r, y1 - r, r, 90, 180, 4);
      arcPts(p, x0 + r, y0 + r, r, 180, 270, 4);
      p.push([c[0], y0]);
      return p;
    }
    var sys: any = {};
    var c = lay.core;
    sys.core = { a: w([c[0], c[1]]), b: w([c[2], c[3]]), t0: T.sys0, d: 0.3 };

    // 01 SECURITY: the dial.
    var se = lay.sec, t1 = Lt[0][0], l1 = Lt[0][1];
    sys.sec = {
      t0: t1, land: l1, title: se.title, gap: se.gap,
      arcs: { r: se.arcs.r * U, n: se.arcs.n, duty: se.arcs.duty },
      dash: se.dash.r * U, ring: se.ring.r * U,
      tk: { n: S.lite ? M.round(se.ticks.n / 2) : se.ticks.n, r0: se.ticks.r0 * U, r1: se.ticks.r1 * U, l0: se.ticks.l0 * U, l1: se.ticks.l1 * U, every: S.lite ? se.ticks.every / 2 : se.ticks.every },
      bast: { r: se.bastions.r * U, s: se.bastions.s * U },
      tags: se.tags.map(function (tg: any) { return { to: w(tg.to), l: tg.l, al: tg.align }; }),
    };

    // 02 INTELLIGENCE: the graph and its boundary.
    var it = lay.int, t2 = Lt[1][0], l2 = Lt[1][1];
    var nodes: any[] = [];
    it.orbits.forEach(function (o: any, oi: number) {
      o.a.forEach(function (a: number) {
        var ar = (a * M.PI) / 180;
        // Nodes arrive from the top, both ways round.
        nodes.push({ r: o.r * U, a: ar, o: oi, t0: t2 + 0.06 + (M.abs(fromTop(ar)) / M.PI) * 0.26 + oi * 0.04 });
      });
    });
    // A zigzag band: round the circle, each node is wired to the next one,
    // which is on the other orbit, except across the title's gap.
    var order = nodes.map(function (n0: any, i: number) { void n0; return i; })
      .sort(function (p: number, q: number) { return nodes[p].a - nodes[q].a; });
    var edges: any[] = [];
    for (var m = 0; m < order.length; m++) {
      var i0 = order[m], i1 = order[(m + 1) % order.length];
      var da = nodes[i1].a - nodes[i0].a;
      if (da < 0) da += M.PI * 2;
      if (da > 0.62 || nodes[i0].o === nodes[i1].o) continue;
      edges.push({ i: i0, j: i1, t0: M.max(nodes[i0].t0, nodes[i1].t0) + 0.04, d: 0.12 });
    }
    sys.int = {
      t0: t2, land: l2, title: it.title, gap: it.gap, nodes: nodes, edges: edges,
      orbits: it.orbits.map(function (o: any) { return o.r * U; }),
      r: it.boundary.r * U, r2: it.boundary.r2 * U,
      gate: { w: it.gate.w * U, h: it.gate.h * U },
      tags: it.tags.map(function (tg: any) { return { at: tg.at ? w(tg.at) : null, to: w(tg.to), l: tg.l, al: tg.align }; }),
    };

    // 03 PRODUCT: the platform and what stands on it.
    var pr = lay.pro, t3 = Lt[2][0], l3 = Lt[2][1];
    var bx = pr.board[0], by = pr.board[1], gp = pr.gap;
    var devs: any[] = [];
    pr.devices.forEach(function (d: any, i: number) {
      var dt0 = t3 + 0.1 + i * 0.05;
      if (d.kind === "phone") {
        var r = d.w * 0.2;
        var top = d.c[1] - d.h / 2, bot = d.c[1] + d.h / 2;
        devs.push({
          out: flat(rrect(d.c, d.w, d.h, r)),
          glass: flat(rrect(d.c, d.w - 8, d.h - 8, r - 3)),
          island: flat(rrect([d.c[0], top + d.h * 0.075], d.w * 0.32, d.h * 0.038, d.h * 0.019)),
          bar: flat([[d.c[0] - d.w * 0.17, bot - d.h * 0.045], [d.c[0] + d.w * 0.17, bot - d.h * 0.045]]),
          a: w([d.c[0] - d.w / 2, top]), b: w([d.c[0] + d.w / 2, bot]),
          t0: dt0, d: 0.3,
        });
      } else {
        var y0 = d.c[1] - d.h / 2, x0 = d.c[0] - d.w / 2, bh = d.h * 0.17;
        devs.push({
          out: flat(rrect(d.c, d.w, d.h, 4)),
          bar: flat([[x0, y0 + bh], [x0 + d.w, y0 + bh]]),
          url: flat(rrect([d.c[0], y0 + bh / 2], d.w * 0.42, bh * 0.5, bh * 0.25)),
          dots: [0, 1, 2].map(function (k: number) { return w([x0 + 9 + k * 7, y0 + bh / 2]); }),
          dr: 2 * U,
          a: w([x0, y0]), b: w([x0 + d.w, y0 + d.h]),
          t0: dt0, d: 0.3,
        });
      }
    });
    // The board, traced both ways from the title's gap round to the bottom.
    var ins = pr.inset;
    // Construction diagonals from the board's corners, stopped short of the
    // boundary.
    var stop = it.boundary.r2 + 12, diag: number[][] = [];
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(function (s0) {
      var dx = s0[0] * bx, dy = s0[1] * by, d = M.hypot(dx, dy);
      diag.push(flat([[dx, dy], [(dx * stop) / d, (dy * stop) / d]]));
    });
    sys.pro = {
      t0: t3, land: l3, title: pr.title, gap: gp * U,
      right: [S.sx + gp * U, S.sy - by * U, S.sx + bx * U, S.sy - by * U, S.sx + bx * U, S.sy + by * U, S.sx, S.sy + by * U],
      left: [S.sx - gp * U, S.sy - by * U, S.sx - bx * U, S.sy - by * U, S.sx - bx * U, S.sy + by * U, S.sx, S.sy + by * U],
      inset: flat([[-(bx - ins), -(by - ins)], [bx - ins, -(by - ins)], [bx - ins, by - ins], [-(bx - ins), by - ins], [-(bx - ins), -(by - ins)]]),
      diag: diag, devs: devs, top: S.sy - by * U,
      tags: pr.tags.map(function (tg: any) { return { to: w(tg.to), l: tg.l, al: tg.align }; }),
    };

    // Links: wired once both ends exist, then packets run on them.
    sys.links = lay.links.map(function (k: any) {
      var lk = M.max.apply(null, k.k);
      var t0 = lk <= 1 ? T.sys0 + 0.18 : lk === 2 ? t2 + 0.3 : t3 + 0.3;
      var len = 0;
      for (var i = 1; i < k.p.length; i++) len += M.hypot(k.p[i][0] - k.p[i - 1][0], k.p[i][1] - k.p[i - 1][1]);
      return { q: flat(k.p), qk: k.k, arrow: !!k.arrow, t0: t0, d: 0.12 + len / 1400, len: len };
    });
    sys.exits = lay.exits.map(function (e: number[][], i: number) {
      return { q: flat(e), qk: e.map(function (p: number[], j: number) { return j ? 4 : 3; }), t0: T.ring0 + 0.06 * i, d: 0.42 };
    });
    // The far ring: unlabelled, cropped by the frame.
    sys.rb = lay.ring.boxes.map(function (b: any, i: number) {
      return { a: w([b.c[0] - b.w / 2, b.c[1] - b.h / 2]), b: w([b.c[0] + b.w / 2, b.c[1] + b.h / 2]), t0: T.ring0 + 0.12 + i * 0.05, d: 0.22 };
    });
    sys.rl = [];
    lay.ring.buses.forEach(function (b: any, i: number) {
      for (var j = 0; j < b.n; j++) {
        var off = (j - (b.n - 1) / 2) * b.gap;
        var pts = offsetPoly(b.p, off);
        sys.rl.push({ q: flat(pts), qk: pts.map(function (p: number[], m: number) { return m ? 4 : 3; }), t0: T.ring0 + i * 0.05 + j * 0.03, d: 0.22 });
      }
    });
    S.sys = sys;
  }
  // A polyline offset sideways by o (mitred), for a bundle of parallel runs.
  function offsetPoly(p: number[][], o: number) {
    var out: number[][] = [];
    for (var i = 0; i < p.length; i++) {
      var a = p[M.max(0, i - 1)], b = p[i], c = p[M.min(p.length - 1, i + 1)];
      var d0x = b[0] - a[0], d0y = b[1] - a[1], d1x = c[0] - b[0], d1y = c[1] - b[1];
      if (i === 0) { d0x = d1x; d0y = d1y; }
      if (i === p.length - 1) { d1x = d0x; d1y = d0y; }
      var l0 = M.hypot(d0x, d0y) || 1, l1 = M.hypot(d1x, d1y) || 1;
      var n0x = -d0y / l0, n0y = d0x / l0, n1x = -d1y / l1, n1y = d1x / l1;
      var dd = 1 + n0x * n1x + n0y * n1y;
      out.push([b[0] + ((n0x + n1x) * o) / dd, b[1] + ((n0y + n1y) * o) / dd]);
    }
    return out;
  }

  // ── drawing helpers ──────────────────────────────────────────────────────
  var HX = 0, HY = 0;
  var heads: number[] = [];
  function head(x: number, y: number, r: number, a: number) { heads.push(x, y, r, a); }
  function drawHeads() {
    g.globalCompositeOperation = "lighter";
    for (var i = 0; i < heads.length; i += 4) {
      var r = heads[i + 2];
      g.globalAlpha = heads[i + 3];
      g.drawImage(S.head, heads[i] - r, heads[i + 1] - r, r * 2, r * 2);
    }
    g.globalCompositeOperation = "source-over";
    g.globalAlpha = 1;
    heads.length = 0;
  }
  // Path along a polyline of SCREEN points, stopping after `len` px. Leaves
  // the end point in HX/HY.
  function part(p: number[], len: number) {
    g.beginPath();
    g.moveTo(p[0], p[1]);
    HX = p[0]; HY = p[1];
    for (var i = 2; i < p.length; i += 2) {
      var dx = p[i] - HX, dy = p[i + 1] - HY, d = M.hypot(dx, dy);
      if (len <= d) {
        var k = d > 0 ? len / d : 0;
        HX += dx * k; HY += dy * k;
        g.lineTo(HX, HY);
        return;
      }
      len -= d;
      HX = p[i]; HY = p[i + 1];
      g.lineTo(HX, HY);
    }
  }
  function plen(p: number[]) { var l = 0; for (var i = 2; i < p.length; i += 2) l += M.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]); return l; }
  var scr: number[] = [];
  // World polyline to screen, on plane k (a number, or one per point).
  function proj(q: number[], k: any) {
    scr.length = q.length;
    for (var i = 0, j = 0; i < q.length; i += 2, j++) {
      var kk = typeof k === "number" ? k : k[j];
      scr[i] = KX(q[i], kk); scr[i + 1] = KY(q[i + 1], kk);
    }
    return scr;
  }
  // A luminous stroke: a soft wide pass under a crisp one.
  function glowStroke(c: number[], a: number, w: number, glow: number) {
    if (glow > 0) {
      g.globalCompositeOperation = "lighter";
      g.strokeStyle = rgba(c, a * 0.14 * glow);
      g.lineWidth = w * 5;
      g.stroke();
      g.globalCompositeOperation = "source-over";
    }
    g.strokeStyle = rgba(c, a);
    g.lineWidth = w;
    g.stroke();
  }
  // Four corner brackets round a box, `bl` long: the site cursor's target box.
  function brackets(x0: number, y0: number, x1: number, y1: number, bl: number) {
    g.beginPath();
    g.moveTo(x0, y0 + bl); g.lineTo(x0, y0); g.lineTo(x0 + bl, y0);
    g.moveTo(x1 - bl, y0); g.lineTo(x1, y0); g.lineTo(x1, y0 + bl);
    g.moveTo(x1, y1 - bl); g.lineTo(x1, y1); g.lineTo(x1 - bl, y1);
    g.moveTo(x0 + bl, y1); g.lineTo(x0, y1); g.lineTo(x0, y1 - bl);
  }

  // Monospace text from the glyph atlas the boot script rasterised in the
  // page's own JetBrains Mono. key: hud | small | layer | cap | slate.
  // align 0 left, 1 centre, 2 right. `n` types it in; `hot` adds a lit pass.
  // `a` is relative to the alpha the canvas already has (a fading slate's
  // type fades with it).
  function text(str: string, x: number, y: number, key: string, a: number, hot: number, align: number, n?: number, rot?: number) {
    if (!atl || a <= 0.004) return;
    var m = atm[key];
    if (!m) return;
    var ga = g.globalAlpha;
    var adv = m.adv / R;
    var cnt = n == null ? str.length : M.min(str.length, M.floor(n));
    if (cnt <= 0) return;
    var tw = str.length * adv - m.tr / R;
    var x0 = align === 1 ? -tw / 2 : align === 2 ? -tw : 0;
    if (rot) {
      g.save();
      g.translate(M.round(x * R) / R, M.round(y * R) / R);
      g.rotate(rot);
      x = 0; y = 0;
    }
    for (var pass = 0; pass < (hot > 0.02 ? 2 : 1); pass++) {
      g.globalAlpha = ga * (pass ? a * hot : a);
      g.globalCompositeOperation = pass ? "lighter" : "source-over";
      for (var i = 0; i < cnt; i++) {
        var gl = m.gl[str.charAt(i)];
        if (!gl) continue;
        var dx = M.round((x + x0 + i * adv) * R - m.pad) / R;
        var dy = M.round((y - m.mid / R) * R) / R;
        g.drawImage(atl, gl[0], gl[1], m.cw, m.ch, dx, dy, m.cw / R, m.ch / R);
      }
    }
    if (n != null && n < str.length && n > 0) {
      g.globalCompositeOperation = "source-over";
      g.globalAlpha = ga * a * 0.9;
      g.fillStyle = rgba(pal.hot, 1);
      g.fillRect(M.round((x + x0 + cnt * adv) * R) / R, y - (m.fs * 0.36) / R, adv * 0.62, (m.fs * 0.72) / R);
    }
    if (rot) g.restore();
    g.globalAlpha = ga;
    g.globalCompositeOperation = "source-over";
  }
  // A string's width in CSS px at a type size (estimated until the atlas lands).
  function textW(key: string, str: string) {
    var m = atm && atm[key];
    if (m) return (str.length * m.adv - m.tr) / R;
    return str.length * S.lay.fs[key] * 0.82;
  }
  function typed(t: number, t0: number, cps: number) { return t < t0 ? 0 : (t - t0) * cps; }

  // ── the frame ────────────────────────────────────────────────────────────
  // The system's type sinks with the drawing as the camera pushes back in.
  var TA = 1;
  function frame(t: number) {
    curT = t;
    TA = 1 - ph(t, T.push0, 0.3);
    pointer();
    camera(t);
    g.setTransform(R, 0, 0, R, 0, 0);
    g.lineCap = "butt";
    g.lineJoin = "miter";
    g.globalAlpha = 1;
    g.globalCompositeOperation = "source-over";
    g.setLineDash([]);

    if (t >= T.dive1) {
      // Through. The film is transparent: the page is all there is.
      g.clearRect(0, 0, W, H);
      return;
    }

    ground(t);

    grid(t);
    lines(t);
    ignition(t);
    system(t);
    // Focus. As the camera pushes back in to the mark, everything behind it
    // sinks toward the ground, so the aperture is the mark alone, lit. The
    // sheet's own plotter heads and packets go down with it.
    var fo = 0.7 * sm(T.push0 + 0.04, T.hit - 0.05, t);
    if (fo > 0.005) {
      drawHeads();
      g.fillStyle = rgba(pal.bg, fo);
      g.fillRect(0, 0, W, H);
    }
    skeleton(t);
    dims(t);
    ink(t);
    drawHeads();
    slate(t);
    drawHeads();
    select(t);
    hover(t);
    aperture(t);
    bars(t);
  }

  // Ground: near-black warming to the plate's navy as the light comes on;
  // from the ink on, a pool of light under the core (a deep version of the
  // drawing colour); and a vignette that eases off once the system is out.
  // All three are smooth, so they are baked at a sixth of the screen's
  // resolution into one opaque image whenever any of them changes, and the
  // frame starts with that image scaled up: one full-screen pass for what
  // was three.
  function ground(t: number) {
    var gc = mix(pal.bg0, pal.bg, sm(T.h0, T.g1 - 0.3, t));
    var va = (1 - 0.6 * ph(t, T.pull1, 0.4)) * sm(0.2, 0.9, t);
    var pool = t >= T.ink0 ? 0.2 * ph(t, T.ink0, 0.5) * (1 - opening(t)) : 0;
    var c = S.gx, gw = S.gnd.width, gh = S.gnd.height, k = gw / W;
    var cx = X(S.nx) * k, cy = Y(S.ny) * k, pr = S.mw * cz * 0.75 * k;
    var key = gc.join() + "|" + M.round(va * 200) + (pool > 0.002 ? "|" + M.round(pool * 400) + "|" + M.round(cx * 4) + "," + M.round(cy * 4) + "," + M.round(pr * 4) : "");
    if (key !== S.gkey) {
      S.gkey = key;
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.globalCompositeOperation = "source-over";
      c.globalAlpha = 1;
      c.fillStyle = rgba(gc, 1);
      c.fillRect(0, 0, gw, gh);
      if (pool > 0.002) {
        var pc = [M.round(pal.sc[0] * 0.28), M.round(pal.sc[1] * 0.37), M.round(pal.sc[2] * 0.75)];
        var gr = c.createRadialGradient(cx, cy, 0, cx, cy, M.max(1, pr));
        gr.addColorStop(0, rgba(pc, pool));
        gr.addColorStop(1, rgba(pc, 0));
        c.globalCompositeOperation = "lighter";
        c.fillStyle = gr;
        c.fillRect(0, 0, gw, gh);
        c.globalCompositeOperation = "source-over";
      }
      if (va > 0.004) {
        c.globalAlpha = va;
        c.drawImage(S.vig, 0, 0, gw, gh);
        c.globalAlpha = 1;
      }
    }
    g.drawImage(S.gnd, 0, 0, W, H);
  }

  // A blueprint grid on the far plane, anchored at the X node, five decades
  // deep, each level fading in and out with its on-screen spacing, so the
  // camera's scale is legible in the grid itself. Lit from the ignition point
  // outward, then crossed once by a sweep of light, as the hero's own field
  // is. A mouse carries a work light across it.
  function grid(t: number) {
    if (t < T.g0) return;
    var rev = S.hd * 1.25 * oC(ph(t, T.g0, T.g1 - T.g0));
    var cx = BX(S.nx), cy = BY(S.ny);
    var gr = g.createRadialGradient(cx, cy, 0, cx, cy, M.max(1, rev));
    gr.addColorStop(0, rgba(pal.sc, 1));
    gr.addColorStop(0.55, rgba(pal.sc, 0.75));
    gr.addColorStop(0.86, rgba(pal.sc, 0.32));
    gr.addColorStop(1, rgba(pal.sc, 0));
    var sw = ph(t, T.g0 + 0.3, 1.1), sweep: any = null;
    if (sw > 0 && sw < 1) {
      var sx = lerp(-0.25, 1.25, sw) * W, bw = W * 0.16;
      sweep = g.createLinearGradient(sx - bw, 0, sx + bw, 0);
      sweep.addColorStop(0, rgba(pal.hot, 0));
      sweep.addColorStop(0.5, rgba(pal.hot, 1));
      sweep.addColorStop(1, rgba(pal.hot, 0));
    }
    var lamp: any = null, la = 0;
    if (hasPtr && !S.lite) {
      la = ph(t, T.g0, 0.4) * (1 - ph(t, T.hit - 0.25, 0.2));
      if (la > 0.01) {
        var lx = ((pnx + 1) / 2) * W, ly = ((pny + 1) / 2) * H;
        // A soft pool of light on the sheet, then the grid lit inside it.
        var pool = g.createRadialGradient(lx, ly, 0, lx, ly, 300);
        pool.addColorStop(0, rgba(pal.sc, 0.075 * la));
        pool.addColorStop(1, rgba(pal.sc, 0));
        g.globalCompositeOperation = "lighter";
        g.fillStyle = pool;
        g.fillRect(lx - 300, ly - 300, 600, 600);
        g.globalCompositeOperation = "source-over";
        lamp = g.createRadialGradient(lx, ly, 0, lx, ly, 280);
        lamp.addColorStop(0, rgba(pal.hot, 1));
        lamp.addColorStop(0.35, rgba(pal.sc, 0.7));
        lamp.addColorStop(1, rgba(pal.sc, 0));
      }
    }
    g.lineWidth = 1;
    var lv = [2, 10, 50, 250, 1250];
    var wx0 = (0 - bx0) / bz, wx1 = (W - bx0) / bz, wy0 = (0 - by0) / bz, wy1 = (H - by0) / bz;
    for (var i = 0; i < lv.length; i++) {
      var sp = lv[i] * bz;
      if (sp < 10) continue;
      // A decade fades in as its spacing opens past 10 px; one too fine to
      // see is not drawn at all (on a software rasteriser it is not free).
      var a = 0.085 * sm(10, 36, sp) * (sp > 900 ? 1 - sm(900, 1600, sp) : 1);
      if (a < 0.006) continue;
      g.beginPath();
      var s0 = M.ceil((wx0 - S.nx) / lv[i]), s1 = M.floor((wx1 - S.nx) / lv[i]);
      for (var j = s0; j <= s1; j++) {
        var x = M.round(BX(S.nx + j * lv[i]) * R) / R + 0.5 / R;
        g.moveTo(x, 0);
        g.lineTo(x, H);
      }
      s0 = M.ceil((wy0 - S.ny) / lv[i]);
      s1 = M.floor((wy1 - S.ny) / lv[i]);
      for (j = s0; j <= s1; j++) {
        var y = M.round(BY(S.ny + j * lv[i]) * R) / R + 0.5 / R;
        g.moveTo(0, y);
        g.lineTo(W, y);
      }
      g.globalAlpha = a;
      g.strokeStyle = gr;
      g.stroke();
      if (sweep) {
        g.globalAlpha = M.min(1, a * 3.4);
        g.strokeStyle = sweep;
        g.stroke();
      }
      if (lamp) {
        g.globalAlpha = M.min(1, a * 5.5 * la);
        g.strokeStyle = lamp;
        g.stroke();
      }
    }
    g.globalAlpha = 1;
  }

  // Clip the infinite line through (x0,y0) along (dx,dy) to the screen
  // (padded). Returns false if it misses; else leaves params in CA/CB.
  var CA = 0, CB = 0;
  function clipLine(x0: number, y0: number, dx: number, dy: number, pad: number) {
    var lo = -1e9, hi = 1e9;
    if (M.abs(dx) > 1e-9) {
      var a = (-pad - x0) / dx, b = (W + pad - x0) / dx;
      lo = M.max(lo, M.min(a, b)); hi = M.min(hi, M.max(a, b));
    } else if (x0 < -pad || x0 > W + pad) return false;
    if (M.abs(dy) > 1e-9) {
      var c = (-pad - y0) / dy, d = (H + pad - y0) / dy;
      lo = M.max(lo, M.min(c, d)); hi = M.min(hi, M.max(c, d));
    } else if (y0 < -pad || y0 > H + pad) return false;
    if (hi <= lo) return false;
    CA = lo; CB = hi;
    return true;
  }

  function lines(t: number) {
    var L = S.lines;
    var pull = ph(t, T.pull0, 0.75);
    g.lineWidth = 1;
    for (var i = 0; i < L.length; i++) {
      var l = L[i];
      if (l.k === 3) continue; // ignition lines draw themselves
      var p = ph(t, l.t0, l.d);
      if (p <= 0) continue;
      var far = l.k === 4;
      var a = l.al * lerp(1, l.keep, pull);
      if (far) a *= sm(9, 30, l.sp * bz);
      if (a < 0.004) continue;
      // Guides belong to the mark; the lattice is on the far plane.
      var x0 = far ? BX(l.px) : X(l.px), y0 = far ? BY(l.py) : Y(l.py);
      if (!clipLine(x0, y0, l.c, l.s, 40)) continue;
      var e = eTrace(p);
      var s = l.dir > 0 ? CA : CB, f = l.dir > 0 ? CB : CA;
      var hd = lerp(s, f, e);
      var ax = x0 + l.c * s, ay = y0 + l.s * s, bx = x0 + l.c * hd, by = y0 + l.s * hd;
      g.beginPath();
      g.moveTo(ax, ay);
      g.lineTo(bx, by);
      // The mark's own guides glow; the rest are plain hairlines.
      if (l.k === 0) glowStroke(pal.sc, a, 1, 0.7);
      else {
        g.strokeStyle = rgba(pal.sc, a);
        g.lineWidth = 1;
        g.stroke();
      }
      g.lineWidth = 1;
      if (p < 1) {
        // The hot run behind the head.
        var tl = far ? 180 : 260, hx0 = x0 + l.c * (hd - (f > s ? tl : -tl)), hy0 = y0 + l.s * (hd - (f > s ? tl : -tl));
        var gg = g.createLinearGradient(hx0, hy0, bx, by);
        gg.addColorStop(0, rgba(pal.hot, 0));
        gg.addColorStop(1, rgba(pal.hot, far ? 0.5 : 1));
        g.beginPath();
        g.moveTo(hx0, hy0);
        g.lineTo(bx, by);
        g.strokeStyle = gg;
        g.stroke();
        head(bx, by, far ? 11 : l.k === 2 ? 13 : 22, (far ? 0.6 : 1) * (1 - p * 0.3));
      }
    }
  }

  // Ignition: one streak across the full width through the centre, one down
  // through the X node, a crosshair blooming where they cross.
  function ignition(t: number) {
    var cx = X(S.nx), cy = Y(S.ny);
    var pull = ph(t, T.pull0, 0.75);
    var defs = [
      { t0: T.h0, d: T.h1 - T.h0, x0: -60, y0: cy, x1: W + 60, y1: cy },
      { t0: T.v0, d: T.v1 - T.v0, x0: cx, y0: -60, x1: cx, y1: H + 60 },
    ];
    for (var i = 0; i < 2; i++) {
      var d = defs[i];
      var p = ph(t, d.t0, d.d);
      if (p <= 0) continue;
      var e = oE(p);
      var hx = lerp(d.x0, d.x1, e), hy = lerp(d.y0, d.y1, e);
      var cool = ph(t, d.t0 + d.d, 0.55);
      var a = lerp(1, 0.5, cool) * lerp(1, 0.5, pull);
      // Always the full line through the node once drawn (it is a world line).
      var ax = i === 0 ? 0 : cx, ay = i === 0 ? cy : 0;
      var bx = i === 0 ? (p < 1 ? hx : W) : cx, by = i === 0 ? cy : (p < 1 ? hy : H);
      if (i === 0 && p < 1) ax = M.max(0, d.x0);
      g.beginPath();
      g.moveTo(ax, ay);
      g.lineTo(bx, by);
      glowStroke(mix(pal.hot, pal.sc, cool), a, 1.2, 1 - cool * 0.6);
      if (p < 1) {
        var tl = i === 0 ? W * 0.45 : H * 0.45;
        var gg = g.createLinearGradient(i === 0 ? hx - tl : hx, i === 0 ? hy : hy - tl, hx, hy);
        gg.addColorStop(0, rgba(pal.hot, 0));
        gg.addColorStop(1, rgba(pal.hot, 1));
        g.beginPath();
        g.moveTo(i === 0 ? hx - tl : hx, i === 0 ? hy : hy - tl);
        g.lineTo(hx, hy);
        g.globalCompositeOperation = "lighter";
        g.strokeStyle = gg;
        g.lineWidth = 2;
        g.stroke();
        g.globalCompositeOperation = "source-over";
        head(hx, hy, 34, 1);
      }
    }
    // The leader: a sync mark waits where the lines will cross, and its axes
    // run out to the edges of the picture, dashed. The ignition inks them;
    // the crosshair blooms out of the mark, and goes as the slate arrives.
    var lead = ph(t, 0.08, 0.2) * (1 - ph(t, T.x0, 0.08));
    if (lead > 0.01) {
      var ea = eTrace(ph(t, 0.14, 0.34));
      g.setLineDash([2, 7]);
      g.beginPath();
      g.moveTo(cx - ea * W, cy); g.lineTo(cx + ea * W, cy);
      g.moveTo(cx, cy - ea * H); g.lineTo(cx, cy + ea * H);
      g.strokeStyle = rgba(pal.sc, 0.34 * lead);
      g.lineWidth = 1;
      g.stroke();
      g.setLineDash([]);
      // It blinks on every sixth frame of the leader's count.
      var beat = M.floor(t * T.fps) % 6 === 0 ? 1 : 0.72;
      g.globalAlpha = lead * beat;
      g.beginPath();
      g.arc(cx, cy, 9, 0, M.PI * 2);
      g.moveTo(cx - 24, cy); g.lineTo(cx - 4, cy);
      g.moveTo(cx + 4, cy); g.lineTo(cx + 24, cy);
      g.moveTo(cx, cy - 24); g.lineTo(cx, cy - 4);
      g.moveTo(cx, cy + 4); g.lineTo(cx, cy + 24);
      glowStroke(pal.sc, 0.95, 1, 0.9);
      g.beginPath();
      g.arc(cx, cy, 17, 0, M.PI * 2);
      g.strokeStyle = rgba(pal.sc, 0.32);
      g.stroke();
      g.globalAlpha = 1;
      if (ea < 1) {
        head(cx - ea * W, cy, 10, 0.5 * lead); head(cx + ea * W, cy, 10, 0.5 * lead);
        head(cx, cy - ea * H, 10, 0.5 * lead); head(cx, cy + ea * H, 10, 0.5 * lead);
      }
    }
    var b = ph(t, T.x0, 0.32);
    if (b <= 0) return;
    var fadeX = 1 - ph(t, T.sl[0] + 0.08, 0.24);
    if (fadeX > 0) {
      // It opens out of the flash a little too wide and settles on its size.
      var k = S.lite ? 0.75 : 1, ob = oX(b);
      var r = 12 * k * ob * (1 + 0.6 * (1 - ob));
      var i0 = 18 * k, i1 = 44 * k * (0.6 + 0.4 * ob);
      g.globalAlpha = fadeX;
      g.beginPath();
      g.arc(cx, cy, M.max(0.1, r), 0, M.PI * 2);
      g.moveTo(cx - i1, cy); g.lineTo(cx - i0, cy);
      g.moveTo(cx + i0, cy); g.lineTo(cx + i1, cy);
      g.moveTo(cx, cy - i1); g.lineTo(cx, cy - i0);
      g.moveTo(cx, cy + i0); g.lineTo(cx, cy + i1);
      glowStroke(pal.hot, 0.95, 1.2, 1);
      g.globalAlpha = 1;
    }
    // The flash where the two lines meet: a white-hot point, a halo, and an
    // anamorphic streak run out along the line that lit it.
    var fl = M.exp(-(t - T.x0) / 0.16) * cl((t - T.x0) / 0.03);
    if (fl > 0.01) {
      g.globalCompositeOperation = "lighter";
      var rr = M.min(W, H) * 0.36;
      var fg = g.createRadialGradient(cx, cy, 0, cx, cy, rr);
      fg.addColorStop(0, rgba([255, 255, 255], 0.95 * fl));
      fg.addColorStop(0.035, rgba(pal.hot, 0.62 * fl));
      fg.addColorStop(0.16, rgba(pal.sc, 0.24 * fl));
      fg.addColorStop(1, rgba(pal.sc, 0));
      g.fillStyle = fg;
      g.fillRect(cx - rr, cy - rr, rr * 2, rr * 2);
      g.save();
      g.translate(cx, cy);
      g.scale(1, 0.012);
      var sr = W * 0.62;
      var sg = g.createRadialGradient(0, 0, 0, 0, 0, sr);
      sg.addColorStop(0, rgba([255, 255, 255], 0.9 * fl));
      sg.addColorStop(0.22, rgba(pal.hot, 0.34 * fl));
      sg.addColorStop(1, rgba(pal.sc, 0));
      g.fillStyle = sg;
      g.fillRect(-sr, -sr, sr * 2, sr * 2);
      g.restore();
      g.globalCompositeOperation = "source-over";
    }
  }

  // The NIXE skeleton, traced by heavy plotter pens: a slow start, a long
  // landing, a wider hot run behind each head.
  function skeleton(t: number) {
    var sk = cfg.sk;
    var inkIn = ph(t, T.ink0 + 0.1, 0.36);
    var pull = ph(t, T.pull0, 0.6);
    for (var i = 0; i < sk.length; i++) {
      var tm = T.sk[i];
      var p = ph(t, tm[0], tm[1]);
      if (p <= 0) continue;
      var q = proj(sk[i], 0);
      var L = plen(q);
      var e = ePen(p);
      var a = lerp(0.95, 0.45, inkIn) * (1 - pull);
      if (a <= 0.01) continue;
      part(q, L * e);
      glowStroke(mix(pal.hot, pal.sc, ph(t, tm[0] + tm[1], 0.45)), a, 1.5, 1 - inkIn);
      if (p < 1) {
        // The wet run just behind the pen.
        var hx = HX, hy = HY;
        part(q, M.max(0, L * e - 90));
        var px0 = HX, py0 = HY;
        part(q, L * e);
        var gg = g.createLinearGradient(px0, py0, hx, hy);
        gg.addColorStop(0, rgba(pal.hot, 0));
        gg.addColorStop(1, rgba(pal.hot, 0.9));
        g.globalCompositeOperation = "lighter";
        g.strokeStyle = gg;
        g.lineWidth = 2.6;
        g.stroke();
        g.globalCompositeOperation = "source-over";
        head(hx, hy, 34, 1);
      }
    }
  }

  // Dimension callouts: CAP 100, the overall 345, STEM 21 and the X's angle.
  function tick(x: number, y: number, s: number) {
    g.moveTo(x - s, y + s); g.lineTo(x + s, y - s);
  }
  function dims(t: number) {
    if (t < T.dim) return;
    var out = 1 - ph(t, T.pull0 + 0.05, 0.3);
    if (out <= 0) return;
    var lite = S.lite;
    g.lineWidth = 1;
    // 345, above the mark.
    var p = ph(t, T.dim, 0.4), e = oX(p);
    if (p > 0) {
      var y = Y(0) - (lite ? 26 : 46), x0 = X(0), x1 = X(S.mw), xm = (x0 + x1) / 2, hw = ((x1 - x0) / 2) * e;
      var gap = 26;
      g.beginPath();
      if (hw > gap) {
        g.moveTo(xm - hw, y); g.lineTo(xm - gap, y);
        g.moveTo(xm + gap, y); g.lineTo(xm + hw, y);
      }
      if (e > 0.95) { g.moveTo(x0, Y(0) - 6); g.lineTo(x0, y - 8); g.moveTo(x1, Y(0) - 6); g.lineTo(x1, y - 8); tick(x0, y, 4); tick(x1, y, 4); }
      g.strokeStyle = rgba(pal.sc, 0.85 * out);
      g.stroke();
      text("345", xm, y, "hud", out, 1 - ph(t, T.dim + 0.14, 0.34), 1);
    }
    // CAP 100, left of the mark: the label reads up the line, in a gap in it.
    p = ph(t, T.dim + 0.08, 0.4); e = oX(p);
    if (p > 0) {
      var x = X(0) - (lite ? 13 : 40), y0 = Y(0), y1 = Y(100), ym = (y0 + y1) / 2, hh = ((y1 - y0) / 2) * e;
      var vg = lite ? 28 : 36;
      g.beginPath();
      if (hh > vg) {
        g.moveTo(x, ym - hh); g.lineTo(x, ym - vg);
        g.moveTo(x, ym + vg); g.lineTo(x, ym + hh);
      }
      if (e > 0.95) { g.moveTo(X(0) - 6, y0); g.lineTo(x - 8, y0); g.moveTo(X(0) - 6, y1); g.lineTo(x - 8, y1); tick(x, y0, 4); tick(x, y1, 4); }
      g.strokeStyle = rgba(pal.sc, 0.85 * out);
      g.stroke();
      text("CAP 100", x, ym, "hud", out, 1 - ph(t, T.dim + 0.24, 0.34), 1, undefined, -M.PI / 2);
    }
    // STEM 21, under the I.
    p = ph(t, T.dim + 0.16, 0.36); e = oX(p);
    if (p > 0) {
      var sy = Y(100) + (lite ? 22 : 40), sx0 = X(116), sx1 = X(137), sxm = (sx0 + sx1) / 2, sw = ((sx1 - sx0) / 2) * e;
      g.beginPath();
      g.moveTo(sxm - sw, sy); g.lineTo(sxm + sw, sy);
      if (e > 0.95) { g.moveTo(sx0, Y(100) + 6); g.lineTo(sx0, sy + 7); g.moveTo(sx1, Y(100) + 6); g.lineTo(sx1, sy + 7); tick(sx0, sy, 3.5); tick(sx1, sy, 3.5); }
      g.strokeStyle = rgba(pal.sc, 0.85 * out);
      g.stroke();
      text("STEM 21", sxm, sy + 15, "hud", out, 1 - ph(t, T.dim + 0.3, 0.34), 1);
    }
    // The X's angle, from the vertical through the node to the stroke.
    p = ph(t, T.dim + 0.22, 0.4); e = oX(p);
    if (p > 0) {
      var cx = X(S.nx), cy = Y(S.ny), rr = 66 * cz;
      var a1 = M.PI / 2, a0 = M.PI / 2 - (cfg.ang * M.PI) / 180;
      g.beginPath();
      g.arc(cx, cy, rr, a1 - (a1 - a0) * e, a1);
      g.strokeStyle = rgba(pal.sc, 0.85 * out);
      g.stroke();
      var am = (a0 + a1) / 2;
      text("∠ " + cfg.ang.toFixed(1) + "°", cx + M.cos(am) * (rr + 30), cy + M.sin(am) * (rr + 18), "hud", out * e, 1 - ph(t, T.dim + 0.36, 0.34), 0);
    }
  }

  // Ink: each letter's strokes grow to their weights together (letters are
  // staggered, strokes are not). Strokes are filled as exact polygons (each
  // segment a quad, clipped to the cap band) rather than stroked under a
  // clip, so the glow follows the true letterforms. which: 0 every letter,
  // 1 all but the X, 2 only the X.
  function clipY(src: number[], yc: number, above: boolean) {
    var out: number[] = [];
    var n = src.length / 2;
    for (var i = 0; i < n; i++) {
      var ax = src[i * 2], ay = src[i * 2 + 1];
      var j = (i + 1) % n, bx = src[j * 2], by = src[j * 2 + 1];
      var ain = above ? ay >= yc : ay <= yc, bin = above ? by >= yc : by <= yc;
      if (ain) out.push(ax, ay);
      if (ain !== bin) { var k = (yc - ay) / (by - ay); out.push(ax + (bx - ax) * k, yc); }
    }
    return out;
  }
  function inkPath(c: any, t: number, which: number) {
    var mk2 = cfg.ink;
    c.beginPath();
    for (var i = 0; i < mk2.length; i++) {
      var s = mk2[i];
      if ((which === 1 && s.l === 2) || (which === 2 && s.l !== 2)) continue;
      var gw = oX(ph(t, T.ink0 + s.l * T.inkS, T.inkD));
      var wv = s.w * gw;
      if (wv <= 0.05) continue;
      var h = wv / 2, q = s.q;
      for (var j = 0; j + 3 < q.length; j += 2) {
        var ax = q[j], ay = q[j + 1], bx = q[j + 2], by = q[j + 3];
        // An E bar starts at its stem's left edge, which is only there once
        // the stem has its full weight: while the two grow together, start
        // the bar at the stem's current edge, or it pokes out like a serif.
        if (s.st != null) ax = M.max(ax, mk2[s.st].q[0] - (mk2[s.st].w * gw) / 2);
        var dx = bx - ax, dy = by - ay, d = M.hypot(dx, dy), nx = (-dy / d) * h, ny = (dx / d) * h;
        var poly = clipY(clipY([ax + nx, ay + ny, bx + nx, by + ny, bx - nx, by - ny, ax - nx, ay - ny], 0, true), S.mh, false);
        if (poly.length < 6) continue;
        c.moveTo(X(poly[0]), Y(poly[1]));
        for (var k = 2; k < poly.length; k += 2) c.lineTo(X(poly[k]), Y(poly[k + 1]));
        c.closePath();
      }
    }
  }
  // How far the X has opened into the window (0 → 1 across the aperture).
  function opening(t: number) { return sm(T.hit - 0.035, T.hit + 0.05, t); }
  // The aperture's outline on screen, pushed out by d px (mitred, sharp
  // corners clamped), as a closed polyline: the cut line traced before it opens.
  function xRim(d: number) {
    var q = S.xo, n = q.length / 2, P: number[] = [], out: number[] = [], i: number, area = 0;
    for (i = 0; i < n; i++) P.push(X(q[i * 2]), Y(q[i * 2 + 1]));
    for (i = 0; i < n; i++) {
      var j = (i + 1) % n;
      area += P[i * 2] * P[j * 2 + 1] - P[j * 2] * P[i * 2 + 1];
    }
    var sg = area > 0 ? 1 : -1;
    for (i = 0; i < n; i++) {
      var a = (i + n - 1) % n, b = (i + 1) % n;
      var e1x = P[i * 2] - P[a * 2], e1y = P[i * 2 + 1] - P[a * 2 + 1], l1 = M.hypot(e1x, e1y) || 1;
      var e2x = P[b * 2] - P[i * 2], e2y = P[b * 2 + 1] - P[i * 2 + 1], l2 = M.hypot(e2x, e2y) || 1;
      var n1x = (sg * e1y) / l1, n1y = (-sg * e1x) / l1, n2x = (sg * e2y) / l2, n2y = (-sg * e2x) / l2;
      var k = M.max(0.35, 1 + n1x * n2x + n1y * n2y);
      out.push(P[i * 2] + ((n1x + n2x) * d) / k, P[i * 2 + 1] + ((n1y + n2y) * d) / k);
    }
    out.push(out[0], out[1]);
    return out;
  }
  // The aperture's outline (the X's own 12-gon) as the current path on c.
  function xPath(c: any) {
    var q = S.xo;
    c.beginPath();
    c.moveTo(X(q[0]), Y(q[1]));
    for (var i = 2; i < q.length; i += 2) c.lineTo(X(q[i]), Y(q[i + 1]));
    c.closePath();
  }

  function ink(t: number) {
    if (t < T.ink0) return;
    var cx = X(S.nx), cy = Y(S.ny);
    var op = opening(t);
    // (The light pool under the core is part of the ground: ground().)
    // When the camera moves fast the letters leave a luminous wake. Once the
    // X is a window, aperture() lays one wake for the letters and its rim.
    if (op < 1) trail(t, op > 0.5 ? 1 : 0);

    // The letters, over their halo. Once the X starts to open it is drawn
    // apart, fading as the window takes its place. As the camera pushes in,
    // the X ignites: its glow climbs to the hit.
    var sb = M.min(36, 8 + cz * 6) * (1 - ph(t, T.punch0, 0.1));
    var xf = op > 0 && op < 1;
    if (sb > 0.5) halo(t, op > 0 ? 1 : 0, 1, xf ? 2 : -1, 1 - op, sb, 0.8);
    // Through the punch the other letters come too close to hold: their ink
    // thins out and leaves only its wake (aperture()), so they pass the
    // camera as streaks of light rather than as slabs of white.
    var thin = 1 - sm(T.punch0 - 0.03, T.punch0 + 0.15, t);
    if (thin > 0.004) {
      g.globalAlpha = thin;
      g.fillStyle = rgba(pal.hot, 1);
      inkPath(g, t, op > 0 ? 1 : 0);
      g.fill("nonzero");
      g.globalAlpha = 1;
    }
    if (xf) {
      g.globalAlpha = 1 - op;
      inkPath(g, t, 2);
      g.fill("nonzero");
      g.globalAlpha = 1;
    }
    var ig = sm(T.hit - 0.42, T.hit, t) * (1 - op);
    if (ig > 0.01) {
      // The X ignites: it becomes a light source, haloed in the drawing's
      // colour (over its neighbours' edges, as light would be), and the cut
      // it is about to open along is traced just outside its ink.
      halo(t, 2, ig, -1, 0, 16 + 40 * ig, 1);
      g.globalAlpha = ig;
      g.fillStyle = rgba(pal.hot, 1);
      inkPath(g, t, 2);
      g.fill("nonzero");
      g.globalAlpha = 1;
      var rim = ph(t, T.hit - 0.38, 0.32);
      if (rim > 0) {
        var pts = xRim(7);
        part(pts, plen(pts) * eTrace(rim));
        g.lineJoin = "round";
        glowStroke(pal.hot, 0.92 * ig, 1.3, 1);
        g.lineJoin = "miter";
        if (rim < 1) head(HX, HY, 24, ig);
      }
    }

    // The bloom at the X node, and the shockwave it sends out.
    var b = t - T.bloom;
    if (b > 0 && b < 1.2) {
      var fl = M.exp(-b / 0.24) * cl(b / 0.05);
      if (fl > 0.03) {
        g.globalCompositeOperation = "lighter";
        var br = M.max(60, M.min(W, H) * 0.42);
        var bg = g.createRadialGradient(cx, cy, 0, cx, cy, br);
        bg.addColorStop(0, rgba([255, 255, 255], 0.75 * fl));
        bg.addColorStop(0.14, rgba(pal.hot, 0.4 * fl));
        bg.addColorStop(0.46, rgba(pal.sc, 0.12 * fl));
        bg.addColorStop(1, rgba(pal.sc, 0));
        g.fillStyle = bg;
        g.fillRect(cx - br, cy - br, br * 2, br * 2);
        g.globalCompositeOperation = "source-over";
      }
      var sw = ph(t, T.bloom, 1.0);
      if (sw > 0 && sw < 1) {
        var rr = S.hd * 1.5 * oC(sw);
        g.beginPath();
        g.arc(cx, cy, rr, 0, M.PI * 2);
        glowStroke(pal.hot, 0.7 * (1 - sw), 1.5, 1);
      }
    }
  }

  // Halo: the glow under the ink, the blur a shadowBlur would draw round
  // the letters, but blurred in a small buffer (half or a quarter of the
  // screen's resolution) and laid back over the frame scaled up. The same
  // blur over full-size letters that fill the screen was the costliest
  // thing in the film. Only the shadow reaches the buffer: the shapes are
  // drawn off its left edge, their shadows offset back into it. w1/w2 are
  // inkPath()'s `which` (w2 < 0: none), a1/a2 their alphas, sb the blur in
  // CSS px, ca the drawing colour's alpha.
  function halo(t: number, w1: number, a1: number, w2: number, a2: number, sb: number, ca: number) {
    var qh = sb > 18 ? 4 : 2, c = S.hg;
    var bb = w1 === 2 ? S.xb : [0, 0, S.mw, S.mh], m = sb * 1.5 + 2;
    var x0 = M.max(0, X(bb[0]) - m), y0 = M.max(0, Y(bb[1]) - m);
    var x1 = M.min(W, X(bb[2]) + m), y1 = M.min(H, Y(bb[3]) + m);
    var sx = M.floor(x0 / qh), sy = M.floor(y0 / qh);
    var sw = M.min(S.hw, M.ceil(x1 / qh)) - sx, sh = M.min(S.hh, M.ceil(y1 / qh)) - sy;
    if (sw <= 0 || sh <= 0) return;
    var off = S.hw + 64;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalCompositeOperation = "source-over";
    c.globalAlpha = 1;
    c.clearRect(sx, sy, sw, sh);
    c.save();
    c.beginPath();
    c.rect(sx, sy, sw, sh);
    c.clip();
    c.setTransform(1 / qh, 0, 0, 1 / qh, -off, 0);
    c.shadowColor = rgba(pal.sc, ca);
    c.shadowBlur = sb / qh;
    c.shadowOffsetX = off;
    c.fillStyle = "#000";
    c.globalAlpha = a1;
    inkPath(c, t, w1);
    c.fill("nonzero");
    if (w2 >= 0 && a2 > 0.004) {
      c.globalAlpha = a2;
      inkPath(c, t, w2);
      c.fill("nonzero");
    }
    c.restore();
    g.drawImage(S.hb, sx, sy, sw, sh, sx * qh, sy * qh, sw * qh, sh * qh);
  }

  // Zoom blur. When the camera moves fast the ink leaves a wake: the letters
  // are drawn once into a small buffer, which is smeared along the camera's
  // own path over the last frame by repeated halving (P passes give 2^P
  // evenly spaced exposures for 2P small draws), then laid under the sharp
  // letters as light. The blur is continuous, so there are no echoes.
  var WIN = 1 / 60;
  // which: 0 every letter, 1 all but the X (inkPath's), 2 the aperture's
  // rim, 3 both of those at once (the punch: one wake, one composite).
  function trail(t: number, which: number) {
    if (t < T.ink0 + 0.05) return;
    var z = cz, o0 = ox, o1 = oy;
    camera(t - WIN);
    var k = cz / z, tx = ox - o0 * k, ty = oy - o1 * k;
    camera(t);
    // The wake covers the subject's box now and where it was a window ago.
    var bb = which === 2 ? S.xb : [0, 0, S.mw, S.mh];
    var x0 = X(bb[0]), y0 = Y(bb[1]), x1 = X(bb[2]), y1 = Y(bb[3]);
    var u0 = M.max(0, M.min(x0, x0 * k + tx) - 4), v0 = M.max(0, M.min(y0, y0 * k + ty) - 4);
    var u1 = M.min(W, M.max(x1, x1 * k + tx) + 4), v1 = M.min(H, M.max(y1, y1 * k + ty) + 4);
    if (u1 - u0 < 2 || v1 - v0 < 2) return;
    // How far the mark's corners travel over the window.
    var disp = M.max(M.hypot(x0 * (k - 1) + tx, y0 * (k - 1) + ty), M.hypot(x1 * (k - 1) + tx, y1 * (k - 1) + ty),
      M.hypot(x1 * (k - 1) + tx, y0 * (k - 1) + ty), M.hypot(x0 * (k - 1) + tx, y1 * (k - 1) + ty));
    if (disp < 5) return;
    var amt = sm(5, 28, disp);
    var q = S.bq, A = S.gA;
    A.setTransform(1, 0, 0, 1, 0, 0);
    A.globalCompositeOperation = "source-over";
    A.globalAlpha = 1;
    A.clearRect(0, 0, S.bw, S.bh);
    A.setTransform(1 / q, 0, 0, 1 / q, 0, 0);
    if (which !== 2) {
      // Through the punch the letters are light going past, not matter: a
      // fainter wake, more of the drawing's colour, so the X's lit window
      // stays the brightest thing on the screen.
      A.fillStyle = which === 3 ? rgba(mix(pal.hot, pal.sc, 0.5), 0.62) : rgba(mix(pal.hot, pal.sc, 0.3), 1);
      inkPath(A, t, which === 3 ? 1 : which);
      A.fill("nonzero");
    }
    if (which >= 2) {
      xPath(A);
      A.strokeStyle = rgba(mix(pal.hot, pal.sc, 0.2), 1);
      A.lineWidth = 2.2 * q;
      A.stroke();
    }
    A.setTransform(1, 0, 0, 1, 0, 0);
    var P = M.max(2, M.min(6, M.ceil(M.log(disp / q / 0.8) / M.LN2)));
    var src = S.bA;
    for (var j = 1; j <= P; j++) {
      camera(t - WIN / M.pow(2, j));
      var kj = cz / z, cx = (ox - o0 * kj) / q, cy = (oy - o1 * kj) / q;
      var dst = j % 2 ? S.bB : S.bC, d = j % 2 ? S.gB : S.gC;
      d.setTransform(1, 0, 0, 1, 0, 0);
      // (clearRect and a plain draw, not "copy": a canvas draws "copy" as
      // a clear and a draw anyway, and more slowly.)
      d.clearRect(0, 0, S.bw, S.bh);
      d.globalCompositeOperation = "source-over";
      d.globalAlpha = 0.5;
      d.drawImage(src, 0, 0);
      d.globalCompositeOperation = "lighter";
      d.drawImage(src, cx, cy, S.bw * kj, S.bh * kj);
      src = dst;
    }
    camera(t);
    // Laid only over the wake's own box: a full-screen blend costs a whole
    // canvas of pixels on a software rasteriser.
    var sx = M.floor(u0 / q), sy = M.floor(v0 / q);
    var sw = M.min(S.bw, M.ceil(u1 / q)) - sx, sh = M.min(S.bh, M.ceil(v1 / q)) - sy;
    if (sw <= 0 || sh <= 0) return;
    g.globalCompositeOperation = "lighter";
    g.globalAlpha = 0.95 * amt;
    g.drawImage(src, sx, sy, sw, sh, sx * q, sy * q, sw * q, sh * q);
    g.globalCompositeOperation = "source-over";
    g.globalAlpha = 1;
  }

  // The aperture. At the hit the X ignites and its ink becomes a window onto
  // the page: the shape is cut out of the film, its edge stays lit, and as
  // the camera punches through the node the lit edges sweep out past the
  // frame until the window is the whole screen.
  function aperture(t: number) {
    var op = opening(t);
    if (op <= 0) return;
    xPath(g);
    g.globalCompositeOperation = "destination-out";
    g.globalAlpha = op;
    g.fillStyle = "#000";
    g.fill();
    g.globalAlpha = 1;
    g.globalCompositeOperation = "source-over";
    // As the camera punches through, the rim and the letters streak: one
    // wake for both, laid over the page inside the window it leaves behind
    // (over white letters a lighter wake changes nothing).
    if (op >= 1) trail(t, 3);
    // The rim: near-white, with a wide soft halo.
    g.lineJoin = "round";
    glowStroke(pal.hot, op, 1.6, 1);
    g.globalCompositeOperation = "lighter";
    g.strokeStyle = rgba(pal.sc, 0.07 * op);
    g.lineWidth = 26;
    g.stroke();
    g.globalCompositeOperation = "source-over";
    g.lineJoin = "miter";
    // The flash that carries the change, with the ignition's own signature:
    // the anamorphic streak that lit the first line runs out through the X
    // node as it opens, so the film ends on the light it began with.
    var b = t - T.hit;
    var fl = M.exp(-M.max(0, b) / 0.09) * cl((b + 0.04) / 0.04);
    if (fl > 0.04) {
      var cx = X(S.nx), cy = Y(S.ny), br = M.max(W, H) * 0.55;
      g.globalCompositeOperation = "lighter";
      var bg = g.createRadialGradient(cx, cy, 0, cx, cy, br);
      bg.addColorStop(0, rgba([255, 255, 255], 0.8 * fl));
      bg.addColorStop(0.1, rgba(pal.hot, 0.45 * fl));
      bg.addColorStop(0.35, rgba(pal.sc, 0.14 * fl));
      bg.addColorStop(1, rgba(pal.sc, 0));
      g.fillStyle = bg;
      g.fillRect(cx - br, cy - br, br * 2, br * 2);
      g.save();
      g.translate(cx, cy);
      g.scale(1, 0.012);
      var sr = W * 0.7;
      var sg = g.createRadialGradient(0, 0, 0, 0, 0, sr);
      sg.addColorStop(0, rgba([255, 255, 255], 0.85 * fl));
      sg.addColorStop(0.22, rgba(pal.hot, 0.32 * fl));
      sg.addColorStop(1, rgba(pal.sc, 0));
      g.fillStyle = sg;
      g.fillRect(-sr, -sr, sr * 2, sr * 2);
      g.restore();
      g.globalCompositeOperation = "source-over";
    }
  }

  // ── the system ──────────────────────────────────────────────────────────
  // A ring revealed from the top both ways round, with a gap of half-angle
  // gA at the top for its title. Leaves the two pen positions in R1/R2.
  var R1x = 0, R1y = 0, R2x = 0, R2y = 0;
  function ring(cx: number, cy: number, r: number, gA: number, e: number) {
    var a0 = -M.PI / 2 + gA, sweep = e * (M.PI - gA);
    g.beginPath();
    g.arc(cx, cy, r, a0, a0 + sweep);
    R1x = cx + r * M.cos(a0 + sweep); R1y = cy + r * M.sin(a0 + sweep);
    var b0 = -M.PI / 2 - gA;
    g.moveTo(cx + r * M.cos(b0 - sweep), cy + r * M.sin(b0 - sweep));
    g.arc(cx, cy, r, b0 - sweep, b0);
    R2x = cx + r * M.cos(b0 - sweep); R2y = cy + r * M.sin(b0 - sweep);
  }
  // The half-angle of a centred title's gap at the top of a circle.
  function gapA(key: string, str: string, r: number) {
    var hw = textW(key, str) / 2 + 9;
    return r > hw * 1.05 ? M.asin(hw / r) : M.PI / 2;
  }
  // A layer lands: its title types in hot and cools.
  function title(str: string, x: number, y: number, t: number, land: number) {
    var p = ph(t, land - 0.14, 0.12);
    if (p <= 0) return;
    text(str, x, y, "layer", TA, 1 - ph(t, land + 0.06, 0.6), 1, typed(t, land - 0.14, 110));
  }
  // A landing's flash on the line that carries the title.
  function landing(t: number, land: number) { var x = t - land; return x < 0 ? 0 : M.exp(-x / 0.22) * cl(x / 0.03); }

  function system(t: number) {
    var sys = S.sys;
    if (t < sys.core.t0) return;
    var i: number, p: number, q: number[], L: number;
    g.lineWidth = 1;
    farRing(t);
    product(t);
    intelligence(t);
    security(t);
    // Links, with their arrows and the packets that run on them.
    for (i = 0; i < sys.links.length; i++) {
      var k = sys.links[i];
      p = ph(t, k.t0, k.d);
      if (p <= 0) continue;
      q = proj(k.q, k.qk);
      L = plen(q);
      part(q, L * eTrace(p));
      glowStroke(pal.sc, 0.8, 1, 0.7);
      if (p < 1) head(HX, HY, 12, 0.9);
      else {
        if (k.arrow) {
          var ix = q.length - 2, jx = q.length - 4;
          var axp = q[ix], ayp = q[ix + 1], dx = axp - q[jx], dy = ayp - q[jx + 1], dl = M.hypot(dx, dy) || 1;
          dx /= dl; dy /= dl;
          g.beginPath();
          g.moveTo(axp, ayp);
          g.lineTo(axp - dx * 7 - dy * 3.2, ayp - dy * 7 + dx * 3.2);
          g.lineTo(axp - dx * 7 + dy * 3.2, ayp - dy * 7 - dx * 3.2);
          g.closePath();
          g.fillStyle = rgba(pal.sc, 0.95);
          g.fill();
        }
        // Packets.
        var since = t - (k.t0 + k.d), np = k.len > 160 ? 2 : 1;
        for (var j = 0; j < np; j++) {
          var u = (since * 0.7 + j / np + i * 0.37) % 1;
          var pl = L * u;
          part(q, pl);
          var px = HX, py = HY;
          part(q, M.max(0, pl - 14));
          g.beginPath();
          g.moveTo(HX, HY);
          g.lineTo(px, py);
          g.strokeStyle = rgba(pal.hot, 0.5 * cl(since * 4));
          g.lineWidth = 2;
          g.stroke();
          g.lineWidth = 1;
          head(px, py, 7, 0.9 * cl(since * 4));
        }
      }
    }
    // The core frame, with corner brackets.
    var c = sys.core;
    p = ph(t, c.t0, c.d);
    if (p > 0) {
      var x0 = X(c.a[0]), y0 = Y(c.a[1]), x1 = X(c.b[0]), y1 = Y(c.b[1]);
      brackets(x0, y0, x1, y1, M.min(14, (x1 - x0) * 0.2) * oX(p));
      glowStroke(pal.sc, 0.9, 1.5, 1);
      g.beginPath();
      g.rect(x0, y0, x1 - x0, y1 - y0);
      g.strokeStyle = rgba(pal.sc, 0.28 * p);
      g.stroke();
      text("00 · CORE", x0, y0 - 9, "small", p * TA, 1 - ph(t, c.t0 + 0.2, 0.3), 0, typed(t, c.t0 + 0.1, 70));
    }
  }

  // 01 SECURITY: the dial. A ticked bezel traced round from its title, a
  // dashed ring and a keyed ring of six arcs inside it, four bastions. Once
  // it has landed it turns, ring against ring, as the hero's dial does.
  function security(t: number) {
    var se = S.sys.sec, k = 1;
    if (t < se.t0) return;
    var cx = PX[k], cy = PY[k], z = PZ[k];
    var land = se.land, fl = landing(t, land);
    var rb = se.ring * z, gA = gapA("layer", se.title, rb);
    // The bezel.
    var e = eTrace(ph(t, se.t0, land - se.t0 - 0.04));
    ring(cx, cy, rb, gA, e);
    glowStroke(mix(pal.sc, pal.hot, fl), 0.85 + 0.15 * fl, 1.2, 0.7 + fl);
    if (e < 1) { head(R1x, R1y, 16, 0.95); head(R2x, R2y, 16, 0.95); }
    // Its ticks, revealed with it, turning once it has landed.
    var tk = se.tk, rot = spin(t, land, 0.07), reach = e * M.PI;
    g.beginPath();
    for (var i = 0; i < tk.n; i++) {
      var a = (i / tk.n) * M.PI * 2 + rot, d = M.abs(fromTop(a));
      if (d > reach || d < gA + 0.02) continue;
      var lg = i % tk.every === 0;
      var r0 = (lg ? tk.l0 : tk.r0) * z, r1 = (lg ? tk.l1 : tk.r1) * z;
      var ca = M.cos(a), sa = M.sin(a);
      g.moveTo(cx + ca * r0, cy + sa * r0);
      g.lineTo(cx + ca * r1, cy + sa * r1);
    }
    g.strokeStyle = rgba(pal.sc, 0.6);
    g.lineWidth = 1;
    g.stroke();
    // The dashed ring, counter-turning.
    var p = ph(t, se.t0 + 0.08, land - se.t0 - 0.1);
    if (p > 0) {
      var rd = se.dash * z;
      g.setLineDash([2, 3.5]);
      g.lineDashOffset = spin(t, land, -0.12) * rd;
      ring(cx, cy, rd, 0, eTrace(p));
      g.strokeStyle = rgba(pal.sc, 0.5);
      g.stroke();
      g.setLineDash([]);
      g.lineDashOffset = 0;
    }
    // The keyed ring: six arcs, each traced in turn, turning fastest.
    var ar = se.arcs, ra = ar.r * z, share = (M.PI * 2) / ar.n, rc = spin(t, land, 0.2);
    for (i = 0; i < ar.n; i++) {
      var pa = ph(t, se.t0 + 0.04 + i * 0.045, 0.2);
      if (pa <= 0) continue;
      var s0 = -M.PI / 2 + i * share + share * (1 - ar.duty) / 2 + rc;
      g.beginPath();
      g.arc(cx, cy, ra, s0, s0 + share * ar.duty * eTrace(pa));
      glowStroke(pal.sc, 0.9, 1.6, 0.6);
    }
    // Four bastions, where the risers stand.
    var bs = se.bast, rr = bs.r * z, hs = (bs.s * z) / 2;
    for (i = 0; i < 4; i++) {
      var ab = M.PI / 4 + (i * M.PI) / 2;
      if (M.abs(fromTop(ab)) > reach) continue;
      var bx = cx + M.cos(ab) * rr, by = cy + M.sin(ab) * rr;
      g.beginPath();
      g.rect(bx - hs, by - hs, hs * 2, hs * 2);
      g.fillStyle = rgba(pal.box, 0.95);
      g.fill();
      glowStroke(pal.sc, 0.95, 1, 0.6);
    }
    // The title in the bezel's gap, and the dial's inscription.
    title(se.title, cx, cy - rb, t, land);
    for (i = 0; i < se.tags.length; i++) {
      var tg = se.tags[i];
      text(tg.l, KX(tg.to[0], k), KY(tg.to[1], k), "small", 0.85 * TA, 0, tg.al, typed(t, land + 0.02 + i * 0.08, 120));
    }
  }

  // 02 INTELLIGENCE: a graph on two orbits, wired inner to outer, inside a
  // trust boundary with four gates. Once it has landed the graph drifts.
  function intelligence(t: number) {
    var it = S.sys.int, k = 2;
    if (t < it.t0) return;
    var cx = PX[k], cy = PY[k], z = PZ[k];
    var land = it.land, fl = landing(t, land), rot = spin(t, land, 0.045);
    var i: number, n: any;
    // Faint orbit guides.
    var og = ph(t, it.t0, 0.3);
    if (og > 0) {
      g.setLineDash([1, 5]);
      for (i = 0; i < it.orbits.length; i++) {
        ring(cx, cy, it.orbits[i] * z, 0, eTrace(og));
        g.strokeStyle = rgba(pal.sc, 0.26);
        g.stroke();
      }
      g.setLineDash([]);
    }
    // Edges first, under the nodes.
    var NX: number[] = [], NY: number[] = [];
    for (i = 0; i < it.nodes.length; i++) {
      n = it.nodes[i];
      NX[i] = cx + M.cos(n.a + rot) * n.r * z;
      NY[i] = cy + M.sin(n.a + rot) * n.r * z;
    }
    // Struts: each inner node stands on the dial's bezel.
    var rIn = S.sys.sec.tk.l1 * PZ[1] + 3;
    g.beginPath();
    for (i = 0; i < it.nodes.length; i++) {
      n = it.nodes[i];
      if (n.o !== 0) continue;
      var ps = ph(t, n.t0 + 0.06, 0.12);
      if (ps <= 0) continue;
      var ua = M.cos(n.a + rot), va = M.sin(n.a + rot), r0s = n.r * z - 5;
      if (r0s <= rIn) continue;
      var r1s = lerp(r0s, rIn, eTrace(ps));
      g.moveTo(cx + ua * r0s, cy + va * r0s);
      g.lineTo(cx + ua * r1s, cy + va * r1s);
    }
    g.strokeStyle = rgba(pal.sc, 0.42);
    g.lineWidth = 1;
    g.stroke();
    for (i = 0; i < it.edges.length; i++) {
      var ed = it.edges[i], pe = ph(t, ed.t0, ed.d);
      if (pe <= 0) continue;
      var e = eTrace(pe);
      g.beginPath();
      g.moveTo(NX[ed.i], NY[ed.i]);
      g.lineTo(lerp(NX[ed.i], NX[ed.j], e), lerp(NY[ed.i], NY[ed.j], e));
      g.strokeStyle = rgba(pal.sc, 0.5);
      g.stroke();
    }
    for (i = 0; i < it.nodes.length; i++) {
      n = it.nodes[i];
      var pn = ph(t, n.t0, 0.16);
      if (pn <= 0) continue;
      var rn = (n.o ? 3.4 : 4.4) * (1 + 0.8 * (1 - oX(pn)));
      g.beginPath();
      g.arc(NX[i], NY[i], rn, 0, M.PI * 2);
      g.fillStyle = rgba(pal.box, 1);
      g.fill();
      glowStroke(pal.sc, 0.95, 1.1, 0.8);
      g.beginPath();
      g.arc(NX[i], NY[i], 1.3, 0, M.PI * 2);
      g.fillStyle = rgba(pal.hot, 0.9);
      g.fill();
      if (pn < 1) head(NX[i], NY[i], 14, 1 - pn);
    }
    // The trust boundary, traced from its title both ways round, and its
    // dashed keep-out ring.
    var rb = it.r * z, gA = gapA("layer", it.title, rb);
    var pb = ph(t, it.t0 + 0.06, land - it.t0 - 0.08);
    if (pb > 0) {
      var eb = eTrace(pb);
      ring(cx, cy, rb, gA, eb);
      glowStroke(mix(pal.sc, pal.hot, fl), 0.8 + 0.2 * fl, 1.2, 0.7 + fl);
      if (eb < 1) { head(R1x, R1y, 16, 0.95); head(R2x, R2y, 16, 0.95); }
      g.setLineDash([5, 4]);
      ring(cx, cy, it.r2 * z, gA, eb);
      g.strokeStyle = rgba(pal.sc, 0.42);
      g.stroke();
      g.setLineDash([]);
      // Four gates where data crosses it.
      var gw = (it.gate.w * z) / 2, gh = (it.gate.h * z) / 2;
      for (i = 0; i < 4; i++) {
        var ag = M.PI / 4 + (i * M.PI) / 2;
        if (M.abs(fromTop(ag)) > eb * M.PI) continue;
        var ux = M.cos(ag), uy = M.sin(ag), gx = cx + ux * rb, gy = cy + uy * rb;
        g.beginPath();
        g.moveTo(gx + ux * gh - uy * gw, gy + uy * gh + ux * gw);
        g.lineTo(gx + ux * gh + uy * gw, gy + uy * gh - ux * gw);
        g.lineTo(gx - ux * gh + uy * gw, gy - uy * gh - ux * gw);
        g.lineTo(gx - ux * gh - uy * gw, gy - uy * gh + ux * gw);
        g.closePath();
        g.fillStyle = rgba(pal.box, 1);
        g.fill();
        glowStroke(pal.sc, 1, 1.1, 0.8);
      }
    }
    title(it.title, cx, cy - rb, t, land);
    // Callouts: a leader from the boundary, then a shelf under the words.
    for (i = 0; i < it.tags.length; i++) {
      var tg = it.tags[i], pt = ph(t, land + i * 0.08, 0.2);
      if (pt <= 0) continue;
      var tx = KX(tg.to[0], k), ty = KY(tg.to[1], k);
      if (tg.at) {
        var ax = KX(tg.at[0], k), ay = KY(tg.at[1], k), tw = textW("small", tg.l) + 6;
        var pl = [ax, ay, tx, ty, tg.al === 2 ? tx - tw : tx + tw, ty];
        part(pl, plen(pl) * eTrace(pt));
        g.strokeStyle = rgba(pal.sc, 0.62 * TA);
        g.lineWidth = 1;
        g.stroke();
        if (pt < 1) head(HX, HY, 9, 0.8 * TA);
        text(tg.l, tg.al === 2 ? tx - 3 : tx + 3, ty - 7, "small", 0.92 * TA, 0, tg.al, typed(t, land + 0.1 + i * 0.08, 120));
      } else {
        text(tg.l, tx, ty, "small", 0.85 * TA, 0, tg.al, typed(t, land + 0.02 + i * 0.08, 120));
      }
    }
  }

  // 03 PRODUCT: the platform, traced both ways from its title, with its
  // inset panel, construction diagonals, and the products standing on it.
  function product(t: number) {
    var pr = S.sys.pro, k = 3;
    if (t < pr.t0) return;
    var land = pr.land, fl = landing(t, land), i: number;
    var pd = ph(t, pr.t0 + 0.02, 0.4);
    if (pd > 0) {
      g.setLineDash([4, 6]);
      for (i = 0; i < pr.diag.length; i++) {
        q = proj(pr.diag[i], k);
        part(q, plen(q) * eTrace(pd));
        g.strokeStyle = rgba(pal.sc, 0.2);
        g.stroke();
      }
      g.setLineDash([]);
    }
    var pb = ph(t, pr.t0, land - pr.t0 - 0.04), q: number[];
    if (pb > 0) {
      var eb = eTrace(pb);
      q = proj(pr.right, k);
      part(q, plen(q) * eb);
      var hx = HX, hy = HY;
      glowStroke(mix(pal.sc, pal.hot, fl), 0.72 + 0.28 * fl, 1.2, 0.5 + fl);
      q = proj(pr.left, k);
      part(q, plen(q) * eb);
      glowStroke(mix(pal.sc, pal.hot, fl), 0.72 + 0.28 * fl, 1.2, 0.5 + fl);
      if (eb < 1) { head(hx, hy, 16, 0.95); head(HX, HY, 16, 0.95); }
    }
    var pi = ph(t, land - 0.18, 0.3);
    if (pi > 0) {
      q = proj(pr.inset, k);
      part(q, plen(q) * eTrace(pi));
      g.strokeStyle = rgba(pal.sc, 0.22);
      g.stroke();
    }
    // The products.
    for (i = 0; i < pr.devs.length; i++) {
      var dv = pr.devs[i], pv = ph(t, dv.t0, dv.d);
      if (pv <= 0) continue;
      var x0 = KX(dv.a[0], k), y0 = KY(dv.a[1], k), x1 = KX(dv.b[0], k), y1 = KY(dv.b[1], k);
      var det = ph(t, dv.t0 + dv.d * 0.7, 0.2);
      if (det > 0) {
        q = proj(dv.out, k);
        g.beginPath();
        g.moveTo(q[0], q[1]);
        for (var j = 2; j < q.length; j += 2) g.lineTo(q[j], q[j + 1]);
        g.fillStyle = rgba(pal.box, 0.9 * det);
        g.fill();
      }
      q = proj(dv.out, k);
      part(q, plen(q) * eTrace(pv));
      var dhx = HX, dhy = HY;
      glowStroke(pal.sc, 0.9, 1.1, 0.7);
      if (pv < 1) head(dhx, dhy, 13, 0.9);
      if (det > 0) {
        g.globalAlpha = det;
        if (dv.glass) {
          q = proj(dv.glass, k);
          part(q, 1e9);
          g.strokeStyle = rgba(pal.sc, 0.3);
          g.stroke();
          q = proj(dv.island, k);
          part(q, 1e9);
          g.fillStyle = rgba(pal.sc, 0.5);
          g.fill();
          q = proj(dv.bar, k);
          part(q, 1e9);
          g.strokeStyle = rgba(pal.sc, 0.55);
          g.lineWidth = 1.4;
          g.stroke();
          g.lineWidth = 1;
        } else {
          q = proj(dv.bar, k);
          part(q, 1e9);
          g.strokeStyle = rgba(pal.sc, 0.5);
          g.stroke();
          q = proj(dv.url, k);
          part(q, 1e9);
          g.strokeStyle = rgba(pal.sc, 0.4);
          g.stroke();
          g.beginPath();
          for (j = 0; j < dv.dots.length; j++) {
            var ddx = KX(dv.dots[j][0], k), ddy = KY(dv.dots[j][1], k), dr = M.max(1, dv.dr * PZ[k]);
            g.moveTo(ddx + dr, ddy);
            g.arc(ddx, ddy, dr, 0, M.PI * 2);
          }
          g.fillStyle = rgba(pal.sc, 0.7);
          g.fill();
        }
        g.globalAlpha = 1;
      }
      // A hover target for the pointer, in screen space.
      dv.sx0 = x0; dv.sy0 = y0; dv.sx1 = x1; dv.sy1 = y1;
    }
    title(pr.title, PX[k], KY(pr.top, k), t, land);
    for (i = 0; i < pr.tags.length; i++) {
      var tg = pr.tags[i];
      text(tg.l, KX(tg.to[0], k), KY(tg.to[1], k), "small", 0.85 * TA, 0, tg.al, typed(t, land + 0.02 + i * 0.07, 120));
    }
  }

  // The far ring and the exits: the system carries on past the frame.
  function farRing(t: number) {
    var sys = S.sys, i: number, p: number, q: number[];
    for (i = 0; i < sys.exits.length; i++) {
      var ex = sys.exits[i];
      p = ph(t, ex.t0, ex.d);
      if (p <= 0) continue;
      q = proj(ex.q, ex.qk);
      part(q, plen(q) * eTrace(p));
      g.strokeStyle = rgba(pal.sc, 0.42);
      g.stroke();
      if (p < 1) head(HX, HY, 11, 0.6);
    }
    for (i = 0; i < sys.rl.length; i++) {
      var rl = sys.rl[i];
      p = ph(t, rl.t0, rl.d);
      if (p <= 0) continue;
      q = proj(rl.q, rl.qk);
      part(q, plen(q) * eTrace(p));
      g.strokeStyle = rgba(pal.sc, 0.45);
      g.stroke();
      if (p < 1) head(HX, HY, 9, 0.7);
    }
    for (i = 0; i < sys.rb.length; i++) {
      var rb = sys.rb[i];
      p = ph(t, rb.t0, rb.d);
      if (p <= 0) continue;
      var rx0 = KX(rb.a[0], 4), ry0 = KY(rb.a[1], 4), rx1 = KX(rb.b[0], 4), ry1 = KY(rb.b[1], 4);
      var er = eTrace(p) * (rx1 - rx0 + (ry1 - ry0));
      if (p >= 1) {
        g.fillStyle = rgba(pal.box, 0.9);
        g.fillRect(rx0, ry0, rx1 - rx0, ry1 - ry0);
      }
      part([rx0, ry0, rx1, ry0, rx1, ry1], er);
      var b1x = HX, b1y = HY;
      g.strokeStyle = rgba(pal.sc, 0.58);
      g.stroke();
      part([rx0, ry0, rx0, ry1, rx1, ry1], er);
      g.stroke();
      if (p < 1) { head(b1x, b1y, 10, 0.7); head(HX, HY, 10, 0.7); }
    }
  }

  // THE SLATE. The drawing's title block, set on the line the ignition drew:
  // that line turns hot across the block and becomes its divider, the frame
  // rises off it and drops below it, the title is plotted letter by letter,
  // the cells divide and fill. It holds; then, as the sheet's construction
  // sweeps in, it shuts back onto its line like a shutter, top and bottom
  // together, the line flashes as it closes and cools into the sheet.
  function slate(t: number) {
    var sl = T.sl;
    if (t < sl[0] || t >= sl[3]) return;
    var u = t - sl[0];
    var L = S.lay.slate, sd = cfg.slate;
    var w = M.min(L.w, W - 32), th = L.th, rh = L.rh, nr = L.rows.length;
    // Centred on the screen (and leaning with the drawing), its title row
    // standing on the ignition's line. Not on the crossing: a phone's camera
    // sets off for the N while the block is still shutting.
    var mx = M.round(W / 2 + S.lx), ym = M.round(Y(S.ny)) + 0.5;
    var x0 = mx - M.round(w / 2) + 0.5, x1 = x0 + w, hw = w / 2;
    var Y0 = ym - th, Y1 = ym + rh * nr;
    // How far the shutter has closed, and where its edges are.
    var k = ePush(ph(t, sl[1], sl[2] - sl[1])), op = 1 - k;
    var y0 = ym - th * op, y1 = ym + rh * nr * op;
    var i: number;
    if (t < sl[2]) {
      // Everything inside the block is cut by its closing edges.
      g.save();
      g.beginPath();
      g.rect(x0 - 2, y0, w + 4, y1 - y0);
      g.clip();
      // The ground under it, so the sheet's lines pass behind the block.
      var fill = ph(u, 0.08, 0.2);
      if (fill > 0) {
        g.fillStyle = rgba(pal.box, 0.84 * fill);
        g.fillRect(x0, Y0, w, Y1 - Y0);
      }
      // The title, plotted a letter at a time; the newest letter is hot.
      var full = sd.title, cnt = M.min(full.length, M.floor(typed(u, 0.14, 40)));
      if (cnt > 0 && atm) {
        var adv = atm.slate.adv / R, tx0 = mx - textW("slate", full) / 2, tyT = Y0 + th / 2 + 1;
        text(full.slice(0, cnt), tx0, tyT, "slate", 1, 0.55 * (1 - ph(u, 0.6, 0.6)), 0);
        var since = u - 0.14 - (cnt - 1) / 40;
        if (since < 0.1 && full.charAt(cnt - 1) !== " ") {
          text(full.charAt(cnt - 1), tx0 + (cnt - 1) * adv, tyT, "slate", 1, 1, 0);
          head(tx0 + (cnt - 0.6) * adv, tyT, 26, 1 - since / 0.1);
        }
      }
      // The cells divide and fill while the title is still being plotted,
      // so the whole block is up by ~1.5 s and holds, complete, for most of
      // half a second before it shuts.
      var ci = 0;
      for (var r = 0; r < nr; r++) {
        var row = L.rows[r], cx = x0, ry = ym + rh * r;
        var sc = w / row.reduce(function (a: number, b: number) { return a + b; }, 0);
        if (r > 0) {
          var er = eTrace(ph(u, 0.27 + r * 0.05, 0.2));
          if (er > 0) {
            g.beginPath();
            g.moveTo(x0, ry); g.lineTo(x0 + w * er, ry);
            g.strokeStyle = rgba(pal.sc, 0.7);
            g.stroke();
          }
        }
        for (var j = 0; j < row.length; j++, ci++) {
          var cwid = row[j] * sc;
          var pc = ph(u, 0.26 + ci * 0.04, 0.14);
          if (j > 0 && pc > 0) {
            g.beginPath();
            g.moveTo(cx, ry); g.lineTo(cx, ry + rh * eTrace(pc));
            g.strokeStyle = rgba(pal.sc, 0.7);
            g.stroke();
          }
          var cell = sd.cells[ci];
          if (cell) {
            text(cell[0], cx + 12, ry + rh * 0.33, "small", 0.62, 0, 0, typed(u, 0.28 + ci * 0.035, 110));
            text(cell[1], cx + 12, ry + rh * 0.67, "hud", 1, 1 - ph(u, 0.46 + ci * 0.035, 0.4), 0, typed(u, 0.31 + ci * 0.035, 150));
          }
          cx += cwid;
        }
      }
      g.restore();
      // The frame. The sides rise off the line and drop below it, the top
      // rule runs in over the title and the bottom rule closes the cells;
      // as the shutter closes they ride its edges, lit by the motion.
      var es = M.min(eTrace(ph(u, 0.12, 0.2)), op);
      if (es > 0) {
        g.beginPath();
        g.moveTo(x0, ym - th * es); g.lineTo(x0, ym + (Y1 - ym) * es);
        g.moveTo(x1, ym - th * es); g.lineTo(x1, ym + (Y1 - ym) * es);
        glowStroke(pal.sc, 0.95, 1.2, 0.9);
      }
      var et = eTrace(ph(u, 0.24, 0.22));
      if (et > 0) {
        g.beginPath();
        g.moveTo(x0, y0); g.lineTo(x0 + hw * et, y0);
        g.moveTo(x1, y0); g.lineTo(x1 - hw * et, y0);
        g.moveTo(x0, y1); g.lineTo(x0 + hw * et, y1);
        g.moveTo(x1, y1); g.lineTo(x1 - hw * et, y1);
        glowStroke(mix(pal.sc, pal.hot, k), 0.95, 1.2, 0.9 + k);
        if (et < 1) {
          head(x0 + hw * et, y0, 14, 1); head(x1 - hw * et, y0, 14, 1);
          head(x0 + hw * et, y1, 14, 1); head(x1 - hw * et, y1, 14, 1);
        }
      }
      // Registration brackets close on the block (the cursor's target box),
      // and close with it.
      var rg0 = oX(ph(u, 0.3, 0.3)), rg = rg0 * sm(0, 0.7, op);
      if (rg > 0.01) {
        var m = 12 + 18 * (1 - rg0);
        brackets(x0 - m, y0 - m, x1 + m, y1 + m, 11);
        g.strokeStyle = rgba(pal.hot, 0.8 * rg);
        g.lineWidth = 1.2;
        g.stroke();
        g.lineWidth = 1;
      }
    }
    // The line. It turns hot across the block, out from the crossing, and
    // cools to the drawing's colour; it heats again as the shutter closes on
    // it, flashes as it shuts, and cools into the sheet's own line.
    var e0 = eTrace(ph(u, 0, 0.24)), fl = landing(t, sl[2]);
    var la = 0.95 * (1 - ph(t, sl[2] + 0.06, sl[3] - sl[2] - 0.06));
    if (la > 0.004) {
      g.beginPath();
      g.moveTo(mx - hw * e0, ym);
      g.lineTo(mx + hw * e0, ym);
      var heat = M.max(k * k * 0.7, fl);
      glowStroke(mix(mix(pal.hot, pal.sc, ph(u, 0.3, 0.5)), pal.hot, heat), la, 1.3, 1 + heat);
      if (e0 < 1) { head(mx - hw * e0, ym, 22, 1); head(mx + hw * e0, ym, 22, 1); }
    }
    // The shutter's flash: a white point where it shuts, run out along the
    // line as an anamorphic streak, the ignition's own signature.
    if (fl > 0.02) {
      var sr = M.max(hw * 1.5, W * 0.42);
      g.globalCompositeOperation = "lighter";
      g.save();
      g.translate(mx, ym);
      g.scale(1, 0.014);
      var sgr = g.createRadialGradient(0, 0, 0, 0, 0, sr);
      sgr.addColorStop(0, rgba([255, 255, 255], 0.75 * fl));
      sgr.addColorStop(0.18, rgba(pal.hot, 0.32 * fl));
      sgr.addColorStop(1, rgba(pal.sc, 0));
      g.fillStyle = sgr;
      g.fillRect(-sr, -sr, sr * 2, sr * 2);
      g.restore();
      for (i = 0; i < 2; i++) head(mx + (i ? 1 : -1) * hw * 0.04, ym, 30, fl);
      g.globalCompositeOperation = "source-over";
    }
  }

  // SELECT. As the drawing holds, brackets leave the core frame and snap
  // onto the mark itself with its size beneath, the way the site's cursor
  // snaps to a target and measures it. The readout is live: it counts up as
  // the camera pushes in. Then the camera goes for it.
  function select(t: number) {
    var p = ph(t, T.sel, 0.26);
    if (p <= 0) return;
    var out = 1 - ph(t, T.hit - 0.4, 0.2);
    if (out <= 0) return;
    var c = S.sys.core, e = oX(p), m = 7;
    var mx0 = X(0), my0 = Y(0), mx1 = X(S.mw), my1 = Y(S.mh);
    var x0 = lerp(X(c.a[0]), mx0 - m, e), y0 = lerp(Y(c.a[1]), my0 - m, e);
    var x1 = lerp(X(c.b[0]), mx1 + m, e), y1 = lerp(Y(c.b[1]), my1 + m, e);
    brackets(x0, y0, x1, y1, 9 + 5 * (1 - e));
    glowStroke(pal.hot, 0.95 * out, 1.5, 1);
    var dimTxt = M.round(mx1 - mx0) + " × " + M.round(my1 - my0);
    text(dimTxt, x0, y1 + 13, "small", out, 1 - ph(t, T.sel + 0.2, 0.3), 0, typed(t, T.sel + 0.08, 80));
  }

  // A mouse over a product during the hold gets the cursor's treatment: a
  // lit outline, brackets, and its size.
  function hover(t: number) {
    if (!hasPtr || S.lite) return;
    var on = ph(t, T.L[2][1], 0.12) * (1 - ph(t, T.push0, 0.12));
    if (on <= 0) return;
    var ds = S.sys.pro.devs;
    for (var i = 0; i < ds.length; i++) {
      var d = ds[i];
      if (d.sx0 == null) continue;
      var x0 = d.sx0, y0 = d.sy0, x1 = d.sx1, y1 = d.sy1;
      if (pmx < x0 - 6 || pmx > x1 + 6 || pmy < y0 - 6 || pmy > y1 + 6) continue;
      brackets(x0 - 6, y0 - 6, x1 + 6, y1 + 6, 8);
      g.strokeStyle = rgba(pal.hot, 0.9 * on);
      g.lineWidth = 1.5;
      g.stroke();
      g.lineWidth = 1;
      text(M.round(x1 - x0) + " × " + M.round(y1 - y0), x0 - 6, y1 + 17, "small", on, 0.6, 0);
      break;
    }
  }

  // ── the leader and the letterbox ────────────────────────────────────────
  // The bars' height now: they close in at the start and open back out for
  // the dive, gone before the aperture so the match cut is full-frame.
  function barAt(t: number) {
    if (t >= T.bo[1]) return 0;
    if (t >= T.bo[0]) return S.bar * (1 - ePush(ph(t, T.bo[0], T.bo[1] - T.bo[0])));
    return S.bar * eBars(ph(t, T.lb[0], T.lb[1] - T.lb[0]));
  }
  // A registration mark at each corner of the picture.
  function regMark(x: number, y: number, p: number) {
    var s = lerp(2.4, 1, oX(p));
    g.beginPath();
    g.arc(x, y, 6 * s, 0, M.PI * 2);
    g.moveTo(x - 11 * s, y); g.lineTo(x + 11 * s, y);
    g.moveTo(x, y - 11 * s); g.lineTo(x, y + 11 * s);
    glowStroke(p < 1 ? pal.hot : pal.sc, M.min(1, p * 3) * 0.85, 1, 1 - p);
  }
  function bars(t: number) {
    var b = barAt(t);
    var out = 1 - ph(t, T.bo[0], 0.24);
    var lite = S.lite;
    // The registration marks sit in the picture's corners, inside the bars.
    // On a phone the platform reaches those corners, so they go as it draws.
    var pr = ph(t, T.reg, 0.32), m = lite ? 18 : 26;
    var ro = out * (S.port ? 1 - ph(t, T.L[2][0], 0.3) : 1);
    if (pr > 0 && ro > 0) {
      g.globalAlpha = ro;
      regMark(m, b + m, pr);
      regMark(W - m, b + m, ph(t, T.reg + 0.04, 0.32));
      regMark(m, H - b - m, ph(t, T.reg + 0.08, 0.32));
      regMark(W - m, H - b - m, ph(t, T.reg + 0.12, 0.32));
      g.globalAlpha = 1;
    }
    if (b < 0.5) return;
    // The bars: a shade deeper than the sheet before the light comes on.
    g.fillStyle = rgba(mix(pal.bg0, [0, 0, 0], 0.55), 1);
    g.fillRect(0, 0, W, b);
    g.fillRect(0, H - b, W, b);
    // The gate. While the bars travel their edges are lit, hot at speed,
    // with a little light spilling into the picture off each one; at rest
    // they are the sheet's border.
    var heat = cl(M.abs(b - barAt(t - 1 / 60)) / (S.bar * 0.04));
    if (heat > 0.02) {
      var sp = 34 * heat, sg = g.createLinearGradient(0, b, 0, b + sp);
      sg.addColorStop(0, rgba(pal.sc, 0.16 * heat));
      sg.addColorStop(1, rgba(pal.sc, 0));
      g.globalCompositeOperation = "lighter";
      g.fillStyle = sg;
      g.fillRect(0, b, W, sp);
      sg = g.createLinearGradient(0, H - b, 0, H - b - sp);
      sg.addColorStop(0, rgba(pal.sc, 0.16 * heat));
      sg.addColorStop(1, rgba(pal.sc, 0));
      g.fillStyle = sg;
      g.fillRect(0, H - b - sp, W, sp);
      g.globalCompositeOperation = "source-over";
    }
    g.beginPath();
    g.moveTo(0, b - 0.5); g.lineTo(W, b - 0.5);
    g.moveTo(0, H - b + 0.5); g.lineTo(W, H - b + 0.5);
    glowStroke(mix(pal.sc, pal.hot, heat), 0.3 + 0.65 * heat, 1, heat);
    g.lineWidth = 1;
    // The zone ruler along the top border: zones numbered like a drawing
    // sheet's, minor ticks between, drawn in left to right.
    var nz = lite ? 4 : 8, sub = 6, ru = eTrace(ph(t, T.ru[0], T.ru[1] - T.ru[0]));
    var reach = ru * W;
    g.beginPath();
    for (var i = 0; i <= nz * sub; i++) {
      var x = M.round((i / (nz * sub)) * W) + 0.5;
      if (x > reach) break;
      var major = i % sub === 0, tl = major ? 7 : 3;
      g.moveTo(x, b - 0.5); g.lineTo(x, b - 0.5 - tl);
    }
    g.strokeStyle = rgba(pal.sc, 0.42 * out);
    g.stroke();
    if (!lite) {
      for (i = 0; i < nz; i++) {
        var zx = ((i + 0.5) / nz) * W;
        if (zx > reach) break;
        text(String(i + 1), zx, b - 10, "small", 0.38 * out, 0, 1);
      }
    }
    // The playhead registers the film's progress along the ruler, a frame
    // at a time.
    var fr = M.floor(t * T.fps), tot = M.round(T.dive1 * T.fps);
    var phx = M.round((M.min(fr, tot) / tot) * W) + 0.5;
    if (phx <= reach + 1) {
      g.beginPath();
      g.moveTo(phx, b - 0.5); g.lineTo(phx, b - 12);
      g.strokeStyle = rgba(pal.hot, 0.85 * out);
      g.lineWidth = 1.5;
      g.stroke();
      g.lineWidth = 1;
      g.beginPath();
      g.moveTo(phx - 3.5, b - 15); g.lineTo(phx + 3.5, b - 15); g.lineTo(phx, b - 11);
      g.closePath();
      g.fillStyle = rgba(pal.hot, 0.85 * out);
      g.fill();
    }
    // The margin's text, centred where the bars close, so it does not ride
    // them in; it waits until the bar has covered its line.
    var la = ph(t, T.lab, 0.2) * out;
    if (la <= 0.004 || b < S.bar * 0.62) return;
    var ty = S.bar / 2, by = H - S.bar / 2, lx = lite ? 16 : 28;
    var h = cfg.hud, cps = 70;
    text(lite ? h.tlS : h.tl, lx, ty, "hud", la * 0.85, 0, 0, typed(t, T.lab, cps));
    if (!lite) text(h.tr[0] + scale() + h.tr[1], W - lx, ty, "hud", la * 0.85, 0, 2, typed(t, T.lab + 0.1, cps));
    var cnt = "000" + fr, tt = "000" + tot;
    text(h.fr + cnt.slice(-4) + " / " + tt.slice(-4), lx, by, "hud", la * 0.7, 0, 0, typed(t, T.lab + 0.06, cps));
    // The layers as they land, named in the bottom bar.
    if (!lite) {
      var parts = h.cap, sep = h.capSep, full = parts.join(sep);
      var fw = textW("cap", full), cx0 = W / 2 - fw / 2, adv = fw / M.max(1, full.length);
      var at = 0;
      for (i = 0; i < parts.length; i++) {
        var lt = T.L[i][1];
        var s = (i ? sep : "") + parts[i];
        var pa = ph(t, lt - 0.04, 0.1);
        if (pa > 0) text(s, cx0 + at * adv, by, "cap", out, 1 - ph(t, lt + 0.1, 0.5), 0, typed(t, lt - 0.04, 90));
        at += s.length;
      }
    }
  }
  // The live readout measures the drawing against the sheet it is drawn on,
  // so the camera's slow push while the mark is drafted still reads 1:1.
  var curT = 0;
  function scale() {
    var r = cz / (S.Z0 * closeUp(curT) * slowPush(M.min(curT, T.pull0)));
    if (M.abs(r - 1) < 0.005) return "1:1";
    return r > 1 ? r.toFixed(2) + ":1" : "1:" + (1 / r).toFixed(2);
  }

  // ── loop ─────────────────────────────────────────────────────────────────
  var raf = typeof requestAnimationFrame === "function"
    ? function (f: () => void) { requestAnimationFrame(f); }
    : function (f: () => void) { setTimeout(f, 16); };
  function now() { return performance.timeOrigin + performance.now(); }
  // Opt-in frame timing (/?costats in development), for measuring the film's
  // own pacing: pairs of [ms since the first frame, ms spent drawing it], so
  // a long gap can be told apart from a slow frame. Measured from the first
  // frame on the wall clock, so a pause in the opening (below) still shows.
  var ST: number[] | null = null;
  var KEEP = false;
  var A00 = 0, LASTN = 0, SLIP = 0;
  function loop() {
    if (!run) return;
    var nw = now();
    // The film starts on its first drawn frame, however long the worker took
    // to spin up, so nobody misses the ignition. The boot script re-stamps
    // the shared clock from the `alive` message.
    if (first && FZ < 0 && !KEEP) A0 = nw;
    if (first) A00 = nw;
    // An elastic opening. The page's own start-up can hold the compositor
    // for a moment (the GPU process creating the hero's WebGL context, say),
    // and a film that kept time through it would skip its ignition. Until
    // the pull-back a frame that arrives that late pauses the film instead:
    // its clock moves back by the time lost, up to T.slip[1] s in all, and
    // the boot script re-times the exit (and the hero) from the new start.
    // Later, a late frame skips ahead as before.
    if (!first && FZ < 0) {
      var gap = nw - LASTN;
      if (gap > 60 && (LASTN - A0) / 1000 < T.slip[0] && SLIP < T.slip[1] * 1000) {
        var lost = M.min(gap - 1000 / 60, T.slip[1] * 1000 - SLIP);
        A0 += lost;
        SLIP += lost;
        send({ k: "slip", t0: A0 });
      }
    }
    LASTN = nw;
    var t = FZ >= 0 ? FZ : (nw - A0) / 1000;
    var d0 = performance.now();
    try {
      frame(t);
    } catch (err) {
      run = false;
      send({ k: "fail", e: String(err) });
      return;
    }
    if (ST) ST.push(nw - A00, performance.now() - d0);
    if (first) { first = false; send({ k: "alive", t0: A0 }); }
    if (t < T.end || FZ >= 0) raf(loop);
    else if (ST) send({ k: "stats", f: ST, slip: SLIP });
  }

  return {
    init: function (m: any) {
      cv = m.canvas; cfg = m.cfg; pal = m.pal; A0 = m.t0; FZ = m.freeze; KEEP = !!m.keep;
      if (m.stats) ST = [];
      T = cfg.tm;
      if (m.send) send = m.send;
      else send = function (x: any) { (globalThis as any).postMessage(x); };
      // Alpha, because at the aperture the film opens onto the page under it.
      // Every frame still paints its own opaque ground first.
      g = cv.getContext("2d", { alpha: true });
      if (!g) { send({ k: "fail", e: "no 2d" }); return; }
      this.size(m);
      run = true;
      raf(loop);
    },
    size: function (m: any) {
      W = m.w; H = m.h; R = m.dpr; VW = m.vw || m.w;
      cv.width = M.round(W * R);
      cv.height = M.round(H * R);
      setup();
    },
    atlas: function (m: any) { atl = m.img; atm = m.meta; },
    ptr: function (m: any) {
      hasPtr = true;
      pmx = m.x; pmy = m.y;
      ptx = cl(m.x / M.max(1, W)) * 2 - 1;
      pty = cl(m.y / M.max(1, H)) * 2 - 1;
    },
    stop: function () { run = false; },
  };
}
