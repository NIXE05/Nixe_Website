# /clavis 01 What it runs: you do it, and the AI first (2026-11-15)

## Intent

The screens of 01 What it runs had just been made to play their moments by themselves (`2026-11-15-clavis-desks-alive-design.md`). The user, on seeing it: "this scroll looks like a video it has to feel... when people move with cursor ... give me that wow factor in this section... and that AI feature should be the first one". Two asks:

- The section should answer the visitor's hand, not play to them.
- Clavis Assistant should lead.

## Approaches offered, and their picks

**How the section answers the cursor:**

- **You do it** (picked). Nothing plays by itself. What to press next glows on the real screen with a label, each click does that step and the camera follows it, the screen leans toward the cursor and a light follows it. Taps on a phone.
- The cursor as a playhead. Moving across a screen plays its moment forward, and moving back rewinds it.
- It follows you. The screen leans and lights under the cursor, but the steps still play by themselves.

**Where the AI comes first:**

- **The first row of 01** (picked). Clavis Assistant on the real dashboard, asked in its own search bar. The Ask Clavis plate folds into it, so the page is a plate shorter.
- The Ask Clavis plate moved above What it runs, unchanged.
- A short Assistant row first, with the plate kept below it.

## The design

- **Steps, not a clock.**
  - A screen waits on a step.
  - What to press glows amber, and the site's cursor names it.
  - The press does the step: the app answers in a few beats (the camera, a phase), then the next target glows.
  - The line on the screen says what to press, and names the result in gold at the end. "Start again" resets it.
- **The four desks keep their stories**, each now worked by the visitor:
  - 2002 checked in.
  - 2010 marked clean, then the board reloaded.
  - 2002's WhatsApp order placed, landing on the kitchen screen.
  - Room service sales opened.
- **The Assistant's row** is drawn in the app's own words from `develop`. Its three chips are Ask, Show me and Do it for me:
  - Ask answers in the panel.
  - Show me lights each control of a check-out for the visitor to press.
  - Do it for me fills the towels request, then asks "Save this now?".
  - It is labelled "comes with the pilot" in its row and its caption.
- **Truth:**
  - Nothing on a Clavis screen changes by itself, except the kitchen screen, which polls.
  - A question's answer lights nothing.
  - Money and check-out are shown, never done for the visitor.
  - Nothing is saved without "Yes, save".

## Left to the builder (decided in the building)

- **The lean became a shadow.** Rotated even 2°, Chromium redrew the capture at a lower resolution and its text went soft. So the screen stays flat: its shadow moves away from the mouse and a light follows the mouse.
- **The next target waits until it has stopped moving.** It glows once the camera is 70% through its move, and 0.6 s after a phase change.
- **The phone gets readable buttons** under each screen, for the same presses.
- **The line on a phone sits out of the page's flow**, so a change of its words lays out only itself.
- **No "₹" in a label.** The first time WebKit draws one in a font that lacks it, finding a fallback font costs 80 to 150 ms.
- **After a guide, the camera draws back to the whole screen**, so the bar to ask again can be pressed.

## As built

See CLAUDE.md, "Each screen is the visitor's to work", for the code, the measurements and what keeps it smooth. The Ask Clavis plate (`AskClavis.tsx`, `ask.css`) is parked, not deleted.
