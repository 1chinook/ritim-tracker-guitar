import test from "node:test";
import assert from "node:assert/strict";
import { assess, practiceBrief } from "../dist/adaptive.js";
import { changes, stage } from "../scripts/stage.mjs";
import { Readable } from "node:stream";
const note = { status: "correct", offset: 0.055 };
test("Adaptive steps respect completion, extra notes, half speed and original tempo", () => {
  const pair = [note, note];
  assert.equal(assess(pair, 119, 120, true).next, 120);
  assert.equal(assess(pair, 100, 120, false).clean, false);
  assert.equal(assess([note], 100, 120, true).next, 100);
  assert.equal(assess([...pair, { status: "extra" }], 100, 120, true).next, 95);
  const missed = [{ status: "missing" }];
  assert.equal(assess(missed, 62, 120, true).next, 60);
  assert.equal(assess(missed, 90, 120, false).next, 90);
  assert.equal(assess(missed, 30, 40, true).next, 30);
  assert.equal(assess([], 90, 120, true).next, 90);
});
test("Coach compares completed weeks and counts recurrent timing errors", () => {
  const t = assess(
    [
      { ...note, offset: -0.06 },
      { ...note, offset: 0.08 },
      { ...note, offset: -0.08 },
      note,
    ],
    80,
    120,
    true,
  );
  const now = Date.now();
  assert.deepEqual(
    practiceBrief(
      [
        { date: now - 8 * 86400000, mastery: 15 },
        { date: now, ...t, weak: 5 },
      ],
      now,
    ),
    { current: 25, delta: 10, error: "early", bar: 5 },
  );
});
const param = {
  key: "323",
  name: "Drive",
  norm: 0,
  min: 0,
  max: 1,
  is_quantized: false,
};
const device = { name: "Amp", class_name: "Amp", params: [param] };
const preset = {
  id: "x",
  part: "Solo",
  song: "Test",
  chain: [{ ...device, params: [{ ...param, norm: 0.7 }] }],
};
test("Live checks order, ranges, model and single batch limit", () => {
  const chain = { devices: [device] };
  assert.throws(() => changes(preset, { devices: [] }, {}));
  assert.throws(() =>
    changes({ ...preset, model: { name: "other" } }, chain, {}),
  );
  const invalid = structuredClone(preset);
  invalid.chain[0].params[0].norm = 2;
  assert.throws(() => changes(invalid, chain, {}));
  const many = Array.from({ length: 65 }, (_, i) => ({
    ...param,
    key: String(i),
  }));
  assert.throws(() =>
    changes(
      {
        ...preset,
        chain: [{ ...device, params: many.map((p) => ({ ...p, norm: 1 })) }],
      },
      { devices: [{ ...device, params: many }] },
      {},
    ),
  );
});
test("Live requires same origin, explicit arm, song scope, stable track and revocable key", async (t) => {
  let token = "11",
    writes = 0;
  t.mock.method(globalThis, "fetch", async (url, { body }) => {
    const cmd = JSON.parse(body);
    if (cmd.action === "set_params") {
      assert.deepEqual(cmd.values, { 323: { norm: 0.7 } });
      writes++;
      return Response.json({ count: 1 });
    }
    return Response.json({ token, track: "Guitar", devices: [device] });
  });
  const origin = "http://localhost:4123";
  const run = (action, key, from = origin, id = "x") => {
    const req = Readable.from([
      Buffer.from(JSON.stringify({ action, key, id, song: "test" })),
    ]);
    req.headers = {
      host: "localhost:4123",
      origin: from,
      "content-type": "application/json",
    };
    return stage(req, "http://127.0.0.1:4176", async () => [preset]);
  };
  await assert.rejects(run("check", null, "https://other.test"));
  await assert.rejects(run("play", (await run("check")).key));
  const { key } = await run("check");
  await run("arm", key);
  await run("play", key);
  assert.equal(writes, 1);
  await run("close", key);
  await assert.rejects(run("play", key));
  const other = (await run("check")).key;
  await run("arm", other);
  await assert.rejects(run("play", other, origin, "foreign"));
  const final = (await run("check")).key;
  await run("arm", final);
  token = "22";
  await assert.rejects(run("play", final));
  assert.equal(writes, 1);
});
