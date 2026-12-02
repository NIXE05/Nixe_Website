/**
 * Renders the Clavis Hotel model's pictures for /clavis: the model itself
 * (public/apps/clavis/model/) and the walk through it at eye level, its
 * stills and its clips (public/apps/clavis/walk/<framing>/).
 *
 *   PLAYWRIGHT_CORE=/path/to/node_modules/playwright-core \
 *   CHROME="/path/to/Google Chrome for Testing" \
 *   node tools/clavis-model/build.mjs [name …] [--samples=N] [--preview=dir] [--dry]
 *
 * A name is a picture's own (exterior-night, wide/desk, wide/enter,
 * wide/live-desk) or the start of several (wide/). With no names it renders
 * everything; --dry lists them. A clip is rendered frame by frame and encoded
 * twice with ffmpeg, as it plays and backwards (<name>.mp4, <name>-r.mp4),
 * since a browser cannot play a video in reverse. A place's film
 * (live-<place>.mp4: what moves there while the camera rests) is rendered the
 * same way, but only the part of the still that moves, at the still's size.
 *
 * While working on a scene: --preview=dir also writes a PNG of each picture
 * over the page's ground (--bg=#0b1220), --box=x,y,w,h renders only that part
 * of the viewBox, --scale=N changes the pixels per unit, --drop=a,b leaves
 * those materials out, --out=dir writes somewhere other than public/,
 * --pose='{"pos":[…],"look":[…],"fov":40}' moves a still's camera, and
 * --sheet=N lays every Nth frame of a clip or a film out as one PNG in the
 * preview directory instead of encoding it. --tmp=dir is where frames go.
 * --film-samples=N draws a film's frames from fewer samples, to look at it
 * while working on it (render.js `film`), and --check has a film say how far
 * its first frame is from its still, drawn again on its own (it should be 0;
 * with --sheet=9999 nothing else is drawn).
 *
 * The scenes come from app/clavis/_components/marina/model/scene.ts (plain
 * data, the same sizes the page lays its overlays out with). Each is drawn by
 * render.js in a real browser (it needs a GPU: on a Mac, Chrome with
 * --use-angle=metal).
 */
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import { createServer } from "node:http";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { extname, join, normalize, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { LIVE, liveEdge } from "../../app/clavis/_components/marina/model/live.ts";
import { LIVE_FILMS, RENDERS, SHOTS, WALK_SCENES } from "../../app/clavis/_components/marina/model/scene.ts";
import { CLIPS, CLIP_IDS, FPS, clipFrames } from "../../app/clavis/_components/marina/model/walk.ts";

const ROOT = resolve(fileURLToPath(new URL("../..", import.meta.url)));
const args = process.argv.slice(2);
const flag = (k) => args.find((a) => a.startsWith(`--${k}=`))?.split("=")[1];
const OUT = flag("out") ? resolve(flag("out")) : join(ROOT, "public/apps/clavis/model");
const WALK = flag("out") ? resolve(flag("out")) : join(ROOT, "public/apps/clavis/walk");
const names = args.filter((a) => !a.startsWith("--"));
const wanted = (name) => names.length === 0 || names.some((n) => n === name || (n.endsWith("/") && name.startsWith(n)));
const todo = RENDERS.filter((r) => wanted(r.name));
const shots = SHOTS.filter((s) => wanted(s.name));
const CLIP_NAMES = ["wide", "tall"].flatMap((f) => CLIP_IDS.map((id) => `${f}/${id}`));
const clips = CLIP_NAMES.filter(wanted);
const films = LIVE_FILMS.filter((f) => wanted(f.name));
if (args.includes("--dry") || todo.length + shots.length + clips.length + films.length === 0) {
  for (const r of RENDERS) console.log(r.name, `${Math.round(r.spec.box.w * r.spec.scale)}×${Math.round(r.spec.box.h * r.spec.scale)}`, r.widths.join("/"), `${r.spec.prims.length} solids`);
  for (const s of SHOTS) console.log(s.name, `${s.spec.frame.w}×${s.spec.frame.h} → ${s.width}`, `${s.spec.prims.length} solids`);
  for (const c of CLIP_NAMES) console.log(c, `${CLIPS[c.split("/")[0]][c.split("/")[1]].seconds} s at ${FPS} fps`);
  for (const f of LIVE_FILMS) console.log(f.name, `${f.at.w}×${f.at.h} at ${f.at.x},${f.at.y}`, `${LIVE[f.id].seconds} s at ${LIVE[f.id].fps} fps${LIVE[f.id].loop ? ", round" : ""}`);
  process.exit(0);
}

const TYPES = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".json": "application/json" };
const server = createServer(async (req, res) => {
  try {
    const path = normalize(decodeURIComponent(new URL(req.url, "http://x").pathname));
    const file = join(ROOT, path);
    if (!file.startsWith(ROOT)) throw new Error("outside");
    const body = await readFile(file);
    res.writeHead(200, { "content-type": TYPES[extname(file)] ?? "application/octet-stream" });
    res.end(body);
  } catch {
    res.writeHead(404);
    res.end();
  }
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const url = `http://127.0.0.1:${server.address().port}/tools/clavis-model/render.html`;

const require = createRequire(import.meta.url);
let pw;
for (const id of [process.env.PLAYWRIGHT_CORE, "playwright-core", "playwright"]) {
  if (!id || pw) continue;
  try {
    pw = require(id);
  } catch {
    /* try the next */
  }
}
if (!pw) {
  console.log(`No Playwright found (set PLAYWRIGHT_CORE). The renderer is at ${url}`);
  process.exit(1);
}

const browser = await pw.chromium.launch({
  executablePath: process.env.CHROME || undefined,
  headless: true,
  args: ["--headless=new", "--use-angle=metal", "--ignore-gpu-blocklist", "--enable-gpu-rasterization"],
});
const page = await browser.newPage();
page.on("console", (m) => console.log(m.text()));
page.on("pageerror", (e) => console.log("PAGE ERROR", String(e)));
await page.goto(url);
await page.waitForFunction(() => window.rendererReady === true, null, { timeout: 30000 });

await mkdir(OUT, { recursive: true });
const preview = flag("preview");
if (preview) await mkdir(preview, { recursive: true });
for (const r of todo) {
  const spec = { ...r.spec, samples: Number(flag("samples") ?? r.spec.samples) };
  let widths = r.widths;
  if (flag("box")) {
    const [x, y, w, h] = flag("box").split(",").map(Number);
    spec.box = { x, y, w, h };
  }
  if (flag("scale")) spec.scale = Number(flag("scale"));
  if (flag("box") || flag("scale")) widths = [Math.round(spec.box.w * spec.scale)];
  if (flag("drop")) spec.prims = spec.prims.filter((p) => !flag("drop").split(",").includes(p.m));
  const bg = flag("bg") ?? (r.name.includes("dawn") ? "#efe6da" : "#0e1528");
  const out = await page.evaluate(([s, w, q, b, a]) => window.renderToFiles(s, w, q, b, 1400, null, a), [spec, widths, r.quality ?? 0.86, bg, flag("box") || flag("scale") ? null : (r.atlas ?? null)]);
  for (const f of out.files) {
    const buf = Buffer.from(f.data, "base64");
    if (f.type === "png") {
      if (preview) await writeFile(join(preview, `${r.name}.png`), buf);
      continue;
    }
    const suffix = widths.length > 1 ? `-${f.width}` : "";
    const file = join(OUT, `${r.name}${suffix}.webp`);
    await writeFile(file, buf);
    console.log(`→ ${file.slice(ROOT.length + 1)}  ${f.width}×${f.height}  ${Math.round(buf.length / 1024)} KB`);
  }
}

/* The walk's stills: one pose each, rendered at the size they are shown. */
for (const sh of shots) {
  const pose = flag("pose") ? { ...sh.pose, ...JSON.parse(flag("pose")) } : sh.pose;
  const k = sh.width / sh.spec.frame.w;
  const spec = { ...sh.spec, samples: Number(flag("samples") ?? sh.spec.samples), frame: { w: sh.width, h: Math.round(sh.spec.frame.h * k) } };
  if (flag("width")) spec.frame = { w: Number(flag("width")), h: Math.round((sh.spec.frame.h * Number(flag("width"))) / sh.spec.frame.w) };
  if (flag("drop")) spec.prims = spec.prims.filter((p) => !flag("drop").split(",").includes(p.m));
  const out = await page.evaluate(([s, w, q, v]) => window.renderToFiles(s, [w], q, "stage", 1600, v), [spec, spec.frame.w, sh.quality ?? 0.84, { a: pose, b: pose }]);
  for (const f of out.files) {
    const buf = Buffer.from(f.data, "base64");
    const file = f.type === "png" ? (preview ? join(preview, `${sh.name.replace("/", "-")}.png`) : null) : join(WALK, `${sh.name}.webp`);
    if (!file) continue;
    await mkdir(join(file, ".."), { recursive: true });
    await writeFile(file, buf);
    if (f.type !== "png") console.log(`→ ${file.startsWith(ROOT) ? file.slice(ROOT.length + 1) : file}  ${f.width}×${f.height}  ${Math.round(buf.length / 1024)} KB`);
  }
}

/* The walk's clips: every frame a picture, then ffmpeg, forwards and backwards. */
const TMP = flag("tmp") ? resolve(flag("tmp")) : join(tmpdir(), "clavis-walk");
const sheet = Number(flag("sheet") ?? 0);
for (const name of clips) {
  const [framing, id] = name.split("/");
  const fps = Number(flag("fps") ?? FPS);
  const all = clipFrames(CLIPS[framing][id], fps);
  const frames = sheet ? all.filter((_, i) => i % sheet === 0 || i === all.length - 1) : all;
  const dir = join(TMP, name.replace("/", "-"));
  await rm(dir, { recursive: true, force: true });
  await mkdir(dir, { recursive: true });
  const t0 = Date.now();
  let scene = null;
  for (const [i, fr] of frames.entries()) {
    if (scene !== fr.scene) {
      scene = fr.scene;
      const base = WALK_SCENES[framing][scene];
      const spec = { ...base, samples: Number(flag("samples") ?? base.samples) };
      if (flag("width")) spec.frame = { w: Number(flag("width")), h: Math.round((base.frame.h * Number(flag("width"))) / base.frame.w) };
      await page.evaluate((s) => window.openClip(s), spec);
    }
    const png = await page.evaluate((v) => window.shootFrame(v), { a: fr.a, b: fr.b });
    await writeFile(join(dir, `${String(i).padStart(4, "0")}.png`), Buffer.from(png, "base64"));
  }
  await page.evaluate(() => window.closeClip());
  console.log(`${name}: ${frames.length} frames, ${Math.round((Date.now() - t0) / 1000)} s`);
  const ff = (extra, out) => execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-framerate", String(fps), "-i", join(dir, "%04d.png"), ...extra, out]);
  if (sheet) {
    if (!preview) continue;
    const cols = framing === "wide" ? 4 : 7;
    ff(["-vf", `scale=${framing === "wide" ? 480 : 270}:-1,tile=${cols}x${Math.ceil(frames.length / cols)}`, "-frames:v", "1"], join(preview, `${name.replace("/", "-")}.png`));
    continue;
  }
  await mkdir(join(WALK, framing), { recursive: true });
  // sRGB in, the same sRGB out, and tagged as such (transfer 13), so a browser shows a frame as it shows the stills.
  const look = "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p";
  const h264 = ["-c:v", "libx264", "-preset", "veryslow", "-crf", flag("crf") ?? "24", "-profile:v", "high", "-movflags", "+faststart", "-an"];
  const tags = ["-bsf:v", `h264_metadata=colour_primaries=1:transfer_characteristics=${flag("trc") ?? 13}:matrix_coefficients=1:video_full_range_flag=0`];
  for (const [suffix, vf] of [["", look], ["-r", `reverse,${look}`]]) {
    const file = join(WALK, `${name}${suffix}.mp4`);
    ff(["-vf", vf, ...h264, ...tags], file);
    console.log(`→ ${file.startsWith(ROOT) ? file.slice(ROOT.length + 1) : file}  ${Math.round((await readFile(file)).length / 1024)} KB`);
  }
}

/* What moves at each place while the camera rests there: every frame the still's own part, with what has moved in it. */
for (const f of films) {
  const live = LIVE[f.id];
  const fps = Number(flag("fps") ?? live.fps);
  const count = Math.round(live.seconds * fps);
  // Round again, the frame after the last is the first; played once, the last frame is the still again.
  const all = Array.from({ length: live.loop ? count : count + 1 }, (_, i) => i / fps);
  const times = sheet ? all.filter((_, i) => i % sheet === 0) : all;
  const dir = join(TMP, f.name.replace("/", "-"));
  await rm(dir, { recursive: true, force: true });
  await mkdir(dir, { recursive: true });
  const t0 = Date.now();
  const spec = { ...f.spec, samples: Number(flag("samples") ?? f.spec.samples) };
  const n = Number(flag("film-samples") ?? spec.samples);
  await page.evaluate(([s, c, v, p, k, e]) => window.openFilm(s, c, v, p, k, e), [spec, f.actors(0), { a: f.pose, b: f.pose }, f.at, n, liveEdge(f.framing)]);
  if (args.includes("--check")) console.log(`${f.name}: its first frame is ${await page.evaluate(([s, v]) => window.filmCheck(s, v), [{ ...f.still, samples: spec.samples }, { a: f.pose, b: f.pose }])}/255 from its still at most`);
  if (preview) await writeFile(join(preview, `${f.name.replace("/", "-")}-still.png`), Buffer.from(await page.evaluate(() => window.filmStill()), "base64"));
  for (const [i, t] of times.entries()) {
    const png = await page.evaluate((a) => window.shootFilm(a), f.actors(t));
    await writeFile(join(dir, `${String(i).padStart(4, "0")}.png`), Buffer.from(png, "base64"));
  }
  await page.evaluate(() => window.closeFilm());
  console.log(`${f.name}: ${times.length} frames of ${f.at.w}×${f.at.h}, ${Math.round((Date.now() - t0) / 1000)} s`);
  const ff = (extra, out) => execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-framerate", String(fps), "-i", join(dir, "%04d.png"), ...extra, out]);
  if (sheet) {
    if (!preview) continue;
    const cols = Math.max(1, Math.min(times.length, Math.floor(3200 / f.at.w)));
    ff(["-vf", `tile=${cols}x${Math.ceil(times.length / cols)}`, "-frames:v", "1"], join(preview, `${f.name.replace("/", "-")}.png`));
    continue;
  }
  await mkdir(join(WALK, f.framing), { recursive: true });
  const file = join(WALK, `${f.name}.mp4`);
  ff(
    [
      ...["-vf", "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p"],
      ...["-c:v", "libx264", "-preset", "veryslow", "-crf", flag("crf") ?? "21", "-profile:v", "high", "-movflags", "+faststart", "-an"],
      ...["-bsf:v", `h264_metadata=colour_primaries=1:transfer_characteristics=${flag("trc") ?? 13}:matrix_coefficients=1:video_full_range_flag=0`],
    ],
    file,
  );
  console.log(`→ ${file.startsWith(ROOT) ? file.slice(ROOT.length + 1) : file}  ${Math.round((await readFile(file)).length / 1024)} KB`);
}
await browser.close();
server.close();
