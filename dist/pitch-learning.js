import { standardTuning } from "./score-document.js";

const storageKey = "ritim-pitch-examples-v1";
const maxExamples = 4096;

// Correlation at fractions of a period captures harmonic balance without storing audio.
export function toneShape(samples, rate, frequency) {
  const period = rate / frequency;
  const result = [];
  for (const fraction of [0.25, 0.5, 1 / 3]) {
    const lag = Math.round(period * fraction);
    let product = 0;
    let energy = 0;
    for (let i = lag; i < samples.length; i++) {
      const a = samples[i];
      const b = samples[i - lag];
      product += 2 * a * b;
      energy += a * a + b * b;
    }
    result.push(energy ? Math.round((100 * product) / energy) : 0);
  }
  return result;
}

export function validShape(shape) {
  return (
    Array.isArray(shape) &&
    shape.length === 3 &&
    shape.every((value) => Number.isInteger(value) && Math.abs(value) <= 100)
  );
}

const validMidi = (value) =>
  Number.isInteger(value) && value >= 0 && value <= 127;
function validExample(example) {
  return (
    example &&
    typeof example.session === "string" &&
    /^[a-zA-Z0-9-]{1,64}$/.test(example.session) &&
    Number.isSafeInteger(example.row) &&
    example.row > 0 &&
    Array.isArray(example.tuning) &&
    example.tuning.length === 6 &&
    example.tuning.every(validMidi) &&
    validMidi(example.input) &&
    validMidi(example.output) &&
    Number.isInteger(example.cents) &&
    Math.abs(example.cents) <= 50 &&
    (example.shape === null || validShape(example.shape))
  );
}

function examplesFor(document) {
  const examples = [];
  for (const { id, detected, correction } of document.entries) {
    if (
      correction?.kind !== "note" ||
      detected?.midi == null ||
      detected.cents == null ||
      Math.abs(correction.time - detected.time) > 0.12
    )
      continue;
    examples.push({
      session: document.id,
      row: id,
      tuning: document.tuning,
      input: detected.midi,
      cents: detected.cents,
      shape: detected.shape ?? null,
      output: document.tuning[correction.string - 1] + correction.fret,
    });
  }
  return examples;
}

export function createPitchLearning(getStorage = () => localStorage) {
  let examples = [];
  let persistent = true;
  function read() {
    try {
      const saved = JSON.parse(getStorage().getItem(storageKey) ?? "[]");
      if (
        Array.isArray(saved) &&
        saved.length <= maxExamples &&
        saved.every(validExample)
      )
        examples = saved;
    } catch {
      persistent = false;
    }
  }
  read();

  return {
    get count() {
      return examples.length;
    },
    get persistent() {
      return persistent;
    },
    clear() {
      examples = [];
      try {
        getStorage().removeItem(storageKey);
        persistent = true;
      } catch {
        persistent = false;
      }
    },
    update(document) {
      if (persistent) read();
      const incoming = examplesFor(document);
      // Reopening a file or reverting a correction replaces that session's evidence.
      examples = examples
        .filter((item) => item.session !== document.id)
        .concat(incoming)
        .slice(-maxExamples);
      try {
        getStorage().setItem(storageKey, JSON.stringify(examples));
        persistent = true;
      } catch {
        persistent = false;
      }
    },
    forSession(tuning = standardTuning) {
      if (persistent) read();
      const byPitch = new Map();
      for (const example of examples) {
        if (!example.tuning.every((pitch, index) => pitch === tuning[index]))
          continue;
        if (!byPitch.has(example.input)) byPitch.set(example.input, []);
        byPitch.get(example.input).push(example);
      }
      return (attack) => {
        const candidates = byPitch.get(attack.midi);
        if (!candidates) return attack.midi;
        const outputs = new Set();
        for (const example of candidates) {
          const delta = Math.abs(attack.cents - example.cents);
          if (delta > (example.shape ? 8 : 3)) continue;
          if (
            example.shape &&
            !example.shape.every(
              (value, index) => Math.abs(value - attack.shape[index]) <= 12,
            )
          )
            continue;
          outputs.add(example.output);
        }
        return outputs.size === 1 ? outputs.values().next().value : attack.midi;
      };
    },
  };
}
