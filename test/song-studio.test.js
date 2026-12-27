import test from "node:test";
import assert from "node:assert/strict";
import { createEmptyScore } from "../dist/score-document.js";
import { compileScore } from "../dist/score-timeline.js";
import { passage, sections, takeResult } from "../dist/song-studio.js";

test("passage clips tails, preserves rests and rejects inverted or missing bars", () => {
  const score = createEmptyScore(120);
  score.events = [4320, 3840].map((durationTicks, i) => ({
    id: "e" + i,
    durationTicks,
    notes: [{ string: 1, fret: 0, techniques: [] }],
  }));
  const timeline = compileScore(score);
  const clip = passage(score, timeline, 2, 2);
  assert.deepEqual(
    clip.score.events.map((e) => [e.durationTicks, e.notes.length]),
    [
      [480, 0],
      [3360, 1],
    ],
  );
  assert.equal(passage(score, timeline, 3, 3).end, 8160);
  assert.equal(score.events[0].notes.length, 1);
  for (const args of [
    [0, 1],
    [2, 1],
    [1, 4],
    [1, 1.5],
  ])
    assert.throws(() => passage(score, timeline, ...args), RangeError);
});
test("automatic groups include the partial last section", () => {
  assert.deepEqual(sections(4), []);
  assert.deepEqual(sections(6), [
    { first: 1, last: 4 },
    { first: 5, last: 6 },
  ]);
});
const hit = (measure, offset = 0, status = "correct") => ({
  target: { measure },
  offset,
  status,
});
test("only clean completed takes advance, capped at original speed", () => {
  const rows = [hit(1, -0.055), hit(2, 0.055)];
  assert.equal(takeResult(rows, true, 80, 120).next, 85);
  assert.equal(takeResult(rows, true, 118, 120).next, 120);
  assert.equal(takeResult(rows, false, 80, 120).next, 80);
  assert.equal(
    takeResult([...rows, { status: "extra" }], true, 80, 120).next,
    80,
  );
});
test("tricky bar uses absolute bar numbers and skips unreached targets", () => {
  const rows = [hit(8, 0.056), hit(5, 0, "wrong"), hit(8, null, "missing")];
  assert.deepEqual(takeResult(rows, true, 80, 120), { weak: 8, next: 80 });
  assert.deepEqual(takeResult(rows, false, 80, 120), { weak: 5, next: 80 });
});
