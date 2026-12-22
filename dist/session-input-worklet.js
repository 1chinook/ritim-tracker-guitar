class SessionInput extends AudioWorkletProcessor {
  constructor() {
    super();
    this.samples = new Float32Array(Math.round(sampleRate * 0.04));
    this.used = 0;
    this.port.onmessage = () => {
      this.send();
      this.port.postMessage({ flushed: true });
    };
  }

  send() {
    if (!this.used) return;
    const samples = this.samples.slice(0, this.used);
    this.port.postMessage({ frame: this.frame, samples }, [samples.buffer]);
    this.used = 0;
  }

  process(inputs) {
    const input = inputs[0]?.[0];
    if (!input) return true;
    for (let index = 0; index < input.length; index++) {
      if (!this.used) this.frame = currentFrame + index;
      this.samples[this.used++] = input[index];
      if (this.used === this.samples.length) this.send();
    }
    return true;
  }
}

registerProcessor("session-input", SessionInput);
