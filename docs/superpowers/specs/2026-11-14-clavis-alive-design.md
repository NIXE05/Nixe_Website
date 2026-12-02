# /clavis: alive in every chapter

Status: built 2026-11-14 · branch `v2` (uncommitted) · follows `2026-11-13-clavis-choose-a-floor-design.md` §0.1

## 1. Intent

The owner, on the walk as built: "can we have that live element throughout the scroll without hurting the server?"

"That live element" is the hub's forecourt: a taxi pulls in, a car passes, guests walk in and out, the trees move, room lights go off and on (`model/Life.tsx`). It ran only while the hub was at rest. The moment the visitor scrolled it froze; the four places inside were still pictures; the dawn tower at the end was a still too. The owner wants the hotel to stay alive all the way down.

"Without hurting the server": nothing on /clavis runs on a server. The page is static files, and all motion is drawn by the visitor's device. So the only cost that reaches the host is bytes sent, and those are counted in §6.

## 2. Goals, non-goals, anti-goals

**Goals**
- Something moves in every chapter at rest: the hub (already), the front desk, the room, the corridor, the back office, the dawn tower.
- The forecourt does not freeze the instant a scroll starts.
- It costs nothing on the main thread per frame, and makes no move less smooth (the owner's standing rule: "it should not get stuck at the middle"; CLAUDE.md "The never-stuck rules").
- Everything that moves can be paused (WCAG 2.2.2), and none of it runs under reduced motion (the page is static there already).

**Non-goals**
- Live weather or location (declined 2026-11-14).
- Life in the clips: the moves between places stay as filmed.
- Life on the floor boards (`floor:N`).

**Anti-goals** (would make it a failure even if it works)
- Anything that reads as cheap: a figure gliding without walking, a sprite sharper or flatter than the picture it stands in, a light that blinks like a banner ad.
- Showing Clavis doing something it does not do (CLAUDE.md "Rules the owner set": no lock integration, nothing changing because a key card was used, Assistant "comes with the pilot", WhatsApp "next").
- A dropped frame at the start or end of a move.

## 3. Approaches

| | What | Why not / why |
|---|---|---|
| A | A looping clip per place instead of its still | About 1 MB a place, and 720p film is soft where a 2560 px still is crisp. |
| B | Draw the rooms live in WebGL | The page dropped three.js for smoothness on phones. |
| C | Cut-outs and a matte over the still, as the hub's forecourt | A figure indoors is lit differently at every step and passes behind things; cut-outs cannot show a door opening or a screen changing. Planned first, dropped for D. |
| **D** | **Region film: a small video of only the part of the picture that moves, rendered through the still's own camera** | Everything in it is real light (the walk, the door's light on the walls, what stands in front), it is the still itself wherever nothing moves, and it is small. Chosen. |

The city beyond the room's window needs no film: a few dots whose opacity the compositor fades.

## 4. The design

### 4.1 A place's film (`model/live.ts`, `tools/clavis-model`)

- **What it is.** For a place and a framing, the renderer draws the place's still again with some of its solids moved, frame by frame, and keeps only the rectangle those solids fall in (`liveRect`: their boxes projected through the still's camera, a margin round them, on even pixels). The result is an H.264 file a few hundred pixels across.
- **Why it lies in the still with no seam.** A frame is drawn exactly as the still is: the same 384 samples, the same seeded noise, at the still's size. Wherever nothing has moved it is the still to the bit (`--check` draws the still again on its own, whole, and reports 0/255 for each film's first frame). At its edges it is blended back into the still's own pixels over `liveEdge` pixels before encoding. And on the page the walk's frame is laid out in the still's own pixels and scaled by one transform, so the film sits on whole pixels of the still at any window size (§4.3).
- **What moves is tagged in the scene.** In `scene.ts` the solids a film moves are written by a function of time (`deskLife`, `requestLife`, `closeLife`) and tagged `live:<place>`. Every other picture calls it at 0, where it writes the very solids the stills were drawn from (checked: re-rendered from the changed scene, the seven stills came out byte-identical). A film's spec is the still's, less that place's `live` solids; those are given back frame by frame.
- **A moved solid carries a transform** (`xf`, the rows of [R | t], applied before `rot`). A figure has a stance: lean, sway, nod, each arm and leg, and rise. At rest nothing carries one.
- **Quick looks.** `--film-samples=96` draws each frame from fewer samples and adds the difference to the still. It is four times as quick and good for judging motion, but what moves must not hide anything bright and far out of focus (the two are drawn from different samples there, and it shows through as dots). Final films use all 384.

### 4.2 What moves, place by place

