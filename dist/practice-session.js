import {
  describePitch,
  detectPitch,
  reliablePreview,
  midiToFrequency,
} from "./pitch.js";
import { AnalysisError, median, summarizeRhythm } from "./rhythm.js";
import {
  createEmptyScore,
  standardTuning,
  ticksPerBeat,
} from "./score-document.js";
import { compileScore } from "./score-timeline.js";
import { toneShape } from "./pitch-learning.js";

export const maximumSessionSeconds = 180;
const minimumAttackSpacing = 0.09;
const pitchFrames = 8;
const timingThreshold = 0.055;

export function createWarmup(bpm) {
  const score = createEmptyScore();
  score.bpm = bpm;
  score.events = [0, 2, 3, 5, 5, 3, 2, 0].map((fret, index) => ({
    id: String(index + 1),
    durationTicks: ticksPerBeat,
    notes: [{ string: 5, fret, techniques: [] }],
  }));
  return score;
}

export function createReference(score, bpm = score.bpm) {
  const timeline = compileScore({ ...score, bpm });
  const notes = timeline.events.filter((event) => event.notes.length);
  if (
    notes.length < 2 ||
    notes.some((event, index) => {
      const note = event.notes[0];
      return (
        event.notes.length !== 1 ||
        note.techniques.some((technique) =>
          [
            "bend",
            "slide",
            "hammerOn",
            "pullOff",
            "deadNote",
            "harmonic",
            "tremoloPicking",
          ].includes(technique.type),
        ) ||
        note.frequency < 65 ||
        note.frequency > 1200 ||
        (index > 0 && event.start - notes[index - 1].start < 0.12 - 1e-8)
      );
    })
  )
    throw new AnalysisError(
      "En az iki ayrı vuruşlu tek ses seç. Nota başlangıçları en az 120 ms aralıklı olmalı.",
    );
  if (timeline.duration + 0.2 > maximumSessionSeconds)
    throw new AnalysisError(
      "Parça bu tempoda çok uzun. Daha kısa bir bölüm seç.",
    );
  return {
    bpm,
    duration: timeline.duration,
    tuning: score.tuning,
    notes: notes.map((event, index) => ({
      ...event.notes[0],
      time: event.start,
      duration: event.duration,
      measure: event.measureIndex + 1,
      tolerance: Math.min(
        0.12,
        index ? (event.start - notes[index - 1].start) * 0.48 : Infinity,
        notes[index + 1]
          ? (notes[index + 1].start - event.start) * 0.48
          : Infinity,
      ),
    })),
  };
}

export const noteName = (midi) => describePitch(midiToFrequency(midi)).note;

export function fretPositions(midi, tuning = standardTuning) {
  return tuning.flatMap((open, index) => {
    const fret = midi - open;
    return fret >= 0 && fret <= 24 ? [{ string: index + 1, fret }] : [];
  });
}

export class PracticeSession {
  constructor(
    sampleRate,
    {
      bpm,
      density,
      reference = null,
      threshold = 0.006,
      predictPitch,
      live = false,
    },
  ) {
    this.threshold = threshold;
    this.live = live;
    this.preview = null;
    this.predictPitch = predictPitch;
    this.sampleRate = sampleRate;
    this.bpm = bpm;
    this.density = density;
    this.reference = reference;
    this.frame = new Float32Array(Math.round(sampleRate * 0.01));
    this.pitchWindow = new Float32Array(this.frame.length * pitchFrames);
    this.frameSize = 0;
    this.time = 0;
    this.attacks = [];
    this.envelope = [];
    this.peak = this.previous = this.older = 0;
    this.pending = null;
    this.pitchSize = 0;
  }

  push(samples, startTime) {
    // Keep the audio clock after a discontinuity instead of adding it to the previous frame.
    if (
      Math.abs(startTime - this.time - this.frameSize / this.sampleRate) > 0.002
    ) {
      this.finishPitch();
      this.time = startTime;
      this.frameSize = this.previous = this.older = 0;
    }
    for (let index = 0; index < samples.length; ) {
      const count = Math.min(
        this.frame.length - this.frameSize,
        samples.length - index,
      );
      this.frame.set(samples.subarray(index, index + count), this.frameSize);
      index += count;
      this.frameSize += count;
      if (this.frameSize === this.frame.length) {
        this.readFrame();
        this.time += this.frame.length / this.sampleRate;
        this.frameSize = 0;
      }
    }
  }

  readFrame() {
    let squared = 0;
    for (let i = 0; i < this.frame.length; i++)
      squared += this.frame[i] * this.frame[i];
    const level = Math.sqrt(squared / this.frame.length);
    this.envelope[Math.round(this.time * 100)] = level;
    this.peak = Math.max(level, this.peak * 0.985);
    const baseline = (this.previous + this.older) / 2;
    const last = this.attacks.at(-1);
    const attack =
      this.time - (last?.time ?? -Infinity) >= minimumAttackSpacing - 1e-8 &&
      level >
        Math.max(
          this.threshold,
          this.peak * 0.14,
          baseline * 1.8,
          this.previous * 1.3,
        );
    if (attack) {
      this.finishPitch();
      this.pending = { time: this.time, midi: null };
      this.attacks.push(this.pending);
    } else if (this.pending) {
      this.pitchWindow.set(this.frame, this.pitchSize);
      this.pitchSize += this.frame.length;
      if (this.live && this.pitchSize === 4 * this.frame.length) {
        const pitch = reliablePreview(
          detectPitch(
            this.pitchWindow.subarray(0, this.pitchSize),
            this.sampleRate,
          ),
        );
        if (pitch)
          this.preview = {
            midi: Math.round(69 + 12 * Math.log2(pitch.frequency / 440)),
            confidence: pitch.confidence,
          };
      }
      if (this.pitchSize === this.pitchWindow.length) this.finishPitch();
    }
    this.older = this.previous;
    this.previous = level;
  }

