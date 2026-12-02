# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
pnpm dev        # Start dev server with Turbopack at http://localhost:3000
pnpm build      # Type-check + production build (run this to verify changes)
pnpm test       # Node's test runner over /clavis's pure modules (app/clavis/_components/marina/**/*.test.ts)
node tools/clavis-model/build.mjs   # Re-render the Clavis Hotel model's pictures and the walk's clips (see "/clavis" below; needs ffmpeg)
```

Always run `pnpm build` after making changes to confirm zero TypeScript errors before reporting done.

`pnpm lint` is currently **broken** — the script still calls `next lint`, which Next 16 removed. Run ESLint directly if you need it.

**Turbopack dev caches CSS aggressively.** If a change to `app/globals.css` appears not to apply, the served stylesheet is probably stale — `rm -rf .next` and restart the dev server before debugging the CSS itself.

## Stack

- **Next.js 16** — App Router, no `src/` directory, static output
- **Tailwind CSS v4** — configured via `app/globals.css` `@theme` block (no `tailwind.config.ts`)
- **Framer Motion v11** — DOM animations; **lenis** — inertial smooth scrolling. No Three.js, no WebGL, no GSAP (v2's cold open and drafting are CSS; GSAP was tried and removed unused).
- **Plus Jakarta Sans** (800/700/500/400) + **JetBrains Mono** — loaded via `next/font/google` in `app/layout.tsx`; CSS variables `--font-jakarta` and `--font-jetbrains`

## Critical: Typography classes

Typography classes (`hero-headline`, `display-xl`, `display-l`, etc.) are defined as **plain CSS classes** in `app/globals.css` — NOT as Tailwind `@utility` directives. This is intentional: Tailwind v4's `@utility` content-scanning was unreliable and caused classes to silently not apply. Do not convert them back to `@utility`.

## Design tokens: the theme (2026-10-15)

**Every colour comes from a theme: the `--th-*` primitives on `:root` in `app/globals.css` (comment block "THEME → TONES").** NIXE's theme is the default, **"graphite + blue light" since 2026-11-19**: warm white by day, graphite by night, the drawing in graphite on light and silver on dark, and NIXE's blue only as LIGHT (the horizons' glow, `--hz-*` in `app/styles/horizon.css`; the hero's rim and node). The horizon is shared now: `components/Horizon.tsx` + `app/styles/horizon.css`, lit blue on NIXE and amber on /clavis (`--hz-*` in clavis.css). A dark rising into a plate's foot stops at 15vh. It replaced "blueprint daylight" (navy and electric blue), which the user found "too blueprinty". Every dark and drawing colour is the old blue's warm neutral at the same luminance (`neutral()`: linear luminance kept, tinted 1.035 / 1 / 0.93), so contrasts measured on the blue still hold, X-ray's deepen threshold included. The hero's 3D palette (`C` in `HeroScene.ts`), the Services scenes (`engine.ts`), `hero.css`, `services.css` and the favicon were converted the same way; product themes were not touched. The static `app/opengraph-image.png` is still the blue one: re-render it. Each product's pages swap in that product's palette (see "Product themes" below).

| Primitive | Role | NIXE |
|---|---|---|
| `--th-paper` / `--th-bone` | light plate grounds | `#F7F5F0` / `#EEEBE4` |
| `--th-raise` / `--th-raise-2` | card surface on paper / on bone | `#FFFFFF` / `#FBFAF7` |
| `--th-fg` | text on light | `#111110` |
| `--th-night` / `-night-raise` / `-night-fg` | luminous set-piece ground, its raised surface, text on dark | `#0B0B0A` / `#151413` / `#F6F2EB` |
| `--th-ink` / `--th-ink-raise` | calm reading dark (Contact, the footer, a product's dark plates) | `#0D0D0C` / `#161615` |
| `--th-schem` | drawing colour on light. Must stay at or above 4.5:1 on paper, bone and schem-bg, because small labels are drawn in it | `#63615E` |
| `--th-schem-lit` | drawing colour on dark | `#AAA7A2` |
| `--th-schem-bg` / `-bg-dark` | lens and X-ray ground, light / dark | `#F6F2EA` / `#141312` |
| `--th-shadow` | card-shadow tint; read it through `--shadow-tint` | `#2A2927` |
| `--th-accent` | product accent for rare UI highlights | same as `--th-fg` (NIXE has none) |

Markup never reads a primitive. It reads the tone variables (next section), which the tone blocks derive from the primitives. Only the tone blocks, the root and body backgrounds, and the drawing layer read `--th-*` directly. **Canvas code reads the primitives through `lib/theme.ts` (`readTheme()`) at draw or activation time and never caches them at mount**, because the root layout's overlays outlive client-side navigation from one theme to another.

The Tailwind `nixe-*` colours in `@theme` (`text-nixe-ink`, `bg-nixe-paper`, …) are the old **warm** values, kept only for back-compat. Never use them for anything plate-level or new.

## Architecture — plates

`app/page.tsx` composes: `ColdOpen → SmoothScroll → ScrollHUD → Nav → <main> [6 sections] → Footer`. The root layout adds `PlotMarks` and `Cursor` to every page. **Read "V2 · Schematic → System" below before changing anything visual.**

The homepage is a stack of **plates**: opaque slabs of colour with hard edges between them. Each plate paints its own background and owns its layout; nothing bleeds across a boundary.

**Since 2026-11-19 the homepage says three things and nothing else** (the user: websites we build and run for clients, the products we built in house, and our cybersecurity work):

| Plate | id | Tone | Shape |
|---|---|---|---|
| Hero | `hero` | **night** | pinned WebGL scene (see "The wow pass"); its lede names the three offers |
| 01 Websites | `websites` | paper | `Websites` in `components/sections/Offers.tsx`, a blue sunrise out of the hero (`Horizon`, from the hero's lit floor `--hero-foot`, measured #333439 on desktop, #0e0e13 on phones): domain and hosting, design and build, storefronts, care after launch; our own sites as proof; the web-page assembly (`<Motif index={3}>`) |
| 02 Products | `work` | bone | the 4-card carousel (`FeaturedProjects`), each product at its real status; its foot glows into 03 (`Horizon`; the Exposure bath and its drawings were removed) |
| 03 Cybersecurity | `security` | **night** | `Security` in `Offers.tsx`: assessments, incident response, hardening, ongoing consulting; anonymised case studies (`CASES`); the lock assembly (`<Motif index={0}>`) |
| 04 Contact | `contact` | **ink** | form + direct lines |
| Footer | — | **ink** | continues the Contact plate, sheet 05 / 05 |

**Removed on 2026-11-19:** the pinned Services plate (with the AI Consulting and iOS Applications practices; "ai" left the contact form's intents), the Shipped carousel (it repeated the products) and About (with the hidden founders teaser). Their sections below are history; `ServiceMotif.tsx`, `GiantTitle.tsx` and `services.css` live on in `Offers.tsx`. **Client work:** `CLIENTS` in `Offers.tsx` (VRV Associates, vrvassociates.ca, since 2026-11-19), described only from the client's own site. Its `shot` is null: the site is behind a Cloudflare bot check, so capture it by hand into `public/clients/`. Reviews were left out (the owner's call); never invent one. The Offers drawings are quieter (`.svc-motif` canvases at 0.8 and 0.35) and the scenes' "FIG · PLOT" captions are gone (`figure()` deleted). Case studies keep the ValleyRAT rule: the threat, the sector and the region only.

### The tone system (`components/Plate.tsx` + `globals.css`)

`<Plate tone="paper" | "bone" | "ink" | "night">` applies `.plate .plate-{tone}`, which publishes CSS variables that everything inside reads instead of hard-coding ink colours:

`--tone-bg`, `--tone-fg`, `--tone-fg-2/3/4` (descending emphasis), `--tone-line`, `--tone-line-soft`, `--tone-fill`, `--tone-raise` (card surface), `--dot` (blueprint grid), `--schem*` (the drawing, see V2), `--shadow-tint` (theme-tinted on light, black on dark; use it at an alpha, e.g. `color-mix(in srgb, var(--shadow-tint) 8%, transparent)`), and on night `--glow`.

Every step is computed from the theme's primitives on a fixed alpha ladder (`color-mix(in srgb, <primitive> N%, transparent)`): text on light at 72/52/34%, lines at 13% and 7%, fill at 3.5%. Ink and night have their own ladders, listed in `globals.css`. A `@supports not (color-mix)` block restates NIXE's steps as plain rgba for browsers without `color-mix()`, which includes iOS 15. Keep it in step with NIXE's primitives.

**Write section markup against these variables and never against colour literals (hex, `rgba(10,10,10,…)`, the warm `#FAFAF7`/`#F1F0EA`).** That is what lets the same component read correctly on paper and on near-black, in every theme. `Button.tsx` is the reference case: `solid` is `background: var(--tone-fg); color: var(--tone-bg)`, so it inverts per plate with no overrides. `.plate-ink` and `.plate-night` also set `color-scheme: dark`, so native form controls and the autofill rule follow the plate.

Companion components: `PlateInner` (standard `max-w-[1440px]` + gutters) and `SectionHead` (the index-rail + headline chrome every plate opens with).

`Plate` also takes `pinned` (sets `data-pinned`), which the nav reads to stop auto-hiding while that plate covers the viewport. Only Services uses it.

### Product themes (`data-theme`, 2026-10-15)

The user's call was "own night + own ink". On `/clavis`, `/pico`, `/regia` and `/courtsy`, and on their `/privacy` pages, the paper, the dark grounds **and the whole drawing layer** take the product's palette: schematic lines, the lens, X-ray, guides, drafted-headline outlines and dimensions. In the user's words: "if you are doing the Clavis page you can adopt that X-ray things in the Clavis amber colour". `/team` and the homepage stay NIXE, and the homepage set pieces (cold open, hero, Services) keep their own colours.

- **How it switches.** Each product's `layout.tsx` wraps its pages in `<div data-theme="<product>" className="contents">`, and the privacy pages inherit it because they are nested under that layout. `:root:has(> body > [data-theme="<product>"])` in `globals.css` swaps the `--th-*` primitives on `<html>` itself. Overlays portalled to `<body>` (cursor, X-ray, plot marks, lightboxes, the mobile menu) therefore follow the theme with no JS and no flash.
- **The marker must be a direct child of `<body>`.** The child combinators keep `:has()` cheap on every DOM insertion, and X-ray's nav rules (`xray.css`, `classify.ts`, `XrayOverlay.tsx`) also look for `body > [data-theme] > nav`. **Never wrap the root layout's `{children}`** in a provider div or a `template.tsx`, because every product's theme would vanish silently. In development, `XrayLayer` logs a console error if the marker is anywhere else (`checkThemeMarker` in `lib/theme.ts`).
- **Browser chrome.** Each product layout exports `viewport.themeColor` as its paper. The homepage exports `#050A1C`, because it opens on night.
- **Each product's drawing colour.** The light value is deepened from the brand colour wherever the brand colour would put small labels under 4.5:1:

  | Theme | Drawing on light | Drawing on dark | Accent | Notes |
  |---|---|---|---|---|
  | NIXE | `#2B4BF2` | `#8EA2FF` | none | blueprint blue |
  | Clavis | `#A94E08` (amber-700, deepened) | `#F59E0B` | `#F59E0B` | ivory ground, slate ink, warm-black night (the hotel at night) |
  | Pico | `#177582` | `#57BECB` | `#1C8C9B` | text `#13171D`: Paper.swift's `#222831` deepened so the privacy policy's 62% small print (`MUTED`) holds 4.5:1 |
  | Regia | `#9C5719` | `#D4844A` | `#B5651D` | lens ground `#FAF1E6`: the app's `#F5E6D3` read as a tan card |
  | Courtsy | `#0066D5` | `#3D9BFF` | `#007AFF` | iOS greys, deep-court navy |

- **X-ray ink on light sheets** is the drawing colour scaled in linear light until it is no lighter than NIXE's blue (`--xr-ink` in `xray.css`; `deepen()` in `lib/theme.ts` for the canvas). Every theme's sheet therefore reads at NIXE's contrast, and its `-2` step holds 4.5:1 on the bone sheet. NIXE's own ink is unchanged by it.
- **Contrast is checked per theme, not assumed.** Before changing a primitive, measure `--tone-fg-2/3`, the privacy `MUTED` step and X-ray's `--xr-ink-2` on paper and bone in that theme.

### Motion tokens (`globals.css` `:root`)

Three easing variables, added in the 2026-09-10 experience pass: `--ease-out` (out-quint) for anything that moves, `--ease-out-x` (out-expo) for long moves like the carousel track and the nav hide, and `--ease-io` for opacity crossfades only. Before this everything used `cubic-bezier(0.25,0,0.25,1)`, a symmetric ease-in-out, which made movement start sluggishly. Framer `transition.ease` arrays in the sections use the same curves as literals (`[0.22, 1, 0.36, 1]`) because Framer cannot read CSS variables. **Don't reintroduce the symmetric curve on a transform.**

`html { position: relative }` is deliberate: Framer's `useScroll({ target })` measures against a `container` that defaults to `<html>`, and a static root makes it warn on every dev load.

### Programmatic scrolling (`lib/scroll.ts`)

`SmoothScroll` registers its lenis instance there. Anything that moves the page by code (footer back-to-top, the Services rail, keyboard jumps) goes through `scrollToY` / `scrollToTop`, which use lenis when it is running and fall back to native under reduced motion. `window.scrollTo({ behavior: "smooth" })` while lenis is active produces two competing animations. `lockScroll(bool)` freezes the page behind an overlay and tells lenis too (the mobile menu and the Shipped lightbox use it).

### The pinned Services plate

`components/sections/Services.tsx` is the one section with scroll choreography. The track is `COUNT * 100vh` tall with a `sticky top-0 h-dvh` child; `useScroll({ offset: ["start start", "end end"] })` drives a panel coordinate, and each `Panel` derives its own opacity/offset from it.

- `HOLD`/`FADE_END` are **complementary, not overlapping** (0.4 / 0.5). All panels share the same left column, so any simultaneous visibility renders two headlines on top of each other — this was tried and looks broken. The short ramp (~90px of scroll each way) makes the handover read as a cut.
- Below `md` the pinning is dropped entirely and the panels simply stack.
- **`position: sticky` here is why `<body>` uses `overflow-x: clip` rather than `hidden`** — `hidden` makes body a scroll container and breaks it. Don't change that back, and don't wrap a plate in a transformed ancestor.

Per-panel line-art diagrams live in `components/ServiceMotif.tsx`, animated entirely by the `motif-*` CSS keyframes in `globals.css` (no JS cost while pinned).

Since 2026-09-10: the track is `COUNT * PANEL_VH` (80vh per panel, 240vh total, down from 300), the three rail dashes are `role="tab"` buttons that jump to their panel via `jumpTo`, the footer "Next: …" is a button, and Left/Right/Up/Down step panels while the plate covers the viewport (gated on the track's rect, so the keys mean nothing elsewhere). The **copy still cuts** (HOLD/FADE_END unchanged) but the **motif column dissolves** over a wider window (`MOTIF_HOLD`/`MOTIF_FADE_END`) and drifts at half the copy's rate. Two motifs may overlap for a moment, which is fine because they are low-alpha line art in their own column; two headlines never do.

### Scroll depth: parallax layers

`components/ParallaxLayer.tsx` is the decorative depth primitive. `Plate` uses it automatically when given an `index` prop, rendering a soft wash plus an oversized watermark numeral that drift ~54px against the page as the section scrolls. It sits at `zIndex: -1` — above the plate's background but beneath in-flow content — so children need no wrapper or stacking fixes.

**Only ever wrap decoration in it.** Peer content drifting at different rates is exactly what made the two project cards read as misaligned, and the user called that out directly. `Shipped`'s per-phone drift is the one surviving exception, kept because it's an intentionally staggered collage rather than items that should align.

A repeating pattern (like `.blueprint-dot`) is a *useless* parallax layer — shifting a 32px grid by a multiple of its period is invisible. Use structured shapes.

**Rejected:** a continuous "spine" rail drawn down the whole page with a chapter marker per section, blended via `mix-blend-mode: difference` so it inverted over ink plates. It was built and worked, but the user found the hairline at the left edge unwanted and had it removed. Don't re-propose it. Scroll position is already communicated by `ScrollHUD` and the nav's progress hairline.

### Global overlays (`components/`)

- `SmoothScroll` — lenis (`autoRaf`, `anchors: true`); disabled under `prefers-reduced-motion`. `scroll-behavior: smooth` CSS must stay off while lenis is active (handled in globals.css)
- `Nav` — pill condenses past `scrollY > vh/4`, hides on scroll-down, and **probes the `[data-tone]` plate under `y = 42px` on every scroll frame to invert itself over ink plates**. It does **not** hide while a `[data-pinned]` plate covers the viewport. Below `md` it has a hamburger that opens a full-screen ink menu, **portalled to `<body>`** because the nav's own hide/show transform would otherwise turn the overlay's `position: fixed` into "fixed to the bar". The overlay uses `plate-ink` for its tone variables but **not** `plate`, whose unlayered `position: relative` outranks Tailwind's `fixed` utility. The portal is gated on a `mounted` state so SSR and the first client render match.
- `ScrollHUD` — fixed bottom-left chapter readout; renders white through `mix-blend-mode: difference` so it inverts against any plate on its own. Hidden over the hero and again past 96% depth (the footer wordmark occupies the same corner)
- `HeroField` — 2D canvas: three families of drifting hairlines plus a sweep. Parks itself when the tab is hidden or the hero scrolls out of view; renders one static frame under reduced motion

### Sections (`components/sections/`)

All `"use client"`, Framer Motion `whileInView` + `viewport={{ once: true }}` reveals. `Shipped` phones and `FeaturedProjects`' second card have scrubbed parallax via `useScroll`/`useTransform`.

- `Shipped` — a **three-slide carousel** (Courtsy, Regia, Pico) with tabs, arrows, drag-to-swipe and autoplay. Autoplay is held while hovered or focused, while the lightbox is open, while the section is off-screen, and entirely under `prefers-reduced-motion`. The stage has a `minHeight` because `AnimatePresence mode="wait"` would otherwise collapse it between slides. Screenshots live at `public/apps/{courtsy,pico}/screen-{1-5}.png`. The lightbox is shared by the two phone slides and keyed off `LIGHTBOX_SETS` (Regia is deliberately absent — its interface is drawn, not screenshotted); it is `position: fixed` and escapes via `createPortal(document.body)` — the slide wrapper is a transformed ancestor, so this is load-bearing
- `components/RegiaScreens.tsx` — Regia has no screenshots, no deployed URL, and its only live install is a client's production database with real customer names in it. So its UI is **drawn in code**: `BookingLedger`, `RegiaDashboard`, `RegiaCalendar`. Numbers are invented, structure follows the documented feature set, everything is `aria-hidden`. Shared by the Shipped carousel and `/regia`. Keep the "Illustrative interface" caption on `/regia` if you add more of these
- `Contact` — POSTs to `app/api/contact/route.ts`, which sends through **Resend** (`RESEND_API_KEY`, `CONTACT_TO`, `CONTACT_FROM`; see `.env.example`). Without a key the route answers 503 and the form shows the direct address instead of a fake success. The intent whitelist lives in `lib/intents.ts` (server-safe) and feeds the `<select>`, `lib/intent.ts` and the route, so there is one list. A hidden `website` honeypot is accepted silently and dropped. Per-instance throttle of 5 per 10 minutes per IP

### The Work carousel (`FeaturedProjects.tsx`)

Replaced the 2x2 grid on 2026-08-28 as a boxed stepper; **rebuilt on 2026-09-10 as a full-bleed, cursor-steered track**. The user's words were "edge to edge that blends in with the design", and the first attempt misread them as card effects (3D tilt, icon parallax, track lean). Those were built, shown, and **rejected: "the cards were fine before"**. The ask was the *structure*: the row should run from screen edge to screen edge and dissolve into the plate, not sit clipped inside the 1440px measure. Don't re-propose card tilt or parallax here.

**Structure.** `SectionHead` and the control strip (counter · progress rule · bare "← Prev / Next →") stay inside `PlateInner`. The stage (`.work-stage`) sits *outside* it at the plate's full width, with a horizontal `mask-image` that fades both edges into the plate. The track (`.work-track`) starts at the same inner gutter `PlateInner` uses (24px; on `md+` `max(40px, (100% - 1440px)/2 + 40px)`), so **card N's left edge sits under the headline at counter N**, the previous card peeks in from the screen's left edge (40px on a 1440 screen, ~280px on 1920), and the next runs off the right. The fade width is capped at the gutter so the current card's edge is never softened. Both live in `globals.css`. Card width is pinned near 600px (`CARD_PX`, `perViewFor(vw)`), so a wider screen shows more cards rather than bigger ones; mobile is 1.16 cards.

**Engine.** A position in card units (`eng.current.pos`) integrated every frame by a rAF loop and written straight to the track's `style.transform`. No React state per frame, no CSS transition on the track, no Framer on the track. Inputs:

- **Edge pan** (fine pointers only): the pointer's x across the stage, normalised to `[-1, 1]`, drives a velocity that ramps quadratically outside a dead zone (`PAN_DEAD = 0.74`, i.e. the middle three-quarters) up to `PAN_MAX = 0.62` cards/s at the very edge. Both numbers were more than halved on 2026-09-10 after "the scroll has to be natural, no sudden jerks": at 0.5 / 1.5 the row started drifting halfway out from the centre and moved the card you were reaching for. Set `PAN_MAX` to 0 to switch it off entirely.
  - `eng.panning` is **load-bearing**. It marks the pan as the current owner of the velocity, from entering an edge zone until the glide-out has bled the speed away. Without it the pan branch cannot tell its own residual velocity from the settle spring's, so it decays the spring every frame and the track stalls between two cards (measured resting at `-5.167` cards). Reset it on pointer-leave and on drag start.
  - Leaving the zone blends the velocity to zero over ~1.2s (`PAN_BLEND`) and only then hands to the spring. Dropping straight into the spring is what read as a jerk.
- **Drag**: direct manipulation via `pointerdown` on the track plus `pointermove`/`pointerup` on **window**. A drag past `SWIPE_PX` stamps `eng.swipeAt`, and `onClickCapture` suppresses a click within 300ms of it, so a flick never opens the card underneath. The guard is a timestamp, not a sticky boolean: the old flag was only cleared inside the click handler, so a drag that ended without producing a click left it set and swallowed the *next* genuine click.
- **Wheel**: horizontal trackpad delta when it outweighs the vertical; vertical stays the page's.
- **Arrows / keys**: `step(±1)`.
- **Autoplay**: the 7s step, **only while no pointer is over the stage**. This is the user's 2026-09-10 call and supersedes the 2026-08-28 "never held for hover" call: a track steered by the cursor cannot also be advanced by a timer. It goes through `step()`, so it glides in on the slow spring over about a second rather than jumping. Off-screen ticks are still skipped (rect test, not IntersectionObserver).

**Never use `setPointerCapture` on the track.** It retargets the pointer events *and* the compatibility mouse events to the track, so `click` fires on the track and the `<a>` underneath never receives it: **every card silently stops navigating**. This shipped on 2026-09-10 and was the user's "no matter wherever I click the card, it should take me to the page". A/B verified in headless Chromium: with capture a click on a visible card stays on `/`, without it the same click reaches `/regia`. Window listeners cover dragging beyond the stage, which is the only thing capture was buying.

**Landing.** When nothing is steering, the loop commits to a card once: `target = round(pos + vel / w)`, i.e. where the current velocity would actually carry to, then nudges one card further if that distance is under `|vel| / w` (a critically damped spring only avoids overshoot beyond that distance; rounding to a nearer card is what made a flick sail past one and ease back). It then drives there with a **critically damped spring** written as an angular frequency, `vel += (w² (target − pos) − 2w·vel) dt`, keeping whatever velocity the track already has. Two frequencies: `SPRING_STEP = 3.4` for anything starting from rest (autoplay, arrows, keys) and `SPRING_DRAG = 5.2` for a release, which already carries the speed of the flick. The invariant to check: settled `tx / slidePx` is an integer and the counter matches.

**The loop sleeps.** It schedules the next frame only while something is happening (dragging, hovering with a fine pointer, a live target, non-zero velocity, or a recent wheel) and stops itself otherwise; every input calls `kick()` to wake it. The previous version scheduled a frame forever and called `getBoundingClientRect()` inside each one to gate itself on visibility, which is a forced layout read on every frame of every scroll anywhere on the page. The visibility gate now lives in the autoplay interval, which asks once every 7s. Measured after the change: worst scroll frame 18.6ms and zero frames over 32ms, against 32.4ms and one before.

Still load-bearing:

- **The offset is a percentage of the track and involves no measurement.** The one measurement (`stage.clientWidth / perView`) converts pointer pixels to card units for drag and wheel and never feeds the transform. Two measured-offset versions failed in August.
- **The list is rendered three times** and `pos` is wrapped into the middle band by ±count every frame, with any pending `target` shifted the same amount. Wraps are invisible; there is no rebase timer. Outer copies are `aria-hidden` + `tabIndex={-1}`.
- **The stage is padded and negatively margined vertically** (`SHADOW_ROOM`) so card shadows are not clipped. There is no horizontal edge room any more; the mask does that job.
- The image box is 2:1, the dot grid at 60%, and the app icon is `clamp(96px, 30%, 176px)` square: a fixed 176px overflowed the box on phones. The user chose to keep icons rather than product screenshots.

Deliberately NOT the same chrome as the Shipped carousel: bare counter and bare text arrows here, labelled tabs and boxed arrows there.

**Verifying changes here:** drive it with Playwright and read `getComputedStyle(track).transform` over time. Trust that and screenshots, not `getBoundingClientRect()` on cards.

Two traps that produced false results while testing this section, both worth avoiding:

- **`.first()` picks an off-screen duplicate.** The list is rendered three times, so `locator('a[href="/regia"]').first()` is the copy in the leading band, sitting at a negative `x`. Clicking it fails whatever the code does. Enumerate the anchors and filter on `rect.left > 0 && rect.right < innerWidth`.
- **A card is taller than it looks.** At 1440×900 with the section scrolled to `block: "start"`, the card's lower third is below the fold, so a click at 85% of its height lands outside the viewport and silently does nothing. Scroll the card fully into view before clicking its copy.

### Work cards have no borders

The cards used to carry `border: 1px solid var(--tone-line-soft)` plus a `border-bottom` between the image and the copy, plus a `0 0 0 1px` ring on hover. The user called that a cheap feel, and it is the classic boxed-component tell. Depth now comes from **three stacked shadows** and nothing else. Do not reintroduce a hairline on these cards to "define the edge" — the surface is lighter than the plate and the shadow does the work.

The bordered chips inside a card (the status ribbon, the browser-window mock, the URL pill) are a different idiom and stay.

### Work-card status ribbons (`FeaturedProjects.tsx`)

Two separate fields, deliberately:

- **`status`** — free text for the ribbon in the card's top-left ("Coming Soon", "Version 2"). Free text rather than a boolean so each card states its *actual* status: Pico's is "Version 2", as on the Shipped datasheet and `/pico`'s, so a generic "Coming Soon" there would contradict the rest of the site. Regia has none — it is live.
- **`comingSoon`** — renders the card muted (dimmer wash, lowered opacity). **Only Clavis.** It is not implied by `status`: with three of the four cards carrying a ribbon, dimming them all would make the signal meaningless.

### CTA intent (`lib/intent.ts`)

A CTA can tell the Contact form why the visitor arrived, so the enquiry lands labelled rather than blank. Two routes in, because there are two kinds of caller:

- **Same page** — the hero's "Request a Consultation" jumps to `#contact` *and* dispatches a `nixe:intent` event. Hero and Contact are siblings under a server component, so a one-line event beats threading a context provider through the page for one string.
- **Another page** — `/regia`'s demo buttons link to `/?intent=regia#contact`. An event cannot survive a navigation, so `readIntentFromUrl()` picks it up on mount. Unknown values are rejected against a whitelist.

Consequences to keep in mind: the Intent `<select>` is **controlled** (unlike the other fields, which are uncontrolled with `onChange`) because it has to reflect a value set from outside. `IntentValue` and its `VALID` list in `lib/intent.ts` must stay in sync with the `<option value>` list. `Button` passes `onClick` through on the `href` branch too — it runs alongside navigation, it does not block it.

### /team (DRAFT, do not deploy)

`/team` carries both co-founders: a founding story, a full profile each, and a CTA. The homepage About plate has a founders teaser linking to it, **currently hidden** behind `FOUNDERS_LIVE` in `lib/flags.ts` (taken down 2026-10-08 at the user's request).

**The bio copy is placeholder and the page must not ship until it is replaced.** These are real, named people, and inventing credentials for them would be publishing false claims. Nothing was known about Akash Lakshmipathy from the repo, and the only fact about Harish Sivaram was the proprietor line in the two privacy policies.

**Three gates keep it off the live site**, added when the site was deployed to production on 2026-09-10. Unlinking alone is not enough, because the URL stays public:

1. `CONTENT_IS_PLACEHOLDER` in `app/team/page.tsx` renders a fixed draft banner.
2. `TEAM_PAGE_LIVE` in `lib/flags.ts` hides the homepage's "Meet the team" link in `components/sections/About.tsx`.
3. **`.vercelignore` excludes `app/team` from the deployment entirely**, so `nixe.in/team` 404s rather than serving bracketed placeholders about two real, named people.

To finish: fill `role`, `bio` and `focus` per founder plus `FOUNDING_STORY`, set `CONTENT_IS_PLACEHOLDER` to `false`, delete `DraftNotice`, flip `TEAM_PAGE_LIVE` to `true`, and drop the `app/team` line from `.vercelignore`. Verified locally by moving `app/team` aside and building: nothing imports from it, so the route simply disappears.

Portraits are typographic monogram plates by design (the user chose no photos), so nothing is waiting on image assets.

**Related inconsistency:** `/clavis/privacy` and `/courtsy/privacy` both describe NIXE Labs as "a sole proprietorship operated by Harish Sivaram". With two co-founders that is now wrong, and it is legal copy. On 2026-08-27 the user chose to name **"NIXE Labs" with no entity form** for `/pico/privacy`; the other two policies were left alone, so they are still inconsistent with it. Bringing them into line is a pending decision, not an oversight.

### /pico

`/pico` is the product page for **Pico**, the personal-finance iOS app in `NIXE/Internal Projects/iOS - Pico`. Built on the plate system.

**iPhone and iPad, from build 14.** The user decided on 5 Nov 2026 that the site says iPhone and iPad: build 14 ships for both (`TARGETED_DEVICE_FAMILY = "1,2"`), with its own iPad and iPhone Duo layouts. This replaces the old iPhone-only rule (2026-08-27), so don't take iPad back out. Name the iPhone Duo only where a list of devices reads naturally (the `/pico` datasheet's Platform row). Apple Pay and bank-text capture run only on the iPhone (on iPad, Quick Capture shows one "caught on your iPhone" row instead), so never promise them on iPad. Drawings of a phone ("On this iPhone" in the hero lens and FIG. 05, the "iPhone · iOS 26" dimensions) describe the iPhone pictured, and they stay.

Plates: hero (night), 01 What it holds (paper), 02 Quick Capture (ink), 03 Screens (bone, then "Black by night" on night), 04 Trips (night: the pinned globe needs a dark ground), 05 How it counts (paper), 06 Private by architecture (ink), 07 the close (night), then the product row and the footer (ink, sheet 09 / 09). 06 runs straight into 07 with no seam, because Pico's ink and night are both `#000000`.

**The claims are checked against the app source, not written from memory.** Six that are easy to break:

- **Pico DOES make network requests, as of the 2026-09 app update.** The site said the opposite until 2026-09-10 and that was the single biggest thing to fix. Two paths, neither to a NIXE server and neither carrying anything about the user:
  - `Core/Services/MarketData/FXRateProvider.swift` fetches the **European Central Bank's** daily reference rates from `www.ecb.europa.eu`. Automatic on foreground, at most once per ECB publication day, ephemeral session, cookies off, no credentials. **It defaults ON** (`CurrencyService.usesLiveRates`), so say so plainly rather than burying it.
  - `Core/Services/DestinationSearch.swift` runs `MKLocalSearch`, but only when someone taps "Search Apple Maps" in the destination picker. Never on a keystroke.
  - Its links (four destinations in build 14: nixe.in, the feedback board, this privacy policy and Apple's standard Terms of Use) open in Safari or in an in-app Safari view (`SafariSheet.swift`). The app never loads them itself. `/pico` says "its links" and gives no count.

  The claim still worth making is **"we never receive any of it"**: there is no NIXE server, and no request the app makes has a body. Per the user's call on 2026-09-10, FX is **disclosed in the privacy policy and not sold as a feature** on `/pico`.
- **There is still no price feed.** `MarketData.swift` keeps the `QuoteProvider` seam empty for licensing reasons (the Yahoo and mfapi paths were not licensed for redistribution), so equity prices are typed by the user and dated. Do not merge this with the FX fact: the reasons are different, and FX is the licensing exception.
- **Four currencies only** (CAD, INR, SGD, USD), deliberately — see `SupportedCurrency.swift`. Never write "any currency".
- **Widgets are shipped; the AI coach is not.** `PicoWidgetsExtension` is a real app-extension target embedded in the app: net worth, cash flow, IOUs and a quick-add App Intent. `_WidgetStaging/` is dead. `Docs/AI_COACH_PLAN.md` still defers the coach to 1.1 and `GhostChat.swift` says it is not presented in the UI. The coach is not built, so no page names it (see "No roadmap" below).
- **Notifications start quiet.** At first launch Pico asks iOS for quiet (provisional) delivery, which shows no prompt. It asks for full permission only when you turn on the daily reminder or the evening check, start a free trial, or tap Open Shortcuts in a Quick Capture guide (`NotificationPermission.swift` and its callers). The evening check, a captured spend and the Sunday recap hide their figures under App Lock.
- **Sync is the user's own private CloudKit database**, not a NIXE server. The onboarding copy makes this distinction carefully; the site follows it.

**Trips and the globe** are the headline feature added in the 2026-09 update, and `/pico` plate 04 is built around them. `Core/DesignSystem/Globe/` renders a **RealityKit** sphere textured with NASA's Blue Marble (public domain, bundled), a pin per place and an arc per trip drawn by travel mode (flights arc over the earth, car/train/ship run along the ground), plus a self-running tour. `Resources/Destinations.json` bundles 238 countries and 3,274 cities from Natural Earth, so picking a destination works offline. **The app requests no location permission and cannot read the user's position** — every pin is somewhere the person chose. Trips are a *grouping, not a bucket*: an entry keeps its account and category and also belongs to a trip.

**Taking new Pico screenshots.** The app has DEBUG-only launch hooks for exactly this: `PICO_TAB` (home/account/transactions/budget/settings, and it also skips onboarding), `PICO_NWDETAIL=1`, `PICO_SHEET`, `PICO_SETTINGS`, `PICO_TOUR`. Drive them with `SIMCTL_CHILD_`-prefixed env vars through `xcrun simctl launch`. Trips have no hook and need a tap (Plan → Trips), so that one needs a UI test. `PicoUITests/` is a **file-system synchronized group**, so dropping a `.swift` file in it compiles with no `.xcodeproj` edit; capture with `XCUIScreen.main.screenshot()` (not `app.screenshot()`, which omits the status bar), then `xcrun xcresulttool export attachments`. Set the scene first with `simctl ui <id> appearance light` and `simctl status_bar <id> override --time 9:41 ...`. **Sample data seeds on the second launch, not the first** (`addDemoDataIfEmpty` needs a ledger to exist), so a fresh simulator's first capture will be empty and running the tour.

`Docs/DESIGN_SYSTEM.md` in the app repo is **stale**: it describes a warm cream "Paper" palette with a Walnut accent. The shipped app moved to a cool neutral (`canvas #ECECEC`, `surface #FFFFFF`, `ink #222831`, monochrome accent, true-black dark mode). Read `Core/DesignSystem/Paper.swift` for the live tokens.

**Status: version 2, for the App Store, with no beta** (build 14, sent to App Review on 5 Nov 2026). The price is "Free · Pico Plus optional": Plus is an in-app purchase, monthly, yearly or lifetime. `APP_STORE_URL` at the top of `app/pico/page.tsx` is `null`, so every call to action ("Get in touch", in the nav, the hero and the close) falls back to `/?intent=pico#contact`, which the form labels "Pico Support" (`lib/intents.ts`, value `pico`). Set it once Pico is approved and they all become "Download on the App Store". The close also gives nixe.cxt@gmail.com. It keeps its old `beta` id and `pk-beta*` classes as styling hooks only.

**No roadmap.** The "What's next" plate (a financial coach and a licensed price feed, "Planned · not in the beta") was removed on 5 Nov 2026. App Review reaches `/pico` from the privacy policy, and a page a reviewer can reach may not name a feature that isn't in the build, or say beta, TestFlight, coming soon or planned. Don't bring it back. Its `.pk-next-row/-n/-title/-tag/-end` rules in `pico.css` are unused now; `.pk-next` on its own is the globe's "Next" button.

**`/pico/support`** exists: it is the App Store Connect Support URL, and it shows the contact email. `/pico`'s product row links it next to Privacy.

Screenshots are real simulator captures (iPhone 17 Pro, iOS 26.5), light mode, status bar pinned to 9:41, taken with the app's own `seedSamples` demo data. They live in `public/apps/pico/`. `screen-1` … `screen-5` are the tab screens plus net worth; `screen-6` is the trips globe and `screen-7` a trip's own page. All seven were retaken on 2026-09-10; the previous set predated brand tiles on the bills row and no longer matched the build.

`/pico/privacy` is a sibling of the other two policies in structure only. Pico has no accounts and no backend, so the substance is different — do not copy sections across from `/courtsy/privacy`.

### Product pages

**Every product page is on the plate system** (`Plate`/`PlateInner`/`SectionHead`/`Button` + `--tone-*`): `/regia` and `/pico` were built that way, and `/courtsy` and `/clavis` were rebuilt onto it in v2 (2026-10-15). Each keeps its own product nav and wordmark, has one lens moment (see V2), and ends with a slim product row followed by the shared `<Footer sheet="…">`. Page-specific components live in `app/<route>/_components/`.

- **Clavis keeps its amber** (`#F59E0B`) as the *product* accent (`--th-accent`), used sparingly: the wordmark dot, the status chip and one highlight. Since 2026-10-15, amber is also **Clavis's drawing colour**. That was the user's call, and it reverses the earlier rule that amber is never the drawing colour. On light grounds the drawing is amber-700 taken a step deeper (`#A94E08`) so its labels hold 4.5:1 (see "Product themes"). It is still never a button or body copy. Its UI mockups keep their own internal colours because they depict the product.
- **`/clavis` opens on the 3D night at Clavis Hotel** (`_components/corridor/`, three.js), as it did until 2026-11-13. On 2026-11-14 the white model below replaced it, went live, and was rolled back the same day: **the boss preferred the 3D night** and asked for it back, improved. **Don't bring the white model back without asking.** It is parked: `marina/` stays in the tree (the Ask Clavis plate and the night's two scripted screens use its Assistant, cards and hotel numbers), and its pictures are kept out of deploys (`.vercelignore`).
  - **What the night got on 2026-11-14:**
    - **It never stops between places.** The scroll only chooses where the night rests (`STOPS` in `corridor/story.ts`, ten of them: the title, the desk, inside 304, the request (00:50), Clavis Assistant's guidance (00:57), inside 302, the audit in the back office, first light, the morning, the owner's brief), and the camera goes there on its own clock. The track is 100vh + 9 × 42vh (36vh on phones), down from 1150vh scrubbed. **304's door is passed, not rested at** (2026-11-15). Once its words had gone it was an empty frame, and the owner: "why is it empty if there is no info to show here you can take to the room right?" From the desk, one move (7.4 s wide, 7.8 s tall) goes up to 304, waits while the key card opens the door, and walks on into the room. The stops are spread over the first 93% of the track (`REACH`), so the last one is reached before the stage lets go. Sounds fire as the camera passes their cues going forward.
    - **It moves at a pace the eye can follow** (2026-11-14). The user: "why is it so fast I am not able to see anything use the best best practices and make it smooth".
      - **Why it was fast.** Every move was a 2 s spring, whatever it crossed, and the camera eased to a stop at every key. Measured: up to 60 m/s and 1,600°/s.
      - **How the model was chosen.** A workflow ran three independent designs (cinematography first, motion control first, least change) and a judge, and the model is the judge's synthesis.
      - **How the numbers were chosen.** The judge's numbers gave a 68 s night, and the user: "Feels too slow ... it's cinematic but its like too late to touch". The numbers are now about twice as quick, and the camera sets off within about half a second of the scroll.
      - **Retuning.** Every number is in `PACE`, and `path.test.ts` reads its bounds from it; only its table of move lengths needs updating, on purpose. Keep `hold` near 14: faster, the screens pop and 304's door slams.
      - **The path** (`corridor/path.ts`: plain numbers and no three.js, so `path.test.ts` reads the very keys the scene flies). `shotAt` is a cubic Hermite through the keys.
        - Where the camera only passes a key, its tangent is Catmull-Rom's, so it no longer stops there.
        - The tangent is zero at holds, at cuts and at either end.
        - `through` makes it pass square where that matters: through 304's and 302's doors from the corridor's middle (`FRONT`, `FRONT302`). It used to cross at a slant, a hand's breadth past the jamb and the room's plaque.
      - **The timeline** (`paceOf`). Each 0.0002 step of p takes as long as the slowest of:
        - the story's pace: 14 s a unit of p where the camera is still;
        - 5.5 m/s ahead or 2.8 m/s across (`PACE`), at 1.3× in the lobby and under half in the two doorways (`NARROW`, fading in over 0.6 m);
        - 90°/s turning (a whip pan starts about there);
        - 5 m/s² round a corner.

        Then:
        - forward and backward passes hold setting off, drawing up and turning to 6 m/s² and 360°/s², with the exact constant-acceleration bound;
        - the story's rate eases in and out of every walk;
        - p is integrated on a 240 Hz grid.

        The night now takes about 35 s, and a move 3.4 to 6 s. Angles use `atan2`: `acos` gives about 1e-6° of noise for a camera at rest, which counted as turning.
      - **Playing it** (`glideStep`). The night plays at 1×, or at 1.3× when hurried (a second place asked for mid-move) or going back, through a critically damped rate filter. At this pace 1.5× turned the camera at 135°/s. The scene follows within 0.02 s (`FOLLOW`); at 0.12 s it dragged a walk's speed-up into the turn before it.
      - **A fling** two or more places away (`PLACES`/`placeAt`, where the morning and the brief count as one place) goes through a warm light (`.cr-flash`, drawn over the words).
        - The light holds until the scroll settles, because lenis carries it on for a moment.
        - Going forward, the night is then set 2 s of the timeline before the place and arrives as the light clears. Going back, it is set on the place itself.
        - Hurrying it through instead ran at 15 m/s.
      - **Off the screen,** a move lands at once.
      - **The owner's brief** appears only once the night has arrived there. At the scroll, it showed over the office for seconds.
      - **The opening** takes 4 s (`OPEN_MOVE`), with smootherstep, peaking at 4.5 m/s. A cubic ease over 3.6 s peaked at 8 m/s.
      - **Measured** in headless Chromium at 1440×900 and 390×844:
        - peaks of 5.6 m/s on the third floor, 7.4 m/s in the lobby and 91°/s, averaged over three frames (single-frame readings jitter);
        - accelerations of 6.6 m/s² or less;
        - a fling at rest 2.5 s after the last notch;
        - no frame over 16.8 ms through the walk.

        The WebKit figures below were taken at the slower pace.

        WebKit: p99 19 ms (its idle floor), and 2 to 5 frames of 33 ms or more per walk, mostly at rest at a stop (in 304, at the request, at first light, at the morning), not in the moves. Those are not yet looked into.
      - **To measure it,** a test sets `window.__crTrace` to an array, and the scene pushes each frame's time, p, camera position and heading onto it.
    - **The owner's restructure, 2026-11-19.** 304 and the board told one story twice, so they are one stop (304's caption now carries "every room accounted for") and the board's stop is gone: the camera passes its beat between 304 and 307 (no screen forms there; `BEATS_INK` has no `rooms`). The request rests at 00:50 ("Any request, one message.": towels, a repair, a late checkout on WhatsApp; a keyword request becomes a ticket for the right team, anything else goes to a person). **00:57 is Clavis Assistant's guidance** (`GUIDE_STOP`): the same frame as the request at the very end of its hold (p 0.6665, once the chat has left), so only the words and `AssistantCard` change, shown on arrival like the brief (`.cr-guide`). The card logs a repair for 307 ("Do it for me", a maintenance request, saved only on "Yes, save"); labelled "comes with the pilot". The chat's times moved to 00:48–00:52.
    - **No WhatsApp on /clavis for now (the owner, 2026-11-19),** though the concierge is on production. The 00:50 request is a call to the desk, logged once, and the scene shows housekeeping's real board (the drawn chat, `chatScreen`, is deleted); 302 calls down and the desk orders from the Rooms panel; the finale's chips lost WhatsApp; 01's room-service desk now has the visitor press the kitchen screen's own refresh (no phone); Try it is three demos (the chat demo and the WhatsApp parts in `parts.tsx` are deleted); 03 Why switch lost its Guests row. The privacy policy is unchanged. Bring it back only when the owner asks.
    - **The finale draws the wordmark as it was before the gold pass** (`wordmark` in `textures.ts`: flat amber dot, "Clavis" in Jakarta 800, #f5f1e8, centred). The owner rejected both the gold gradient word and the app's logo file there (2026-11-19). The gold glint is deleted.
    - **Each scene finishes (2026-11-19).** The owner: people forget the night is a scene, keep scrolling, skip and see something unfinished. While a move plays (`g.raf` or a flash), a gesture never moves the night: the latest is remembered (`queued`, one step) and plays `DWELL` (700 ms) after the scene lands; every other is swallowed, past either end too, so nobody leaves mid-move and no gesture cuts through light any more (only jumps by anchor or scrollbar still do). A column of ten dots at the right (`.cr-dots`) shows the stop, the current one pulsing while its scene plays; once it lands and the visitor rests, "Scroll for next" (`.cr-next`) fades in at the foot.
    - **One gesture, one stop (2026-11-19).** The owner: "if we do one scroll no matter how much the speed is, it go to the first page and then the next". While the stage is pinned, a wheel gesture, a swipe or Arrow/Page/Space steps `g.at` by one and sets the scroll at that stop (immediate, through lenis); the rest of the gesture (trackpad momentum, a fast spin) is swallowed by a document capture listener, so lenis never sees it. A new gesture is a 200 ms pause, a change of direction, or a fresh push on dying momentum. Past either end the page scrolls on; coming up from the plate below, the gesture glides to the night's end and stops. **Testing:** headless WebGL dispatches Playwright's `mouse.wheel` 0.6–2.5 s apart, so each counts as a gesture; dispatch synthetic `WheelEvent`s in one synchronous loop instead.
    - **Skip the night (2026-12-01).** "Skip the night ↓" (`.cr-skip`, under the stop dots; "Skip" on phones) jumps straight to 01 (`#modules`) and moves focus to its heading, from any stop. The owner asked for a skip on the page's first part; the intro has its own "Skip intro".
    - **The night ends on the owner's brief:** at the last stop the camera holds on the monitor, the wordmark and its light fade (`setBrief` in `CorridorScene.ts`), the dashboard comes back up, and "One system" hands over to "Your hotel, briefed." with the dashboard's line (`OwnerBrief only="desk"`).
    - **The hotel moves by itself while the stage is on screen** (desktop only: `setAmbient`, the camera's slow breath and the dust in the light at every rest, at the ambient frame rate), and the pause at the top left holds it and the two scripted screens (WCAG 2.2.2).
    - **Truer:** room service "Charge it to the room and it goes on the guest's folio" (it said "straight onto the bill"; since 2026-11-15 the guest orders on WhatsApp and the charge goes on by itself, below); the finale's systems say "Clavis Assistant · with the pilot" (it said "AI · next"); the dashboard, housekeeping and kitchen screens in the scene are made from the 2026-11-13 captures (invented names, no warning banners); the hotel is Clavis Hotel; and the sign's two words stand either side of the middle lamp, which used to cover a letter.
    - **Luxury pass, the same day.** The user: "I want this to be centered and make it more lively and give that luxury feel over all". They chose gold and deep black, the wordmark alone in the middle with the words under it, moving light, the screen working, and a slow camera move, for the whole night.
      - **The ending is centred.** `centerK` in `CorridorScene.ts` moves the camera's view offset to the middle, raised 10% so the words fit under it. The lobby goes dark round it (`hush`/`keepLit`), the monitor goes to black, and `.cr-dusk` closes black round it.
      - **The wordmark is champagne gold** (`T.wordmark`), with a glint that sweeps it every 5.6 s (`glint`, whose alpha map is the word itself) while the hotel's own motion is on. The camera drifts in 11 cm over 16 s (`drift`). The words are centred under it in gold (`.cr-end`).
      - **The fin wall's light sweeps slowly behind the fins** (`lobby.sweep`, a texture offset; the wall's base is raised so it is as bright as before between sweeps).
      - **At the brief the monitor comes back lit and working.** A pointer presses reload, and 2005, 2007 and 2012 come up ready, as a reload shows them. Nothing on that screen updates by itself, so never show it changing on its own. The capture's 02:56 reads 06:30. These are `morningBits`, laid on the monitor's plane in dashboard.png's pixels: the tiles at y 509, 47×84, x 646 + 54.4 n.
      - Gold hairlines on the chips and the sound and pause pills, gold titles at the ending and the brief, and deeper black at the frame's edges (`.cr-stage::after`).
    - **The night goes into the rooms** (the user: "can we have like the best of both worlds can you go through the rooms in here too?"). They chose 304, 302 and the back office; the tower first; and welcome lights, a film look, night to dawn and people in the hotel. The plan is four phases (`docs/superpowers/specs/2026-11-14-clavis-night-rooms-design.md`). Phases 1 and 2 are built:
      - **Inside 304** (`corridor/room.ts`). After the key card the camera steps in. The welcome plays on its own clock (`welcomeAt`): the entry light, the bedside lamps, the floor lamp, then the curtains. The hotel's own room controls do this, never Clavis. As the camera steps in, the door swings wide behind it (`wide`). At 54° it stood across the way to the corner, and the camera walked through it.
      - **Inside 302, for room service.** It is the same room mirrored (`scale.z = -1`, its light spots mirrored too), as the room next door is. That puts the bed on the right under the kitchen's screen and the tray by the window on the left under the caption, which 304's layout put the bright bed behind. Its floor lamp is off because it would stand behind the title. 302's door hangs on its far side, so it swings away from the camera.
      - **The back office** (`corridor/office.ts`, in the lobby set; its door is in the lobby's back wall, right of the fins) holds the audit's screen, an empty chair and a wall clock. From 302 the camera goes down to it through light (`DOWN`).
      - **First light is a stop of its own.** The office window turns from night to dawn on its own clock (`dawnT`: 3.2 s forward, quicker back), and the clock runs from 02:00 to 06:10 in tens of minutes. Then it goes out through light (`SUNRISE`): it pushes into the window's sunrise and comes out of it inside the lobby's glass front, gliding to the desk. Walking out through the office door turned it 295° in one move.
      - **At a room's door the light pool hands over one light at a time,** so neither the room nor the corridor jumps. Lights 0–1 move as the camera crosses x 0.6–1.1, lights 2–3 at x 1.4–1.9, and each goes out before it moves.
      - Still to build: phase 3 (people in the hotel, and a film look on desktop only) and phase 4 (the tower first).
    - **The storyline, 2026-11-15.** The owner sent a copy brief: a headline per desk, keep "One system. The whole hotel.", and close the site on "Co-developed with AHG". Their calls: every claim true, with the room QR code as "next"; 304 shows housekeeping's work; the night carries the headlines and 01 What it runs the full copy, in one voice.
      - The captions (`CAPTIONS` in `corridor/story.ts`): the desk "Scan the ID, hand over the key. Clavis does the typing." (2026-11-19: any ID; the sub explains a foreign guest's passport fills Form C); inside 304 "Ready before they arrived." with the board's line folded into its sub; the request is made on WhatsApp and lands on housekeeping's board; 302 "Tap, done. The kitchen has the order in seconds." (ordered on WhatsApp, the charge on the folio by itself); the audit "From the first charge to the final ledger, the books keep themselves."
      - **"The room is theirs." is gone.** Every hotel system tracks occupancy, so 304 now shows the work that made the room ready: `HousekeepingCard` (`marina/cards/`) has the room's record, with the cleaning started, the checklist ticked, the room inspected and marked ready on the floor app, then checked in at the desk. The check-in made it occupied, never the key card. The parked white model's `marina/copy.ts` still has the old line; nothing live reads it.
      - The finale's chips (`SYSTEMS` in `CorridorStage.tsx`, 2026-11-19): Front desk & PMS, Housekeeping, Maintenance, F&B, WhatsApp, Accounts & GST, Clavis Assistant · AI · with the pilot. **HR & Payroll is left out** until it is open in the app (the owner's call). The finale's wordmark is centred on its canvas (`wordmark` in `textures.ts` measures the word); it used to sit left of the monitor's middle.
      - **304's bed** (`room.ts`, 2026-11-19, the owner: "cartoony"): channel-tufted headboard, a low upholstered base, a duvet that falls over the sides with the sheet turned down, soft pillows (`pillow()`, pinched to their seams), a muted runner, and a framed print instead of the orange panel.
      - **Where the brief ran ahead of the app, it was made true:** "Every update in real time" became "Every update on one board" (the board needs a reload); "instantly" became "in seconds" (the kitchen screen polls every 5 s, the KDS every 10); and "Scan, tap, done" is the dashed "Next" note on 01's room-service row, because there is no room QR code yet (Clavis has QR codes only on e-invoices).
      - 03 Why switch gained a Guests row (a call to the desk, against asking on WhatsApp). The Try demos' captions say the chat is drawn from the app's concierge, and that the room QR code is next while guests order on WhatsApp today.
    - Measured in headless Chromium at 1440×900 and 390×844, before and after the luxury pass, after rooms phase 2 and after the pacing: no frame over 16.8 ms through the whole night. Not yet measured on a real phone.
- **Parked: CLAVIS HOTEL, AS CLAVIS SEES IT** (2026-11-13/14, not live, kept for reference): a white architectural model of an illustrative hotel, rendered with real light. Scrolling walks one night through it **at eye level, from room to room** (2026-11-14). The page-side code is `_components/marina/`; the model's pictures and the walk's clips are made offline by `tools/clavis-model/`. It replaced the three.js night (`_components/corridor/`, deleted).
  - **The hotel is called Clavis Hotel** (the owner's call, 2026-11-13; it was "Grand Marina"). The folder, the components and the `mr-` classes keep the old name: `marina/`, `MarinaStage`.
  - **How it got here.**
    - A paper-and-brass "night desk" came first: a register, keys on hooks, an old PMS terminal. The owner rejected it: "the PMS people are using are hi tech modern and they are using cards to open the room doors… nobody is writing anything in a book." **Don't bring back paper, brass keys, rubber stamps or a caricature of old software.**
    - Then a walk: desk, lift, corridor. The owner: "going through lift all that add like more obstacle". **Every move between places is one smooth move.** Don't bring back a lift ride, a walk to one, or a drop through the floors: between floors the camera goes through light.
    - Then a three.js night in a lit corridor (2026-10-19 to 11-13), and a photoreal tower after an Instagram reel ("pick a floor on the building and the camera flies you inside"). The owner on the tower: "It's giving me kind of a bay vibe for hotels not a software for hotel." **Show the software running the hotel, not hotel ambience.** They asked for "a hotel view and a walkthrough", drawn, and chose the white architectural model.
    - The model was first drawn as flat SVG. The owner: "it should feel premium… these models and design should feel like real give me that wow factor". **The model is rendered, not drawn:** soft shadows, ambient occlusion, a lit room behind every window, furnished floors. Don't go back to flat-shaded vector blocks.
    - The night was first walked from above: each scroll swapped one open, tilted floor for the next. The owner (2026-11-14): "the animation after each scroll is kinda stacked can we have like a room rout vibe instead of this stack… change the POV and the animation and transition must be smooth". They chose, of the options offered: **the camera drops from the model to eye level and travels from room to room, then rises back out**, as film rendered ahead of time. Don't go back to stepping between open floors seen from above.
    - In the same message: "give some meaning to choosing the floor cause when you click you get this but what next you do it even when you don't select and scroll". They chose **"the night happens there"**: see "Choosing a floor" below.
    - And: "can we have some live elements like car parking people coming in and out that kinda vibe? trees breeze etc". They chose **ambient life and the visitor's own time of day, with no weather and no location** (asked whether weather would load the server: nothing here runs on a server, but weather needs the visitor's location and the hotel is not a real place).
    - Then, once the hub was alive: "can we have that live element throughout the scroll without hurting the server?" **Every place the camera rests now has a life of its own, and the forecourt keeps moving through the zoom**: see "Each place has a life of its own" below. Nothing on the page runs on a server (it is static files, and the visitor's device does the moving), so the only cost is bytes: about 0.2 MB for a visitor who stays at every place.
  - **Their benchmark** is their own sites: the portfolio (a dossier: a lamp clicks on, a folder is stamped DECLASSIFIED, the camera dives in) and jyxdi (a sketchbook: the mark drawn line by line, then "Open the sketchbook"). They want one world native to the subject, told as a small physical story.
  - **The argument.** Hotels already run modern PMS software (SkyHMS, Oracle's) and key cards. So the walkthrough **shows Clavis running a modern hotel**, with no "old way" in it. Plate 03, "Why switch", makes the comparison against "the usual setup": a PMS with tools glued round it, and people moving data in between. The founders' own version is "The bet" table in the app's README and its `docs/design-principles.md`. **Rules the owner set:**
    - **Name no competitor.**
    - **Claims are what the app does today, plus two promises:** it is hosted for the hotel, and it is live in days with the team trained. Never claim data migration or a lower price. `EARLY_ACCESS_BODY` still says "No setup fee, no lock-in" (the July copy); that is the owner's to keep or drop.
    - **What isn't built says so.** The room QR code is labelled "next" (the WhatsApp concierge and room service on WhatsApp are on production and claimed since 2026-11-15); Clavis Assistant "comes with the pilot", wherever it appears (01's first row, the 00:57 card, the morning's dashboard card, the screen-reader list, and plate 05 in `EARLY_ACCESS_ASSISTANT`).
    - **The key cards and locks are the hotel's own.** Clavis has no lock integration; it only knows key cards as a maintenance category and a "Lost key card" charge. Never say or show Clavis cutting, opening or talking to locks, and **never show a Clavis status changing because a key card was used**: that would claim the lock told Clavis. The 00:42 card has no key-card glyph for the same reason.
  - **The walkthrough** (`MarinaStage.tsx`).
    - **The hub:** the model on its walnut plinth, a room lit wherever `hotel.ts` has it occupied, and the Tonight panel (`TonightPanel.tsx`): occupancy, a floor slider and "Enter". Pointing at a floor turns its windows to the app's status colours (once the pointer has rested on it for 70 ms, so crossing other floors on the way to the panel does not change the pick). A mouse enters on its click; a finger picks a floor with the first tap and enters on the second.
    - **The hub is alive, and lit for the visitor's own time of day** (`model/Life.tsx`, `skyAt` in `layout.ts`).
      - Night, dawn, day or dusk by the visitor's clock (20:00, 05:30, 07:30, 17:30), on the same dark ground. No place, no season, no weather. The gate script marks `html[data-clavis-sky]` before the first paint and asks for that picture; `?sky=day` (night, dawn, dusk) shows another. The story inside is always the night; the owner's morning is always dawn.
      - A taxi pulls in under the canopy, waits and leaves; a car passes; guests walk in and out through the doors; the trees' crowns lean in a breeze. Each is a small canvas cut from the model's own render for that time of day and moved by a transform (Web Animations, on the compositor).
      - **They keep moving through the zoom in, and are under way again before a zoom out shows them** (`heading` in `MarinaStage`: where the move in hand is going). They rest once the stage has been scrolled off the screen (an IntersectionObserver in `Life`). The dawn model at the morning has the same forecourt, lit for dawn; its pictures are asked for when the camera reaches the back office.
      - **The cut-outs come as two small pictures a time of day** (`-life`, `-leaf`: their pieces side by side, `lifeAtlas` in `layout.ts`; 821 × 148 and 664 × 91 px, 10 to 16 KB), decoded from their bytes (`cutOut` in `Life.tsx`). They were first kept in place, in pictures the size of the exterior (4 megapixels each for thirteen small pieces). Decoding those held the main thread: 20 ms a picture in Chromium (85 ms with the processor slowed four times) and 97 ms in WebKit. That is fine at load and a missed frame when the dawn's are asked for in the middle of the night.
      - After dark, now and then a lit room goes dark and another comes back on. The dark window is the same room's, copied from a floor where it stands empty (`paintPane`), so it has its own mullions, rail and curtains.
      - **It can be paused:** one small pause button stops everything that moves by itself, outside and inside (`still`). It is beside Sound on the hub, beside "Back to the tower" inside, and with the asks at the morning. Motion that starts by itself and goes on needs one (WCAG 2.2.2); reduced motion gets the static page instead.
      - **The Tonight panel has no glass blur under 1024 px.** There it stands over the forecourt, and a backdrop blur over things that move is blurred again on every frame.
    - **Scrolling walks the night** through six places (`CHAPTERS` in `tour.ts`):
      1. the hub;
      2. 00:40, the front desk (the ID scan fills Form C);
      3. 00:42, the arrival's room (the guest's own key card; Clavis has had the room as occupied since the check-in);
      4. 00:57, the corridor: Clavis Assistant takes a request from a room on it;
      5. 02:00, the night audit in the back office;
      6. 06:30, the owner's morning on the model at dawn.
    - **Places 2 to 5 are seen at eye level, and the camera travels between them** (`model/walk.ts`). Each rests on a still; each move is a clip.
      - **In:** the floors above lift off like the lid of a model and the camera goes in, in one zoom, to the open ground floor (`dive`; `seated` and `carry` in `model/camera.ts`). Then it drops into that floor: the lens comes on, the cut walls rise to the ceiling, the ceiling closes over, and it is standing at the front desk (clip `enter`).
      - **Between rooms:** out of the room backwards through its door and along the corridor (`along`).
      - **Between floors: through light**, never a lift. The camera goes in towards something lit (the hotel's name behind the desk; the window at the corridor's end), the picture goes up into light, and it comes out of it on the other floor (`up`, `down`).
      - **Out:** up out of the back office as its walls sink to the cut (`leave`), then the zoom back out of the model, to the dawn.
      - Scrolling back plays the same clips backwards (`-r` files: a browser cannot play a video in reverse).
    - **Choosing a floor puts the night there** (`storyOf` in `hotel.ts`). Entering a floor from the tower is a detour to its board (`floor:N`), and from then on the arrival's room and the request are that floor's: the board, the check-in card, the captions, the rooms card, the Assistant's card and the marks on the pictures all name them. "Follow the night on floor N" goes to the front desk, where that guest is checking in. A visitor who only scrolls gets floor 3 (304 and 307). The floor's band is outlined in amber on the tower, and the panel says "1 arrival still to check in, for floor N".
      - **Every guest floor is the same, so the walk is filmed once** (`FILMED` in `walk.ts`: in N08, and in the corridor by N07's door). The page names the story's real rooms over those pictures. Only the door the request comes from is marked, never its neighbours.
    - **Each stop** has a caption on a dark card, bottom left (a log line in mono, then the title and sub), a drawn Clavis screen bottom right (`marina/cards/`), and at the room and the corridor a mark pinned to the picture (`MARK`, `project` in `walk.ts`): the room's number and what Clavis has it as. The picture's middle and top stay clear.
    - **Each place has a life of its own while the camera rests there** (`model/live.ts`, `model/Alive.tsx`; design in `docs/superpowers/specs/2026-11-14-clavis-alive-design.md`).
      - **What moves.**
        - 00:40, the front desk: the scanner's light runs the passport's length, the receptionist looks down at it and then turns to her keys, the guest shifts from foot to foot. Eight seconds, then a rest of 1.5 to 5 s.
        - 00:42, the room: lights of the city come on and go off beyond the window, and an aircraft's light crosses high up, out of sight behind the post between the panes. Nobody: the room is the guest's.
        - 00:57, the corridor: at its far end the last door on the lit side opens (its room's light on the walls), a guest in a robe comes out, stands a while at the window over the city and goes back in. Twelve seconds, then 9 to 16 s of rest. The request's own mark calls: a ring from its dot.
        - 02:00, the back office: on the screen the night's figures clear and post again one row at a time, and the clock's colon keeps the seconds. Ten seconds, round and round.
        - 06:30, the morning: the forecourt at dawn.
      - **A place's life is a small film of only the part of the picture that moves** (`live-<place>.mp4`, 25 to 95 KB: 208 KB for the three on a desktop, 77 KB for the two a phone shows). It is rendered through the still's own camera, from the still's own samples and noise, at the still's size (see "The pictures"), so wherever nothing has moved it is the still to the bit; before encoding its edges are blended back into the still's own pixels. The city needs no film: eleven dots and one moving dot, pinned with `project()`, whose opacity and transform the compositor changes.
      - **The walk's frame is laid out in the still's own pixels** (2560 × 1440, or 1080 × 1920 upright) and scaled onto the stage by one transform (`MarinaStage`'s ResizeObserver; `stage.css` says why). A still, the clips and the film then share one grid, and the film sits on whole pixels of it. Laid out by percentages of a stage-sized box, the film was half a device pixel off and every edge in it jumped as it came up (measured: the mean difference from the still alone fell from 1.3 to 0.5 of 255, in Chromium and WebKit, at six window sizes). The marks are words, so they stand outside the frame, over the same box (`.mr-marks`).
      - **When it starts and stops.** The life layer comes up 0.9 s after the camera lands (the room's lights with it); the film is asked for at 1.5 s, fetched whole, played from memory, and faded in over half a second on its first frame, which is the still. The moment a move starts the layer is let go: it fades over 180 ms across the clip's first frames, which begin on that same still, and the video is hidden with it (left for the next landing, the last place's film showed over the next place for a moment).
      - **Never in the way.** A film that has not arrived, that the browser refuses to play (after one refusal no other is asked for), that `saveData` rules out, or that the card would hide (the corridor's, on a phone: more than 80% of it lies under the card) is simply not there. A visitor who rests under 1.5 s at a place is not sent its film.
      - **What it must not show.** The scanner is the hotel's own. The guest in the corridor is nobody in the story: not 307, and not housekeeping bringing the towels, which would show a delivery the page does not claim. The office screen is rows of bars, as the still's is. Nothing shows Clavis and a lock.
      - **Don't** lay a film out by percentages; don't ship a film drawn from fewer samples than its still (see "The pictures"); don't give a place a second `<video>` among the clips (`walkPlayer.ts` takes `video.mr-clip` only); and don't put anything in a film's region that the film does not own, or it will be frozen as it was at render time.
    - **The morning** is the owner's brief (`OwnerBrief`): only what the app's dashboard shows, with no AI-written summary (the owner's call: "real pieces").
    - `MarinaStatic.tsx` is the whole night as stacked plates under reduced motion.
    - **For keyboards and screen readers:** after a click or an arrow key, focus goes to the place asked for (Enter on the hub, "Back to the tower" inside, the asks in the morning), and a polite status reads the caption on arrival. The captions themselves are `aria-hidden`.
    - **On a phone** the walk has its own upright pictures and clips (`framingOf`), the words go back to the top under a shade, the card is scaled to the room left under them, and the picture shows between the two (`fit`).
  - **The pictures** are rendered by `tools/clavis-model/`: the model's (`public/apps/clavis/model/`) and the walk's (`public/apps/clavis/walk/wide/` and `tall/`).
    - **Regenerate them with** `PLAYWRIGHT_CORE=… CHROME=… node tools/clavis-model/build.mjs` (about 30 minutes for the model and the walk, and 65 more for the six films of what moves; a name or a prefix such as `wide/` renders part; the file's header lists the working options). It needs a GPU (on a Mac, Chrome for Testing with `--use-angle=metal`) and `ffmpeg` with libx264. **Restart `next start` afterwards:** it lists `public/` once, at boot, and answers 404 for a file added later.
    - **The scenes are plain data** in `marina/model/scene.ts`: boxes, cylinders, lamps. They share `layout.ts`, `hotel.ts` and `walk.ts` with the page, so a window is lit in the picture exactly when its room is occupied, and the page's overlays land on the picture to the pixel.
    - **The renderer** (`render.js`, three.js in a headless browser). Each of 384 samples draws the scene under one shadowed light from a new direction of the sky and one from the key light's disc. Averaged, that gives soft shadows, ambient occlusion and antialiasing with nothing faked.
    - **The model's own pictures** use the page's isometric projection: the exterior at night, dawn, day and dusk (with nothing in it that moves), the ground floor, a guest floor (shared by all twenty), and the night's people on floors 3 and 12 as overlays. Cut out of each exterior, as pictures of their own: what comes and goes on the forecourt with its shadows (`-life`), and the trees' crowns (`-leaf`), each kept as its pieces side by side (`lifeAtlas`), not at the exterior's size.
    - **A guest floor's room floors are left clear** ("catcher" surfaces): the page paints each room's status colour underneath and the picture lays its shadows over it. That is how one picture serves every floor.
    - **The walk's pictures** come from the same solids through a posed camera (`Pose` in `walk.ts`): a still per place and framing, and five clips per framing, each also encoded backwards.
      - **A frame's samples are spread along the camera's move and across its lens**, so motion blur and depth of field are real.
      - **`persp` runs from the model's own parallel view to a lens.** A clip can therefore begin exactly on the open ground floor's picture: the page lays that picture under the clip's first frame (`OPEN`, `onto` in `camera.ts`), and no cut shows.
      - **One ground floor serves both.** Walls marked `grow` stand cut at 1.5 m in the model's picture and to the ceiling at eye level; `lift` things ride up with them (the hotel's name); `under` things (ceilings) are seen only by a camera below them. The light goes from the open model's to the interior's as the walls rise (`lightIn`).
      - **Clips are 60 frames a second, 1280×720 or 720×1280, H.264**, tagged sRGB (transfer 13) with a bitstream filter. So tagged, a frame shows the same colours as the stills in Chromium and WebKit (measured: flat areas within 2 of 255). Untagged, a browser may read them as BT.709 and the handover to the still shifts.
      - **Sizes:** a clip is 300 to 550 KB; a walk straight through sends about 2.2 MB of film on a desktop and 1.9 MB on a phone, fetched a move ahead. The stills are 25 to 70 KB each.
    - **A place's film** (`LIVE_FILMS` in `scene.ts`, `film` in `render.js`) is the place's still drawn again, frame by frame, with some of its solids moved, and only the rectangle they fall in kept (`liveRect` in `live.ts`: their boxes through the still's camera, a margin, even pixels).
      - **What a film moves is written by a function of time** (`deskLife`, `requestLife`, `closeLife`) and tagged `live:<place>` in the scene. Every other picture calls it at 0, where it writes the very solids the stills were drawn from: re-rendered from the changed scene, the stills came out byte for byte the same. A moved solid carries a transform (`xf`); a figure has a stance (lean, sway, nod, each arm and leg, rise). At rest nothing carries one.
      - **Each frame is drawn exactly as the still is:** all 384 samples, the same seeded noise, the still's size. `--check` draws the still again on its own, whole, and reports how far the film's first frame is from it: 0 of 255 for all six.
      - **`--film-samples=96` is only for looking.** It draws a frame from fewer samples and adds the difference to the still: four times as quick, and right for judging a motion, but where what moves hides something bright and far out of focus (a city light, the clock) the two were drawn from different samples and it shows through as a scatter of dots. Shipped that way first, the guest at the window had the city's lights on her back.
      - **Whatever lights a film adds must end inside its rectangle.** The open door's light in the corridor reaches 2.7 m, and the film's box starts that far before the door. A light that reached further would stop at the film's edge.
      - **30 frames a second (20 for the office screen), H.264 at CRF 21, tagged as the clips are.** About 3 s a frame at 2560 wide.
    - **Rules the scenes keep** (also at the top of `scene.ts`): nothing see-through in front of a catcher; in front of the podium's two near faces, nothing taller than its distance from the face, or it would lift off with the building; and the places the forecourt's movers are cut from stand apart on the picture, clear of the street lamps' posts (`layout.test.ts` checks the first part).
  - **The never-stuck rules.** The owner: "it should not get stuck at the middle". The old night was a 10.5-screen pin with a WebGL scene on the main thread.
    - **Scroll only chooses the next place** (`targetIndex` with hysteresis, `tour.ts`); it never scrubs a move. Every move runs on its own clock to its end: a Web Animation on transform and opacity (`moves.ts`), which then commits its last frame (`commitStyles()`, then `cancel()`), or a clip played to its last frame (`model/walkPlayer.ts`).
    - **A fling hurries the running move** (`playbackRate` 1.75, the clip's too) and keeps only the latest target. Catch-up moves play hurried. A two-step plan (inside ↔ morning) plays both steps at once. Places that are not neighbours are joined by a cut through light, never by a chain of clips.
    - **A clip is never started on hope.** Clips are fetched whole, a move ahead (`nextClips`), and played from memory. If one is not here yet, if the browser will not play it (an iPhone in Low Power Mode refuses; so does `saveData`), or if it stalls for a second, `play` says so at once and the stage makes the same move as a cut through light (`through`). Checked by blocking every `.mp4`, and by making `play()` reject: the night is still walked, in under 4 s a move.
    - **A still that has not arrived leaves the place's open floor up** (after a dive, and after a move between rooms too: never the last place's picture under this place's words), and takes over when it has (`settle`). A move never waits on the network. That late fade is kept in a ref and cancelled when a move starts, or it would bring the walk's layer up over wherever the camera had gone.
    - **A video a move has taken is not touched until it is off screen again** (`taken` in `walkPlayer.ts`): a slow fetch from an earlier place must not reload it. A clip that neither plays nor refuses is asked twice, then never again.
    - **Scroll steers the stage only once it has placed itself** (`placed`). A scroll the browser restores on a reload can be reported before the mount effect reads the page; a move started then was orphaned when the effect set the director, and the stage stayed "moving" for good (Chromium, intermittent, found 2026-11-14 by reloading part-way down the night). `run` also stands down if the director no longer has its run.
    - **The zoom into the model lands a breath before the clip starts** (`flow`), and the clip starts from rest. They were first joined at speed, and that was taken out: a browser takes 30 to 100 ms to put a video's first frame on screen, and at speed that reads as a stall in the middle of the move.
    - **Nothing holds the page.** The stage never captures a wheel or a touch. The track is short: 100vh + 5 × 40vh, or 36vh per step on phones. React renders only when a move starts or lands. `data-at` and `data-state` on the stage drive the CSS and the test harness.
    - **Every layer of the model is a canvas** (`model/paint.ts`), painted once from a bitmap decoded off the main thread. An `<img>` or SVG `<image>` is decoded again whenever its layer is first shown at a new place or size, which is the first frame of a move: 40–65 ms a picture on a laptop (Chromium's trace), several times that on a phone.
    - **Hidden is opacity 0.001, never 0** (`HIDE`), for the model's layers and for the words and cards over them. A browser skips painting a layer at 0, then paints it in the middle of the move that reveals it.
    - **The exterior is never quite opaque** (`SHOW`, 0.999). It has a layer inside it (the lid), and WebKit draws such a group differently at exactly 1: crossing that line mid-dive cost a 40–50 ms frame each way.
    - **Nor is the walk's layer** (`UP` in `MarinaStage`), the clips' wrapper or the life layer: each has layers of its own inside it. Once the life layer was inside the walk's, its reaching exactly 1 as its fade ended (`commitStyles`) cost WebKit a frame of 40 to 55 ms on the way down to the desk, every time. At 0.999 that frame is gone.
    - **One zoom per floor** (`roomStop`, `doorStop`), and the ground floor and the story's floor wait, unseen, at that zoom. A browser draws a layer for the scale it is at.
    - **The walk's stills are canvases too, and its two `<video>` elements are only ever shown and hidden by opacity.** The clips' wrapper is what fades at a handover.
    - **Once the camera is inside, the exterior goes back to its own size** (`park`). Left zoomed several times over, it is a very large layer to keep drawn.
    - **Never set a CSS custom property on the stage** while it is live: WebKit restyles everything inside it (up to 52 ms, measured). Write on the element that uses the value, and only when it changes.
    - **No filters, masks or blend modes on anything that moves.** WebKit re-rasterises them under a transform.
    - **A place's life never starts in a move's first frames and is let go as the next begins** (`Alive.tsx`: 0.9 s and 1.5 s after landing). Its layer (`.mr-alive`) is never quite opaque, for the same reason the exterior is not: it has layers of its own inside it.
    - **Nothing large is decoded in the middle of the night.** The dawn forecourt's pictures are asked for when the camera reaches the back office. As exterior-sized sheets they cost two main-thread frames of 97 ms each in WebKit there (and 80 to 100 ms in Chromium with the processor slowed four times); as small side-by-side pictures (`lifeAtlas`) there is no long task after any landing.
    - **Tried and removed:** a slight push-in of the camera while scrolling inside a chapter. Starting and stopping it cost dropped frames on the compositor in Chromium.
  - **The page-side model** (`marina/model/`).
    - `iso.ts` is the projection (`P(x, y, z)`), `layout.ts` the building: the plinth, a podium, twenty floors of eight rooms, the façade's grid, the forecourt's movers and their ways (`LIFE`), the times of day.
    - **`hotel.ts` is the one source of the hotel's numbers.** A letter per room (`PLAN`) is hand-set to 118 occupied, 27 ready, 4 clean, 9 dirty and 2 cleaning, with no two floors alike and a room ready on every floor. It also holds the 2 am close (ADR ₹6,450, RevPAR ₹4,797) and the morning. The panel, the cards, the renderer and the tests all read it.
    - **`storyOf(floor)` is the night on a floor:** its arrival takes the floor's last ready room (a lower one may be kept: 1602 is, for an early arrival), and the request comes from N07 where that is occupied, else from the floor's first occupied room. Floor 3 gives 304 and 307.
    - **`walk.ts` is the walk's cameras:** where the camera rests (`STOP`), the clips' paths (`CLIPS`), the part of the ground floor's picture a clip begins on (`OPEN`), and `project`, which puts a point of the hotel on a still. `tour.ts` says which clip makes which move (`walkClip`, `openClip`).
    - **`live.ts` is what moves at each place:** how long its film is and whether it goes round or rests between plays (`LIVE`), the part of the still it covers (`liveRect`), and the city's lights and the aircraft's way as points on the room's window (`CITY`, `PLANE`). The renderer and the page both read it.
    - **The story's floor is shown twice:** as it stood at 00:40, with the arrival's room ready, for its detour; and after the check-in (`checkedIn`), with that room occupied. The second is only seen when a fling goes straight from outside to the room or the corridor (the zoom lands on the open floor, then light).
    - **What lifts off in a dive** is `liftOutline(n)`: the building's own outline above that floor's sill. The picked floor's windows are `windowPanes(n)`: the part of each pane the façade's fins and plates leave in view.
  - **Plate 02, Ask Clavis, is parked** (`AskClavis.tsx` and `ask.css`, not rendered, 2026-11-15). The owner asked for the AI first, and the plate became the first row of 01 What it runs (below). Its three demos were Ask (scripted answers to the app's own first questions), Show me (a check-out walked on a drawn screen: a step moves on only when the visitor presses the lit control, and Stop says what was really done) and Do it for me (a maintenance request filled in, then "Save this now?", nothing saved without "Yes, save"). The `marina/assistant/` parts it used still serve the night's 00:57 card.
  - **The page sells (2026-10-25).** The owner: "I want the website to sell something". **"Book a Demo" is the main ask everywhere and the pilot is the closing offer**.
    - Order: Clavis Hotel → **01 What it runs** (paper, Clavis Assistant first) → 02 Try it (bone) → 03 Why switch (paper) → 04 Fewer mistakes (bone) → 05 the pilot (ink) → 06 Book a demo → the close, "Co-developed with AHG" (ink) → product row → footer (sheet 08 / 08).
    - **01 What it runs** (`ClavisModules` in `Plates.tsx`, `MODULES` in `content.ts`) opens on **Clavis Assistant** (the owner, 2026-11-15: "that AI feature should be the first one"), its row labelled "comes with the pilot", then one row per desk: Front desk & PMS, Housekeeping, Room service & F&B, Accounts. Each row has the owner's own headline, ticks and the app's real screen, then a closing "Book a Demo". The headline is "One assistant. Four desks. One record."
    - **Each screen is the visitor's to work (2026-11-15).** The screens were first made to play their moments by themselves the same day (a drawn pointer and a camera). The user: "this scroll looks like a video it has to feel... when people move with cursor". Offered "you do it", the cursor as a playhead, or the screen following the cursor while the steps play themselves, they chose **"You do it": nothing plays by itself**. The code is in `app/clavis/_components/desks/`: the stage (`DeskScreen.tsx`), the desks as steps (`scenes.tsx`), the Assistant's row (`assistant.tsx`), the framing maths (`camera.ts`, tested) and `desks.css`. Designs: `docs/superpowers/specs/2026-11-15-clavis-desks-alive-design.md`, then `2026-11-15-clavis-desks-you-do-it-design.md`.
      - **How it works.**
        - A scene is steps, from `start`. A step says what to press (`say`) and offers acts. An act is a target (a box on the capture in its pixels, or a place on the phone beside it in the phone's own units), a label, the step it leads to, and the beats the app answers with (`then`: the camera, a phase, the result's note).
        - What to press glows amber: it breathes three times, then holds. The site's cursor names it (`data-cursor`). The press does the step, and nothing glows while the app answers it.
        - **The next target glows only once it has stopped moving:** once the camera is 70% through its time (98% of its way), and 0.6 s after a phase change. Lit sooner, it moved under the cursor and a quick click missed it; and a glow starting over a card still sliding in cost WebKit a frame.
        - The line on the screen (bottom left, under the screen on a phone) says what to press, then names the result in gold. "Start again ↺" under the screen goes back to the start.
        - **A light follows a mouse across the glass, and the screen's shadow (`.dk-shade`) moves away from it. The screen itself never tips:** rotated even 2° toward the cursor, Chromium redrew the capture at a lower resolution and its text went soft (measured). The screen still rises out of a tilt as it scrolls in.
        - Pointing at a tick moves the camera there, as before, and the visitor's place in the steps is kept.
        - **On a phone** the presses are also buttons under the screen (`.dk-line-acts`), readable where the targets are small. A lone target is never under 44 px on screen (`--k`, the camera's zoom, set on the button itself).
        - **Keyboard:** every target is a button. After a press, focus goes to the next one, and to "Start again" at the end. A polite live region reads each step and the result.
        - **Reduced motion:** the steps still work, with no rise and no light, and the camera cuts.
      - **Clavis Assistant's row** is on the dashboard's own capture, resting zoomed on its search bar. What is drawn is the app's own, word for word, from `develop`: the bar ("Search, or ask Clavis…", the orb); pressed, the panel ("Ask Clavis", its welcome line, the chips); a reply streamed in word by word; MODE_LINES before a guide; the guide's glow round the screen and its pill (Show me or Do it for me · Step n of 3 · Stop). Its three chips are two of the app's first questions and a typed job:
        - **Ask** ("Which rooms are ready?"): "2002 is the one room ready. 21 rooms need cleaning, and 2010 is being cleaned now", the capture's own figures. The answer is in the panel only. The Assistant does not light the board for a question, so nothing is lit.
        - **Show me** ("How do I check a guest out?"): 1001 (leaving today) is lit, then Collect, then Check out, and the visitor presses each. Check-out takes a payment, so it is never done for them.
        - **Do it for me** ("Send two extra towels to 1002", the app's own example of a do guide in `guide.spec.ts`): Clavis presses Clean and types the note on a drawn room card, then asks "Save this now?" with "Yes, save" and "Not now". Nothing is saved without the yes.
        - After a guide the camera draws back to the whole screen. Zoomed on the result, the bar to ask again was off the screen and could not be pressed.
        - Its caption: "The app's own screen · Clavis Assistant drawn over it · comes with the pilot · scripted".
      - **The desks are true of the app.** Every room and order is from the captures of Clavis Test Hotel.
        - 2002, the one room ready, takes a walk-in: the specimen passport is scanned, `FORM_FIELDS` type themselves, the check-in makes the room occupied (never a key card), and the legend reads Ready 0 and Occupied 3.
        - The floor app marks 2010 clean. The board shows it only after the visitor presses its own reload: nothing on a Clavis screen updates by itself.
        - 2002 orders Veg fried rice through the concierge's menu link on WhatsApp. Its ticket lands first on the kitchen screen, which does poll, so landing by itself is true. The count reads 31.
        - The accountant opens Room service sales, where 2002's line has its CGST and SGST.
        - Under each screen: "The app's own screen · the steps drawn over it".
      - **Pieces and figures.**
        - The occupied tile, the Room 2005 ticket and the reload icon are cut from the capture's own pixels.
        - "Room 2002" uses the chip's own "2".
        - Changed numbers are drawn into small canvases at the capture's resolution, with Inter's `fillText` on their measured baselines. As page text they were laid out at the screen's resting size (5 to 7 px), and the camera magnified the rounding to 3 px off the line.
        - Inter is served from `app/clavis/_fonts/inter-latin.woff2` (SIL OFL, `OFL-Inter.txt`), because `next/font/google` fails Turbopack's build here (see `layout.tsx`).
      - **What keeps it smooth (measured 2026-11-15).**
        - **Chromium:** the capture is a canvas holding a bitmap from `createImageBitmap` (`bitmaprenderer`), decoded off the main thread. An `<img>` there is decoded again at each new zoom.
        - **WebKit:** `createImageBitmap` runs on the main thread (34 to 47 ms a capture, a missed frame each), so the capture stays the `<img>` in a layer of its own (`data-direct`) and the camera scales it.
        - **WebKit crops come from a plain `<img>` of the same file.** WebKit's `drawImage` reads the source in the file's pixels, but a srcset image's `naturalWidth` is density-corrected (812 for 2400). Cut from the srcset `<img>`, the ticket came out as a piece of "Hot Kitchen".
        - **Never put `will-change` on anything inside the camera:** Chromium would hold it at the scale it was made at, and it blurs as the camera moves in. The phone, the line and the shadow sit outside the camera and have it.
        - **On a phone the line hangs out of the page's flow**, in a room under the screen sized for the scene's most buttons (`--acts`, set once). In the flow, each change of its words laid the whole page out again: in WebKit at phone size, a missed frame at every press.
        - **No "₹" in a label.** The cursor and the phone's buttons set labels in fonts without it, and WebKit's first fallback for the glyph cost two frames of 80 to 150 ms. The drawn button keeps the app's "Collect ₹8,640".
        - "Start again" is always laid out, hidden until used, so its coming does not reflow the caption beside it.
        - Each screen's image is fetched a screen and more ahead (`loading` flips to eager when near); the canvases are let go when far.
        - Phones get the 1920 capture (`SIZES`).
      - **Measured** in headless Chromium and WebKit at 1440×900 (2×) and 390×844 (3×), pressing what glows through every step of every row (the Assistant's three ways included), and through a wheel scroll of the section:

        | | Chromium | WebKit |
        |---|---|---|
        | scroll through the section | 16.8 ms max | no frame of 33 ms |
        | every step, desktop | 16.8 ms max | 26 ms max, none of 33 ms |
        | every step, phone | 16.8 ms max | the desks 27 ms max, none of 33 ms; the Assistant 2 frames of 33 to 37 ms, each at a press |

        Not yet checked on a real iPhone or in Safari itself. Verify with `pnpm test` (`desks/camera.test.ts`) and by working each row in both engines. In development, `scenes.tsx` asserts that every act leads to a step its scene has.
    - The copy is the owner's notes with only the untrue parts changed. The key card is the hotel's own, so Clavis "already has the room as occupied". Since 2026-11-15, guests ordering on WhatsApp is claimed (it is on production), and only the room QR code is a dashed **"Next"** note. "Before the guest has put the phone down" is gone, because the kitchen screen polls.
    - **`ClavisWaitlistButton` takes `intent`.** `"demo"` is the default: "Book a Demo", FormSpark `source: clavis.demo`. `"pilot"` is "Join the Pilot", `source: clavis.waitlist`. It also takes `variant="outline"` for the quieter second ask. The nav, the hero, the morning and 01 ask for the demo. 05 asks for the pilot, with the demo beside it in outline.
  - **Facts checked against the app (2026-10-19 review, re-checked 2026-10-25 and 2026-11-13), easy to break:**
    - The night audit runs at **2 am** (`NIGHT_AUDIT_TIME_LABEL`; the cron is 02:00 IST). 01:01 was one test run.
    - **HR & Payroll is closed** ("Under renovation", `closed-areas.ts`), so payroll is not claimed.
    - One ID scan fills the check-in and **the passport details** on Form C; a visa is a second photo.
    - The WhatsApp concierge is **buttons and keywords, no AI**: a keyword request becomes a ticket for the right team, food words get the menu, anything else goes to a person. The drawn chat and the Try demo show only that.
    - Clavis ships a Tally feed and a GSTR-1 export, so the usual column never names Tally.
    - Nothing pushes room changes live to other screens, so no "at once", "live", "instantly" or "in real time". The kitchen screen **polls every 5 s and chimes** on a new order (the KDS every 10 s); the housekeeping board and the rooms grid need a reload.
    - An F&B charge reaches the folio on its own when room service is ordered from the Rooms panel, or by the guest on WhatsApp (the signed `/m` link, `apps/web/src/app/m/guest-order.ts`, through the bill's own GST function). From the F&B point of sale, "charge to room" is a step at billing.
    - **The app's branches, as fetched on 2026-11-13:**
      - `production` was promoted from `develop` on 2026-10-27, and CI and uptime cover it. It carries the ID scan and the WhatsApp concierge.
      - `develop` is 65 commits ahead of it and is the only branch with Clavis Assistant.
      - `main` stopped on 2026-07-27.
      - **The owner's call (2026-11-15): on production counts as shipped.** So the WhatsApp concierge and room service on WhatsApp are claimed, and the room QR code, which is not built, stays "next".
      - Guest self-ordering by a signed WhatsApp link to `/m` is on production (checked 2026-11-15). The other items noted on 2026-10-25 as `develop`-only (housekeeping push notifications, the full tax invoice, nightly posting with a trial balance, report emails) have not been re-checked against `production`. Check each before claiming it.
  - **The intro** (`_components/intro/`, the owner chose "the mark") follows jyxdi's pattern on a dark, warm ground. The wordmark draws itself stroke by stroke, and the amber dot drops into place and blooms.
    - A hand (Caveat, `--font-hand`, used only here) writes "the key to running it all, intelligently." and underlines the last word. It is written in two halves (`.cv-l1`, `.cv-l2`) so a phone wraps it before "intelligently".
    - Then comes "Open the door →", or "wait a moment" (it opens itself 10.5 s after navigation starts). Opening fades it into the hub.
    - **"Skip intro"** sits beside Sound in the top-right corner from the intro's first second (the owner, 2026-12-01). It does what "Open the door" does.
    - **How it runs:** pure CSS keyed off `html[data-clavis-intro]` (`play` → `open` → `done`), which an inline gate script in `page.tsx` sets before first paint. It shows on the first visit per session, never on a deep link or under reduced motion, and `?intro` replays it. The page behind is inert while it plays; a CSS failsafe hides it at 14 s whatever the scripts do.
    - **A wheel or a swipe that opens it holds the page still** through the fade (`lockScroll`) and puts it back at the top. It used to carry on scrolling underneath and skip the hub (measured 2026-11-13: y 600 on a desktop, y 1235 on a phone).
    - **No filters on the intro's animated layers.** The strokes and the handwriting are painted on the main thread (`stroke-dashoffset`, `clip-path`). A `blur(60px)` over the drifting orbs, `drop-shadow`s on the dot and the swash, and a `brightness()` fade over the whole screen were removed; the worst intro frame went from 433 ms to 17 ms.
  - **Sound** (`marina/sound.ts`) is synthesised with Web Audio, so there are no files. The cues are the scanner at the desk, a chime and the latch at 304, air on the way into a floor, a ping for the request, a tick for the audit, and a swell for dawn. It is off by default, the owner's call. The context is created only from a gesture, and cues are dropped (not queued) while it is suspended.
  - **Try it** (`Try.tsx`, plate 02, bone) has four self-contained demos: an ID scan by drag or button, a WhatsApp chat whose requests become tickets, a room-QR menu whose orders land in F&B and on the folio (captioned: the QR code is next, guests order on WhatsApp today), and a spreadsheet vs dashboard slider.
    - **Never give the demo panels an exit animation.** The scan demo's shared layout (`layoutId`) holds `AnimatePresence mode="wait"` open, and the panel sticks. That shipped once and was caught in testing.
    - The passport takes `touch-action: pan-y`, so a vertical swipe on it still scrolls the page.
  - **Real screens** are in `public/apps/clavis/screens/`: dashboard, housekeeping, the kitchen screen (`fnb-orders.png`) and accounts.
    - They were recaptured on 2026-11-13 from the Clavis app (`~/Developer/nixe/external/clavis/clavis`, run locally) on the **"Clavis Test Hotel"** demo property.
    - Guest names were swapped for invented ones and warning banners hidden in the shots.
    - Never use the app's Guests screen: some names and phone numbers there may be real.
    - The homepage card's lens (`CardSchematic.tsx`) is measured on this `dashboard.png` (re-measured 2026-11-13, when a search bar had pushed the page down about 6%). The capture has no night-audit strip, because the "Last night was never closed" banner was hidden, so the lens no longer labels the audit.
    - The capture still shows a red "Your shift ended at 06:00 am — count your drawer" pill. It was not on the owner's list of warnings to hide.
  - **The ID scan is real** (`apps/web/src/lib/id-scan.ts`: zxing reads ID QR codes, Tesseract reads the text, and the photo is read on the desk's own computer). The page draws ICAO 9303's public specimen passport (the fictional state of Utopia), because a real guest's ID never goes on a website.
  - **Verifying it.**
    - `pnpm test` runs the pure modules: the director and which clip makes which move, the hotel's numbers and the night on every floor, the projection, the layout (lift outlines, window panes, image names, the forecourt's cut-outs, the times of day), the camera (a seated floor and the exterior stay one picture through a dive; a part of a picture laid over a frame), the walk's cameras (the clips join the stops end to end; a floor change is cut in light), what moves at each place (a film is a small part of its still, on even pixels; the city's lights are in the glass) and the Assistant's script.
    - **In a browser:** use Playwright on a production build, with "Google Chrome for Testing" (`--headless=new --use-angle=metal`) and WebKit.
      - Skip the intro with `sessionStorage` `clavis-intro`.
      - Drive the scroll with the wheel, because lenis owns it and a `window.scrollTo` gets overridden. CDP wheel deltas arrive scaled by 1/DPR, so measure the factor first.
      - A stop counts once `data-state="rest"` reads twice, 150 ms apart.
      - **Wait 4 s after load before walking.** The walk's first clip and still are asked for once the page has gone quiet (2.5 s); walked sooner, the first move is honestly made through light.
      - `window.__clavisWalk` counts how each move was made (`clip`, `light`). `?sky=day` (night, dawn, dusk) sets the hub's time of day. `.mr-ext[data-asleep]` is how many lit rooms have gone dark.
      - A place's life: `.mr-alive[data-on]` names the place whose life is up, `.mr-live` is its film (playing once its inline opacity is 1), and `getAnimations()` on `.mx-sprite` (under `.mr-ext` and `.mr-ext-dawn`), `.mr-city` and `.mr-plane` says what is running.
      - A video's own smoothness is `getVideoPlaybackQuality()` on the `.mr-clip` elements (it resets when a clip is loaded).
    - **rAF intervals measure the main thread only.** A slow frame with no main-thread task behind it is the compositor waiting (an image decode, a layer drawn again). Chromium's trace (`browser.startTracing`) names it; the "long animation frame" observer stays silent for those.
    - **WebKit rounds frame times to whole milliseconds,** so a blank page already reads p99 18 to 19 ms. Judge WebKit against its own idle floor and count frames of 33 ms or more (a missed refresh), never against Chromium's 16.9 ms.
    - **To find what a slow WebKit frame was doing** (there is no profiler for it here): in an init script wrap `Element.prototype.animate`, `Animation.prototype.commitStyles` and `cancel`, and the media element's `play`, `pause` and `load`; log each call with its time; print the calls that fell inside the slow frame. Then switch parts of the page off at runtime (remove `.mr-alive`, cancel the forecourt's animations) and compare runs taken turn about, because one run on a busy machine proves nothing. That is how the walk layer's `commitStyles` was found.
    - **Measured 2026-11-14** at 1440×900, 2×, with every place alive:

      | | Chromium | WebKit |
      |---|---|---|
      | p99 frame through the whole walk | 16.8 ms | 18 ms (idle floor 18 ms) |
      | worst frame | 16.8 ms | one frame of 30 to 59 ms as the last move starts; the rest under 33 ms |
      | stalls at 335, 975, 1970 px/s | 0 | 0 |
      | at rest within 5.6 s, 40 random stops | 40/40 | 40/40 |
      | the ten moves, there and back | all by their clips | all by their clips |
      | a move between rooms, first notch to rest | 2.7 s | 2.8 s |
      | hub ↔ front desk (the zoom and the clip) | 4.3 to 4.6 s | 4.4 to 4.7 s |
      | video frames dropped | 1 of 141 | 0 of 133 |
      | life at every place, through the zoom, under the pause | desktop and phone | desktop and phone |

      - A 12-notch fling plays one move. No three.js loads on /clavis.
      - **Before the walk was film,** WebKit had one to four frames of 33 to 41 ms in every walk. It now has none or one: a main-thread frame as the next place's words and card are set, 260 ms into a move. The clip itself is decoded and shown off the main thread, and drops no frames.
      - **Don't paint a still with `drawImage`.** A 2560-wide picture drawn onto a 2D canvas cost WebKit a 33 ms frame each time. The still's bitmap is handed to its canvas whole (`bitmaprenderer`, `walkPlayer.ts`).
      - **With every `.mp4` blocked, and with `play()` made to reject,** the night is walked through light, five moves, each at rest within 4 s.
      - **Reloaded part-way down the night** (the browser restores the scroll), the stage is at rest at that place with its still up, and the next step plays its clip, in both engines.
      - **Weight:** about 1.7 MB by 4.5 s after load on a desktop and 1.2 MB on a phone (the model, the first clip, the four stills, the forecourt's cut-outs; the exterior for the day is 60 KB lighter than the night's). The whole night walked forwards, resting a second and a half at each place, is 3.6 MB and 2.7 MB: the walk's film is 2.1 MB and 1.8 MB of it, the places' own films 208 KB and 77 KB, the dawn forecourt 43 KB. The way back is fetched only for a visitor who stays 4 s at a place or has gone back once (it doubles the walk's film).
      - **With the processor slowed four times** Chromium had at most one frame of 33 ms in the walk, at rest, as a place's film starts, and no long task after landing at the desk, the room or the back office (CPU profile). While the forecourt's cut-outs were exterior-sized sheets there were two, of 80 and 100 ms, 0.45 s after landing at the back office.
      - **WebKit's one slow frame is the first of the last move** (the back office's clip has ended and six layers start to move at once: the walk's fade, the zoom out, the dawn). In five walks on a Mac busy with other work it took 30 to 59 ms. With the life layer or the dawn's forecourt removed at runtime it took 30 to 36 ms, and the day before, without them, at most 33: so they may add to it. Not yet checked on a real iPhone.
      - Caption text was last measured against the model's open floors (at least 4.4:1). At eye level the caption stands on its own dark card, so the picture behind it no longer decides its contrast.
- **The Courtsy lens** outlines regions measured in pixels from `public/apps/courtsy/screen-1.png`. Replace that capture and the drawing must be re-measured. Its screenshot alt texts were rewritten in v2 because three described screens that were not in the images.
- **The Pico lens** shows where data lives (this iPhone → your own private CloudKit database; "NIXE server: none"). It deliberately lists no network requests: FX is not sold on /pico, and a list without it would read as complete.

Regia is the venue-management product seeded by the `smb-hall-management` build (in `NIXE/External Projects/SMB`). Two things about its copy are deliberate and must not be "corrected":
- **The client is never named.** It says "a marriage hall in Tamil Nadu", not Sri Murugan Bhavan. The user chose to anonymise them.
- **Regia has no logo asset.** The homepage card and the page both render the name as type (the `browser` icon kind falls back to a typographic wordmark when `iconSrc` is absent). Don't invent a logo file.

### Book a demo (the `#book` plate, 2026-11-02)

`/clavis`'s last plate before the close is **06 Book a demo** (`ClavisBook` in `app/clavis/_components/BookPlate.tsx`, after 05 Early access; the footer sheet is now 08 / 08, since Ask Clavis folded into 01). Every "Book a Demo" (`ClavisWaitlistButton` with `href={CLAVIS_DEMO_HREF}` = `"#book"`) glides there through `scrollToY` (lenis), never a native jump. `/clavis/demo` is the same plate alone (index 01), the link to put in emails, so the nav's `#book` works there too.
- The plate is a real calendar: the next 14 days as a strip, the times in the visitor's own zone, three fields and Cloudflare Turnstile, and Nixe OS books it (a Google Calendar event with a Meet link on the founders' shared calendar; the founders' @nixe.in inboxes are invited too). `DemoBooking` calls Nixe OS's public edge functions `booking-slots` / `booking-create` directly (`lib/booking.ts`: no key needed, they answer any origin) for the Nixe OS booking link `clavis-demo`.
- It mounts, and asks for times, only once the plate comes within 800 px of the screen (IntersectionObserver): most visits never scroll that far, and each request reads the host's calendar. Expect two requests in `next dev` (React's StrictMode runs effects twice), one in production.
- `NEXT_PUBLIC_TURNSTILE_BOOKING_SITE_KEY` is the same Turnstile widget Nixe OS uses; its hostnames must include `nixe.in` and `www.nixe.in`. Unset (or the link missing or paused), the plate offers the request dialog instead of the calendar.
- The old FormSpark demo request stays on the plate as "Send us a request"; "Join the Pilot" keeps its dialog.
- Chrome reports India's zone as `Asia/Calcutta`; the plate normalises it to `Asia/Kolkata` so the zone list has no duplicate.

### The close: A NIXE × AHG partnership (2026-11-15, reworked 2026-11-19)

`/clavis` ends on a sign-off (`ClavisSignOff` in `app/clavis/_components/SignOff.tsx`, ink, no index), between 06 Book a demo and the product row. Since 2026-11-19 the partnership is **NIXE + AHG** (it was "Clavis + AHG"): NIXE's mark, a gold ×, AHG's logo, and "A NIXE × AHG partnership" under them in gold. The owner has cleared naming AHG.
- **It draws itself as the finale of the team's stage** (`Crafts.tsx`, below), 1.9 s after the four names fall into the amber dot: `data-on` goes on `.cs-sign`, NIXE's ink strokes (`INK` in `lib/mark.ts`) draw one after another (`cv-draw`), the × is drawn, AHG's logo fades in, and the line rises between two gold rules. Under reduced motion, and without JS, it shows finished under the still list. `SignOff.tsx` is a server component: it passes the lockup to the stage as `lockup`.
- **AHG's logo** (`public/apps/clavis/brand/ahg-logo.png`, `AHG_LOGO` in `content.ts`) is **AHG's own file** (2026-11-20; it replaced a vector redrawn from a screenshot): a transparent PNG, turquoise shell and white lettering for the ink plate, cropped to the logo (446 × 440, the ratio `SignOff.tsx` uses). It is 886 px wide at source, so ask AHG for a larger or vector file if it ever needs to be shown bigger.

### The team: each by their own craft, and a visiting card each (2026-12-01)

The owner asked for "an about section inside the clavis with 4 people" with a reveal for each, and a QR code on each person's printed visiting card that opens "the respective person's profile card". They chose gold initials over photos, "Save contact" plus call, WhatsApp and email on the scan page, and asked for the printed card to be designed too. Design: `docs/superpowers/specs/2026-12-01-clavis-directors-design.md`. Code: `app/clavis/_components/team/`.

**How the reveal got here, all on 2026-12-01.** Don't bring the earlier ones back without asking.

1. **Signed,** a quiet grid: "There is no wow factor in here".
2. **Curtain Call,** a theatre spotlight. **Credits,** a Brooklyn Nine-Nine-style title sequence: "use that here". Then "remove the app screens" from both its cards and its cuts.
3. **The night's last chapter:** the team told in the 3D night's own grammar over stills of Clavis Hotel. The owner: "no wow factor and I dont like resuing that same theme for the team reveal as well … do something innovative and creative".
4. **Minted:** each person struck as a gold medal in three.js (guilloché, legend, proof finish). The owner: "I need that wow factor no need for a golden coin I am expecting more from you".
5. **Their own craft** (now). Offered with a kinetic sculpture of gold droplets and an unveiling under silk, the owner chose this, again with no photos.

The facts that hold however it is drawn:

- **The people.** Akash, Abishek, Sivaram, Harish: the owner's order and **their copy word for word** (`DIRECTORS` in `directors.ts`). These are real people, so never write or fill in a credential, a contact detail or a link by guess.
  - **Three are directors; Harish is Co-Founder.** So copy shared by all four says "the team", never "director". The code still calls them `DIRECTORS`.
- **The stage** (`Crafts.tsx`, in the close; the acts in `team/acts/`; clavis.css "The team, each by their own craft"). One pinned stage, one scroll gesture a person, the way a TV opening gives each of its cast a shot that says who they are. **Each act is drawn from the person's own bio:**
  - **01 Akash, Generated** (`generated.ts`; he builds production LLM agents): a full-stage shader. His name is denoised out of static in 24 visible steps, soft then sharp, the way an image model makes a picture (the name is a mask whose mipmaps are the model's early guesses). His bio then streams in a word at a time with a caret, like a reply. The pointer stirs the noise back in and the name heals behind it.
  - **02 Abishek, Arriving** (`arriving.ts`; ex-front desk, Radisson Blu London Heathrow): his name clatters onto a split-flap arrivals board, every flap turning forward round the drum to its letter (`drumRun`), his role on small flaps below. A flap under the pointer flutters. A 2D canvas: each letter drawn once into an atlas, a flip is two halves of it, and a cell's state is a function of time, so a dropped frame skips ahead rather than lagging.
  - **03 Sivaram, Connected** (`connected.ts`, `world.ts`; enterprise software "for clients in India, Europe and the US", from Coimbatore): a globe of one dot for each of the 3,274 cities Pico ships with (`app/pico/_globe/cities.ts`, Natural Earth, public domain). Arcs leave Coimbatore for India, Europe and the US, each region's cities light up as its arc lands, the globe turns to follow them, and then every dot pours into his name, the world's west to its left. The client regions' dots stay amber in the name. **The arcs end in the middle of each region, never on a city: his bio names no city.** The pointer pushes the name's dots aside.
  - **04 Harish, Decrypted** (`decrypted.ts`; security researcher and UI/UX): his name arrives as ciphertext (a cycling hex digit in each letter's place), a scan line decrypts it letter by letter, it stands for a beat as a wireframe on its cap and baseline guides, and inks in. Letters under the pointer encrypt again and come back.
  - **The finale:** the four first names fall into Clavis's amber dot, it pops and blooms, and the NIXE × AHG lockup draws itself in the middle (`lockup`, from `SignOff.tsx`).
  - **One stage and one type for all four:** the name upper case in Jakarta 800, first name ivory over last name gold (`setName` and `nameBox` in `acts/stage.ts`); the kicker with the count, each act's craft and a live status line ("denoising · step 07 / 24", "now arriving", "India · Europe", "decrypting"); the role, bio and "Their card →" bottom left, coming up as the act lands (`LAND`); a strip of four bars bottom right that fill as each act plays and jump to a person.
  - **Moving through it is the night's rule:** while the stage is pinned, a wheel gesture, a swipe or a key steps one person and the rest of the gesture is swallowed; a step asked for during an act waits for it to land, plus `DWELL`. Past either end the page scrolls on; up into it from below lands on the finale. **A scroll coming in from above always stops at Akash** (`entering`): a momentum scroll used to run past him to Abishek. "Skip ↓" jumps past the stage.
  - **Two canvases** (WebGL for Akash and Sivaram, one renderer; 2D for Abishek and Harish), crossfaded by `data-canvas`, so the acts alternate between them. The stage carries `data-at` and `data-gl` for tests.
  - **Without WebGL** Akash's and Sivaram's names stand as type; the other two still play. **Under reduced motion** it is a still list of the four, each with their craft's name, then the lockup. **Without JS**, the same (`NO_SCRIPT`).
  - **Making the acts never holds a frame.** They load as the stage comes within three screens, in four steps (the module; the renderer and the acts; their sizes, which draw the board's atlases and Akash's mask; and `warm`, which compiles and draws each act's first frame off screen). Each step waits for the scroll to rest 180 ms, or goes when the stage is about to show, and always starts on a timer: a promise that settles at once runs on in the same task, and the scroll event for a lenis move arrives a frame after the move, so a check made at once passed on old news. All in one task they held a scroll frame for 78 to 183 ms in Chromium and 100 to 206 ms in WebKit. The board is warmed too: its first draw and the atlases' upload were a 58 ms task in Chromium on a phone.
  - **Measured** (production build; scrolled in by wheel from 2.5 screens above with reading pauses, each act played and played with by the pointer, through to the finale):

    | | Chromium | WebKit |
    |---|---|---|
    | 1440 × 900 at 2× | p99 16.8 ms, at most one frame of 33 ms (the pointer's first stir) | p99 22 to 24 ms, no frame of 33 ms in two runs of three; one run had three of 33 to 35 ms |
    | 390 × 844 at 3× | p99 16.8 ms, two frames of 33 ms as Abishek's board starts | p99 19 ms, max 28 ms |

    No long tasks in either. Not yet checked on a real phone.
- **Lessons kept from the versions before:**
  - Letters turning in 3D under a perspective cost WebKit 40–65 ms a name; 2D reveals cost nothing.
  - Outlined Jakarta shows its variable contours inside A, K, M and Y.
  - A pinned stage must never sit inside `overflow: hidden`.
  - A CSS film that starts every layer at once costs WebKit one 35–60 ms frame at its start.
  - In Chromium at 2×, Playwright's `mouse.wheel` deltas arrive halved.
  - The page's scroll padding leaves `scrollIntoView` short of a pin. In a test, enter a pinned stage with wheel notches, as a visitor does.
  - The coin taught: a bright environment washes gold pale; ACES keeps gold yellow where Neutral turned it copper; a mirror needs something to mirror, or it reads as a hole.
  - The night chapter's stills (`public/apps/clavis/credits/`) were removed with it. Rebuilding them means walking the 3D night in Playwright with every overlay hidden and painting the desk monitors off.
- **The seals' letters** (`letters.ts`: A, L, P, S, H) are constructed like NIXE's mark: centre-lines stroked heavy and clipped to the cap band. They were fitted to Plus Jakarta Sans 800 row by row, from its ink edges as measured in the browser. A nested `<svg>`'s viewport does the clipping, so there is no clip-path id. A new director with another initial needs its letter fitted the same way.
- **The signature** (on a person's own page) **is a typeface, not anyone's signature.** Never use a real signature: on a public page it is a forgery risk.
- **The reveal classes are shared** by the visiting card and a person's own page. `.ds-ring`, `.ds-ink`, `.ds-up`, `.ds-sign` and `.ds-hand` draw or rise inside any `[data-on]`, from `--d`, each at its own `--k` (clavis.css, "The reveal pieces"). Hidden is opacity 0.001, never 0. Reduced motion shows them finished. Without JS, `app/layout.tsx`'s noscript does. A link that is tabbed to before its turn shows at once (`.ds-up:focus-within`), or keyboard focus would sit on an invisible link for up to 5 s.
- **A director's page, `/clavis/team/<slug>`** (`akash`, `abishek`, `sivaram`, `harish`), is what their card's QR code opens.
  - **These URLs are printed, so they are permanent.** Never rename, move or redirect a slug.
  - **The page is light** (no three.js, intro or lenis) and phone first. It shows the card, a "Show the QR code" flip, Save contact, then call, WhatsApp, email, LinkedIn and website (each only when supplied), the bio and signature, Clavis with "Book a Demo" (the nav's goes to `/clavis/demo`: `ClavisNav demoHref`), and the other three directors.
  - **The page is `noindex`,** so the directors' numbers stay out of search results. So is its vCard (`X-Robots-Tag`).
  - **Keep it light.** The product row is a server file of its own (`ProductRow.tsx`), because importing it from `Plates.tsx` brought the desks and `desks.css` (about 80 KB) onto this page.
  - **On a cold phone load** (4× CPU, slow 4G), hydration lands about 3 s in and can hitch the signature.
  - **Its reveal waits 0.4 s** (`.vc-page --d`). The page's long frames, first paint and hydration, all fall in the first 0.3 s.
- **Save contact** is `/clavis/team/<slug>/contact.vcf`, made static at build. It is served as `text/vcard` with an attachment named after the person.
  - **The format** (`vcard()` in `directors.ts`): vCard 3.0, CRLF line endings, escaped. It folds only lines over 75 octets and never splits a character.
  - **Why 3.0:** Android's importer takes only 2.1 and 3.0, and 4.0 garbled "·" on iPhone.
  - **LinkedIn** is a second URL labelled with `item1.X-ABLabel`, because Android drops `X-SOCIALPROFILE`.
  - **Not yet checked on a real phone.** In-app browsers (Instagram, LinkedIn) may not save it at all, which is why the call and email links stand beside it.
- **The QR codes** are made at build by `qr.ts`, imported only by the server page, so `qrcode` never reaches the browser.
  - **The code:** error correction M, version 3 (29 × 29), no logo, dark on an ivory tile that holds the 4-module quiet zone. The card's dark ground is no quiet zone.
  - **Verified:** each code decoded to its URL from the print PDFs at 300 and 72 dpi (macOS Vision).
- **The card** (`Card.tsx`) is one drawing for the screen and for print.
  - **Size and units:** 85 × 55 mm, with type in container units of the trim box (1 mm = 1.1765cqw). Nothing prints under 6 pt, and the contact lines print at 7 pt. On the card, the seal's ring is thicker than on the board, so it prints wider than 0.2 mm.
  - **Printing:** the director's page under print CSS lays its two faces out at the bleed size (91 × 61 mm), one per page (`.vc-print`, clavis.css "Print").
  - **The print tool:** `PLAYWRIGHT_CORE=… node tools/clavis-cards/build.mjs --base=<running site>` writes `tools/clavis-cards/out/<slug>.pdf` (front, back). The PDFs are RGB with embedded fonts. It writes no PNGs: an element screenshot is cut to whole CSS pixels, so each face came out with a strip of its neighbour.
  - **The print CSS applies only to a page that carries `.vc-print`** (`:has()`). clavis.css is on every Clavis route and stays after a client-side navigation. Unscoped, it blanked /clavis/privacy in print, and NIXE's homepage after "Back to NIXE".
  - **What printers want:** Vistaprint India takes RGB. Printo wants CMYK and outlined fonts, which needs a conversion step. Gold foil is never an uploaded file there (Vistaprint India does it in their own editor; Printo needs 12 pt and over).
  - **The size is not settled.** Indian printers' standard is 3.5 × 2 in (89 × 51 mm). The front's vertical layout must be re-checked if the size changes.
- **The card flipping, measured** on a production build at 1440 × 900 (2×) and 390 × 844 (3×): Chromium 17 ms at most; WebKit 26 ms at most (its idle floor is 18 to 19 ms); no frame of 33 ms or more.
- **Waiting on the owner:**
  - each director's phone (and whether it's on WhatsApp), email and LinkedIn, and where Harish's ↗ goes;
  - the printer's size and method (stock, gold as ink or foil, the file it wants);
  - whether any detail is for the paper card only (the data would split, and print-only details must never deploy).

  The print PDFs in `out/` carry no contact details until then.
- **Legal copy:** `/clavis/privacy` still calls NIXE Labs "a sole proprietorship operated by Harish Sivaram". With four directors on the same site it reads wrong. That is the owner's call.

### Horizons (2026-11-19)

Since 2026-11-20 the light is a thin band, a third of its first height (the owner found it "too much"). **Write the orb's animation as longhands:** the minifier turns a nameless `animation: linear both` into `animation: none`, and the horizons then eased and, at the Book → close seam, sat at their end and snapped to their start on screen (the owner's "two stage jitter"). Check with `getAnimations()[0].effect.getTiming().fill` (must be `both`). Where a dark plate meets a light one on `/clavis`, the dark carries on as a planet's limb that the scroll lifts away (`Horizon.tsx`, clavis.css "HORIZON"; the owner chose "Sunrise + glow" from a preview built on @juli_fella's horizon reel). **Sunrise** (gold rim, amber → coral → rose) where the night ends above 01 and, as dusk, above the close (06's foot); **glow** (soft amber edge) at 04 → 05 and 05 → 06. One ellipse per seam, a radial gradient of the dark plate's own `--tone-bg`, moved by a scroll-driven animation (transforms only). Rising into a plate's foot it stops at 25vh, or it covered the last lines while they were read. Without scroll-driven animations it rests with only the light showing. `ClavisBook` takes `seams` so `/clavis/demo` has none. The nav reads the dark's reach from `.hz-reach`.

## V2 · Schematic → System (2026-10-15)

The user asked for a "version upgrade" with the wow factor of two other projects of theirs, jyxdi (an artist's sketchbook) and their personal site (a declassified dossier). What those two share, and what v2 copies, is **one idea native to the subject, acted out by every interaction rather than used as decoration**. The user chose this concept from three offered:

**Everything exists twice: as a drawing and as the finished system.** Motion is the act of going from one to the other: construction lines, then the outline, then ink. The **lens** lets you look back through any finished surface at the drawing underneath it.

- **The drawing colour is the drawing, and only the drawing.** `--schem` / `--schem-2/3/4` / `--schem-bg` live on `:root` and are restated per plate tone: inside ink and night plates they become the lit colour on the deep ground. The colour depends on the theme. It is blueprint blue on NIXE pages and the product's own colour on that product's pages (see "Product themes"). Use these tokens for construction lines, dimensions, the lens and the plotter head. Never use them for a button, body copy or a product accent; the accent is `--th-accent`. If the user ever wants pure monochrome back, change the `--th-schem*` primitives.
- Write new markup against `--tone-*` and `--schem*` as before. Shared primitives live in `components/schematic/`, `components/brand/`, `components/chrome/` and `components/intro/`.

### The mark (`lib/mark.ts`, `components/brand/NixeMark.tsx`)
NIXE has no logo file, so v2 **constructed** one. Each letter is a centre-line stroked heavy and clipped to the cap band (y 0–100). The proportions are Plus Jakarta Sans 800, measured in the browser: cap 100, stems 21, X at ∠32.6°. Because the mark *is* strokes, it can be drafted: skeleton first, then ink by growing `stroke-width`. It is the nav wordmark (`[data-nav-wordmark]`, which is also the cold open's landing target), the footer finale, the OG image, and the favicon's X.

- `app/icon.svg`: ink tile, pearl X, blue node. Until v2, `app/icon.png` was the **Courtsy** wordmark and served as the favicon for all of nixe.in. It now lives at `app/courtsy/icon.png`, so it is scoped to `/courtsy`.
- `app/opengraph-image.png` is a static 1200×630 render: Jakarta + JetBrains Mono, the drafted mark, the headline. It was made by screenshotting a one-off HTML file with Playwright. Regenerate it the same way if the mark or headline changes.

### The wow pass (2026-10-15/16): dark set pieces
After v2 the user said "I like the approach but I need the wow factor" and chose: a real WebGL centerpiece, dark luminous set pieces on the navy **`plate-night`** tone (cold open, hero, Services) with paper elsewhere, site-wide X-ray, a bigger cold open, scroll-built scenes, no sound. Each set piece was built in its own worktree, critiqued, polished and merged; each owns its own stylesheet in `app/styles/` (imported by `globals.css`). Threat red `#FF5A36` is allowed only inside the 3D hero.

- **Cold open** (`components/intro/*`, `app/styles/cold-open.css`, `lib/intro.ts`, gate in `lib/introScript.ts`): a ~3.4s canvas film on navy. The canvas and an inline script are server-rendered, so it starts during HTML parse; it draws in a Web Worker on an OffscreenCanvas where available. Beats: ignition, construction sheet, the mark traced huge, ink, a pull-back revealing the mark as the core of the system drawing, then the X opens as a window and the camera dives through it into the live hero. Same rules as before: homepage only, once per session, never on a deep link or under reduced motion, any input skips. Timing: `APERTURE_MS`/`HANDOVER_MS`/`DONE_MS`, measured from the film's first frame (`__nixeIntroT0`, re-stamped once; `CLOCK_EVENT`). `introXFrame()` is where the X sits at the aperture; the 3D hero frames its own X there for the match cut. Review params (`?intro`, `?intro=T`, `&film=main`, `&costats`) work only in dev or with `sessionStorage nixe-review=1`.
- **3D hero** (`components/sections/Hero.tsx`, `components/three/*`, `app/styles/hero.css`): vanilla three.js, dynamically imported. "The System": security, intelligence and product platforms, a trust-boundary dome that stops red threat packets, the NIXE X at the core. Pinned scroll track: fill (schematic → system), un-draft of the headline, explode with labelled bills of materials, dive to the X. In-shader X-ray lens follows the pointer; whole-scene wireframe under site X-ray. Static luminous fallback without WebGL or under reduced motion. **Shaders must stay NaN-safe** (no `pow` of possibly-negative bases, clamped fresnel, floored `fwidth` divisors): a NaN once flashed the whole frame black through the bloom. `LAYER_ITEMS` in `components/three/model.ts` duplicates About's capabilities; keep them in step.
- **Services** (`components/sections/Services.tsx`, `components/services/*`, `app/styles/services.css`): night tone, giant drafted titles (`GiantTitle.tsx`), canvas assemblies scrubbed by scroll (`services/scene/*`: rings and a pin-tumbler cylinder; a guarded network; an exploded iPhone showing Pico's home screen), a scan line that hands each panel over. All the pinned-plate rules above still hold (copy cut, rail tabs, keys, stacked below md).
- **X-ray** (`components/xray/*`, `lib/xray.ts`, `app/styles/xray.css`): hold X, or tap the bottom-right dock (it carries the "Hold X" invitation; don't add another). A View Transition wipes out from the pointer; every page becomes its blueprint, with lens drawings laid over their stages, line-art images, a measured overlay and a sheet HUD. `html.xray` + the `nixe:xray` event; `data-xray-skip` opts a subtree out (the 3D hero restyles itself). Work-card lenses arm and stay on while X-ray is on. **X-ray is drawn in the page's theme:** amber on /clavis, teal on /pico, copper on /regia, system blue on /courtsy and blueprint blue elsewhere. Every colour in `xray.css` is mixed from the `--th-*` primitives, and the canvas reads the same primitives through `lib/theme.ts` each time the overlay mounts. The overlay is keyed by path, so a client-side navigation redraws it in the new route's colour. Light sheets are inked with `--xr-ink` (see "Product themes").
- **Cursor over night plates** drops the difference blend and glows pearl (difference-white over navy reads pale yellow).

### Drafted headlines (`components/schematic/DraftHeadline.tsx`)
Headlines are plotted, not faded. Guides (baseline and cap) run out, a plotter head sweeps each line leaving the outline, ink follows, and the drawing lifts off. After that, on fine pointers, the letters under the cursor turn back into outlines with guides (**x-ray**).

- `SectionHead` uses it, so every plate on every page gets it.
- **`lh` must equal the rendered line-height.** Guide offsets are computed from it and from Jakarta 800's measured metrics (ascent 1.04, descent 0.22, cap 0.745).
- The guides are `em`-based, so any guides/bracket span must sit **inside** the element carrying the headline's font-size. `HeroSchematic` once had them on a 16px wrapper and they came out about 15px apart.
- `<noscript>` in the layout un-clips them. Reduced motion shows plain text.
- Services panels pass `active={isActive} replay`, so each panel's title re-plots when it takes over.
- The outlines show the variable font's internal contour overlaps. That reads as construction, and it is fine.

### The lens (`components/schematic/Lens.tsx`)
A loupe that shows the drawing under a surface, registered to it. The lens moves by `transform` and its content by the inverse transform, so the drawing stays fixed to the stage with no per-frame repaint.

- **Modes.** `roam` follows a fine pointer, wanders a Lissajous path when idle, and on touch is moved by a tap (touch `pointerleave` is ignored, or the tap would be forgotten). `hover` shows only under a fine pointer.
- **The LAYOUT CONTRACT is the whole trick.** The drawing passed in must mirror the surface's layout exactly (same boxes, paddings, sizes, centring, even the hover lift), or it slides off the thing it describes. Each drawing file says so at the top.
- Drawings and what they reveal:
  - **Hero** (`HeroSchematic.tsx`): the hero's own drawing, plus a system architecture with trust boundaries that the surface never shows. The architecture is generic, with no client and no invented metrics.
  - **Work cards** (`CardSchematic.tsx`): each product's stack.
  - **/courtsy**, **/clavis**, **/pico**, **/regia**: one each.
- **Every label inside a lens is a fact from that product's page or policy.** The sources are listed at the top of each file. Courtsy's UI framework is stated nowhere, so it isn't named.
- `lib/useLensFit.ts` fits a roaming lens's wander region and radius to one target element (used by /pico and /regia).
- **Perf: idle lenses are `visibility: hidden` and hold no layers, and Work-card lenses mount only on the card's first hover.** Twelve always-mounted card lenses with `will-change` (three copies of four cards) were costing dropped frames as the carousel scrolled in.

### Everything else in the layer
- `Dimension.tsx`: a drafting dimension that draws itself in. Used on the Shipped phones and on product visuals. Regia's dimension reads "Illustrative · drawn in code", which is honest labelling.
- `ExplodedStack.tsx` (About): NIXE as an isometric exploded assembly, with security at the base, then intelligence, then product. The plates separate on scroll, with leader lines to each bill of materials. It is SVG and `aria-hidden`, and the capability list stays as HTML: visible below `lg`, `sr-only` above.
- **Footer** (`components/Footer.tsx`): a drawing title block, then a full-width NIXE mark that the scroll drafts. It bookends the cold open. `sheet` prop. Every page ends with it, including the three privacy policies.
- **Privacy pages** share `app/_privacy/` (sheet, client, tokens). The v2 restyle was **presentation only**: their `innerText` was diffed before and after and is byte-identical.
- **Cursor** (`components/chrome/Cursor.tsx`): a dot plus a lagging reticle. Over a link or button the reticle snaps to its box as corner brackets with a `W × H` readout. `data-cursor="Label"` shows a label chip instead (cards say "View ↗", screenshots "Expand"). Form fields get the native caret. Fine pointers only.
- **The cursor container is `display: contents`, and each part is its own small fixed layer with `mix-blend-mode: difference`.** A full-viewport blended container costs an extra full-screen compositing pass on every scroll frame. Its z-index is 10100, above every overlay: the lightboxes sit at 10000, and the cursor used to vanish over them.
- `PlotMarks.tsx`: a registration mark and its coordinates at every click. The canvas is `visibility: hidden` except while a mark is alive, for the same compositing reason.
- **Grain** is `body::after`: static feTurbulence noise at 5%. Measured as free.
- **`lib/useReducedMotionSafe.ts`.** Anything that *renders* differently under reduced motion must use this, not Framer's `useReducedMotion`. The server can't know the preference, so reading it on the first client render causes a hydration mismatch. ParallaxLayer had this bug before v2.
- **Measured** (production build, headless, a full-page wheel scroll): median 16.7ms and p99 16.8ms, the same as the pre-v2 live site. v2 drops 1–2 single frames per full scroll, both while the Work headline plots in (the `clip-path` reveal repaints on the main thread). Pre-v2 dropped 0. Keep it there or better: re-run this measurement if you add anything that animates on scroll.

## Known leftovers

**A space after `</strong>` is swallowed** when the text node that follows wraps onto the next source line — the bold run then collides with the next word. It was live in all three privacy policies (`NIXE Labs(“NIXE Labs”`) and is fixed with an explicit `{" "}`. If you reflow a paragraph containing inline markup, re-check the rendered HTML rather than the source.

**Never put a full-width `overflow-x-auto` rail in a plate.** lenis drives page scroll, and a wide horizontal scroller swallows the wheel: scrolling with the cursor over it stops the page dead. The `/pico` screenshot rail was built that way first and had to be rebuilt as a wrapping grid with percentage widths. The privacy-policy tables keep `overflow-x-auto` because they are narrow strips where sideways scrolling is the point.

## Pending work

- **Hero → Work seam (the theme's homepage follow-up).** The theme made the plates cool, but the seam the user complained about is not finished. The Work cards' image wells are still warm literals, and they all need to move to `--tone-*`/`--th-*`, with `--shadow-tint` for the shadows. In `FeaturedProjects.tsx`:
  - the image gradients `#ECEBE5`/`#F4F3EE` → `#DCDBD6` (around line 111);
  - the browser-mock chrome `#FBFBF9` → `#F2F1EC` (around line 141);
  - the `rgba(250,250,247,…)` chip grounds (around lines 256 and 284);
  - the `rgba(10,10,10,…)` borders and shadows.

  The hero's last frame is also still a mid-navy floor that cuts hard to the near-white bone plate; consider ending it toward the paper colour.
- **v2 + the wow pass are committed on branch `v2` and not deployed.** The first v2 commit also carries the pre-v2 live work that had been deployed from an uncommitted tree.
- **Provision Resend.** The project currently has *no* environment variables at all, so `/api/contact` answers 503 in production and the form shows "email us directly". Either `vercel integration add resend` on the linked `nixe-website` project (injects `RESEND_API_KEY`) or paste a key, then set `CONTACT_TO` and move `CONTACT_FROM` to an address on a verified `nixe.in` domain. See `.env.example`.
- **Deploys are CLI-only.** `vercel deploy --prod --yes` from the repo root; it aliases `nixe.in` on success. **Since the rollback of 2026-11-14 a new production deploy does not take the domain by itself:** promote it with `vercel promote <deployment url> --yes` (that also turns automatic assignment back on). Done on 2026-11-15 (`dpl_AFscXVSu1wTcUNFxwNZyzPhjmio6`, the Assistant-first /clavis). **Build production with `--prod`, never by promoting a preview:** `NEXT_PUBLIC_TURNSTILE_BOOKING_SITE_KEY` is set for Production only, so a preview's build has no booking calendar. The GitHub → Vercel integration has been stale since ~June 2026, so pushing to `main` does not build.
- Add real App Store URL for Courtsy (currently shows "Coming Soon")
- Configure deployment target (Vercel recommended)
- Domain: `nixe.in`
