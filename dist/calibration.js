import { maximumSessionSeconds } from "./practice-session.js";
import { standardTuning } from "./score-document.js";
import { validShape } from "./pitch-learning.js";

export const calibrationLimit = 2 * 1024 * 1024;
const maximumRows = 4096;
const maximumRecordedSeconds = maximumSessionSeconds + 1;
const format = "ritim-calibration";
const invalid = "Geçerli bir Ritim İzi kalibrasyon JSON dosyası seç.";
const validNumber = (value, low, high) =>
  Number.isFinite(value) && value >= low && value <= high;
const validInteger = (value, low, high) =>
  Number.isInteger(value) && validNumber(value, low, high);
const guitarPosition = ({ string, fret }) =>
  validInteger(string, 1, 6) && validInteger(fret, 0, 24);
const roundTime = (time) => Math.round(time * 1000) / 1000;

export const rowTime = (row) =>
  row.correction?.time ?? row.detected?.time ?? row.expected.time;

export function createCalibration(
  report,
  { audioName, tuning = standardTuning },
) {
  const rows =
    report.song?.rows ??
    report.allAttacks.map((attack) => ({ attack, status: "detected" }));
  return {
    format,
    version: 1,
    id: crypto.randomUUID(),
    audioName,
    duration: roundTime(report.duration),
    bpm: report.bpm,
    tuning: [...tuning],
    entries: rows.map(({ attack, target, status }, index) => ({
      id: index + 1,
      status:
        status === "detected" && attack.midi === null ? "uncertain" : status,
      detected: attack
        ? {
            time: roundTime(attack.time),
            midi: attack.rawMidi ?? attack.midi,
            ...(attack.rawMidi != null && { learnedMidi: attack.midi }),
            ...(attack.shape && { shape: attack.shape }),
            cents: attack.cents ?? null,
          }
        : null,
      expected: target
        ? {
            time: roundTime(target.time),
            midi: target.midi,
            string: target.string,
            fret: target.fret,
          }
        : null,
      correction: null,
    })),
  };
}

export function parseCalibration(text) {
  try {
    const data = JSON.parse(text);
    const { id, audioName, bpm, duration, tuning, entries } = data;
    if (
      data.format !== format ||
      data.version !== 1 ||
      typeof id !== "string" ||
      !/^[a-zA-Z0-9-]{1,64}$/.test(id) ||
      typeof audioName !== "string" ||
      !audioName ||
      audioName.length > 255 ||
      !validNumber(bpm, 30, 240) ||
      !validNumber(duration, 0, maximumRecordedSeconds) ||
      !Array.isArray(tuning) ||
      tuning.length !== 6 ||
      !tuning.every((note) => validInteger(note, 0, 103)) ||
      !Array.isArray(entries) ||
      entries.length > maximumRows
    )
      throw new Error();
    const seen = new Set();
    const normalized = entries.map((row) => {
      const { id: rowId, status, expected, detected, correction } = row;
      if (
        !validInteger(rowId, 1, Number.MAX_SAFE_INTEGER - 1) ||
        seen.has(rowId) ||
        ![
          "detected",
          "correct",
          "wrong",
          "uncertain",
          "missing",
          "extra",
          "manual",
        ].includes(status) ||
        (!expected && !detected && status !== "manual") ||
        (status === "manual" &&
          (expected || detected || correction.kind !== "note")) ||
        (detected !== null &&
          (!validNumber(detected.time, 0, duration) ||
            (detected.shape !== undefined && !validShape(detected.shape)) ||
            (detected.learnedMidi !== undefined &&
              !validInteger(detected.learnedMidi, 0, 127)) ||
            (detected.midi !== null && !validInteger(detected.midi, 0, 127)) ||
            (detected.cents !== null &&
              !validInteger(detected.cents, -50, 50)))) ||
        (expected !== null &&
          (!validNumber(expected.time, 0, maximumSessionSeconds) ||
            !guitarPosition(expected) ||
            expected.midi !== tuning[expected.string - 1] + expected.fret)) ||
        (correction !== null &&
          (correction.kind === "note"
            ? !validNumber(correction.time, 0, duration) ||
              !guitarPosition(correction)
            : correction.kind !== "false-attack" || !detected))
      )
        throw new Error();
      seen.add(rowId);
      return {
        id: rowId,
        status,
        detected: detected && {
          time: detected.time,
          midi: detected.midi,
          ...(detected.shape && { shape: detected.shape }),
          ...(detected.learnedMidi != null && {
            learnedMidi: detected.learnedMidi,
          }),
          cents: detected.cents,
        },
        expected: expected && {
          time: expected.time,
          midi: expected.midi,
          string: expected.string,
          fret: expected.fret,
        },
        correction: !correction
          ? null
          : correction.kind === "false-attack"
            ? { kind: correction.kind }
            : {
                kind: correction.kind,
                time: correction.time,
                string: correction.string,
                fret: correction.fret,
              },
      };
    });
    return {
      format,
      version: 1,
      id,
      audioName,
      duration,
      bpm,
      tuning,
      entries: normalized,
    };
  } catch {
    throw new Error(invalid);
  }
}

export function correctCalibration(calibration, row, correction) {
  const { entries, duration } = calibration;
  if (
    correction?.kind === "note" &&
    (!validNumber(correction.time, 0, duration) || !guitarPosition(correction))
  )
    throw new Error(
      "Kayıt içinde bir zaman, 1–6 arası tel ve 0–24 arası perde seç.",
    );
  if (row) {
    if (row.status === "manual" && !correction) {
      entries.splice(entries.indexOf(row), 1);
    } else {
      row.correction = correction;
    }
  } else if (correction && entries.length < maximumRows) {
    let id = 1;
    const ids = new Set(entries.map((entry) => entry.id));
    while (ids.has(id)) id++;
    entries.push({
      id,
      status: "manual",
      detected: null,
      expected: null,
      correction,
    });
  } else {
    throw new Error("Kalibrasyon dosyasının vuruş sınırına ulaşıldı.");
  }
}
