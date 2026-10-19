import * as THREE from "three";

/**
 * Every surface on the night desk, drawn on canvases: the walnut, the guest
 * register's pages in a receptionist's hand, the kitchen chits, a photocopied
 * passport, a Form C filled in by hand, the brass key fobs, the phone's
 * WhatsApp screen, the desk clock at 01:01.
 *
 * All of it is illustrative: the hotel ("Grand Marina"), the guests and the
 * numbers are invented, and the passport is ICAO Doc 9303's public specimen
 * (Utopia, a fictional state). The handwriting is Caveat (layout.tsx).
 */

const INK = "#1c2747"; // fountain-pen blue-black
const RED = "#b3261e";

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

/** Deterministic noise, so the desk looks the same on every visit. */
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

/* ── The desk: polished walnut ──────────────────────────────── */
export function wood(): THREE.CanvasTexture {
  const [c, g] = canvas(2048, 1024);
  const base = g.createLinearGradient(0, 0, 0, 1024);
  base.addColorStop(0, "#3a2414");
  base.addColorStop(0.5, "#2c1a0e");
  base.addColorStop(1, "#33200f");
  g.fillStyle = base;
  g.fillRect(0, 0, 2048, 1024);
  const r = rng(11);
  // Long grain: wavy strokes along x.
  for (let k = 0; k < 520; k++) {
    const y0 = r() * 1024;
    const amp = 4 + r() * 18;
    const freq = 0.002 + r() * 0.004;
    const ph = r() * 6.28;
    g.strokeStyle = r() < 0.5 ? `rgba(18,9,3,${0.08 + r() * 0.18})` : `rgba(120,72,36,${0.05 + r() * 0.1})`;
    g.lineWidth = 0.6 + r() * 2.4;
    g.beginPath();
    for (let x = 0; x <= 2048; x += 16) {
      const y = y0 + Math.sin(x * freq + ph) * amp + Math.sin(x * freq * 3.1 + ph) * amp * 0.25;
      if (x === 0) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    g.stroke();
  }
  // A few knots.
  for (let k = 0; k < 5; k++) {
    const x = r() * 2048;
    const y = r() * 1024;
    for (let i = 0; i < 9; i++) {
      g.strokeStyle = `rgba(20,10,4,${0.12})`;
      g.lineWidth = 1.2;
      g.beginPath();
      g.ellipse(x, y, 10 + i * 7, 3 + i * 2.4, 0, 0, Math.PI * 2);
      g.stroke();
    }
  }
  grain(g, 2048, 1024, 10, 3);
  const t = tex(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(1.6, 1.6);
  return t;
}

/* ── Paper ──────────────────────────────────────────────────── */
function paper(g: CanvasRenderingContext2D, w: number, h: number, tone = "#efe6d1", seed = 5) {
  g.fillStyle = tone;
  g.fillRect(0, 0, w, h);
  const vg = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.2, w / 2, h / 2, Math.max(w, h) * 0.75);
  vg.addColorStop(0, "rgba(255,255,255,0)");
  vg.addColorStop(1, "rgba(120,90,40,0.18)");
  g.fillStyle = vg;
  g.fillRect(0, 0, w, h);
  grain(g, w, h, 14, seed);
}

function hand(g: CanvasRenderingContext2D, font: string, size: number, text: string, x: number, y: number, color = INK, rot = 0) {
  g.save();
  g.translate(x, y);
  g.rotate(rot);
  g.font = `700 ${size}px ${font}`;
  g.fillStyle = color;
  g.textBaseline = "alphabetic";
  g.fillText(text, 0, 0);
  g.restore();
}

function strike(g: CanvasRenderingContext2D, x: number, y: number, w: number, color = INK) {
  g.strokeStyle = color;
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(x, y);
  g.bezierCurveTo(x + w * 0.3, y - 4, x + w * 0.7, y + 3, x + w, y - 2);
  g.stroke();
}

type Row = [string, string, string, string, string, string];

/** A page of the guest register: printed rules, a receptionist's entries. */
export function registerPage(font: string, side: "left" | "right" | "blank"): THREE.CanvasTexture {
  const W = 1024;
  const H = 1400;
  const [c, g] = canvas(W, H);
  paper(g, W, H, "#efe5cf", side === "left" ? 5 : side === "right" ? 6 : 8);
  // Printed furniture: title, columns, rules.
  g.fillStyle = "rgba(110,40,30,0.85)";
  g.font = `600 30px Georgia, serif`;
  g.fillText(side === "left" ? "GUEST REGISTER" : "GRAND MARINA", 70, 96);
  g.font = `500 20px Georgia, serif`;
  g.fillStyle = "rgba(80,60,40,0.75)";
  const cols = [70, 180, 270, 560, 700, 820];
  ["Date", "Room", "Guest", "From", "Adv.", "Remarks"].forEach((h, i) => g.fillText(h, cols[i], 160));
  g.strokeStyle = "rgba(60,90,160,0.28)";
  g.lineWidth = 1.5;
  for (let y = 180; y < H - 60; y += 64) {
    g.beginPath();
    g.moveTo(50, y);
    g.lineTo(W - 40, y);
    g.stroke();
  }
  g.strokeStyle = "rgba(190,40,40,0.35)";
  g.lineWidth = 2;
  cols.slice(1).forEach((x) => {
    g.beginPath();
    g.moveTo(x - 14, 130);
    g.lineTo(x - 14, H - 60);
    g.stroke();
  });

  const rows: Row[] =
    side === "left"
      ? [
          ["18/10", "101", "R. Kumar", "Chennai", "2,000", "paid cash"],
          ["18/10", "104", "S. Iyer", "Madurai", "—", "GST bill?"],
          ["18/10", "207", "Mehta family (4)", "Mumbai", "5,000", "extra bed ✓"],
          ["18/10", "302", "J. Thomas", "Kochi", "1,500", "late chk-out"],
          ["18/10", "106", "walk-in", "—", "?", "ask Ravi"],
          ["18/10", "203", "P. Nair", "Pune", "3,000", ""],
          ["18/10", "301", "Desai", "Surat", "—", "no-show?"],
        ]
      : side === "right"
        ? [
            ["19/10", "304", "A. Eriksson", "Utopia", "3,700", "passport copy!"],
            ["19/10", "105", "Sharma", "Delhi", "—", "early chk-in"],
            ["19/10", "208", "TechCorp ×2", "B'lore", "bill co.", "GST no.?"],
            ["19/10", "306", "K. Menon", "Kozhikode", "2,500", ""],
            ["19/10", "102", "L. D'Souza", "Goa", "1,000", "cheque"],
          ]
        : [];
  rows.forEach((row, i) => {
    const y = 226 + i * 64;
    row.forEach((cell, k) => {
      if (!cell) return;
      const wob = Math.sin(i * 3 + k) * 0.012;
      hand(g, font, k === 2 ? 40 : 36, cell, cols[k] + 2, y + Math.sin(i + k) * 2, INK, wob);
    });
  });
  if (side === "left") {
    strike(g, 270, 226 + 4 * 64 - 12, 120);
    hand(g, font, 34, "→ 105", 400, 226 + 4 * 64, RED, -0.04);
    // A coffee ring.
    g.strokeStyle = "rgba(110,70,30,0.28)";
    g.lineWidth = 9;
    g.beginPath();
    g.arc(760, 1060, 92, 0.3, Math.PI * 2 - 0.4);
    g.stroke();
    g.strokeStyle = "rgba(110,70,30,0.14)";
    g.lineWidth = 3;
    g.beginPath();
    g.arc(760, 1060, 80, 0, Math.PI * 2);
    g.stroke();
  }
  if (side === "right") {
    g.strokeStyle = RED;
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(818, 236);
    g.lineTo(1000, 232);
    g.stroke();
    hand(g, font, 34, "Form C before tonight!!", 560, 600, RED, -0.05);
    hand(g, font, 30, "total? — check with accounts", 140, 980, INK, 0.02);
  }
  return tex(c);
}

/** A kitchen order chit (KOT), handwritten. */
export function chit(font: string, lines: string[], seed: number): THREE.CanvasTexture {
  const [c, g] = canvas(360, 480);
  paper(g, 360, 480, "#f6f1e3", seed);
  g.fillStyle = "rgba(60,60,60,0.8)";
  g.font = `600 22px Georgia, serif`;
  g.fillText("K.O.T.", 24, 44);
  g.strokeStyle = "rgba(60,60,60,0.4)";
  g.setLineDash([6, 6]);
  g.beginPath();
  g.moveTo(20, 60);
  g.lineTo(340, 60);
  g.stroke();
  g.setLineDash([]);
  lines.forEach((l, i) => hand(g, font, i === 0 ? 40 : 34, l, 26, 112 + i * 54, INK, Math.sin(i + seed) * 0.02));
  return tex(c);
}

/** A photocopy of the specimen passport's data page, with a note in red. */
export function photocopy(font: string): THREE.CanvasTexture {
  const [c, g] = canvas(1050, 1485);
  paper(g, 1050, 1485, "#f2f2ee", 21);
  g.save();
  g.translate(150, 180);
  g.rotate(-0.025);
  // The copied page: greys only, crushed like a copier does.
  g.fillStyle = "#d4d4d0";
  g.fillRect(0, 0, 760, 520);
  g.fillStyle = "#9a9a96";
  g.fillRect(40, 90, 200, 260);
  g.fillStyle = "#6f6f6b";
  g.beginPath();
  g.arc(140, 190, 52, 0, Math.PI * 2);
  g.fill();
  g.fillRect(70, 260, 140, 90);
  g.fillStyle = "#3b3b38";
  g.font = `600 26px Georgia, serif`;
  g.fillText("PASSPORT · UTOPIA", 40, 56);
  g.font = `500 20px Arial, sans-serif`;
  const F: [string, string][] = [
    ["Surname", "ERIKSSON"],
    ["Given names", "ANNA MARIA"],
    ["Nationality", "UTOPIAN"],
    ["Date of birth", "12 AUG 74"],
    ["Passport no.", "L898902C3"],
  ];
  F.forEach(([k, v], i) => {
    g.fillStyle = "#6a6a66";
    g.fillText(k, 280, 110 + i * 56);
    g.fillStyle = "#2b2b28";
    g.font = `700 24px Arial, sans-serif`;
    g.fillText(v, 280, 134 + i * 56);
    g.font = `500 20px Arial, sans-serif`;
  });
  g.font = `600 22px "Courier New", monospace`;
  g.fillStyle = "#2b2b28";
  g.fillText("P<UTOERIKSSON<<ANNA<MARIA<<<<<<<<<<<<<", 40, 440);
  g.fillText("L898902C36UTO7408122F1204159ZE184226B<<", 40, 476);
  g.font = `800 92px Arial, sans-serif`;
  g.fillStyle = "rgba(60,60,60,0.18)";
  g.save();
  g.translate(380, 300);
  g.rotate(-0.3);
  g.fillText("SPECIMEN", -230, 30);
  g.restore();
  g.restore();
  // Copier streaks.
  const r = rng(4);
  for (let k = 0; k < 14; k++) {
    g.fillStyle = `rgba(0,0,0,${0.02 + r() * 0.04})`;
    g.fillRect(0, r() * 1485, 1050, 1 + r() * 3);
  }
  hand(g, font, 56, "Form C — within 24 hrs!", 170, 860, RED, -0.06);
  g.strokeStyle = RED;
  g.lineWidth = 4;
  g.beginPath();
  g.ellipse(560, 820, 360, 80, -0.06, 0, Math.PI * 2);
  g.stroke();
  hand(g, font, 44, "room 304 · arr. 19/10 · 11:00", 170, 1000, INK, 0.01);
  return tex(c);
}

/** Form C, the FRRO's arrival form, half filled in by hand. */
export function formC(font: string, filled = true): THREE.CanvasTexture {
  const [c, g] = canvas(1050, 1485);
  paper(g, 1050, 1485, "#f7f5ee", 31);
  g.fillStyle = "#222";
  g.font = `700 40px Georgia, serif`;
  g.fillText("FORM C", 80, 120);
  g.font = `500 22px Georgia, serif`;
  g.fillStyle = "#444";
  g.fillText("Arrival of a foreign national at the hotel", 80, 160);
  const fields = ["Name in full", "Nationality", "Passport no.", "Date of birth", "Date of arrival in India", "Arrived at hotel on", "Address in India", "Proposed duration of stay"];
  fields.forEach((f, i) => {
    const y = 260 + i * 130;
    g.fillStyle = "#555";
    g.font = `500 24px Georgia, serif`;
    g.fillText(`${i + 1}. ${f}`, 80, y);
    g.strokeStyle = "rgba(0,0,0,0.35)";
    g.lineWidth = 1.5;
    g.beginPath();
    g.moveTo(80, y + 62);
    g.lineTo(970, y + 62);
    g.stroke();
  });
  if (!filled) return tex(c);
  hand(g, font, 52, "Anna Maria Ericson", 100, 260 + 50, INK, 0.01);
  strike(g, 96, 260 + 36, 430);
  hand(g, font, 52, "Eriksson", 560, 260 + 52, RED, -0.03);
  hand(g, font, 50, "Utopian", 100, 390 + 50, INK, 0);
  hand(g, font, 50, "L89890?", 100, 520 + 50, INK, 0.02);
  hand(g, font, 46, "check copy", 420, 520 + 50, RED, -0.04);
  hand(g, font, 50, "12/8/74", 100, 650 + 50, INK, 0);
  return tex(c);
}

/** One brass key fob, with its room number. */
export function fob(n: string): THREE.CanvasTexture {
  const [c, g] = canvas(256, 256);
  const r = g.createRadialGradient(100, 90, 10, 128, 128, 140);
  r.addColorStop(0, "#f4d58a");
  r.addColorStop(0.5, "#c9a24a");
  r.addColorStop(1, "#7a5a1e");
  g.fillStyle = r;
  g.fillRect(0, 0, 256, 256);
  g.fillStyle = "rgba(60,38,8,0.9)";
  g.font = `800 96px Georgia, serif`;
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText(n, 128, 136);
  return tex(c);
}

/** The guest's phone: WhatsApp with the front desk. */
export function chatScreen(): THREE.CanvasTexture {
  const [c, g] = canvas(720, 1480);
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
  g.font = `600 34px -apple-system, "Segoe UI", Roboto, sans-serif`;
  g.fillText("Grand Marina · Front desk", 140, 116);
  g.font = `400 24px -apple-system, "Segoe UI", Roboto, sans-serif`;
  g.fillStyle = "rgba(255,255,255,0.75)";
  g.fillText("online", 140, 150);
  const bubble = (text: string[], out: boolean, y: number, time: string) => {
    const w = 470;
    const h = 40 + text.length * 40;
    const x = out ? 720 - w - 30 : 30;
    g.fillStyle = out ? "#dcf8c6" : "#ffffff";
    g.beginPath();
    g.roundRect(x, y, w, h, 18);
    g.fill();
    g.fillStyle = "#0f172a";
    g.font = `400 30px -apple-system, "Segoe UI", Roboto, sans-serif`;
    text.forEach((t, i) => g.fillText(t, x + 24, y + 50 + i * 40));
    g.fillStyle = "rgba(15,23,42,0.45)";
    g.font = `400 20px -apple-system, "Segoe UI", Roboto, sans-serif`;
    g.fillText(time + (out ? " ✓✓" : ""), x + w - (out ? 130 : 90), y + h - 14);
    return y + h + 22;
  };
  const chip = (text: string, y: number, done: boolean) => {
    g.font = `600 20px "JetBrains Mono", monospace`;
    const w = g.measureText(text).width + 60;
    const x = 360 - w / 2;
    g.fillStyle = done ? "rgba(15,23,42,0.07)" : "#fff7e6";
    g.beginPath();
    g.roundRect(x, y, w, 46, 23);
    g.fill();
    g.fillStyle = done ? "#16a34a" : "#f59e0b";
    g.beginPath();
    g.arc(x + 24, y + 23, 6, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = done ? "rgba(15,23,42,0.6)" : "#92400e";
    g.fillText(text, x + 40, y + 31);
    return y + 70;
  };
  let y = 240;
  y = bubble(["Hi! What time is breakfast?"], false, y, "07:58");
  y = bubble(["Good morning! 7 to 10:30 in", "the restaurant, ground floor. ☕"], true, y, "07:58");
  y = chip("ANSWERED AUTOMATICALLY", y, true);
  y = bubble(["Could we get two extra", "towels in 304?"], false, y, "08:02");
  y = bubble(["On its way. Housekeeping", "has it as ticket #418."], true, y, "08:02");
  y = chip("TICKET #418 · HOUSEKEEPING", y, false);
  bubble(["Got them, thank you!"], false, y, "08:09");
  return tex(c);
}

/** The desk clock: 01:01, when the night audit runs. */
export function clockFace(): THREE.CanvasTexture {
  const [c, g] = canvas(512, 512);
  const r = g.createRadialGradient(256, 230, 20, 256, 256, 256);
  r.addColorStop(0, "#fbf7ec");
  r.addColorStop(1, "#d9d1bd");
  g.fillStyle = r;
  g.fillRect(0, 0, 512, 512);
  g.translate(256, 256);
  g.fillStyle = "#1a1a1a";
  g.font = `600 52px Georgia, serif`;
  g.textAlign = "center";
  g.textBaseline = "middle";
  for (let i = 1; i <= 12; i++) {
    const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
    g.fillText(String(i), Math.cos(a) * 180, Math.sin(a) * 180);
  }
  const hand2 = (a: number, len: number, w: number, color: string) => {
    g.save();
    g.rotate(a);
    g.strokeStyle = color;
    g.lineWidth = w;
    g.lineCap = "round";
    g.beginPath();
    g.moveTo(0, 18);
    g.lineTo(0, -len);
    g.stroke();
    g.restore();
  };
  hand2((1 + 1 / 60) / 12 * Math.PI * 2, 110, 12, "#1a1a1a");
  hand2((1 / 60) * Math.PI * 2, 170, 7, "#1a1a1a");
  hand2((30 / 60) * Math.PI * 2, 180, 3, "#b3261e");
  g.fillStyle = "#1a1a1a";
  g.beginPath();
  g.arc(0, 0, 14, 0, Math.PI * 2);
  g.fill();
  return tex(c);
}

/** The audit's stamp, in the product's amber. */
export function stamp(): THREE.CanvasTexture {
  const [c, g] = canvas(1024, 400);
  g.strokeStyle = "rgba(245,158,11,0.95)";
  g.lineWidth = 14;
  g.beginPath();
  g.roundRect(30, 40, 964, 320, 30);
  g.stroke();
  g.lineWidth = 4;
  g.beginPath();
  g.roundRect(60, 70, 904, 260, 20);
  g.stroke();
  g.fillStyle = "rgba(245,158,11,0.95)";
  g.font = `800 120px Arial, sans-serif`;
  g.textAlign = "center";
  g.fillText("DAY CLOSED", 512, 210);
  g.font = `700 52px "Courier New", monospace`;
  g.fillText("NIGHT AUDIT · 01:01", 512, 300);
  // Ink that didn't take.
  g.globalCompositeOperation = "destination-out";
  const r = rng(9);
  for (let k = 0; k < 900; k++) {
    g.fillStyle = `rgba(0,0,0,${r() * 0.7})`;
    g.fillRect(r() * 1024, r() * 400, 2 + r() * 6, 2 + r() * 6);
  }
  return tex(c);
}

/** A soft round sprite for the dust in the lamp's light. */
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

/** The lamp's beam: bright at the shade, gone by the desk. */
export function beam(): THREE.CanvasTexture {
  const [c, g] = canvas(4, 256);
  const r = g.createLinearGradient(0, 0, 0, 256);
  r.addColorStop(0, "rgba(255,214,150,0.9)");
  r.addColorStop(0.6, "rgba(255,200,130,0.25)");
  r.addColorStop(1, "rgba(255,200,130,0)");
  g.fillStyle = r;
  g.fillRect(0, 0, 4, 256);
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
