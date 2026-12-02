# /clavis: "Choose a floor" at the Grand Marina

Status: approved 2026-11-13 · branch `v2` · **revised twice the same day (§0): a white architectural model instead of the photo, then that model rendered to feel real, and the hotel renamed Clavis Hotel · revised again 2026-11-14 (§0.1): the night is walked at eye level, the chosen floor carries it, and the hub is alive**

## 0. Revisions (2026-11-13)

Two changes of direction came from the owner the same day the first version was built. Where this document and the list below disagree, the list is what was built. CLAUDE.md's `/clavis` section is the maintained description.

**1. A model, not a photo.** The photoreal tower (§4 A′) was built first. The owner, on seeing it: "It's giving me kind of a bay vibe for hotels not a software for hotel. … create like a hotel view and have like a walthough … you can even draw an illustrative no need like this real image." Their reference was a second reel, a building that opens up and is walked room by room. Offered three drawn styles, they chose a white architectural model.

**2. A model that feels real, and a new name.** The model was first drawn as flat SVG. The owner: "it should feel premium do your best these models and design should feel like real give me that wow factor … and change the name Grand Marina to Clavis Hotel." So:
- The hotel is **Clavis Hotel** everywhere on the page. This document still says "Grand Marina"; the code's folder and class names (`marina/`, `mr-`) kept the old name too.
- The model is **rendered, not drawn**: a small offline renderer (`tools/clavis-model/`, three.js in a headless browser) draws it with soft shadows, ambient occlusion, a lit room behind every window and furnished floors, on the page's own isometric projection. The page ships the pictures and paints its own data over them.

What that replaced, and what stands:

| Section | Now |
|---|---|
| §5.2 the tower | The rendered model at night on a walnut plinth: a room is lit where the hotel's data has it occupied, and a picked floor's windows take the app's room colours. The panel, the hotel data and the floor picking stand. |
| §5.3 the dive and the glass world | A dive is one zoom: the floors above lift off like a model's lid, the furnished floor is there underneath, seated in the tower, and the camera goes on in to the moment. Between moments on one floor the camera glides; between floors the open floors crossfade. The glass world is gone. The dawn is the same model rendered in morning light, over a light ground. |
| §5.4–§5.6 | Stand as written: the tour and detours, the Assistant, the owner's brief. |
| §5.7 never stuck | Stands, with what the renders taught: every layer of the model is a canvas painted once (an image is decoded again in the first frame of a move); hidden layers sit at opacity 0.001, never 0; one zoom per floor. The slight push-in while scrolling inside a chapter was built and removed: starting and stopping it dropped frames. |
| §5.1 order | Stands. The tones as built are 02 Ask Clavis ink, 03 Try it bone, 04 Why switch paper and 05 Fewer mistakes bone. |
| §6 architecture | As built: `iso.ts`, `model/` (`layout`, `camera`, `scene`, `paint`, `Exterior`, `Cutaway`), `hotel.ts` (not `places.ts`), `tour.ts`, `moves.ts`, `MarinaStage.tsx`, and `tools/clavis-model/`. |
| §7.1 the tower image | Dropped. No generated image ships (the free credits' drafts went unused; 3.38 credits are left). The model's pictures are rendered from the repo's own scene data. |
| §7.2 captures | Taken on Clavis Test Hotel and shipped (dashboard, housekeeping, the kitchen screen, accounts), with names swapped and warnings hidden. Compliance was dropped from plate 01. |
| §8 label | "Illustrative hotel, drawn as a model · Clavis screens drawn from the app". |
| §9 | Stands, except: the set piece weighs about 1 MB on a desktop and 720 KB on a phone (the 600/450 KB budget was for one photo), and WebKit is judged against its own idle frame floor (it rounds frame times to whole milliseconds, so a blank page already reads p99 19 ms). |

## 0.1 Revisions (2026-11-14)

The owner, on the model as built: "the animation after each scroll is kinda stacked can we have like a room rout vibe instead of this stack and also give some meaning to choosing the floor cause when you click you get this but what next you do it even when you don't select and scroll right? … change the POV and the animation and transition must be smooth", and "can we have some live elements like car parking people coming in and out that kinda vibe? trees breeze etc… maybe if we use any weather module would that be too much for the server?"

**Approaches offered, and what they chose.**

| Question | Options | Chosen |
|---|---|---|
| The walk | (a) Eye-level walk: the camera drops from the model to eye level and travels room to room, then rises back out, as short clips rendered ahead of time (about 2 MB of film, 4 MB if scrolled back). (b) Keep the view from above, but glide across one open floor. (c) Both floors side by side. | **(a)**. It is what the second reel does, and the only one that changes the point of view. |
| What choosing a floor means | (a) The night happens there: the arrival's room and the request are on the chosen floor; floor 3 for a visitor who only scrolls. (b) A board to look at, as now. | **(a)** |
| Life at the hub | (a) Ambient life only. (b) Ambient life, and the model lit for the visitor's own time of day. (c) Live weather as well. | **(b)**. Weather would cost the server nothing (the page is static; everything runs on the visitor's device), but it needs the visitor's location and the hotel is not a real place. |

