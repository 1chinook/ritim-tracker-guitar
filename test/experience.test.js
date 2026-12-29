import test from "node:test";
import assert from "node:assert/strict";
import { insights } from "../dist/progress.js";
import { pack, unpack } from "../dist/backup.js";
import {
  summarizeChannel,
  analyzeDiagnostics,
  buildPrivateReport,
} from "../dist/diagnostics.js";
import { activeRig, setPickup } from "../dist/rig.js";
const now = new Date(2026, 11, 20, 12).getTime();
const row = {
  date: now,
  tempo: 109,
  target: 100,
  count: 20,
  score: 75,
  duration: 60,
};
test("Weekly totals and recurring drift ignore future rows", () => {
  const p = insights(
    [0, 1, 8, -1].map((d) => ({ ...row, date: now - d * 86400000 })),
    now,
  );
  assert.equal(p.current.minutes, 2);
  assert.equal(
    insights([row, ...Array(30).fill({ ...row, date: now + 1 })], now).current
      .sessions,
    1,
  );
  assert.equal(p.previous.minutes, 1);
  assert.equal(p.streak, 2);
  assert.equal(p.issue, "rushing");
  assert.equal(p.recommendation.bpm, 92);
  assert.equal(insights([], now).recommendation.bpm, 80);
  assert.equal(
    insights([{ ...row, score: null, tempo: null }], now).issue,
    "unknown",
  );
});
test("Clipping at full scale is 0 dBFS even in a redacted export", () => {
  const active = summarizeChannel([{ peak: 1, rms: 0.5, clips: 1 }]);
  const data = { deviceNames: ["PRIVATE"], live: { channels: { active } } };
  const report = buildPrivateReport(data);
  assert.equal(report.live.channels.active.peakDb, 0);
  assert.ok(!JSON.stringify(report).includes("PRIVATE"));
  assert.ok(analyzeDiagnostics(data).findings.some((f) => f.id === "clipping"));
});
test("Silent channel and track rate mismatch", () => {
  const active = summarizeChannel([{ peak: 0, rms: 0 }]);
  const ids = analyzeDiagnostics({
    sampleRates: { context: 48000, track: 44100 },
    channel: "left",
    live: { channels: { active, right: { peakDb: -10 } } },
  }).findings.map((f) => f.id);
  assert.ok(ids.includes("wrong_channel") && ids.includes("sr_mismatch"));
});
test("Mooer defaults and five-position switch", (ctx) => {
  const saved = activeRig().pickup;
  ctx.after(() => setPickup(saved));
  assert.equal(activeRig().frets, 22);
  setPickup(5);
  setPickup(9);
  assert.equal(activeRig().pickup, 5);
});
const t = {
  id: "t1",
  at: now,
  duration: 1,
  bpm: 100,
  title: "One",
  rows: [],
  blob: new Blob(["test"], { type: "audio/webm;codecs=opus" }),
};
test("Archive preserves audio and rejects duplicate IDs or missing bytes", async () => {
  const file = pack([row], [{ ...t, privateField: "PRIVATE" }]);
  assert.ok(!(await file.text()).includes("PRIVATE"));
  const data = await unpack(file);
  assert.deepEqual(data.rows, [row]);
  assert.equal(await data.takes[0].blob.text(), "test");
  await assert.rejects(unpack(file.slice(0, -1)));
  await assert.rejects(unpack(pack([], [t, t])));
  await assert.rejects(
    unpack(
      pack([], [{ ...t, blob: new Blob(["html"], { type: "text/html" }) }]),
    ),
  );
  assert.throws(() => pack([{ ...row, target: 999 }], []));
});
