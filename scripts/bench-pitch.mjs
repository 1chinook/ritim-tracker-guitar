import { detectPitch, guitarStrings, midiToFrequency } from "../dist/pitch.js";
import assert from "node:assert/strict";
const inputs = [];
for (const rate of [44100, 48000])
  for (const length of [8192, Math.round(rate * 0.08)]) {
    for (const { midi } of guitarStrings)
      for (const amp of [0.15, 0.2, 0.25, 1]) {
        const f = midiToFrequency(midi);
        const s = Float32Array.from({ length }, (_, i) => {
          const t = (i * 2 * Math.PI * f) / rate;
          return (
            0.2 * (amp * Math.sin(t) + Math.sin(2 * t) + 0.06 * Math.sin(3 * t))
          );
        });
        inputs.push([s, rate]);
        assert.ok(Math.abs(detectPitch(s, rate)?.frequency / f - 1) < 0.01);
      }
  }
const ms = [];
for (let i = 0; i < 15; i++) {
  const t = performance.now();
  for (const [s, r] of inputs) detectPitch(s, r);
  ms.push(performance.now() - t);
}
console.log({ correct: inputs.length, medianMs: ms.sort((a, b) => a - b)[7] });