| Place | Moves | How |
|---|---|---|
| Hub (night, dusk, day, dawn) | As before. **New:** it keeps moving through the zoom in, and is under way again before the zoom out shows it. | `Life live` follows where the move is heading, not only where the stage rests. |
| 00:40 Front desk | The scanner's light runs the passport's length; the receptionist looks down at it, then turns to her keys; the guest waits, shifting from foot to foot. 8 s, then a rest of 1.5 to 5 s. | Film (`live-desk`). |
| 00:42 The room | Lights of the city come on and go off beyond the window; an aircraft's light crosses high up, out of sight behind the post between the panes. Nobody: the room is the guest's. | Eleven dots and one moving dot, pinned with `project()`; opacity and transform only. No bytes. |
| 00:57 The corridor | At the far end the last door on the lit side opens (its room's light on the walls), a guest in a robe comes out, stands a while at the window over the city, and goes back in. 12 s, then a rest of 9 to 16 s. The request's own mark calls (a ring from its dot). | Film (`live-request`); the ring is CSS. |
| 02:00 Back office | On the screen the night's figures clear and post again one row at a time; the clock's colon keeps the seconds. 10 s, round and round. | Film (`live-close`). |
| 06:30 Morning | The forecourt at dawn: the taxi, the car, the guests, the trees. | `Life sky="dawn"` in the dawn layer, built when the camera reaches the back office. |

Truth: the scanner is the hotel's own; the guest in the corridor is nobody in the story (not 307, not housekeeping answering the request, which would claim a delivery the page does not show); the office screen is illustrative rows, as the still's is; nothing here shows Clavis and a lock.

### 4.3 The page (`model/Alive.tsx`, `MarinaStage.tsx`, `stage.css`)

- **Layers of the walk's frame**, bottom to top: the stills, the clips, **the life layer**; the marks stand over the same box, outside it. The life layer holds one `<video>` (the current place's film, placed at `liveRect`) and the city's dots.
- **One grid.** The frame is `2560 × 1440` CSS pixels (`1080 × 1920` upright), scaled onto the stage by one transform. Laid out by percentages of a stage-sized box the film was half a device pixel off the still, and every edge in it jumped as it came up.
- **Start.** 0.9 s after the camera lands the layer comes up (the room's lights with it). 1.5 s after, the place's film is fetched, whole, and played from memory; it is shown once it is really playing, and its first frame is the still, so nothing is seen to change. A visitor passing through is not sent it.
- **Stop.** The moment a move starts the layer is let go: it fades over 180 ms across the clip's first frames, which begin on that same still, and the video is hidden with it.
- **Outside.** The forecourt runs whenever the model outside is, or is about to be, on screen (`heading`), and rests once the stage is scrolled off the screen. The dawn's forecourt is built with the rest at load; its pictures are asked for when the camera reaches the back office.
- **Never in the way.** A film that has not arrived, that the browser will not play (Low Power Mode, `saveData`), or that the card would hide (the corridor's, on a phone) is simply not there.
- **Pause.** One control, in every view (beside Sound on the hub, beside "Back to the tower" inside, with the asks at the morning), holds the forecourt, the lights, the films and the dots.

### 4.4 Found on the way (and what was done)

- **Quick films had dots on them.** Drawn from 96 samples and added to the still as a difference, a film showed the city's lights through the guest's back: the still and the difference had drawn those lights from different samples. Final films are drawn whole, from all 384.
- **The film was half a pixel off.** See "One grid" above.
- **The forecourt's cut-outs were two 4-megapixel sheets a time of day.** Decoding the dawn's in the middle of the night held the main thread (97 ms a sheet in WebKit; 80 to 100 ms in Chromium with the processor slowed four times). They are now two small pictures of their pieces side by side (`lifeAtlas`), 10 to 16 KB each.
- **An independent review** (one reader, no shared context) found four defects, all fixed: the last place's film showing faintly over the next place; the pause not holding the request's ring; the dawn forecourt mounting in the middle of a move; the forecourt left running after the stage was scrolled away, and frozen on the way from the morning into a floor.

## 5. Constraints carried from CLAUDE.md

- Hidden is opacity 0.001, never 0. No filters, masks or blend modes on anything that moves. Never a CSS custom property set on the stage while it is live.
- A move never waits on the network: life that has not arrived simply is not there.
- The walk's clip player owns only `video.mr-clip`; the film's `<video>` is not one of them.
- Uncommitted tree on `v2`; git worktrees branch from `main` and would not contain this work.

## 6. What it costs

- **The server:** nothing runs on it. Bytes only.
- **Bytes:** the three films are 208 KB on a desktop (desk 83, corridor 95, back office 30) and 77 KB on a phone (desk 52, back office 25; the corridor's is hidden by the card there and not asked for). A visitor who rests under 1.5 s at a place is not sent its film. The dawn forecourt is 27 KB more; the hub's cut-outs got 18 KB lighter.
- **Frames:** see CLAUDE.md, "/clavis", "Verifying it".
- **Render time:** about 65 minutes for the six films, once, on the machine that builds them.
