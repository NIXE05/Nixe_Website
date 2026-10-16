/**
 * The X-ray classifier: one pass over the page that decides how each element
 * is drawn when the site is X-rayed, and writes the answer to `data-xr`.
 *
 * Most of the site is written against tone variables, so restating those per
 * plate (app/styles/xray.css) recolours it for free. What variables cannot
 * reach are the hard-coded surfaces: a card's white face, a mock browser's
 * title bar, an app icon's tile, a status ribbon, the drawn product UIs on
 * /regia and /clavis. CSS cannot ask "does this element paint a fill, and how
 * big is it?", so this pass does, once, and tags the answer:
 *
 *   box    a filled surface      → no fill, dashed outline (it is a component)
 *   rule   a filled hairline     → kept, recoloured (it IS a line)
 *   dot    a tiny filled dot     → a ring
 *   wash   a soft radial glow    → removed
 *   pic    a CSS background photo→ the edge-detect filter, like <img>
 *   c      text in a colour off the blueprint palette → palette colour
 *   b      a border in a colour off the palette        → palette colour
 *   type   large bold type       → outlined (text-stroke)
 *
 * It runs inside the transition's update, after `html.xray` is set, so the
 * colours it reads are already the remapped ones and anything still off the
 * palette is genuinely hard-coded. Tags only ever take effect under
 * `html.xray`, so they are left in place when X-ray turns off and the next
 * pass only visits elements it has not seen.
 */

const SVG_NS = "http://www.w3.org/2000/svg";

const SKIP_TAGS = new Set([
  "SCRIPT",
  "STYLE",
  "NOSCRIPT",
  "TEMPLATE",
  "LINK",
  "META",
  "BR",
  "IFRAME",
  "CANVAS",
  "VIDEO",
  "IMG",
  "PICTURE",
  "SOURCE",
  "NEXT-ROUTE-ANNOUNCER",
]);

/**
 * Subtrees the pass never enters: our own UI, opt-outs, layers that only
 * exist as drawings already (lenses, drafting guides), the fixed site navs
 * (tinted as a whole in CSS, because they recolour themselves as they scroll;
 * a product page's sits inside its layout's data-theme wrapper), and the
 * global chrome.
 */
const SKIP_SUBTREE = [
  ".xr-own",
  "[data-xray-skip]",
  ".lens-layer",
  ".draft-guides",
  ".draft-outline",
  ".draft-scan",
  ".draft-xray",
  ".cold-open",
  ".cur",
  ".plot-marks",
  "body > nav",
  "body > [data-theme] > nav",
].join(",");

const PLATEISH = /(^|\s)plate-(paper|bone|ink|night)(\s|$)/;

const seen = new WeakSet<Element>();

type RGBA = { r: number; g: number; b: number; a: number };

/**
 * color(srgb …), as color-mix() results compute. A channel can arrive in
 * exponent form or a hair outside 0–1 (X-ray's deepened ink, xray.css,
 * computes Courtsy's zero red as 3.2e-7), so any float is accepted.
 */
const F = String.raw`(-?[\d.]+(?:e[-+]?\d+)?)`;
const SRGB = new RegExp(String.raw`^color\(srgb\s+${F}\s+${F}\s+${F}(?:\s*\/\s*([\d.]+%?))?\s*\)$`, "i");
const channel = (s: string) => Math.min(255, Math.max(0, parseFloat(s) * 255));

function parseColor(v: string): RGBA | null {
  // Computed colours come back as rgb()/rgba(), or color(srgb …) for
  // color-mix results. Anything else is treated as unknown.
  let m = v.match(/^rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/i);
  if (m) {
    const a = m[4] === undefined ? 1 : m[4].endsWith("%") ? parseFloat(m[4]) / 100 : parseFloat(m[4]);
    return { r: +m[1], g: +m[2], b: +m[3], a };
  }
  m = v.match(SRGB);
  if (m) {
    const a = m[4] === undefined ? 1 : m[4].endsWith("%") ? parseFloat(m[4]) / 100 : parseFloat(m[4]);
    return { r: channel(m[1]), g: channel(m[2]), b: channel(m[3]), a };
  }
  return null;
}

