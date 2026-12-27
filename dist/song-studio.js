// Measures are inclusive and one-based. A note tied across the left
// boundary does not create a fresh attack when starting in the middle.
export function passage(score, timeline, first, last) {
  const { measureTicks, totalTicks } = timeline;
  if (
    !Number.isInteger(first) ||
    !Number.isInteger(last) ||
    first < 1 ||
    last < first ||
    last > Math.ceil(totalTicks / measureTicks)
  )
    throw new RangeError("Invalid passage");
  const start = (first - 1) * measureTicks,
    end = Math.min(totalTicks, last * measureTicks);
  const events = [];
  for (const [i, event] of timeline.events.entries()) {
    const at = event.startTicks;
    if (at >= end) break;
    const durationTicks =
      Math.min(end, at + event.durationTicks) - Math.max(start, at);
    if (durationTicks > 0)
      events.push({
        ...score.events[i],
        durationTicks,
        notes: at < start ? [] : score.events[i].notes,
      });
  }
  return { start, end, score: { ...score, events } };
}

export function takeResult(rows, completed, bpm, original, elapsed = 0) {
  const counts = new Map();
  let correct = 0,
    errors = 0;
  for (const row of rows) {
    if (
      row.status === "missing" &&
      !completed &&
      !(row.target.time + row.target.tolerance <= elapsed)
    )
      continue;
    if (
      row.status === "correct" &&
      Number.isFinite(row.offset) &&
      Math.abs(row.offset) <= 0.055
    ) {
      correct++;
      continue;
    }
    errors++;
    const m = row.target?.measure;
    if (Number.isInteger(m)) counts.set(m, (counts.get(m) ?? 0) + 1);
  }
  let weak = null,
    max = 0;
  for (const [m, count] of counts) {
    if (count > max || (count === max && m < weak)) {
      max = count;
      weak = m;
    }
  }
  const next =
    completed && correct >= 2 && !errors
      ? Math.max(bpm, Math.min(Math.round(original), bpm + 5))
      : bpm;
  return { weak, next };
}

export function sections(total) {
  const list = [];
  for (let first = 1; first <= total; first += 4)
    list.push({ first, last: Math.min(first + 3, total) });
  return list.length > 1 ? list : [];
}
