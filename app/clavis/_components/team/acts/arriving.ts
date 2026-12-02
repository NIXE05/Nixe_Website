import { GOLD, IVORY, LAND, css, type Act, type Box } from "./stage.ts";

/**
 * Abishek, "Arriving" (a hotelier, once on the front desk at Radisson Blu London Heathrow): his name clatters onto a
 * split-flap arrivals board. Every flap starts at once and runs through the drum, A to Z, to its letter, so the long
 * letters land last, as on a real board; his role ticks in on a row of small flaps below. A flap under the pointer
 * flutters.
 *
 * Drawn on the shared 2D canvas. Each cell's letters are drawn once into an atlas, and a flip is two halves of it,
 * the falling flap squashed toward the hinge and shaded as it turns. A frame redraws only the cells that move, and a
 * cell's state is a function of time (where it is in its run), so a dropped frame skips ahead rather than lagging.
 */

const DRUM = " ABCDEFGHIJKLMNOPQRSTUVWXYZ·-.&/";
const FLIP = { big: 62, small: 46 };

type Atlas = { c: HTMLCanvasElement; w: number; h: number };
type Cell = {
  atlas: Atlas;
  flip: number;
  x: number;
  y: number;
  target: string;
  /** Where its run starts from, the letters it passes through (ending on its target), and when. */
  from: string;
  run: string[];
  t0: number;
  /** When its row starts to turn, after the act does (ms): the name's two rows, then the role's small flaps. */
  base: number;
  drawn: string;
  fluttered: number;
};

/** The flaps a cell passes from one letter to another: forward round the drum, as a board can only turn one way. */
export function drumRun(from: string, to: string, drum = DRUM): string[] {
  const out: string[] = [];
  let i = Math.max(0, drum.indexOf(from));
  const end = drum.indexOf(to);
  if (end < 0 || i === end) return out;
  while (i !== end) {
    i = (i + 1) % drum.length;
    out.push(drum[i]);
  }
  return out;
}

function makeAtlas(chars: string, w: number, h: number, ink: string, family: string): Atlas {
  const W = Math.ceil(w);
  const H = Math.ceil(h) + (Math.ceil(h) % 2);
  const c = document.createElement("canvas");
  c.width = W * chars.length;
  c.height = H;
  const g = c.getContext("2d")!;
  const r = Math.max(2, W * 0.07);
  const size = H * 0.62;
  g.font = `800 ${size}px ${family}`;
  g.textAlign = "center";
  g.textBaseline = "alphabetic";
  [...chars].forEach((ch, i) => {
    const x = i * W;
    g.save();
    g.beginPath();
    g.roundRect(x + 0.5, 0.5, W - 1, H - 1, r);
    g.clip();
    const top = g.createLinearGradient(0, 0, 0, H / 2);
    top.addColorStop(0, "#26272c");
    top.addColorStop(1, "#1d1e22");
    g.fillStyle = top;
    g.fillRect(x, 0, W, H / 2);
    const bottom = g.createLinearGradient(0, H / 2, 0, H);
    bottom.addColorStop(0, "#18191d");
    bottom.addColorStop(1, "#111215");
    g.fillStyle = bottom;
    g.fillRect(x, H / 2, W, H / 2);
    if (ch !== " ") {
      g.fillStyle = ink;
      // Wide letters are drawn narrower, so an M or W never touches the cell's edge.
      const wide = g.measureText(ch).width;
      const k = Math.min(1, (W * 0.8) / wide);
      g.setTransform(k, 0, 0, 1, x + W / 2 - (x + W / 2) * k, 0);
      g.fillText(ch, x + W / 2, H / 2 + size * 0.745 * 0.5);
      g.setTransform(1, 0, 0, 1, 0, 0);
    }
    // The split, and the hinge pins either side of it.
    g.fillStyle = "rgba(0,0,0,0.7)";
    g.fillRect(x, H / 2 - Math.max(1, H * 0.008), W, Math.max(2, H * 0.016));
    g.fillStyle = "rgba(255,255,255,0.05)";
    g.fillRect(x, H / 2 + Math.max(1, H * 0.008), W, 1);
    g.fillStyle = "#0b0b0d";
    g.fillRect(x, H / 2 - H * 0.03, W * 0.035, H * 0.06);
    g.fillRect(x + W - W * 0.035, H / 2 - H * 0.03, W * 0.035, H * 0.06);
    g.restore();
  });
  return { c, w: W, h: H };
}

