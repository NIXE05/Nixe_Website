# /clavis 01 What it runs: each screen alive in place (2026-11-15)

## Intent

The user, on 01 What it runs: "this part of the website feel pretty boring can you elevate the smoothness? ... I need that amazing wow factor". Today it is four rows of copy beside a static screenshot, each fading up 24 px.

## Their calls

- **Each screen alive in place**, not a sticky app tour and not a second pin. The four rows stay, alternating sides.
- **Pointer and camera.** A pointer does the work on the real screen while the camera moves in, and a short gold note names the result.

## The design

- **The screen rises flat.** As a row scrolls in, its screen comes up out of a tilt (rotateX about 20° to 0°, scrubbed by the scroll), and a glare crosses the glass as it settles.
- **Then its moment plays once**, on its own clock, about 6 to 8 s, like a screen recording.
  - The camera pushes into the part that matters, a pointer acts, and the result shows on the real screen.
  - The gold note rises, then the camera eases back out to the whole screen.
  - "Skip" stops it at its end (WCAG 2.2.2) and "Replay" plays it again.
- **Pointing at a tick** moves the camera to that part of the screen, with a gold outline round it.
- The moments (room numbers come from the captures of Clavis Test Hotel):
  1. **Front desk.** 2002 is the one room ready. The pointer clicks it, a check-in panel opens, and the specimen passport is scanned. The form types itself (`FORM_FIELDS`), Form C is filled, and the pointer presses Check in. 2002 turns occupied, and the legend reads Ready 0 and Occupied 3.
  2. **Housekeeping.** The floor app on a phone marks 2010 clean. The pointer presses the board's own reload, and the chips read Cleaning 0 and Clean 1. The board needs a reload, so it never changes by itself.
  3. **Room service.** On a phone, WhatsApp opens the menu, Veg fried rice is added and the order placed. A ticket for Room 2002 lands first on the kitchen screen, which polls, so arriving by itself is true. The count reads 31.
  4. **Accounts.** The pointer opens Room service sales. 2002's line is there with its CGST and SGST, posted to the folio.
- **Truth.**
  - The check-in makes the room occupied, never a key card.
  - Every name is invented or the specimen's.
  - The drawn parts are labelled under each screen.

## How it stays smooth

- **Each screen is a canvas** holding a bitmap decoded off the main thread (`bitmaprenderer`). The camera only scales a texture, so there is no decode mid-zoom (CLAUDE.md: an `<img>` is decoded again at each new scale). Its tiles and cards are cropped from the same bitmap.
- **Only transform and opacity move.** No filters, blend modes or backdrop blur.
- **Canvases are let go** when their row is far off screen.
- **Nothing holds the page.** The scroll only scrubs the tilt, and each moment runs on its own clock.
- **Reduced motion** shows the plain screen, as before.

## Files

- `app/clavis/_components/desks/`:
  - `camera.ts` (+ test): framing maths.
  - `DeskScreen.tsx`: the stage.
  - `scenes.tsx`: the four moments.
  - `desks.css`.
- `Plates.tsx` `ModuleRow` uses `DeskScreen`, and the ticks steer it.

## As built (2026-11-15)

- Built as designed. The CLAUDE.md entry ("Each screen is alive in place") has the details and the measurements.
- **Changed in the building:**
  - A moment starts only when its screen is across the window's middle and the page has rested for 200 ms. At half in view, the next row's moment started with this one, and in WebKit a moment's first frame cost a missed frame mid-scroll.
  - Changed numbers are drawn into canvases at the capture's resolution, not set as page text, which sat up to 3 px off its line once zoomed.
  - In WebKit the capture stays an `<img>` in its own layer, because `createImageBitmap` decodes on the main thread there. Its crops come from a plain `<img>` of the same file, never from the srcset one.
  - A tick responds only to a pointer that moves.