**What was built.** CLAUDE.md's `/clavis` section is the maintained description. In short:
- **The walk.** Places 2 to 5 are stills at eye level, rendered from the same solids as the model through a posed camera, and the moves between them are clips (60 frames a second, with real motion blur and depth of field). The first clip begins exactly on the open ground floor's picture, so the zoom into the model carries on into the drop to the front desk. Between floors the camera goes through light; no lift (§5.3's rule stands). Scrolling back plays each clip backwards.
- **Never stuck (§5.7) holds for film too.** A clip plays to its end on its own clock; a fling only quickens it; clips are fetched a move ahead and played from memory; and a clip that is not here, or that the browser will not play, becomes a cut through light at once.
- **The floor.** `storyOf(floor)` gives the night's two rooms on any floor; the hotel's table was re-set so every floor has a room ready (totals unchanged). Every guest floor is the same, so the walk is filmed once and the page names the floor's rooms over it.
- **The hub.** Four renders of the model (night, dawn, day, dusk), chosen by the visitor's clock; cars, guests and the trees' crowns as small cut-outs moved on the compositor; rooms' lights going off and on after dark.

**Calls made while building** (the owner's to overturn):
- The dark ground stays at every time of day: the model is a model on a table, lit for the hour. The story inside is always the night, and its captions carry the time.
- The zoom into the model and the clip that follows are joined by a breath at rest, not at speed: a browser takes 30 to 100 ms to show a video's first frame, and at speed that reads as a stall.
- Captions moved to a dark card at the bottom left on desktop, so the picture's middle is clear.
- The arrival's room is the floor's last ready room and the request comes from N07 where it is occupied: floor 3 keeps 304 and 307, as the Try plate's demos have them.

## 1. Intent

The owner sent a reel (michonmotion, 28 Oct 2026: "Concept section for a residential tower website. Pick a floor on the building and the camera flies you inside") and asked for the Clavis page to be rebuilt with it as inspiration:

> "I still expect that wow factor with some insane smooth scroll animations it should not get stuck at the middle … use all the best practices … add few things the AI support and guidance that we did in clavis … Brief the manager / owner about the events happening kinda vibe."

**What the reel does,** measured frame by frame:
- A photoreal tower at blue hour, with a glass "Choose your floor" panel.
- Pointing at a floor draws a marker ("— 15") and lights that floor's rooms. The panel shows the level and a one-line pitch, with a slider and an Enter button.
- Click, and the camera flies in through the balcony glass in about 3.5 s, slow to start, fast in the middle, settling inside.
- Inside, pills over the scene each start a short move to another room, with a caption.
- "Back to the tower" returns. **Every move plays to its end**, so the camera is never left halfway.
- It was made with AI stills plus AI video flights, played on click.

**Decisions taken with the owner on 2026-11-13:**

| Question | Decision |
|---|---|
| How it is made | Photoreal, as in the reel, but **on the free Higgsfield credits only**. The free plan can't make video, so the flights are built in code. |
| Inside the hotel | **"Outside, a hotel. Inside, Clavis."** Each dive goes through a window into Clavis's frosted-glass world, the look of the Clavis ads. |
| Clavis screens | **The set piece's cards and the Assistant are drawn in code** from the app's own parts and wording. Plate 01 and the homepage card get **fresh real captures, taken by the owner** from a shot list (§7.2). |
| The Clavis Assistant (develop only today) | **"Part of the pilot."** Show it working, and say it comes with the pilot. |
| "Brief the owner" | **Real pieces.** Built from what owners really see in Clavis. Never claim AI writes it. |
| Where it got stuck | iPhone/iPad, Android, laptops, and "not a freeze, too long". **The owner tests on their devices later;** build for them now. |
| Three.js night | Replaced. |

## 2. What we know (2026-11-13)

### The current page
Measured on a production build, M1, Chrome for Testing, at 2×. The scripts are kept in the session scratchpad, `runtime/bin/`.
- **"Too long".** The night is a pinned three.js stage on a 1150vh track: **10.5 screens on desktop, half the page's scroll**. That is about 10 s at a steady wheel and about 32 s scrolled slowly, with the page standing still. It has eight static holds, and the camera sits parked at the desk for 1.6 screens.
- **Real freezes.** lenis animates wheel scrolling on the main thread, so any slow WebGL frame or main-thread job freezes the scroll. That is the likeliest freeze on Safari, Intel laptops and phones.
- **Phone traps.** `.try-chat` (`overscroll-behavior: contain` with nothing to scroll; `clavis.css:515,525`) and the passport (`touch-action: none`; `Try.tsx:88`) swallow swipes: the page moves 0 px.
- **Intro.** The wheel or swipe that dismisses the intro also scrolls the page underneath, skipping the hero title and Book a Demo.

### The Clavis app
`~/Developer/nixe/external/clavis/clavis`. Production deploys the `production` branch (aed93aaf, 27 Oct). `main` is gone; develop is 64 commits ahead.

**Clavis Assistant** is on develop only, through a separate `clavis-ai` service that isn't on this machine, so **name no model**. It works in four ways:
- **Ask Clavis.** The search bar on every page ("Search, or ask Clavis…", ⌘K or "/"). The first questions are "Who's arriving today?", "Which rooms are ready?" and "How do I check a guest out?". Replies stream in with button names in bold and choices as buttons.
- **Show me.** An amber glow round the screen, a spotlight that dims the rest to about 45%, a 3 px amber ring and a 28 px hand pointer gliding 0.7–1.4 s. A pill reads "SHOW ME · Step n of m · Take over · Stop". The person presses every button.
- **Do it for me.** For low-risk front-desk forms (send housekeeping to a guest, report a fault, leave a handover note), Clavis types on screen. Then it asks "Save this now?", with "Yes, save" and "Not now". **Money, check-in, check-out and cancellations are Show me only** ("Clavis Assistant can't do that for you. It can show you where it's done.").
- **Send to Clavis.** It drafts a ticket and sends only after a yes.

**Who can use it:** owner, manager, front office manager and front desk, for front-desk work only. Audit rows read "{name}, through Clavis Assistant". About 60 walkthroughs exist. First words arrive in about 5.6 s, so never say "instant".

**No AI writes an owner brief.** The README calls the "AI Morning Briefing" Phase 5. What owners see is rule-based:
- **Web dashboard:** "Good morning, {name}" and "{occupied} of {sellable} rooms occupied right now · {pct}%", plus the dashboard **house**.
- **Owner's phone (Today):** the greeting, the house, "Needs you" ("{n} approvals waiting" with "Someone is held up until you answer.", or "Nothing needs you right now."), tiles, and "Last night closed at {time}." **The phone app has no Assistant.**
- **Web night summary:** "Does it add up?" → "It adds up."
- **No push or email when a night closes** (`na.completed` is never emitted).

**Room colours, from the app's live code:** Ready `#059669`, Clean `#34D399`, Occupied `#3B82F6`, Dirty `#F43F5E`, Cleaning `#FBBF24`, Blocked `#94A3B8`. This page follows the code, not the app's stale design doc.

**The site's captures are from 19 Oct.** They have no search bar or Assistant, and they show "5 filings overdue", "Night audit ran at 01:01 am", "Clavis Test Hotel · Thanjavur" and an owner called "Abishek P". They are used in plate 01, Try's slider and the homepage card.

**The `/clavis/privacy` AI section** describes AI that drafts guest replies, suggests prices and writes a morning briefing. None of it exists. This is legal copy (§10).

### Generation, on the free plan
- **Status.** The Higgsfield CLI is signed in as nixe.cxt@gmail.com, on the free plan. Commercial use isn't tied to the plan (Higgsfield's help centre: "The Terms of Use do not tie commercial use rights to a specific plan").
- **Models.** The free plan refuses some models ("minimum Basic plan required" for GPT Image 2.6 and Nano Banana 2 Lite). It ran FLUX.2, Nano Banana Pro, Nano Banana 2, Soul 2.0 and Image Auto.
- **Watermarks.** None of the five outputs has a visible watermark.
- **Credits.** 6.62 of the 10 free credits were spent on five drafts of the tower: one prompt, one per model. That was a probe that ran further than intended; the shortfall is mine, not a plan. **3.38 credits remain, and nothing in this design needs them.** The cheapest AI flight is 3 credits for 3 s at 720p, and it probably needs the Basic plan.
- **The tower** is the Image Auto draft:
  - 2048×2048 px, blue hour, a slim tower on a marina, about 20 guest floors with balconies over a double-height glowing lobby, and a glass rooftop level;
  - regular lit window grids on two faces;
  - one flaw: a small invented glowing emblem on the roof, which the hotel's own sign overlay covers.
  - It crops cleanly to a 2048×1152 desktop frame and a 1152×2048 phone frame.
  - The master and prompt are in the session scratchpad, `gen/probe/image_auto.png`.

