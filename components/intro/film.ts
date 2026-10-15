/* eslint-disable @typescript-eslint/no-explicit-any */

/**
 * The cold open film: a luminous blueprint drawn on a full-screen canvas.
 *
 *   0.00  IGNITION   a line streaks across, a vertical crosses it, a crosshair blooms
 *   0.20  THE SHEET  construction lines sweep in at the mark's real angles, the
 *                    grid lights up from the crossing, the corners register
 *   0.60  THE MARK   plotter heads trace the NIXE skeleton at ~86vw (on a phone
 *                    the camera starts close and follows the pen), dimensions
 *                    snap in
 *   1.48  INK        each letter thickens to its ink weight, a bloom at the X node
 *   1.86  PULL-BACK  the camera pulls back ~8.6x: the mark is the core of a
 *                    system drawing that draws itself outward on separate depth
 *                    planes, inside a ring of more system the frame crops
 *   2.30  SELECT     brackets snap from the core frame onto the mark and measure
 *                    it, the way the site's cursor measures a target
 *   2.56  PUSH       the camera rushes back to the mark and the planes tear apart
 *   2.94  APERTURE   the mark sits at the aperture's framing (lib/intro.ts
 *                    introXFrame); the X ignites and its ink becomes a window
 *                    onto the live page, where the hero's own X is waiting
 *   3.03  PUNCH      the camera punches ~28x through the X node; the window's
 *                    lit edges sweep out past the frame until only the page is left
 *   3.28  HANDOVER   the canvas is transparent; the overlay goes
 *
 * SELF-CONTAINED. markup.ts serialises this function with toString() into an
 * inline <script> (so the film starts during HTML parse, not at hydration) and
 * boot.ts may hand the same source to a Web Worker that draws on an
 * OffscreenCanvas, where hydration and the 3D hero's start-up cannot stall it.
 * It must not reference anything outside its own body, and it must run in
 * both a window and a worker: no DOM, no document.
 *
 * Everything is a function of the film clock, so a late frame skips ahead
 * rather than slowing the film down. Vectors are redrawn every frame at the
 * current camera scale, so lines stay one device pixel wide at any zoom.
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
  var ePull = bez(0.55, 0, 0.08, 1);
  var ePush = bez(0.6, 0, 0.2, 1);
  var eFocus = bez(0.45, 0, 0.2, 1);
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

  // ── camera ───────────────────────────────────────────────────────────────
  // World units are mark units (the mark is 345 × 100). The near plane maps
  // world x to ox + x · cz. Everything is anchored at the X node.
  //
  // Depth. The system sits on planes behind the mark: plane k zooms as
  // cz^KP[k] about the node, and all planes agree at Ze, the end of the
  // pull-back, so the finished drawing is flat and every move opens real
  // parallax. The grid is a farther sheet still, anchored at the first frame.
  // The pointer leans each plane by PG[k] of the near plane's lean.
  var KP = [1, 0.82, 0.72, 0.6];
  var PG = [1, 0.6, 0.45, 0.3];
  var cz = 1, ox = 0, oy = 0;
  var PZ = [1, 1, 1, 1], PX = [0, 0, 0, 0], PY = [0, 0, 0, 0];
  var bz = 1, bx0 = 0, by0 = 0;
  var pnx = 0, pny = 0, ptx = 0, pty = 0, pmx = -1e4, pmy = -1e4, lastT = -1, hasPtr = false;
  function X(x: number) { return ox + x * cz; }
  function Y(y: number) { return oy + y * cz; }
  function BX(x: number) { return bx0 + x * bz; }
  function BY(y: number) { return by0 + y * bz; }
  function KX(x: number, k: number) { return PX[k] + (x - S.nx) * PZ[k]; }
  function KY(y: number, k: number) { return PY[k] + (y - S.ny) * PZ[k]; }

  // Phones: the camera starts close and follows the pen, then steps back to
  // frame the whole mark for the ink.
  function closeUp(t: number) { return S.port ? lerp(S.cu, 1, eFocus(ph(t, 1.2, 0.28))) : 1; }
  // The mark x placed at the centre of the screen while it is drafted.
  function focusX(t: number) {
    if (!S.port) return S.mw / 2;
    var f = lerp(S.nx, 41, eFocus(ph(t, 0.42, 0.3)));
    f = lerp(f, 311.5, eFocus(ph(t, 0.68, 0.56)));
    return lerp(f, S.mw / 2, eFocus(ph(t, 1.2, 0.28)));
  }
  function zoomAt(t: number) {
    var push = S.Z0 * (1 + 0.035 * sm(0, T.pull0, t)) * closeUp(t);
    if (t < T.pull0) return push;
    if (t < T.pull1) return push * M.pow(S.Ze / push, ePull(ph(t, T.pull0, T.pull1 - T.pull0)));
    if (t < T.hit) return S.Ze * M.pow(S.Zid / S.Ze, ePush(ph(t, T.pull1, T.hit - T.pull1)));
    if (t < T.punch0) return S.Zid;
    return S.Zid * M.pow(S.Zend / S.Zid, ePunch(ph(t, T.punch0, T.dive1 - T.punch0)));
  }
  function camera(t: number) {
    var z = zoomAt(t), nxs: number;
    if (t < T.hit) {
      // Mark centred while drafted, node centred for the system, mark centred
      // again for the aperture (which puts the node at S.xid exactly).
      var f = focusX(M.min(t, T.pull0));
      if (t >= T.pull0) {
        f = lerp(f, S.nx, eFocus(ph(t, T.pull0 + 0.04, 0.62)));
        if (t >= T.pull1) f = lerp(f, S.mw / 2, ePush(ph(t, T.pull1, T.hit - T.pull1)));
      }
      nxs = W / 2 + (S.nx - f) * z;
    } else nxs = S.xid;
    // The drawing leans away from the pointer, and is square to the screen
    // again by the aperture, so the X opens exactly where the hero's X is.
    var gain = S.lite ? 0 : 1 - sm(T.pull1, T.hit - 0.08, t);
    var px = -pnx * 40 * gain, py = -pny * 26 * gain;
    cz = z;
    ox = nxs + px - S.nx * z;
    oy = S.cy + py - S.ny * z;
    var lz = M.log(z / S.Ze);
    for (var i = 0; i < 4; i++) {
      PZ[i] = i ? S.Ze * M.exp(KP[i] * lz) : z;
      PX[i] = nxs + px * PG[i];
      PY[i] = S.cy + py * PG[i];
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
    S = { mw: mw, mh: mh, nx: cfg.node[0], ny: cfg.node[1], port: port, lay: lay, lite: W < 700 };
    S.cy = H / 2;
    // The mark at ~86vw, unless that would make it taller than 42% of the screen.
    S.Z0 = M.min((0.86 * W) / mw, (0.42 * H) / mh);
    S.cu = port ? 1.5 : 1;
    S.lag = port ? 0.6 : 1;
    // The layout's scale: the reference fit, or (for another aspect) as large
    // as the drawing's own extents allow, up to the design scale.
    var s = M.max(M.min(W / lay.ref[0], H / lay.ref[1]),
      M.min(1, W / 2 / (lay.fit[0] * lay.endK), H / 2 / (lay.fit[1] * lay.endK)));
    S.Ze = ((lay.markW * s) / mw) * lay.endK;
    S.U = mw / lay.markW;
    S.hd = M.hypot(W, H) / 2;
    S.fs = lay.fs;
    // The aperture: the mark centred at min(64vw, 900px) (lib/intro.ts introXFrame).
    var cw = M.min(cfg.xf[0] * (VW || W), cfg.xf[1]);
    S.Zid = cw / mw;
    S.xid = W / 2 + (S.nx - mw / 2) * S.Zid;
    xOutline();
    // Each horizontal bar that starts on a stem's ink edge (the E's) knows
    // that stem, so inkPath() can keep the bar inside it while both grow.
    cfg.ink.forEach(function (s: any) {
      if (s.q.length !== 4 || s.q[1] !== s.q[3]) return;
      cfg.ink.forEach(function (st: any, k: number) {
        if (st.l === s.l && st.q.length === 4 && st.q[0] === st.q[2] && M.abs(st.q[0] - st.w / 2 - s.q[0]) < 0.01) s.st = k;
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

    // The wake buffers: the zoom blur is built at a fraction of the screen's
    // resolution (it is a blur), so it costs a handful of small draws.
    var q = W < 700 ? 3 : 4;
    S.bq = q;
    S.bw = M.max(4, M.ceil(W / q));
    S.bh = M.max(4, M.ceil(H / q));
    S.bA = mk(S.bw, S.bh); S.gA = S.bA.getContext("2d");
    S.bB = mk(S.bw, S.bh); S.gB = S.bB.getContext("2d");
    S.bC = mk(S.bw, S.bh); S.gC = S.bC.getContext("2d");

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
    function add(px: number, py: number, a: number, al: number, s: number, d: number, dir: number, k: number, keep: number) {
      L.push({ px: px, py: py, c: M.cos(a), s: M.sin(a), al: al, t0: s, d: d, dir: dir, k: k, keep: keep });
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
          al: f.al, t0: 0.26 + (f.dir > 0 ? u : 1 - u) * 0.44, d: 0.48, dir: f.dir, k: 4, keep: 0, sp: sp,
        });
      }
    });
    S.lines = L;
  }

  // The system drawing, converted from end px to mark units once. Each point
  // carries its plane.
  function buildSystem() {
    var lay = S.lay;
    var U = S.U;
    var nx = S.nx, ny = S.ny;
    var R0 = M.hypot(lay.ref[0], lay.ref[1]) / 2;
    function w(p: number[]) { return [nx + p[0] * U, ny + p[1] * U]; }
    function when(d: number) { return T.sys0 + T.sysS * M.pow(cl(d / R0), 0.85); }
    function dist(p: number[]) { return M.hypot(p[0], p[1]); }
    function flat(ps: number[][]) { var o: number[] = []; ps.forEach(function (p) { var q = w(p); o.push(q[0], q[1]); }); return o; }
    function plen(ps: number[][]) { var l = 0; for (var i = 1; i < ps.length; i++) l += M.hypot(ps[i][0] - ps[i - 1][0], ps[i][1] - ps[i - 1][1]); return l; }
    var cr = lay.zones[0].r;
    function inCore(p: number[]) { return p[0] >= cr[0] - 1 && p[0] <= cr[2] + 1 && p[1] >= cr[1] - 1 && p[1] <= cr[3] + 1; }

    var sys: any = { boxes: [], links: [], zones: [], notes: [], exits: [], rb: [], rz: [], rl: [] };
    var c = lay.core;
    sys.core = { r: [w([c[0], c[1]]), w([c[2], c[3]])], t0: T.sys0 - 0.04, d: 0.3 };

    lay.zones.forEach(function (z: any) {
      var r = z.r;
      var near = M.min(dist([r[0], 0]), dist([r[2], 0]), dist([0, r[1]]), dist([0, r[3]]));
      sys.zones.push({ a: w([r[0], r[1]]), b: w([r[2], r[3]]), l: z.l, k: z.k, t0: when(near) - 0.04, d: 0.24 + plen([[r[0], r[1]], [r[2], r[1]], [r[2], r[3]]]) / 6000 });
    });
    lay.boxes.forEach(function (b: any) {
      var x0 = b.c[0] - b.w / 2, y0 = b.c[1] - b.h / 2;
      var near = M.hypot(M.max(0, M.abs(b.c[0]) - b.w / 2), M.max(0, M.abs(b.c[1]) - b.h / 2));
      sys.boxes.push({ a: w([x0, y0]), b: w([x0 + b.w, y0 + b.h]), n: b.n, l: b.l, t0: when(near) + 0.05, d: 0.24 });
    });
    lay.links.forEach(function (k: any) {
      var p = k.p;
      // Drawn from whichever end is nearer the core; the arrow marks the flow.
      var rev = dist(p[p.length - 1]) < dist(p[0]);
      var q = rev ? p.slice().reverse() : p;
      var len = plen(p);
      var vert = p.every(function (pt: number[]) { return pt[0] === p[0][0]; });
      var all = q.every(inCore);
      sys.links.push({
        q: flat(q), qk: q.map(function (pt: number[]) { return inCore(pt) ? 0 : 1; }), lk: all ? 0 : 1,
        rev: rev, l: k.l, at: k.at ? w(k.at) : null, la: k.align != null ? k.align : vert ? 0 : 1,
        dash: !!k.dash, arrow: !!k.arrow, t0: when(dist(q[0])), d: 0.14 + len / 1500, len: len,
      });
    });
    lay.notes.forEach(function (n: any) {
      var t0 = when(n.p.length ? dist(n.p[0]) : dist(n.at));
      sys.notes.push({ q: n.p.length ? flat(n.p) : null, l: n.l, at: w(n.at), al: n.align, t0: t0 + 0.12, d: 0.16 });
    });
    lay.exits.forEach(function (e: number[][]) {
      sys.exits.push({ q: flat(e), qk: e.map(function (p, i) { return i && dist(p) > 640 ? 3 : 1; }), t0: when(dist(e[0])) + 0.06, d: 0.42 });
    });

    // The outer ring: beyond the perimeter, on the far plane, unlabelled, and
    // placed so the frame always crops it.
    var ring = lay.ring;
    function rwhen(d: number) { return T.ring0 + 0.24 * cl((d - 300) / 700); }
    ring.boxes.forEach(function (b: any) {
      var x0 = b.c[0] - b.w / 2, y0 = b.c[1] - b.h / 2;
      var near = M.hypot(M.max(0, M.abs(b.c[0]) - b.w / 2), M.max(0, M.abs(b.c[1]) - b.h / 2));
      sys.rb.push({ a: w([x0, y0]), b: w([x0 + b.w, y0 + b.h]), t0: rwhen(near) + 0.1, d: 0.22 });
    });
    ring.zones.forEach(function (r: number[]) {
      // Traced both ways from the corner nearest the core.
      var cs = [[r[0], r[1]], [r[2], r[1]], [r[2], r[3]], [r[0], r[3]]];
      var s0 = 0;
      for (var i = 1; i < 4; i++) if (dist(cs[i]) < dist(cs[s0])) s0 = i;
      var A = [cs[s0], cs[(s0 + 1) % 4], cs[(s0 + 2) % 4]];
      var B = [cs[s0], cs[(s0 + 3) % 4], cs[(s0 + 2) % 4]];
      sys.rz.push({ A: flat(A), B: flat(B), t0: rwhen(dist(cs[s0])), d: 0.34 });
    });
    ring.buses.forEach(function (b: any) {
      var t0 = rwhen(dist(b.p[0]));
      for (var j = 0; j < b.n; j++) {
        var o = (j - (b.n - 1) / 2) * b.gap;
        var pts = offsetPoly(b.p, o);
        sys.rl.push({ q: flat(pts), t0: t0 + j * 0.03, d: 0.2 + plen(pts) / 2600 });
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
  // page's own JetBrains Mono. key: hud | box | small. align 0 l, 1 c, 2 r.
  function text(str: string, x: number, y: number, key: string, a: number, hot: number, align: number, n?: number, rot?: number) {
    if (!atl || a <= 0.004) return;
    var m = atm[key];
    if (!m) return;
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
      g.globalAlpha = pass ? a * hot : a;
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
      g.globalAlpha = a * 0.9;
      g.fillStyle = rgba(pal.hot, 1);
      g.fillRect(M.round((x + x0 + cnt * adv) * R) / R, y - (m.fs * 0.36) / R, adv * 0.62, (m.fs * 0.72) / R);
    }
    if (rot) g.restore();
    g.globalAlpha = 1;
    g.globalCompositeOperation = "source-over";
  }
  function typed(t: number, t0: number, cps: number) { return t < t0 ? 0 : (t - t0) * cps; }

  // ── the frame ────────────────────────────────────────────────────────────
  function frame(t: number) {
    curT = t;
    pointer();
    camera(t);
    g.setTransform(R, 0, 0, R, 0, 0);
    g.lineCap = "butt";
    g.lineJoin = "miter";
    g.globalAlpha = 1;
    g.globalCompositeOperation = "source-over";

    if (t >= T.dive1) {
      // Through. The film is transparent: the page is all there is.
      g.clearRect(0, 0, W, H);
      return;
    }

    // Ground: near-black warming to the plate's navy as the light comes on.
    g.fillStyle = rgba(mix(pal.bg0, pal.bg, sm(0, 0.6, t)), 1);
    g.fillRect(0, 0, W, H);
    g.globalAlpha = 1 - 0.6 * ph(t, T.pull1, 0.4);
    g.drawImage(S.vig, 0, 0, W, H);
    g.globalAlpha = 1;

    grid(t);
    lines(t);
    ignition(t);
    system(t);
    // Focus. As the camera pushes back in to the mark, everything behind it
    // sinks toward the ground, so the aperture is the mark alone, lit. The
    // sheet's own plotter heads and packets go down with it.
    var fo = 0.68 * sm(T.pull1 + 0.1, T.hit - 0.05, t);
    if (fo > 0.005) {
      drawHeads();
      g.fillStyle = rgba(pal.bg, fo);
      g.fillRect(0, 0, W, H);
    }
    skeleton(t);
    dims(t);
    ink(t);
    drawHeads();
    select(t);
    hover(t);
    aperture(t);
    hud(t);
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
    var sw = ph(t, 0.34, 0.85), sweep: any = null;
    if (sw > 0 && sw < 1) {
      var sx = lerp(-0.25, 1.25, sw) * W, bw = W * 0.16;
      sweep = g.createLinearGradient(sx - bw, 0, sx + bw, 0);
      sweep.addColorStop(0, rgba(pal.hot, 0));
      sweep.addColorStop(0.5, rgba(pal.hot, 1));
      sweep.addColorStop(1, rgba(pal.hot, 0));
    }
    var lamp: any = null, la = 0;
    if (hasPtr && !S.lite) {
      la = ph(t, 0.3, 0.3) * (1 - ph(t, T.hit - 0.25, 0.2));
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
      { t0: T.h0, d: T.h1 - T.h0, x0: -60, y0: cy, x1: W + 60, y1: cy, ex: 1 },
      { t0: T.v0, d: T.v1 - T.v0, x0: cx, y0: -60, x1: cx, y1: H + 60, ex: 0 },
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
    // The crosshair at the crossing, and its flare.
    var b = ph(t, T.x0, 0.32);
    if (b <= 0) return;
    var fadeX = 1 - ph(t, T.ink0, 0.3);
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

  // The NIXE skeleton, traced by plotter heads.
  function skeleton(t: number) {
    var sk = cfg.sk;
    var inkIn = ph(t, T.ink0 + 0.1, 0.3);
    var pull = ph(t, T.pull0, 0.6);
    for (var i = 0; i < sk.length; i++) {
      var tm = T.sk[i];
      var p = ph(t, tm[0], tm[1]);
      if (p <= 0) continue;
      var q = proj(sk[i], 0);
      var L = plen(q);
      var e = eTrace(p);
      var a = lerp(0.95, 0.45, inkIn) * (1 - pull);
      if (a <= 0.01) continue;
      part(q, L * e);
      glowStroke(mix(pal.hot, pal.sc, ph(t, tm[0] + tm[1], 0.35)), a, 1.25, 1 - inkIn);
      if (p < 1) head(HX, HY, 26, 1);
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
    var p = ph(t, T.dim, 0.34), e = oX(p);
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
      text("345", xm, y, "hud", out, 1 - ph(t, T.dim + 0.12, 0.3), 1);
    }
    // CAP 100, left of the mark: the label reads up the line, in a gap in it.
    p = ph(t, T.dim + 0.06, 0.34); e = oX(p);
    if (p > 0) {
      var x = X(0) - (lite ? 13 : 46), y0 = Y(0), y1 = Y(100), ym = (y0 + y1) / 2, hh = ((y1 - y0) / 2) * e;
      var vg = lite ? 28 : 36;
      g.beginPath();
      if (hh > vg) {
        g.moveTo(x, ym - hh); g.lineTo(x, ym - vg);
        g.moveTo(x, ym + vg); g.lineTo(x, ym + hh);
      }
      if (e > 0.95) { g.moveTo(X(0) - 6, y0); g.lineTo(x - 8, y0); g.moveTo(X(0) - 6, y1); g.lineTo(x - 8, y1); tick(x, y0, 4); tick(x, y1, 4); }
      g.strokeStyle = rgba(pal.sc, 0.85 * out);
      g.stroke();
      text("CAP 100", x, ym, "hud", out, 1 - ph(t, T.dim + 0.2, 0.3), 1, undefined, -M.PI / 2);
    }
    // STEM 21, under the I.
    p = ph(t, T.dim + 0.12, 0.3); e = oX(p);
    if (p > 0) {
      var sy = Y(100) + (lite ? 22 : 40), sx0 = X(116), sx1 = X(137), sxm = (sx0 + sx1) / 2, sw = ((sx1 - sx0) / 2) * e;
      g.beginPath();
      g.moveTo(sxm - sw, sy); g.lineTo(sxm + sw, sy);
      if (e > 0.95) { g.moveTo(sx0, Y(100) + 6); g.lineTo(sx0, sy + 7); g.moveTo(sx1, Y(100) + 6); g.lineTo(sx1, sy + 7); tick(sx0, sy, 3.5); tick(sx1, sy, 3.5); }
      g.strokeStyle = rgba(pal.sc, 0.85 * out);
      g.stroke();
      text("STEM 21", sxm, sy + 15, "hud", out, 1 - ph(t, T.dim + 0.26, 0.3), 1);
    }
    // The X's angle, from the vertical through the node to the stroke.
    p = ph(t, T.dim + 0.18, 0.34); e = oX(p);
    if (p > 0) {
      var cx = X(S.nx), cy = Y(S.ny), rr = 66 * cz;
      var a1 = M.PI / 2, a0 = M.PI / 2 - (cfg.ang * M.PI) / 180;
      g.beginPath();
      g.arc(cx, cy, rr, a1 - (a1 - a0) * e, a1);
      g.strokeStyle = rgba(pal.sc, 0.85 * out);
      g.stroke();
      var am = (a0 + a1) / 2;
      text("∠ " + cfg.ang.toFixed(1) + "°", cx + M.cos(am) * (rr + 30), cy + M.sin(am) * (rr + 18), "hud", out * e, 1 - ph(t, T.dim + 0.3, 0.3), 0);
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
    // Light pool under the core.
    var pool = ph(t, T.ink0, 0.4) * (1 - op);
    if (pool > 0.01) {
      var pr = S.mw * cz * 0.75;
      g.globalCompositeOperation = "lighter";
      var pg = g.createRadialGradient(cx, cy, 0, cx, cy, pr);
      pg.addColorStop(0, rgba([40, 60, 190], 0.2 * pool));
      pg.addColorStop(1, rgba([40, 60, 190], 0));
      g.fillStyle = pg;
      g.fillRect(cx - pr, cy - pr, pr * 2, pr * 2);
      g.globalCompositeOperation = "source-over";
    }

    // When the camera moves fast the letters leave a luminous wake.
    trail(t, op > 0.5 ? 1 : 0);

    // The letters. Once the X starts to open it is drawn apart, fading as
    // the window takes its place.
    g.fillStyle = rgba(pal.hot, 1);
    var sb = M.min(36, 8 + cz * 6) * (1 - ph(t, T.punch0, 0.1));
    if (sb > 0.5) {
      g.shadowColor = rgba(pal.sc, 0.8);
      g.shadowBlur = sb * R;
    }
    inkPath(g, t, op > 0 ? 1 : 0);
    g.fill("nonzero");
    if (op > 0 && op < 1) {
      g.globalAlpha = 1 - op;
      inkPath(g, t, 2);
      g.fill("nonzero");
      g.globalAlpha = 1;
    }
    g.shadowBlur = 0;
    g.shadowColor = "rgba(0,0,0,0)";

    // The bloom at the X node, and the shockwave it sends out.
    var b = t - T.bloom;
    if (b > 0 && b < 1) {
      var fl = M.exp(-b / 0.2) * cl(b / 0.05);
      if (fl > 0.01) {
        g.globalCompositeOperation = "lighter";
        var br = M.max(60, M.min(W, H) * 0.5);
        var bg = g.createRadialGradient(cx, cy, 0, cx, cy, br);
        bg.addColorStop(0, rgba([255, 255, 255], 0.75 * fl));
        bg.addColorStop(0.12, rgba(pal.hot, 0.4 * fl));
        bg.addColorStop(0.4, rgba(pal.sc, 0.12 * fl));
        bg.addColorStop(1, rgba(pal.sc, 0));
        g.fillStyle = bg;
        g.fillRect(cx - br, cy - br, br * 2, br * 2);
        g.globalCompositeOperation = "source-over";
      }
      var sw = ph(t, T.bloom, 0.85);
      if (sw > 0 && sw < 1) {
        var rr = S.hd * 1.5 * oC(sw);
        g.beginPath();
        g.arc(cx, cy, rr, 0, M.PI * 2);
        glowStroke(pal.hot, 0.7 * (1 - sw), 1.5, 1);
      }
    }
  }

  // Zoom blur. When the camera moves fast the ink leaves a wake: the letters
  // are drawn once into a small buffer, which is smeared along the camera's
  // own path over the last frame by repeated halving (P passes give 2^P
  // evenly spaced exposures for 2P small draws), then laid under the sharp
  // letters as light. The blur is continuous, so there are no echoes.
  var WIN = 1 / 60;
  // which: 0 every letter, 1 all but the X (inkPath's), 2 the aperture's rim.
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
    if (which === 2) {
      xPath(A);
      A.strokeStyle = rgba(mix(pal.hot, pal.sc, 0.2), 1);
      A.lineWidth = 2.2 * q;
      A.stroke();
    } else {
      A.fillStyle = rgba(mix(pal.hot, pal.sc, 0.3), 1);
      inkPath(A, t, which);
      A.fill("nonzero");
    }
    A.setTransform(1, 0, 0, 1, 0, 0);
    var P = M.max(2, M.min(7, M.ceil(M.log(disp / q / 0.8) / M.LN2)));
    var src = S.bA;
    for (var j = 1; j <= P; j++) {
      camera(t - WIN / M.pow(2, j));
      var kj = cz / z, cx = (ox - o0 * kj) / q, cy = (oy - o1 * kj) / q;
      var dst = j % 2 ? S.bB : S.bC, d = j % 2 ? S.gB : S.gC;
      d.setTransform(1, 0, 0, 1, 0, 0);
      d.globalCompositeOperation = "copy";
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
    // As the camera punches through, the rim streaks: its wake is laid over
    // the page, inside the window it is leaving behind.
    if (op >= 1) trail(t, 2);
    // The rim: near-white, with a wide soft halo.
    g.lineJoin = "round";
    glowStroke(pal.hot, op, 1.6, 1);
    g.globalCompositeOperation = "lighter";
    g.strokeStyle = rgba(pal.sc, 0.07 * op);
    g.lineWidth = 26;
    g.stroke();
    g.globalCompositeOperation = "source-over";
    g.lineJoin = "miter";
    // The flash that carries the change.
    var b = t - T.hit;
    var fl = M.exp(-M.max(0, b) / 0.09) * cl((b + 0.04) / 0.04);
    if (fl > 0.01) {
      var cx = X(S.nx), cy = Y(S.ny), br = M.max(W, H) * 0.55;
      g.globalCompositeOperation = "lighter";
      var bg = g.createRadialGradient(cx, cy, 0, cx, cy, br);
      bg.addColorStop(0, rgba([255, 255, 255], 0.8 * fl));
      bg.addColorStop(0.1, rgba(pal.hot, 0.45 * fl));
      bg.addColorStop(0.35, rgba(pal.sc, 0.14 * fl));
      bg.addColorStop(1, rgba(pal.sc, 0));
      g.fillStyle = bg;
      g.fillRect(cx - br, cy - br, br * 2, br * 2);
      g.globalCompositeOperation = "source-over";
    }
  }

  // The system around the core.
  function system(t: number) {
    var sys = S.sys;
    if (t < sys.core.t0) return;
    g.lineWidth = 1;
    var i: number, p: number, q: number[], L: number;
    // The outer ring first, on the far plane, quieter than the system.
    for (i = 0; i < sys.rz.length; i++) {
      var rz = sys.rz[i];
      p = ph(t, rz.t0, rz.d);
      if (p <= 0) continue;
      g.setLineDash([6, 5]);
      var ea = eTrace(p);
      q = proj(rz.A, 3);
      part(q, plen(q) * ea);
      var r1x = HX, r1y = HY;
      g.strokeStyle = rgba(pal.sc, 0.42);
      g.stroke();
      q = proj(rz.B, 3);
      part(q, plen(q) * ea);
      g.stroke();
      g.setLineDash([]);
      if (p < 1) { head(r1x, r1y, 11, 0.6); head(HX, HY, 11, 0.6); }
    }
    for (i = 0; i < sys.rl.length; i++) {
      var rl = sys.rl[i];
      p = ph(t, rl.t0, rl.d);
      if (p <= 0) continue;
      q = proj(rl.q, 3);
      part(q, plen(q) * eTrace(p));
      g.strokeStyle = rgba(pal.sc, 0.5);
      g.stroke();
      if (p < 1) head(HX, HY, 9, 0.7);
    }
    for (i = 0; i < sys.rb.length; i++) {
      var rb = sys.rb[i];
      p = ph(t, rb.t0, rb.d);
      if (p <= 0) continue;
      var rx0 = KX(rb.a[0], 3), ry0 = KY(rb.a[1], 3), rx1 = KX(rb.b[0], 3), ry1 = KY(rb.b[1], 3);
      var er = eTrace(p) * (rx1 - rx0 + (ry1 - ry0));
      if (p >= 1) {
        g.fillStyle = rgba(pal.box, 0.9);
        g.fillRect(rx0, ry0, rx1 - rx0, ry1 - ry0);
      }
      part([rx0, ry0, rx1, ry0, rx1, ry1], er);
      var b1x = HX, b1y = HY;
      g.strokeStyle = rgba(pal.sc, 0.62);
      g.stroke();
      part([rx0, ry0, rx0, ry1, rx1, ry1], er);
      g.stroke();
      if (p < 1) { head(b1x, b1y, 10, 0.7); head(HX, HY, 10, 0.7); }
    }
    // Core frame with corner brackets.
    var c = sys.core;
    p = ph(t, c.t0, c.d);
    if (p > 0) {
      var x0 = X(c.r[0][0]), y0 = Y(c.r[0][1]), x1 = X(c.r[1][0]), y1 = Y(c.r[1][1]);
      brackets(x0, y0, x1, y1, M.min(14, (x1 - x0) * 0.2) * oX(p));
      glowStroke(pal.sc, 0.9, 1.5, 1);
      g.beginPath();
      g.rect(x0, y0, x1 - x0, y1 - y0);
      g.strokeStyle = rgba(pal.sc, 0.28 * p);
      g.stroke();
      text("00 · CORE", x0, y0 - 9, "small", p, 1 - ph(t, c.t0 + 0.2, 0.3), 0, typed(t, c.t0 + 0.1, 70));
    }
    // Trust boundaries: dashed, traced both ways from the corner.
    g.setLineDash([6, 5]);
    for (i = 0; i < sys.zones.length; i++) {
      var z = sys.zones[i];
      p = ph(t, z.t0, z.d);
      if (p <= 0) continue;
      var zx0 = KX(z.a[0], z.k), zy0 = KY(z.a[1], z.k), zx1 = KX(z.b[0], z.k), zy1 = KY(z.b[1], z.k);
      var per = (zx1 - zx0 + (zy1 - zy0)), e = eTrace(p) * per;
      part([zx0, zy0, zx1, zy0, zx1, zy1], e);
      var h1x = HX, h1y = HY;
      glowStroke(pal.sc, 0.7, 1, 0.6);
      part([zx0, zy0, zx0, zy1, zx1, zy1], e);
      glowStroke(pal.sc, 0.7, 1, 0.6);
      if (p < 1) { head(h1x, h1y, 13, 0.8); head(HX, HY, 13, 0.8); }
      text(z.l, zx0, zy0 - 9, "small", 1, 1 - ph(t, z.t0 + z.d, 0.3), 0, typed(t, z.t0 + z.d * 0.4, 170));
    }
    g.setLineDash([]);
    // Exits: links that carry on past the frame.
    for (i = 0; i < sys.exits.length; i++) {
      var ex = sys.exits[i];
      p = ph(t, ex.t0, ex.d);
      if (p <= 0) continue;
      q = proj(ex.q, ex.qk);
      L = plen(q);
      part(q, L * eTrace(p));
      g.strokeStyle = rgba(pal.sc, 0.45);
      g.stroke();
      if (p < 1) head(HX, HY, 11, 0.6);
    }
    // Links, with their arrows, labels and the packets that run on them.
    for (i = 0; i < sys.links.length; i++) {
      var k = sys.links[i];
      p = ph(t, k.t0, k.d);
      if (p <= 0) continue;
      q = proj(k.q, k.qk);
      L = plen(q);
      if (k.dash) g.setLineDash([3, 4]);
      part(q, L * eTrace(p));
      glowStroke(pal.sc, k.dash ? 0.65 : 0.9, 1, k.dash ? 0.3 : 0.8);
      if (k.dash) g.setLineDash([]);
      if (p < 1) head(HX, HY, 13, 0.9);
      else {
        if (k.arrow) {
          // Arrow at the flow end (the last point unless drawn reversed).
          var ix = k.rev ? 0 : q.length - 2, jx = k.rev ? 2 : q.length - 4;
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
        var since = t - (k.t0 + k.d), np = k.len > 220 ? 2 : 1;
        for (var j = 0; j < np; j++) {
          var u = (since * 0.9 + j / np + i * 0.37) % 1;
          if (k.rev) u = 1 - u;
          var pl = L * u;
          part(q, pl);
          var px = HX, py = HY;
          part(q, M.max(0, pl - (k.rev ? -16 : 16)));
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
      if (k.l && k.at) text(k.l, KX(k.at[0], k.lk), KY(k.at[1], k.lk), "small", 0.95, 1 - ph(t, k.t0 + k.d, 0.3), k.la, typed(t, k.t0 + k.d * 0.6, 140));
    }
    // Nodes: boxes traced from the corner, then filled, numbered and labelled.
    for (i = 0; i < sys.boxes.length; i++) {
      var bx = sys.boxes[i];
      p = ph(t, bx.t0, bx.d);
      if (p <= 0) continue;
      var bx0 = KX(bx.a[0], 1), by0 = KY(bx.a[1], 1), bx1 = KX(bx.b[0], 1), by1 = KY(bx.b[1], 1);
      var e2 = eTrace(p) * (bx1 - bx0 + (by1 - by0));
      if (p >= 1) {
        g.fillStyle = rgba(pal.box, 0.92);
        g.fillRect(bx0, by0, bx1 - bx0, by1 - by0);
      }
      part([bx0, by0, bx1, by0, bx1, by1], e2);
      var hx1 = HX, hy1 = HY;
      glowStroke(pal.sc, 0.95, 1, 0.8);
      part([bx0, by0, bx0, by1, bx1, by1], e2);
      glowStroke(pal.sc, 0.95, 1, 0.8);
      if (p < 1) { head(hx1, hy1, 12, 0.9); head(HX, HY, 12, 0.9); }
      else {
        var cb = 6;
        g.beginPath();
        g.moveTo(bx0, by0 + cb); g.lineTo(bx0, by0); g.lineTo(bx0 + cb, by0);
        g.moveTo(bx1 - cb, by1); g.lineTo(bx1, by1); g.lineTo(bx1, by1 - cb);
        g.strokeStyle = rgba(pal.hot, 0.9);
        g.lineWidth = 2;
        g.stroke();
        g.lineWidth = 1;
      }
      var lt = bx.t0 + bx.d * 0.7;
      text(bx.n, bx0 + 1, by0 - 7, "small", 0.8, 0, 0, typed(t, lt, 90));
      text(bx.l, (bx0 + bx1) / 2, (by0 + by1) / 2 + 0.5, "box", 1, 1 - ph(t, lt + 0.15, 0.35), 1, typed(t, lt, 150));
    }
    // Callouts.
    for (i = 0; i < sys.notes.length; i++) {
      var n = sys.notes[i];
      p = ph(t, n.t0, n.d);
      if (p <= 0) continue;
      if (n.q) {
        q = proj(n.q, 1);
        L = plen(q);
        part(q, L * eTrace(p));
        g.strokeStyle = rgba(pal.sc, 0.75);
        g.stroke();
        if (p < 1) head(HX, HY, 10, 0.8);
      }
      text(n.l, KX(n.at[0], 1), KY(n.at[1], 1), "small", 0.95, 1 - ph(t, n.t0 + n.d + 0.25, 0.3), n.al, typed(t, n.t0 + n.d * 0.8, 140));
    }
  }

  // SELECT. As the drawing settles, brackets leave the core frame and snap
  // onto the mark itself with its size beneath, the way the site's cursor
  // snaps to a target and measures it. The readout is live: it counts up as
  // the camera pushes in. Then the camera goes for it.
  function select(t: number) {
    var p = ph(t, T.sel, 0.24);
    if (p <= 0) return;
    var out = 1 - ph(t, T.hit - 0.16, 0.14);
    if (out <= 0) return;
    var c = S.sys.core, e = oX(p), m = 7;
    var mx0 = X(0), my0 = Y(0), mx1 = X(S.mw), my1 = Y(S.mh);
    var x0 = lerp(X(c.r[0][0]), mx0 - m, e), y0 = lerp(Y(c.r[0][1]), my0 - m, e);
    var x1 = lerp(X(c.r[1][0]), mx1 + m, e), y1 = lerp(Y(c.r[1][1]), my1 + m, e);
    brackets(x0, y0, x1, y1, 9 + 5 * (1 - e));
    glowStroke(pal.hot, 0.95 * out, 1.5, 1);
    var dimTxt = M.round(mx1 - mx0) + " × " + M.round(my1 - my0);
    text(dimTxt, x0, y1 + 13, "small", out, 1 - ph(t, T.sel + 0.2, 0.3), 0, typed(t, T.sel + 0.08, 80));
  }

  // A mouse over a node during the system beat gets the cursor's treatment:
  // a lit outline, brackets, and its size.
  function hover(t: number) {
    if (!hasPtr || S.lite) return;
    var on = ph(t, T.sys0 + 0.3, 0.12) * (1 - ph(t, T.pull1 + 0.06, 0.12));
    if (on <= 0) return;
    var bs = S.sys.boxes;
    for (var i = 0; i < bs.length; i++) {
      var b = bs[i];
      if (t < b.t0 + b.d) continue;
      var x0 = KX(b.a[0], 1), y0 = KY(b.a[1], 1), x1 = KX(b.b[0], 1), y1 = KY(b.b[1], 1);
      if (pmx < x0 - 6 || pmx > x1 + 6 || pmy < y0 - 6 || pmy > y1 + 6) continue;
      g.beginPath();
      g.rect(x0, y0, x1 - x0, y1 - y0);
      glowStroke(pal.hot, 0.9 * on, 1.2, 1);
      brackets(x0 - 5, y0 - 5, x1 + 5, y1 + 5, 7);
      g.strokeStyle = rgba(pal.hot, 0.9 * on);
      g.lineWidth = 1.5;
      g.stroke();
      g.lineWidth = 1;
      text(M.round(x1 - x0) + " × " + M.round(y1 - y0), x0 - 5, y1 + 16, "small", on, 0.6, 0);
      break;
    }
  }

  // The sheet's furniture: registration marks, corner labels, live readout.
  function regMark(x: number, y: number, p: number) {
    var s = lerp(2.4, 1, oX(p));
    g.beginPath();
    g.arc(x, y, 6 * s, 0, M.PI * 2);
    g.moveTo(x - 11 * s, y); g.lineTo(x + 11 * s, y);
    g.moveTo(x, y - 11 * s); g.lineTo(x, y + 11 * s);
    glowStroke(p < 1 ? pal.hot : pal.sc, M.min(1, p * 3) * 0.85, 1, 1 - p);
  }
  function hud(t: number) {
    var out = 1 - ph(t, T.pull1 + 0.12, 0.22);
    if (out <= 0) return;
    var m = S.lite ? 20 : 30, lx = m + (S.lite ? 18 : 24);
    g.globalAlpha = out;
    var pr = ph(t, T.reg, 0.32);
    if (pr > 0) {
      regMark(m, m, pr);
      regMark(W - m, m, ph(t, T.reg + 0.04, 0.32));
      regMark(m, H - m, ph(t, T.reg + 0.08, 0.32));
      regMark(W - m, H - m, ph(t, T.reg + 0.12, 0.32));
    }
    g.globalAlpha = 1;
    var h = cfg.hud;
    var cps = 64;
    text(h.tl, lx, m, "hud", out, 0, 0, typed(t, T.lab, cps));
    text(h.br[0] + scale() + h.br[1], W - lx, H - m, "hud", out, 0, 2, typed(t, T.lab + 0.22, cps));
    if (!S.lite) {
      text(h.tr, W - lx, m, "hud", out, 0, 2, typed(t, T.lab + 0.08, cps));
      text(h.bl, lx, H - m, "hud", out, 0, 0, typed(t, T.lab + 0.14, cps));
    }
  }
  // The live readout measures the drawing against the sheet it is drawn on,
  // so the camera's slow push while the mark is drafted still reads 1:1.
  var curT = 0;
  function scale() {
    var r = cz / (S.Z0 * (1 + 0.035 * sm(0, T.pull0, M.min(curT, T.pull0))));
    if (M.abs(r - 1) < 0.005) return "1:1";
    return r > 1 ? r.toFixed(2) + ":1" : "1:" + (1 / r).toFixed(2);
  }

  // ── loop ─────────────────────────────────────────────────────────────────
  var raf = typeof requestAnimationFrame === "function"
    ? function (f: () => void) { requestAnimationFrame(f); }
    : function (f: () => void) { setTimeout(f, 16); };
  function now() { return performance.timeOrigin + performance.now(); }
  // Opt-in frame timing (/?costats in development), for measuring the film's own pacing.
  var ST: number[] | null = null;
  var KEEP = false;
  function loop() {
    if (!run) return;
    // The film starts on its first drawn frame, however long the worker took
    // to spin up, so nobody misses the ignition. The boot script re-stamps
    // the shared clock from the `alive` message.
    if (first && FZ < 0 && !KEEP) A0 = now();
    var t = FZ >= 0 ? FZ : (now() - A0) / 1000;
    try {
      frame(t);
    } catch (err) {
      run = false;
      send({ k: "fail", e: String(err) });
      return;
    }
    if (ST) ST.push(now() - A0);
    if (first) { first = false; send({ k: "alive", t0: A0 }); }
    if (t < T.end || FZ >= 0) raf(loop);
    else if (ST) send({ k: "stats", f: ST });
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
