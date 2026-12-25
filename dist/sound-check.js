import { median } from "./rhythm.js";

export function noiseProfile(samples, rate) {
  const levels = [],
    size = Math.round(rate * 0.02);
  for (let i = 0; i + size <= samples.length; i += size) {
    let sum = 0;
    for (let j = i; j < i + size; j++) sum += samples[j] ** 2;
    levels.push(Math.sqrt(sum / size));
  }
  levels.sort((a, b) => a - b);
  const floor = levels[Math.floor(levels.length * 0.9)];
  if (
    levels.length < 40 ||
    !(floor > 0 && floor < 0.025) ||
    levels.at(-1) > Math.max(0.01, floor * 4)
  )
    return null;
  return {
    db: Math.round(20 * Math.log10(floor)),
    threshold: Math.max(0.006, floor * 2.5),
  };
}

// Windowed sweep for matching the speaker return on the input audio clock.
export function probe(rate) {
  return Float32Array.from({ length: Math.round(rate * 0.024) }, (_, i) => {
    const t = i / rate;
    return (
      0.075 *
      Math.sin((Math.PI * t) / 0.024) ** 2 *
      Math.sin(2 * Math.PI * t * (600 + (850 * t) / 0.024))
    );
  });
}
export function estimateDelay(samples, rate, starts) {
  const pulse = probe(rate),
    stride = Math.max(1, Math.floor(rate / 12000));
  let energy = 0;
  for (let j = 0; j < pulse.length; j += stride) energy += pulse[j] ** 2;
  const delays = [];
  for (const start of starts) {
    let best = 0.38,
      offset = null;
    for (
      let i = start;
      i <= start + 0.35 * rate && i + pulse.length <= samples.length;
      i += stride
    ) {
      let dot = 0,
        power = 0;
      for (let j = 0; j < pulse.length; j += stride) {
        const v = samples[i + j];
        dot += v * pulse[j];
        power += v * v;
      }
      const score = Math.abs(dot) / Math.sqrt(power * energy);
      if (power > energy * 0.00001 && score > best) {
        best = score;
        offset = (i - start) / rate;
      }
    }
    if (offset === null) return null;
    delays.push(offset);
  }
  if (delays.length !== 3 || Math.max(...delays) - Math.min(...delays) > 0.012)
    return null;
  return Math.round(median(delays) * 1000);
}

export function alignReference(reference, delayMs) {
  if (!reference || !Number.isFinite(delayMs) || delayMs <= 0 || delayMs > 350)
    return reference;
  const offset = delayMs / 1000;
  return {
    ...reference,
    duration: reference.duration + offset,
    notes: reference.notes.map((note) => ({
      ...note,
      time: note.time + offset,
    })),
  };
}

export async function collectCheck(input, latency, signal) {
  const context = input.context;
  if (!context.audioWorklet) throw new Error("unsupported");
  await context.audioWorklet.addModule(
    new URL("./session-input-worklet.js", import.meta.url),
  );
  if (signal.aborted) return null;
  const rate = context.sampleRate,
    start = Math.ceil((context.currentTime + 0.2) * rate);
  const starts = latency
    ? [0, 0.52, 1.11].map((t) => Math.round(t * rate))
    : [];
  const samples = new Float32Array(Math.ceil((latency ? 1.55 : 1.6) * rate));
  const node = new AudioWorkletNode(context, "session-input");
  const sources = [];
  try {
    input.analyser.connect(node);
    node.connect(context.destination);
    if (latency) {
      const wave = probe(rate),
        buffer = context.createBuffer(1, wave.length, rate);
      buffer.copyToChannel(wave, 0);
      for (const frame of starts) {
        const source = context.createBufferSource();
        source.buffer = buffer;
        source.connect(context.destination);
        sources.push(source);
        source.start((start + frame) / rate);
      }
    }
    const complete = await new Promise((resolve) => {
      const timeout = setTimeout(() => finish(false), 4500);
      function finish(done) {
        clearTimeout(timeout);
        resolve(done);
      }
      signal.addEventListener("abort", () => finish(false), { once: true });
      node.port.onmessage = ({ data }) => {
        const from = data.frame - start;
        if (from >= samples.length) return finish(true);
        if (from + data.samples.length <= 0) return;
        samples.set(
          data.samples.subarray(Math.max(0, -from), samples.length - from),
          Math.max(0, from),
        );
      };
    });
    if (!complete) return null;
    return latency
      ? estimateDelay(samples, rate, starts)
      : noiseProfile(samples, rate);
  } finally {
    node.port.close();
    node.disconnect();
    for (const source of sources) source.disconnect();
  }
}