  finishPitch() {
    if (!this.pending) return;
    this.preview = null;
    const samples = this.pitchWindow.subarray(0, this.pitchSize);
    let pitch = detectPitch(samples, this.sampleRate);
    // A pick transient can spill past the onset frame. Retry on the last
    // 60 ms without delaying the report or changing the attack timestamp.
    if (
      this.pitchSize === this.pitchWindow.length &&
      (pitch?.confidence ?? 0) < 0.97
    ) {
      const tail = detectPitch(
        samples.subarray(2 * this.frame.length),
        this.sampleRate,
      );
      if (tail && tail.confidence > (pitch?.confidence ?? 0)) pitch = tail;
    }
    this.pending.confidence = Math.min(1, Math.max(0, pitch?.confidence ?? 0));
    if (pitch?.confidence >= 0.85) {
      const midi = 69 + 12 * Math.log2(pitch.frequency / 440);
      this.pending.midi = Math.round(midi);
      this.pending.cents = Math.round(100 * (midi - this.pending.midi));
      this.pending.shape = toneShape(samples, this.sampleRate, pitch.frequency);
      if (this.predictPitch) {
        const prediction = this.predictPitch(this.pending);
        const alreadyMatches =
          prediction !== this.pending.midi &&
          this.reference?.notes.some(
            (note) =>
              note.midi === this.pending.midi &&
              Math.abs(note.time - this.pending.time) <= note.tolerance,
          );
        if (prediction !== this.pending.midi && !alreadyMatches) {
          this.pending.rawMidi = this.pending.midi;
          this.pending.midi = prediction;
        }
      }
    }
    this.pending = null;
    this.pitchSize = 0;
  }

  report(finished = false) {
    if (finished) this.finishPitch();
    const attacks = this.pending ? this.attacks.slice(0, -1) : this.attacks;
    const song = this.reference
      ? matchReference(this.reference, attacks, this.time, finished)
      : null;
    const recent = finished ? attacks : attacks.slice(-17);
    let rhythm = song ? songRhythm(song.rows, this.bpm) : null;
    if (!song && recent.length >= 5) {
      try {
        rhythm = summarizeRhythm(
          recent.map(({ time }) => time),
          this.bpm,
          this.density,
          this.time,
        );
      } catch (error) {
        if (!(error instanceof AnalysisError)) throw error;
      }
    }
    return {
      bpm: this.bpm,
      duration: this.time,
      attackCount: this.attacks.length,
      ...(this.preview && { preview: this.preview }),
      latest: attacks.at(-1),
      attacks: attacks.slice(-12),
      ...(finished && { allAttacks: [...attacks], envelope: this.envelope }),
      rhythm,
      song,
    };
  }
}

export function matchReference(reference, attacks, time, finished) {
  const counts = {
    correct: 0,
    wrong: 0,
    uncertain: 0,
    missing: 0,
    extra: 0,
    early: 0,
    late: 0,
  };
  const rows = [];
  let cursor = 0;
  for (const target of reference.notes) {
    if (!finished && target.time + target.tolerance + 0.09 > time) break;
    while (attacks[cursor]?.time < target.time - target.tolerance - 1e-8) {
      counts.extra++;
      rows.push({ attack: attacks[cursor++], status: "extra" });
    }
    const attack =
      attacks[cursor]?.time <= target.time + target.tolerance + 1e-8
        ? attacks[cursor++]
        : null;
    const status = !attack
      ? "missing"
      : attack.midi === null
        ? "uncertain"
        : attack.midi === target.midi
          ? "correct"
          : "wrong";
    const offset = attack ? attack.time - target.time : null;
    counts[status]++;
    if (offset < -timingThreshold) counts.early++;
    if (offset > timingThreshold) counts.late++;
    rows.push({ target, attack, status, offset });
  }
  if (finished || rows.length - counts.extra === reference.notes.length) {
    for (const attack of attacks.slice(cursor)) {
      counts.extra++;
      rows.push({ attack, status: "extra" });
    }
  }
  return { ...counts, rows, total: reference.notes.length };
}

function songRhythm(rows, bpm) {
  const matched = rows.filter((row) => row.target && row.attack);
  if (matched.length < 4) return null;
  const intervals = matched.slice(1).map((row, index) => ({
    played: row.attack.time - matched[index].attack.time,
    expected: row.target.time - matched[index].target.time,
  }));
  const tempoRatio = median(
    intervals.map(({ played, expected }) => played / expected),
  );
  const deviations = intervals.map(
    ({ played, expected }) => played - expected * tempoRatio,
  );
  const rms = Math.sqrt(
    deviations.reduce((sum, deviation) => sum + deviation ** 2, 0) /
      deviations.length,
  );
  const typical = median(intervals.map(({ expected }) => expected));
  return {
    estimatedBpm: bpm / tempoRatio,
    consistencyScore: Math.max(0, Math.round(100 * (1 - rms / typical))),
    intervalDeviationMs: rms * 1000,
  };
}

export function coachingFocus({ bpm, rhythm, song }) {
  if (song && song.correct + song.wrong > 0) {
    if (song.wrong) return "notes";
    if (song.missing || song.extra || song.uncertain) return "phrase";
    if (song.early || song.late) return "pulse";
  }
  if (!rhythm) return "signal";
  if (rhythm.consistencyScore < 85) return "pulse";
  if (Math.abs(rhythm.estimatedBpm - bpm) >= 5) return "tempo";
  return "progress";
}
