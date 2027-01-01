# Phone-first research — Open Year layout & features audit

What was wrong on a phone, what the evidence says, and what changed.
The product itself did not change: no streaks, no overdue, nothing owed,
data only on this device, no build step, no dependencies.

## Audit of the desktop-first layout (before)

|#|Problem on a phone|Why it happens|
|---|---|---|
|1|Paint threads and Reminders are below the whole year|The 320px rail stacked *under* 12 month cards on mobile (`order: 2`), so the two main controls sat after a very long scroll|
|2|Primary action ("Give me options") is at the top|Top corners are the hardest one-handed thumb zone; primary actions belong low on the screen|
|3|Touch targets under 44px|Year arrows had 3px padding; weekday, mode and thread buttons were 28–36px tall. Apple wants ≥44pt, Material ≥48dp|
|4|iOS zooms into fields on focus|Inputs were 15px; Safari auto-zooms below 16px and breaks the layout|
|5|No way to jump around|Finding a month meant scrolling 12 stacked cards. No Today, no month index|
|6|Day editor is a floating desktop card|Bottom-right card, not a bottom sheet; small textarea, small close button, no safe-area padding|
|7|Notch/home-indicator collisions|No `viewport-fit=cover`, no `env(safe-area-inset-*)` anywhere|
|8|Hover-only affordances|`:hover` states stick on touch; nothing replaced them|

## Principles applied (sources)

- **44–48px targets, spaced, primary actions low.** "Make tappable areas at
  least 44×44 pt on iOS and 48×48 dp on Android… put frequent and primary
  actions in the lower part of the screen where the thumb reaches easily."
  <https://innovialabs.uz/en/blog/touch-target-size-and-thumb-zone>
- **Bottom navigation / bottom sheets beat top chrome for frequent actions**,
  and information (not taps) belongs at the top.
  <https://add-to-calendar-pro.com/articles/share-calendar-events-accessible-design-453d9ce2>
- **Safe areas are fixed hardware sizes — read them, don't hard-code them:**
  `viewport-fit=cover` + `env(safe-area-inset-top/right/bottom/left)`,
  backgrounds bleed to the edge, content stays inside.
  <https://gridmakerpro.com/blog/mobile-safe-areas-are-not-a-percentage/>
- **16px inputs, no disabling zoom.** "`never go below 16px on inputs` —
  Safari on iOS automatically zooms into a form field when the font size
  is below 16px."
  <https://www.web-developpeur.com/en/blog/mobile-css-best-practices>
- **Swipe between months is the expected touch gesture, with buttons kept
  alongside it.** "On a phone, the calendar's month view moves between
  months only with its Previous and Next buttons… A swipe is the expected
  gesture on a touch screen" — and the implementation keeps chevrons in step.
  <https://github.com/workspace-sh/table-file-format/issues/852>
  Material's picker likewise: "To navigate across months, swipe horizontally."
  <https://m2.material.io/components/date-pickers>
- **Gestures are shortcuts, never the only path.** Every swipe here has a
  visible button equivalent (month strip, Today, year arrows).

## What changed

### Phone (< 1024px) — the base design now

- **Bottom paint tray (thumb zone).** The paint panel becomes a fixed tray:
  a primary **Options** pill pinned left, thread chips scrolling right.
  Picking a thread never requires scrolling away from the calendar, and
  tapping days works with the tray always in reach. A hint row with an
  explicit **Done** button appears while painting.
- **Sticky month strip.** Jan–Dec chips (44px, scroll-snap) under the slim
  top bar. Tap to jump to a month; an `IntersectionObserver` highlights the
  month currently on screen. A trailing "Reminders ↓" chip jumps to settings.
- **Today button** (top bar): switches year if needed, scrolls to today's
  month and pulses today's cell.
- **Swipe months:** swipe left/right on a month card for next/previous
  month (wraps across years). Tap-to-paint is unaffected (threshold 72px,
  horizontal-dominant).
- **True bottom sheets** for the day editor and the reminder card:
  full-width, top-rounded, drag handle, `88dvh` max height, safe-area
  padding, 52px action buttons, 16px textarea.
- **48px everything that matters:** year arrows 44×44, mode buttons 52px,
  weekday toggles 48px with full Mon/Tue/Wed labels, selects/time inputs
  48px at 16px type, day cells hold a 44px floor even at 320px wide.
- **Safe areas:** `viewport-fit=cover`, top bar/tray/sheets/footer pad by
  the insets, `scroll-padding-top` + `scroll-margin-top` so month jumps
  land below the sticky chrome instead of under it.
- **Small touches:** short haptic tick (`navigator.vibrate`, guarded) when
  painting a day, Escape closes sheet/card/drawer, hover styles gated
  behind `@media (hover: hover)`.

### Tablet (≥ 720px) and desktop (≥ 1024px) — enhancements on top

- ≥720px: months go 2 columns.
- ≥1024px: the original rail returns (paint panel back in the rail, thread
  counts visible again), the top-bar "Give me options" returns, sheets
  become floating cards again, year goes 3 columns ≥1400px. Print CSS is
  unchanged in intent: A4 year view, all chrome hidden.
- The design is written mobile-first in CSS (base = phone, `min-width`
  overrides upward) instead of the old desktop-first `max-width` cascade.

### Preserved exactly

- Same `localStorage` key (`openYear.v1`) and data shape — existing backups
  import unchanged. Same pure logic: `node test.js` still passes 18/18.
- Same files, no dependencies, no build, works from `file://` and offline.
  The honest limitation stands: a closed page can't wake you — the nudge
  pack (.ics) is still the way reminders reach a shut phone.

## Check on your phone / devtools

Resize through 320 / 360 / 390 / 430 / 768 / 1024 / 1280px and confirm:
no horizontal scroll; tray, sheets and top bar clear the notch and home
indicator; every button is a comfortable thumb target; month chips track
scrolling; Today lands on today's month with the pulsing ring.
