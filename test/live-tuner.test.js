import test from "node:test";
import assert from "node:assert/strict";
import { LiveTuner } from "../dist/live-tuner.js";

test("Akort işçisi sırayı büyütmez, hata alınca yerel analize döner ve geç yanıtları yok sayar", async (context) => {
  const previous = globalThis.Worker;
  context.after(() => {
    if (previous) globalThis.Worker = previous;
    else delete globalThis.Worker;
  });
  let sent = 0,
    stopped = false;
  globalThis.Worker = class {
    postMessage() {
      sent++;
    }
    terminate() {
      stopped = true;
    }
  };
  let tick;
  context.mock.method(globalThis, "setInterval", (callback, ms) => {
    if (ms === 60) tick = callback;
  });
  const mic = mockMicrophone(context);
  const pitches = [];
  mic.tuner.onPitch = (value) => pitches.push(value);
  mic.grant();
  await mic.tuner.start();
  const worker = mic.tuner.worker;
  tick();
  tick();
  assert.equal(sent, 1);
  worker.onerror({ preventDefault() {} });
  assert.equal(stopped, true);
  tick();
  assert.deepEqual(pitches, [null]);
  mic.tuner.stop();
  worker.onmessage({ data: { frequency: 110 } });
  assert.deepEqual(pitches, [null]);
});

function mockMicrophone(context) {
  const oldNavigator = Object.getOwnPropertyDescriptor(globalThis, "navigator");
  const oldContext = globalThis.AudioContext;
  let stopped = false;
  const track = {
    onended: null,
    stop() {
      stopped = true;
    },
  };
  const stream = { getTracks: () => [track], getAudioTracks: () => [track] };
  let grant;
  const permission = new Promise((resolve) => {
    grant = resolve;
  });
  Object.defineProperty(globalThis, "navigator", {
    configurable: true,
    value: { mediaDevices: { getUserMedia: () => permission } },
  });
  globalThis.AudioContext = class {
    constructor() {
      this.state = "running";
      this.sampleRate = 48000;
    }
    async resume() {}
    createAnalyser() {
      return { getFloatTimeDomainData() {}, disconnect() {}, connect() {} };
    }
    createMediaStreamSource() {
      return { connect() {}, disconnect() {} };
    }
    createGain() {
      return { connect() {}, disconnect() {} };
    }
    createChannelSplitter() {
      return { connect() {}, disconnect() {} };
    }
    createMediaStreamDestination() {
      return { stream: { getTracks: () => [] }, disconnect() {} };
    }
    async close() {
      this.state = "closed";
    }
  };
  const tuner = new LiveTuner({ onPitch() {}, onEnded() {} });
  context.after(() => {
    tuner.stop();
    if (oldNavigator)
      Object.defineProperty(globalThis, "navigator", oldNavigator);
    else delete globalThis.navigator;
    if (oldContext) globalThis.AudioContext = oldContext;
    else delete globalThis.AudioContext;
  });
  return { tuner, track, grant: () => grant(stream), isStopped: () => stopped };
}

test("İzin beklerken durdurulursa sonradan gelen mikrofon kapatılır", async (context) => {
  const microphone = mockMicrophone(context);
  const starting = microphone.tuner.start();
  microphone.tuner.stop();
  microphone.grant();
  await starting;
  assert.equal(microphone.tuner.running, false);
  assert.equal(microphone.isStopped(), true);
  assert.equal(microphone.tuner.context, null);
});

test("Durdurma mikrofonu ve ses bağlamını serbest bırakır", async (context) => {
  const microphone = mockMicrophone(context);
  const starting = microphone.tuner.start();
  microphone.grant();
  await starting;
  const audioContext = microphone.tuner.context;
  assert.equal(microphone.tuner.running, true);
  microphone.tuner.stop();
  assert.equal(microphone.isStopped(), true);
  assert.equal(audioContext.state, "closed");
  assert.equal(microphone.track.onended, null);
  assert.equal(microphone.tuner.running, false);
});

test("Ses bağlamı başlatılamazsa mikrofon açık kalmaz", async (context) => {
  const microphone = mockMicrophone(context);
  globalThis.AudioContext.prototype.resume = async () => {
    throw new Error("Audio unavailable");
  };
  const starting = microphone.tuner.start();
  microphone.grant();
  await assert.rejects(starting, /Audio unavailable/);
  assert.equal(microphone.tuner.running, false);
  assert.equal(microphone.isStopped(), true);
});
