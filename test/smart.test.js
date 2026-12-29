import test from "node:test";
import assert from "node:assert/strict";
import { neckMap } from "../dist/smart-neck.js";
import { beatPattern } from "../dist/smart-beat.js";
import { fixture } from "../dist/smart-lab.js";
import { daily, career } from "../dist/smart-path.js";
import { win, wins } from "../dist/smart-ui.js";
import { detectPitch } from "../dist/pitch.js";
import { analyzeRhythm } from "../dist/rhythm.js";

test("22 frets plus open strings, all five shapes transposed across all roots", () => {
  assert.equal(neckMap(0, "all").length, 138);
  for (let r = 0; r < 12; r++)
    for (let p = 1; p <= 5; p++)
      for (const [mode, notes] of Object.entries({
        pent: [0, 3, 5, 7, 10],
        caged: [0, 4, 7],
      })) {
        const shape = neckMap(r, mode, undefined, p);
        assert.equal(
          new Set(shape.map((n) => (12 + n.pc - r) % 12)).size,
          notes.length,
        );
        if (mode === "pent") assert.equal(shape.length, 12);
        for (const n of shape) {
          assert.ok(notes.includes((12 + n.pc - r) % 12));
          assert.ok(
            n.fret >= 0 && n.fret <= 22 && n.finger >= 0 && n.finger <= 4,
          );
        }
      }
  assert.deepEqual(neckMap(0, "pent", [64, 59, 55, 50, 45, 38]), []);
});
test("swung subdivisions and three against four remain within a bar", () => {
  const events = beatPattern({
    beats: 4,
    division: 2,
    swing: 67,
    poly: 3,
    accents: [2, 1, 1, 0],
  });
  assert.equal(events.filter((e) => e.kind === "poly").length, 3);
  assert.equal(events.find((e) => e.kind === "sub").at, 0.67);
  assert.ok(
    events.every(
      (e, i) => e.at >= 0 && e.at < 4 && (!i || events[i - 1].at <= e.at),
    ),
  );
});
test("daily plan respects coach limits and full duration", () => {
  for (const minutes of [5, 10, 15, 20, 30, 45, 60]) {
    const p = daily([], { minutes, goal: "scales", target: 999 });
    assert.equal(p.minutes, minutes);
    assert.equal(
      p.steps.reduce((n, s) => n + s.minutes, 0),
      minutes,
    );
    assert.ok(p.bpm <= 240 && p.target === 240);
    assert.equal(p.issue, null);
  }
});
test("a missing score cannot earn the clean speed badge", () => {
  const row = {
    target: 160,
    tempo: 160,
    date: Date.now(),
    duration: 80,
    count: 90,
  };
  for (const score of [null, 90])
    assert.equal(
      career([{ ...row, score }], []).badges.find((b) => b.id === "bpm")
        .unlocked,
      score === 90,
    );
});
test("local activity tolerates malformed data and merges by day", (t) => {
  let data = "invalid";
  const old = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: { getItem: () => data, setItem: (_, s) => (data = s) },
  });
  t.after(() => {
    if (old) Object.defineProperty(globalThis, "localStorage", old);
    else delete globalThis.localStorage;
  });
  assert.deepEqual(wins(), []);
  win("notes");
  win("rhythm");
  win("notes");
  assert.equal(wins().length, 1);
  assert.equal(wins()[0].notes, 2);
  assert.equal(wins()[0].rhythm, 1);
});
test("lab reference signals pass through the production analyzers", () => {
  for (const bpm of [60, 100, 240]) {
    const wave = fixture(bpm);
    assert.ok(
      Math.abs(detectPitch(wave.subarray(4800, 6848), 44100).frequency - 110) <
        1,
    );
    assert.ok(
      Math.abs(analyzeRhythm(wave, 44100, bpm, 1).estimatedBpm - bpm) < 1,
    );
  }
});

test("XP boundaries agree with escalating level costs", () => {
  for (const [notes, level] of [
    [39, 1],
    [40, 2],
    [106, 2],
    [107, 3],
  ])
    assert.equal(
      career([], [{ notes, rhythm: 0, day: "2026-12-29" }]).level,
      level,
    );
});
