/* 2027 open year — a full-year calendar that offers options instead of orders.
   No streaks. No overdue. No percentages. Nothing is "owed".
   Data stays on this device (localStorage). Export anything you want to keep. */

(function (root) {
  "use strict";

  /* ------------------------------------------------------------------ data */

  var THREADS = [
    {
      id: "jelet", name: "JELET", color: "#0f766e",
      actions: [
        { t: "One Paper-I section, open book", size: "~30 min" },
        { t: "One previous-year paper, untimed", size: "~90 min" },
        { t: "Read one chapter of the bindings in Drive", size: "~45 min" },
        { t: "Redo only the questions you got wrong last time", size: "~30 min" },
        { t: "Skim one topic out loud, explaining it to nobody", size: "~20 min" }
      ]
    },
    {
      id: "codec", name: "CodeC", color: "#1f2937",
      actions: [
        { t: "Clear one owed device round", size: "~1 h" },
        { t: "File the next publish dispatch", size: "~30 min" },
        { t: "Use the app 20 minutes and write down every bug you hit", size: "~20 min" },
        { t: "Fix exactly one bug from that list", size: "~1 h" },
        { t: "Read one section of NEXT_STEPS and close the ones already true", size: "~20 min" }
      ]
    },
    {
      id: "repo4", name: "4th-sem repo", color: "#6d28d9",
      actions: [
        { t: "Name it and create the empty repo page", size: "~15 min" },
        { t: "Draw the ER diagram for the schema", size: "~40 min" },
        { t: "Get one Java class to compile", size: "~40 min" },
        { t: "Add one SQL query that actually runs", size: "~30 min" },
        { t: "Write the README before any code exists", size: "~20 min" }
      ]
    },
    {
      id: "archive", name: "Archive", color: "#b45309",
      actions: [
        { t: "Copy one 1st-sem unit into a repo", size: "~45 min" },
        { t: "Fix one broken link on 2nd sem", size: "~15 min" },
        { t: "Add a README to the 1st-sem folder", size: "~20 min" },
        { t: "Check one 2nd-sem page on your phone and fix what breaks", size: "~20 min" }
      ]
    },
    {
      id: "sem4", name: "4th sem", color: "#2563eb",
      actions: [
        { t: "Read only the unit titles of one subject", size: "~15 min" },
        { t: "One past paper, open book, no timer", size: "~90 min" },
        { t: "Take one topic and explain it back to the AI", size: "~25 min" },
        { t: "List the subjects and stop — no reading today", size: "~5 min" }
      ]
    },
    {
      id: "comm", name: "Communication", color: "#0e7490",
      actions: [
        { t: "Read one paragraph of your own README out loud, twice", size: "~5 min" },
        { t: "60-second recording: explain something you built, then watch it once", size: "~15 min" },
        { t: "Five STAR answers written, then said without notes", size: "~1 h" },
        { t: "Explain one JELET topic out loud for 10 minutes", size: "~30 min" },
        { t: "Say the three sentences you would open an interview with", size: "~20 min" }
      ]
    },
    {
      id: "anime", name: "coderanimeme", color: "#9d174d",
      actions: [
        { t: "Delete or merge one duplicate doc", size: "~15 min" },
        { t: "Fix one 0-byte asset", size: "~15 min" },
        { t: "Fix one dead URL", size: "~10 min" },
        { t: "Write the one doc that replaces the other 34 — just an outline", size: "~30 min" }
      ]
    }
  ];

  var MONTHS = ["January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December"];
  var MON3 = ["Jan", "Feb", "Mar", "Apr", "May", "Jun",
    "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  var WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  var DAYNAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

  var STORE_KEY = "openYear.v1";

  function defaultState() {
    return {
      version: 1,
      year: 2027,
      days: {},          // "2027-03-04" -> { note, thread, rest }
      paint: null,       // active thread id, "rest", or null
      settings: {
        mode: "open",           // off | open | scheduled | manual
        windowStart: "17:30",
        windowEnd: "21:30",
        weekdays: [0, 1, 2, 3, 4, 5, 6],
        channel: "inapp",       // inapp | notification | both
        optionCount: 3,
        nudgeCount: 8,
        nudgeDays: 30,
        sound: true,          // little musical blips when painting / picking
        haptics: true         // tiny vibration ticks on a phone
      },
      today: null,        // { date, target(minutes), fired }
      lastOptions: []     // thread ids last shown
    };
  }

  /* --------------------------------------------------------- pure helpers */

  function pad(n) { return n < 10 ? "0" + n : "" + n; }

  function daysInMonth(year, monthIndex) {
    return new Date(year, monthIndex + 1, 0).getDate();
  }

  /* Monday-first grid: array of weeks, each week an array of 7 entries.
     Entry = day number or null for the padding cells. */
  function monthGrid(year, monthIndex) {
    var total = daysInMonth(year, monthIndex);
    var first = new Date(year, monthIndex, 1).getDay(); // 0 = Sunday
    var lead = (first + 6) % 7;                          // Monday-first offset
    var cells = [];
    var i;
    for (i = 0; i < lead; i++) cells.push(null);
    for (i = 1; i <= total; i++) cells.push(i);
    while (cells.length % 7 !== 0) cells.push(null);
    var weeks = [];
    for (i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
    return weeks;
  }

  function formatKey(d) {
    return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
  }

  function keyToDate(key) {
    var p = key.split("-");
    return new Date(parseInt(p[0], 10), parseInt(p[1], 10) - 1, parseInt(p[2], 10));
  }

  function prettyDate(key) {
    var d = keyToDate(key);
    return DAYNAMES[d.getDay()] + " " + d.getDate() + " " + MONTHS[d.getMonth()] + " " + d.getFullYear();
  }

  function hhmmToMinutes(s) {
    var p = s.split(":");
    return parseInt(p[0], 10) * 60 + parseInt(p[1], 10);
  }

  function minutesToHHMM(m) {
    m = ((m % 1440) + 1440) % 1440;
    return pad(Math.floor(m / 60)) + ":" + pad(m % 60);
  }

  function randomInt(max, rng) {
    return Math.floor((rng || Math.random)() * max);
  }

  /* Pick `count` distinct threads, never repeating the previous set if we can avoid it. */
  function pickOptions(threads, count, lastIds, rng) {
    rng = rng || Math.random;
    var pool = threads.slice();
    var picked = [];
    var avoid = lastIds || [];

    function draw(from) {
      var idx = randomInt(from.length, rng);
      return from.splice(idx, 1)[0];
    }

    while (picked.length < count && pool.length) picked.push(draw(pool));

    // If the set is identical to last time and we have spare threads, trade one out.
    var sameAsLast = picked.length && avoid.length &&
      picked.every(function (p) { return avoid.indexOf(p.id) !== -1; });
    if (sameAsLast && threads.length > count) {
      var fresh = threads.filter(function (t) {
        return !picked.some(function (p) { return p.id === t.id; });
      });
      if (fresh.length) {
        picked[picked.length - 1] = fresh[randomInt(fresh.length, rng)];
      }
    }
    return picked;
  }

  function randomTimeInWindow(start, end, rng) {
    var a = hhmmToMinutes(start);
    var b = hhmmToMinutes(end);
    if (b <= a) b = a + 60;
    return a + randomInt(b - a, rng);
  }

  /* "~5 min" -> 5, "~1 h" -> 60, "~90 min" -> 90. Unknown sizes sort last. */
  function sizeMinutes(size) {
    if (!size) return 999;
    var s = String(size).toLowerCase();
    var n = parseFloat(s.replace(/[^0-9.]/g, ""));
    if (isNaN(n)) return 999;
    return s.indexOf("h") !== -1 ? n * 60 : n;
  }

  function smallestAction(thread) {
    if (!thread || !thread.actions || !thread.actions.length) return null;
    var best = thread.actions[0];
    thread.actions.forEach(function (a) {
      if (sizeMinutes(a.size) < sizeMinutes(best.size)) best = a;
    });
    return best;
  }

  /* Every card should offer at least one tiny thing (<= ~15 min), so there is
     always something doable whatever the energy. Parallel arrays in/out. */
  function ensureTinyOption(threads, actions) {
    if (!threads || !threads.length || !actions) return actions;
    var out = actions.slice();
    var hasTiny = out.some(function (a) { return a && sizeMinutes(a.size) <= 15; });
    if (hasTiny) return out;
    for (var i = 0; i < threads.length; i++) {
      var sm = smallestAction(threads[i]);
      if (sm && sizeMinutes(sm.size) <= 15) { out[i] = sm; break; }
    }
    return out;
  }

  /* ------------------------------------------------------------- .ics out */

  function byteLen(ch) {
    var c = ch.codePointAt(0);
    if (c < 0x80) return 1;
    if (c < 0x800) return 2;
    if (c < 0x10000) return 3;
    return 4;
  }

  /* RFC 5545 wants lines of at most 75 octets, so fold on UTF-8 bytes, not characters. */
  function foldLine(line) {
    var LIMIT = 73;
    if (Buffer_freeLen(line) <= LIMIT) return line;
    var parts = [];
    var cur = "";
    var bytes = 0;
    for (var i = 0; i < line.length; i++) {
      var ch = line[i];
      var b = byteLen(ch);
      if (bytes + b > LIMIT) {
        parts.push(cur);
        cur = " ";
        bytes = 1;
      }
      cur += ch;
      bytes += b;
    }
    parts.push(cur);
    return parts.join("\r\n");
  }

  function Buffer_freeLen(s) {
    var n = 0;
    for (var i = 0; i < s.length; i++) n += byteLen(s[i]);
    return n;
  }

  function icsEscape(s) {
    return String(s).replace(/\\/g, "\\\\").replace(/;/g, "\\;")
      .replace(/,/g, "\\,").replace(/\n/g, "\\n");
  }

  function icsDateOnly(d) {
    return d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate());
  }

  function icsLocalStamp(d) {
    return icsDateOnly(d) + "T" + pad(d.getHours()) + pad(d.getMinutes()) + "00";
  }

  function icsHeader() {
    return [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//open year//EN",
      "CALSCALE:GREGORIAN",
      "METHOD:PUBLISH"
    ];
  }

  /* Painted days become all-day events. */
  function buildDayICS(state, stampDate) {
    var threads = {};
    THREADS.forEach(function (t) { threads[t.id] = t; });
    var lines = icsHeader();
    var now = stampDate || new Date();
    var any = false;

    Object.keys(state.days || {}).sort().forEach(function (key) {
      var e = state.days[key];
      if (!e) return;
      var label = e.rest ? "Free" : (threads[e.thread] ? threads[e.thread].name : "Note");
      var summary = e.note ? label + " — " + e.note : label;
      var d = keyToDate(key);
      var next = new Date(d.getTime() + 86400000);
      any = true;
      lines.push("BEGIN:VEVENT");
      lines.push("UID:" + key + "-" + Math.abs(hashCode(summary)) + "@open-year");
      lines.push("DTSTAMP:" + icsLocalStamp(now));
      lines.push("DTSTART;VALUE=DATE:" + icsDateOnly(d));
      lines.push("DTEND;VALUE=DATE:" + icsDateOnly(next));
      lines.push("SUMMARY:" + icsEscape(summary));
      lines.push("TRANSP:TRANSPARENT");
      lines.push("END:VEVENT");
    });

    if (!any) return null;
    lines.push("END:VCALENDAR");
    return lines.map(foldLine).join("\r\n") + "\r\n";
  }

  /* A pack of nudge events at random days and random times inside a window.
     Each one is a doorway, not an instruction: it only says "pick something, or nothing". */
  function buildNudgeICS(opts, stampDate) {
    opts = opts || {};
    var count = opts.count || 8;
    var windowStart = opts.windowStart || "17:30";
    var windowEnd = opts.windowEnd || "21:30";
    var startDate = opts.start || new Date();
    var horizon = opts.days || 30;
    var rng = opts.rng || Math.random;

    var lines = icsHeader();
    var now = stampDate || new Date();
    var used = {};

    for (var i = 0; i < count; i++) {
      var offset = randomInt(horizon, rng);
      var minute = randomTimeInWindow(windowStart, windowEnd, rng);
      var d = new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate() + offset,
        Math.floor(minute / 60), minute % 60, 0, 0);
      used[formatKey(d)] = (used[formatKey(d)] || 0) + 1;

      var pick = pickOptions(THREADS, 3, [], rng);
      var desc = "Not a task. Three things you could do, or none:\n" +
        pick.map(function (t) {
          var a = t.actions[randomInt(t.actions.length, rng)];
          return "· " + t.name + " — " + a.t + " (" + a.size + ")";
        }).join("\n") +
        "\n\nAnything you feel like counts too, including nothing.";

      lines.push("BEGIN:VEVENT");
      lines.push("UID:nudge-" + icsLocalStamp(d) + "-" + i + "@open-year");
      lines.push("DTSTAMP:" + icsLocalStamp(now));
      lines.push("DTSTART:" + icsLocalStamp(d));
      lines.push("DTEND:" + icsLocalStamp(new Date(d.getTime() + 15 * 60000)));
      lines.push("SUMMARY:" + icsEscape("Pick something, or nothing"));
      lines.push("DESCRIPTION:" + icsEscape(desc));
      lines.push("TRANSP:TRANSPARENT");
      lines.push("BEGIN:VALARM");
      lines.push("ACTION:DISPLAY");
      lines.push("DESCRIPTION:" + icsEscape("Options, not orders"));
      lines.push("TRIGGER:PT0M");
      lines.push("END:VALARM");
      lines.push("END:VEVENT");
    }

    lines.push("END:VCALENDAR");
    return lines.map(foldLine).join("\r\n") + "\r\n";
  }

  function hashCode(s) {
    var h = 0;
    for (var i = 0; i < s.length; i++) { h = ((h << 5) - h + s.charCodeAt(i)) | 0; }
    return h;
  }

  /* --------------------------------------------------------------- export */
  var PURE = {
    THREADS: THREADS, MONTHS: MONTHS, WEEKDAYS: WEEKDAYS,
    daysInMonth: daysInMonth, monthGrid: monthGrid, formatKey: formatKey,
    keyToDate: keyToDate, prettyDate: prettyDate, pickOptions: pickOptions,
    randomTimeInWindow: randomTimeInWindow, hhmmToMinutes: hhmmToMinutes,
    minutesToHHMM: minutesToHHMM, buildDayICS: buildDayICS,
    buildNudgeICS: buildNudgeICS, defaultState: defaultState,
    sizeMinutes: sizeMinutes, smallestAction: smallestAction,
    ensureTinyOption: ensureTinyOption
  };
  if (typeof module !== "undefined" && module.exports) module.exports = PURE;
  if (typeof root.__openYearTest !== "undefined") root.__openYear = PURE;
  if (typeof document === "undefined") return;

  /* ------------------------------------------------------------------- UI */

  var state = load();

  function load() {
    try {
      var raw = localStorage.getItem(STORE_KEY);
      if (!raw) return defaultState();
      var s = JSON.parse(raw);
      var base = defaultState();
      s.days = s.days || {};
      s.settings = Object.assign(base.settings, s.settings || {});
      s.year = s.year || 2027;
      return s;
    } catch (e) {
      return defaultState();
    }
  }

  function save() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch (e) { /* private mode */ }
  }

  function threadById(id) {
    for (var i = 0; i < THREADS.length; i++) if (THREADS[i].id === id) return THREADS[i];
    return null;
  }

  function $(sel) { return document.querySelector(sel); }
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  /* ---- year grid ---- */

  function renderYear() {
    var host = $("#year");
    host.innerHTML = "";
    var todayKey = formatKey(new Date());

    MONTHS.forEach(function (name, mi) {
      var card = el("section", "month");
      var head = el("header", "month-head");
      head.appendChild(el("h2", null, name));
      head.appendChild(el("span", "month-sub", MON3[mi] + " " + state.year));
      card.appendChild(head);

      var grid = el("div", "grid");
      WEEKDAYS.forEach(function (w) {
        var wd = el("span", "wd", w);
        wd.setAttribute("aria-hidden", "true");
        grid.appendChild(wd);
      });

      monthGrid(state.year, mi).forEach(function (week) {
        week.forEach(function (day) {
          if (day === null) { grid.appendChild(el("span", "cell empty")); return; }
          var key = state.year + "-" + pad(mi + 1) + "-" + pad(day);
          var entry = state.days[key];
          var btn = el("button", "cell day");
          btn.type = "button";
          btn.dataset.key = key;
          btn.setAttribute("aria-label", prettyDate(key) + (entry ? " — has an entry" : ""));
          if (entry && entry.rest) btn.classList.add("rest");
          if (entry && entry.thread) btn.classList.add("painted");
          if (entry && entry.thread && threadById(entry.thread)) {
            btn.style.setProperty("--dot", threadById(entry.thread).color);
            btn.classList.add("has-thread");
          }
          if (entry && entry.note) btn.classList.add("has-note");
          var dow = new Date(state.year, mi, day).getDay();
          if (dow === 0 || dow === 6) btn.classList.add("weekend");
          if (key === todayKey) btn.classList.add("today");
          btn.appendChild(el("span", "num", String(day)));
          grid.appendChild(btn);
        });
      });

      card.appendChild(grid);
      host.appendChild(card);
    });
    if (typeof setupMonthObserver === "function") setupMonthObserver();
    if (typeof renderTodayCard === "function") renderTodayCard();
  }

  /* ---- today card ---- */

  function renderTodayCard() {
    var host = $("#today-card");
    if (!host) return;
    var now = new Date();
    var key = formatKey(now);
    var entry = state.days[key];
    var viewingToday = state.year === now.getFullYear();

    host.innerHTML = "";
    var text = el("div", "today-text");
    text.appendChild(el("div", "today-title", prettyDate(key)));

    var sub = el("div", "today-sub");
    var subText = "Nothing marked. That's allowed — or pick an option.";
    var color = null;
    if (entry) {
      if (entry.rest) subText = "Marked as rest. Enjoy it as fully as anything else.";
      else if (entry.thread && threadById(entry.thread)) {
        var t = threadById(entry.thread);
        color = t.color;
        subText = "Marked " + t.name + (entry.note ? " · " + entry.note : "");
      } else if (entry.note) subText = entry.note;
    }
    if (color) {
      var dot = el("span", "today-dot");
      dot.style.setProperty("--c", color);
      sub.appendChild(dot);
    }
    sub.appendChild(document.createTextNode(truncate(subText, 72)));
    text.appendChild(sub);
    host.appendChild(text);

    var actions = el("div", "today-actions");
    var openBtn = el("button", viewingToday ? null : "primary", viewingToday ? "Open today" : "Jump to today");
    if (viewingToday) openBtn.className = "";
    openBtn.type = "button";
    openBtn.id = "today-open";
    var optBtn = el("button", "primary", "Give me options");
    optBtn.type = "button";
    optBtn.id = "today-options";
    actions.appendChild(openBtn);
    actions.appendChild(optBtn);
    host.appendChild(actions);
  }

  function truncate(s, n) {
    s = String(s || "");
    return s.length > n ? s.slice(0, n - 1) + "…" : s;
  }

  /* ---- little sounds: each thread is a note ---- */

  var audioCtx = null;
  var THREAD_NOTES = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66]; // C major-ish

  function tone(freq, delay, dur, vol, slideTo) {
    if (state.settings.sound === false) return;
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      if (!audioCtx) audioCtx = new AC();
      if (audioCtx.state === "suspended") audioCtx.resume();
      var t0 = audioCtx.currentTime + (delay || 0);
      var osc = audioCtx.createOscillator();
      var gain = audioCtx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, t0);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
      gain.gain.setValueAtTime(0, t0);
      gain.gain.linearRampToValueAtTime(vol || 0.08, t0 + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(gain); gain.connect(audioCtx.destination);
      osc.start(t0); osc.stop(t0 + dur + 0.02);
    } catch (e) { /* no audio — silence is fine too */ }
  }

  function playPaintSound(threadId) {
    if (threadId === "rest") { tone(196, 0, 0.12, 0.07, 147); return; }
    var idx = -1;
    THREADS.forEach(function (t, i) { if (t.id === threadId) idx = i; });
    var f = idx >= 0 ? THREAD_NOTES[idx % THREAD_NOTES.length] : 523.25;
    tone(f, 0, 0.16, 0.07, f * 1.335); // gentle upward fifth-ish bloom
  }

  function playPickSound() {
    tone(659.25, 0, 0.14, 0.06);
    tone(987.77, 0.07, 0.18, 0.06);
  }

  function reducedMotion() {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }

  function burst(cell, color) {
    if (!cell || reducedMotion()) return;
    for (var i = 0; i < 7; i++) {
      var p = document.createElement("span");
      p.className = "burst-p";
      var ang = (Math.PI * 2 * i) / 7 + Math.random() * 0.5;
      var dist = 18 + Math.random() * 14;
      p.style.setProperty("--dx", Math.round(Math.cos(ang) * dist) + "px");
      p.style.setProperty("--dy", Math.round(Math.sin(ang) * dist) + "px");
      p.style.setProperty("--burst", color || "#0f766e");
      cell.appendChild(p);
      (function (node) { setTimeout(function () { node.remove(); }, 550); })(p);
    }
  }

  function popCell(cell) {
    if (!cell || reducedMotion()) return;
    cell.classList.remove("pop");
    void cell.offsetWidth;
    cell.classList.add("pop");
  }

  /* ---- undo toast ---- */

  var undoSnapshot = null;
  var toastTimer = null;

  function captureUndo() {
    try { undoSnapshot = JSON.parse(JSON.stringify(state.days)); }
    catch (e) { undoSnapshot = null; }
  }

  function showToast(text) {
    var toast = $("#toast");
    if (!toast) return;
    $("#toast-text").textContent = text;
    toast.hidden = false;
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(hideToast, 5000);
  }

  function hideToast() {
    var toast = $("#toast");
    if (toast) toast.hidden = true;
    if (toastTimer) { clearTimeout(toastTimer); toastTimer = null; }
  }

  function doUndo() {
    if (!undoSnapshot) { hideToast(); return; }
    state.days = undoSnapshot;
    undoSnapshot = null;
    save();
    renderYear();
    renderThreads();
    hideToast();
  }

  /* ---- painting one day, without rebuilding the whole year ---- */

  function refreshCell(key) {
    var btn = document.querySelector('.cell.day[data-key="' + key + '"]');
    if (!btn) return null;
    var entry = state.days[key];
    btn.classList.remove("rest", "painted", "has-thread", "has-note");
    btn.style.removeProperty("--dot");
    var color = null;
    if (entry && entry.rest) btn.classList.add("rest");
    if (entry && entry.thread && threadById(entry.thread)) {
      var t = threadById(entry.thread);
      color = t.color;
      btn.style.setProperty("--dot", color);
      btn.classList.add("painted", "has-thread");
    }
    if (entry && entry.note) btn.classList.add("has-note");
    btn.setAttribute("aria-label", prettyDate(key) + (entry ? " — has an entry" : ""));
    return { btn: btn, color: color };
  }

  function updateThreadCounts() {
    document.querySelectorAll("#threads .thread[data-thread]").forEach(function (chip) {
      var id = chip.dataset.thread;
      var n = Object.keys(state.days).filter(function (k) {
        return state.days[k] && state.days[k].thread === id;
      }).length;
      var c = chip.querySelector(".count");
      if (c) c.textContent = n ? String(n) : "";
    });
  }

  function paintKey(key) {
    if (!state.paint) return false;
    var cur = state.days[key] || {};
    if (state.paint === "rest") {
      state.days[key] = { note: cur.note || "", thread: cur.thread || "", rest: true };
    } else {
      state.days[key] = { note: cur.note || "", thread: state.paint, rest: false };
    }
    save();
    var r = refreshCell(key);
    updateThreadCounts();
    if (r) {
      popCell(r.btn);
      burst(r.btn, r.color || "#9ca3af");
    }
    playPaintSound(state.paint);
    buzz(10);
    if (key === formatKey(new Date())) renderTodayCard();
    return true;
  }

  /* ---- day sheet ---- */

  var sheetKey = null;

  function openSheet(key) {
    sheetKey = key;
    var entry = state.days[key] || {};
    $("#sheet-title").textContent = prettyDate(key);
    $("#sheet-note").value = entry.note || "";
    $("#sheet-rest").checked = !!entry.rest;
    var sel = $("#sheet-thread");
    sel.innerHTML = "";
    sel.appendChild(new Option("No thread", ""));
    THREADS.forEach(function (t) { sel.appendChild(new Option(t.name, t.id)); });
    sel.value = entry.thread || "";
    $("#sheet").hidden = false;
    $(".scrim").hidden = false;
    $("#sheet-note").focus();
  }

  function closeSheet() {
    $("#sheet").hidden = true;
    $(".scrim").hidden = true;
    sheetKey = null;
  }

  function saveSheet(remove) {
    if (!sheetKey) return;
    var label = prettyDate(sheetKey);
    if (remove) captureUndo();
    if (remove) {
      delete state.days[sheetKey];
    } else {
      var note = $("#sheet-note").value.trim();
      var thread = $("#sheet-thread").value;
      var rest = $("#sheet-rest").checked;
      if (!note && !thread && !rest) delete state.days[sheetKey];
      else state.days[sheetKey] = { note: note, thread: thread, rest: rest };
    }
    save();
    renderYear();
    renderThreads();
    closeSheet();
    if (remove) showToast("Cleared " + label);
  }

  /* ---- thread rail / paint ---- */

  function renderThreads() {
    var host = $("#threads");
    host.innerHTML = "";
    THREADS.forEach(function (t) {
      var b = el("button", "thread");
      b.type = "button";
      b.dataset.thread = t.id;
      b.style.setProperty("--c", t.color);
      if (state.paint === t.id) b.classList.add("active");
      b.appendChild(el("span", "swatch"));
      b.appendChild(el("span", "name", t.name));
      var count = Object.keys(state.days).filter(function (k) {
        return state.days[k] && state.days[k].thread === t.id;
      }).length;
      b.appendChild(el("span", "count", count ? String(count) : ""));
      b.addEventListener("click", function () {
        state.paint = (state.paint === t.id) ? null : t.id;
        save();
        renderThreads();
        document.body.classList.toggle("painting", !!state.paint);
        buzz(8);
      });
      host.appendChild(b);
    });

    var restBtn = el("button", "thread rest-btn");
    restBtn.type = "button";
    restBtn.style.setProperty("--c", "#9ca3af");
    if (state.paint === "rest") restBtn.classList.add("active");
    restBtn.appendChild(el("span", "swatch"));
    restBtn.appendChild(el("span", "name", "Rest day"));
    restBtn.addEventListener("click", function () {
      state.paint = (state.paint === "rest") ? null : "rest";
      save();
      renderThreads();
      document.body.classList.toggle("painting", !!state.paint);
    });
    host.appendChild(restBtn);

    var hint = $("#paint-hint");
    if (state.paint) {
      hint.textContent = state.paint === "rest"
        ? "Tap days to mark them as rest. Tap again to stop."
        : "Tap days to paint them " + (threadById(state.paint) ? threadById(state.paint).name : "") + ". Tap again to stop.";
      hint.hidden = false;
    } else {
      hint.hidden = true;
    }
  }

  /* ---- phone navigation: month strip, Today, swipe ---- */

  function scrollBehavior() {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
  }

  function buzz(ms) {
    if (state.settings.haptics === false) return;
    try { if (navigator.vibrate) navigator.vibrate(ms); } catch (e) { /* ignore */ }
  }

  function scrollToMonth(mi) {
    var card = document.getElementById("month-" + state.year + "-" + pad(mi + 1));
    if (card) card.scrollIntoView({ behavior: scrollBehavior(), block: "start" });
    setActiveMonth(mi);
  }

  function scrollToToday() {
    var now = new Date();
    if (now.getFullYear() !== state.year) setYear(now.getFullYear());
    var mi = now.getMonth();
    var run = function () {
      scrollToMonth(mi);
      var cell = document.querySelector('.cell.day[data-key="' + formatKey(now) + '"]');
      if (cell) {
        cell.classList.remove("flash");
        void cell.offsetWidth; // restart the pulse if Today is pressed twice
        cell.classList.add("flash");
        setTimeout(function () { cell.classList.remove("flash"); }, 2100);
      }
    };
    if (window.requestAnimationFrame) window.requestAnimationFrame(run);
    else setTimeout(run, 30);
  }

  function setActiveMonth(mi) {
    var host = $("#month-strip");
    if (!host) return;
    host.querySelectorAll(".month-chip[data-month]").forEach(function (b) {
      var on = parseInt(b.dataset.month, 10) === mi;
      b.classList.toggle("active", on);
      if (on) b.setAttribute("aria-current", "true");
      else b.removeAttribute("aria-current");
    });
    var chip = host.querySelector('.month-chip[data-month="' + mi + '"]');
    if (chip) {
      var left = chip.offsetLeft - host.clientWidth / 2 + chip.clientWidth / 2;
      host.scrollTo({ left: Math.max(0, left), behavior: scrollBehavior() });
    }
  }

  function renderMonthStrip() {
    var host = $("#month-strip");
    if (!host) return;
    host.innerHTML = "";
    var todayChip = el("button", "month-chip today-chip", "Today");
    todayChip.type = "button";
    todayChip.setAttribute("aria-label", "Jump to today");
    todayChip.addEventListener("click", scrollToToday);
    host.appendChild(todayChip);
    MONTHS.forEach(function (name, mi) {
      var b = el("button", "month-chip", MON3[mi]);
      b.type = "button";
      b.dataset.month = mi;
      b.setAttribute("aria-label", "Jump to " + name + " " + state.year);
      b.addEventListener("click", function () { scrollToMonth(mi); });
      host.appendChild(b);
    });
    var jump = el("button", "month-chip jump-chip", "Reminders ↓");
    jump.type = "button";
    jump.id = "btn-reminders-jump";
    jump.setAttribute("aria-label", "Jump to reminder settings");
    jump.addEventListener("click", function () {
      var p = $("#panel-reminders");
      if (p) p.scrollIntoView({ behavior: scrollBehavior(), block: "start" });
    });
    host.appendChild(jump);
  }

  var monthObserver = null;

  function setupMonthObserver() {
    if (monthObserver) { monthObserver.disconnect(); monthObserver = null; }
    if (typeof IntersectionObserver === "undefined") return;
    monthObserver = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) setActiveMonth(parseInt(en.target.dataset.month, 10));
      });
    }, { rootMargin: "-35% 0px -55% 0px", threshold: 0 });
    document.querySelectorAll("#year .month").forEach(function (c) { monthObserver.observe(c); });
  }

  /* Swipe left/right on a month to move a month. A bonus path only —
     the month strip and Today button always remain as visible alternatives. */
  function setupSwipe() {
    var host = $("#year");
    if (!host || !("ontouchstart" in window)) return;
    var sx = 0, sy = 0, card = null;
    host.addEventListener("touchstart", function (e) {
      if (e.touches.length !== 1) { card = null; return; }
      sx = e.touches[0].clientX;
      sy = e.touches[0].clientY;
      card = e.target.closest ? e.target.closest(".month") : null;
    }, { passive: true });
    host.addEventListener("touchend", function (e) {
      if (!card) return;
      var t = e.changedTouches[0];
      var dx = t.clientX - sx, dy = t.clientY - sy;
      if (Math.abs(dx) > 72 && Math.abs(dx) > Math.abs(dy) * 1.6) {
        var mi = parseInt(card.dataset.month, 10);
        if (dx < 0) { if (mi < 11) scrollToMonth(mi + 1); else { setYear(state.year + 1); scrollToMonth(0); } }
        else { if (mi > 0) scrollToMonth(mi - 1); else { setYear(state.year - 1); scrollToMonth(11); } }
      }
      card = null;
    }, { passive: true });
  }

  /* ---- reminder settings ---- */

  function renderSettings() {
    var s = state.settings;
    document.querySelectorAll("[data-mode]").forEach(function (b) {
      b.classList.toggle("active", b.dataset.mode === s.mode);
    });
    $("#win-start").value = s.windowStart;
    $("#win-end").value = s.windowEnd;
    $("#opt-count").value = String(s.optionCount);
    $("#channel").value = s.channel;
    $("#nudge-count").value = String(s.nudgeCount);
    document.querySelectorAll("[data-wd]").forEach(function (b) {
      b.classList.toggle("on", s.weekdays.indexOf(parseInt(b.dataset.wd, 10)) !== -1);
    });
    $("#mode-note").textContent = modeNote(s.mode);
    $("#notify-state").textContent = notifyState();
    var snd = $("#set-sound"); if (snd) snd.checked = s.sound !== false;
    var hap = $("#set-haptics"); if (hap) hap.checked = s.haptics !== false;
  }

  function modeNote(mode) {
    if (mode === "off") return "No reminders at all. The calendar just sits there.";
    if (mode === "open") return "One card when you open this page, then silence. Nothing while it's closed.";
    if (mode === "scheduled") return "Once a day, at a random minute inside your window on the days you allow. Never a fixed time.";
    return "Only when you press “Give me options”. Nothing fires on its own.";
  }

  function notifyState() {
    if (typeof Notification === "undefined") return "This browser has no notification support — card only.";
    if (Notification.permission === "granted") return "System notifications allowed.";
    if (Notification.permission === "denied") return "Notifications blocked in the browser — card only.";
    return "Notifications not requested yet.";
  }

  /* ---- reminder card ---- */

  function showReminder(reason) {
    var picks = pickOptions(THREADS, state.settings.optionCount, state.lastOptions);
    state.lastOptions = picks.map(function (p) { return p.id; });
    save();
    renderReminder(picks, reason);
  }

  function renderReminder(picks, reason) {
    var list = $("#rem-options");
    list.innerHTML = "";
    var actions = picks.map(function (t) { return t.actions[randomInt(t.actions.length)]; });
    actions = ensureTinyOption(picks, actions); // always one tiny (<~15 min) option
    picks.forEach(function (t, i) {
      var a = actions[i];
      var li = el("li", "opt");
      li.style.setProperty("--c", t.color);
      li.style.animationDelay = (i * 60) + "ms";
      var btn = el("button", "opt-btn");
      btn.type = "button";
      btn.appendChild(el("span", "opt-thread", t.name));
      btn.appendChild(el("span", "opt-what", a.t));
      btn.appendChild(el("span", "opt-size", a.size));
      btn.addEventListener("click", function () {
        // Choosing only paints nothing — it just acknowledges. No tracking.
        li.classList.add("chosen");
        burst(btn, t.color);
        playPickSound();
        buzz(14);
        setTimeout(hideReminder, 420);
      });
      li.appendChild(btn);
      list.appendChild(li);
    });
    $("#rem-reason").textContent = reason || "";
    $("#card").hidden = false;

    if (state.settings.channel !== "inapp" && typeof Notification !== "undefined" &&
        Notification.permission === "granted") {
      try {
        var n = new Notification("Pick something, or nothing", {
          body: picks.map(function (p) { return p.name; }).join(" · ") + " — or none of them.",
          tag: "open-year"
        });
        n.onclick = function () { window.focus(); };
      } catch (e) { /* ignore */ }
    }
  }

  function hideReminder() {
    $("#card").hidden = true;
  }

  /* ---- scheduled tick ---- */

  function reminderTick() {
    if (state.settings.mode !== "scheduled") return;
    var now = new Date();
    var key = formatKey(now);
    if (state.settings.weekdays.indexOf(now.getDay()) === -1) return;

    if (!state.today || state.today.date !== key) {
      state.today = {
        date: key,
        target: randomTimeInWindow(state.settings.windowStart, state.settings.windowEnd),
        fired: false
      };
      save();
    }
    if (state.today.fired) return;
    var mins = now.getHours() * 60 + now.getMinutes();
    if (mins >= state.today.target) {
      state.today.fired = true;
      save();
      showReminder("Today's window is open");
    }
  }

  /* ---- search ---- */

  function openSearch() {
    var box = $("#search");
    if (!box) return;
    box.hidden = false;
    $(".scrim").hidden = false;
    renderSearchResults($("#search-input").value || "");
    var input = $("#search-input");
    if (input) input.focus();
  }

  function closeSearch() {
    var box = $("#search");
    if (box) box.hidden = true;
    if ($("#sheet").hidden) $(".scrim").hidden = true;
  }

  function searchMatches(entry, q) {
    if (!entry) return false;
    if (!q) return true;
    var hay = ((entry.note || "") + " " +
      (entry.thread && threadById(entry.thread) ? threadById(entry.thread).name : "") + " " +
      (entry.rest ? "rest free" : "")).toLowerCase();
    return hay.indexOf(q) !== -1;
  }

  function renderSearchResults(raw) {
    var list = $("#search-results");
    var empty = $("#search-empty");
    if (!list) return;
    var q = String(raw || "").trim().toLowerCase();
    var keys = Object.keys(state.days).filter(function (k) { return state.days[k]; }).sort();
    var matched = keys.filter(function (k) { return searchMatches(state.days[k], q); });
    if (!q) matched = matched.slice(-8).reverse(); // recent first when idle
    else matched = matched.slice(0, 30);

    list.innerHTML = "";
    matched.forEach(function (key) {
      var entry = state.days[key];
      var li = document.createElement("li");
      var b = el("button", "search-item");
      b.type = "button";
      b.appendChild(el("strong", null, prettyDate(key)));
      var meta = el("span", "meta");
      var label = entry.rest ? "Rest day"
        : (entry.thread && threadById(entry.thread) ? threadById(entry.thread).name : "Note");
      var text = label + (entry.note ? " — " + truncate(entry.note, 60) : "");
      if (entry.thread && threadById(entry.thread)) {
        var dot = el("span", "today-dot");
        dot.style.setProperty("--c", threadById(entry.thread).color);
        meta.appendChild(dot);
      }
      meta.appendChild(document.createTextNode(text));
      b.appendChild(meta);
      b.addEventListener("click", function () { jumpToDay(key); });
      li.appendChild(b);
      list.appendChild(li);
    });

    if (!empty) return;
    if (!matched.length) {
      empty.textContent = !q
        ? (keys.length ? "Nothing marked yet."
                       : "Nothing marked yet. Paint a day or write a note, then find it here.")
        : "No matches. Try a thread name, or a word from a note.";
    } else {
      empty.textContent = !q ? "Recent marks on your year." : "";
    }
  }

  function jumpToDay(key) {
    closeSearch();
    var y = parseInt(key.split("-")[0], 10);
    var m = parseInt(key.split("-")[1], 10) - 1;
    if (y !== state.year) setYear(y);
    var run = function () {
      scrollToMonth(m);
      var cell = document.querySelector('.cell.day[data-key="' + key + '"]');
      if (cell) {
        cell.classList.remove("flash");
        void cell.offsetWidth;
        cell.classList.add("flash");
        setTimeout(function () { cell.classList.remove("flash"); }, 2100);
      }
    };
    if (window.requestAnimationFrame) window.requestAnimationFrame(run);
    else setTimeout(run, 30);
  }

  /* ---- downloads ---- */

  function download(name, text, mime) {
    var blob = new Blob([text], { type: mime || "text/plain;charset=utf-8" });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
  }

  /* ---- wiring ---- */

  function init() {
    renderYear();
    renderThreads();
    renderSettings();

    var suppressClickUntil = 0;
    var dragKeys = null;
    var dragFirstKey = null;

    function markedToastText(key) {
      var d = keyToDate(key);
      var label = state.paint === "rest" ? "rest"
        : ((threadById(state.paint) || {}).name || "a thread");
      return "Marked " + label + " · " + MON3[d.getMonth()] + " " + d.getDate();
    }

    $("#year").addEventListener("click", function (ev) {
      if (Date.now() < suppressClickUntil) return; // the tap was a drag-paint
      var btn = ev.target.closest(".cell.day");
      if (!btn) return;
      var key = btn.dataset.key;
      if (state.paint) {
        captureUndo();
        if (paintKey(key)) showToast(markedToastText(key));
      } else {
        openSheet(key);
      }
    });

    /* Drag-paint: while a thread is active, sliding across days paints them
       (and plays their notes). Touch-action:none in painting mode keeps the
       finger from scrolling instead — Done in the tray brings scrolling back. */
    $("#year").addEventListener("pointerdown", function (e) {
      if (!state.paint) return;
      if (e.pointerType === "mouse" && e.button !== 0) return;
      var btn = e.target.closest ? e.target.closest(".cell.day") : null;
      if (!btn) return;
      captureUndo();
      dragKeys = new Set();
      dragFirstKey = btn.dataset.key;
      dragKeys.add(btn.dataset.key);
      paintKey(btn.dataset.key);
    });
    window.addEventListener("pointermove", function (e) {
      if (!dragKeys) return;
      var under = document.elementFromPoint(e.clientX, e.clientY);
      var btn = under && under.closest ? under.closest(".cell.day") : null;
      if (!btn || dragKeys.has(btn.dataset.key)) return;
      dragKeys.add(btn.dataset.key);
      paintKey(btn.dataset.key);
    }, { passive: true });
    function endDrag() {
      if (!dragKeys) return;
      var n = dragKeys.size;
      var first = dragFirstKey;
      dragKeys = null; dragFirstKey = null;
      suppressClickUntil = Date.now() + 350;
      if (n > 1) showToast("Painted " + n + " days");
      else if (first) showToast(markedToastText(first));
    }
    window.addEventListener("pointerup", endDrag);
    window.addEventListener("pointercancel", endDrag);

    $(".scrim").addEventListener("click", function () { closeSheet(); closeSearch(); });
    $("#sheet-close").addEventListener("click", closeSheet);
    $("#sheet-save").addEventListener("click", function () { saveSheet(false); });
    $("#sheet-delete").addEventListener("click", function () { saveSheet(true); });

    document.querySelectorAll("[data-mode]").forEach(function (b) {
      b.addEventListener("click", function () {
        state.settings.mode = b.dataset.mode;
        save();
        renderSettings();
        if (state.settings.mode === "open") maybeOpenReminder();
      });
    });

    document.querySelectorAll("[data-wd]").forEach(function (b) {
      b.addEventListener("click", function () {
        var d = parseInt(b.dataset.wd, 10);
        var i = state.settings.weekdays.indexOf(d);
        if (i === -1) state.settings.weekdays.push(d);
        else state.settings.weekdays.splice(i, 1);
        save();
        renderSettings();
      });
    });

    $("#win-start").addEventListener("change", function () {
      state.settings.windowStart = this.value; state.today = null; save(); renderSettings();
    });
    $("#win-end").addEventListener("change", function () {
      state.settings.windowEnd = this.value; state.today = null; save(); renderSettings();
    });
    $("#opt-count").addEventListener("change", function () {
      state.settings.optionCount = parseInt(this.value, 10); save();
    });
    $("#channel").addEventListener("change", function () {
      state.settings.channel = this.value;
      save();
      if (this.value !== "inapp" && typeof Notification !== "undefined" &&
          Notification.permission === "default") {
        Notification.requestPermission().then(renderSettings);
      }
      renderSettings();
    });

    document.querySelectorAll(".btn-options-action").forEach(function (b) {
      b.addEventListener("click", function () { showReminder("You asked"); });
    });
    $("#btn-search").addEventListener("click", openSearch);
    $("#search-close").addEventListener("click", closeSearch);
    $("#search-input").addEventListener("input", function () { renderSearchResults(this.value); });
    $("#toast-undo").addEventListener("click", doUndo);
    $("#toast-close").addEventListener("click", function () { hideToast(); });
    $("#today-card").addEventListener("click", function (ev) {
      if (ev.target.closest("#today-options")) { showReminder("You asked"); return; }
      if (ev.target.closest("#today-open")) {
        var now = new Date();
        if (state.year !== now.getFullYear()) scrollToToday();
        else openSheet(formatKey(now));
      }
    });
    $("#set-sound").addEventListener("change", function () {
      state.settings.sound = this.checked; save();
      if (this.checked) playPickSound();
    });
    $("#set-haptics").addEventListener("change", function () {
      state.settings.haptics = this.checked; save();
      if (this.checked) buzz(16);
    });
    $("#btn-paint-done").addEventListener("click", function () {
      state.paint = null;
      save();
      renderThreads();
      document.body.classList.remove("painting");
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") {
        closeSheet();
        closeSearch();
        hideReminder();
        var d = $("#data-drawer");
        if (d && !d.hidden) { d.hidden = true; $("#btn-data").textContent = "Data"; }
        return;
      }
      var tag = (e.target && e.target.tagName) || "";
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (e.key === "/") { e.preventDefault(); openSearch(); }
      else if (e.key === "o" || e.key === "O") showReminder("You asked");
      else if (e.key === ".") scrollToToday();
    });
    $("#rem-again").addEventListener("click", function () { showReminder("Three more"); });
    $("#rem-none").addEventListener("click", hideReminder);
    $("#rem-close").addEventListener("click", hideReminder);

    $("#btn-data").addEventListener("click", function () {
      var d = $("#data-drawer");
      d.hidden = !d.hidden;
      $("#btn-data").textContent = d.hidden ? "Data" : "Close";
    });

    $("#btn-year-prev").addEventListener("click", function () { setYear(state.year - 1); });
    $("#btn-year-next").addEventListener("click", function () { setYear(state.year + 1); });

    $("#export-json").addEventListener("click", function () {
      download("open-year-" + state.year + ".json", JSON.stringify(state, null, 2), "application/json");
    });
    $("#import-json").addEventListener("change", function (ev) {
      var f = ev.target.files && ev.target.files[0];
      if (!f) return;
      var r = new FileReader();
      r.onload = function () {
        try {
          var incoming = JSON.parse(String(r.result));
          if (!incoming || typeof incoming !== "object" || !incoming.days) throw new Error("not a backup");
          captureUndo();
          state.days = incoming.days;
          if (incoming.settings) state.settings = Object.assign(state.settings, incoming.settings);
          save(); renderYear(); renderThreads(); renderSettings();
          $("#import-note").textContent = "Imported.";
          showToast("Backup imported");
        } catch (e) {
          $("#import-note").textContent = "That file didn't look like a backup.";
        }
      };
      r.readAsText(f);
    });
    $("#export-days-ics").addEventListener("click", function () {
      var ics = buildDayICS(state);
      if (!ics) { $("#import-note").textContent = "Nothing painted yet, so there's nothing to export."; return; }
      download("open-year-" + state.year + "-days.ics", ics, "text/calendar");
    });
    $("#export-nudges").addEventListener("click", function () {
      var ics = buildNudgeICS({
        count: state.settings.nudgeCount,
        windowStart: state.settings.windowStart,
        windowEnd: state.settings.windowEnd,
        days: state.settings.nudgeDays,
        start: new Date()
      });
      download("open-year-nudges.ics", ics, "text/calendar");
      $("#import-note").textContent = "Nudge pack downloaded. Open it on your phone to add the reminders to your calendar.";
    });
    $("#nudge-count").addEventListener("change", function () {
      state.settings.nudgeCount = parseInt(this.value, 10); save();
    });
    $("#clear-all").addEventListener("click", function () {
      if (!confirm("Delete every day entry on this device? Backups are not automatic.")) return;
      captureUndo();
      state.days = {};
      save(); renderYear(); renderThreads();
      showToast("Every entry deleted");
    });

    setInterval(reminderTick, 20000);
    reminderTick();
    maybeOpenReminder();
  }

  function setYear(y) {
    state.year = y;
    save();
    $("#year-label").textContent = String(y);
    renderYear();
  }

  function maybeOpenReminder() {
    if (state.settings.mode !== "open") return;
    try {
      if (sessionStorage.getItem("openYear.reminded") === "1") return;
      sessionStorage.setItem("openYear.reminded", "1");
    } catch (e) { /* ignore */ }
    setTimeout(function () { showReminder("One card, as you asked"); }, 700);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", function () {
      $("#year-label").textContent = String(state.year);
      init();
    });
  } else {
    $("#year-label").textContent = String(state.year);
    init();
  }
})(typeof globalThis !== "undefined" ? globalThis : this);
