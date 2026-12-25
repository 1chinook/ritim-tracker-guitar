import test from "node:test";
import assert from "node:assert/strict";
import { midiToFrequency } from "../dist/pitch.js";
import { createEmptyScore } from "../dist/score-document.js";
import { createCalibration, parseCalibration } from "../dist/calibration.js";
import { createPitchLearning } from "../dist/pitch-learning.js";
import {
  coachingFocus,
  createReference,
  createWarmup,
  fretPositions,
  PracticeSession,
} from "../dist/practice-session.js";

const rate = 48000;

test("Pena gürültüsünde kare hizası ve paket boyutu nota sonucunu değiştirmez", () => {
  const reference = createReference(createWarmup(83));
  for (const sampleRate of [44100, 48000]) {
    const signal = new Float32Array(sampleRate * 6);
    for (const note of reference.notes) {
      const start = Math.round(note.time * sampleRate);
      for (let i = 0; i < sampleRate * 0.16; i++) {
        const transient = i < sampleRate * 0.014 ? 0.25 * Math.sin(i * i) : 0;
        signal[start + i] =
          transient +
          0.2 * Math.sin((2 * Math.PI * note.frequency * i) / sampleRate);
      }
    }
    for (let ms = 0; ms < 10; ms++) {
      const session = new PracticeSession(sampleRate, { bpm: 83, reference });
      const delay = Math.round((ms * sampleRate) / 1000);
      session.push(new Float32Array(delay), 0);
      const packet = ms % 2 ? 1973 : sampleRate * 0.04;
      for (let i = 0; i < signal.length; i += packet)
        session.push(signal.subarray(i, i + packet), (i + delay) / sampleRate);
      const live = session.report();
      assert.equal(live.song.correct, 8, `${sampleRate} Hz, ${ms} ms`);
      assert.equal(live.attackCount, 8);
      assert.equal(session.report(true).song.correct, 8);
    }
  }
});

test("Tek başına pena gürültüsü hedef notaya dönüşmez", () => {
  const reference = createReference(createWarmup(83));
  const session = new PracticeSession(rate, { bpm: 83, reference });
  session.push(
    Float32Array.from({ length: rate / 5 }, (_, i) =>
      i < rate * 0.014 ? 0.25 * Math.sin(i * i) : 0,
    ),
    0,
  );
  assert.equal(session.report(true).song.uncertain, 1);
});

test("Düzeltilen nota yeni seansta ve raporda uygulanır, ham ölçüm korunur", () => {
  const values = new Map();
  const storage = () => ({
    getItem: (key) => values.get(key),
    setItem: (key, value) => values.set(key, value),
  });
  const profile = createPitchLearning(storage);
  const exercise = createReference(createWarmup(120));
  function play(model) {
    const session = new PracticeSession(rate, {
      bpm: 120,
      reference: exercise,
      predictPitch: model.forSession(),
    });
    feed(
      session,
      [
        [0.02, 47],
        [0.52, 47],
      ],
      1,
    );
    return session;
  }
  const original = play(profile).report(true);
  assert.equal(original.song.wrong, 1);
  const file = createCalibration(original, { audioName: "practice.wav" });
  const row = file.entries[0];
  row.correction = { kind: "note", time: 0.02, string: 5, fret: 0 };
  profile.update(file);
  profile.update(parseCalibration(JSON.stringify(file)));
  assert.equal(profile.count, 1);
  const predict = profile.forSession();
  assert.equal(predict({ ...row.detected, shape: [100, 100, 100] }), 47);
  assert.equal(predict({ ...row.detected, cents: 30 }), 47);
  const next = play(createPitchLearning(storage));
  assert.equal(next.report().song.correct, 2);
  const result = next.report(true);
  assert.equal(result.song.wrong, 0);
  const exported = createCalibration(result, { audioName: "next.wav" });
  const reopened = parseCalibration(JSON.stringify(exported));
  assert.equal(reopened.entries[0].detected.midi, 47);
  assert.equal(reopened.entries[0].detected.learnedMidi, 45);
  assert.equal(reopened.entries[1].detected.learnedMidi, undefined);
  profile.update(reopened);
  assert.equal(profile.count, 1);
  row.correction = null;
  profile.update(file);
  assert.equal(play(profile).report(true).song.wrong, 1);
});

