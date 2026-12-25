import { detectPitch } from "./pitch.js";
self.onmessage = ({ data: { samples, rate } }) =>
  self.postMessage(detectPitch(samples, rate));
