import * as THREE from "three";

/**
 * Every surface in the hotel, drawn on canvases: walnut doors and
 * wainscot, the carpet runner, the walls, backlit room plaques, the city in
 * the windows at night and at dawn, the hotel's key card, the light the
 * fittings throw; the lobby's terrazzo, onyx, sign, rug and painting; the
 * specimen passport, the drawn chat and the wordmark.
 *
 * All of it is illustrative: the hotel ("Grand Marina"), its rooms and their
 * states are invented. Room states use Clavis's own palette (the app's
 * docs/design-principles.md): emerald ready, blue occupied, amber to clean,
 * rose out of order.
 */

export const STATUS = {
  ready: "#22C55E",
  occupied: "#3B82F6",
  dirty: "#F59E0B",
  ooo: "#F43F5E",
} as const;
export type Status = keyof typeof STATUS;

function canvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return [c, c.getContext("2d")!];
}

function tex(c: HTMLCanvasElement, srgb = true): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** Deterministic noise, so the hotel looks the same on every visit. */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function grain(g: CanvasRenderingContext2D, w: number, h: number, amount: number, seed = 7) {
  const r = rng(seed);
  const img = g.getImageData(0, 0, w, h);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = (r() - 0.5) * amount;
    d[i] += n;
    d[i + 1] += n;
    d[i + 2] += n;
  }
  g.putImageData(img, 0, 0);
}

