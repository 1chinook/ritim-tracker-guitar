import test from "node:test";
import assert from "node:assert/strict";
import {
  createTimeline,
  validateNotes,
  exportTextTab,
} from "../dist/tab-model.js";

const exercise = [
  { string: 5, fret: 0, beats: 1 },
  { string: null, fret: null, beats: 0.5 },
  { string: 5, fret: 12, beats: 2 },
];

test("Nota ve sus süreleri BPM'ye göre zaman çizelgesine dönüşür", () => {
  const events = createTimeline(exercise, 120);
  assert.deepEqual(
    events.map(({ start, duration }) => [start, duration]),
    [
      [0, 0.5],
      [0.5, 0.25],
      [0.75, 1],
    ],
  );
  assert.equal(events[0].frequency, 110);
  assert.equal(events[1].frequency, null);
  assert.equal(events[2].frequency, 220);
  assert.deepEqual(exercise[0], { string: 5, fret: 0, beats: 1 });
});

test("BPM ikiye katlandığında egzersiz süresi yarıya iner", () => {
  const slow = createTimeline(exercise, 60).at(-1);
  const fast = createTimeline(exercise, 120).at(-1);
  assert.equal(slow.start + slow.duration, 2 * (fast.start + fast.duration));
});

test("Sınır dışı tel, perde, süre ve BPM kabul edilmez", () => {
  for (const note of [
    { string: 7, fret: 0, beats: 1 },
    { string: 1, fret: 25, beats: 1 },
    { string: 1, fret: 1.5, beats: 1 },
    { string: null, fret: 0, beats: 1 },
    { string: 1, fret: 0, beats: 0 },
  ]) {
    assert.throws(() => validateNotes([note]));
  }
  assert.throws(() => validateNotes(Array(129).fill(exercise[0])));
  assert.throws(() => createTimeline(exercise, NaN));
  assert.throws(() => createTimeline(exercise, 0));
  assert.deepEqual(createTimeline([], 90), []);
});

test("Metin tabında tel sırası, çift basamaklı perde ve süreler korunur", () => {
  const text = exportTextTab(exercise);
  const rows = text.split("\n");
  assert.equal(rows[0], "e|--------|");
  assert.equal(rows[4], "A|-0----12|");
  assert.ok(text.includes("Beats: 1 / 0.5 / 2"));
});
