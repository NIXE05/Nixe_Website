/**
 * The model's pictures, held as bitmaps and painted on canvases.
 *
 * Why canvases, and not <img> or SVG <image>: a browser keeps a large image
 * encoded and decodes it again whenever a layer showing it is first drawn at
 * a new place or size, which is exactly the first frame of a move (40–65 ms
 * a picture on a laptop, measured in Chromium's trace; several times that on
 * a phone). A canvas is already pixels. Each picture is decoded once, off the
 * main thread, and every layer of the model is a canvas the compositor can
 * move for nothing.
 */
import { FLOORS, ROOM_COLOURS, storyOf, type RoomState } from "../hotel";
import { P, slab, type V2 } from "../iso";
import { GROUND, MODEL_IMAGES, TOWER, exteriorBox, exteriorImage, floorBox, floorSeat, liftOutline, modelSrc, roomRect, windowPanes, type ModelImage, type Sky } from "./layout";

export type Picture = ImageBitmap | HTMLImageElement;

const cache = new Map<string, Promise<Picture | null>>();
/** A picture, decoded once. `width` scales it down as it is decoded (a phone needs no more). */
export function picture(src: string, width?: number): Promise<Picture | null> {
  const key = `${src}@${width ?? ""}`;
  let p = cache.get(key);
  if (!p) {
    p = (async () => {
      try {
        const img = new Image();
        img.decoding = "async";
        img.src = src;
        await img.decode();
        if (!("createImageBitmap" in window)) return img;
        return width && width < img.naturalWidth
          ? await createImageBitmap(img, { resizeWidth: width, resizeHeight: Math.round((img.naturalHeight * width) / img.naturalWidth), resizeQuality: "high" })
          : await createImageBitmap(img);
      } catch {
        return null;
      }
    })();
    cache.set(key, p);
  }
  return p;
}

const narrow = () => window.matchMedia("(max-width: 767px)").matches;
const C = Math.cos(Math.PI / 6);
/** An open floor's own colour, which a room's state tints. */
const FLOOR = "#e9e4da";
const INK = "#33405c";

/** a → b by t, for hex colours. */
function mix(a: string, b: string, t: number): string {
  const p = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const [r1, g1, b1] = p(a);
  const [r2, g2, b2] = p(b);
  const c = (x: number, y: number) => Math.round(x + (y - x) * t).toString(16).padStart(2, "0");
  return `#${c(r1, r2)}${c(g1, g2)}${c(b1, b2)}`;
}

/** From 00:42 the night's arrival is in: Clavis has their room (304, on floor 3) as occupied, as the cards say. */
const stateOf = (n: number, i: number, checkedIn: boolean): RoomState => {
  const room = FLOORS[n - 1].rooms[i - 1];
  return checkedIn && room.number === storyOf(n).arrival ? "occupied" : room.state;
};

/** What is written on the floor, lying along x: `size` and `track` in the drawing's units, `ink` its opacity. */
type Label = { at: V2; text: string; size: number; track: number; ink: number };
const ZONE = { size: 0.46, track: 0.18, ink: 0.62 };
const ROOM = { size: 0.44, track: 0.04, ink: 0.78 };

/** The ground floor's places by name; a guest floor's room numbers, each on the clear floor inside its door. */
function labels(n: number): Label[] {
  if (n === 0) {
    const g = GROUND;
    return [
      { at: P(g.desk.x + 0.5, g.desk.y + 3.6, 0.02), text: "FRONT DESK", ...ZONE },
      { at: P(g.kitchen.x + 6.6, g.kitchen.y + 3.4, 0.02), text: "KITCHEN", ...ZONE },
      { at: P(g.office.x + 0.9, g.office.y + 6.3, 0.02), text: "BACK OFFICE", ...ZONE },
      { at: P(g.lounge.x + 1.5, g.lounge.y + 6.5, 0.02), text: "LOUNGE", ...ZONE },
    ];
  }
  return [1, 2, 3, 4, 5, 6, 7, 8].map((i) => {
    const r = roomRect(i);
    return { at: P(r.x + 3.05, r.side === "lit" ? 9.75 : 4.1, 0.02), text: `${n}0${i}`, ...ROOM };
  });
}

const floorImage = (n: number): ModelImage => (n === 0 ? MODEL_IMAGES.ground : MODEL_IMAGES.guest);
/** The people who are on a floor only tonight are their own picture, laid over the floor's. */
const peopleImage = (n: number): ModelImage | null => (n === 3 ? MODEL_IMAGES.people3 : n === 12 ? MODEL_IMAGES.people12 : null);

/** A floor's pictures: the small ones on a phone, the full ones on anything wider (one download each, whatever draws them). */
export function floorPictures(n: number): Promise<[Picture | null, Picture | null]> {
  const pick = (img: ModelImage) => picture(modelSrc(img, img.widths[narrow() ? 0 : img.widths.length - 1]));
  const who = peopleImage(n);
  return Promise.all([pick(floorImage(n)), who ? pick(who) : null]);
}

/**
 * One open floor, in its own drawing's units (the context is already set to
 * them): under the picture, each guest room's floor in its state's colour
 * (the picture leaves those floors clear and lays its shadows over them);
 * over it, the people of the night and what is written on the floor.
 */