/* ── Walnut: the doors and the wainscot, grain running up ───── */
export function walnut(seed = 11, light = false): THREE.CanvasTexture {
  const [c, g] = canvas(1024, 2048);
  const base = g.createLinearGradient(0, 0, 1024, 0);
  base.addColorStop(0, light ? "#6a4326" : "#3b2416");
  base.addColorStop(0.5, light ? "#57351d" : "#2d1b10");
  base.addColorStop(1, light ? "#643f23" : "#372112");
  g.fillStyle = base;
  g.fillRect(0, 0, 1024, 2048);
  const r = rng(seed);
  for (let k = 0; k < 460; k++) {
    const x0 = r() * 1024;
    const amp = 3 + r() * 14;
    const freq = 0.0016 + r() * 0.003;
    const ph = r() * 6.28;
    g.strokeStyle = r() < 0.5 ? `rgba(16,8,3,${0.08 + r() * 0.16})` : `rgba(122,74,38,${0.05 + r() * 0.09})`;
    g.lineWidth = 0.6 + r() * 2.2;
    g.beginPath();
    for (let y = 0; y <= 2048; y += 16) {
      const x = x0 + Math.sin(y * freq + ph) * amp + Math.sin(y * freq * 2.7 + ph) * amp * 0.3;
      if (y === 0) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    g.stroke();
  }
  grain(g, 1024, 2048, 9, seed + 2);
  const t = tex(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

/* ── The carpet runner: charcoal wool, a bronze lattice, a border ── */
export function carpet(): THREE.CanvasTexture {
  const W = 512;
  const H = 1024;
  const [c, g] = canvas(W, H);
  g.fillStyle = "#1b1917";
  g.fillRect(0, 0, W, H);
  grain(g, W, H, 22, 31);
  // A lattice of long diamonds.
  g.strokeStyle = "rgba(170,128,70,0.34)";
  g.lineWidth = 2;
  const cell = 128;
  for (let i = -8; i < 16; i++) {
    g.beginPath();
    g.moveTo(i * cell, 0);
    g.lineTo(i * cell + H / 2, H);
    g.stroke();
    g.beginPath();
    g.moveTo(i * cell + H / 2, 0);
    g.lineTo(i * cell, H);
    g.stroke();
  }
  // A small amber knot where the lines cross.
  g.fillStyle = "rgba(214,150,60,0.55)";
  for (let y = 0; y <= H; y += cell) {
    for (let x = 0; x <= W; x += cell / 2) {
      if (((x / (cell / 2)) + (y / cell)) % 2 === 0) {
        g.beginPath();
        g.arc(x, y, 3, 0, Math.PI * 2);
        g.fill();
      }
    }
  }
  // The border: a field band and two bronze lines down each edge.
  for (const [x, w] of [
    [0, 44],
    [W - 44, 44],
  ] as const) {
    g.fillStyle = "#141210";
    g.fillRect(x, 0, w, H);
  }
  g.fillStyle = "rgba(186,140,74,0.7)";
  for (const x of [46, 54, W - 58, W - 50]) g.fillRect(x, 0, 3, H);
  const t = tex(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

/* ── The walls above the wainscot: dark, woven, warm ─────────── */
export function fabric(): THREE.CanvasTexture {
  const [c, g] = canvas(512, 512);
  g.fillStyle = "#1e1a18";
  g.fillRect(0, 0, 512, 512);
  const r = rng(44);
  for (let x = 0; x < 512; x += 2) {
    g.fillStyle = `rgba(${r() < 0.5 ? "0,0,0" : "255,240,220"},${0.012 + r() * 0.03})`;
    g.fillRect(x, 0, 1, 512);
  }
  grain(g, 512, 512, 10, 45);
  const t = tex(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

/* ── A room plaque: smoked acrylic, lit from behind ──────────── */
export function plaque(n: string, font: string): THREE.CanvasTexture {
  const [c, g] = canvas(256, 352);
  const bg = g.createLinearGradient(0, 0, 0, 352);
  bg.addColorStop(0, "#1d1d20");
  bg.addColorStop(1, "#0f0f11");
  g.fillStyle = bg;
  g.fillRect(0, 0, 256, 352);
  g.strokeStyle = "rgba(196,154,92,0.65)";
  g.lineWidth = 3;
  g.strokeRect(10, 10, 236, 332);
  g.fillStyle = "rgba(231,226,216,0.6)";
  g.font = `600 22px "JetBrains Mono", ui-monospace, monospace`;
  g.textAlign = "center";
  g.fillText("ROOM", 128, 72);
  g.fillStyle = "#f5f1e8";
  g.font = `700 112px ${font}`;
  g.fillText(n, 128, 210);
  // Braille, as a real plaque carries it.
  g.fillStyle = "rgba(231,226,216,0.5)";
  for (let i = 0; i < 9; i++) {
    for (let j = 0; j < 3; j++) {
      if ((i * 7 + j * 3 + Number(n)) % 3 === 0) continue;
      g.beginPath();
      g.arc(68 + i * 15, 268 + j * 13, 3, 0, Math.PI * 2);
      g.fill();
    }
  }
  return tex(c);
}

/* ── The city through the window at the corridor's end ───────── */
export function city(dawn: boolean): THREE.CanvasTexture {
  const W = 1024;
  const H = 1200;
  const [c, g] = canvas(W, H);
  const sky = g.createLinearGradient(0, 0, 0, H * 0.72);
  if (dawn) {
    sky.addColorStop(0, "#33456f");
    sky.addColorStop(0.55, "#c98a72");
    sky.addColorStop(1, "#ffcf98");
  } else {
    sky.addColorStop(0, "#070b1d");
    sky.addColorStop(0.6, "#151a3a");
    sky.addColorStop(1, "#2c2546");
  }
  g.fillStyle = sky;
  g.fillRect(0, 0, W, H);
  if (dawn) {
    const sun = g.createRadialGradient(W * 0.62, H * 0.7, 0, W * 0.62, H * 0.7, W * 0.6);
    sun.addColorStop(0, "rgba(255,236,190,0.95)");
    sun.addColorStop(0.18, "rgba(255,196,130,0.55)");
    sun.addColorStop(1, "rgba(255,180,120,0)");
    g.fillStyle = sun;
    g.fillRect(0, 0, W, H);
  }
  const r = rng(dawn ? 77 : 76);
  // Three ranks of towers, the nearest darkest.
  for (let rank = 0; rank < 3; rank++) {
    const tone = dawn ? ["#6b5a63", "#463c49", "#231d27"][rank] : ["#0d1022", "#090b17", "#040509"][rank];
    let x = -20;
    while (x < W) {
      const w = 40 + r() * 110;
      const top = H * (0.5 + rank * 0.07) - r() * (220 - rank * 40);
      g.fillStyle = tone;
      g.fillRect(x, top, w, H - top);
      // Lit windows.
      const lit = dawn ? 0.05 : 0.22 + rank * 0.08;
      for (let wy = top + 10; wy < H - 20; wy += 14) {
        for (let wx = x + 6; wx < x + w - 6; wx += 11) {
          if (r() < lit) {
            g.fillStyle = r() < 0.7 ? `rgba(255,${200 + r() * 40},${140 + r() * 60},${0.55 + r() * 0.45})` : `rgba(200,220,255,${0.4 + r() * 0.4})`;
            g.fillRect(wx, wy, 5, 7);
          }
        }
      }
      x += w + 4 + r() * 18;
    }
  }
  if (!dawn) {
    // Out-of-focus lights in the street below.
    for (let i = 0; i < 60; i++) {
      const bx = r() * W;
      const by = H * 0.8 + r() * H * 0.2;
      const br = 6 + r() * 22;
      const b = g.createRadialGradient(bx, by, 0, bx, by, br);
      b.addColorStop(0, `rgba(255,${170 + r() * 60},${90 + r() * 80},${0.35 + r() * 0.4})`);
      b.addColorStop(1, "rgba(255,180,100,0)");
      g.fillStyle = b;
      g.fillRect(bx - br, by - br, br * 2, br * 2);
    }
  }
  return tex(c);
}

/* ── The hotel's key card ─────────────────────────────────────── */
export function keyCard(font: string): THREE.CanvasTexture {
  const [c, g] = canvas(512, 324);
  g.fillStyle = "#131315";
  g.fillRect(0, 0, 512, 324);
  grain(g, 512, 324, 8, 12);
  g.fillStyle = "#f59e0b";
  g.fillRect(0, 262, 512, 10);
  g.fillStyle = "#ece7dd";
  g.font = `700 30px ${font}`;
  (g as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = "6px";
  g.fillText("GRAND MARINA", 34, 66);
  (g as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = "0px";
  g.font = `500 18px "JetBrains Mono", ui-monospace, monospace`;
  g.fillStyle = "rgba(236,231,221,0.6)";
  g.fillText("ROOM KEY", 36, 104);
  g.fillStyle = "#ece7dd";
  g.font = `700 54px ${font}`;
  g.fillText("304", 34, 226);
  // Contactless mark.
  g.strokeStyle = "rgba(236,231,221,0.75)";
  g.lineWidth = 4;
  for (let i = 0; i < 3; i++) {
    g.beginPath();
    g.arc(420, 70, 14 + i * 12, -0.8, 0.8);
    g.stroke();
  }
  return tex(c);
}

/* ── Light the fittings throw, for additive planes ─────────────── */

/** A sconce's wash on the wall: light thrown up and down from the fitting. */
export function wash(): THREE.CanvasTexture {
  const [c, g] = canvas(256, 512);
  g.fillStyle = "#000";
  g.fillRect(0, 0, 256, 512);
  g.globalCompositeOperation = "lighter";
  for (const [y, h, a] of [
    [256, 250, 0.55],
    [256, 120, 0.4],
  ] as const) {
    const r = g.createRadialGradient(128, y, 0, 128, y, h);
    r.addColorStop(0, `rgba(255,214,160,${a})`);
    r.addColorStop(1, "rgba(255,214,160,0)");
    g.save();
    g.translate(128, y);
    g.scale(0.55, 1);
    g.translate(-128, -y);
    g.fillStyle = r;
    g.fillRect(0, 0, 256, 512);
    g.restore();
  }
  return tex(c);
}

/** A soft round pool of light, for the floor under a downlight. */
export function pool(): THREE.CanvasTexture {
  const [c, g] = canvas(256, 256);
  const r = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  r.addColorStop(0, "rgba(255,222,176,0.9)");
  r.addColorStop(0.45, "rgba(255,214,160,0.32)");
  r.addColorStop(1, "rgba(255,214,160,0)");
  g.fillStyle = r;
  g.fillRect(0, 0, 256, 256);
  return tex(c);
}

/** 304's far wall, lit by its lamps: brightest round the bedside lamp and falling off to the corners and
    the floor, so the open door shows a lit room rather than a slab of colour. A tint (the material's colour sets it). */
export function roomLight(): THREE.CanvasTexture {
  const [c, g] = canvas(256, 256);
  g.fillStyle = "rgb(92,84,76)";
  g.fillRect(0, 0, 256, 256);
  const r = g.createRadialGradient(128, 150, 0, 128, 150, 170);
  r.addColorStop(0, "rgba(255,250,240,1)");
  r.addColorStop(0.3, "rgba(255,240,218,0.78)");
  r.addColorStop(1, "rgba(255,240,218,0)");
  g.fillStyle = r;
  g.fillRect(0, 0, 256, 256);
  const f = g.createLinearGradient(0, 196, 0, 256);
  f.addColorStop(0, "rgba(40,28,18,0)");
  f.addColorStop(1, "rgba(30,20,12,0.7)");
  g.fillStyle = f;
  g.fillRect(0, 196, 256, 60);
  return tex(c);
}

/** The light from an open door, thrown across the corridor floor: a wedge, widest far from the door. */
export function wedge(): THREE.CanvasTexture {
  const [c, g] = canvas(256, 512);
  g.fillStyle = "#000";
  g.fillRect(0, 0, 256, 512);
  g.globalCompositeOperation = "lighter";
  // Feathered by stacking slightly wider, fainter copies.
  for (let k = 0; k < 10; k++) {
    const f = k / 9;
    const near = 70 - f * 26;
    const far = 18 - f * 16;
    const lg = g.createLinearGradient(0, 0, 0, 512);
    lg.addColorStop(0, `rgba(255,176,72,${0.13 - f * 0.009})`);
    lg.addColorStop(1, "rgba(255,176,72,0)");
    g.fillStyle = lg;
    g.beginPath();
    g.moveTo(near, 0);
    g.lineTo(256 - near, 0);
    g.lineTo(256 - far, 512);
    g.lineTo(far, 512);
    g.closePath();
    g.fill();
  }
  return tex(c);
}

/** One mote of dust, lit. */
export function dust(): THREE.CanvasTexture {
  const [c, g] = canvas(64, 64);
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, "rgba(255,240,210,1)");
  r.addColorStop(0.4, "rgba(255,220,170,0.35)");
  r.addColorStop(1, "rgba(255,220,170,0)");
  g.fillStyle = r;
  g.fillRect(0, 0, 64, 64);
  return tex(c);
}

/**
 * A guest's WhatsApp with the front desk, seen on the guest's phone: their
 * messages green on the right, the hotel's white on the left (drawn: WhatsApp
 * messaging is "next"). The hotel says only what the app's concierge says
 * (packages/shared/src/whatsapp-bot.ts in the Clavis repo: buttons and
 * keywords, no AI): "hi" gets three buttons, "towels" gets the hotel's own
 * list, the pick goes to housekeeping, and a thank-you gets no reply.
 */
export function chatScreen(): THREE.CanvasTexture {
  const [c, g] = canvas(720, 1480);
  const sans = `-apple-system, "Segoe UI", Roboto, sans-serif`;
  const mono = `"JetBrains Mono", monospace`;
  g.fillStyle = "#e9e2d8";
  g.fillRect(0, 0, 720, 1480);
  g.fillStyle = "#075e54";
  g.fillRect(0, 0, 720, 190);
  g.fillStyle = "#ffffff";
  g.beginPath();
  g.arc(84, 120, 38, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = "#f59e0b";
  g.beginPath();
  g.arc(84, 120, 12, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = "#ffffff";
  g.font = `600 34px ${sans}`;
  g.fillText("Grand Marina · Front desk", 140, 116);
  g.font = `400 24px ${sans}`;
  g.fillStyle = "rgba(255,255,255,0.75)";
  g.fillText("online", 140, 150);

  /** A message, as wide as its words. The time sits beside the last line; `foot` is a list's button. */
  const bubble = (text: string[], guest: boolean, y: number, time: string, foot?: string) => {
    const stamp = time + (guest ? " ✓✓" : "");
    g.font = `400 20px ${sans}`;
    const sw = g.measureText(stamp).width;
    g.font = `400 30px ${sans}`;
    const lw = text.map((t) => g.measureText(t).width);
    const w = Math.max(...lw, lw[lw.length - 1] + sw + 14) + 48;
    const body = 40 + text.length * 40;
    const h = body + (foot ? 64 : 0);
    const x = guest ? 720 - w - 30 : 30;
    g.fillStyle = guest ? "#dcf8c6" : "#ffffff";
    g.beginPath();
    g.roundRect(x, y, w, h, 18);
    g.fill();
    g.fillStyle = "#0f172a";
    text.forEach((t, i) => g.fillText(t, x + 24, y + 50 + i * 40));
    g.fillStyle = "rgba(15,23,42,0.45)";
    g.font = `400 20px ${sans}`;
    g.fillText(stamp, x + w - 24 - sw, y + body - 14);
    if (foot) {
      g.fillStyle = "rgba(15,23,42,0.1)";
      g.fillRect(x, y + body, w, 2);
      g.font = `600 26px ${sans}`;
      const fw = g.measureText(foot).width;
      const fx = x + (w - fw + 34) / 2;
      g.fillStyle = "#075e54";
      for (let i = 0; i < 3; i++) g.fillRect(fx - 34, y + body + 22 + i * 8, 20, 3);
      g.fillText(foot, fx, y + body + 42);
    }
    return y + h + 22;
  };
  /** Reply buttons, just under the hotel's message they belong to. */
  const buttons = (labels: string[], y: number) => {
    g.font = `600 26px ${sans}`;
    let x = 30;
    for (const l of labels) {
      const w = g.measureText(l).width + 48;
      g.fillStyle = "#ffffff";
      g.beginPath();
      g.roundRect(x, y - 16, w, 58, 16);
      g.fill();
      g.fillStyle = "#075e54";
      g.fillText(l, x + 24, y + 22);
      x += w + 10;
    }
    return y + 64;
  };
  /** A note on the chat, not a message: what the hotel did, or what this drawing is. */
  const chip = (text: string, y: number, drawn: boolean) => {
    g.font = `600 20px ${mono}`;
    const w = g.measureText(text).width + 60;
    const x = 360 - w / 2;
    g.fillStyle = drawn ? "rgba(255,255,255,0.72)" : "#fff7e6";
    g.beginPath();
    g.roundRect(x, y, w, 46, 23);
    g.fill();
    g.beginPath();
    g.arc(x + 24, y + 23, 6, 0, Math.PI * 2);
    if (drawn) {
      // The page's mark for a drawn thing (parts.tsx Caption): a dashed ring.
      g.strokeStyle = "#92400e";
      g.lineWidth = 2;
      g.setLineDash([3, 3]);
      g.stroke();
      g.setLineDash([]);
    } else {
      g.fillStyle = "#f59e0b";
      g.fill();
    }
    g.fillStyle = drawn ? "rgba(15,23,42,0.6)" : "#92400e";
    g.fillText(text, x + 40, y + 31);
    return y + 70;
  };
  let y = chip("NEXT · ILLUSTRATIVE", 214, true);
  y = bubble(["Hi"], true, y, "00:55");
  y = bubble(["Hi there — room 307.", "What can we do for you?"], false, y, "00:55");
  y = buttons(["Order food", "Housekeeping", "Help"], y);
  y = bubble(["Could we get two extra", "towels, please?"], true, y, "00:57");
  y = bubble(["What do you need in room 307?"], false, y, "00:57", "Choose");
  y = bubble(["Extra towels"], true, y, "00:57");
  y = bubble(["We've asked housekeeping for", "extra towels in room 307."], false, y, "00:57");
  y = chip("HOUSEKEEPING · ON THE BOARD", y, false);
  // Every word a thanks or filler, or the concierge would pass it to the desk.
  bubble(["Thank you so much!"], true, y, "01:04");

  // The message bar.
  g.fillStyle = "#f0ebe3";
  g.fillRect(0, 1366, 720, 114);
  g.fillStyle = "#ffffff";
  g.beginPath();
  g.roundRect(24, 1386, 580, 74, 37);
  g.fill();
  g.fillStyle = "rgba(15,23,42,0.4)";
  g.font = `400 28px ${sans}`;
  g.fillText("Message", 60, 1433);
  g.fillStyle = "#075e54";
  g.beginPath();
  g.arc(658, 1423, 37, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = "#ffffff";
  g.beginPath();
  g.roundRect(650, 1401, 16, 28, 8);
  g.fill();
  g.strokeStyle = "#ffffff";
  g.lineWidth = 3;
  g.beginPath();
  g.arc(658, 1421, 14, 0.15 * Math.PI, 0.85 * Math.PI);
  g.moveTo(658, 1435);
  g.lineTo(658, 1445);
  g.stroke();
  return tex(c);
}

/** The Clavis wordmark, as the finale's light forms it: the amber dot and the word. */
export function wordmark(font: string): THREE.CanvasTexture {
  const [c, g] = canvas(2048, 560);
  g.fillStyle = "#f59e0b";
  g.beginPath();
  g.arc(250, 300, 78, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = "#f5f1e8";
  g.font = `800 400px ${font}`;
  g.textBaseline = "alphabetic";
  (g as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = "-8px";
  g.fillText("Clavis", 400, 440);
  return tex(c);
}

/* ── The lobby ──────────────────────────────────────────────── */

/**
 * A passport's data page: ICAO Doc 9303's public specimen (the fictional
 * state of Utopia), the same one the page's Try section scans. A real
 * guest's ID never goes on a website.
 */
export function passport(font: string): THREE.CanvasTexture {
  const W = 880;
  const H = 620;
  const [c, g] = canvas(W, H);
  const bg = g.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, "#eef0e2");
  bg.addColorStop(1, "#e2e6d6");
  g.fillStyle = bg;
  g.fillRect(0, 0, W, H);
  // Guilloche: fine waves across the page.
  g.strokeStyle = "rgba(90,130,120,0.18)";
  g.lineWidth = 1;
  for (let k = 0; k < 40; k++) {
    g.beginPath();
    for (let x = 0; x <= W; x += 6) {
      const y = 20 + k * 14 + Math.sin(x * 0.03 + k * 0.7) * 6;
      if (x === 0) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    g.stroke();
  }
  g.fillStyle = "#3a4a5c";
  g.font = `700 22px ${font}`;
  g.fillText("PASSPORT  ·  PASSEPORT", 40, 46);
  g.textAlign = "right";
  g.fillText("UTOPIA", W - 40, 46);
  g.textAlign = "left";
  // The photograph.
  g.fillStyle = "#c9cfc4";
  g.fillRect(40, 80, 210, 270);
  g.fillStyle = "#9aa39a";
  g.beginPath();
  g.arc(145, 175, 52, 0, Math.PI * 2);
  g.fill();
  g.beginPath();
  g.ellipse(145, 320, 92, 70, 0, Math.PI, 0);
  g.fill();
  const field = (label: string, value: string, x: number, y: number) => {
    g.fillStyle = "#6b7a6e";
    g.font = `500 15px ${font}`;
    g.fillText(label, x, y);
    g.fillStyle = "#14202c";
    g.font = `700 24px ${font}`;
    g.fillText(value, x, y + 28);
  };
  field("Type / Code", "P   UTO", 290, 96);
  field("Passport No.", "L898902C3", 560, 96);
  field("Surname", "ERIKSSON", 290, 160);
  field("Given names", "ANNA MARIA", 290, 222);
  field("Nationality", "UTOPIAN", 290, 284);
  field("Date of birth", "12 AUG 74", 560, 284);
  field("Sex", "F", 290, 346);
  field("Place of birth", "ZENITH", 380, 346);
  field("Date of expiry", "15 APR 12", 600, 346);
  // The machine-readable zone.
  g.fillStyle = "#14202c";
  g.font = `600 27px "JetBrains Mono", ui-monospace, monospace`;
  g.fillText("P<UTOERIKSSON<<ANNA<MARIA<<<<<<<<<<<<<<<<<<<", 34, 520);
  g.fillText("L898902C36UTO7408122F1204159ZE184226B<<<<<10", 34, 566);
  return tex(c);
}

/** Onyx, lit from behind: the front desk's face. */
export function onyx(): THREE.CanvasTexture {
  const W = 1024;
  const H = 256;
  const [c, g] = canvas(W, H);
  const bg = g.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, "#f7c98a");
  bg.addColorStop(0.5, "#e9a95c");
  bg.addColorStop(1, "#c98238");
  g.fillStyle = bg;
  g.fillRect(0, 0, W, H);
  const r = rng(91);
  for (let k = 0; k < 70; k++) {
    g.strokeStyle = r() < 0.6 ? `rgba(120,64,20,${0.08 + r() * 0.18})` : `rgba(255,236,200,${0.1 + r() * 0.25})`;
    g.lineWidth = 1 + r() * 5;
    g.beginPath();
    let x = r() * W;
    let y = r() * H;
    g.moveTo(x, y);
    for (let i = 0; i < 6; i++) {
      const nx = x + (r() - 0.3) * 260;
      const ny = y + (r() - 0.5) * 120;
      g.quadraticCurveTo(x + (r() - 0.5) * 140, y + (r() - 0.5) * 80, nx, ny);
      x = nx;
      y = ny;
    }
    g.stroke();
  }
  grain(g, W, H, 10, 92);
  const t = tex(c);
  t.wrapS = THREE.RepeatWrapping;
  return t;
}

/** The lobby floor: dark terrazzo in large slabs. */
export function terrazzo(): THREE.CanvasTexture {
  const S = 1024;
  const [c, g] = canvas(S, S);
  g.fillStyle = "#1b1a19";
  g.fillRect(0, 0, S, S);
  const r = rng(61);
  for (let i = 0; i < 2600; i++) {
    const v = r();
    g.fillStyle = v < 0.5 ? `rgba(200,190,175,${0.12 + r() * 0.2})` : v < 0.8 ? `rgba(120,96,70,${0.2 + r() * 0.2})` : `rgba(0,0,0,${0.3})`;
    const s = 1 + r() * 4;
    g.fillRect(r() * S, r() * S, s, s * (0.6 + r() * 0.8));
  }
  g.strokeStyle = "rgba(0,0,0,0.55)";
  g.lineWidth = 3;
  g.strokeRect(1.5, 1.5, S - 3, S - 3);
  grain(g, S, S, 8, 62);
  const t = tex(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

/** The hotel's name in brass, lit from behind. */
export function sign(font: string): THREE.CanvasTexture {
  const [c, g] = canvas(2048, 256);
  const gr = g.createLinearGradient(0, 40, 0, 216);
  gr.addColorStop(0, "#fff1cf");
  gr.addColorStop(0.5, "#f2c779");
  gr.addColorStop(1, "#c9923e");
  g.fillStyle = gr;
  g.font = `600 150px ${font}`;
  g.textAlign = "center";
  g.textBaseline = "middle";
  (g as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = "38px";
  g.fillText("GRAND MARINA", 1024, 132);
  return tex(c);
}

/** A lift's floor indicator, one digit. */
export function digit(n: string): THREE.CanvasTexture {
  const [c, g] = canvas(128, 128);
  g.fillStyle = "#060606";
  g.fillRect(0, 0, 128, 128);
  g.fillStyle = "#ffb347";
  g.font = `700 96px "JetBrains Mono", ui-monospace, monospace`;
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText(n, 64, 70);
  return tex(c);
}

/** The lounge rug: deep rust, a quiet border. */
export function rug(): THREE.CanvasTexture {
  const [c, g] = canvas(1024, 640);
  g.fillStyle = "#3a1f17";
  g.fillRect(0, 0, 1024, 640);
  grain(g, 1024, 640, 26, 71);
  g.strokeStyle = "rgba(214,160,96,0.45)";
  g.lineWidth = 4;
  g.strokeRect(40, 40, 944, 560);
  g.strokeStyle = "rgba(214,160,96,0.25)";
  g.lineWidth = 2;
  g.strokeRect(60, 60, 904, 520);
  return tex(c);
}

/** A large painting for the lobby wall: warm fields of colour. */
export function painting(): THREE.CanvasTexture {
  const [c, g] = canvas(768, 1024);
  g.fillStyle = "#2a1a14";
  g.fillRect(0, 0, 768, 1024);
  const band = (y: number, h: number, col: string) => {
    const gr = g.createLinearGradient(0, y, 0, y + h);
    gr.addColorStop(0, "rgba(0,0,0,0)");
    gr.addColorStop(0.12, col);
    gr.addColorStop(0.88, col);
    gr.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = gr;
    g.fillRect(50, y, 668, h);
  };
  band(60, 420, "rgba(196,92,48,0.9)");
  band(500, 180, "rgba(240,168,88,0.85)");
  band(700, 270, "rgba(92,44,36,0.95)");
  grain(g, 768, 1024, 18, 81);
  return tex(c);
}
