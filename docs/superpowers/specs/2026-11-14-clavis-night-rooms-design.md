# /clavis: the 3D night goes into the rooms

Status: approved by the user's choices, 2026-11-14 · branch `v2` (uncommitted) · follows the revert to the 3D night (CLAUDE.md, "/clavis opens on the 3D night")

## 1. Intent

The user, after the luxury pass: "can we have like the best of both worlds, can you go through the rooms in here too? how can we elevate and give the wow factor?"

"Both worlds" are the 3D night the boss approved (`app/clavis/_components/corridor/`) and the white model's walk, which went into the rooms (parked in `marina/`). The night today only passes the rooms' doors.

The user chose, of the options offered:

- **Rooms:** inside 304, inside 302, and the back office at 2 am, with two more stops.
- **Opening:** the tower first. The hotel's lit tower at night from outside; choose a floor and the camera flies into its corridor. It is built in the 3D night's own look, not the white model's.
- **Wow:** welcome lights in 304, a film look, night to dawn, and people in the hotel.

## 2. Rules carried over

- The never-stuck rules: the scroll only chooses a stop; the camera glides there on its own clock (`STOPS`, `GLIDE_W`); nothing is scrubbed.
- What Clavis does today, and only that. The welcome lights are the hotel's own room controls (a key card in the slot), never Clavis. Nothing on a Clavis screen updates by itself (the rooms grid and housekeeping board need a reload; the kitchen screen polls every 5 s). Clavis Assistant "comes with the pilot". WhatsApp is "next". The night audit is at 2 am. Never show Clavis and a lock.
- The look: gold and deep black (the luxury pass). On phones (`lite`) nothing moves by itself, to save the battery.
- Smoothness is measured after each phase (headless Chromium, `verify/pace.js`): no frame over 16.8 ms through the night, as now.

## 3. The night, with the rooms

| Stop | Place | What happens |
|---|---|---|
| title | lobby | as now |
| 00:40 | front desk | as now |
| 00:42 | 304's door, then **inside 304** | the key card, the door opens; the camera follows the guest's way in; the entry light, then the bedside lamps, then the floor lamp come on, and the curtains part on the city (the welcome lights) |
| 00:50 | corridor | the housekeeping board (as now) |
| 00:57 | 307 | Clavis Assistant files the towels (as now) |
| 01:00 | **inside 302** | room service wheeled in; the kitchen screen; "charge it to the room" |
| 02:00 | **the back office** | the audit on its screen, 02:00 on the wall, nobody there; through its window the city goes from night to dawn |
| 06:30 | lobby | the gold wordmark, then the owner's brief (as now) |

The progress timeline grows past 1: the beats after the door move later by the new beats' length, and `END = BEATS.close[1]` replaces the literal 1.

## 4. Phases (each one previewable)

1. **Inside 304 with the welcome lights.** A furnished room behind 304's door: a walnut headboard, a bed, lamps, a desk and TV, an armchair, the guest's case on the rack, and a floor-to-ceiling window on the city with curtains. The welcome sequence plays on its own clock when the camera arrives. The pool of lights follows the camera into the room.
2. **Inside 302 and the back office.** Room service in 302; the audit in a back office off the lobby, with the window's night to dawn. The dawn move then leaves the office for the lobby.
3. **People and the film look.** A guest walks the corridor, and housekeeping's trolley moves between doors, as simple figures moving by themselves (desktop). Soft depth of field and gentle lens streaks on bright lamps (desktop only).
4. **The tower first.** The hotel at night from outside, its windows lit by occupancy. Choose a floor (the night then happens on it, with plaques and captions renumbered) and the camera flies down and in through the lobby doors.

## 5. Left to the builder

Furniture proportions, materials and the exact camera paths; how the room's lights join the light pool; the layout on phones (words at the top, as now).

## 6. Progress

- **Phase 1, done (2026-11-14).** `corridor/room.ts` builds 304, a furnished room behind its door. `story.ts` has the `room` beat and `END` (1.08), and ten `STOPS`; the track is 100vh + 9 × 42vh. The camera steps in through the middle of the doorway (`STEP_IN`), rests in the corner by the door (`ROOM`), and leaves turning down the corridor (`EXIT`, `LEAVE`). The welcome plays on its own clock (`welcomeAt`): the entry light, the bedside lamps, the floor lamp, then the curtains. The light pool moves into the room while the camera is in it (`guest.holds`). The door stays open until the camera is out. Headless Chromium: no frame over 16.8 ms.
- **Phase 2, done (2026-11-14).**
  - `story.ts`: the night after the request is service (inside 302), then down through light to the audit in the back office, then dawn, then close. A stop for first light (0.93) makes eleven `STOPS`, and the track is 100vh + 10 × 42vh.
  - **302** is 304's room mirrored, as the room next door is: the bed on the right, under the kitchen's screen, and the tray by the window on the left, under the caption. Its door hangs on its far side and swings away from the camera.
  - **The back office** (`corridor/office.ts`) has a desk with the audit's screen, an empty chair, a credenza and a wall clock. Its window goes from night to dawn on its own clock (3.2 s) while the clock runs from 02:00 to 06:10. The camera then turns to its door and goes out round the fins to the desk.
  - **Fixed along the way:**
    - The camera used to pass through 304's open door, going in and coming out. The door now swings wide behind it.
    - The light pool used to jump when the camera crossed a room's threshold. It now hands over one light at a time.
  - Headless Chromium, stop by stop through all eleven, on a desktop and a phone: no frame over 16.8 ms.
- **The pace, between phases 2 and 3 (2026-11-14).** The user: "why is it so fast I am not able to see anything use the best best practices and make it smooth".
  - Each move had been a 2 s spring whatever it crossed: up to 60 m/s and 1,600°/s.
  - A workflow ran three independent designs and a judge, which settled the model. It is described in CLAUDE.md under "It moves at a pace the eye can follow".
  - In short: a timeline per frame shape, kept within speed, turn and acceleration limits; a smooth path through the keys; square through the doors; 1.5× on a second request; light for a fling.
  - That made a 68 s night with moves of 6 to 11 s. The user: "Feels too slow ... it's cinematic but its like too late to touch".
  - Retuned to about twice as quick: a 35 s night, moves of 3.4 to 6 s, the camera setting off within about half a second, turns of 90°/s at most and accelerations of 6.6 m/s² at most. The beats where the camera is still stay at 14 s a unit of p so they stay readable.
  - Leaving the office at first light now goes through light (`SUNRISE`) rather than through its door.
- **The storyline, between phases 2 and 3 (2026-11-15).** The owner sent a copy brief (a headline per desk, then "Co-developed with AHG" at the very end). The user's calls: every claim true, with the room QR code as "next"; 304 shows housekeeping's work; the night carries the headlines and 01 What it runs the full copy.
  - The table above changes in its words only: inside 304 is now "Ready before they arrived.", housekeeping's record of the room (cleaned, checklist ticked, inspected and marked ready on the floor app, then checked in at the desk), in place of "The room is theirs."; 307 asks on WhatsApp; 302 orders on WhatsApp and the charge goes on the folio by itself.
  - The welcome lights, the camera and the stops are unchanged.
