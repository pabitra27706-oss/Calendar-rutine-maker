/* Plain-node checks for the parts of app.js that have no DOM.
   Run: node test.js   */

const assert = require("assert");
const api = require("./app.js");

let passed = 0;
function check(name, fn) {
  try {
    fn();
    passed++;
    console.log("ok   " + name);
  } catch (err) {
    console.log("FAIL " + name + "\n     " + err.message);
    process.exitCode = 1;
  }
}

/* ---- calendar maths ---- */

check("2027 is not a leap year, so February has 28 days", () => {
  assert.strictEqual(api.daysInMonth(2027, 1), 28);
  assert.strictEqual(api.daysInMonth(2028, 1), 29);
});

check("1 January 2027 is a Friday, and the grid is Monday-first", () => {
  const first = new Date(2027, 0, 1).getDay();
  assert.strictEqual(first, 5, "expected Friday (5)");
  const weeks = api.monthGrid(2027, 0);
  assert.strictEqual(weeks[0][4], 1, "the 1st must sit in the Friday column");
  assert.strictEqual(weeks[0][0], null);
  assert.strictEqual(weeks[0][3], null);
});

check("every month grid holds all its days exactly once", () => {
  for (let m = 0; m < 12; m++) {
    const total = api.daysInMonth(2027, m);
    const flat = api.monthGrid(2027, m).flat().filter((n) => n !== null);
    assert.strictEqual(flat.length, total, "month " + (m + 1) + " lost or gained a day");
    assert.deepStrictEqual(flat, Array.from({ length: total }, (_, i) => i + 1));
  }
});

check("grid rows are always seven wide", () => {
  for (let m = 0; m < 12; m++) {
    api.monthGrid(2027, m).forEach((w) => assert.strictEqual(w.length, 7));
  }
});

check("date keys round-trip", () => {
  const d = new Date(2027, 2, 4);
  assert.strictEqual(api.formatKey(d), "2027-03-04");
  assert.strictEqual(api.formatKey(api.keyToDate("2027-03-04")), "2027-03-04");
  assert.ok(api.prettyDate("2027-03-04").startsWith("Thursday"));
});

/* ---- option picker ---- */

check("options are distinct threads", () => {
  for (let i = 0; i < 200; i++) {
    const picked = api.pickOptions(api.THREADS, 3, [], Math.random);
    assert.strictEqual(picked.length, 3);
    const ids = new Set(picked.map((p) => p.id));
    assert.strictEqual(ids.size, 3, "duplicate thread in one card");
  }
});

check("the picker avoids repeating the exact same trio", () => {
  let repeats = 0;
  for (let i = 0; i < 200; i++) {
    const last = ["jelet", "codec", "repo4"];
    const picked = api.pickOptions(api.THREADS, 3, last, Math.random);
    const ids = picked.map((p) => p.id);
    if (ids.every((id) => last.includes(id))) repeats++;
  }
  assert.strictEqual(repeats, 0, "repeated the previous set " + repeats + " times");
});

check("asking for more options than threads stays sane", () => {
  const picked = api.pickOptions(api.THREADS, 99, [], Math.random);
  assert.strictEqual(picked.length, api.THREADS.length);
});

/* ---- window maths ---- */

check("random minute always lands inside the window", () => {
  const start = "17:30", end = "21:30";
  for (let i = 0; i < 500; i++) {
    const m = api.randomTimeInWindow(start, end, Math.random);
    assert.ok(m >= api.hhmmToMinutes(start), "fired too early: " + api.minutesToHHMM(m));
    assert.ok(m < api.hhmmToMinutes(end), "fired too late: " + api.minutesToHHMM(m));
  }
});

check("a backwards window still produces a time after the start", () => {
  const m = api.randomTimeInWindow("22:00", "07:00", () => 0);
  assert.strictEqual(m, api.hhmmToMinutes("22:00"));
});

/* ---- .ics ---- */

function eventCount(ics) {
  return (ics.match(/BEGIN:VEVENT/g) || []).length;
}

check("no painted days means no file at all", () => {
  assert.strictEqual(api.buildDayICS({ days: {} }), null);
});

check("painted days export as all-day events with thread names", () => {
  const state = {
    days: {
      "2027-03-04": { thread: "jelet", note: "Paper-I section", rest: false },
      "2027-03-09": { thread: "", note: "", rest: true }
    }
  };
  const ics = api.buildDayICS(state, new Date(2027, 0, 1, 10, 0));
  assert.strictEqual(eventCount(ics), 2);
  assert.ok(ics.includes("DTSTART;VALUE=DATE:20270304"));
  assert.ok(ics.includes("DTEND;VALUE=DATE:20270305"), "all-day event must end the next day");
  assert.ok(ics.includes("SUMMARY:JELET"));
  assert.ok(ics.includes("SUMMARY:Free"));
  assert.ok(ics.trimEnd().endsWith("END:VCALENDAR"));
  assert.strictEqual(ics.split("\r\nEND:VEVENT").length - 1, 2);
});