## 3. Goals, non-goals, anti-goals

**Goals**
1. **The reel's grammar on the Grand Marina.** "Choose a floor", rooms lighting up in Clavis's colours, a glass panel with Clavis's read of the hotel, and a cinematic dive through the glass, from **any** floor.
2. **Smooth on every device the owner named.** The camera never rests mid-move, the page never stops answering a finger or a wheel, and the pinned part is about **3 screens instead of 10.5**.
3. **The Assistant working**, labelled as part of the pilot: in the story, and in a plate of its own.
4. **The owner's brief**, from real pieces, as the finale.
5. **Still sells.** "Book a Demo" on the hero, the finale and every plate; the pilot stays the closing offer.
6. **Fix the measured faults**: the phone swipe traps, and the intro dismiss that skips the hero.

**Non-goals.** No change to the Clavis app. No live LLM on the website: demos are scripted. No WebGL or video on /clavis. No more generation spend.

**Anti-goals: failure even if it "works"**
- A move that rests halfway, or a page that stops scrolling.
- Claims past the facts in §2:
  - AI-written briefs, or pushes for the night close;
  - lock integration, a competitor's name, data migration, a lower price;
  - "instant", or a model's name.
- AI-rendered product UI.
- A walk or lift ride between places (memory: cinematic-not-traversal). Every move is a single dive or a cut through light.
- Heavy downloads, especially on phones.

