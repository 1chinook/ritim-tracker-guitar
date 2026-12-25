import { detectPitch, reliablePreview } from "./pitch.js";
import { GuitarInput, measureInput } from "./guitar-input.js";

export class LiveTuner {
  running = false;
  generation = 0;
  timer = null;
  context = null;
  constructor({ onPitch, onEnded, onLevel, onInputReady = () => {} }) {
    this.onPitch = onPitch;
    this.onEnded = onEnded;
    this.onInputReady = onInputReady;
    this.input = new GuitarInput({
      onLevel,
      onEnded: () => {
        this.stop();
        this.onEnded();
      },
    });
  }
  async start(options) {
    this.stop();
    const generation = this.generation;
    this.running = true;
    try {
      const info = await this.input.open(options);
      if (!info || generation !== this.generation) return;
      this.context = this.input.context;
      this.onInputReady(info);
      const analyser = this.input.analyser;
      analyser.fftSize = 8192;
      const samples = new Float32Array(analyser.fftSize);
      const rate = this.context.sampleRate;
      let first = true,
        busy = false,
        preview = false;
      const deliver = (pitch) => {
        busy = false;
        if (generation === this.generation)
          this.onPitch(preview ? reliablePreview(pitch) : pitch);
      };
      try {
        const worker = new Worker(
          new URL("./tuner-worker.js", import.meta.url),
          { type: "module" },
        );
        this.worker = worker;
        worker.onmessage = ({ data }) => {
          if (this.worker === worker) deliver(data);
        };
        worker.onerror = (event) => {
          event.preventDefault();
          if (this.worker === worker) {
            worker.terminate();
            this.worker = null;
            busy = false;
          }
        };
      } catch {
        this.worker = null;
      }
      this.timer = setInterval(() => {
        if (generation !== this.generation || busy) return;
        analyser.getFloatTimeDomainData(samples);
        preview = first;
        first = false;
        const windowSamples = preview
          ? samples.subarray(-Math.round(rate * 0.04))
          : samples;
        if (
          options?.threshold &&
          measureInput(windowSamples).db < 20 * Math.log10(options.threshold)
        )
          return deliver(null);
        if (this.worker) {
          busy = true;
          this.worker.postMessage({ samples: windowSamples, rate });
        } else deliver(detectPitch(windowSamples, rate));
      }, 60);
    } catch (error) {
      if (generation === this.generation) {
        this.stop();
        throw error;
      }
    }
  }
  stop() {
    this.running = false;
    this.generation++;
    clearInterval(this.timer);
    this.worker?.terminate();
    this.worker = null;
    this.input.close();
    this.context = null;
  }
}
