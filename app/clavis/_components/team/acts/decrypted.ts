import { AMBER, CAP, GOLD, IVORY, LAND, clamp01, css, measurer, setName, type Act, type Box } from "./stage.ts";

/**
 * Harish, "Decrypted" (a security researcher who also designs the interface): his name arrives as ciphertext, a
 * cycling hex digit in each letter's place. A scan line crosses it and each letter decrypts as the line passes,
 * standing for a moment as a designer's wireframe (its outline on the baseline and cap-height guides), then inking
 * in. Letters under the pointer encrypt again and come back.
 *
 * Drawn on the shared 2D canvas, redrawn whole on each frame while anything moves.
 */

const HEX = "0123456789ABCDEF";
const SCAN = { a: 300, b: 1250 };
const INK = { a: 1350, span: 380, dur: 260 };
const FLASH = 140;

type Ch = {
  c: string;
  line: 0 | 1;
  x: number;
  w: number;
  resolve: number;
  ink: number;
  glyph: string;
  next: number;
  /** A letter the pointer has encrypted again: until when, and when it then decrypts. */
  until: number;
};

export function decrypted(g: CanvasRenderingContext2D, p: { first: string; last: string; family: string; mono: string; onStatus: (s: string) => void }): Act {
  let chars: Ch[] = [];
  let set = { s1: 0, s2: 0, y1: 0, y2: 0, cx: 0 };
  let box: Box = { x: 0, y: 0, w: 1, h: 1 };
  let span = { a: 0, b: 1 };
  let dpr = 1;
  let t0 = -1e9;
  let said = "";
  const say = (s: string) => {
    if (s !== said) p.onStatus((said = s));
  };

  const lay = () => {
    set = setName(measurer(g, p.family), p.first, p.last, box);
    chars = [];
    [p.first, p.last].forEach((text, line) => {
      const s = line ? set.s2 : set.s1;
      g.font = `800 ${s}px ${p.family}`;
      const left = set.cx - g.measureText(text).width / 2;
      [...text].forEach((c, i) => {
        chars.push({ c, line: line as 0 | 1, x: left + g.measureText(text.slice(0, i)).width, w: g.measureText(c).width, resolve: 0, ink: 0, glyph: "0", next: 0, until: 0 });
      });
    });
    span = { a: Math.min(...chars.map((c) => c.x)) - 24, b: Math.max(...chars.map((c) => c.x + c.w)) + 24 };
    for (const c of chars) {
      const mid = (c.x + c.w / 2 - span.a) / (span.b - span.a);
      c.resolve = SCAN.a + mid * (SCAN.b - SCAN.a);
      c.ink = INK.a + ((c.x - span.a) / (span.b - span.a)) * INK.span;
    }
  };

  const draw = (t: number) => {
    const e = t - t0;
    const k = dpr;
    g.setTransform(k, 0, 0, k, 0, 0);
    g.clearRect(0, 0, g.canvas.width / k, g.canvas.height / k);
    // The guides: each line's baseline and cap height, with a tick at every letter's edges.
    const guide = Math.min(clamp01((e - 260) / 160), 1 - clamp01((e - 1650) / 320));
    if (guide > 0) {
      g.strokeStyle = css(AMBER, 0.34 * guide);
      g.fillStyle = css(AMBER, 0.6 * guide);
      g.lineWidth = 1;
      g.font = `500 10px ${p.mono}`;
      g.textAlign = "left";
      for (const [y, s] of [
        [set.y1, set.s1],
        [set.y2, set.s2],
      ]) {
        g.beginPath();
        g.moveTo(box.x - 12, y + 0.5);
        g.lineTo(box.x + box.w + 12, y + 0.5);
        g.moveTo(box.x - 12, y - CAP * s + 0.5);
        g.lineTo(box.x + box.w + 12, y - CAP * s + 0.5);
        g.stroke();
        g.fillText("CAP", box.x + box.w - 22, y - CAP * s - 6);
        g.fillText("BASE", box.x + box.w - 28, y - 6);
      }
      g.beginPath();
      for (const c of chars) {
        const y = c.line ? set.y2 : set.y1;
        g.moveTo(c.x + 0.5, y + 3);
        g.lineTo(c.x + 0.5, y + 9);
      }
      g.stroke();
    }
    for (const c of chars) {
      const s = c.line ? set.s2 : set.s1;
      const y = c.line ? set.y2 : set.y1;
      const col = c.line ? GOLD : IVORY;
      const back = c.until > 0 ? c.until : t0 + c.resolve;
      if (t < back) {
        // Encrypted: a hex digit, changing every 45 to 75 ms.
        if (t >= c.next) {
          c.glyph = HEX[Math.floor(Math.random() * 16)];
          c.next = t + 45 + Math.random() * 30;
        }
        g.font = `500 ${s * 0.46}px ${p.mono}`;
        g.textAlign = "center";
        g.fillStyle = css(GOLD, 0.85 * (c.until > 0 ? 1 : clamp01(e / 240)));
        g.fillText(c.glyph, c.x + c.w / 2, y - (CAP * s) / 2 + s * 0.17);
        continue;
      }
      g.font = `800 ${s}px ${p.family}`;
      g.textAlign = "left";
      const inkAt = c.until > 0 ? c.until + 160 : t0 + c.ink;
      const inked = clamp01((t - inkAt) / INK.dur);
      if (inked < 1) {
        g.lineWidth = 1.4;
        g.strokeStyle = css(col, 0.95 - 0.85 * inked);
        g.strokeText(c.c, c.x, y);
      }
      const flash = 1 - clamp01((t - back) / FLASH);
      if (flash > 0) {
        g.fillStyle = `rgba(255,255,255,${0.7 * flash})`;
        g.fillText(c.c, c.x, y);
      }
      if (inked > 0) {
        g.fillStyle = css(col, inked);
        g.fillText(c.c, c.x, y);
      }
    }
    // The scan line, with its glow.
    if (e > SCAN.a - 60 && e < SCAN.b + 120) {
      const x = span.a + (span.b - span.a) * clamp01((e - SCAN.a) / (SCAN.b - SCAN.a));
      const top = set.y1 - CAP * set.s1 - 28;
      const bottom = set.y2 + 28;
      const fade = Math.min(clamp01((e - SCAN.a + 60) / 60), 1 - clamp01((e - SCAN.b) / 120));
      const glow = g.createLinearGradient(x - 44, 0, x + 44, 0);
      glow.addColorStop(0, css(AMBER, 0));
      glow.addColorStop(0.5, css(AMBER, 0.2 * fade));
      glow.addColorStop(1, css(AMBER, 0));
      g.fillStyle = glow;
      g.fillRect(x - 44, top, 88, bottom - top);
      g.fillStyle = css(AMBER, 0.95 * fade);
      g.fillRect(x - 1, top, 2, bottom - top);
    }
    g.setTransform(1, 0, 0, 1, 0, 0);
  };

  return {
    start(t) {
      t0 = t;
      for (const c of chars) {
        c.until = 0;
        c.next = 0;
      }
      said = "";
      say("encrypted");
    },
    rest() {
      t0 = -1e9;
      for (const c of chars) c.until = 0;
      say("decrypted");
    },
    frame(t) {
      const e = t - t0;
      if (e >= SCAN.a && e < INK.a) say("decrypting");
      else if (e >= INK.a) say("decrypted");
      draw(t);
      const busy = chars.some((c) => c.until > 0 && t < c.until + 160 + INK.dur + 20);
      if (!busy) for (const c of chars) c.until = 0;
      return e < LAND.decrypted + 80 || busy;
    },
    pointer(x, y) {
      if (Number.isNaN(x) || !chars.length) return;
      const t = performance.now();
      for (const c of chars) {
        const s = c.line ? set.s2 : set.s1;
        const cy = (c.line ? set.y2 : set.y1) - (CAP * s) / 2;
        const done = t >= (c.until > 0 ? c.until + 160 + INK.dur : t0 + c.ink + INK.dur);
        if (done && Math.abs(x - (c.x + c.w / 2)) < c.w * 0.7 && Math.abs(y - cy) < CAP * s * 0.7) {
          c.until = t + 280;
          c.next = 0;
        }
      }
    },
    resize(w, h, r, b) {
      dpr = r;
      box = b;
      lay();
    },
    dispose() {
      chars = [];
    },
  };
}
