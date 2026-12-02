import assert from "node:assert/strict";
import { test } from "node:test";

import { DIRECTORS, teamUrl, vcard, type Director } from "./directors.ts";
import { drumRun } from "./acts/arriving.ts";
import { CAP, CRAFT, LAND, setName } from "./acts/stage.ts";
import { HOME, REGIONS, arcPoints, regionOf, unitOf } from "./acts/world.ts";
import { LETTERS, SEAL_R, monogram } from "./letters.ts";

const octets = (s: string) => new TextEncoder().encode(s).length;

test("the URLs printed on the cards never change", () => {
  // These are on paper. A renamed slug ("abhishek") would break a printed QR code: never edit this list.
  assert.deepEqual(
    DIRECTORS.map((d) => teamUrl(d.slug)),
    [
      "https://nixe.in/clavis/team/akash",
      "https://nixe.in/clavis/team/abishek",
      "https://nixe.in/clavis/team/sivaram",
      "https://nixe.in/clavis/team/harish",
    ],
  );
});

test("every monogram is drawable and sits inside its seal", () => {
  for (const d of DIRECTORS) {
    for (const l of d.initials) assert.ok(LETTERS[l], `${d.name}: no strokes for ${l}`);
    const { w, strokes } = monogram(d.initials);
    assert.ok(strokes.length >= 2);
    // The ink box (w × 100), centred in the ring, clears it by a margin.
    assert.ok(Math.hypot(w / 2, 50) < SEAL_R - 12, `${d.name}: ${w} wide is too wide for the seal`);
  }
});

test("a vCard is 3.0, CRLF, escaped, and folded to 75 octets without losing anything", () => {
  const d: Director = {
    ...DIRECTORS[0],
    role: "Director, Lead developer; Clavis",
    phone: "+919876543210",
    email: "someone@example.com",
    linkedin: "https://www.linkedin.com/in/a-very-long-profile-name-that-runs-past-seventy-five-octets-for-sure/",
  };
  const v = vcard(d);
  assert.ok(v.startsWith("BEGIN:VCARD\r\nVERSION:3.0\r\n"));
  assert.ok(v.endsWith("END:VCARD\r\n"));
  assert.ok(!/[^\r]\n/.test(v), "bare LF");
  for (const line of v.split("\r\n")) assert.ok(octets(line) <= 75, `${octets(line)} octets: ${line}`);
  const unfolded = v.replace(/\r\n /g, "");
  assert.ok(unfolded.includes("TITLE:Director\\, Lead developer\\; Clavis\r\n"));
  assert.ok(unfolded.includes(`item1.URL:${d.linkedin}\r\nitem1.X-ABLabel:LinkedIn\r\n`));
  assert.ok(unfolded.includes("TEL;TYPE=CELL,VOICE:+919876543210\r\n"));
});

test("a vCard leaves out what the owner has not supplied", () => {
  const { phone, whatsapp, email, linkedin, site, ...bare } = DIRECTORS[3];
  void [phone, whatsapp, email, linkedin, site];
  const v = vcard(bare);
  assert.ok(!v.includes("TEL"));
  assert.ok(!v.includes("EMAIL"));
  assert.ok(v.includes("FN:Harish Sivaram\r\n"));
  // Multi-byte characters survive folding whole.
  assert.ok(v.replace(/\r\n /g, "").includes("TITLE:Co-Founder · UI/UX · Security Researcher\r\n"));
});

test("every person has a craft, and the stage has a time for each", () => {
  for (const d of DIRECTORS) {
    const c = CRAFT[d.slug];
    assert.ok(c, d.slug);
    assert.ok(LAND[c.act] > 1000, d.slug);
  }
  assert.equal(new Set(DIRECTORS.map((d) => CRAFT[d.slug].act)).size, DIRECTORS.length, "four different crafts");
});

test("a flap only turns forward, round the drum, to its letter", () => {
  assert.deepEqual(drumRun(" ", "C"), ["A", "B", "C"]);
  assert.deepEqual(drumRun("C", "C"), []);
  assert.equal(drumRun("Z", "A").at(-1), "A");
  assert.ok(!drumRun("Z", "A").includes("B"), "Z to A goes on round, not back");
  assert.equal(drumRun(" ", "·").at(-1), "·");
});

test("Sivaram's arcs go where his bio says: India, Europe and the US, from Coimbatore", () => {
  assert.deepEqual(
    REGIONS.map((r) => r.name),
    ["India", "Europe", "the US"],
  );
  assert.equal(regionOf("IN", 77), 1);
  assert.equal(regionOf("FR", 2), 2);
  assert.equal(regionOf("RU", 37), 2);
  assert.equal(regionOf("RU", 100), 0);
  assert.equal(regionOf("US", -98), 3);
  assert.equal(regionOf("CN", 116), 0);
  const home = unitOf(HOME.lat, HOME.lon);
  for (const r of REGIONS) {
    const pts = arcPoints(home, unitOf(r.lat, r.lon), 51);
    const len = (i: number) => Math.hypot(pts[i * 3], pts[i * 3 + 1], pts[i * 3 + 2]);
    assert.ok(Math.abs(len(0) - 1) < 1e-6 && Math.abs(len(50) - 1) < 1e-6, `${r.name}: leaves and lands on the ground`);
    assert.ok(len(25) > 1.05, `${r.name}: rises in between`);
  }
});

test("a name is set inside its box, the last name no wider than the box", () => {
  const width = (t: string) => t.length * 0.72;
  for (const d of DIRECTORS)
    for (const box of [
      { x: 86, y: 153, w: 1267, h: 396 },
      { x: 20, y: 143, w: 350, h: 253 },
    ]) {
      const s = setName(width, d.given.toUpperCase(), d.family.toUpperCase(), box);
      assert.ok(s.y1 - CAP * s.s1 >= box.y - 0.5, `${d.slug}: top`);
      assert.ok(s.y2 <= box.y + box.h + 0.5, `${d.slug}: bottom`);
      assert.ok(width(d.given) * s.s1 <= box.w + 0.5 && width(d.family) * s.s2 <= box.w + 0.5, `${d.slug}: width`);
    }
});