## 4. Approaches considered

| | How | Verdict |
|---|---|---|
| A. Photoreal with AI video flights | The reel's own pipeline: AI stills, plus first→last-frame clips. About 250–350 credits on a paid plan. | The owner's first pick. **Dropped: free credits only.** |
| **A′. Photoreal tower, dives in code, glass world inside** | One photoreal still. Dives are camera pushes and light, built in code. The inside is drawn: Clavis's glass world. | **Chosen.** Free, the smoothest and lightest option, and true to the brand. It loses the reel's true 3D parallax through the glass. |
| B. Real-time 3D | Extend the three.js Grand Marina. | Rejected by the owner (stylised; GPU freezes). |
| C. The app's house drawing (SVG) | | Not the main piece. The floor panel borrows its room grid and colours. |
| **D. White architectural model (SVG)** | The hotel drawn as an isometric model; floors lift off and the camera dives into a floor's cutaway, all in code. | **Chosen after A′ was built** (§0): A′ read as hospitality, not software. Free, light, no media. |
| Stock interiors / one AI lobby | Photoreal rooms behind the glass. | Offered; the owner chose the glass world. |

**Moves are played, never scrubbed.** Scrubbing is what leaves a camera halfway. Scroll position and clicks only *choose* the next place; each move runs on its own clock and always finishes.

## 5. The experience

### 5.1 Order of the page
| # | Plate | Tone | Change |
|---|---|---|---|
| — | Intro ("the mark") | — | kept; dismiss fix (§5.6) |
| — | **The Grand Marina** (pinned set piece) | night | **new**, replaces the three.js night |
| 01 | What it runs | paper | kept; fresh captures (§7.2) |
| 02 | **Ask Clavis** | bone | **new** (§5.5) |
| 03 | Try it | paper | kept; the two phone traps fixed |
| 04 | Why switch | bone | kept |
| 05 | Fewer mistakes | paper | kept |
| 06 | The pilot | ink | kept; adds one line saying the Assistant comes with the pilot |
| 07 | Book a demo | paper | kept |
| — | Product row, then `<Footer sheet="09 / 09">` | ink | renumbered |

