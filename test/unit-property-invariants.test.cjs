const assert = require("node:assert/strict");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

const ROOT_DIR = path.resolve(__dirname, "..");

// =========================================================================
// Minimal Deterministic Seeded PBT Harness (Mulberry32 + Shrinking)
// =========================================================================
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const genInt = (lo, hi) => (rng) => lo + Math.floor(rng() * (hi - lo + 1));
const genFloat = (lo, hi) => (rng) => lo + rng() * (hi - lo);
const genBool = () => (rng) => rng() < 0.5;
const genPick = (arr) => (rng) => arr[Math.floor(rng() * arr.length)];
const genArray = (itemGen, minLen, maxLen) => (rng) => {
  const n = minLen + Math.floor(rng() * (maxLen - minLen + 1));
  const out = new Array(n);
  for (let i = 0; i < n; i++) out[i] = itemGen(rng);
  return out;
};
const genRecord = (shape) => (rng) => {
  const out = {};
  for (const [k, g] of Object.entries(shape)) out[k] = g(rng);
  return out;
};
const genAlphaWord = (minLen = 3, maxLen = 8) => (rng) => {
  const chars = "abcdefghijklmnopqrstuvwxyz";
  const n = minLen + Math.floor(rng() * (maxLen - minLen + 1));
  let s = "";
  for (let i = 0; i < n; i++) s += chars[Math.floor(rng() * chars.length)];
  return s;
};

function shrinkValue(v) {
  if (typeof v === "number") {
    if (!Number.isFinite(v) || v === 0) return [];
    const cands = [0];
    const half = Math.trunc(v / 2);
    if (half !== 0 && half !== v) cands.push(half);
    return cands;
  }
  if (Array.isArray(v)) {
    const out = [];
    if (v.length > 0) {
      out.push([]);
      const mid = Math.floor(v.length / 2);
      if (mid > 0) out.push(v.slice(0, mid), v.slice(mid));
      for (let i = 0; i < Math.min(v.length, 6); i++) {
        out.push([...v.slice(0, i), ...v.slice(i + 1)]);
      }
    }
    return out;
  }
  if (v && typeof v === "object") {
    const out = [];
    for (const k of Object.keys(v)) {
      for (const sv of shrinkValue(v[k]).slice(0, 2)) {
        out.push({ ...v, [k]: sv });
      }
    }
    return out;
  }
  return [];
}

function forAll(name, gen, prop, { trials = 120, seed = (Number(process.env.PBT_SEED) || 20261216) } = {}) {
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = Math.imul(31, hash) + name.charCodeAt(i);
  const rng = mulberry32((seed ^ hash) >>> 0);
  for (let i = 0; i < trials; i++) {
    const sample = gen(rng);
    try {
      prop(sample, i);
    } catch (err) {
      let minimal = sample;
      let minErr = err;
      for (let step = 0; step < 12; step++) {
        let shrunk = false;
        for (const cand of shrinkValue(minimal)) {
          try {
            prop(cand, i);
          } catch (e2) {
            minimal = cand;
            minErr = e2;
            shrunk = true;
            break;
          }
        }
        if (!shrunk) break;
      }
      const preview = (() => {
        try { return JSON.stringify(minimal); } catch { return String(minimal); }
      })();
      throw new Error(
        `[PBT FAIL] ${name} (seed=${seed}, trial=${i})\nCounterexample: ${preview.slice(0, 600)}\nReason: ${minErr?.message || minErr}`,
      );
    }
  }
  return trials;
}

const rgbLuma = (rgb) => 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];

