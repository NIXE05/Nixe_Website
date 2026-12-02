/**
 * Prints the Clavis directors' visiting cards from their pages (/clavis/team/<slug>), as the printer gets them:
 *
 *   PLAYWRIGHT_CORE=/path/to/node_modules/playwright-core \
 *   node tools/clavis-cards/build.mjs [--base=http://localhost:3000] [slug …]
 *
 * For each director: out/<slug>.pdf, two pages (front, back) at the bleed size, 91 × 61 mm (85 × 55 mm trimmed, 3 mm
 * bleed all round), vector, fonts embedded, RGB. (No PNGs: an element screenshot is cut to whole CSS pixels, and 61 mm
 * is 230.55 of them, so the faces came out with a strip of the next one or of the page.)
 * The page's print CSS lays the faces out (app/clavis/clavis.css, "Print"), so a card prints exactly as it is drawn on
 * screen. It needs the site running (`pnpm dev` or `pnpm build && pnpm start`) at --base. CHROME=<path> uses that
 * browser instead of Playwright's own Chromium.
 */
import { createRequire } from "node:module";
import { mkdir } from "node:fs/promises";
import { join } from "node:path";

const require = createRequire(import.meta.url);
const core = process.env.PLAYWRIGHT_CORE;
if (!core) throw new Error("Set PLAYWRIGHT_CORE to a playwright-core folder (see the header).");
const { chromium } = require(core);

const args = process.argv.slice(2);
const base = (args.find((a) => a.startsWith("--base="))?.slice(7) ?? "http://localhost:3000").replace(/\/$/, "");
const SLUGS = ["akash", "abishek", "sivaram", "harish"];
const slugs = args.filter((a) => !a.startsWith("--"));
const out = join(import.meta.dirname, "out");
await mkdir(out, { recursive: true });

const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined });
const page = await browser.newPage({ viewport: { width: 1200, height: 900 } });
for (const slug of slugs.length ? slugs : SLUGS) {
  const res = await page.goto(`${base}/clavis/team/${slug}`, { waitUntil: "load" });
  if (!res?.ok()) throw new Error(`${slug}: ${res?.status()} from ${base}`);
  await page.emulateMedia({ media: "print" });
  await page.evaluate(() => document.fonts.ready);
  await page.pdf({ path: join(out, `${slug}.pdf`), width: "91mm", height: "61mm", printBackground: true, margin: { top: 0, right: 0, bottom: 0, left: 0 } });
  await page.emulateMedia({ media: "screen" });
  console.log(`${slug}: ${slug}.pdf`);
}
await browser.close();
