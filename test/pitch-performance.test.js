import test from "node:test";
import assert from "node:assert/strict";
import binary from "../dist/yin-kernel.js";
import { detectPitch, midiToFrequency } from "../dist/pitch.js";
import { PracticeSession } from "../dist/practice-session.js";

test("SIMD ve JavaScript farklı pencere boylarında aynı sonucu verir", async () => {
  assert.ok(WebAssembly.validate(Buffer.from(binary, "base64")));
  const native = globalThis.WebAssembly;
  let fallback;
  try {
    globalThis.WebAssembly = undefined;
    fallback = await import("../dist/pitch.js?fallback");
  } finally {
    globalThis.WebAssembly = native;
  }
  for (const rate of [44100, 48000, 96000])
    for (const length of [
      8192,
      Math.round(rate * 0.04),
      Math.round(rate * 0.08),
    ])
      for (const midi of [40, 45, 53, 64, 70]) {
        const s = Float32Array.from({ length }, (_, i) => {
          const t = (i * 2 * Math.PI * midiToFrequency(midi)) / rate;
          return (
            0.2 * (0.2 * Math.sin(t) + Math.sin(2 * t) + 0.06 * Math.sin(3 * t))
          );
        });
        assert.deepEqual(detectPitch(s, rate), fallback.detectPitch(s, rate));
        s.fill(0);
        assert.equal(detectPitch(s, rate), null);
        s[0] = NaN;
        assert.equal(detectPitch(s, rate), null);
      }
});

test("Canlı önizleme kalın Mi için bekler ve kesin raporu değiştirmez", () => {
  for (const midi of [40, 45, 64]) {
    const x = Float32Array.from(
      { length: 4800 },
      (_, i) =>
        0.2 * Math.sin((2 * Math.PI * midiToFrequency(midi) * i) / 48000),
    );
    const options = { bpm: 120, density: 1 };
    const live = new PracticeSession(48000, { ...options, live: true });
    const offline = new PracticeSession(48000, options);
    live.push(x.subarray(0, 2400), 0);
    assert.equal(live.report().preview?.midi, midi === 40 ? undefined : midi);
    assert.equal(live.report().latest, undefined);
    live.push(x.subarray(2400), 0.05);
    offline.push(x, 0);
    assert.deepEqual(live.report(true), offline.report(true));
  }
});
