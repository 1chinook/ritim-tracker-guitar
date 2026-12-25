import binary from "./yin-kernel.js";
import { PitchDetector } from "./vendor/pitchy/index.js";

// Standart gitar akordu: en kalın telden en ince tele, A4 = 440 Hz.
export const guitarStrings = [
  { number: 6, note: "E2", midi: 40 },
  { number: 5, note: "A2", midi: 45 },
  { number: 4, note: "D3", midi: 50 },
  { number: 3, note: "G3", midi: 55 },
  { number: 2, note: "B3", midi: 59 },
  { number: 1, note: "E4", midi: 64 },
];

export function midiToFrequency(midi) {
  return 440 * 2 ** ((midi - 69) / 12);
}

export function describePitch(frequency, selectedMidi = null) {
  if (!Number.isFinite(frequency) || frequency <= 0) return null;
  const fractionalMidi = 69 + 12 * Math.log2(frequency / 440);
  const midi = Math.round(fractionalMidi);
  const names = [
    "C",
    "C♯",
    "D",
    "D♯",
    "E",
    "F",
    "F♯",
    "G",
    "G♯",
    "A",
    "A♯",
    "B",
  ];
  const target =
    selectedMidi === null
      ? guitarStrings.reduce((nearest, string) =>
          Math.abs(string.midi - fractionalMidi) <
          Math.abs(nearest.midi - fractionalMidi)
            ? string
            : nearest,
        )
      : guitarStrings.find((string) => string.midi === selectedMidi);
  if (!target) return null;
  return {
    frequency,
    midi,
    note: `${names[((midi % 12) + 12) % 12]}${Math.floor(midi / 12) - 1}`,
    target,
    targetFrequency: midiToFrequency(target.midi),
    cents: 100 * (fractionalMidi - target.midi),
  };
}

function loadKernel() {
  try {
    const bytes = Uint8Array.from(atob(binary), (c) => c.charCodeAt(0));
    return new WebAssembly.Instance(new WebAssembly.Module(bytes)).exports;
  } catch {
    return null;
  }
}
const kernel = loadKernel();
const pair = kernel && new Float64Array(kernel.memory.buffer, 0, 2);
// 40, 60 ve 80 ms pencereleri dönüşümlü kullanılır. SIMD belleği ardışık
// çağrılar arasında paylaşılır, her analiz kendi örneklerini baştan yazar.
const workspaces = [];
function buffers(size, max) {
  for (const workspace of workspaces) {
    if (
      workspace.samples.length === size &&
      workspace.difference.length === max + 1
    )
      return workspace;
  }
  const simd = kernel && 16 + size * 4 <= kernel.memory.buffer.byteLength;
  const result = {
    samples: simd
      ? new Float32Array(kernel.memory.buffer, 16, size)
      : new Float32Array(size),
    difference: new Float64Array(max + 1),
    simd,
  };
  if (size <= 16380) {
    if (workspaces.length === 3) workspaces.shift();
    workspaces.push(result);
  }
  return result;
}
// Baskın ikinci harmonik şüphesinde çift periyodu McLeod ile doğrula.
function checkOctave(workspace, rate, frequency, period, center) {
  const { samples, difference } = workspace;
  if (difference[period] + 0.025 >= center) return null;
  if (!workspace.detector) {
    workspace.detector = PitchDetector.forFloat32Array(samples.length);
    workspace.detector.clarityThreshold = 0.98;
  }
  const [fundamental, clarity] = workspace.detector.findPitch(samples, rate);
  if (
    fundamental >= 65 &&
    clarity >= 0.92 &&
    Math.abs(1200 * Math.log2((2 * fundamental) / frequency)) < 35
  )
    return { frequency: fundamental, confidence: 1 - difference[period] };
  return null;
}

// 40 ms önizleme için en az dört periyot ve nota sınırlarına güvenli mesafe.
export function reliablePreview(pitch) {
  if (!pitch || pitch.confidence < 0.985 || pitch.frequency < 100) return null;
  const midi = 69 + 12 * Math.log2(pitch.frequency / 440);
  return Math.abs(midi - Math.round(midi)) <= 0.35 ? pitch : null;
}

// YIN farklarını kümülatif ortalamayla normalize edip ilk güvenilir çukuru seç.
export function detectPitch(input, sampleRate) {
  if (!Number.isFinite(sampleRate) || sampleRate < 8000 || input.length < 1024)
    return null;
  const stride = Math.max(1, Math.floor(sampleRate / 12000));
  const rate = sampleRate / stride;
  const size = Math.floor(input.length / stride);
  const maximumLag = Math.min(Math.ceil(rate / 65), Math.floor(size / 2));
  const workspace = buffers(size, maximumLag);
  const { samples, difference, simd } = workspace;
  let energy = 0;
  let mean = 0;
  for (let index = 0; index < samples.length; index++) {
    samples[index] = input[index * stride];
    mean += samples[index];
  }
  mean /= samples.length;
  for (let index = 0; index < samples.length; index++) {
    samples[index] -= mean;
    energy += samples[index] ** 2;
  }
  if (
    !Number.isFinite(energy) ||
    !samples.length ||
    Math.sqrt(energy / samples.length) < 0.008
  )
    return null;

  const minimumLag = Math.max(2, Math.floor(rate / 1200));
  const windowSize = size - maximumLag - 1;
  let cumulative = 0,
    computed = 0;
  function extend(end) {
    while (computed < end) {
      const lag = ++computed;
      let sum = 0;
      if (simd) {
        if (lag % 2) kernel.pair(lag * 4, windowSize * 4);
        sum = pair[(lag - 1) % 2];
      } else {
        for (let i = 0; i < windowSize; i++)
          sum += (samples[i] - samples[i + lag]) ** 2;
      }
      cumulative += sum;
      difference[lag] = cumulative > 0 ? (sum * lag) / cumulative : 1;
    }
  }
  // Stop at the first YIN trough. Only a possible octave needs further lags.
  for (let lag = minimumLag; lag < maximumLag; lag++) {
    extend(lag + 1);
    if (
      difference[lag] >= 0.15 ||
      (lag + 1 < maximumLag && difference[lag + 1] < difference[lag])
    )
      continue;
    const left = difference[lag - 1];
    const center = difference[lag];
    const right = difference[lag + 1];
    const curvature = left - 2 * center + right;
    const offset = curvature === 0 ? 0 : (left - right) / (2 * curvature);
    const frequency = rate / (lag + Math.max(-1, Math.min(1, offset)));
    if (frequency < 65 || frequency > 1200) return null;
    if (center > 0.025) {
      const period = Math.round((2 * rate) / frequency);
      if (period <= maximumLag) {
        extend(period);
        const corrected = checkOctave(
          workspace,
          rate,
          frequency,
          period,
          center,
        );
        if (corrected) return corrected;
      }
    }
    return { frequency, confidence: 1 - center };
  }
  return null;
}