function parseHex(v: string): RGBA | null {
  const s = v.trim();
  const m = s.match(/^#([0-9a-f]{6})$/i);
  if (!m) return null;
  const n = parseInt(m[1], 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255, a: 1 };
}

/**
 * A palette variable. --xr-ink, --xr-hot and --xr-bg are registered as
 * <color> (xray.css), so they compute to rgb() or color(srgb …) whatever
 * theme primitives they are mixed from; hex is still accepted.
 */
const paletteColor = (v: string): RGBA | null => parseColor(v.trim()) ?? parseHex(v);

const near = (a: RGBA, b: RGBA, tol = 14) =>
  Math.abs(a.r - b.r) <= tol && Math.abs(a.g - b.g) <= tol && Math.abs(a.b - b.b) <= tol;

function hasOwnText(el: Element): boolean {
  for (let n = el.firstChild; n; n = n.nextSibling) {
    if (n.nodeType === 3 && /\S/.test(n.nodeValue ?? "")) return true;
  }
  return false;
}

/**
 * Fills that are collapsed right now (a chart bar that grows in when it is
 * scrolled to) and fills read as hairlines (which may be one mid-growth) are
 * looked at again while X-ray is on; see `recheck`.
 */
const deferred = new Set<HTMLElement>();
const rules = new Set<HTMLElement>();

function fillKind(el: HTMLElement, hasColor: boolean, bi: string): string | null {
  const w = el.offsetWidth;
  const h = el.offsetHeight;
  if (/url\(/.test(bi) && !/gradient/.test(bi)) return "pic";
  if (Math.min(w, h) < 1) return null;
  if (Math.min(w, h) <= 3) return "rule";
  if (w <= 16 && h <= 16) return "dot";
  if (!hasColor && /^radial-gradient/.test(bi)) return "wash";
  return "box";
}

function classifyOne(el: HTMLElement): void {
  const cs = getComputedStyle(el);
  const tags: string[] = [];

  // The palette this element sits on, as the X-ray CSS restates it per plate
  // (and per theme: on /clavis the "blueprint" is amber).
  const ink = paletteColor(cs.getPropertyValue("--xr-ink"));
  const hot = paletteColor(cs.getPropertyValue("--xr-hot"));
  const sheet = paletteColor(cs.getPropertyValue("--xr-bg"));
  const inFamily = (c: RGBA) => (ink && near(c, ink)) || (hot && near(c, hot));

  // ── Fills ────────────────────────────────────────────────────────────────
  if (!el.classList.contains("plate")) {
    const bg = parseColor(cs.backgroundColor);
    const bi = cs.backgroundImage;
    const hasImage = bi !== "none" && bi !== "";
    const hasColor = !!bg && bg.a > 0.01;
    if (hasColor || hasImage) {
      const plateish = PLATEISH.test(el.className);
      // A fill that equals the sheet is a knockout (a dimension label's gap,
      // a ground carried by a modal): it already reads as the drawing.
      const knockout = !hasImage && hasColor && sheet && bg && bg.a > 0.9 && near(bg, sheet, 3);
      if (!knockout && !(plateish && !hasImage)) {
        const kind = fillKind(el, hasColor, hasImage ? bi : "");
        if (kind === null) deferred.add(el);
        else {
          tags.push(kind);
          if (kind === "rule") rules.add(el);
        }
      }
    }
  }

  // ── Type ─────────────────────────────────────────────────────────────────
  if (hasOwnText(el)) {
    const color = parseColor(cs.color);
    if (color && color.a > 0.02 && !inFamily(color)) tags.push("c");
    // Display type only. Headings under 40px outlined at a hairline read as
    // busy, and the variable font's contour overlaps show inside the letters;
    // they stay solid in blueprint ink. A page's own headline (its h1) stays
    // display type on a phone, where it can set as small as 38px.
    const size = parseFloat(cs.fontSize);
    const weight = parseInt(cs.fontWeight, 10) || 400;
    const display = size >= 40 || (size >= 30 && !!el.closest("h1"));
    if (display && weight >= 600 && !/mono/i.test(cs.fontFamily)) tags.push("type");
  }

  // ── Borders ──────────────────────────────────────────────────────────────
  const sides = ["Top", "Right", "Bottom", "Left"] as const;
  for (const s of sides) {
    const w = parseFloat(cs.getPropertyValue(`border-${s.toLowerCase()}-width`));
    if (w > 0 && cs.getPropertyValue(`border-${s.toLowerCase()}-style`) !== "none") {
      const c = parseColor(cs.getPropertyValue(`border-${s.toLowerCase()}-color`));
      if (c && c.a > 0.02 && !inFamily(c)) {
        tags.push("b");
        break;
      }
    }
  }

  if (tags.length) el.setAttribute("data-xr", tags.join(" "));
}

/**
 * Settle fills whose size was not final when they were classified: collapsed
 * ones that have since grown, and "hairlines" that turned out to be a bar
 * caught mid-growth. Cheap (a handful of elements); run on a slow timer while
 * X-ray is on. Only sizes are read, which the X-ray styles never change.
 */
export function recheck(): void {
  const retag = (el: HTMLElement, from: string | null, to: string) => {
    const cur = (el.getAttribute("data-xr") ?? "").split(" ").filter((t) => t && t !== from);
    cur.unshift(to);
    el.setAttribute("data-xr", cur.join(" "));
  };
  for (const el of deferred) {
    if (!el.isConnected) {
      deferred.delete(el);
      continue;
    }
    const cs = getComputedStyle(el);
    const bg = parseColor(cs.backgroundColor);
    const kind = fillKind(el, !!bg && bg.a > 0.01, cs.backgroundImage === "none" ? "" : cs.backgroundImage);
    if (kind === null) continue;
    deferred.delete(el);
    retag(el, null, kind);
    if (kind === "rule") rules.add(el);
  }
  for (const el of rules) {
    if (!el.isConnected) {
      rules.delete(el);
      continue;
    }
    const w = el.offsetWidth;
    const h = el.offsetHeight;
    if (Math.min(w, h) > 3) {
      rules.delete(el);
      retag(el, "rule", w <= 16 && h <= 16 ? "dot" : "box");
    }
  }
}

/**
 * Lens drawings are laid over their whole stage in X-ray (xray.css), and
 * their notes that only restate a measurement ("H1 · Jakarta 800 · 7.4rem",
 * "Measure · 42ch", "48 px") would repeat what the measuring layer already
 * dimensions. They are tagged `dup` and hidden while X-ray is on. A drawing's
 * owner can opt any element in explicitly with `data-xray-dup`.
 */
const DUP = /^(h[1-6]\b|measure\b|\d+(?:\.\d+)?\s*px$)/i;
function tagDuplicates(root: ParentNode): void {
  root.querySelectorAll<HTMLElement>(".lens-content .schem-label").forEach((el) => {
    if (el.hasAttribute("data-xr")) return;
    if (DUP.test((el.textContent ?? "").replace(/\s+/g, " ").trim())) el.setAttribute("data-xr", "dup");
  });
}

/** Classify every element under `root` that has not been seen yet. */
export function classify(root: Element = document.body): number {
  if (typeof document === "undefined" || !root) return 0;
  tagDuplicates(root);
  let count = 0;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT, {
    acceptNode(node) {
      const el = node as Element;
      if (el.namespaceURI === SVG_NS) return NodeFilter.FILTER_REJECT;
      if (SKIP_TAGS.has(el.tagName)) return NodeFilter.FILTER_REJECT;
      if (el.matches(SKIP_SUBTREE)) return NodeFilter.FILTER_REJECT;
      return NodeFilter.FILTER_ACCEPT;
    },
  });
  // The root itself is not visited by the walker.
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const el = n as HTMLElement;
    if (seen.has(el)) continue;
    // Not rendered (inside display:none, e.g. a closed menu or a breakpoint's
    // hidden variant): sizes would read as zero. Leave it for a later pass.
    if (el.getClientRects().length === 0) continue;
    seen.add(el);
    classifyOne(el);
    count++;
  }
  return count;
}

