export function verdict(row) {
  if (row.status !== "correct") return row.status;
  if (!Number.isFinite(row.offset)) return "uncertain";
  return row.offset < -0.055
    ? "early"
    : row.offset > 0.055
      ? "late"
      : "correct";
}
export function assess(rows, bpm, original, complete) {
  const counts = {
    correct: 0,
    early: 0,
    late: 0,
    wrong: 0,
    missing: 0,
    extra: 0,
    uncertain: 0,
  };
  for (const row of rows) counts[verdict(row)]++;
  const targets = rows.length - counts.extra;
  const mastery = rows.length
    ? Math.round((counts.correct * 100) / rows.length)
    : 0;
  const clean = complete && targets >= 2 && counts.correct === rows.length;
  const cap = Math.min(240, Math.round(original)),
    floor = Math.max(30, Math.round(original / 2));
  let next = bpm;
  if (clean && bpm < cap) next = Math.min(cap, bpm + 5);
  else if (complete && targets && mastery < 70 && bpm > floor)
    next = Math.max(floor, bpm - 5);
  return { mastery, next, clean, counts };
}
export function practiceBrief(history, now = Date.now()) {
  const week = 7 * 86400000;
  const average = (days) => {
    const takes = history.filter(
      (t) => now - t.date >= days * week && now - t.date < (days + 1) * week,
    );
    return takes.length
      ? Math.round(takes.reduce((n, t) => n + t.mastery, 0) / takes.length)
      : null;
  };
  const errors = new Map(),
    bars = new Map();
  for (const t of history.slice(-20)) {
    if (t.weak) bars.set(t.weak, 1 + (bars.get(t.weak) || 0));
    for (const k of ["early", "late", "wrong", "missing", "extra", "uncertain"])
      if (t.counts?.[k] > 0)
        errors.set(k, (errors.get(k) || 0) + Number(t.counts[k]));
  }
  const top = (m) => [...m].sort((a, b) => b[1] - a[1])[0]?.[0];
  const current = average(0),
    previous = average(1);
  return {
    current,
    delta: current === null || previous === null ? null : current - previous,
    error: top(errors),
    bar: top(bars),
  };
}
export function advice(history, tr) {
  if (!history.length) return "";
  const { current, delta, error, bar } = practiceBrief(history);
  const exercise = {
    early: tr(
      "Erken · İki tur vuruşu say, sonra penayı klikle indir.",
      "Early · Count two rounds, then pick on the click.",
    ),
    late: tr(
      "Geç · Bir vuruş önce parmağını hazırla.",
      "Late · Prepare your finger a beat ahead.",
    ),
    missing: tr(
      "Eksik · Yarı hızda her notayı tek tek çal.",
      "Missed · Play each note at half speed.",
    ),
    wrong: tr(
      "Yanlış nota · İki komşu perde geçişini üç kez tekrarla.",
      "Pitch · Repeat the adjacent note transition three times.",
    ),
    extra: tr(
      "Fazla vuruş · Boş telleri susturarak tekrar et.",
      "Extra · Repeat with unused strings muted.",
    ),
    uncertain: tr(
      "Belirsiz · Girişi kontrol et ve tek tel kullan.",
      "Unclear · Check input and isolate one string.",
    ),
  };
  return [
    current !== null
      ? tr("7 gün ", "7 days ") +
        current +
        "/100" +
        (delta === null ? "" : " (" + (delta > 0 ? "+" : "") + delta + ")")
      : "",
    bar ? tr("Ölçü ", "Bar ") + bar : "",
    exercise[error] ||
      tr("Temiz turu bir kez daha tekrarla.", "Repeat the clean take."),
  ]
    .filter(Boolean)
    .join(" · ");
}
