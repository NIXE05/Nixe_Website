# /clavis "Choose a floor" Implementation Plan

> **Revised twice on 2026-11-13, the same day** (spec §0; CLAUDE.md's /clavis section is the maintained description). The photoreal tower (Tasks 3–4's image and geometry) and the glass world (Task 5) were replaced by a white architectural model, and that model is rendered offline by `tools/clavis-model/` from `model/scene.ts` and painted on canvases. The hotel is now Clavis Hotel, not Grand Marina. Tasks 1, 2 and 6–11 and the never-stuck rules stand.

> **Revised again on 2026-11-14** (spec §0.1): the night is walked at eye level as pre-rendered film (`model/walk.ts`, `model/walkPlayer.ts`), the floor the visitor enters carries the story (`storyOf`), and the hub is alive and lit for the visitor's time of day (`model/Life.tsx`). The tasks below predate all of that.

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the /clavis three.js night with "Choose a floor":
- a photoreal Grand Marina tower, whose floors light up in Clavis's room colours;
- code-driven dives into Clavis's glass world for the night's moments (check-in, 304, the Assistant, the 2 am close);
- the owner's brief at dawn;
- a new "Ask Clavis" plate.

**Architecture:** One sticky stage over a short track (about 3 screens). A pure director (`tour.ts`) turns scroll position and clicks into the next place. A DOM move runner (`moves.ts`, Web Animations API, `transform`/`opacity` only) plays every move on its own clock, and a move always finishes. Hotel data, geometry and the director are pure TypeScript modules tested with `node --test`. Everything inside the hotel is drawn HTML/SVG; the only image is the tower.

**Tech Stack:** Next.js 16 App Router, React 19, Framer Motion 11 (`useScroll` only), lenis (via `lib/scroll.ts`), Tailwind v4 plus plain CSS files, next/image (the site serves AVIF/WebP), Node 22 `node --test` with native type stripping.

**Spec:** `docs/superpowers/specs/2026-11-13-clavis-choose-a-floor-design.md`. Read it before any task: it is the source of every value below.

## Global Constraints

