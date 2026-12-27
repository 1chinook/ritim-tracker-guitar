export const drills = {
  fingers: [
    "Parmakları aç • Her perdeye bir parmakla hafifçe bas.",
    "Warm up • Press lightly with one finger per fret.",
  ],
  rhythm: [
    "Nabzı tut • Susturulmuş tellerde her tıkta bir vuruş yap.",
    "Keep time • Play one muted stroke per click.",
  ],
  strings: [
    "Tel geçişi • İki komşu tel arasında sesi taşırmadan geç.",
    "String crossing • Alternate adjacent strings without ringing over.",
  ],
  scales: [
    "Dizi • Bildiğin bir diziyi aynı şiddette çık ve in.",
    "Scale • Ascend and descend a familiar scale evenly.",
  ],
  chords: [
    "Akor geçişi • İki tanıdık akoru dört vuruşta bir değiştir.",
    "Chord changes • Switch familiar chords every four beats.",
  ],
  speed: [
    "Hız • Üç temiz turdan sonra 2 BPM ekle. Dağılırsan geri al.",
    "Speed • Add 2 BPM after three clean rounds. Back off if uneven.",
  ],
  picking: [
    "Pena • Tek telde aşağı ve yukarı vuruşları eşitle.",
    "Picking • Balance downstrokes and upstrokes on one string.",
  ],
};
export const levels = ["beginner", "intermediate", "advanced"];
export const minutes = [5, 10, 15, 20, 30, 45, 60];
export const actions = ["plan", "review", "week", "month", "chat"];
export function validProfile(p) {
  return (
    levels.includes(p?.level) &&
    Object.hasOwn(drills, p.goal) &&
    typeof p.goal === "string" &&
    minutes.includes(p.minutes) &&
    Number.isInteger(p.bpm) &&
    p.bpm >= 30 &&
    p.bpm <= 240
  );
}
export function validPlan(ids) {
  return (
    Array.isArray(ids) &&
    ids.length === 3 &&
    new Set(ids).size === 3 &&
    ids.every((x) => typeof x === "string" && Object.hasOwn(drills, x))
  );
}
export function day(date = Date.now()) {
  const d = new Date(date);
  return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000;
}
const avg = (values) =>
  values.length
    ? Math.round(values.reduce((a, b) => a + b, 0) / values.length)
    : null;
export function summarize(rows, days, now = Date.now()) {
  const today = day(now);
  const recent = rows.filter(
    (r) => r.date <= now && day(r.date) > today - days,
  );
  const scores = recent.map((r) => r.score).filter(Number.isFinite);
  const active = new Set(recent.map((r) => day(r.date)));
  let streak = 0;
  for (let i = today - Number(!active.has(today)); active.has(i); i--) streak++;
  const half = Math.floor(scores.length / 2);
  return {
    sessions: recent.length,
    activeDays: active.size,
    streak,
    seconds: recent.reduce((s, r) => s + r.duration, 0),
    score: avg(scores),
    change: half ? avg(scores.slice(-half)) - avg(scores.slice(0, half)) : null,
    bpmError: avg(
      recent
        .filter((r) => r.tempo !== null)
        .map((r) => Math.abs(r.target - r.tempo)),
    ),
  };
}
export function localPlan(p, s) {
  const focus =
    (s.score !== null && s.score < 75) || s.bpmError > 5
      ? "rhythm"
      : p.level === "beginner"
        ? "strings"
        : "picking";
  return [...new Set(["fingers", p.goal, focus, "rhythm", "scales"])].slice(
    0,
    3,
  );
}
export function schedule(ids, p, s) {
  const warm = Math.max(1, Math.round(p.minutes * 0.2)),
    main = Math.ceil((p.minutes - warm) * 0.6);
  const slow = (s.score !== null && s.score < 75) || s.bpmError > 5;
  return ids.map((id, i) => ({
    id,
    minutes: [warm, main, p.minutes - main - warm][i],
    bpm: Math.max(30, p.bpm - (slow ? 10 : 0) - (i === 0 ? 10 : 0)),
  }));
}
export function validReply(result, action) {
  return (
    typeof result?.answer === "string" &&
    result.answer.trim().length > 0 &&
    result.answer.length <= 650 &&
    (action !== "plan" || validPlan(result.ids))
  );
}
