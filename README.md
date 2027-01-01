# Open year — a full-year calendar that offers options

A single-page calendar for a whole year (2027 by default, arrows change the year) plus a reminder
engine that never tells you what today's work is.

**Nothing comes pre-filled.** An empty year is a valid year.

## Files

| File | What it is |
|---|---|
| `index.html` | the page |
| `styles.css` | styling, responsive, printable |
| `app.js` | calendar maths, painting, reminders, `.ics` export |
| `test.js` | 21 node checks on the non-DOM logic (`node test.js`) |

No dependencies, no build step, no network calls, no analytics.

## Using it

- **Paint a day:** pick a thread (bottom tray on a phone, rail on desktop), then tap days.
  Pick *Rest day* to mark a day as off. An empty calendar stays empty — painting is optional.
- **Write on a day:** tap a day with no thread selected. Notes, a thread, a rest flag, or nothing.
- **Clear a day:** open it and press *Clear this day*.
- **Backup:** Data → *Export backup (.json)*. Data lives in `localStorage` on that one device;
  clearing site data wipes it, so export before you clear a browser.

## Phone-first layout

The base design is a phone screen; tablet and desktop are enhancements layered on top
(`min-width` breakpoints at 720px / 1024px / 1400px). Full audit and sources:
[MOBILE-FIRST-RESEARCH.md](MOBILE-FIRST-RESEARCH.md).

- **Bottom paint tray** (phone): a primary **Options** button pinned in the thumb zone,
  thread chips scrolling beside it. Pick a thread, tap days, **Done** when finished.
  On desktop the tray becomes the paint panel in the rail again.
- **Month strip**: Jan–Dec chips sticky under the top bar — tap to jump, and the chip
  for the month on screen stays highlighted. **Today** (top bar) jumps to today's month
  and pulses today's cell. Swipe left/right on a month to move month-to-month.
- **Bottom sheets**: the day editor and reminder card are full-width bottom sheets
  on a phone (floating cards on desktop), with safe-area padding for notch/home-indicator.
- **Thumb-sized targets**: everything tappable is ≥44px (primary actions 48px+),
  inputs are 16px type so iOS doesn't auto-zoom, day cells keep a 44px floor at 320px wide.

## Little things that feel good

Delight, without duties — nothing here counts, streaks, or percentages anything.

- **Drag-paint:** with a thread active, slide across days and they paint as you go.
  **Done** in the tray (or tapping the thread again) returns to scrolling.
- **Painting plays a note** — each thread has its own pitch in a pentatonic scale, so
  drag-painting a week is a little glissando. A burst of thread-coloured sparks and a
  springy pop land with every day. Sound and vibration are both toggleable
  (Reminders → *Feel*), and both respect `prefers-reduced-motion` where it counts.
- **Undo toast:** painting, clearing a day, importing a backup, or even *Delete every
  entry* can all be undone from the toast that floats above the tray.
- **Today card:** a quiet card at the top of the year — today's date, how today is
  marked (if it is), and one-tap *Open today* / *Give me options*. The month strip
  also starts with a **Today** chip.
- **Search:** the magnifier (or `/` on desktop) finds days by note text or thread name;
  tapping a result jumps there and pulses the cell. With nothing typed it lists your
  most recent marks.
- **Always one tiny option:** every reminder card is guaranteed to include something
  doable in ~15 minutes or less, whatever else is on it — so there is always a door
  sized to the energy you actually have.
- **Keyboard:** `/` search · `o` options · `.` today · `Esc` closes things.
- Weekend days carry a faint tint; picking an option plays two soft notes and a sparkle.

## Reminders — four modes, none of them a schedule

| Mode | Behaviour |
|---|---|
| **Off** | no reminders at all |
| **On open** | one card when the page loads, then silence |
| **Random daily** | once a day, at a **random minute inside a window you set**, on the weekdays you allow. No fixed time. |
| **Only when I ask** | nothing fires on its own; the *Give me options* button is the reminder |

The card always shows 2–4 concrete options drawn from different threads, with a size hint
(`~15 min`, `~1 h`). It never repeats the same trio twice in a row. Buttons:

- **Not today** — closes it. Nothing is recorded, nothing is owed.
- **Three more** — reshuffles, if none of them fit your mood.

There is no streak, no overdue list, no red badge, no percentage, no "days missed".

## The honest limitation

A web page can't wake you while it's closed. For reminders that arrive when the page is shut:

**Data → Download nudge pack (.ics)** writes *N* events at **random days and random times inside
your window**, each with a 15-minute duration and an alarm. Import the file into Google Calendar or
your phone's calendar and the operating system does the waking, at times that aren't a routine.

Each event's description carries three options drawn fresh, so the reminder itself is a menu,
not an order.

**Data → Export painted days (.ics)** turns the days you actually painted into all-day events.

## Running it locally

```bash
cd year-calendar
python3 -m http.server 8000
# open http://localhost:8000
```

Or open `index.html` directly — everything is relative and offline-capable.

## Tests

```bash
node test.js     # calendar grids, option picker, window maths, .ics validity
```

The `.ics` output is also verified against Python's `icalendar` parser: events, UIDs, DTSTAMPs,
all-day vs timed starts, alarms, and the 75-octet line limit.

## Not done, on purpose

Nothing was pushed to GitHub from this folder. Publishing it as a live page needs a decision
(Pages on one of the accounts), and it isn't required for it to work.
