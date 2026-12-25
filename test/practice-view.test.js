import test from "node:test";
import assert from "node:assert/strict";
import { createHistory } from "../dist/session-history.js";
import { pulseData } from "../dist/practice-view.js";

const example = {
  attackCount: 5,
  bpm: 80,
  rhythm: { estimatedBpm: 79.8, consistencyScore: 97 },
  duration: 4.2,
  filename: "private.wav",
};

test("Özetler tekrar yazılmaz, son 30 kayıt korunur ve ses bilgisi saklanmaz", () => {
  let stored;
  const storage = () => ({
    getItem: () => stored,
    setItem: (_, value) => (stored = value),
    removeItem: () => (stored = null),
  });
  const history = createHistory(storage);
  history.add({ ...example, attackCount: 0 });
  history.add(example);
  history.add(example);
  assert.equal(history.entries.length, 1);
  assert.ok(!stored.includes("private"));
  for (let i = 0; i < 31; i++)
    history.add({ ...example, bpm: 90 + i, rhythm: null });
  const restored = createHistory(storage);
  assert.equal(restored.entries.length, 30);
  assert.equal(restored.entries[0].target, 91);
  assert.equal(restored.entries.at(-1).score, null);
  restored.clear();
  assert.equal(createHistory(storage).entries.length, 0);
  stored = '[{"date":"invalid"}]';
  assert.equal(createHistory(storage).entries.length, 0);
});

test("Depolama engeli ve bozuk JSON seansı engellemez", () => {
  for (const storage of [
    () => {
      throw Error();
    },
    () => ({
      getItem: () => "{",
      setItem: () => {
        throw Error();
      },
    }),
  ]) {
    const history = createHistory(storage);
    history.add(example);
    assert.equal(history.persistent, false);
    assert.equal(history.entries[0].tempo, 80);
    history.clear();
    assert.equal(history.entries.length, 0);
  }
});

test("Vuruş çizgisi ilk vuruşa, yoğunluğa ve referans suslarına uyar", () => {
  const report = {
    bpm: 120,
    duration: 1.2,
    attacks: [{ time: 0.1 }, { time: 1.08 }],
  };
  const free = pulseData(report, null, 0.1, 2);
  assert.equal(free.offset, -20);
  assert.equal(free.span, 1);
  assert.equal(free.attacks.length, 1);
  const song = pulseData(
    report,
    { notes: [{ time: 0.5 }, { time: 1 }, { time: 2 }] },
    0,
    2,
  );
  assert.deepEqual(song.ticks, [0.5, 1]);
  assert.equal(song.offset, 80);
  assert.equal(pulseData(null, null, 0, 1).offset, null);
});