(async () => {
  const [
    { setLocale },
    constants,
    time,
    journal,
    journalEdits,
    priority,
    schedule,
    timingRules,
    focusNow,
    spiralScene,
    spiralMath,
    spiral2d,
    projection25d,
    overview,
    overview3d,
    overviewStream,
    gameCore,
    ical,
    deckWork,
    agentDeck,
    pomodoro,
    pinnedTasks,
    license,
    nameRedact,
    cacheSig,
    visualThemes,
    settingsStore,
    journalQueue,
    themeTokens,
    primitives25d,
    dial3dRender,
  ] = await Promise.all([
    import(pathToFileURL(path.join(ROOT_DIR, "src/i18n/index.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/core/constants.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/core/time.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/core/journal.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/core/journal-edits.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/core/priority.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/core/schedule.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/core/timing-rules.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/core/focus-now.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/core/spiral-scene.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/core/spiral-math.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/core/spiral-2d.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/core/projection-25d.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/core/overview.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/core/overview-3d.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/core/overview-stream.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/core/game-core.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/core/ical.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/core/deck-work.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/protocol/agent-deck.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/core/pomodoro.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/core/pinned-tasks.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/core/license.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/core/name-redact.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/core/cache-sig.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/core/visual-themes.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/storage/settings-store.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/storage/journal-queue.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/ui/theme-tokens.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/ui/canvas-25d-primitives.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/ui/overview/dial-3d-render.js")).href),
  ]);

  setLocale("zh");
  const baseCfg = { ...constants.createDefaults(), priorityMarkers: "⭐, ‼️, P1, #urgent" };
  let totalProps = 0;
  let totalTrials = 0;
  const runProp = (name, gen, prop, opts) => {
    totalProps++;
    totalTrials += forAll(name, gen, prop, opts);
  };

  // =========================================================================
  // P1: fmtDate immunity to polluted Date.prototype.format
  // =========================================================================
  runProp(
    "P1 fmtDate ignores Date.prototype.format pollution",
    genRecord({
      year: genInt(1995, 2035),
      month: genInt(0, 11),
      day: genInt(1, 28),
      fmt: genPick(["YYYY-MM-DD", "YYYY_MM_DD", "YYYY年M月D日", "YY/MM/DD", "[note-]YYYY-MM-DD"]),
    }),
    ({ year, month, day, fmt }) => {
      const dt = new Date(year, month, day, 12, 0, 0);
      const clean = time.fmtDate(dt, fmt);
      const origDesc = Object.getOwnPropertyDescriptor(Date.prototype, "format");
      Object.defineProperty(Date.prototype, "format", {
        configurable: true,
        writable: true,
        value: () => "POLLUTED",
      });
      try {
        assert.equal(time.fmtDate(dt, fmt), clean);
        const momentLike = { format: (f) => `M:${f}` };
        assert.equal(time.fmtDate(momentLike, fmt), `M:${fmt}`);
      } finally {
        if (origDesc) Object.defineProperty(Date.prototype, "format", origDesc);
        else delete Date.prototype.format;
      }
    },
  );

  // =========================================================================
  // P2: projectDaySegs measure conservation, range bound, and idempotence
  // =========================================================================
  runProp(
    "P2 projectDaySegs conserves measure, stays in [cutoff, cutoff+1440], and is idempotent",
    genRecord({
      cutoff: genInt(0, 12),
      segs: genArray(
        (rng) => {
          const a = genInt(0, 1420)(rng);
          const b = a + genInt(1, 1440 - a)(rng);
          return [a, b];
        },
        0,
        12,
      ),
    }),
    ({ cutoff, segs }) => {
      const cfg = { dayCutoff: cutoff };
      const cMin = cutoff * 60;
      const proj = time.projectDaySegs(segs, cfg);
      for (const [a, b] of proj) {
        assert.ok(b > a, `non-positive segment [${a}, ${b}]`);
        assert.ok(a >= cMin && b <= cMin + 1440, `[${a}, ${b}] outside [${cMin}, ${cMin + 1440}]`);
      }
      assert.equal(time.unionMin(proj), time.unionMin(segs));
      assert.deepEqual(time.projectDaySegs(proj, cfg), proj);

      // CE-1 guard: inverted or zero-length intervals never contribute negative measure or survive unionSegs
      const noisy = [...segs, [120, 100], [300, 300], [NaN, 10]];
      assert.equal(time.unionMin(noisy), time.unionMin(segs));
      assert.deepEqual(time.unionSegs(noisy), time.unionSegs(segs));
      for (const [sa, sb] of time.unionSegs(noisy)) assert.ok(sb > sa);
    },
  );

  // =========================================================================
  // P3: normalize / normalizePersistedMinute retraction & persisted seg wrap
  // =========================================================================
  runProp(
    "P3 normalize and normalizePersistedMinute form a retraction on day window",
    genRecord({
      cutoff: genInt(0, 12),
      t: genInt(0, 1439),
      extraShift: genBool(),
    }),
    ({ cutoff, t, extraShift }) => {
      const cfg = { dayCutoff: cutoff };
      const cMin = cutoff * 60;
      const norm = time.normalize(t, cfg);
      assert.ok(norm >= cMin && norm < cMin + 1440);
      assert.equal(time.normalizePersistedMinute(norm, cfg), norm);
      if (extraShift) {
        const doubleShifted = norm + 1440;
        assert.equal(time.normalizePersistedMinute(doubleShifted, cfg), norm);
        const [sa, sb] = time.normalizePersistedSeg([doubleShifted, doubleShifted + 30], cfg);
        assert.equal(sa, norm);
        assert.equal(sb, norm + 30);
      }
    },
  );

  // =========================================================================
  // P4: Time token boundary guards & actual-time parsing bounds
  // =========================================================================
  runProp(
    "P4 validToken, parseEnglishRange, and parseActualTimeInput respect clock bounds",
    genRecord({
      h1: genInt(0, 29),
      m1: genInt(0, 75),
      h2: genInt(1, 12),
      m2: genInt(0, 59),
      ap1: genPick(["am", "pm"]),
      ap2: genPick(["am", "pm", ""]),
      durMin: genInt(1, 600),
    }),
    ({ h1, m1, h2, m2, ap1, ap2, durMin }) => {
      const valid = time.validToken(h1, m1);
      assert.equal(valid, h1 >= 0 && h1 <= 24 && m1 >= 0 && m1 < 60 && (h1 < 24 || m1 === 0));

      const er = time.parseEnglishRange(`${((h1 % 12) + 1)}:${time.pad(m2)}${ap1}-${h2}:${time.pad(m2)}${ap2}`);
      if (er) {
        assert.ok(er.end > er.start && er.end - er.start <= 1440);
      }

      const durRes = time.parseActualTimeInput(`${durMin}m`, baseCfg);
      assert.equal(durRes.kind, "duration");
      assert.equal(durRes.minutes, durMin);

      const sH = (h1 % 23);
      const eH = (sH + 1) % 24;
      const rngRes = time.parseActualTimeInput(`${time.pad(sH)}:${time.pad(m2)}-${time.pad(eH)}:${time.pad(m2)}`, { dayCutoff: 4 });
      assert.equal(rngRes.kind, "range");
      assert.ok(rngRes.minutes >= 1 && rngRes.minutes <= 1440);

      // CE-2 guard: zero duration never yields 0 minutes or 0m task duration in parseJournal
      assert.equal(time.parseDuration("task 0m"), null);
      assert.equal(time.parseDuration("0h 0m"), null);
      assert.ok((journal.parseJournal("- TODO zeroDur 0m", baseCfg)[0]?.dur ?? 0) > 0);
    },
  );

  // =========================================================================
  // P5: Case-insensitive TODO parity across parser, kwLine, OPEN_TASK_RE, todoDone
  // =========================================================================
  runProp(
    "P5 case-insensitive TODO matches across parseJournal, kwLine, OPEN_TASK_RE, todoDone",
    genRecord({
      t: genPick(["t", "T"]),
      o1: genPick(["o", "O"]),
      d: genPick(["d", "D"]),
      o2: genPick(["o", "O"]),
      title: genAlphaWord(4, 10),
      cr: genBool(),
    }),
    ({ t: ch0, o1, d, o2, title, cr }) => {
      const kw = `${ch0}${o1}${d}${o2}`;
      const line = `- ${kw} ${title} 30m${cr ? "\r" : ""}`;
      const doc = cr ? `${line}\n` : line;
      const items = journal.parseJournal(doc, baseCfg);
      assert.equal(items.length, 1);
      assert.equal(items[0].state, "open");
      assert.equal(items[0].kw, "TODO");
      assert.equal(journalEdits.kwLine(line)?.kw, "TODO");
      assert.ok(journalEdits.OPEN_TASK_RE.test(line.replace(/\r$/, "")));
      const td = journalEdits.todoDone(line);
      assert.ok(td.includes("DONE") && td.endsWith(cr ? "\r" : ""));
    },
  );

  // =========================================================================
  // P6: Ancestor status inheritance lattice & parseJournal/mainOf parity
  // =========================================================================
  const INH_KWS = ["TODO", "LATER", "DOING", "PAUSED", "WAITING", "DONE", "CANCELLED", "FAILED"];
  runProp(
    "P6 ancestor inheritance lattice never resurrects drops, isolates AI, and matches mainOf",
    genRecord({
      pKw: genPick(INH_KWS),
      cKw: genPick(INH_KWS),
      gKw: genPick(INH_KWS),
      cBot: genBool(),
      gBot: genBool(),
      cMain: genBool(),
      gMain: genBool(),
      cTitle: genAlphaWord(4, 8),
      gTitle: genAlphaWord(4, 8),
    }),
    ({ pKw, cKw, gKw, cBot, gBot, cMain, gMain, cTitle, gTitle }) => {
      const lines = [
        `- ${pKw} [#A] ParentMain 1h`,
        `  - ${cKw}${cMain ? " [#A]" : ""}${cBot ? " 🤖" : ""} ${cTitle} 20m`,
        `    - ${gKw}${gMain ? " [#A]" : ""}${gBot ? " 🤖" : ""} ${gTitle} 15m`,
      ].join("\n");
      const items = journal.parseJournal(lines, baseCfg);
      const M = journal.mainOf(lines);
      const pCls = journal.classifyTaskKw(pKw);
      const cCls = journal.classifyTaskKw(cKw);
      const gCls = journal.classifyTaskKw(gKw);

      const child = items.find((it) => it.line === 1);
      const grand = items.find((it) => it.line === 2);

      // Dropped parent drops non-AI subtree; 🤖 children intentionally stay independent of non-DONE parent drops
      if (pCls.isDrop) {
        assert.equal(items.some((it) => !it.auto), false);
        if (!cBot) assert.equal(child, undefined);
        else if (!cCls.isDrop) assert.equal(child?.state, cCls.state);
        return;
      }
      // Dropped child is never resurrected; non-AI grandchild under dropped child is dropped
      if (cCls.isDrop) {
        assert.equal(child, undefined);
        if (!gBot) assert.equal(grand, undefined);
        return;
      }
      assert.ok(child);
      // TODO/LATER parent never overrides
      if (pKw === "TODO" || pKw === "LATER") {
        assert.equal(child.inheritedFrom ?? null, null);
        assert.equal(child.state, cCls.state);
      } else if (cBot) {
        // 🤖 child only closes when ancestor is DONE
        if (pCls.state === "done" && cCls.state !== "done") {
          assert.equal(child.state, "done");
        } else {
          assert.equal(child.state, cCls.state);
        }
      } else {
        assert.equal(child.state, pCls.state);
        assert.equal(child.inheritedFrom, 0);
      }

      // Grandchild never resurrected from drop
      if (gCls.isDrop) {
        assert.equal(grand, undefined);
      } else if (grand && gMain && !gBot) {
        const mGrand = M.tasks.find((tk) => tk.line === 2);
        assert.ok(mGrand);
        if (grand.state === "done") assert.equal(mGrand.state, "done");
      }
    },
  );

  // =========================================================================
  // P7: Container & substep mutual exclusion + budget deduplication
  // =========================================================================
  runProp(
    "P7 container and substep are mutually exclusive and substeps never enter schedule or done count",
    genRecord({
      topLevelBudgetOnly: genBool(),
      parentHasDur: genBool(),
      childSpecs: genArray(
        genRecord({
          kw: genPick(["TODO", "DOING", "DONE"]),
          bot: genBool(),
          dur: genBool(),
          prioA: genBool(),
          name: genAlphaWord(4, 7),
        }),
        1,
        5,
      ),
    }),
    ({ topLevelBudgetOnly, parentHasDur, childSpecs }) => {
      const cfg = { ...baseCfg, topLevelBudgetOnly };
      const lines = [`- TODO ParentTask${parentHasDur ? " 1h" : ""}`];
      childSpecs.forEach((c, idx) => {
        lines.push(`  - ${c.kw}${c.prioA ? " [#A]" : ""}${c.bot ? " 🤖" : ""} ${c.name}${idx}${c.dur ? " 15m" : ""}`);
      });
      const items = journal.parseJournal(lines.join("\n"), cfg);
      const plan = schedule.schedule(items, cfg, 540, 0);
      for (const it of items) {
        assert.ok(!(it.container && it.substep), "item cannot be both container and substep");
        if (it.substep) {
          assert.equal(journal.isScheduledTask(it), false);
          assert.equal(journal.isCountedDoneTask(it), false);
          assert.equal(plan.queue.includes(it), false);
          assert.ok(!it.auto && !(it.doing && it.inheritedFrom == null) && !it.actual && !it.clock && it.priority !== "A");
          if (!topLevelBudgetOnly) assert.equal(it.explicitDur, false);
        }
        if (it.derivedProgress != null) {
          assert.ok(it.progress <= 0.95);
        }
      }
    },
  );

  // =========================================================================
  // P8: Priority shorthand expansion, inline code/URL guard, and idempotence
  // =========================================================================
  runProp(
    "P8 expandPriorityLine is idempotent, skips inline code & articles, preserves CR",
    genRecord({
      kw: genPick(["todo", "TODO", "DOING", "PAUSED"]),
      prio: genPick(["a", "b", "c", "A", "B", "C"]),
      title: genAlphaWord(4, 9),
      cr: genBool(),
      inTodos: genBool(),
    }),
    ({ kw, prio, title, cr, inTodos }) => {
      const eol = cr ? "\r" : "";
      const safeTitle = prio.toUpperCase() === "A" ? `任务_${title}` : title;
      const raw = `- ${kw} ${prio} ${safeTitle}${eol}`;
      const exp = priority.expandPriorityLine(raw, inTodos);
      assert.ok(exp && exp.includes(`[#${prio.toUpperCase()}]`));
      assert.equal(exp.endsWith("\r"), cr);
      assert.equal(priority.expandPriorityLine(exp, inTodos), null, "expansion must be idempotent");

      // Inline code, URL, Markdown link, and wikilink protection (CE-12)
      const codeLine = `- TODO check \`[#A] literal\``;
      assert.deepEqual(priority.findPriorityTokens(codeLine), []);
      const urlLine = `- TODO https://a.b/[#B] and [link](https://a.b/[#${prio}]) and [[note#[#${prio}]]]`;
      assert.deepEqual(priority.findPriorityTokens(urlLine), []);
      assert.equal(priority.expandPriorityLine(`- ${kw} ${safeTitle} [l](https://a.b/[#B])`, false), null);
      assert.equal(priority.taskPriority(`- TODO [l](https://a.b/[#B])`), "");
      assert.equal(journal.parseJournal(`- TODO https://a.b/[#A]`, baseCfg)[0]?.priority ?? "", "");
      // English article guard ('a'/'A' before ASCII word without colon never expands)
      assert.equal(priority.expandPriorityLine(`- ${kw} ${prio.toUpperCase() === "A" ? prio : "a"} ${title}`, false), null);
    },
  );

  // =========================================================================
  // P9: Line rewrite invariants (toKeyword, cycleUpNextStatus, CRLF, past-day)
  // =========================================================================
  runProp(
    "P9 line rewrites preserve CRLF, metadata, past-day stamp omission, and 3-step cycle",
    genRecord({
      kw: genPick(["TODO", "DOING", "PAUSED", "WAITING"]),
      prio: genPick(["", "[#A] ", "[#B] "]),
      bot: genBool(),
      pct: genPick([0, 25, 50, 75]),
      cr: genBool(),
      hasMeta: genBool(),
      title: genAlphaWord(4, 8),
      targetKw: genPick(["TODO", "DOING", "DONE", "PAUSED", "SUSPENDED"]),
    }),
    ({ kw, prio, bot, pct, cr, hasMeta, title, targetKw }) => {
      const eol = cr ? "\r" : "";
      const stamp = kw === "DOING" ? "09:15 " : "";
      const pctStr = pct > 0 ? ` ${pct}%` : "";
      const meta = hasMeta ? " ^blk-99 %%memo%% ← 2026-12-15" : "";
      const raw = `- ${kw} ${bot ? "🤖 " : ""}${prio}${stamp}${title} 30m${pctStr}${meta}${eol}`;

      // Past day never stamps today's clock
      const past = journalEdits.toKeyword(raw, targetKw, "23:59", { isToday: false });
      assert.equal(past.endsWith("\r"), cr);
      assert.equal(past.includes("23:59"), false);
      if (hasMeta) {
        assert.ok(past.includes("^blk-99") && past.includes("%%memo%%") && past.includes("← 2026-12-15"));
      }

      // Idempotence on same canonical keyword
      assert.equal(journalEdits.toKeyword(past, targetKw, "23:59", { isToday: false }), past);

      // 3-step cycleUpNextStatus restores exact origRaw
      const s1 = journalEdits.cycleUpNextStatus(raw, null, "11:20");
      assert.equal(s1.nextKw, "DONE");
      assert.equal(s1.origRaw, raw);
      const s2 = journalEdits.cycleUpNextStatus(s1.nextRaw, s1.origRaw, "11:20");
      assert.equal(s2.nextKw, "SUSPENDED");
      const s3 = journalEdits.cycleUpNextStatus(s2.nextRaw, s2.origRaw, "11:20");
      assert.equal(s3.nextRaw, raw);
      assert.equal(s3.origRaw, null);

      // withProgress / stripProgressClean / stepProgressLine preserve CR
      const wp = journalEdits.withProgress(raw, 40);
      assert.equal(wp.endsWith("\r"), cr);
      assert.equal(journalEdits.stripProgressClean(wp).endsWith("\r"), cr);
      assert.equal(journalEdits.stepProgressLine(raw, 25, "11:20").nextRaw.endsWith("\r"), cr);

      // CE-4a/4b: updateTaskFields preserves DONE HH:MM timestamp, keywordless timed events, and checkboxes
      const doneLine = `- DONE 10:15 ${title}${meta}${eol}`;
      const doneUpdated = journalEdits.updateTaskFields(doneLine, { title: `${title}_v2` });
      assert.equal(doneUpdated, `- DONE 10:15 ${title}_v2${meta}${eol}`);

      const evLine = `- 10:00-11:00 ${title}${eol}`;
      const evUpdated = journalEdits.updateTaskFields(evLine, { title: `${title}_v2` });
      assert.equal(evUpdated, `- 10:00-11:00 ${title}_v2${eol}`);

      const cbLine = `- [x] 10:00-11:00 ${title}${eol}`;
      const cbUpdated = journalEdits.updateTaskFields(cbLine, { title: `${title}_v2` });
      assert.equal(cbUpdated, `- [x] 10:00-11:00 ${title}_v2${eol}`);
    },
  );

  // =========================================================================
  // P10: reorderTaskSubtree bijective line permutation & exact reversibility
  // =========================================================================
  runProp(
    "P10 reorderTaskSubtree is a lossless permutation and reversible",
    genRecord({
      treeCounts: genArray(genInt(0, 3), 3, 6),
      fromIdx: genInt(0, 5),
      toIdx: genInt(0, 5),
    }),
    ({ treeCounts, fromIdx, toIdx }) => {
      const lines = [];
      const roots = [];
      treeCounts.forEach((nKids, rIdx) => {
        roots.push(lines.length);
        lines.push(`- TODO Root_${rIdx} 30m`);
        for (let k = 0; k < nKids; k++) {
          lines.push(`  - TODO Kid_${rIdx}_${k}`);
        }
      });
      const fromLine = roots[fromIdx % roots.length];
      const beforeLine = roots[toIdx % roots.length];
      const reordered = journalEdits.reorderTaskSubtree(lines, fromLine, beforeLine);
      assert.deepEqual([...reordered].sort(), [...lines].sort(), "line multiset preserved");
      assert.equal(reordered.length, lines.length);
      if (fromLine !== beforeLine) {
        const movedHeader = lines[fromLine];
        const destHeader = lines[beforeLine];
        const newFrom = reordered.indexOf(movedHeader);
        const newDest = reordered.indexOf(destHeader);
        assert.ok(newFrom >= 0 && newDest >= 0);
        // Contiguous subtree check: kids follow movedHeader immediately
        const expectedKids = treeCounts[fromIdx % roots.length];
        for (let k = 0; k < expectedKids; k++) {
          assert.ok(reordered[newFrom + 1 + k].includes(`Kid_${fromIdx % roots.length}_${k}`));
        }
      }
    },
  );

  // =========================================================================
  // P11: timing-rules (stale start stamp, AI immunity, ad-clock preservation)
  // =========================================================================
  runProp(
    "P11 timing-rules preserves elapsed time on stale DONE stamp, shields AI, and keeps ad-clock",
    genRecord({
      startMin: genInt(500, 900),
      elapsed: genInt(5, 120),
      bot: genBool(),
      cr: genBool(),
    }),
    ({ startMin, elapsed, bot, cr }) => {
      const nowMin = startMin + elapsed;
      const startStr = time.clock(startMin);
      const eol = cr ? "\r\n" : "\n";
      const doc1 = `- DOING ${startStr} ${bot ? "🤖 " : ""}TaskA${eol}\t- ⏱ 08:00–08:20 · Claude <!-- ad-clock:deadbeef -->`;
      const doc2 = `- DONE ${startStr} ${bot ? "🤖 " : ""}TaskA${eol}\t- ⏱ 08:00–08:20 · Claude <!-- ad-clock:deadbeef -->`;

      const workLog = {};
      const doneTimes = {};
      const r1 = timingRules.reconcileObservedTiming({
        content: doc1,
        cfg: baseCfg,
        workLog,
        doneTimes,
        dayKey: "2026-12-16",
        isToday: true,
        record: true,
        now: startMin,
      });
      if (bot) {
        assert.equal(workLog["2026-12-16"]?.["🤖 TaskA"], undefined, "AI task never creates manual workLog");
      } else {
        assert.deepEqual(workLog["2026-12-16"]?.TaskA, [[startMin, null]]);
      }

      const r2 = timingRules.reconcileObservedTiming({
        content: doc2,
        cfg: baseCfg,
        prev: r1.cur,
        workLog,
        doneTimes,
        dayKey: "2026-12-16",
        isToday: true,
        record: true,
        now: nowMin,
      });
      if (bot) {
        assert.equal(r2.clockKeys.includes("🤖 TaskA"), false);
      } else {
        assert.ok(r2.clockKeys.includes("TaskA"));
        assert.deepEqual(workLog["2026-12-16"]?.TaskA, [[startMin, nowMin]]);
        const updated = timingRules.upsertAutoClockLine(doc2, "TaskA", workLog["2026-12-16"].TaskA, baseCfg);
        assert.ok(updated.includes("<!-- ad-clock:deadbeef -->"), "Agent Deck ad-clock line preserved");
        assert.equal(updated.includes("\r\n"), cr, "EOL preserved");
        assert.equal(timingRules.upsertAutoClockLine(updated, "TaskA", workLog["2026-12-16"].TaskA, baseCfg), updated, "idempotent");
      }
    },
  );

  // =========================================================================
  // P12: reconcileStaleDoingTasks protects AI subtrees, inherited children, activePomo & sleep gaps
  // =========================================================================
  runProp(
    "P12 reconcileStaleDoingTasks respects staleHours, sleep gaps, and protects AI/inherited/pomo",
    genRecord({
      staleHours: genInt(0, 4),
      nTasks: genInt(1, 5),
      pomoSlot: genInt(0, 4),
      includeAi: genBool(),
      elapsedHours: genInt(1, 6),
      sleepGap: genBool(),
    }),
    ({ staleHours, nTasks, pomoSlot, includeAi, elapsedHours, sleepGap }) => {
      const cfg = { ...baseCfg, staleHours };
      const lines = [];
      const touch = {};
      const baseMs = 1_000_000;
      for (let i = 0; i < nTasks; i++) {
        const label = `Task_${i}`;
        lines.push(`- DOING ${time.clock(500 + i * 20)} ${label}`);
        touch[label] = { sig: lines.at(-1), at: baseMs };
      }
      if (includeAi) {
        lines.push(`- DOING 09:00 🤖 AiTask`);
        lines.push(`- DOING 09:30 AiLinkedParent`);
        lines.push(`  - 🔗 [Codex](codex://threads/11111111-2222-3333-4444-555555555555)`);
      }
      const items = journal.parseJournal(lines.join("\n"), cfg);
      const activePomoKey = `Task_${pomoSlot % nTasks}`;
      const nowMs = baseMs + elapsedHours * 3600e3;
      const lastTickMs = sleepGap ? baseMs + 10 * 60e3 : nowMs - 60e3;
      const { candidates } = timingRules.reconcileStaleDoingTasks({
        items,
        lines,
        touch,
        cfg,
        activePomoKey,
        nowMs,
        lastTickMs,
      });
      if (staleHours === 0) {
        assert.equal(candidates.length, 0);
        return;
      }
      for (const c of candidates) {
        assert.notEqual(c.key, activePomoKey);
        assert.notEqual(c.key, "🤖 AiTask");
        assert.notEqual(c.key, "AiLinkedParent");
        assert.ok(c.lastActiveAt <= nowMs);
        if (c.reason === "sleep") {
          assert.ok(c.lastActiveAt <= lastTickMs);
        }
      }
    },
  );

  // =========================================================================
  // P13: schedule / fill / capacity conservation laws across all flag combos
  // =========================================================================
  runProp(
    "P13 schedule & capacity satisfy disjointness, window bounds, and measure conservation",
    genRecord({
      S: genInt(420, 540),
      E: genInt(1080, 1440),
      nowOffset: genInt(-60, 480),
      parallelDoing: genBool(),
      splitTasks: genBool(),
      respectEventOrder: genBool(),
      minChunk: genPick([0, 15, 25]),
      evStarts: genArray(genInt(480, 1200), 0, 4),
      tasks: genArray(
        genRecord({
          doing: genBool(),
          main: genBool(),
          dur: genPick([15, 30, 45, 60, 90]),
        }),
        0,
        6,
      ),
    }),
    ({ S, E, nowOffset, parallelDoing, splitTasks, respectEventOrder, minChunk, evStarts, tasks }) => {
      const cfg = { ...baseCfg, parallelDoing, splitTasks, respectEventOrder, minChunk };
      const lines = [];
      evStarts.forEach((es, idx) => {
        lines.push(`- ${time.clock(es)}-${time.clock(es + 45)} Ev_${idx}`);
      });
      tasks.forEach((tk, idx) => {
        lines.push(`- ${tk.doing ? "DOING" : "TODO"}${tk.main ? " [#A]" : ""} T_${idx} ${tk.dur}m`);
      });
      const items = journal.parseJournal(lines.join("\n"), cfg);
      const now = S + nowOffset;
      const plan = schedule.schedule(items, cfg, now, 0, { start: S, end: E });
      const cap = schedule.capacity(items, plan, cfg, now, 0, { start: S, end: E });

      // Disjoint sorted positive free intervals
      for (let i = 0; i < plan.free.length; i++) {
        const [a, b] = plan.free[i];
        assert.ok(b > a && a >= plan.from && b <= E);
        if (i > 0) assert.ok(a >= plan.free[i - 1][1]);
      }
      assert.equal(plan.available + plan.eventLeft, E - plan.from);
      assert.ok(plan.unplaced >= plan.overflow - 1e-6 && plan.overflow >= 0);
      assert.equal(cap.overload, Math.max(0, cap.demand - cap.available));
      assert.equal(cap.free, Math.max(0, cap.available - cap.demand));

      const events = items.filter((i) => i.kind === "event");
      for (const tk of plan.queue) {
        for (const [sa, sb] of tk.segments) {
          assert.ok(sb > sa);
          if (minChunk > 0 && minChunk < Infinity && !tk.doing && splitTasks && tk.remaining > 1e-6) {
            // Unfinished remainder shouldn't leave an unused >= minChunk gap on a placed slot
            assert.ok(sb - sa >= minChunk - 1e-6 || sb - sa >= tk.remaining - 1e-6);
          }
          if (sa >= plan.from) {
            assert.ok(sb <= E + 1e-6);
            if (!tk.doing && respectEventOrder && tk.startAfter != null) {
              assert.ok(sa >= tk.startAfter - 1e-6);
            }
            for (const ev of events) {
              assert.ok(Math.min(sb, ev.end) <= Math.max(sa, ev.start) + 1e-6, "scheduled task overlaps fixed event");
            }
          }
        }
      }
      // CE-3: fill never leaves an unused sliver on an earlier >= min slot when remaining slots cannot absorb the deficit
      if (minChunk > 0 && minChunk < Infinity) {
        const fCopy = plan.free.map(([a, b]) => [a, b]);
        const placed = [];
        const rem = schedule.fill(fCopy, minChunk * 2 + 5, minChunk, placed);
        assert.ok(rem >= 0);
        for (const [pa, pb] of placed) {
          assert.ok(pb - pa >= minChunk || rem === 0);
        }
      }
    },
  );

  // =========================================================================
  // P14: Focus-Now remaining minutes excludes idle/event gaps
  // =========================================================================
  runProp(
    "P14 buildFocusNowModel remaining duration excludes event gaps between split segments",
    genRecord({
      seg1Len: genInt(10, 30),
      gapLen: genInt(10, 45),
      seg2Len: genInt(10, 30),
      nowIntoSeg1: genInt(1, 9),
    }),
    ({ seg1Len, gapLen, seg2Len, nowIntoSeg1 }) => {
      const s1a = 600;
      const s1b = s1a + seg1Len;
      const s2a = s1b + gapLen;
      const s2b = s2a + seg2Len;
      const now = s1a + nowIntoSeg1;
      const focusItem = {
        kind: "task",
        line: 0,
        label: "DeepWork",
        state: "open",
        kw: "DOING",
        doing: true,
        dur: seg1Len + seg2Len,
        explicitDur: true,
        segments: [[s1a, s1b], [s2a, s2b]],
        worked: [],
      };
      const scene = {
        S: 480,
        E: 1440,
        segments: [
          { item: focusItem, start: s1a, end: s1b, cls: "naut-task", toneCls: "is-kw-doing" },
          { item: focusItem, start: s2a, end: s2b, cls: "naut-task", toneCls: "is-kw-doing" },
        ],
        agentArcs: [],
      };
      const model = focusNow.buildFocusNowModel({ scene, items: [focusItem], now, dayRel: 0, focusItem });
      const hero = model.cards.find((c) => c.isHero);
      assert.ok(hero);
      const expectedRem = (s1b - now) + seg2Len;
      assert.ok(hero.badgeText.includes(time.dur(expectedRem)), `expected ${time.dur(expectedRem)} in ${hero.badgeText}`);
    },
  );

  // =========================================================================
  // P15: projectDeckWork & attachCrossDayBlockKeys cross-day invariants
  // =========================================================================
  runProp(
    "P15 projectDeckWork enforces unique sid attachment, guards manual clocks, and detects collisions",
    genRecord({
      s1Min: genInt(60, 120),
      s2Min: genInt(30, 90),
      hasManualClock: genBool(),
      collideBlockId: genBool(),
    }),
    ({ s1Min, s2Min, hasManualClock, collideBlockId }) => {
      const sid1 = "11111111-1111-4111-8111-111111111111";
      const sid2 = "22222222-2222-4222-8222-222222222222";
      const blk2 = collideBlockId ? "sharedblk" : "blk222222";
      const adapter = new agentDeck.ReadOnlySnapshotAgentDeckAdapter({
        schemaVersion: 1,
        days: {
          "2026_12_14": {
            segs: [[600, 600 + s1Min]],
            list: [
              { sid: sid1, segs: [[600, 600 + s1Min]], out: 100, fresh: 50, title: "S1" },
              { sid: sid2, segs: [[750, 750 + s2Min]], out: 80, fresh: 20, title: "S2" },
            ],
          },
          "2026_12_15": {
            segs: [[800, 860]],
            list: [{ sid: sid1, segs: [[800, 860]], out: 60, fresh: 10, title: "S1" }],
          },
        },
        autoLogState: {
          "2026_12_14": {
            [sid1]: { sid: sid1, blockId: "sharedblk", crossDayLinked: true },
            [sid2]: { sid: sid2, blockId: blk2, crossDayLinked: true },
          },
        },
        shortSids: { [sid1]: "short111", [sid2]: "short222" },
      });
      const snap = adapter.getAiUsageSnapshot();
      const d1 = overview.extractOverviewDay ? snap.days["2026_12_14"] : null;
      assert.ok(d1.crossDaySids[sid1] === "short111");
      assert.equal(deckWork.isCrossDaySession(d1, sid1), true);
      assert.ok(deckWork.deckCrossDaySig(d1).includes("short111"));

      const lines = [
        "- DONE 🤖 Session One ^sharedblk",
        hasManualClock ? "\t- ⏱ 10:00–10:15 · 共 15m" : "\t- ⏱ 10:00–10:05 · 共 5m · Claude <!-- ad-clock:aaaa1111 -->",
        "- 📎 续聊 [[2026_12_14#^sharedblk|S1]] · 13:20–14:20 · Claude <!-- ad-cont:short111:deadbeef -->",
      ];
      const items = journal.parseJournal(lines.join("\n"), baseCfg);
      const conts = deckWork.projectDeckWork(items, lines, { ...d1, _fromDeck: true });
      if (collideBlockId) {
        // Colliding blockId is rejected for both task and continuation fallback
        assert.equal(items[0].clock.total, hasManualClock ? 15 : 5);
      } else if (hasManualClock) {
        assert.equal(items[0].clock.total, 15, "manual clock must never be overwritten");
      } else {
        assert.equal(items[0].clock.total, s1Min);
        assert.equal(conts.length, 0, "origin day does not duplicate origin sid as continuation");
      }
    },
  );

  // =========================================================================
  // P16: pomodoro bounds & pomoSplit exact interval partition
  // =========================================================================
  runProp(
    "P16 pomoMinutes clamps [1,240] and pomoSplit partitions [start, end] cleanly",
    genRecord({
      customMinutes: genInt(-50, 500),
      start: genInt(0, 1000),
      span: genInt(1, 240),
      nowOffset: genInt(-30, 300),
    }),
    ({ customMinutes, start, span, nowOffset }) => {
      const m = pomodoro.pomoMinutes({ preset: "custom", customMinutes });
      assert.ok(m >= 1 && m <= 240);
      const end = start + span;
      const now = start + nowOffset;
      const { elapsed, reserved } = pomodoro.pomoSplit(start, end, now);
      const eLen = elapsed ? elapsed[1] - elapsed[0] : 0;
      const rLen = reserved ? reserved[1] - reserved[0] : 0;
      assert.equal(eLen + rLen, span);
      if (elapsed && reserved) {
        assert.equal(elapsed[1], reserved[0]);
      }
    },
  );

  // =========================================================================
  // P17: game-core Steam crash truncation, dayCutoff split, merge & upsert
  // =========================================================================
  runProp(
    "P17 game-core splits by dayCutoff, suppresses >=80% proc overlap, and upserts idempotently",
    genRecord({
      cutoff: genInt(0, 8),
      startH: genInt(0, 22),
      durMin: genInt(10, 300),
      procFrac: genFloat(0.2, 1.0),
      name: genPick(["Hades", "Balatro", "Celeste", "星露谷", "エルデンリング", "엘든 링"]),
      span24: genBool(),
    }),
    ({ cutoff, startH, durMin, procFrac, name, span24 }) => {
      const cfg = { dayCutoff: cutoff, format: "YYYY-MM-DD" };
      const startMs = new Date(2026, 11, 15, startH, 15, 0).getTime();
      const endMs = startMs + durMin * 60000;
      const { days } = gameCore.splitGameSessionsByDay(
        [{ id: "steam:100:1", appId: "100", name, source: "steam", startMs, endMs, active: false, abnormal: false }],
        cfg,
      );
      const cMin = cutoff * 60;
      let totalSplit = 0;
      for (const dk of Object.keys(days)) {
        for (const [sa, sb] of days[dk]) {
          assert.ok(sb > sa);
          assert.ok(sa >= cMin && sb <= cMin + 1440);
          totalSplit += sb - sa;
        }
      }
      assert.ok(Math.abs(totalSplit - durMin) <= 2);

      // mergeGameDays 80% coverage rule
      const procLen = Math.max(5, Math.round(durMin * procFrac));
      const procSeg = [600, 600 + procLen, "OtherProc"];
      const merged = gameCore.mergeGameDays(
        { "2026-12-15": [[600, 600 + durMin, name]] },
        { "2026-12-15": [procSeg] },
      );
      // Since both start at 600 and procLen <= durMin, overlap/procLen === 1.0 >= 0.8 -> suppressed
      assert.equal(merged["2026-12-15"].length, 1);

      // upsertGameJournalLines idempotence on ASCII/Han/Japanese/Korean + exact 24h spans (CE-7a/7b)
      const lines = ["- TODO day"];
      const seg = span24
        ? { id: "g1", startMin: cMin, endMin: cMin + 1440, name }
        : { id: "g1", startMin: cMin + 60, endMin: cMin + 120, name };
      const u1 = gameCore.upsertGameJournalLines(lines, [seg], cfg);
      const u2 = gameCore.upsertGameJournalLines(lines, [seg], cfg);
      assert.equal(u1.added, 1);
      assert.equal(u2.added, 0);
      assert.equal(lines.length, 2);
    },
  );

  // =========================================================================
  // P18: iCal RRULE window invariant, EXDATE, COUNT, CANCELLED
  // =========================================================================
  runProp(
    "P18 parseIcal emits strictly overlapping non-empty events respecting COUNT, EXDATE, CANCELLED",
    genRecord({
      freq: genPick(["DAILY", "WEEKLY", "MONTHLY"]),
      count: genInt(1, 6),
      winStartDay: genInt(1, 20),
      winDays: genInt(3, 25),
      cancelled: genBool(),
      exFirst: genBool(),
    }),
    ({ freq, count, winStartDay, winDays, cancelled, exFirst }) => {
      const from = Date.UTC(2026, 0, winStartDay);
      const to = Date.UTC(2026, 0, winStartDay + winDays);
      const ics = [
        "BEGIN:VCALENDAR",
        "X-WR-CALNAME:TestCal",
        "BEGIN:VEVENT",
        "UID:pbt-1",
        "DTSTART:20260101T090000Z",
        "DTEND:20260101T100000Z",
        `RRULE:FREQ=${freq};COUNT=${count}`,
        ...(exFirst ? ["EXDATE:20260101T090000Z"] : []),
        ...(cancelled ? ["STATUS:CANCELLED"] : []),
        "SUMMARY:Standup",
        "END:VEVENT",
        "END:VCALENDAR",
      ].join("\r\n");
      const res = ical.parseIcal(ics, { from, to });
      if (cancelled) {
        assert.equal(res.events.length, 0);
        return;
      }
      assert.ok(res.events.length <= count);
      const seenIds = new Set();
      for (const ev of res.events) {
        assert.ok(ev.end > ev.start && ev.end > from && ev.start < to);
        assert.equal(seenIds.has(ev.id), false);
        seenIds.add(ev.id);
        if (exFirst) assert.notEqual(ev.start, Date.UTC(2026, 0, 1, 9, 0, 0));
      }
    },
  );

  // =========================================================================
  // P19: 2.5D projection invertibility, camera clamp, hull, SO(2) dial pick,
  //      gridSubdivideMins, and 3D prism luminance monotonicity across all themes
  // =========================================================================
  runProp(
    "P19 2.5D projection, camera clamp, convex hull, dial pick & luminance monotonicity",
    genRecord({
      x: genFloat(-240, 240),
      y: genFloat(-240, 240),
      yaw: genFloat(-10, 10),
      zoom: genFloat(0.2, 8),
      panX: genFloat(-800, 800),
      panY: genFloat(-800, 800),
      pitch: genFloat(0.4, 0.95),
      rNorm: genFloat(0.05, 0.95),
      theta: genFloat(-Math.PI, Math.PI),
      themeId: genPick(visualThemes.VISUAL_THEME_IDS),
      darkHost: genBool(),
    }),
    ({ x, y, yaw, zoom, panX, panY, pitch, rNorm, theta, themeId, darkHost }) => {
      const clamped = projection25d.clampTurntable25dCam({ yaw, zoom, panX, panY });
      assert.ok(clamped.yaw >= -Math.PI && clamped.yaw <= Math.PI);
      assert.ok(clamped.zoom >= 1 && clamped.zoom <= 6);
      assert.ok(!Object.is(clamped.panX, -0) && !Object.is(clamped.panY, -0));
      if (clamped.zoom <= 1) {
        assert.equal(clamped.panX, 0);
        assert.equal(clamped.panY, 0);
      }
      assert.deepEqual(projection25d.clampTurntable25dCam(clamped), clamped);

      const cosY = Math.cos(clamped.yaw);
      const sinY = Math.sin(clamped.yaw);
      const opts = { cx: 160, cy: 160, pitch, cosY, sinY, zoom: clamped.zoom, panX: clamped.panX, panY: clamped.panY };
      const [sx, sy] = projection25d.projectOrigin25d(x, y, 0, opts);
      const [ux, uy] = projection25d.unprojectOrigin25d(sx, sy, opts);
      assert.ok(Math.abs(ux - x) < 1e-8 && Math.abs(uy - y) < 1e-8);

      // SO(2) rotational invariance of pickOverviewDialGround
      const fakeRings = Array.from({ length: 7 }, (_, k) => ({ k, ringDayIdx: k, tip: `D${k}` }));
      const r = overview3d.DIAL_3D_R_IN_2D + rNorm * (overview3d.DIAL_3D_R_OUT_2D - overview3d.DIAL_3D_R_IN_2D);
      const p1 = overview3d.pickOverviewDialGround(r * Math.cos(theta), r * Math.sin(theta), { rings: fakeRings });
      const p2 = overview3d.pickOverviewDialGround(r * Math.cos(theta + 1.23), r * Math.sin(theta + 1.23), { rings: fakeRings });
      assert.ok(p1 && p2 && p1.unitIdx === p2.unitIdx);

      // gridSubdivideMins strictly increasing & bounded step
      const gMins = overview3d.gridSubdivideMins(480, 720, 15);
      for (let i = 1; i < gMins.length; i++) {
        assert.ok(gMins[i] > gMins[i - 1] && gMins[i] - gMins[i - 1] <= 15 + 1e-9);
      }

      // 3D Overview prism luminance monotonicity for every theme x host mode
      const fakeDoc = {
        body: {
          dataset: { nautTheme: themeId },
          classList: { contains: (c) => darkHost && c === "theme-dark" },
        },
      };
      const pal = dial3dRender.readOverviewDialPalette({ getComputedStyle: () => null }, { ownerDocument: fakeDoc });
      for (const k of ["main", "plan", "unplan", "event", "game", "ai"]) {
        const pr = pal.kindPrisms[k];
        const lIn = rgbLuma(projection25d.parseCssColorToRgb(pr.wallIn));
        const lOut = rgbLuma(projection25d.parseCssColorToRgb(pr.wallOut));
        const lTop0 = rgbLuma(projection25d.parseCssColorToRgb(pr.topShades[0]));
        const lTop4 = rgbLuma(projection25d.parseCssColorToRgb(pr.topShades[4]));
        assert.ok(lIn < lOut && lOut < lTop0 && lTop0 <= lTop4, `${themeId}/${darkHost}/${k} luminance non-monotonic`);
      }
    },
  );

  runProp(
    "P19b computeConvexHull2d contains all interior points, deduplicates vertices, and is idempotent",
    genArray(genRecord({ x: genInt(-100, 100), y: genInt(-100, 100) }), 4, 14),
    (pts) => {
      const hull = projection25d.computeConvexHull2d(pts);
      const uniq = new Set(pts.map((p) => `${p.x},${p.y}`));
      if (uniq.size === 1) assert.equal(hull.length, 1);
      if (hull.length >= 3) {
        for (const pt of pts) {
          assert.equal(projection25d.isPointInConvexHull(pt.x, pt.y, hull, 1e-6), true);
        }
      }
      assert.deepEqual(projection25d.computeConvexHull2d(hull), hull);
    },
  );

  // =========================================================================
  // P20: 2D spiral AI lanes, outer labels non-overlap, viewBox & grapheme truncate
  // =========================================================================
  runProp(
    "P20 packSpiral2dAiLanes & layoutSpiralLabels guarantee non-collision and viewBox containment",
    genRecord({
      maxLanes: genInt(1, 3),
      nLabels: genInt(3, 14),
      containerW: genPick([380, 480, 620]),
      angles: genArray(genFloat(-Math.PI, Math.PI), 14, 14),
    }),
    ({ maxLanes, nLabels, containerW, angles }) => {
      const agents = [
        ["claude", { segs: [[500, 620], [650, 740]] }],
        ["codex", { segs: [[510, 630], [700, 800]] }],
        ["dsh", { segs: [[520, 640], [820, 900]] }],
        ["workbuddy", { segs: [[530, 610]] }],
      ];
      const packed = spiral2d.packSpiral2dAiLanes(agents, { dialS: 480, dialE: 1440, maxLanes });
      assert.ok(packed.laneCount <= maxLanes);
      for (const a of packed.arcs) assert.ok(a.lane >= 0 && a.lane < maxLanes);

      const entries = Array.from({ length: nLabels }, (_, i) => ({
        item: { line: i },
        label: `Task_${i}_工作`,
        start: 500 + i * 30,
        end: 530 + i * 30,
        midAngle: angles[i],
        segR: 120,
      }));
      const avoidRects = [{ x: 10, y: 10, w: 60, h: 30 }];
      const placed = spiralMath.layoutSpiralLabels(entries, { maxLabels: 10, containerW, avoidRects });
      assert.ok(placed.length <= 10);
      for (let i = 0; i < placed.length; i++) {
        const a = placed[i];
        // No avoidRect overlap
        for (const r of avoidRects) {
          assert.ok(!(a.x < r.x + r.w + 4 && a.x + a.w + 4 > r.x && a.y < r.y + r.h + 4 && a.y + a.h + 4 > r.y));
        }
        // No label-label overlap
        for (let j = i + 1; j < placed.length; j++) {
          const b = placed[j];
          const gapY = Math.max(a.gapY || 3, b.gapY || 3);
          const overlap = a.x < b.x + b.w + 4 && a.x + a.w + 4 > b.x && a.y < b.y + b.h + gapY && a.y + a.h + gapY > b.y;
          assert.equal(overlap, false, "placed labels must never overlap");
        }
      }
      const vb = spiralMath.computeSpiralViewBox(placed);
      for (const lb of placed) {
        assert.ok(lb.x >= vb.x && lb.y >= vb.y && lb.x + lb.w <= vb.x + vb.w && lb.y + lb.h <= vb.y + vb.h);
      }

      // Grapheme-safe truncation never exceeds width and never leaves lone surrogates
      const emojiStr = "🚀任务进度检查✨完成🎉测试";
      const cut = spiralMath.truncateSpiralText(emojiStr, 42, (s) => spiralMath.fallbackSpiralMeasure(s, "title"));
      assert.ok(spiralMath.fallbackSpiralMeasure(cut, "title") <= 42);
      assert.equal(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/.test(cut), false);
    },
  );

  // =========================================================================
  // P21: Streamgraph Gaussian discrete maximum principle & spline non-negativity
  // =========================================================================
  runProp(
    "P21 gaussianSmooth1d satisfies discrete maximum principle and sampleStreamSpline >= 0",
    genRecord({
      vals: genArray(genFloat(0, 240), 1, 20),
      radius: genInt(1, 9),
      tNorm: genFloat(0, 1),
    }),
    ({ vals, radius, tNorm }) => {
      const sm = overviewStream.gaussianSmooth1d(vals, radius);
      assert.equal(sm.length, vals.length);
      const minV = Math.min(...vals);
      const maxV = Math.max(...vals);
      for (const y of sm) {
        assert.ok(y >= minV - 1e-9 && y <= maxV + 1e-9, `smoothed ${y} outside [${minV}, ${maxV}]`);
      }
      const sp = overviewStream.sampleStreamSpline(sm, tNorm);
      assert.ok(Number.isFinite(sp) && sp >= 0);
    },
  );

  // =========================================================================
  // P22: pinned-tasks involution & zero-duplication partition
  // =========================================================================
  runProp(
    "P22 pinned-tasks toggle is an involution and partitionPinnedRows never duplicates items",
    genRecord({
      n: genInt(2, 6),
      toggleIdx: genInt(0, 5),
      pinMask: genArray(genBool(), 6, 6),
    }),
    ({ n, toggleIdx, pinMask }) => {
      if (n < 2) return;
      const items = Array.from({ length: n }, (_, i) => ({ kind: "task", line: i, label: `Pin_${i}` }));
      const map = {};
      for (let i = 0; i < n; i++) {
        if (pinMask[i]) pinnedTasks.togglePinnedTask(map, "2026-12-16", items[i]);
      }
      const before = pinnedTasks.getPinnedTaskKeys(map, "2026-12-16");
      const target = items[toggleIdx % n];
      const wasPinned = pinnedTasks.isTaskPinned(map, "2026-12-16", target);
      pinnedTasks.togglePinnedTask(map, "2026-12-16", target);
      pinnedTasks.togglePinnedTask(map, "2026-12-16", target);
      const after = pinnedTasks.getPinnedTaskKeys(map, "2026-12-16");
      assert.deepEqual(new Set(after), new Set(before), "toggle twice is a Set involution");
      assert.equal(after.length, before.length);
      if (!wasPinned || before.at(-1) === pinnedTasks.taskPinKey(target)) {
        assert.deepEqual(after, before, "list order preserved when unpinned or last");
      } else {
        assert.equal(after.at(-1), pinnedTasks.taskPinKey(target), "re-pinning moves existing item to end");
      }

      // Partition invariant: pinned partially-placed task in both upNextRows & overRows moves once to pinnedRows without duplication
      const pinned0 = items[0];
      const upNextRows = items.map((item) => ({ item }));
      const overRows = pinnedTasks.isTaskPinned(map, "2026-12-16", pinned0) ? [{ item: pinned0 }] : [];
      const part = pinnedTasks.partitionPinnedRows({
        pinnedKeys: pinnedTasks.getPinnedTaskKeys(map, "2026-12-16"),
        upNextRows,
        overRows,
        parkedRows: [],
        doneRows: [],
      });
      const seenItems = new Set();
      for (const r of [...part.pinnedRows, ...part.upNextRows, ...part.overRows]) {
        assert.equal(seenItems.has(r.item), false, "partition must never duplicate an item");
        seenItems.add(r.item);
      }
      assert.equal(seenItems.size, n);
    },
  );

  // =========================================================================
  // P23: SettingsStore v2 idempotence & JournalWriteQueue FIFO/error isolation
  // =========================================================================
  runProp(
    "P23 SettingsStore v2 serialize/migrate round-trip is idempotent and preserves agentStatus",
    genRecord({
      dayStart: genInt(5, 10),
      dayEnd: genInt(22, 30),
      agentStatus: genBool(),
      hasRemoved: genBool(),
      folder: genPick(["日记", "Journal\\Daily", "Notes/"]),
    }),
    ({ dayStart, dayEnd, agentStatus, hasRemoved, folder }) => {
      const raw = {
        dayStart,
        dayEnd,
        agentStatus,
        folder,
        ...(hasRemoved ? { autoLog: true, focusMode: "strict" } : {}),
      };
      const m1 = settingsStore.migrateSettingsPayload(raw, constants.createDefaults());
      const disk = settingsStore.serializeSettingsPayload(m1, constants.createDefaults());
      assert.equal(disk.agentStatus, agentStatus);
      assert.equal("autoLog" in disk, false);
      const m2 = settingsStore.migrateSettingsPayload(disk, constants.createDefaults());
      assert.deepEqual(m2.config, m1.config);
      assert.deepEqual(m2.state, m1.state);
    },
  );

  // =========================================================================
  // P24: license base64Url non-empty bijection & key whitespace invariance
  // =========================================================================
  runProp(
    "P24 license base64Url round-trips non-empty byte arrays and parseLicenseKey ignores whitespace",
    genArray(genInt(0, 255), 1, 64),
    (arr) => {
      const bytes = new Uint8Array(arr);
      const b64 = license.base64UrlEncode(bytes);
      const dec = license.base64UrlDecode(b64);
      assert.deepEqual(dec, bytes);
      assert.equal(license.base64UrlEncode(dec), b64, "base64Url round-trip must be canonical");
      if (bytes.length % 3 !== 0) {
        // Flip an unused trailing padding bit -> must be rejected as non-canonical
        const lastCh = b64.slice(-1);
        const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
        const idx = chars.indexOf(lastCh);
        const bit = bytes.length % 3 === 1 ? 1 : 1;
        const alt = b64.slice(0, -1) + chars[idx ^ bit];
        assert.equal(license.base64UrlDecode(alt), null, "non-zero padding bits must be rejected");
      }

      const payloadB64 = license.base64UrlEncode(
        new TextEncoder().encode(JSON.stringify({ p: license.PRO_PRODUCT_ID, v: 1, updatesUntil: "2027-01-01" })),
      );
      const sigB64 = license.base64UrlEncode(new Uint8Array(64).fill(7));
      const cleanKey = `${license.PRO_KEY_PREFIX}${payloadB64}.${sigB64}`;
      const noisyKey = ` ${cleanKey.slice(0, 12)}\n  ${cleanKey.slice(12)} \r\n`;
      const parsed = license.parseLicenseKey(noisyKey);
      assert.ok(parsed);
      assert.equal(parsed.key, cleanKey);
    },
  );

  // =========================================================================
  // P25: name-redact idempotence & cache-sig LRU + priorSig causal isolation
  // =========================================================================
  runProp(
    "P25 redactPersonNames is idempotent and buildWorkLogFingerprints.priorSig is causally isolated",
    genRecord({
      person: genPick(["张伟", "Alice", "李敏", "Bob"]),
      cue: genPick(["和", "跟", "找"]),
      verb: genPick(["开会", "同步", "讨论"]),
      futureMin: genInt(10, 90),
    }),
    ({ person, cue, verb, futureMin }) => {
      const text = `${cue}${person}${verb}`;
      const r1 = nameRedact.redactPersonNames(text);
      const r2 = nameRedact.redactPersonNames(r1);
      assert.equal(r2, r1, "redactPersonNames must be idempotent");
      assert.equal(r1.includes(person), false);

      // priorSig causal isolation: modifying day >= D never changes priorSig(D)
      const wl1 = { "2026-12-10": { T1: [[600, 630]] }, "2026-12-15": { T2: [[700, 720]] } };
      const wl2 = { "2026-12-10": { T1: [[600, 630]] }, "2026-12-15": { T2: [[700, 700 + futureMin]] }, "2026-12-16": { T3: [[800, 810]] } };
      const fp1 = cacheSig.buildWorkLogFingerprints(wl1);
      const fp2 = cacheSig.buildWorkLogFingerprints(wl2);
      assert.equal(fp1.priorSig("2026-12-15"), fp2.priorSig("2026-12-15"));

      // lruSet bound
      const m = new Map();
      for (let i = 0; i < 10; i++) cacheSig.lruSet(m, `k${i}`, i, 4);
      assert.equal(m.size, 4);
      assert.deepEqual([...m.keys()], ["k6", "k7", "k8", "k9"]);
    },
  );

  // Async verification for JournalWriteQueue FIFO & error isolation (part of P23)
  {
    const q = new journalQueue.JournalWriteQueue();
    const order = [];
    const p1 = q.enqueue("日记\\2026-12-16.md", async () => {
      await new Promise((r) => setTimeout(r, 8));
      order.push(1);
      return "ok1";
    });
    const p2 = q.enqueue("日记/2026-12-16.md", async () => {
      order.push(2);
      throw new Error("boom");
    }).catch((e) => e.message);
    const p3 = q.enqueue("日记/2026-12-16.md", async () => {
      order.push(3);
      return "ok3";
    });
    assert.deepEqual(await Promise.all([p1, p2, p3]), ["ok1", "boom", "ok3"]);
    assert.deepEqual(order, [1, 2, 3]);
    await q.flushAll();
    assert.equal(q.pendingCount(), 0);
  }

  // =========================================================================
  // Fixed Invariants Verification (CE-1 through CE-12 regression gates)
  // All 13 prior counterexamples are fixed and verified; CE-11 keeps "" -> null by design.
  // =========================================================================
  {
    // CE-1 (FIXED): unionMin & unionSegs ignore inverted / zero-length / non-finite intervals
    assert.equal(time.unionMin([[120, 100]]), 0);
    assert.deepEqual(time.unionSegs([[120, 100]]), []);
    assert.equal(time.unionMin([[120, 100], [600, 630]]), 30);

    // CE-2 (FIXED): explicit 0m returns null from parseDuration and falls back to defaultDur
    assert.equal(time.parseDuration("task 0m"), null);
    assert.equal(time.parseDuration("0h 0m"), null);
    assert.equal(journal.parseJournal("- TODO task 0m", baseCfg)[0]?.dur, baseCfg.defaultDur);

    // CE-3 (FIXED): fill() maximizes placement when next gap [50, 65] < minChunk(25)
    const free3 = [[0, 40], [50, 65]];
    const segs3 = [];
    const rem3 = schedule.fill(free3, 55, 25, segs3);
    assert.deepEqual(segs3, [[0, 40]]);
    assert.equal(rem3, 15);
    assert.deepEqual(free3, [[50, 65]]);

    const free3b = [[0, 40], [50, 100]];
    const segs3b = [];
    assert.equal(schedule.fill(free3b, 55, 25, segs3b), 0);
    assert.deepEqual(segs3b, [[0, 30], [50, 75]]);

    // CE-4a (FIXED): updateTaskFields preserves bare DONE HH:MM timestamp
    assert.equal(journalEdits.updateTaskFields("- DONE 10:00 写周报", { title: "写周报 v2" }), "- DONE 10:00 写周报 v2");
    // CE-4b (FIXED): updateTaskFields preserves keywordless timed events and checkboxes
    assert.equal(journalEdits.updateTaskFields("- 10:00-11:00 会议", { title: "例会" }), "- 10:00-11:00 例会");
    assert.equal(journalEdits.updateTaskFields("- [x] 10:00-11:00 写周报", { title: "写周报 v2" }), "- [x] 10:00-11:00 写周报 v2");

    // CE-5 (FIXED): computeConvexHull2d deduplicates coincident vertices
    assert.deepEqual(
      projection25d.computeConvexHull2d([{ x: 1, y: 1 }, { x: 1, y: 1 }, { x: 1, y: 1 }, { x: 1, y: 1 }]),
      [{ x: 1, y: 1 }],
    );

    // CE-6 (FIXED): partitionStackedRuns splits sub-runs consistently and tiles Z [0, 1] disjointly
    const part6 = projection25d.partitionStackedRuns([
      { idx: 0, item: { label: "A" }, sa: 100, actB: 120 },
      { idx: 1, item: { label: "B" }, sa: 110, actB: 110.0005 },
    ]);
    assert.equal(part6.byIdx.get(0).subRuns.length, 3);
    assert.equal(part6.byIdx.get(1).subRuns.length, 1);
    const f0 = part6.byIdx.get(0).subRuns[1].fracAt(110.00025);
    const f1 = part6.byIdx.get(1).subRuns[0].fracAt(110.00025);
    assert.ok(Math.abs((f0.fracTop - f0.fracBot) + (f1.fracTop - f1.fracBot) - 1) < 1e-9);
    assert.ok(f0.fracTop <= f1.fracBot + 1e-9 || f1.fracTop <= f0.fracBot + 1e-9);

    // CE-7a (FIXED): upsertGameJournalLines is idempotent for Japanese/Korean/Unicode titles
    const jpLines = ["- TODO test"];
    const jpSeg = { id: "g1", startMin: 600, endMin: 660, name: "エルデンリング" };
    assert.equal(gameCore.upsertGameJournalLines(jpLines, [jpSeg], { dayCutoff: 4 }).added, 1);
    assert.equal(gameCore.upsertGameJournalLines(jpLines, [jpSeg], { dayCutoff: 4 }).added, 0);
    assert.equal(jpLines.length, 2);

    // CE-7b (FIXED): upsertGameJournalLines formats & round-trips exact 24h cutoff-to-cutoff span idempotently
    const span24Lines = [];
    const span24Seg = { id: "g2", startMin: 240, endMin: 1680, name: "Hades" };
    assert.equal(gameCore.upsertGameJournalLines(span24Lines, [span24Seg], { dayCutoff: 4 }).added, 1);
    assert.equal(span24Lines[0], "- DONE 04:00-次日 04:00 🎮 Hades");
    assert.equal(gameCore.upsertGameJournalLines(span24Lines, [span24Seg], { dayCutoff: 4 }).added, 0);
    assert.equal(journal.parseJournal(span24Lines[0], { ...baseCfg, dayCutoff: 4 })[0]?.dur, 1440);

    // CE-8 (FIXED): parseIcal deduplicates BYMONTHDAY=31,-1 and BYMONTH=1,1 so no duplicate event IDs occur
    const dupIcs = [
      "BEGIN:VCALENDAR",
      "BEGIN:VEVENT",
      "UID:dup-bymonthday",
      "DTSTART:20260131T090000Z",
      "DTEND:20260131T100000Z",
      "RRULE:FREQ=MONTHLY;BYMONTHDAY=31,-1;COUNT=4",
      "SUMMARY:MonthEnd",
      "END:VEVENT",
      "END:VCALENDAR",
    ].join("\r\n");
    const dupRes = ical.parseIcal(dupIcs, { from: Date.UTC(2026, 0, 1), to: Date.UTC(2026, 4, 1) });
    assert.equal(dupRes.events.length, 4);
    assert.equal(new Set(dupRes.events.map((e) => e.id)).size, 4);

    // CE-9 (FIXED): buildSpiral2dLayout preserves full active coverage under dense micro-knot overlaps
    const denseSegs = Array.from({ length: 40 }, (_, i) => ({
      a: 600 + i * 0.3,
      b: 620,
      cls: "naut-task",
      item: { kind: "task", label: `T${i}` },
    }));
    const flatGeom = {
      pt: (t, dr) => [160 + (100 + dr) * Math.cos(t / 60), 160 + (100 + dr) * Math.sin(t / 60)],
      rad: () => 100,
    };
    const denseLayout = spiral2d.buildSpiral2dLayout({ rawSegs: denseSegs, geom: flatGeom, dialS: 480, dialE: 1440 });
    const covered0 = denseLayout.bySegIdx[0].slices2d.reduce((s, sl) => s + (sl.end - sl.start), 0);
    assert.ok(Math.abs(covered0 - 20) < 0.01, `expected full 20m coverage, got ${covered0}`);

    // CE-10 (FIXED): overview.winLen([0, 1440]) preserves 1440m full-day window
    assert.equal(overview.winLen([0, 1440]), 1440);
    assert.equal(overview.overlapWin(600, 700, [0, 1440]), 100);
    assert.equal(overview.winLen([600, 600]), 0);

    // CE-11 (FIXED canonical bits; intentional "" -> null kept by contract for parseLicenseKey)
    assert.deepEqual(license.base64UrlDecode("AA"), new Uint8Array([0]));
    assert.equal(license.base64UrlDecode("AB"), null);
    assert.equal(license.base64UrlDecode(license.base64UrlEncode(new Uint8Array(0))), null);

    // CE-12 (FIXED): findPriorityTokens ignores [#A/B/C] inside bare URLs, Markdown links, and wikilinks
    assert.equal(priority.findPriorityTokens("- TODO https://a.b/[#B]").length, 0);
    assert.equal(priority.findPriorityTokens("- TODO [link](https://a.b/[#B])").length, 0);
    assert.equal(priority.findPriorityTokens("- TODO [[Doc#[#B]]]").length, 0);
  }

  console.log(`PASS unit-property-invariants: ${totalProps} properties (${totalTrials} trials) + all CE-1..CE-12 fixed invariants verified`);
})();
