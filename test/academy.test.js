import { test } from "node:test";
import assert from "node:assert/strict";
import { lesson } from "../dist/academy-coach.js";
import { putTake } from "../dist/academy-store.js";
import { migrateLegacyDraft } from "../dist/score-document.js";
import { createReference } from "../dist/practice-session.js";
const n = { string: 2, fret: 2 };
const before = { time: 0, notes: [n], status: "correct" };
for (const [kind, row] of Object.entries({
  early: { status: "early" },
  late: { status: "late" },
  strings: { notes: [{ ...n, string: 6 }] },
  position: { notes: [{ ...n, fret: 22 }] },
  chords: { notes: [n, n] },
  speed: { time: 0.15 },
  rhythm: { status: "missing" },
}))
  test("Academy " + kind, () => {
    const plan = lesson(
      [before, { notes: [n], time: 1, status: "wrong", ...row }],
      100,
    );
    assert.equal(plan.kind, kind);
    assert.ok(plan.bpm < 100);
    const score = migrateLegacyDraft({
      version: 1,
      bpm: plan.bpm,
      notes: plan.notes.map((note) => ({ ...note, beats: 1 })),
    });
    assert.equal(createReference(score).notes.length, 8);
  });
test("Academy respects the tempo floor and input", () => {
  assert.equal(lesson([], 30).bpm, 30);
  assert.deepEqual(lesson(null), lesson([]));
});
test("Incomplete takes fail before opening storage", async () => {
  await assert.rejects(putTake({ id: "x" }), TypeError);
});

test("Invalid take timestamps fail before storage", async () => {
  await assert.rejects(
    putTake({ id: "x", at: NaN, blob: new Blob(["x"]) }),
    TypeError,
  );
});
test("Simultaneous recorded targets form a chord without changing replay", () => {
  const rows = [
    before,
    { time: 0, notes: [{ ...n, string: 5 }], status: "wrong" },
  ];
  assert.equal(lesson(rows).kind, "chords");
  assert.equal(before.notes.length, 1);
});