export function arriving(g: CanvasRenderingContext2D, p: { first: string; last: string; role: string; family: string; onStatus: (s: string) => void }): Act {
  const rows = [p.first, p.last];
  const role = p.role;
  const drum = DRUM + [...new Set(rows.join("") + role)].filter((ch) => !DRUM.includes(ch)).join("");
  let cells: Cell[] = [];
  let board = { x: 0, y: 0, w: 0, h: 0 };
  let dpr = 1;
  let full = true;
  let t0 = -1e9;
  let landed = false;

  const at = (c: Cell, t: number) => {
    const k = (t - c.t0) / c.flip;
    if (k < 0 || !c.run.length) return { cur: k < 0 ? c.from : c.target, next: "", p: 0 };
    const i = Math.floor(k);
    if (i >= c.run.length) return { cur: c.target, next: "", p: 0 };
    return { cur: i === 0 ? c.from : c.run[i - 1], next: c.run[i], p: k - i };
  };

  const draw = (c: Cell, t: number) => {
    const { cur, next, p } = at(c, t);
    const key = `${cur}${next}${p.toFixed(2)}`;
    if (key === c.drawn && !full) return;
    c.drawn = key;
    const A = c.atlas;
    const half = A.h / 2;
    const ci = Math.max(0, drum.indexOf(cur)) * A.w;
    g.clearRect(c.x, c.y, A.w, A.h);
    if (!next) {
      g.drawImage(A.c, ci, 0, A.w, A.h, c.x, c.y, A.w, A.h);
      return;
    }
    const ni = Math.max(0, drum.indexOf(next)) * A.w;
    g.drawImage(A.c, ni, 0, A.w, half, c.x, c.y, A.w, half);
    g.drawImage(A.c, ci, half, A.w, half, c.x, c.y + half, A.w, half);
    if (p < 0.5) {
      const s = Math.cos(p * Math.PI);
      const fh = Math.max(0.5, half * s);
      g.drawImage(A.c, ci, 0, A.w, half, c.x, c.y + half - fh, A.w, fh);
      g.fillStyle = `rgba(0,0,0,${0.55 * (1 - s)})`;
      g.fillRect(c.x, c.y + half - fh, A.w, fh);
      g.fillStyle = `rgba(0,0,0,${0.32 * (1 - s)})`;
      g.fillRect(c.x, c.y + half, A.w, half);
    } else {
      const s = -Math.cos(p * Math.PI);
      const fh = Math.max(0.5, half * s);
      g.drawImage(A.c, ni, half, A.w, half, c.x, c.y + half, A.w, fh);
      g.fillStyle = `rgba(0,0,0,${0.45 * (1 - s)})`;
      g.fillRect(c.x, c.y + half, A.w, fh);
    }
  };

  const ground = () => {
    g.clearRect(0, 0, g.canvas.width, g.canvas.height);
    // The board: a dark plate under the flaps, and each flap's shadow on it.
    const pad = 14 * dpr;
    g.fillStyle = "rgba(0,0,0,0.28)";
    g.beginPath();
    g.roundRect(board.x - pad, board.y - pad, board.w + 2 * pad, board.h + 2 * pad, 10 * dpr);
    g.fill();
    g.strokeStyle = "rgba(255,255,255,0.05)";
    g.lineWidth = dpr;
    g.stroke();
    for (const c of cells) {
      g.fillStyle = "rgba(0,0,0,0.45)";
      g.fillRect(c.x + 2 * dpr, c.y + c.atlas.h, c.atlas.w - 4 * dpr, 3 * dpr);
    }
  };

  const start = (t: number) => {
    t0 = t;
    landed = false;
    full = true;
    p.onStatus("now arriving");
    for (const c of cells) {
      c.from = " ";
      c.run = drumRun(" ", c.target, drum);
      c.t0 = t + c.base + Math.random() * (c.flip === FLIP.big ? 150 : 90);
      c.drawn = "";
    }
  };

  return {
    start,
    rest() {
      t0 = -1e9;
      full = true;
      for (const c of cells) {
        c.from = c.target;
        c.run = [];
        c.drawn = "";
      }
      p.onStatus("arrived");
    },
    frame(t) {
      if (full) ground();
      let moving = false;
      for (const c of cells) {
        draw(c, t);
        if (c.run.length && t < c.t0 + c.run.length * c.flip) moving = true;
      }
      full = false;
      if (!moving && !landed && t >= t0) {
        landed = true;
        p.onStatus("arrived");
      }
      return moving || t < t0 + LAND.arriving;
    },
    pointer(x, y) {
      if (Number.isNaN(x)) return;
      const t = performance.now();
      const X = x * dpr;
      const Y = y * dpr;
      for (const c of cells) {
        if (c.flip !== FLIP.big || c.target === " ") continue;
        if (X < c.x || X > c.x + c.atlas.w || Y < c.y || Y > c.y + c.atlas.h) continue;
        const settled = !c.run.length || t > c.t0 + c.run.length * c.flip;
        if (!settled || t - c.fluttered < 700) return;
        // A flutter: three letters, then home. (A board would go round the drum; this is quicker and as much fun.)
        const pick = () => DRUM[1 + Math.floor(Math.random() * 26)];
        c.from = c.target;
        c.run = [pick(), pick(), pick(), c.target];
        c.t0 = t;
        c.fluttered = t;
        return;
      }
    },
    resize(w, h, r, box: Box) {
      dpr = r;
      full = true;
      const n = Math.max(rows[0].length, rows[1].length, 8);
      const gapK = 0.09;
      let cw = Math.min(box.w / (n + (n - 1) * gapK), 116);
      let ch = cw * 1.36;
      let sw = cw * 0.44;
      if (role.length * sw * 1.12 > box.w) sw = box.w / (role.length * 1.12);
      const rowGap = () => ch * 0.12;
      const total = () => ch * 2 + rowGap() + ch * 0.34 + sw * 1.36;
      if (total() > box.h) {
        const k = box.h / total();
        cw *= k;
        ch *= k;
        sw *= k;
      }
      const sh = sw * 1.36;
      const top = box.y + (box.h - total()) / 2;
      const bw = n * cw + (n - 1) * cw * gapK;
      const left = box.x + (box.w - bw) / 2;
      const ivory = makeAtlas(drum, cw * r, ch * r, css(IVORY), p.family);
      const gold = makeAtlas(drum, cw * r, ch * r, css(GOLD), p.family);
      const small = makeAtlas(drum, sw * r, sh * r, css(IVORY, 0.72), p.family);
      cells = [];
      rows.forEach((text, row) => {
        const padL = Math.floor((n - text.length) / 2);
        const line = " ".repeat(padL) + text + " ".repeat(n - padL - text.length);
        [...line].forEach((target, col) => {
          cells.push({
            atlas: row ? gold : ivory,
            flip: FLIP.big,
            x: Math.round((left + col * cw * (1 + gapK)) * r),
            y: Math.round((top + row * (ch + rowGap())) * r),
            target,
            from: target,
            run: [],
            t0: 0,
            base: row ? 140 : 80,
            drawn: "",
            fluttered: 0,
          });
        });
      });
      const rw = role.length * sw * 1.12 - sw * 0.12;
      const rl = box.x + (box.w - rw) / 2;
      const ry = top + 2 * ch + rowGap() + ch * 0.34;
      [...role].forEach((target, col) => {
        cells.push({ atlas: small, flip: FLIP.small, x: Math.round((rl + col * sw * 1.12) * r), y: Math.round(ry * r), target, from: target, run: [], t0: 0, base: 520, drawn: "", fluttered: 0 });
      });
      board = { x: Math.round(left * r), y: Math.round(top * r), w: Math.round(bw * r), h: Math.round(total() * r) };
      // Mid-run, a resize starts the board again from blank.
      if (t0 > 0) start(t0);
    },
    warm() {
      // The board at rest, drawn while the canvas is still hidden: the first draw into it, and the atlases' upload,
      // cost Chromium a 58 ms task, which otherwise fell as Abishek's act began.
      full = true;
      for (const c of cells) {
        c.from = c.target;
        c.run = [];
        c.drawn = "";
      }
      ground();
      for (const c of cells) draw(c, 0);
      full = true;
    },
    dispose() {
      cells = [];
    },
  };
}