test("Eski dosyalar, çelişen düzeltmeler, farklı akort ve depolama engeli", () => {
  const model = createPitchLearning(() => {
    throw new Error("blocked");
  });
  const file = createCalibration(
    {
      bpm: 120,
      duration: 1,
      allAttacks: [
        { time: 0.1, midi: 47, cents: -10 },
        { time: 0.5, midi: null },
      ],
    },
    { audioName: "old.wav" },
  );
  const correction = { kind: "note", time: 0.1, string: 5, fret: 0 };
  file.entries[0].correction = correction;
  file.entries[1].correction = { ...correction, time: 0.5 };
  model.update(file);
  assert.equal(model.count, 1);
  assert.equal(model.persistent, false);
  const raw = { midi: 47, cents: -11 };
  assert.equal(model.forSession()(raw), 45);
  assert.equal(model.forSession()({ ...raw, cents: 0 }), 47);
  assert.equal(model.forSession([64, 59, 55, 50, 45, 38])(raw), 47);
  model.update({
    ...file,
    id: "second",
    entries: [{ ...file.entries[0], correction: { ...correction, fret: 2 } }],
  });
  assert.equal(model.forSession()(raw), 47);
});
function feed(session, attacks, duration) {
  const samples = new Float32Array(Math.round(duration * rate));
  for (const [time, midi] of attacks) {
    const start = Math.round(time * rate);
    const length = Math.round(0.16 * rate);
    for (
      let index = 0;
      index < length && start + index < samples.length;
      index++
    ) {
      samples[start + index] +=
        0.2 * Math.sin((2 * Math.PI * midiToFrequency(midi) * index) / rate);
    }
  }
  for (let index = 0; index < samples.length; index += 1973)
    session.push(samples.subarray(index, index + 1973), index / rate);
}

test("Canlı parçalar düşük gitar notasını, tempoyu ve tutarlılığı korur", () => {
  const session = new PracticeSession(rate, { bpm: 120, density: 1 });
  feed(
    session,
    Array.from({ length: 8 }, (_, index) => [0.2 + index * 0.5, 40]),
    4,
  );
  const live = session.report();
  assert.equal(Math.round(live.rhythm.estimatedBpm), 120);
  assert.equal(live.rhythm.consistencyScore, 100);
  assert.equal(live.latest.midi, 40);
  assert.equal(live.attackCount, 8);
  assert.deepEqual(fretPositions(45), [
    { string: 5, fret: 0 },
    { string: 6, fret: 5 },
  ]);
});

test("Referans ilk susu korur ve yanlış, eksik, fazla, erken ve geç vuruşları ayırır", () => {
  const score = createEmptyScore(120);
  score.events = [
    { id: "rest", durationTicks: 960, notes: [] },
    ...createWarmup(120).events.slice(0, 4),
  ];
  const reference = createReference(score);
  const session = new PracticeSession(rate, { bpm: 120, reference });
  feed(
    session,
    [
      [0.23, 45],
      [0.57, 45],
      [0.93, 53],
      [2.01, 50],
    ],
    2.6,
  );
  const { song } = session.report(true);
  assert.equal(song.correct, 2);
  assert.equal(song.wrong, 1);
  assert.equal(song.missing, 1);
  assert.equal(song.extra, 1);
  assert.equal(song.early, 1);
  assert.equal(song.late, 1);
  assert.equal(coachingFocus(session.report(true)), "notes");
});

test("Sessiz seans tempo uydurmaz ve desteklenmeyen referansı reddeder", () => {
  const score = createWarmup(120);
  const session = new PracticeSession(rate, { bpm: 120, density: 1 });
  feed(session, [], 3);
  const result = session.report(true);
  assert.equal(result.rhythm, null);
  assert.equal(result.attackCount, 0);
  assert.equal(coachingFocus(result), "signal");
  score.events[0].notes.push({ string: 6, fret: 0, techniques: [] });
  assert.throws(() => createReference(score), /tek ses/);
});