export function paintFloor(ctx: CanvasRenderingContext2D, n: number, checkedIn: boolean, floor: Picture, folk: Picture | null, family: string): void {
  const b = floorBox(n);
  if (n > 0)
    for (let i = 1; i <= 8; i++) {
      const r = roomRect(i);
      ctx.beginPath();
      slab(r.x, r.y, 0, r.w, r.d).forEach(([x, y], j) => (j ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.closePath();
      ctx.fillStyle = mix(FLOOR, ROOM_COLOURS[stateOf(n, i, checkedIn)], 0.46);
      ctx.fill();
    }
  ctx.drawImage(floor, b.x, b.y, b.w, b.h);
  if (folk) ctx.drawImage(folk, b.x, b.y, b.w, b.h);
  ctx.fillStyle = INK;
  for (const l of labels(n)) {
    ctx.save();
    // The type is set a hundred times its size and drawn at a hundredth: a canvas will not set type under a pixel.
    ctx.transform(C / 100, 0.005, -C / 100, 0.005, l.at[0], l.at[1]);
    ctx.font = `700 ${l.size * 100}px ${family}, ui-monospace, monospace`;
    if ("letterSpacing" in ctx) ctx.letterSpacing = `${l.track * 100}px`;
    ctx.globalAlpha = l.ink;
    ctx.fillText(l.text, 0, 0);
    ctx.restore();
  }
}

const VB = exteriorBox();
const trace = (ctx: CanvasRenderingContext2D, f: V2[]) => {
  f.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
};

export type ExteriorPart = "all" | "base" | "top";

/** How wide the exterior's pictures are decoded: a phone shows the model at half the size, and needs no more. */
export const exteriorWidth = () => (narrow() ? Math.round(MODEL_IMAGES.exteriorNight.widths[0] / 2) : undefined);
/** The exterior's picture at a time of day, at the size this screen needs. */
export function exteriorPicture(variant: Sky): Promise<Picture | null> {
  return picture(modelSrc(exteriorImage(variant)), exteriorWidth());
}

/**
 * The model from outside, or one part of it. A dive opens a floor (`open`):
 * the picture is cut along the building's own outline at that floor's sill,
 * "top" above it (the lid that lifts) and "base" below, with the open floor
 * seated in the tower where the lid was. The base is cut a little higher, so
 * no seam shows between the two at rest.
 */
export function paintExterior(
  canvas: HTMLCanvasElement,
  whole: Picture,
  part: ExteriorPart,
  open: number | null,
  seated: { floor: Picture; folk: Picture | null; checkedIn: boolean; family: string } | null,
): void {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  canvas.width = whole.width;
  canvas.height = whole.height;
  const k = canvas.width / VB.w;
  ctx.setTransform(k, 0, 0, k, -VB.x * k, -VB.y * k);
  ctx.imageSmoothingQuality = "high"; // the seated floor is drawn well under its picture's size
  const cut = open !== null && part !== "all";
  if (part === "top" && !cut) return;
  ctx.save();
  if (cut) {
    ctx.beginPath();
    if (part === "top") trace(ctx, liftOutline(open));
    else {
      ctx.rect(VB.x, VB.y, VB.w, VB.h);
      trace(ctx, liftOutline(open, 0.15));
    }
    ctx.clip("evenodd");
  }
  ctx.drawImage(whole, VB.x, VB.y, VB.w, VB.h);
  ctx.restore();
  if (cut && part === "base" && seated) {
    // What lifting the lid uncovers: the open floor, shown only where the lid was.
    ctx.save();
    ctx.beginPath();
    trace(ctx, liftOutline(open));
    ctx.clip();
    const [x, y] = floorSeat(open);
    ctx.translate(x, y);
    paintFloor(ctx, open, seated.checkedIn, seated.floor, seated.folk, seated.family);
    ctx.restore();
  }
}

/**
 * One room's windows on an exterior canvas already painted from `whole`: dark
 * (its light has gone off) or lit again. The picture has every occupied room
 * lit, and every floor's windows are the same shape, so a room's dark window
 * is the same room's on a floor where it stands empty (`donor`), copied down
 * the tower: its own mullions and rail, its own curtains, really unlit. With
 * no donor, the room's own pixels go back.
 */
export function paintPane(canvas: HTMLCanvasElement, whole: Picture, n: number, room: number, donor: number | null): void {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const k = whole.width / VB.w;
  const lift = donor === null ? 0 : (donor - n) * TOWER.floor;
  for (const { face } of windowPanes(n).filter((p) => p.room === room)) {
    const xs = face.map((p) => p[0]);
    const ys = face.map((p) => p[1]);
    const [x, y] = [Math.min(...xs), Math.min(...ys)];
    const [w, h] = [Math.max(...xs) - x, Math.max(...ys) - y];
    ctx.save();
    ctx.beginPath();
    trace(ctx, face);
    ctx.clip();
    ctx.drawImage(whole, (x - VB.x) * k, (y - lift - VB.y) * k, w * k, h * k, x, y, w, h);
    ctx.restore();
  }
}

/** The mono face the page loaded, by its real name, for a canvas to set type in. */
export const monoFamily = (el: Element) => getComputedStyle(el).getPropertyValue("--font-jetbrains").trim() || "ui-monospace";
