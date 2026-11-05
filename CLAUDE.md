# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
pnpm dev        # Start dev server with Turbopack at http://localhost:3000
pnpm build      # Type-check + production build (run this to verify changes)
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

**Every colour comes from a theme: the `--th-*` primitives on `:root` in `app/globals.css` (comment block "THEME → TONES").** NIXE's theme is the default, "blueprint daylight": cool drafting paper by day and navy by night, so the light plates and the night set pieces read as one sheet. The user's complaint was that warm bone and paper met cool navy at hard edges. Each product's pages swap in that product's palette (see "Product themes" below).

| Primitive | Role | NIXE |
|---|---|---|
| `--th-paper` / `--th-bone` | light plate grounds | `#F4F6FA` / `#E9EDF5` |
| `--th-raise` / `--th-raise-2` | card surface on paper / on bone | `#FFFFFF` / `#F8FAFD` |
| `--th-fg` | text on light | `#0B1020` |
| `--th-night` / `-night-raise` / `-night-fg` | luminous set-piece ground, its raised surface, text on dark | `#050A1C` / `#0B1230` / `#EEF2FF` |
| `--th-ink` / `--th-ink-raise` | calm reading dark (Contact, the footer, a product's dark plates) | `#070C1D` / `#0D1430` |
| `--th-schem` | drawing colour on light. Must stay at or above 4.5:1 on paper, bone and schem-bg, because small labels are drawn in it | `#2B4BF2` |
| `--th-schem-lit` | drawing colour on dark | `#8EA2FF` |
| `--th-schem-bg` / `-bg-dark` | lens and X-ray ground, light / dark | `#EEF2FE` / `#081032` |
| `--th-shadow` | card-shadow tint; read it through `--shadow-tint` | `#18245A` |
| `--th-accent` | product accent for rare UI highlights | same as `--th-fg` (NIXE has none) |

Markup never reads a primitive. It reads the tone variables (next section), which the tone blocks derive from the primitives. Only the tone blocks, the root and body backgrounds, and the drawing layer read `--th-*` directly. **Canvas code reads the primitives through `lib/theme.ts` (`readTheme()`) at draw or activation time and never caches them at mount**, because the root layout's overlays outlive client-side navigation from one theme to another.

The Tailwind `nixe-*` colours in `@theme` (`text-nixe-ink`, `bg-nixe-paper`, …) are the old **warm** values, kept only for back-compat. Never use them for anything plate-level or new.

## Architecture — plates

`app/page.tsx` composes: `ColdOpen → SmoothScroll → ScrollHUD → Nav → <main> [6 sections] → Footer`. The root layout adds `PlotMarks` and `Cursor` to every page. **Read "V2 · Schematic → System" below before changing anything visual.**

The homepage is a stack of **plates**: opaque slabs of colour with hard edges between them. Each plate paints its own background and owns its layout; nothing bleeds across a boundary.

| Plate | id | Tone | Shape |
|---|---|---|---|
| Hero | `hero` | **night** | pinned WebGL scene (see "The wow pass") |
| 01 Work | `work` | bone | 4-card carousel, two-and-a-peek |
| 02 Services | `services` | **night** | scroll-pinned panels (240vh track), canvas assemblies |
| 03 Shipped | `shipped` | paper | 3-slide carousel + spec datasheet |
| 04 About | `about` | bone | statement + capability index |
| 05 Contact | `contact` | **ink** | form + direct lines |
| Footer | — | **ink** | continues the Contact plate |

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
- **`/clavis` is a world: ONE NIGHT AT THE GRAND MARINA**, a modern hotel run by Clavis from 00:40 to dawn (the owner's calls, 2026-10-19 and 2026-10-20).
  - **How it got here.**
    - A paper-and-brass "night desk" came first: a register, keys on hooks, an old PMS terminal. The owner rejected it: "the PMS people are using are hi tech modern and they are using cards to open the room doors… nobody is writing anything in a book." **Don't bring back paper, brass keys, rubber stamps or a caricature of old software.**
    - Then a walk: desk, across the lobby, into the lift, up, out, along to 304, and at dawn a fall back down through the floors. The owner: "going through lift all that add like more obstacle". **Every move between places is now one smooth, cinematic move through light** (their words: "the transition should feel smooth and cinematic"). Don't bring back the lift ride, the walk to it, or the drop through the floors.
  - **Their benchmark** is their own sites: the portfolio (a dossier: a lamp clicks on, a folder is stamped DECLASSIFIED, the camera dives in) and jyxdi (a sketchbook: the mark drawn line by line, then "Open the sketchbook"). They want one tactile world native to the subject, told as a small physical story. A generic white hotel exterior and a silver laptop were built and rejected.
  - **The argument.** Hotels already run modern PMS software (SkyHMS, Oracle's) and key cards. So the scene **shows Clavis running a modern hotel**, with no "old way" in the 3D. Plate 03, "Why switch", makes the comparison against "the usual setup": a PMS with tools glued round it, and people moving data in between. The founders' own version of the argument is "The bet" table in the app's README and its `docs/design-principles.md`. **Rules the owner set:**
    - **Name no competitor.**
    - **Claims are what the app does today, plus two promises:** it is hosted for the hotel, and it is live in days with the team trained. Never claim data migration or a lower price. `EARLY_ACCESS_BODY` still says "No setup fee, no lock-in" (the July copy); that is the owner's to keep or drop.
    - **What isn't built says so.** WhatsApp guest messaging and AI are labelled "next".
    - **The key cards and locks are the hotel's own.** Clavis has no lock integration; it only knows key cards as a maintenance category and a "Lost key card" charge. Never say or show Clavis cutting, opening or talking to locks: 304's ring turns green for the guest's card, and the locks do nothing else. The status lights over the doors are Clavis's room state, drawn in the app's palette.
  - **The page sells (2026-10-25).** The owner: "I want the website to sell something". They kept the night as it is and asked for a sales section after it, with **"Book a Demo" as the main ask everywhere and the pilot as the closing offer**.
    - Order: night → **01 What it runs** (paper) → 02 Try it (bone) → 03 Why switch (paper) → 04 Fewer mistakes (bone) → 05 the pilot (ink) → product row → footer (sheet 07).
    - **01 What it runs** (`ClavisModules` in `Plates.tsx`, `MODULES` in `content.ts`) is one row per desk: Front desk & PMS, Housekeeping, Room service & F&B, Accounts. Each row has the owner's own headline, ticks and the app's real screen, then a closing "Book a Demo".
    - The copy is the owner's notes with only the untrue parts changed. The key card is the hotel's own, so Clavis "already has the room as occupied". Guests ordering for themselves by a room QR code or WhatsApp is a dashed **"Next"** note, not a claim. "Before the guest has put the phone down" is gone, because the kitchen screen polls.
    - **`ClavisWaitlistButton` takes `intent`.** `"demo"` is the default: "Book a Demo", FormSpark `source: clavis.demo`. `"pilot"` is "Join the Pilot", `source: clavis.waitlist`. It also takes `variant="outline"` for the quieter second ask. The nav, the hero, the fallback and 01 ask for the demo. 05 asks for the pilot, with the demo beside it in outline.
  - **Facts checked against the app (2026-10-19 review, re-checked 2026-10-25), easy to break:**
    - The night audit runs at **2 am** (`NIGHT_AUDIT_TIME_LABEL`; the cron is 02:00 IST). 01:01 was one test run.
    - **HR & Payroll is closed** ("Under renovation", `closed-areas.ts`), so payroll is not claimed.
    - One ID scan fills the check-in and **the passport details** on Form C; a visa is a second photo.
    - The WhatsApp concierge on `develop` is **buttons and keywords, no AI**: a keyword request becomes a ticket for the right team, food words get the menu, anything else goes to a person. The drawn chat and the Try demo show only that.
    - Clavis ships a Tally feed and a GSTR-1 export, so the usual column never names Tally.
    - Nothing pushes room changes live to other screens, so no "at once" or "live". The kitchen screen **polls every 5 s and chimes** on a new order; the housekeeping board and the rooms grid need a reload.
    - An F&B charge reaches the folio on its own only when room service is ordered from the Rooms panel. From the F&B point of sale, "charge to room" is a step at billing, so the copy says "Charge it to the room and it goes on the guest's folio".
    - **The app's `main` is about three months behind `develop`** (284 commits on 2026-10-25), and which branch production runs is unclear. These are **on `develop` only:** the ID scan, the WhatsApp concierge, guest self-ordering (a signed WhatsApp link to `/m`, not a room QR code), housekeeping push notifications, the full tax invoice (SAC and CGST/SGST/IGST lines), nightly posting with a trial balance, and report emails. The page has claimed the ID scan since 2026-10-19 while labelling WhatsApp "next", which is inconsistent. **This is the owner's call to settle:** either the bar is "deployed", or the ID scan gets labelled too.
  - **The intro** (`_components/intro/`, the owner chose "the mark") follows jyxdi's pattern on a dark, warm ground. The wordmark draws itself stroke by stroke, and the amber dot drops into place and blooms.
    - A hand (Caveat, `--font-hand`, used only here) writes "the key to running it all, intelligently." and underlines the last word. It is written in two halves (`.cv-l1`, `.cv-l2`) so a phone wraps it before "intelligently".
    - Then comes "Open the door →", or "wait a moment" (it opens itself 10.5 s after navigation starts).
    - **How it runs:** pure CSS keyed off `html[data-clavis-intro]` (`play` → `open` → `done`), which an inline gate script in `page.tsx` sets before first paint. It shows on the first visit per session, never on a deep link or under reduced motion, and `?intro` replays it. The page behind is inert while it plays; a CSS failsafe hides it at 14 s whatever the scripts do.
    - **The strokes and the handwriting are painted on the main thread** (`stroke-dashoffset`, `clip-path`), so anything else on the main thread makes them stutter. The owner saw that ("the opening intro the Clavis that one is also stuttering"). Two rules follow.
      - The hotel is **built after the intro has drawn itself** (`INTRO_DRAWN_MS`, 6.9 s, when "Open the door" has faded in), or at once if the door is opened first. It is live about 40 ms after a click at 7 s, inside the intro's own fade.
      - **No filters on the intro's animated layers.** A `blur(60px)` over the drifting orbs, `drop-shadow`s on the dot and the swash, and a `brightness()` fade over the whole screen were removed. The orbs' gradients carry their own softness, and the opening's flash is its own layer (`.cv-intro::after`). Measured worst intro frame: 433 ms before, 17 ms after.
    - **Opening it** (`OPEN_EVENT`) plays the opening shot: the camera comes in off the street through the glass doors while the lobby's lights come on from the doors to the desk, each with an LED driver's stutter. The title waits for it (`data-hero="wait"`, released by `onOpened`, or after 4.6 s regardless).
  - **The sets** (`_components/corridor/`, three.js, `CorridorScene.ts`), one above the other. **Only the one the camera is in is drawn** (each is a group).
    - **The lobby** (`lobby.ts`): glass doors off the street, a front desk with a backlit onyx face and a stone top, a wall of walnut fins glowing from behind with GRAND MARINA in brass, pendant globes, a lounge, the lifts (set dressing, doors shut), and a row of downlights grazing the walnut between the desk and the lifts. On the desk: the monitor running Clavis, the passport scanner with ICAO's specimen passport, a key-card encoder.
    - **The corridor** (the third floor): walnut doors in bronze casings, RFID locks with light rings, backlit room plaques, LED coves, sconces, a carpet runner, a housekeeping trolley, and the city in the window at the far end. Each door has a status light in **the app's own palette**: emerald ready, blue occupied, amber to clean, rose out of order. Locks sit on each door's far side, so 304 opens away from a camera looking down the corridor.
    - Every surface is drawn in `textures.ts`, and the hotel ("Grand Marina") is illustrative.
  - **The night** (`story.ts` is the single source: `BEATS`, `UP`, `DOWN`, `FINALE`, `CUES`). At each beat, light leaves something in the hotel and lands dot by dot as the Clavis screen doing the work (`ink.ts`: starts are 3D world points with their own colours; `morphAt` times each beat).
    1. **00:40, the desk:** the scanner's light passes over the passport, and its printed data becomes the Form C screen.
    2. **Up (`UP`), one move:** Form C burns away from the top behind a seam of light while its pixels lift off as embers; the camera rises after them past the GRAND MARINA sign into a flare. **The shot changes inside the flare** (`cut`), and the camera, still rising, comes out of it under the third floor's ceiling, then tilts down as the light comes down onto 304's status light, which turns from ready to occupied.
    3. **00:42, 304:** the guest's key card at the lock, the ring turns green, and the door swings open about 54° on amber light (further, and a phone's camera loses the room's light behind the door). The light is a lamp-lit far wall (`T.roomLight()`), not a flat slab: flat, it read as a rendering bug.
    4. **00:50, housekeeping:** the trolley's phone pulses and status lights turn from amber to emerald down the corridor; they become the housekeeping board.
    5. **00:57, a request from 307:** its light blinks and a pulse runs along the floor to the trolley. It becomes the guest's chat, drawn and labelled "next".
    6. **01:00, room service:** a tray under a cloche arrives at 302 and becomes F&B.
    7. **02:00, the night audit:** the corridor's own lights dim for the night, and the light they give up becomes the numbers.
    8. **Down (`DOWN`):** the window turns to morning while the camera pushes into its light; the shot changes inside that flare, and the camera comes out of it inside the lobby's glass front at dawn, still moving in.
    9. **Morning (`FINALE`):** a glide to the desk's monitor, whose own pixels lift off its screen and write the wordmark while the monitor dims.
    - **The flare** is one additive quad in the `ui` pass: a core that opens out of the light's position, a lens streak through it, and a wash over the frame at the peak, so the cut is never seen. A camera `cut` key exists only inside a flare. The caption side's shade (`.cr-scrim`, its own layer's opacity) fades with the flare, or it greys half of the light. It used to be a `--scrim` variable on the stage, which restyled the whole overlay on every scroll frame.
    - **Captions** open with a line from the night's log (time · place · what) in mono, then the title and sub. They are `aria-hidden`; the list after the stage reads the night out once. The caption column's right edge is measured and passed to the scene (`setSafeLeft`), which keeps every screen clear of it. They fade and rise, **with no blur filter** (a filter re-rasterises the text every frame it changes).
    - **The camera follows the scroll with weight** (`follow()`, time constant `FOLLOW` 0.12 s, on top of lenis), and the scene runs on its own animation frame. The owner asked for "a smooth cinematic scroll". Before this, the scene was redrawn a frame or two after each scroll event, unevenly, and that unevenness was the "no smoothness". **The captions follow what the scene shows** (`onShown` → the stage's `p`), not the raw scroll, so words and picture never drift apart. A jump of more than 0.08 (a link, End) is a cut. Sound cues still follow the raw scroll.
  - **Sound** (`corridor/sound.ts`) is synthesised with Web Audio, so there are no files: lights coming on, the scanner, the air on the way up (`whoosh`), the lock's chime and latch, a request's ping, porcelain, the audit's tick, the shimmer of light turning into a screen, and dawn. It is off by default, the owner's call. The context is created only from a gesture, cues are dropped (not queued) while it is suspended, and a scroll jump plays only the last cue crossed.
  - **Try it** (`Try.tsx`, plate 02, bone): four self-contained demos (ID scan by drag or button, a WhatsApp chat whose requests become tickets, a room-QR menu whose orders land in F&B and on the folio, and a spreadsheet vs dashboard slider). **Never give the demo panels an exit animation:** the scan demo's shared layout (`layoutId`) holds `AnimatePresence mode="wait"` open, and the panel sticks. That shipped once and was caught in testing.
  - **Real screens** are in `public/apps/clavis/screens/`, captured from the Clavis app (`~/Developer/nixe/external/clavis/clavis`, run locally) on the **"Clavis Test Hotel"** demo property. Guest names in the dashboard's "Leaving today" list were painted out. Never use the app's Guests screen: some names and phone numbers there may be real. Two captures could be better: the check-in beat lands on the Compliance screen (it shows overdue filings), and the F&B order is still in the Open tab.
  - **Two features are not shipped yet:** WhatsApp guest messaging and guest-side room-QR ordering. The concierge is committed on the app's `develop` branch but not on `main`. The page calls WhatsApp "next" and shows both only as drawn, labelled demos. When they ship, drop the label and swap in real captures.
  - **The ID scan is real** (`apps/web/src/lib/id-scan.ts`: zxing reads ID QR codes, Tesseract reads the text, and the photo is read on the desk's own computer). The page draws ICAO 9303's public specimen passport (the fictional state of Utopia), because a real guest's ID never goes on a website.
  - **How it is drawn: three passes a frame** (`draw()` in `CorridorScene.ts`).
    1. Glow (selective bloom), **first**: layer `L_GLOW` (coves, downlights, sconces, status lights, lock rings, the window, light in flight) is drawn into a buffer two fifths of the frame (a third on phones), with everything solid drawn black in front of it, then bloomed. Glass and 304's room shell are on `L_SEE`: seen, but never black in front of light. **It comes first so the frame itself is drawn in one go.** Leaving a multisampled frame half drawn to render elsewhere, then coming back, makes a tiled GPU (every Apple chip, every phone) store and reload every sample.
    2. The hotel as it is (ACES, MSAA), then the bloom added on top. 304's opening is drawn again over its halo. Shadows come only from 304's spill light, which is out of the scene except while the door is open; the shadow map is drawn by whichever pass runs first.
    3. The Clavis screens and the flare last (`ui` scene), so tone mapping and bloom never touch the app's true colours.
  - **Kept light on purpose** (the owner asked for wow "without taking up too much GPU"; it all runs on the visitor's device, not the hosting):
    - **Pixel ratio at most 1.25 on laptops and 1.5 on phones.** It starts at 1 on a GPU known to be weak (Intel, Mali, older Adreno, software). **`adapt()` steps it down by 0.25, to a floor of 0.75**, whenever back-to-back frames run at a median over 21 ms, and it never steps back up. At 1.5 an M1 spent about 12 ms of its 16.7 on each frame; at 2 it missed frames.
    - **No clearcoat, four lights.** Every material is `MeshStandardMaterial` (clearcoat doubled the specular work on the walls, doors and floors), and the pool of point lights is four on every device. The doors and stone are a touch less rough to keep their sheen.
    - **Particles: 22k on laptops, 11k on phones** (were 42k/18k). Each point is drawn twice, additively. Past about 20k the landing screen read as static rather than light.
    - **The glow pass draws twin materials**, and every light is on every layer. A material drawn to two colour spaces in a frame, or a light set that changes between passes, makes three.js re-select programs every frame (0.5–1.4 ms of CPU and up to 1 MB of garbage per frame, measured).
    - **The loop sleeps.** Driven motion (the opening, the lights coming on) runs every frame. Ambient motion alone (dust, the hero's breath, shimmer) runs at about 30 fps for 10 s after the last input, then stops, and its clock stops with it.
    - **Nothing compiles or uploads mid-scroll.** Before the first frame, `precompile()` compiles every material with `compileAsync` (off the main thread where the driver allows): 304's spot light in and out of the scene, the glow twins into the glow buffer, and the screens. The first frame then draws once with nothing culled, so the shadow map's shaders exist. The screens are decoded off-thread and uploaded in idle time, and each beat's particles are worked out in idle time.
    - **Idle work waits for the opening shot** (`calmAt`). A 20 ms particle job in the middle of the camera's glide in is a dropped frame. The check is made again when the callback runs, not only when it is queued.
    - **The build is in pieces** (`pause()` in `kit.ts`), so drawing the hotel's canvases never stalls the intro's handwriting.
    - The canvas takes `100lvh` and the stage clips it, so a phone's toolbar never resizes the GPU buffers mid-scroll.
  - **Traps that cost a round each:**
    - **Points are sized in buffer pixels.** In the half-size glow buffer their sizes are scaled down to match, or they carry 4× the light.
    - **Particle brightness is set per phase** (`uStart`/`uMid`/`uLand`, in `Look`). Many points landing on a small target (a wordmark, a status light) pile up into a white blob: use fewer (`frac`) and dimmer.
    - **Flicker is z-fighting.** Plaques stand clear of their frames and stay out of the glow pass; lock rings stand clear of their glass; the near plane is 0.08; coplanar fittings sit a few millimetres apart.
    - **Light units are physical.** Point lights near 2.6 each read as a dim hotel night.
    - **A GLSL `#include` must start its own line.**
  - **Measured 2026-10-25**, production builds side by side on the owner's M1 at 1440×900 and **2×**:

    | | before | after | after, CPU throttled 4× |
    |---|---|---|---|
    | worst intro frame | 433 ms | 17 ms | 117 ms (hydration, before the strokes start) |
    | opening shot, frames over 20 ms | 28 | 0 | 1 |
    | full night scroll, frames over 20 ms | 29 | 0 | 0 |

    With the per-frame cost forced to completion (`readPixels`), it was 11.8 ms before and 10.3 ms after at 1.5×, the same resolution; the new 1.25× cap takes about a third more off that. **Measure at `deviceScaleFactor: 2`:** the earlier "60 fps everywhere" was taken at 1× and hid an M1 missing frames at 2×. Headless rAF intervals alone do not show GPU cost on a fast machine, so time the frame too.
    - **GPU timer queries** (`EXT_disjoint_timer_query_webgl2`) are exposed by Chrome for Testing on ANGLE/Metal, but the numbers they give are noisy and inconsistent, so don't rely on them. A `readPixels` after a pass forces it to finish. Reading the multisampled frame forces a resolve, which inflates whatever pass comes after.
    - **Drive the scroll with the wheel and wait for it to settle.** Lenis owns the scroll, so a `window.scrollTo` mid-animation is overridden and screenshots land short of the beat you asked for.
    - Use "Google Chrome for Testing" with `--headless=new --use-angle=metal`. The headless shell's SwiftShader renders the 3D in software, so never measure this page with it.
    - Screenshots taken right after navigation land late, so check the intro's CSS animations with `document.getAnimations()`.
- **The Courtsy lens** outlines regions measured in pixels from `public/apps/courtsy/screen-1.png`. Replace that capture and the drawing must be re-measured. Its screenshot alt texts were rewritten in v2 because three described screens that were not in the images.
- **The Pico lens** shows where data lives (this iPhone → your own private CloudKit database; "NIXE server: none"). It deliberately lists no network requests: FX is not sold on /pico, and a list without it would read as complete.

Regia is the venue-management product seeded by the `smb-hall-management` build (in `NIXE/External Projects/SMB`). Two things about its copy are deliberate and must not be "corrected":
- **The client is never named.** It says "a marriage hall in Tamil Nadu", not Sri Murugan Bhavan. The user chose to anonymise them.
- **Regia has no logo asset.** The homepage card and the page both render the name as type (the `browser` icon kind falls back to a typographic wordmark when `iconSrc` is absent). Don't invent a logo file.

### Book a demo (the `#book` plate, 2026-11-02)

`/clavis` closes with **06 Book a demo** (`ClavisBook` in `app/clavis/_components/BookPlate.tsx`, after 05 Early access; the footer sheet is now 08 / 08). Every "Book a Demo" (`ClavisWaitlistButton` with `href={CLAVIS_DEMO_HREF}` = `"#book"`) glides there through `scrollToY` (lenis), never a native jump. `/clavis/demo` is the same plate alone (index 01), the link to put in emails, so the nav's `#book` works there too.
- The plate is a real calendar: the next 14 days as a strip, the times in the visitor's own zone, three fields and Cloudflare Turnstile, and Nixe OS books it (a Google Calendar event with a Meet link on the founders' shared calendar; the founders' @nixe.in inboxes are invited too). `DemoBooking` calls Nixe OS's public edge functions `booking-slots` / `booking-create` directly (`lib/booking.ts`: no key needed, they answer any origin) for the Nixe OS booking link `clavis-demo`.
- It mounts, and asks for times, only once the plate comes within 800 px of the screen (IntersectionObserver): most visits never scroll that far, and each request reads the host's calendar. Expect two requests in `next dev` (React's StrictMode runs effects twice), one in production.
- `NEXT_PUBLIC_TURNSTILE_BOOKING_SITE_KEY` is the same Turnstile widget Nixe OS uses; its hostnames must include `nixe.in` and `www.nixe.in`. Unset (or the link missing or paused), the plate offers the request dialog instead of the calendar.
- The old FormSpark demo request stays on the plate as "Send us a request"; "Join the Pilot" keeps its dialog.
- Chrome reports India's zone as `Asia/Calcutta`; the plate normalises it to `Asia/Kolkata` so the zone list has no duplicate.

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
- **Deploys are CLI-only.** `vercel deploy --prod --yes` from the repo root; it aliases `nixe.in` on success. The GitHub → Vercel integration has been stale since ~June 2026, so pushing to `main` does not build.
- Add real App Store URL for Courtsy (currently shows "Coming Soon")
- Configure deployment target (Vercel recommended)
- Domain: `nixe.in`
