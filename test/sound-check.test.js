import test from "node:test";
import assert from "node:assert/strict";
import {
  noiseProfile,
  estimateDelay,
  probe,
  alignReference,
} from "../dist/sound-check.js";
import {
  PracticeSession,
  createWarmup,
  createReference,
} from "../dist/practice-session.js";

for (const rate of [44100, 48000]) {
  test("Three attenuated, inverted returns at " + rate, () => {
    const signal = Float32Array.from(
      { length: rate * 2 },
      (_, i) => 0.0008 * Math.sin((2 * Math.PI * 50 * i) / rate),
    );
    const starts = [0, 0.5, 1.1].map((x) => Math.round(x * rate));
    const pulse = probe(rate);
    function add(index, ms) {
      const at = starts[index] + Math.round((rate * ms) / 1000);
      pulse.forEach((v, i) => (signal[at + i] -= v * 0.12));
    }
    add(0, 96);
    add(1, 98);
    assert.equal(estimateDelay(signal, rate, starts), null);
    add(2, 97);
    assert.equal(estimateDelay(signal, rate, starts), 97);
    signal.fill(0, starts[2]);
    add(2, 160);
    assert.equal(estimateDelay(signal, rate, starts), null);
  });
  test(
    "Noise gate and reference timing keep original recording time at " + rate,
    () => {
      const profile = noiseProfile(new Float32Array(rate).fill(0.009), rate);
      assert.equal(profile.db, -41);
      const ref = createReference(createWarmup(120));
      const session = new PracticeSession(rate, {
        bpm: 120,
        density: 1,
        threshold: profile.threshold,
        reference: alignReference(ref, 100),
      });
      const wave = Float32Array.from({ length: rate }, (_, i) =>
        i < rate * 0.05
          ? 0.01
          : i >= rate * 0.1 && i < rate * 0.3
            ? 0.15 * Math.sin((2 * Math.PI * 110 * i) / rate)
            : 0,
      );
      session.push(wave, 0);
      const report = session.report(true);
      assert.equal(report.attackCount, 1);
      assert.equal(report.song.correct, 1);
      assert.equal(report.song.late, 0);
      assert.equal(report.latest.midi, 45);
      assert.ok(report.latest.confidence > 0.95);
      assert.equal(ref.notes[0].time, 0);
      assert.equal(report.envelope.length, 100);
      assert.ok(report.envelope[11] > 0.05);
    },
  );
}
test("Invalid room samples and unsafe delays are ignored", () => {
  const samples = new Float32Array(48000);
  assert.equal(noiseProfile(samples, 48000), null);
  assert.equal(noiseProfile(samples.fill(0.1), 48000), null);
  samples.fill(0.003);
  samples.fill(0.12, 4000, 6000);
  assert.equal(noiseProfile(samples, 48000), null);
  const ref = createReference(createWarmup(80));
  for (const delay of [0, NaN, 351, -23])
    assert.equal(alignReference(ref, delay), ref);
  assert.equal(alignReference(null, 80), null);
});
