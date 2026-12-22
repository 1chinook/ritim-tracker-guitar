import { detectPitch } from "./pitch.js";
import { AnalysisError, detectAttacks } from "./rhythm.js";
import { compileScore } from "./score-timeline.js";

export function compareScoreRecording(score, samples, sampleRate) {
  const duration = samples.length / sampleRate;
  if (
    !Number.isFinite(duration) ||
    sampleRate < 8000 ||
    duration < 3 ||
    duration > 180
  ) {
    throw new AnalysisError("3 saniye ile 3 dakika arasında bir kayıt kullan.");
  }
  const notes = compileScore(score).events.filter(
    (event) => event.notes.length,
  );
  if (
    notes.length < 2 ||
    notes.some(
      (event, index) =>
        event.notes.length !== 1 ||
        event.notes[0].techniques.length ||
        (index > 0 && event.start - notes[index - 1].start < 0.12),
    )
  ) {
    throw new AnalysisError(
      "Tab karşılaştırması için en az iki ayrı vuruşlu, tek sesli ve tekniksiz nota kullan.",
    );
  }
  const attacks = detectAttacks(samples, sampleRate);
  if (!attacks.length) {
    throw new AnalysisError("Kayıtta belirgin bir nota başlangıcı bulunamadı.");
  }

  const offset = attacks[0] - notes[0].start;
  let attackIndex = 0;
  let extra = 0;
  let correct = 0;
  let wrong = 0;
  let uncertain = 0;
  let missing = 0;

  for (const [index, note] of notes.entries()) {
    const target = note.start + offset;
    const before = index ? note.start - notes[index - 1].start : Infinity;
    const after = notes[index + 1]
      ? notes[index + 1].start - note.start
      : Infinity;
    const tolerance = Math.min(0.12, before * 0.45, after * 0.45);
    while (attacks[attackIndex] < target - tolerance) {
      extra++;
      attackIndex++;
    }
    if (!(attacks[attackIndex] <= target + tolerance)) {
      missing++;
      continue;
    }
    const attack = attacks[attackIndex++];
    const start = Math.round((attack + 0.015) * sampleRate);
    const end = Math.round(
      Math.min(
        attack + 0.1,
        attack + note.duration,
        attacks[attackIndex] ?? Infinity,
      ) * sampleRate,
    );
    const pitch = detectPitch(samples.subarray(start, end), sampleRate);
    if (!pitch || pitch.confidence < 0.8) {
      uncertain++;
    } else if (
      Math.abs(1200 * Math.log2(pitch.frequency / note.notes[0].frequency)) <=
      50
    ) {
      correct++;
    } else {
      wrong++;
    }
  }
  return {
    correct,
    wrong,
    uncertain,
    missing,
    extra: extra + attacks.length - attackIndex,
  };
}
