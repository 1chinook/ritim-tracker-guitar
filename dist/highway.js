import { fretPositions } from "./practice-session.js";
import { verdict } from "./adaptive.js";

export function highway(find, tr) {
  const track = find("tabTrack"),
    neck = find("studioNeck"),
    heat = find("barHeat");
  let columns = [],
    previous = "",
    lastResult = "";
  function reset() {
    previous = lastResult = "";
    find("hitInfo").textContent = "";
    heat.replaceChildren();
    neck.replaceChildren();
  }
  function select(events, range) {
    columns = [];
    events.forEach((e, i) => {
      if (
        e.startTicks >= range.start &&
        e.startTicks < range.end &&
        e.notes.length
      )
        columns.push(track.children[i]);
    });
    previous = "";
  }
  function show(events, i, tuning, end, midi) {
    const key = i + "/" + midi + "/" + end;
    if (key === previous) return;
    previous = key;
    const notes = events[i].notes;
    const next = events[i + 1];
    const label = (notes) =>
      notes.map((n) => n.string + "–" + n.fret).join(" + ") || "—";
    find("nextFret").textContent =
      tr("Tel–perde ", "String–fret ") +
      label(notes) +
      (next?.startTicks < end ? " → " + label(next.notes) : "");
    const start = Math.max(0, Math.min(18, (notes[0]?.fret || 0) - 3));
    const possible = Number.isInteger(midi) ? fretPositions(midi, tuning) : [];
    if (!neck.childElementCount)
      neck.replaceChildren(
        ...Array.from({ length: 42 }, () => document.createElement("i")),
      );
    let index = 0;
    for (let string = 1; string <= 6; string++) {
      for (let fret = start; fret < start + 7; fret++) {
        const cell = neck.children[index++];
        cell.className = "";
        cell.textContent = "";
        if (notes.some((n) => n.string === string && n.fret === fret))
          cell.className = "target";
        if (possible.some((n) => n.string === string && n.fret === fret))
          cell.classList.add("heard");
        if (cell.className) cell.textContent = fret;
      }
    }
  }
  const symbols = {
    early: "←",
    late: "→",
    missing: "×",
    wrong: "!",
    correct: "✓",
    uncertain: "?",
    extra: "+",
  };
  function paint(rows, elapsed, complete) {
    const bars = new Map();
    let i = 0,
      last = "";
    for (const row of rows) {
      const target = row.target;
      const col = target ? columns[i++] : null;
      if (
        !complete &&
        row.status === "missing" &&
        target.time + target.tolerance > elapsed
      )
        continue;
      const status = verdict(row);
      last =
        symbols[status] +
        " " +
        (tr(
          {
            early: "Erken",
            late: "Geç",
            correct: "Tam",
            wrong: "Hatalı",
            missing: "Eksik",
            extra: "Fazla",
            uncertain: "Belirsiz",
          },
          {},
        )[status] || status);
      if (!col) continue;
      if (col.dataset.hit !== status) {
        col.dataset.hit = status;
        col.dataset.sign = symbols[status];
      }
      if (complete) {
        const m = target.measure;
        if (!bars.has(m)) bars.set(m, [0, 0]);
        bars.get(m)[1]++;
        if (status === "correct") bars.get(m)[0]++;
      }
    }
    if (last !== lastResult) find("hitInfo").textContent = lastResult = last;
    if (complete)
      heat.replaceChildren(
        ...Array.from(bars, ([bar, [ok, total]]) => {
          const span = document.createElement("span");
          span.textContent = bar + " · " + Math.round((100 * ok) / total) + "%";
          span.className =
            ok === total ? "good" : ok * 2 >= total ? "mid" : "bad";
          return span;
        }),
      );
  }
  return { show, select, paint, reset };
}
