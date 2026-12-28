import { listTakes } from "../dist/academy-store.js";
import { test } from "node:test";
import assert from "node:assert/strict";
import { evaluateStrings } from "../dist/string-check.js";
import { createTakeWriter } from "../dist/take-writer.js";
const check = (...notes) => evaluateStrings(notes.map((midi) => ({ midi })));
test("open strings preserve octave and distinguish uncertain notes", () => {
  assert.equal(check(40, 45, 50, 55, 59, 64).correct, 6);
  assert.deepEqual(
    check(52, 45, null, 55, 59, 128).rows.map((r) => r.status),
    ["wrong", "correct", "unknown", "correct", "correct", "unknown"],
  );
  assert.equal(evaluateStrings(null).correct, 0);
});
test("missing and repeated attacks do not shift the later strings", () => {
  const miss = check(40, 45, 55, 59, 64);
  assert.equal(miss.correct, 5);
  assert.equal(miss.rows[2].status, "missing");
  const repeat = check(40, 45, 45, 50, 55, 59, 64);
  assert.equal(repeat.extra, 1);
  assert.equal(repeat.correct, 6);
  assert.equal(
    check(40, 45, 50, 55, 59, 64, ...Array(120).fill(64)).extra,
    120,
  );
});
const take = (id, blob, draft = false) => ({ id, blob, draft, persist: true });
test("slow storage keeps active writes, coalesces pending drafts and preserves finals", async () => {
  let release;
  const blocked = new Promise((r) => (release = r));
  const writes = [],
    reviews = [];
  const write = createTakeWriter({
    putTake: async (t) => {
      writes.push(t.blob);
      await blocked;
    },
    refresh: (id, memory) => reviews.push([id, memory]),
    notify() {},
  });
  write(take("a", 1, true));
  await Promise.resolve();
  write(take("a", 2, true));
  write(take("a", 3, true));
  write(take("a", 4));
  write(take("b", 5, true));
  write(take("b", 6, true));
  const done = write(take("c", 7));
  assert.deepEqual(writes, [1]);
  release();
  await done;
  assert.deepEqual(writes, [1, 4, 6, 7]);
  assert.deepEqual(reviews, [
    ["a", null],
    ["c", null],
  ]);
});
test("temporary and failed saves remain available and next save succeeds", async () => {
  const states = [],
    reviews = [],
    writes = [];
  const write = createTakeWriter({
    putTake(t) {
      writes.push(t.id);
      if (t.id === "a") throw Error();
    },
    refresh(id, t) {
      reviews.push(t?.id);
      if (id === "c") return false;
      if (id === "x") throw Error();
    },
    notify: (s) => states.push(s),
  });
  await write(take("a", 1));
  await write({ ...take("b", 2), persist: false });
  await write(take("c", 3));
  await write(take("x", 5));
  await write(take("d", 4));
  assert.deepEqual(states, [
    "failed",
    "temporary",
    "refreshError",
    "refreshError",
    "saved",
  ]);
  assert.deepEqual(writes, ["a", "c", "x", "d"]);
  assert.deepEqual(reviews, ["a", "b", undefined, undefined, undefined]);
});

test("storage can be opened again after synchronous access denial", async () => {
  const original = Object.getOwnPropertyDescriptor(globalThis, "indexedDB");
  let attempts = 0;
  try {
    Object.defineProperty(globalThis, "indexedDB", {
      configurable: true,
      value: {
        open() {
          throw new Error("denied " + ++attempts);
        },
      },
    });
    await assert.rejects(listTakes(), /denied 1/);
    await assert.rejects(listTakes(), /denied 2/);
  } finally {
    if (original) Object.defineProperty(globalThis, "indexedDB", original);
    else delete globalThis.indexedDB;
  }
});
