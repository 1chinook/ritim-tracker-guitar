import test from "node:test";
import assert from "node:assert/strict";
import {
  createCalibration,
  parseCalibration,
  correctCalibration,
  rowTime,
} from "../dist/calibration.js";
import {
  PracticeSession,
  createReference,
  createWarmup,
} from "../dist/practice-session.js";

test("Kalibrasyon canlı izdeki 12 nota ile sınırlı kalmaz ve belirsiz vuruşu korur", () => {
  const session = new PracticeSession(48000, { bpm: 80, density: 1 });
  session.time = 10;
  session.attacks = Array.from({ length: 20 }, (_, index) => ({
    time: index * 0.5,
    midi: index === 2 ? null : 45,
  }));
  const report = session.report(true);
  assert.equal(report.attacks.length, 12);
  const document = createCalibration(report, { audioName: "gitar.webm" });
  assert.equal(document.entries.length, 20);
  assert.equal(document.entries[2].status, "uncertain");
  assert.deepEqual(parseCalibration(JSON.stringify(document)), document);
});

test("Yanlış, eksik ve elle eklenen notalar özgün ölçümleri değiştirmeden yeniden açılır", () => {
  const reference = createReference(createWarmup(120));
  const session = new PracticeSession(48000, { bpm: 120, reference });
  session.time = 4;
  session.attacks = [{ time: 0.02, midi: 46, cents: -2 }];
  const document = createCalibration(session.report(true), {
    audioName: "gitar.webm",
    tuning: reference.tuning,
  });
  const [wrong, missing] = document.entries;
  assert.equal(wrong.status, "wrong");
  assert.equal(missing.status, "missing");
  correctCalibration(document, wrong, {
    kind: "note",
    time: 0.021,
    string: 5,
    fret: 0,
  });
  correctCalibration(document, missing, {
    kind: "note",
    time: 0.5,
    string: 5,
    fret: 2,
  });
  correctCalibration(document, null, {
    kind: "note",
    time: 0.25,
    string: 6,
    fret: 2,
  });
  const reopened = parseCalibration(JSON.stringify(document));
  assert.deepEqual(reopened, document);
  assert.equal(reopened.entries[0].detected.midi, 46);
  assert.equal(reopened.entries[0].expected.midi, 45);
  assert.equal(reopened.entries[1].detected, null);
  assert.equal(rowTime(reopened.entries[0]), 0.021);
  correctCalibration(reopened, reopened.entries.at(-1), null);
  assert.equal(reopened.entries.length, 8);
});

test("Bozuk sürüm, yinelenen kimlik ve kayıt dışı düzeltme reddedilir", () => {
  const document = createCalibration(
    {
      bpm: 80,
      duration: 2,
      allAttacks: [{ time: 0.5, midi: 45 }],
    },
    { audioName: "gitar.webm" },
  );
  assert.throws(() =>
    parseCalibration('{"format":"ritim-calibration","version":2}'),
  );
  assert.throws(() =>
    correctCalibration(document, null, {
      kind: "note",
      time: 3,
      string: 5,
      fret: 0,
    }),
  );
  assert.equal(document.entries.length, 1);
  document.entries.push({ ...document.entries[0] });
  assert.throws(() => parseCalibration(JSON.stringify(document)));
});