- **No commits.** The owner commits. Leave all changes in the working tree.
- **Agents never run `pnpm build`, and never start or stop a server.** During phase B the integrator keeps one shared `next dev` running on port 3218; agents take screenshots against it, and it hot-reloads their files. The integrator runs every build, between phases. Agents verify with `node --test <their tests>` and `npx tsc --noEmit -p tsconfig.json 2>&1 | grep -E "<their paths>"` (other agents' files may be mid-edit).
- **No new npm dependencies.**
- **Animate only `transform` and `opacity`.** No animated `filter`, `clip-path`, `box-shadow`, `width`/`height` or `top`/`left`. No `backdrop-filter` on any element that moves, and none at all under 768px.
- **Never capture input.** Nothing in the stage calls `preventDefault` on wheel or touch, sets `touch-action: none`, or sets `overscroll-behavior: contain`.
- **Programmatic scrolling** goes through `scrollToY` / `lockScroll` from `lib/scroll.ts`.
- **Colours** come from `--th-*` / `--tone-*` except for the drawn app UI and room colours, which use the literals in `hotel.ts`.
- **Room colours (app code):** ready `#059669`, clean `#34D399`, occupied `#3B82F6`, dirty `#F43F5E`, cleaning `#FBBF24`, blocked `#94A3B8`.
- **Copy rules (spec §8):**
  - Labels: "Illustrative hotel · photo generated · Clavis screens drawn from the app", "Clavis Assistant · comes with the pilot", "Scripted demo · sample hotel".
  - Never "AI writes", "sent to your phone", "instant", or a model name. "2 am" stays. WhatsApp stays "next".
- **Fixed app strings, verbatim:**
  - "Search, or ask Clavis…"; "Ask Clavis: “…”"; "Reply to Clavis…"
  - "Who's arriving today?", "Which rooms are ready?", "How do I check a guest out?"
  - "**Show me:** I'll light up each button on your screen, one at a time. You press it."
  - "**Do it for me:** I'll fill this in on your screen myself. Nothing is saved until you say yes."
  - "Save this now?" / "Yes, save" / "Not now"; "Step n of m"; "Take over"; "Stop"
  - "Clavis Assistant can't do that for you. It can show you where it's done."
  - "{name} · Front desk, through Clavis Assistant"
  - "{occupied} of {sellable} rooms occupied right now · {pct}%"
  - "Does it add up?" → "It adds up."
  - "Someone is held up until you answer."
  - "Last night closed at {time}."
- **Accessibility.**
  - Floors, Enter, hotspots and tabs are real buttons.
  - Drawn UI is `aria-hidden`, and its content is repeated once in an sr-only list.
  - Targets are at least 44 px on phones.
  - Reduced motion (`useReducedMotionSafe`) gets the static stacked version.

## Review Focus

1. **A fling or trackpad inertia across the whole track.** The stage must not queue a chain of moves. It should play at most the running move (hurried) plus one more, then rest at the chapter under the scroll. Owned by Task 2 (`tour.test.ts`: "fling coalesces") and Task 10 (fling run).
2. **Scrolling back up mid-move.** The move finishes (hurried), then the reverse move runs. The camera never jumps or rests half-dived. Owned by Task 2 ("reverse while running") and Task 10 (rest-state sampling).
3. **A finger landing on any element of the page on a phone**, including the tower overlay, the panel, the drawn cards and the Try demos. The page must scroll. Owned by Task 9 (Try fixes) and Task 10 (swipe-everywhere run).
4. **Window resize or phone rotation mid-move.** The overlay stays registered to the photo, and the move finishes at the right place. Owned by Task 4 (the overlay shares one `viewBox` with the photo crop; tested at two viewport sizes) and Task 10 (resize during a dive).
5. **iOS Safari quirks: toolbar collapse and `100dvh`, plus memory.** The stage must not jump or relayout when the toolbar hides. Owned by Task 5 (stage height `100lvh` canvas-free stage, track in `vh`) and Task 10 (WebKit phone run).

---

## Phases (for the executor)

| Phase | Tasks | Notes |
|---|---|---|
| A | 1, 2, 3, 6 | parallel, disjoint files |
| B | 4, 7, 8, 9 | parallel, disjoint files; needs A |
| C | 5 | integration: the stage and the page; needs A and B |
| D | 10 | verification, and fixes from it; the integrator runs builds |
| — | 11 | the captures, done by the integrator in the owner's signed-in session; independent |

All new set-piece files live in `app/clavis/_components/marina/`. Each component imports its **own** CSS file (App Router allows global CSS imports in components), so parallel tasks never edit the same stylesheet.

---

### Task 1: Hotel data and the test runner

**Files:**
- Create: `app/clavis/_components/marina/hotel.ts`, `app/clavis/_components/marina/hotel.test.ts`
- Modify: `tsconfig.json` (add `"**/*.test.ts"` to `exclude`), `package.json` (add `"test": "node --test app/clavis/_components/marina/*.test.ts"`)

**Interfaces:**
- **Produces types:**
  - `type RoomState = "ready" | "clean" | "occupied" | "dirty" | "cleaning" | "blocked"`
  - `ROOM_COLOURS: Record<RoomState, string>`
  - `ROOM_LABEL: Record<RoomState, string>` ("Ready", "Clean", "Occupied", "Dirty", "Cleaning", "Blocked")
  - `type Room = { number: string; state: RoomState; note?: string }`
  - `type Floor = { n: number; label: string; rooms: Room[]; event?: string }`
  - `type FloorRead = { title: string; lines: string[]; counts: Partial<Record<RoomState, number>> }`
- **Produces data:**
  - `FLOOR_COUNT = 20`, `ROOMS_PER_FLOOR = 8`
  - `FLOORS: readonly Floor[]`: floors 1..20, rooms `${n}0${i}`, i = 1..8
  - `GROUND = { label: "Lobby · Front desk" }`, `ROOF = { label: "Sky bar" }`
- **Produces functions:**
  - `tonight(at: "night" | "morning"): { rooms: number; occupied: number; sellable: number; pct: number; toClean: number; requestsOpen: number; arrivalsLeft: number }`
  - `occupancyLine(t): string`
  - `floorRead(n: number): FloorRead`
  - `NIGHT_CLOSE = { ranAt: "2:00 am", checkouts: 12, billed: 246800, noShows: 1, adr: 6450 }`
  - `revpar(): number`
  - `formatINR(n: number): string` (Indian grouping, "₹2,46,800")
- **Pure module:** no runtime imports.

- [ ] **Step 1: Write the failing tests** in `hotel.test.ts` (import from `./hotel.ts`):
  - `"160 rooms on 20 floors of 8"`: `FLOORS.length === 20`, every floor has 8 rooms, numbers unique.
  - `"floor 3 tells the story"`: 304 is `ready` with `note: "Arriving 00:40"`; 307 is `occupied` with `note: "Asked for towels 00:57"`; `floorRead(3).lines` includes `"304 checking in now"` and `"307 asked for towels"`.
  - `"tonight adds up"`:
    - `tonight("night")` equals `{ rooms: 160, occupied: 118, sellable: 160, pct: 74, toClean: 9, requestsOpen: 1, arrivalsLeft: 1 }`;
    - the per-state sums over `FLOORS` agree with it;
    - `occupancyLine(tonight("night")) === "118 of 160 rooms occupied right now · 74%"`.
  - `"morning counts 304 in"`: `tonight("morning").occupied === 119` and `.pct === 74`.
  - `"night close"`: `revpar() === Math.round(6450 * 119 / 160)` (4797); `formatINR(246800) === "₹2,46,800"`.
- [ ] **Step 2: Run** `node --test app/clavis/_components/marina/hotel.test.ts`. Expected: FAIL (module missing).
- [ ] **Step 3: Implement `hotel.ts`.**
  - The states are a fixed table (not random): floor 3 is exactly 301 O, 302 O, 303 O, 304 R, 305 O, 306 D, 307 O, 308 O.
  - The other floors are hand-assigned so the totals are occupied 118, dirty 9, cleaning 2, ready 27, clean 4 and blocked 0.
  - Give 3–4 other floors an `event` line, e.g. floor 12: "1204 · late check-out asked".
- [ ] **Step 4: Run the tests.** Expected: PASS. Also run `npx tsc --noEmit -p tsconfig.json 2>&1 | grep marina/hotel`. Expected: no output.

### Task 2: The director (pure tour logic)

**Files:**
- Create: `app/clavis/_components/marina/tour.ts`, `app/clavis/_components/marina/tour.test.ts`

**Interfaces:**
- **Produces types:**
  - `type ChapterId = "hub" | "desk" | "room" | "request" | "close" | "morning"`
  - `CHAPTERS: readonly ChapterId[]` (in that order)
  - `type Place = ChapterId | \`floor:${number}\``
  - `type MoveKind = "dive" | "diveOut" | "cut" | "dawn" | "undawn"`
  - `type Run = { kinds: MoveKind[]; index: number; from: Place; to: Place }`
  - `type Director = { at: Place; run: Run | null; queued: Place | null; hurried: boolean }`
  - `type Effect = { type: "none" } | { type: "start"; kind: MoveKind; from: Place; to: Place } | { type: "hurry" } | { type: "arrived"; at: Place }`
- **Produces functions:**
  - `targetIndex(progress: number, current: number, count?: number /* 6 */, h?: number /* 0.1 */): number`
  - `zone(p: Place): "night" | "dawn" | "inside"` (hub → night, morning → dawn, everything else → inside)
  - `plan(from: Place, to: Place): MoveKind[]`
  - `diveFloor(p: Place): number` (desk/close → 0, the lobby; room/request → 3; `floor:n` → n; hub/morning → -1)
  - `start(): Director` (at hub)
  - `request(d: Director, to: Place): [Director, Effect]`
  - `done(d: Director): [Director, Effect[]]`
- **Pure module:** `import type` only.

- [ ] **Step 1: Write the failing tests** in `tour.test.ts`:
  - **"targetIndex rounds with hysteresis":**
    - `targetIndex(0, 0) === 0`;
    - `targetIndex(0.11, 0) === 0` (pos 0.55 < 0.6);
    - `targetIndex(0.13, 0) === 1` (pos 0.65);
    - from 1, `targetIndex(0.11, 1) === 1` (|0.55-1| < 0.6) and `targetIndex(0.07, 1) === 0` (pos 0.35);
    - `targetIndex(1, 0) === 5`; `targetIndex(-0.2, 3) === 0`; `targetIndex(1.4, 3) === 5`.
  - **"plan by zone":**
    - `plan("hub","desk")` → `["dive"]`; `plan("desk","room")` → `["cut"]`; `plan("close","morning")` → `["diveOut","dawn"]`;
    - `plan("morning","desk")` → `["undawn","dive"]`; `plan("hub","morning")` → `["dawn"]`;
    - `plan("floor:12","hub")` → `["diveOut"]`; `plan("floor:3","room")` → `["cut"]`; `plan("desk","desk")` → `[]`.
  - **"start then arrive":** `request(start(), "desk")` gives effect `{type:"start", kind:"dive", from:"hub", to:"desk"}`; `done(...)` gives `at === "desk"` and an `arrived` effect.
  - **"fling coalesces":** after starting hub→desk, `request(...,"room")`, `request(...,"close")` and `request(...,"morning")` each return `{type:"hurry"}`; `queued === "morning"`. Then `done` finishes the dive at desk and starts `plan("desk","morning")[0] === "diveOut"` toward morning. Exactly two runs in total.
  - **"reverse while running":** start hub→desk, then `request(...,"hub")` → hurry, queued hub; `done` arrives at desk then starts `diveOut` to hub.
  - **"same target is a no-op":** at desk with no run, `request(d,"desk")` → `{type:"none"}`.
- [ ] **Step 2: Run** `node --test app/clavis/_components/marina/tour.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement `tour.ts`.**
  - `targetIndex`: `pos = clamp(progress,0,1)*(count-1)`; return `Math.round(pos)` only if `Math.abs(pos-current) >= 0.5 + h`, else `current`; clamp to `[0, count-1]`.
  - `plan`, by zone pair:
    - inside→inside: cut;
    - night→inside: dive;
    - inside→night: diveOut;
    - night→dawn: dawn;
    - dawn→night: undawn;
    - inside→dawn: diveOut + dawn;
    - dawn→inside: undawn + dive;
    - same place: [].
  - A queued target replaces any earlier queued target. `done` resets `hurried`.
- [ ] **Step 4: Run the tests.** Expected: PASS. Type-check grep `marina/tour`. Expected: no output.

### Task 3: The tower asset and its geometry

**Files:**
- Create:
  - `~/Developer/nixe/external/clavis/clavis-brand-assets/09-marina/grand-marina-master.png`, a copy of `/private/tmp/claude-501/-Users-harishsiva-Developer-nixe-internal-nixe-website/2fd34561-87d7-4af0-93b1-a00b91dc2146/scratchpad/gen/probe/image_auto.png`;
  - `.../09-marina/README.md` (model "Image Auto", Higgsfield free plan, 2026-11-13, the prompt from the spec §2, the crops);
  - `public/apps/clavis/marina/tower-desktop.jpg` (2048×1152) and `tower-phone.jpg` (1152×2048), JPEG q≈90;
  - `public/apps/clavis/marina/windows-mask.png` (lit-window pixels of the tower = white, all else black; master size or half, grayscale);
  - `public/apps/clavis/marina/sky-mask.png` (sky above the horizon, minus the tower = white);
  - `app/clavis/_components/marina/geometry.ts`, `geometry.test.ts`.

**Interfaces:**
- **Produces types:**
  - `type Pt = [number, number]`
  - `type Quad = [Pt, Pt, Pt, Pt]` (tl, tr, br, bl, in master pixels)
- **Produces data:**
  - `MASTER = { w: 2048, h: 2048 }`
  - `CROP = { desktop: { x, y, w: 2048, h: 1152 }, phone: { x, y, w: 1152, h: 2048 } }`
  - `FACES: { id: "left" | "front" | "side"; top: Quad; floors: 20; cols: number }[]` (each face's quad spans floors 1..20 exactly)
  - `LOBBY: Quad` (the double-height glass front)
  - `SIGN: { x; y; w; h }` (covers the roof emblem)
  - `HORIZON_Y: number`
- **Produces functions:**
  - `floorBand(n: number): Quad[]` (one quad per face, floor n of 20)
  - `roomCells(n: number): { room: number /* 1..8 */; quad: Quad }[]` (visible cells, mapped left→right across faces; rooms with no visible cell are omitted)
  - `centre(q: Quad): Pt`
  - `viewBox(crop): string`
  - `toStagePct(pt: Pt, crop, stageW, stageH): { x: number; y: number }` (object-fit: cover maths, for dive origins)

- [ ] **Step 1: Write the failing tests** in `geometry.test.ts`:
  - `"floors stack upward"`: for each face, `centre(floorBand(1)[i])[1] > centre(floorBand(20)[i])[1]`.
  - `"inside the frames"`: every vertex of every `roomCells(n)` quad, plus `LOBBY` and `SIGN`, lies inside `MASTER`, inside `CROP.desktop` and inside `CROP.phone`.
  - `"8 rooms at most, 4 at least"`: `4 <= roomCells(n).length <= 8` for all n, and the room ids are unique.
  - `"cover maths"`: `toStagePct(centre of CROP.desktop, CROP.desktop, 1440, 900)` ≈ `{x: 50, y: 50}`.
- [ ] **Step 2: Run** `node --test app/clavis/_components/marina/geometry.test.ts`. Expected: FAIL.
- [ ] **Step 3: Make the images with ffmpeg and `python3 -I`** (stdlib only; read raw pixels through `ffmpeg -f rawvideo -pix_fmt gray|rgb24`).
  - **Crops:** desktop y and phone x are chosen so the roof, the sign area and the quay are in both, and the tower is horizontally centred ±5% in the phone crop.
  - **windows-mask:** warm lit pixels (R > 150, R−B > 50) inside the tower's bounding box only (no water reflections), slightly dilated (`-vf maxfilter` or a 1px dilation).
  - **sky-mask:** above `HORIZON_Y`, blue-dominant pixels (B > R), excluding the tower's bounding box.
- [ ] **Step 4: Measure the facade.** Find the floor lines from row-brightness periodicity in the windows mask, and the face edges from column profiles. Write the measured corners into `geometry.ts` and implement the functions (bilinear interpolation inside a face quad).
  - Check visually: render a debug PNG with the band and cell outlines drawn over the master (python stdlib → PPM, then ffmpeg → PNG), look at it with the Read tool, and adjust until each floor's cells sit on that floor's windows.
- [ ] **Step 5: Run the tests.** Expected: PASS. Type-check grep `marina/geometry`. Expected: no output. Keep the debug PNG in the scratchpad, not the repo.

### Task 4: The tower and the Tonight panel

**Files:**
- Create: `app/clavis/_components/marina/Tower.tsx`, `TonightPanel.tsx`, `tower.css`

**Interfaces:**
- **Consumes:** Task 1 (`FLOORS`, `ROOM_COLOURS`, `ROOM_LABEL`, `floorRead`, `tonight`, `occupancyLine`, `GROUND`, `ROOF`), Task 3 (`CROP`, `MASTER`, `floorBand`, `roomCells`, `LOBBY`, `SIGN`, `viewBox`).
- **Produces:**
  - `<Tower picked: number | null onPick(n: number | null) onEnter(n: number) dawn?: boolean />`: the photo (`<picture>` built with next/image `getImageProps`: phone source under 768px, desktop otherwise; `priority`) plus one SVG overlay. The overlay has the windows-mask-masked room tints for the picked floor, the floor marker ("— 12"), floor-band hit areas, the "GRAND MARINA" sign over `SIGN`, and the dawn layers.
    - **Dawn layers:** a sky gradient `rect` masked by sky-mask, and a darkening layer masked by windows-mask, both at opacity 0. Task 5 animates them, through the exported class names `.mr-dawn-sky` and `.mr-dawn-lights`.
    - The tower root has class `.mr-photo`, the layer Task 5 scales.
  - `<TonightPanel picked: number | null onPick onEnter />`: glass panel ≥768px, bottom sheet <768px. By default it shows "Tonight at the Grand Marina" with `occupancyLine`, "1 arrival still to check in", "9 rooms to clean", "1 request open". When a floor is picked: `floorRead`, the room tiles in `ROOM_COLOURS` and **Enter →**. The floor list is buttons: "Lobby", floors 20…1, "Sky bar" (not enterable). The phone gets a range slider 0–20.
- **Selection:**
  - Pointer-move over the photo picks the floor band under the pointer (point-in-quad on a desktop pointer); click or Enter enters.
  - Touch: a tap picks, a second tap on the same floor enters, and the slider picks.
  - Keyboard: buttons. Arrow keys inside the list move the pick.

- [ ] **Step 1: Make a scratch test page.** Write a temporary `app/clavis/marina-test/page.tsx` that renders `<Tower>` + `<TonightPanel>` full-screen. The integrator deletes it in Task 5.
- [ ] **Step 2: Implement both components and `tower.css`.**
  - The overlay SVG has the same `viewBox` as the active crop (`viewBox(CROP.desktop|phone)`, switched by a `matchMedia("(max-width: 767px)")` hook) and `preserveAspectRatio="xMidYMid slice"`, while the image uses `object-fit: cover` with a centred position. They stay registered at any size.
  - The tints use `mix-blend-mode: color` on the masked group (static, repainted only on a pick change).
- [ ] **Step 3: Verify** against the shared dev server on port 3218. Take screenshots with playwright-core (`/Users/harishsiva/career-ops/node_modules/playwright-core`, Chrome for Testing at `~/Library/Caches/ms-playwright/chromium-1248/...`) at 1440×900@2 and 390×844@3. For floors 3 and 12 picked, the tints must sit on that floor's windows at both sizes; then resize 1440→1100 wide and check again. Look at the shots with the Read tool.
- [ ] **Step 4: Type-check** grep `marina/(Tower|TonightPanel)`. Expected: no output.

### Task 5: The stage, the moves, and the page swap

**Files:**
- Create: `app/clavis/_components/marina/moves.ts`, `GlassWorld.tsx`, `MarinaStage.tsx`, `MarinaStatic.tsx`, `stage.css`
- Move: `app/clavis/_components/corridor/sound.ts` → `marina/sound.ts`; `corridor/SoundToggle.tsx` → `marina/SoundToggle.tsx` (update imports)
- Modify: `app/clavis/page.tsx` (`<MarinaStage />` replaces `<CorridorStage />`; update the header comment; the plate order is set in Task 8); `app/clavis/clavis.css` (delete the corridor block `.cr-*` and the track rules at ~:757 and :870)
- Delete: `app/clavis/_components/corridor/` (the rest of it), `public/apps/clavis/screens/tex/`, `public/apps/clavis/screens/inventory.png`, `app/clavis/marina-test/`

**Interfaces:**
- **Consumes:** Tasks 1–4 and 7 (`CARDS` from `cards/index.ts`).
- **Produces:**
  - `<MarinaStage />`: `Plate id="marina" tone="night" bare pinned`, with `data-xray-skip` on the stage. The stage element carries **`data-at="<Place>"` and `data-state="rest" | "moving"`**; Task 10's harness reads these.
  - `moves.ts`:
    - `dive(l: Layers, origin: {x:number;y:number} /* % of stage */, reverse = false): Animation[]` (2400 ms);
    - `cut(l: Layers, from: Hue, to: Hue): Animation[]` (900 ms);
    - `dawn(l: Layers, reverse = false): Animation[]` (2400 ms);
    - `hurry(a: Animation[], rate = 1.75): void`.

    `Layers = { photo: HTMLElement; bloom: HTMLElement; world: HTMLElement; slab: HTMLElement; sky: Element; lights: Element }`.
  - `type Hue = "desk" | "room" | "request" | "close" | "floor"`.
  - `<GlassWorld hue: Hue>`. The colour fields are 4 radial-gradient pools on a base colour, with two stacked layers for crossfades. Starting values:
    - desk: base `#1A120B`, pools `#B45309`, `#92400E`, `#F59E0B66`, `#3F2A1A`
    - room: base `#1C1014`, pools `#BE5A38`, `#9F123980`, `#F59E0B4D`
    - request: base `#150F1E`, pools `#6D28D980`, `#9D174D66`, `#F59E0B33`
    - close: base `#0B1220`, pools `#1E3A8A80`, `#334155`, `#0EA5E933`
    - floor: base `#0B1418`, pools `#0F766E66`, `#1E3A8A66`
- **Dive curve:**
  - photo scale 1→6 about `toStagePct(centre(target))`, over 0–60%, with `cubic-bezier(0.7,0,0.84,0)` then a hold;
  - `.mr-bloom` opacity 0→1 over 55–80%;
  - world opacity 0→1 over 75–100%;
  - slab scale 1.04→1 over 75–100%, with `var(--ease-out)` values `[0.22,1,0.36,1]`.
- **Track:** `.mr-track { height: calc(100vh + 5 * 40vh) }`, and `calc(100vh + 5 * 36vh)` under 768px. `.mr-stage { position: sticky; top: 0; height: 100vh; height: 100dvh; overflow: hidden }`. The photo layer is `100lvh` tall, so toolbar collapse never rescales it.
- **Wiring:**
  - Framer `useScroll({ target: track, offset: ["start start","end end"] })` → `useMotionValueEvent` → `targetIndex` → `request`. Effects run `moves`, and each animation set's `finished` calls `done`.
  - React state changes only on `arrived`; no per-frame React renders.
  - While `navigating` (a click jump), scroll-derived targets are ignored until arrival.
- **Clicks:**
  - Enter on floor n → `request("floor:n")`. Enter on the lobby → `request("desk")`.
  - Floor 3's board has "Continue the night →" → `request("room")`.
  - "Back to the tower" → `request("hub")`.
  - Each also calls `scrollToY(restY(index))`, timed to the move. For detours, the rest point is the hub's.
- **Keys:** ←/→/↑/↓ when the stage covers the viewport. "Skip the tour ↓" → `#modules`.
- **Captions:** per chapter (the spec §5.4 table), shown 500 ms after `arrived`, hidden 250 ms on leave.
- **Sound:** `whoosh` on dive/diveOut, `chime`+`latch` on arriving at room, `ping` on request, `tick` on close, `swell` on dawn.
- **`MarinaStatic`** (reduced motion and no JS, via `<noscript>` CSS): the tower still, then each chapter's caption and card stacked; no pin.
- **The set-piece note:** "Illustrative hotel · photo generated · Clavis screens drawn from the app".

- [ ] **Step 1: Implement** `moves.ts`, `GlassWorld.tsx`, `MarinaStage.tsx`, `MarinaStatic.tsx` and `stage.css`, with the hero copy from spec §5.2. The logo is `public/apps/clavis/brand/clavis-logo-reversed.svg`, copied from `~/Developer/nixe/external/clavis/clavis-brand-assets/01-logo/svg/clavis-logo-reversed.svg`.
- [ ] **Step 2: Swap the page and delete the corridor.** `grep -rn "corridor/" app components lib` must return nothing.
- [ ] **Step 3: Integrator:** `pnpm build`. Expected: zero errors.
- [ ] **Step 4: Smoke test** in the production build on port 3218 (verify with `curl … | grep "Grand Marina"`). With the harness, wheel through the track and read `data-at` at rest after each step. Expected sequence: hub, desk, room, request, close, morning.

### Task 6: The Assistant's visuals

**Files:**
- Create: `app/clavis/_components/marina/assistant/Orb.tsx`, `AskBar.tsx`, `Conversation.tsx`, `Guide.tsx`, `script.ts`, `script.test.ts`, `assistant.css`

**Interfaces:**
- **Produces:**
  - `<Orb size?: number active?: boolean />`: a port of `~/Developer/nixe/external/clavis/clavis/apps/web/src/components/assistant/clavis-orb.tsx` (read it on `develop` with `git show develop:<path>`), keeping its SVG. The wave rests unless `active`.
  - `<AskBar typed: string row?: string />`: the placeholder "Search, or ask Clavis…", typed text, then the row "Ask Clavis: “{typed}”".
  - `<Conversation reply: string revealed: number choices?: string[] chosen?: number reply-box />`: `**bold**` spans render bold, and only `revealed` characters show.
  - `<Guide target: DOMRect-like {x,y,w,h} (% of its container) step: number of: number mode: "Show me" | "Do it for me" />`: the amber glow ring round the container, a spotlight (a hole element with `box-shadow: 0 0 0 200vmax rgba(15,23,42,.45)`, moved only by transform), a 3px amber ring, a 28px hand pointer gliding to the target over 900 ms (transform), and the pill "{MODE} · Step n of m · Take over · Stop".
  - `script.ts`:
    - `revealed(text: string, ms: number, cps = 40): number` counts visible characters, skipping `**` markers so they never show half-open;
    - `stepAt(steps: { at: number }[], ms: number): number` returns the index of the last step with `at <= ms`, or -1;
    - `useScript(steps, playing, reduced): { ms: number; step: number; replay(): void }` (rAF clock, stops at the end; `reduced` jumps to the end).

- [ ] **Step 1: Write the failing tests** in `script.test.ts`:
  - `revealed("I can send **307**", 0) === 0`;
  - `revealed(t, 10_000) === visibleLength(t)` (14 + 3 = 17 for that string);
  - `"bold markers never half-open"`: for every ms from 0 to 1000 in steps of 25, slicing the rendered string never ends inside a `**` pair;
  - `stepAt([{at:0},{at:500},{at:900}], 600) === 1`;
  - `stepAt([...], -1) === -1`.
- [ ] **Step 2: Run** `node --test app/clavis/_components/marina/assistant/script.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement** `script.ts` (pure; `useScript` lives in `useScript.ts` so `script.ts` stays importable by node), then the four components and `assistant.css`, using the verbatim strings in Global Constraints.
- [ ] **Step 4: Run the tests.** Expected: PASS. Type-check grep `marina/assistant`. Expected: no output.

### Task 7: The chapter cards and the floor board

**Files:**
- Create: `app/clavis/_components/marina/cards/CheckInCard.tsx`, `RoomsCard.tsx`, `AssistantCard.tsx`, `NightCloseCard.tsx`, `OwnerBrief.tsx`, `FloorBoard.tsx`, `index.ts`, `cards.css`

**Interfaces:**
- **Consumes:** Task 1 (data) and Task 6 (`Orb`, `AskBar`, `Conversation`, `Guide`, `useScript`).
- **Produces:**
  - Every card takes `{ active: boolean; reduced: boolean }`.
  - `index.ts` exports `CARDS: Record<"desk" | "room" | "request" | "close" | "morning", ComponentType<CardProps>>`.
  - `<FloorBoard n: number onContinue?: () => void active reduced />` (`onContinue` is shown only for n = 3).
- **Content:**
  - **CheckInCard:** a drawn check-in form. A scan line passes over a small drawn specimen passport: ICAO Doc 9303's public specimen, the fictional state of "UTOPIA", as `corridor/textures.ts` `passport()` draws it. The fields fill in order: Surname "ERIKSSON", Given names "ANNA MARIA", Nationality "UTOPIAN", Room "304", Nights "2". Then the row "Form C · passport details ✓". It takes about 3 s from `active`.
  - **RoomsCard:** floor 3's tiles (from `FLOORS[2]`); 304 flips Ready→Occupied with a key-card tick at about 800 ms.
  - **AssistantCard:** the spec §5.5 chapter 3 sequence with these timings (ms):
    - type "towels for 307" (0–900);
    - row (1000);
    - reply stream (1300–2600);
    - choices (2700);
    - hand to "Do it for me" (3000–3900), press (4000);
    - glow and form fill: Room 307, Request "Towels" (4200–5600);
    - "Save this now?" (5800);
    - hand to "Yes, save" (6200–7000);
    - toast "Sent to housekeeping" (7300);
    - audit line "Priya · Front desk, through Clavis Assistant" (7800).

    It has a Replay button, plus the label "Clavis Assistant · comes with the pilot · Scripted demo · sample hotel".
  - **NightCloseCard:** "Night audit ran at 2:00 am"; the facts row "12 checkouts processed · ₹2,46,800 billed on departures · 1 no-show marked · Occupancy 74% (119/160) · ADR ₹6,450 · RevPAR ₹4,797"; then "Does it add up?" → "It adds up." at about 1200 ms.
  - **OwnerBrief:**
    - **Phone:** "Good morning, Meera" · "Grand Marina · Fri 14 Nov"; Needs you "2 approvals waiting" plus "Someone is held up until you answer."; tiles Occupancy 74% · Taken today ₹1,86,400 · Arrivals today 31 · Departures today 27; "Last night closed at 2:00 am."
    - **Desktop card:** "Good morning, Meera"; `occupancyLine(tonight("morning"))`; `AskBar` with the chip "Who's arriving today?" → reply "**31 arrivals** today. **4** have no room yet."
  - **FloorBoard:** `floorRead(n)` with the tiles, plus the event line.

- [ ] **Step 1: Implement** the cards, `index.ts` and `cards.css`. The drawn UI is light (paper `#F5F3EF` panes, ink `#0C0A09`, amber `#F59E0B` accents), inside the frosted slab that Task 5 provides.
- [ ] **Step 2: Verify** each card on a temporary page `app/clavis/marina-cards-test/page.tsx` (the integrator deletes it in Task 5). Screenshot `active` at t = 0, mid and end, at 1440×900@2 and 390×844@3. Check: no overflow, readable at phone width, and the reduced variant shows the end state.
- [ ] **Step 3: Type-check** grep `marina/cards`. Expected: no output.

### Task 8: Plate 02 "Ask Clavis", and renumbering

**Files:**
- Create: `app/clavis/_components/AskClavis.tsx`, `app/clavis/_components/ask.css`
- Modify:
  - `app/clavis/page.tsx`: the plate order of spec §5.1. **Edit only the `<main>` children and the `Footer sheet`**; Task 5 owns the stage swap. If Task 5 is not done yet, keep `<CorridorStage />` in place.
  - `app/clavis/_components/Plates.tsx`: index props become 01 modules, 04 versus, 05 fewer mistakes, 06 early access. In `ClavisEarlyAccess`, add one line: "Clavis Assistant comes with the pilot."
  - `app/clavis/_components/Try.tsx`: index 03.
  - `app/clavis/_components/BookPlate.tsx` call site: index "07".
  - `<Footer sheet="09 / 09">`.
  - `app/clavis/_components/content.ts`: the header comment no longer says AI is "next"; it says Clavis Assistant is part of the pilot.

**Interfaces:**
- **Consumes:** Task 6.
- **Produces:**
  - `<ClavisAskClavis />`: `Plate id="ask" tone="bone"` with `SectionHead` index "02", kicker "Clavis Assistant · comes with the pilot", headline lines "Ask it." / "It shows you, or does it."
  - **Tabs** (`role="tablist"`, arrow keys):
    - **Ask:** three chips; scripted replies:
      - "Who's arriving today?" → "**31 arrivals** today. **4** have no room yet."
      - "Which rooms are ready?" → "**27 rooms** are ready, **4** more are clean and waiting for inspection."
      - "How do I check a guest out?" → "I can **show you**. Check-out takes a payment, so I'll light each button and you press it." with the choice **Show me**, which switches tabs.
    - **Show me:** a drawn stay panel for room 1104. Steps: "Open the stay" → "Settle the bill" → "Check out". The `Guide` lights each step; the visitor clicks the lit control or "Next". The pill reads "SHOW ME · Step n of 3".
    - **Do it for me:** "Report a leak in 1104" fills the maintenance form (Room 1104, Category "Plumbing", "Leak under the basin") and stops at "Save this now?". "Yes, save" shows "Saved · Rahul · Front office, through Clavis Assistant".
  - **Trust row:** the four lines from spec §5.5.
  - `ClavisWaitlistButton href={CLAVIS_DEMO_HREF}`.
  - The label "Scripted demo · sample hotel".

- [ ] **Step 1: Implement** the plate and the renumbering. `ask.css` touches only `.ak-*` classes.
- [ ] **Step 2: Verify** with screenshots of each tab at desktop and phone size. Keyboard: tab into the tablist, then the arrows switch tabs.
- [ ] **Step 3: Type-check** grep `AskClavis|Plates|Try|content`. Expected: no output.

### Task 9: Fixes: phone traps and the intro dismiss

**Files:**
- Modify: `app/clavis/clavis.css:515,525` (Try chat), `app/clavis/_components/Try.tsx:83-88` (the passport), `app/clavis/_components/intro/ClavisIntro.tsx:57-80` (open on gesture)

**Interfaces:** none new.

- [ ] **Step 1: The chat.** Drop `overscroll-behavior: contain` from `.try-chat`. If its content can overflow, let it grow to auto height on phones instead of scrolling inside.
- [ ] **Step 2: The passport.** `touchAction: "pan-y"` instead of `"none"`, so a vertical swipe scrolls the page and a horizontal drag still moves the passport. Keep "Scan the passport" as the button path. Add a `pointercancel` handler wherever only `pointerup` is handled: the ExcelSlider (~:625-634) and the passport.
- [ ] **Step 3: The intro.** When `open()` is triggered by `wheel` or `touchmove`:
  1. call `lockScroll(true)`;
  2. after 900 ms call `lockScroll(false)`;
  3. if `window.scrollY > 0` at that moment, `scrollToY(0, { immediate: true })`.

  Clicks and keys are unchanged.
- [ ] **Step 4: Verify** in phone emulation with CDP `Input.synthesizeScrollGesture` (touch) of 250 px started on `.try-chat` and on `.try-passport`: `scrollY` grows ≥ 200. Desktop: 6 wheel notches at t = 3 s during the intro, then `scrollY === 0` after 1.2 s.
- [ ] **Step 5: Type-check** grep `Try|ClavisIntro`. Expected: no output.

### Task 10: Verification across devices, and fixes

**Files:**
- Create: the harness scripts in `/private/tmp/claude-501/-Users-harishsiva-Developer-nixe-internal-nixe-website/2fd34561-87d7-4af0-93b1-a00b91dc2146/scratchpad/verify/` (adapted from `.../scratchpad/runtime/bin/lib.js`). Not in the repo.
- Modify: whatever the runs show is wrong, in the owning task's files.

**Interfaces:** reads `.mr-stage[data-at][data-state]`.

- [ ] **Step 1: Run** a production build on port 3218 (verify it serves the page).
- [ ] **Step 2: Run** these, in Chrome for Testing (`--headless=new --use-angle=metal`) at 1440×900@2, at 390×844@3 with touch, and in **WebKit** (playwright-core `webkit`, webkit-2370) at both sizes. Pass marks are the spec's §9:
  - **Stalls:** wheel at about 335, 975 and 1970 px/s top to bottom, and phone swipes. Pass: 0 windows over 300 ms with input arriving and scrollY still.
  - **Rest state:** 40 random stop points in the track, wait 3 s each. Pass: `data-state="rest"` every time.
  - **Fling:** one fast wheel burst through the track. Pass: count `data-state` rising edges, ≤ 2, ending at `data-at="morning"`.
  - **Reverse mid-move:** start a dive, scroll back up 200 ms in. Pass: rest at `hub` within 6 s.
  - **Resize mid-dive:** 1440→1100 width. Pass: rests at the right chapter, and an overlay screenshot is still registered.
  - **Frame pacing:** during scroll and moves. Pass: p99 ≤ 16.8 ms at 2× on M1; with 4× CPU throttle, no frame over 50 ms.
  - **Swipe everywhere (phone):** a grid of start points every 120 px across each screen of the page. Pass: scrollY grows on every one.
  - **Weight:** pass when the set piece's resources are ≤ 600 KB on desktop and ≤ 450 KB on a phone, and no three.js chunk loads on /clavis.
  - **Reduced motion** (`reducedMotion: "reduce"`). Pass: the static stack renders, and nothing is blank.
- [ ] **Step 3:** Fix each failure in its owning task's files, rebuild, and re-run the failing check until it passes.
- [ ] **Step 4:** `pnpm build`. Expected: zero errors. `node --test app/clavis/_components/marina/*.test.ts app/clavis/_components/marina/assistant/*.test.ts`. Expected: all pass.
- [ ] **Step 5:** Update `CLAUDE.md`:
  - Replace the "/clavis is a world" section with the new set piece: its decisions, files, director, moves, data, labels and measurements.
  - Correct the branch facts (`production` is the deploy branch; `main` is gone; the WhatsApp concierge is on production).
  - Add a line under Commands: `pnpm test` runs the marina unit tests.

### Task 11: Captures on Clavis Test Hotel (the integrator)

**Files:**
- Modify (replace): `public/apps/clavis/screens/dashboard.png`, `housekeeping.png`, `fnb-orders.png`, `compliance.png`
- Possibly modify: `components/sections/CardSchematic.tsx` (re-measure if the dashboard layout moved)

- [ ] **Step 1: Raw shots, from the owner's signed-in session** (`.../scratchpad/capture/state.json`, headless Chrome for Testing, 1440×900@2): dashboard (after the house's entrance settles, about 5 s), housekeeping, F&B orders (an order in Served if one exists), compliance.
- [ ] **Step 2: Names.**
  - Before each final shot, replace every person's name in the DOM with a fictional one from a fixed list: the signed-in user's name in the greeting and rail becomes "Meera"; guest names in lists and tiles become "Ananya Iyer", "Rohan Mehta", "Kavya Nair", and so on.
  - Use selectors found by inspecting each page's text. Never take the Guests screen.
  - Read each final PNG with the Read tool and confirm no original name remains.
- [ ] **Step 3: Write the finals** over the four files, at the same 2880×1800 size as before, PNG.
  - If compliance shows overdue filings, record that in the report: the accounts row keeps the image, and the owner decides. The alt texts in `content.ts` must still describe what is shown; update them if the content changed.
- [ ] **Step 4: Homepage card.** Look at the card's lens (`CardSchematic.tsx`) over the new `dashboard.png`, and re-measure its coordinates if they no longer register.
- [ ] **Step 5: Delete `state.json`** (it holds the session) when done.
