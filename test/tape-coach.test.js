import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createCoachApi } from "../scripts/coach-api.mjs";
import {
  summarize,
  localPlan,
  schedule,
  minutes,
  validPlan,
  validProfile,
} from "../dist/tape-model.js";

const profile = { level: "beginner", goal: "strings", minutes: 15, bpm: 80 };
const payload = {
  action: "plan",
  profile,
  lang: "tr",
  stats: summarize([], 7),
};
const ids = ["fingers", "strings", "rhythm"];
test("Coach counts local days and skips unknown timing", () => {
  const date = (d) => new Date(2026, 11, d, 12).getTime();
  const rows = [1, 6, 7, 8].map((d, i) => ({
    date: date(d),
    duration: 20,
    target: 80,
    tempo: i ? 85 : null,
    score: [20, 60, null, 90][i],
  }));
  assert.deepEqual(summarize(rows, 7, date(8)), {
    sessions: 3,
    activeDays: 3,
    streak: 3,
    seconds: 60,
    score: 75,
    change: 30,
    bpmError: 5,
  });
  assert.equal(summarize(rows, 30, date(8)).sessions, 4);
});
test("Plan stays within time and tempo bounds even at low scores", () => {
  for (const m of minutes) {
    const p = { ...profile, minutes: m, bpm: 30 };
    const s = { score: 50 };
    assert.deepEqual(localPlan(p, s), ids);
    const plan = schedule(ids, p, s);
    assert.equal(
      plan.reduce((n, d) => n + d.minutes, 0),
      m,
    );
    assert.ok(plan.every((d) => d.bpm >= 30 && d.minutes > 0));
  }
  assert.ok(!validPlan(["strings", "strings", "speed"]));
  assert.ok(!validProfile({ ...profile, goal: "toString" }));
});
async function setup(t, key = "private") {
  const dir = await mkdtemp(join(tmpdir(), "tc-"));
  const calls = [];
  let result = { answer: "Practice", ids };
  const provider = async (url, opts) => {
    calls.push({ url, opts });
    return Response.json({
      usageMetadata: { totalTokenCount: 210 },
      candidates: [
        {
          finishReason: "STOP",
          content: { parts: [{ text: JSON.stringify(result) }] },
        },
      ],
    });
  };
  const server = http.createServer(
    createCoachApi({ file: join(dir, "usage"), key, provider }),
  );
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  t.after(async () => {
    server.close();
    await rm(dir, { recursive: true, force: true });
  });
  const base = "http://127.0.0.1:" + server.address().port;
  const post = (body, origin = base) =>
    fetch(base + "/api/coach", {
      method: "POST",
      body: JSON.stringify(body),
      headers: { "content-type": "application/json", origin },
    });
  return { post, calls, reply: (v) => (result = v) };
}
test("Only compact approved fields reach Gemini and invalid plans fail closed", async (t) => {
  const { calls, post, reply } = await setup(t);
  assert.equal((await post(payload, "https://example.org")).status, 403);
  assert.equal(
    (await post({ ...payload, action: "chat", question: "a".repeat(281) }))
      .status,
    400,
  );
  assert.equal(
    (await post({ ...payload, extra: "a".repeat(5000) })).status,
    413,
  );
  assert.equal(calls.length, 0);
  const response = await (
    await post({
      ...payload,
      audio: "secret",
      question: "secret",
      profile: { ...profile, name: "secret" },
    })
  ).json();
  assert.equal(response.usage.tokens, 210);
  assert.equal(response.usage.calls, 1);
  assert.match(calls[0].url, /gemini-3\.5-flash-lite:generateContent$/);
  assert.doesNotMatch(calls[0].opts.body, /private|secret/);
  assert.equal(
    JSON.parse(calls[0].opts.body).generationConfig.maxOutputTokens,
    256,
  );
  reply({ answer: "Bad", ids: ["unknown", "speed", "strings"] });
  assert.equal((await post(payload)).status, 502);
});
test("No key makes zero provider calls", async (t) => {
  const { calls, post } = await setup(t, "");
  assert.equal((await (await post(payload)).json()).error, "key");
  assert.equal(calls.length, 0);
});
test("Daily call limit prevents another provider request", async (t) => {
  const { calls, post } = await setup(t);
  for (let i = 0; i < 12; i++) assert.equal((await post(payload)).status, 200);
  assert.equal((await post(payload)).status, 429);
  assert.equal(calls.length, 12);
});
