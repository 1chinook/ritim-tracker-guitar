import test from "node:test";
import assert from "node:assert/strict";
import { compareScoreRecording } from "../dist/score-comparison.js";
import { createEmptyScore } from "../dist/score-document.js";
import { midiToFrequency } from "../dist/pitch.js";

const rate = 16000;
const event = (id, fret) => ({
  id,
  durationTicks: 960,
  notes: fret === null ? [] : [{ string: 1, fret, techniques: [] }],
});

function recording(notes) {
  const samples = new Float32Array(rate * 3);
  for (const [time, midi] of notes) {
    const start = Math.round(time * rate);
    for (let i = 0; i < 0.18 * rate; i++) {
      samples[start + i] =
        0.25 * Math.sin((2 * Math.PI * midiToFrequency(midi) * i) / rate);
    }
  }
  return samples;
}

test("tab comparison follows rests and identifies a changed pitch, a missed note and an extra attack", () => {
  const score = createEmptyScore(120);
  score.events = [
    event("e", 0),
    event("rest", null),
    event("f", 1),
    event("g", 3),
  ];
  const samples = recording([
    [0.2, 64],
    [0.7, 64],
    [1.2, 66],
  ]);
  assert.deepEqual(compareScoreRecording(score, samples, rate), {
    correct: 1,
    wrong: 1,
    missing: 1,
    uncertain: 0,
    extra: 1,
  });
});

test("tab comparison refuses chords and reports silence", () => {
  const score = createEmptyScore(120);
  score.events = [event("first", 0), event("second", 1)];
  assert.throws(
    () => compareScoreRecording(score, recording([]), rate),
    /sessiz/,
  );
  score.events[0].notes.push({ string: 2, fret: 0, techniques: [] });
  assert.throws(
    () => compareScoreRecording(score, recording([[0.2, 64]]), rate),
    /tek sesli/,
  );
});