check("a note with commas and semicolons is escaped, not broken", () => {
  const ics = api.buildDayICS({ days: { "2027-05-01": { note: "read, write; repeat" } } });
  assert.ok(ics.includes("\\,"), "comma not escaped");
  assert.ok(ics.includes("\\;"), "semicolon not escaped");
});

check("the nudge pack has the requested number of events and an alarm each", () => {
  const ics = api.buildNudgeICS({ count: 8, windowStart: "17:30", windowEnd: "21:30", days: 30 },
    new Date(2027, 0, 1, 9, 0));
  assert.strictEqual(eventCount(ics), 8);
  assert.strictEqual((ics.match(/BEGIN:VALARM/g) || []).length, 8);
  assert.ok(ics.includes("SUMMARY:Pick something\\, or nothing"), "summary missing or comma unescaped");
  assert.ok(ics.includes("TRIGGER:PT0M"));
});

check("nudge times respect the window on every generated event", () => {
  for (let run = 0; run < 40; run++) {
    const ics = api.buildNudgeICS({ count: 6, windowStart: "18:00", windowEnd: "20:00", days: 20 },
      new Date(2027, 0, 1, 9, 0));
    const starts = [...ics.matchAll(/DTSTART:(\d{8})T(\d{2})(\d{2})00/g)];
    assert.ok(starts.length === 6, "expected 6 starts, saw " + starts.length);
    starts.forEach((m) => {
      const mins = parseInt(m[2], 10) * 60 + parseInt(m[3], 10);
      assert.ok(mins >= 18 * 60 && mins < 20 * 60, "outside the window: " + m[2] + ":" + m[3]);
    });
  }
});

check("lines stay inside the 75-octet iCalendar limit once folded", () => {
  const long = "x".repeat(400);
  const ics = api.buildNudgeICS({ count: 2 }, new Date(2027, 0, 1));
  const withLong = api.buildDayICS({ days: { "2027-06-01": { note: long } } });
  [ics, withLong].forEach((text) => {
    text.split("\r\n").forEach((line) => {
      assert.ok(Buffer.byteLength(line, "utf8") <= 75, "line over 75 octets: " + line.slice(0, 40));
    });
  });
});

check("every UID is unique across a nudge pack", () => {
  const ics = api.buildNudgeICS({ count: 20, days: 14 }, new Date(2027, 0, 1));
  const uids = [...ics.matchAll(/UID:(.+)/g)].map((m) => m[1]);
  assert.strictEqual(new Set(uids).size, uids.length, "duplicate UID in the file");
});

check("default state has no pre-filled day, no targets, no percentages", () => {
  const s = api.defaultState();
  assert.deepStrictEqual(Object.keys(s.days), []);
  assert.strictEqual(s.settings.mode, "open");
  assert.ok(!("targets" in s) && !("hours" in s) && !("streak" in s));
});

check("sizeMinutes parses minutes and hours alike", () => {
  assert.strictEqual(api.sizeMinutes("~5 min"), 5);
  assert.strictEqual(api.sizeMinutes("~90 min"), 90);
  assert.strictEqual(api.sizeMinutes("~1 h"), 60);
  assert.ok(api.sizeMinutes("whenever") >= 999);
});

check("smallestAction finds a thread's lightest action", () => {
  const comm = api.THREADS.find((t) => t.id === "comm");
  assert.strictEqual(api.smallestAction(comm).size, "~5 min");
});

check("ensureTinyOption guarantees a tiny (~15 min) option on the card", () => {
  const big = [
    { id: "a", actions: [{ t: "long", size: "~90 min" }, { t: "longer", size: "~1 h" }] },
    { id: "b", actions: [{ t: "medium", size: "~45 min" }] },
    { id: "c", actions: [{ t: "small", size: "~10 min" }, { t: "big", size: "~90 min" }] },
  ];
  const picked = [big[0], big[1], big[2]];
  const acts = [big[0].actions[0], big[1].actions[0], big[2].actions[1]];
  const out = api.ensureTinyOption(picked, acts);
  assert.ok(out.some((a) => api.sizeMinutes(a.size) <= 15), "expected a tiny option");
  assert.strictEqual(out[2].t, "small");
  assert.strictEqual(acts[2].t, "big", "input array must not be mutated");
  // already tiny: untouched
  const fine = api.ensureTinyOption(picked, [big[2].actions[0], acts[1], acts[2]]);
  assert.strictEqual(fine[0].t, "small");
});

console.log("\n" + passed + " checks passed");