/**
 * While X-ray is on, classify whatever React mounts (a carousel slide, a
 * lightbox, a menu, a new page after a client-side navigation). Batched to one
 * pass per frame; `onAdded` runs after each batch that classified something.
 * Returns a disconnect function.
 */
export function watchMutations(onAdded?: () => void): () => void {
  let pending: Element[] = [];
  let raf = 0;
  const flush = () => {
    raf = 0;
    const roots = pending;
    pending = [];
    let any = false;
    // A lens that mounts late (a Work card's, on its first hover) is a
    // skipped subtree below, but its notes still need tagging.
    tagDuplicates(document);
    for (const r of roots) {
      if (!r.isConnected) continue;
      if (r.namespaceURI === SVG_NS || SKIP_TAGS.has(r.tagName)) continue;
      if (r.closest(SKIP_SUBTREE)) continue;
      if (!seen.has(r) && r.getClientRects().length > 0) {
        seen.add(r);
        classifyOne(r as HTMLElement);
        any = true;
      }
      if (classify(r) > 0) any = true;
    }
    if (any) onAdded?.();
  };
  const mo = new MutationObserver((records) => {
    for (const rec of records) {
      rec.addedNodes.forEach((n) => {
        if (n.nodeType === 1) pending.push(n as Element);
      });
    }
    if (pending.length && !raf) raf = requestAnimationFrame(flush);
  });
  mo.observe(document.body, { childList: true, subtree: true });
  return () => {
    mo.disconnect();
    cancelAnimationFrame(raf);
  };
}
