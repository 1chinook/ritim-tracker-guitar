import test from "node:test";
import assert from "node:assert/strict";
import { stats, comparisons } from "../dist/perf-inspector.js";
import { weekly } from "../dist/perf-coach.js";
import { bestGhost } from "../dist/perf-ghost.js";
import { profileStore } from "../dist/performance-profile.js";
const now = Date.now(),
  day = 86400000;
const take = {
  id: "a",
  at: now,
  title: "Solo",
  signature: "A",
  clip: {},
  bpm: 90,
  mastery: 80,
  draft: false,
  blob: new Blob(["wav"]),
  rows: [
    {
      measure: 2,
      time: 1,
      status: "early",
      ms: -70,
      notes: [{ string: 1, fret: 0 }],
    },
    { measure: 2, time: 2, status: "correct", ms: 10 },
  ],
};
const older = { ...take, id: "b", at: now - day, mastery: 75 };
test("Tape Inspector tracks open strings and ignores unknown offsets", () => {
  const s = stats([...take.rows, { measure: 3, status: "missing", ms: null }]);
  assert.equal(s.avgMs, -30);
  assert.equal(s.avgAbsMs, 40);
  assert.equal(s.measures[0].accuracy, 50);
  assert.deepEqual(s.missed, [{ string: 1, fret: 0, count: 1 }]);
});
test("Ghost and record compare only completed matching passages and tempo", () => {
  const other = [
    { draft: true },
    { completed: false },
    { signature: "B" },
    { title: "Intro" },
    { bpm: 91 },
  ].map((x, i) => ({ ...take, id: String(i), mastery: 100, ...x }));
  const list = [older, ...other, take];
  assert.equal(bestGhost(list, "Solo", "A", 90), take);
  assert.equal(bestGhost([{ ...take, blob: null }], "Solo", "A", 90), null);
  const c = comparisons(take, list);
  assert.equal(c.improvement, 5);
  assert.equal(c.isRecord, true);
  assert.equal(c.previous, older);
});
test("Weekly coach separates past weeks, future and unfinished takes", () => {
  const w = weekly(
    [
      take,
      older,
      { ...older, at: now - 8 * day },
      { ...take, draft: true },
      { ...take, completed: false },
      ...Array.from({ length: 12 }, () => ({ ...take, at: now + day })),
    ],
    now,
  );
  assert.equal(w.current.takes, 2);
  assert.equal(w.prior.takes, 1);
  assert.equal(w.bySong.Solo.error.type, "early");
  assert.ok(
    w.bySong.Solo.plan.every((x) => x.bpm >= 30 && x.bpm <= 240 && x.mins > 0),
  );
});
test("Invalid calibration data cannot set delay or noise", () => {
  const store = profileStore(() => ({ deviceId: "a", channel: "left" }));
  const prior = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  try {
    Object.defineProperty(globalThis, "localStorage", {
      configurable: true,
      value: {
        getItem: () =>
          JSON.stringify({ delay: 351, noise: { db: -40, threshold: 1 } }),
      },
    });
    assert.deepEqual(store.read(), {});
  } finally {
    if (prior) Object.defineProperty(globalThis, "localStorage", prior);
    else delete globalThis.localStorage;
  }
});