### 5.2 The tower, and the panel (chapter 0, the hub)
- **The photo.** The Grand Marina at blue hour, full-bleed: the 16:9 crop on desktop, the 9:16 crop on phones. A slow CSS push-in (scale about 1.00 → 1.03 over the hero's life) and drifting light on the water (a masked, low-opacity layer moved by transform) keep it alive without video. The hotel's own sign covers the roof's invented emblem: "GRAND MARINA", a soft warm-lit glow in the hotel's own type, drawn as an overlay in image coordinates.
- **The hero copy** (bottom left on desktop, top on phones) sits over a static dark gradient for legibility. It reads: the chip "Hotel operating system · Pre-launch"; the **real Clavis logo** (`clavis-logo-reversed.svg` from the brand kit); "The key to running it all, intelligently."; **Book a Demo**; the sound toggle. The hint reads "Scroll, or choose a floor".
- **The building is the rooms board.** Pointing at a floor (desktop), or tapping it or using the floor slider (phones, as in the reel's slider), does three things:
  - it lights that floor's visible windows in the room colours (§2), from invented but consistent data;
  - it draws the marker "— 12";
  - it updates the panel.

  Every guest floor answers.
- **The panel** is glass: right side on desktop, a bottom sheet on phones.
  - **By default, "Tonight at the Grand Marina":** Clavis's read of the hotel, phrased like the app's own lines. For example: "118 of 160 rooms occupied right now · 74%", "31 arrivals today · 4 with no room yet", "9 rooms to clean", "1 request open". All figures are illustrative and must add up across floors.
  - **On a floor:** that floor's read (e.g. "Floor 3 · 8 rooms · 6 guests in · 304 checking in now · 307 asked for towels"), its room tiles with numbers and states (the app's rooms grid), and **Enter →**.
  - The floors are also a list of real buttons (keyboard, screen readers).
- **Hotel data** (invented, consistent): ground floor = lobby and front desk; floors 1–20 = guest floors of 8 rooms (rooms N01–N08); roof = the sky bar. Total 160 rooms. Floor 3 holds the story's rooms 304 and 307. The builder counts the floors in the photo and sets the floor count to match it.

### 5.3 The dive, the glass world, and the cuts
**The dive** (tower → inside), about 2.4 s, time-driven:
1. **0–60%:** the photo layer pushes into the chosen window, scaling around the window's centre (to about 6×) with a slow-fast-settle curve. A warm glow at the window grows.
2. **55–80%:** the window's light blooms to fill the screen: a full-screen warm layer, opacity only.
3. **75–100%:** the glass world comes up inside the light, and the bloom clears. The glass slab settles from about 1.04× to 1.0.

"Back to the tower" plays it in reverse. The photo is decoded ahead (`img.decode()`) and only `transform`/`opacity` animate, so it can't stall.

**The glass world** is the Clavis ads' look, drawn on the site:
- a dusky colour field made of a few large soft pools (static, pre-blurred shapes that move only by transform), with grain from `body::after`;
- a thick frosted slab holding the card, with offset glass layers behind it;
- one element in each scene lifting toward the camera.

The field's colour carries the time of night: 00:40 warm amber · 00:42 amber-rose · 00:57 plum · 02:00 deep slate · back to the dawn tower.

**Cuts inside the glass world** take about 0.9 s: the field crossfades to the next colour, the old slab sinks and fades, and the new one rises.

**The dawn** happens on the photo, in code, over about 2.4 s:
- a warm sky gradient over the sky region, as a static mask with only its opacity animated;
- the window lights dimmed through the floor-picker's window masks.

### 5.4 The tour (scroll) and the detours (click)
Scrolling the pinned track walks these chapters. **Each one is a resting place**, and crossing into the next starts its move:

| # | Chapter | Arrives by | Log · title · card |
|---|---|---|---|
| 0 | The Grand Marina | — | the hub (§5.2) |
| 1 | Front desk | dive into the lobby's glass front | "00:40 · Front desk · Arrival" · **Checked in from a scan.** · the check-in card: the ID scan fills the guest's details (ICAO's public specimen passport, the fictional Utopia), Room 304, then "Form C · passport details ✓" |
| 2 | Room 304 | glass cut | "00:42 · Room 304 · The key card" · **The room is theirs.** · floor 3's room tiles; 304 turns from Ready to Occupied, with a key-card tick. Copy kept: the key card is the hotel's own, and Clavis "already has the room as occupied". |
| 3 | A request | glass cut | "00:57 · Room 307 · A request" · **Ask once. Clavis does it on your screen.** · the Assistant sequence (§5.5) · "Clavis Assistant · comes with the pilot" |
| 4 | The night closes | glass cut | "02:00 · The whole hotel · Night audit" · **The night closes itself.** · the night summary card: "Night audit ran at 2:00 am", the facts row (checkouts, billed on departures, no-shows, occupancy, ADR, RevPAR), then "Does it add up?" → "It adds up." |
| 5 | Morning | dive out to the tower, then the dawn | "06:30 · The owner · Morning" · **Your hotel, briefed.** · the brief (§5.6) · **Book a Demo** and "Choose another floor ↑" |

Room service (01:00) and housekeeping stay in plate 01, where they have rows.

**Captions:**
- Each has a mono log line, a heavy title (the page's Jakarta 800) and a one-line sub.
- They arrive about 0.5 s after a move lands (fade and rise) and leave in 0.25 s, **with no blur filter**.
- Desktop puts the caption left and the card right; phones put the caption above the card.

**Detours (the reel's "choose a floor"):**
- From chapter 0, Enter on any floor dives into that floor's window and lands on its **floor board**: the floor's tiles and one event line (e.g. "1204 · late check-out asked").
- Floor 3's board offers "Continue the night →", which glass-cuts to chapter 2.
- The lobby's Enter goes to chapter 1.
- From a detour, scrolling down joins the tour at chapter 1 (glass cut); scrolling up, or "Back to the tower", dives back out.

### 5.5 The Assistant: in the story, and plate 02 "Ask Clavis"
**Drawn from the app, wording verbatim.** The parts are:
- the orb (`clavis-orb.tsx`, a 65-line SVG);
- the search bar ("Search, or ask Clavis…");
- the row "Ask Clavis: “…”" and the box "Reply to Clavis…";
- the guide glow, spotlight, ring, hand and pill (`globals.css` "guide-*", `lib/guide/light.ts`);
- "Save this now?" with "Yes, save" and "Not now";
- the audit line "{name} · Front desk, through Clavis Assistant".

Every demo says **"Scripted demo · sample hotel"**.

**Chapter 3,** about 8 s, played once on arrival, with Replay:
1. The bar takes "towels for 307".
2. The row reads "Ask Clavis: “towels for 307”".
3. The reply streams in: "I can send housekeeping to **307** for towels." with **Do it for me** · **Show me**.
4. The hand presses Do it for me, and the amber glow rings the card.
5. The housekeeping request fills itself in.
6. "Save this now?" → **Yes, save**.
7. "Sent to housekeeping", then "Priya · Front desk, through Clavis Assistant".

Reduced motion shows the end state.

**Plate 02, "Ask Clavis"** (bone; kicker "Clavis Assistant · comes with the pilot"):
- **Three tabs, in the Try idiom:**
  - **Ask:** the three first-question chips stream scripted answers.
  - **Show me:** "How do I check a guest out?" lights a drawn stay panel step by step: glow, spotlight, ring, hand and the pill "SHOW ME · Step n of 3 · Stop". The visitor clicks the lit control or presses Next, as the real thing waits for the person.
  - **Do it for me:** "Report a leak in 1104" fills the maintenance form and stops at "Save this now?".
- **Trust row,** from the code:
  - "Acts only as you, at your hotel."
  - "Money, check-in and check-out: it shows you; you press."
  - "Nothing is saved until you say yes."
  - "Every look-up is in the audit log."
- **Book a Demo.**

### 5.6 The owner's brief (chapter 5): each surface shows only what it shows in the app
- **The owner's phone** (a drawn device over the dawn tower) shows their Today screen, all real phone pieces:
  - "Good morning, Meera" · "Grand Marina · Fri 14 Nov";
  - **Needs you:** "2 approvals waiting" ("Someone is held up until you answer.");
  - the tiles (Occupancy · Taken today · Arrivals today · Departures today);
  - "Last night closed at 2:00 am."
- **A desktop card beside it,** the web dashboard: "Good morning, Meera" and "118 of 160 rooms occupied right now · 74%". Then the Ask Clavis bar, where the chip "Who's arriving today?" streams "**31 arrivals** today. **4** have no room yet." (owners have had Ask Clavis since 6 Nov).
- **The sub-copy** says what the owner sees when they look. Never "sent to you", never "AI wrote this".

### 5.7 Scroll, input and timing: never stuck
- **Track.** A sticky `100dvh` stage in a track of `100vh + 5 × STEP`, with STEP about 40vh on desktop and 36vh on phones: **about 3 screens**. The plate keeps `pinned`.
- **State.** The stage is always either **resting at a place** or **running a time-driven move**.
  - Scroll picks a target chapter, with hysteresis: a boundary counts once crossed by 10% of STEP.
  - A new target during a move **hurries** it (the move's clock runs about 1.75× faster) and queues **only the latest** target, reached by its direct move or a cut.
  - A fling never plays every move.
- **No capture.** The stage never captures wheel or touch, and the page scrolls even mid-move. No `touch-action: none` and no overscroll containment in the stage.
- **Feedback while scrolling.** Within a chapter, local scroll progress drives only a slight push-in (scale about 1.00 → 1.03 on the media layer). It eases back before a dive leaves.
- **Clicks and keys.**
  - Floors, Enter, "Back to the tower" and "Continue the night" set the target and move the page to that chapter's rest point with `scrollToY` (lenis), timed to the move. A "navigating" flag keeps the chapters in between from firing.
  - While the stage covers the viewport, ←/→ and ↑/↓ step chapters.
  - "Skip the tour ↓" goes to 01.
- **Nothing to wait for.** The only image is the tower (eager, decoded before the first dive). Everything inside is drawn. No move ever waits on the network.
- **Reduced motion and no JS.** No pin and no moves: the chapters render as stacked sections (the tower still, then each card with its caption), as Services does below `md`. An sr-only list of the night stays for screen readers.
- **The intro.** The gesture that opens the intro must not move the page. After a wheel or touch opens it, stop lenis for 0.9 s (the fade); if the page still moved, return it to the top instantly.
- **lenis stays** (the site standard). The main thread is now nearly idle: no WebGL, no particle jobs.
- **Sound.** `sound.ts` (synthesised, off by default) moves with it: `whoosh` on dives, `chime`/`latch` at 304, `ping` at the request, `tick` at the close, `swell` at dawn.
- **Built for the owner's devices.**
  - Everything animated is `transform`/`opacity` on a few layers, with no animated filters.
  - The glass blur is static, and never sits over a moving layer on phones (use a pre-blurred image or a translucent fill there).
  - Hit targets are at least 44 px on phones.
  - The canvas-free stage keeps iPhone memory low.

## 6. Architecture (for the builder)
- **New folder `app/clavis/_components/marina/`:**
  - `places.ts`: chapters, floors and room states (one source for the panel, boards and totals), copy;
  - `MarinaStage.tsx`: plate, track, state machine, keys, skip link, sr-only list, static fallback;
  - `moves.ts`: time-driven dive, cut and dawn, using the Web Animations API on `transform`/`opacity`, with `playbackRate` to hurry;
  - `Tower.tsx`: the photo and the SVG overlay (windows, floor bands, marker, sign);
  - `TonightPanel.tsx`;
  - `cards/`: one per chapter, plus the floor board;
  - `assistant/`: orb, bar, conversation, guide visuals, shared by chapter 3, chapter 5 and plate 02.
- **The overlay's coordinates.** One SVG whose `viewBox` is the tower master's pixel space. Desktop uses `preserveAspectRatio="xMidYMid slice"` to match `object-fit: cover`. The phone still is a pre-cropped file whose `viewBox` is that crop rect in master coordinates, so one set of polygons serves both. The polygons are measured from the master (facade corners, floors × bays per face).
- **Plate 02:** `AskClavis.tsx`, next to `Try.tsx`.
- **Remove:**
  - `corridor/` (CorridorScene, CorridorStage, lobby, ink, textures, kit, story);
  - the corridor rules in `clavis.css`;
  - `public/apps/clavis/screens/tex/*`;
  - the unreferenced `inventory.png`.

  Keep `sound.ts` and `SoundToggle`, moved. three.js stays in the repo for the homepage hero.
- **Media.** `public/apps/clavis/marina/tower-{desktop,phone}.{avif,jpg}` (desktop about 400 KB AVIF; phone about 300 KB). The master and prompt go in `~/Developer/nixe/external/clavis/clavis-brand-assets/09-marina/`.
- **CLAUDE.md.**
  - Rewrite the "/clavis is a world" section for this set piece.
  - Correct the branch facts: `production` is the deploy branch, `main` is gone, and the WhatsApp concierge is on production.
  - Record the free-plan generation facts.

## 7. Assets

### 7.1 The tower
- Use the Image Auto draft as it is: no more generation.
- Crops:
  - desktop 2048×1152, from y ≈ 170, keeping the roof and the quay;
  - phone 1152×2048, centred on the tower.
- Encode as AVIF and JPEG.
- The roof emblem is covered by the sign overlay. Nothing else is retouched.

### 7.2 Real captures for plate 01 and the homepage (the owner takes them)
A shot list, on any demo hotel with fictional data. Ideally that hotel is renamed "Grand Marina", so the page reads as one hotel:
1. the dashboard, with the house, the day card, the search bar and the alert pill;
2. the housekeeping board;
3. F&B orders, with a served order;
4. compliance, **with nothing overdue**.

Rules: never the Guests screen, no real names anywhere, 1440×900 at 2×. These replace `dashboard.png`, `housekeeping.png`, `fnb-orders.png` and `compliance.png`, which are used by plate 01, Try's slider and the homepage card. The homepage card's lens drawing (`CardSchematic.tsx`) is measured from `dashboard.png`, so it is re-measured when that capture changes. **Until they arrive, the current files stay.**

## 8. Copy rules for this page
- The facts in §2.
- Labels: **"Illustrative hotel · photo generated · Clavis screens drawn from the app"** on the set piece; "Clavis Assistant · comes with the pilot" and "Scripted demo · sample hotel" on the Assistant demos.
- WhatsApp stays "next" where it appears.
- "2 am" is kept.
- Never: "AI writes", "sent to your phone", "instant", or a model's name.
- All figures on the set piece are illustrative and consistent with each other (§5.2).

## 9. Verification
The owner tests on their real devices later. Before that, use the runtime harness from this session (production build, Chrome for Testing `--headless=new --use-angle=metal`, real wheel and touch input), **plus Playwright WebKit** (a ~100 MB browser download) for Safari's engine, and the iOS Simulator if one is installed.

| Check | Pass |
|---|---|
| Stalls: input arriving while scrollY stands still (desktop wheel at three speeds; phone swipes; WebKit) | 0 windows over 300 ms |
| Rest state: stop at 40 random points in the track and wait 3 s | the stage is always at a place's rest state |
| Fling through the whole track | one hurried move plus at most one cut, then the right chapter |
| Frame pacing during scroll and moves, at 2× on M1 and with 4× CPU throttle | p99 ≤ 16.8 ms; throttled, no frame over 50 ms |
| Swipes on every element of the page (phone emulation) | the page moves under every finger, Try included |
| Weight | the set piece adds ≤ 600 KB on desktop and ≤ 450 KB on phones beyond JS/CSS; the page no longer loads three.js |
| Reduced motion and no JS | the stacked static version renders; nothing blank |
| `pnpm build` | zero errors |

## 10. Open: the owner's calls outside this build
1. **`/clavis/privacy` §4 ("The Clavis AI")** describes things that don't exist. Now that the page shows the Assistant, it needs rewriting to match Ask Clavis, Show me, Do it for me and Send to Clavis, including what goes to `clavis-ai` and its provider. It's legal copy and the owner's decision, possibly with a lawyer. **Recommended before this page goes live.**
2. **The captures in §7.2**, when the owner can take them.
3. **The real-device pass**, by the owner, before go-live.

## 11. Left to the builder
Exact step heights, durations and curves within §5; hotspot and window positions; card layouts; the look of the bloom and cuts; the phone bottom sheet's details; copy polish inside §2's facts.
