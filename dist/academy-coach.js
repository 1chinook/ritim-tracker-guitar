const KEY = "ritim_izi_mentor_v1";
const KINDS = [
  "strings",
  "early",
  "late",
  "speed",
  "position",
  "chords",
  "rhythm",
];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

function loadState() {
  try {
    return JSON.parse(localStorage.getItem(KEY) || "{}");
  } catch {
    return {};
  }
}
function saveState(s) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {}
}
function el(tag, text = "", attrs = {}) {
  const n = document.createElement(tag);
  if (text) n.textContent = text;
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, String(v));
  return n;
}

export function lesson(rows = [], bpm = 90) {
  const baseBpm = clamp(Math.round(Number(bpm) || 90), 30, 240);
  const sc = Object.fromEntries(KINDS.map((k) => [k, 0]));
  let anchor = { string: 3, fret: 5 };
  let prev = null;
  // Keep per-note verdicts in the replay, but score simultaneous targets as one chord.
  const events = [],
    byTime = new Map();
  for (const row of Array.isArray(rows) ? rows : []) {
    if (!row) continue;
    if (!row.notes?.length || !Number.isFinite(row.time)) {
      events.push(row);
      continue;
    }
    const event = byTime.get(row.time);
    if (!event) {
      const copy = { ...row, notes: [...row.notes] };
      byTime.set(row.time, copy);
      events.push(copy);
    } else {
      event.notes.push(...row.notes);
      if (row.status && row.status !== "correct") event.status = row.status;
    }
  }
  for (const r of events) {
    const st = r?.status;
    const err = st && st !== "correct";
    const n = r?.notes?.[0];
    const pn = prev?.notes?.[0];
    if (st === "early") sc.early += 2.2;
    if (st === "late") sc.late += 2.2;
    if (err) {
      if (n)
        anchor = {
          string: clamp(n.string || 3, 1, 6),
          fret: clamp(n.fret ?? 5, 0, 22),
        };
      if ((r.notes?.length || 0) > 1 || (prev?.notes?.length || 0) > 1)
        sc.chords += 2.4;
      if (n && pn) {
        if (Math.abs((n.string || 0) - (pn.string || 0)) >= 2)
          sc.strings += 2.4;
        if (Math.abs((n.fret ?? 0) - (pn.fret ?? 0)) >= 4) sc.position += 2.4;
      }
      const dt = prev ? (r.time || 0) - (prev.time || 0) : 0;
      if (dt > 0 && dt < 36 / baseBpm) sc.speed += 2.1;
      sc.rhythm +=
        st === "missing" || st === "extra" || st === "uncertain" ? 1.6 : 0.6;
    }
    prev = r;
  }
  const kind = KINDS.reduce(
    (best, k) => (sc[k] > sc[best] ? k : best),
    "rhythm",
  );
  const s = clamp(anchor.string, 1, 6);
  const f = clamp(anchor.fret, 0, kind === "position" ? 15 : 19);
  const pat = {
    strings: [
      [0, 0],
      [2, 0],
      [0, 2],
      [-2, 2],
      [1, 0],
      [-1, 2],
      [2, 1],
      [0, 0],
    ],
    early: [
      [0, 0],
      [0, 2],
      [0, 3],
      [0, 2],
      [1, 0],
      [1, 2],
      [0, 2],
      [0, 0],
    ],
    late: [
      [0, 0],
      [0, 2],
      [1, 0],
      [1, 2],
      [0, 3],
      [0, 2],
      [0, 0],
      [1, 2],
    ],
    speed: [
      [0, 0],
      [0, 1],
      [0, 2],
      [0, 3],
      [1, 0],
      [1, 2],
      [0, 2],
      [0, 0],
    ],
    position: [
      [0, 0],
      [0, 2],
      [0, 5],
      [0, 7],
      [0, 5],
      [0, 2],
      [0, 4],
      [0, 0],
    ],
    chords: [
      [0, 0],
      [1, 2],
      [2, 2],
      [1, 2],
      [0, 3],
      [1, 2],
      [2, 0],
      [0, 0],
    ],
    rhythm: [
      [0, 0],
      [0, 0],
      [1, 2],
      [0, 0],
      [0, 3],
      [1, 2],
      [0, 2],
      [0, 0],
    ],
  }[kind];
  const notes = pat.map(([ds, df]) => ({
    string: clamp(s + ds, 1, 6),
    fret: clamp(f + df, 0, 22),
  }));
  const scale = {
    speed: 0.75,
    chords: 0.8,
    position: 0.8,
    early: 0.85,
    late: 0.85,
    strings: 0.9,
    rhythm: 0.9,
  }[kind];
  return { kind, notes, bpm: clamp(Math.round(baseBpm * scale), 30, 180) };
}

export function mentor(root, tr = (t) => t, history = [], currentBpm = 90) {
  if (!root) return;
  const list = Array.isArray(history) ? history.filter(Boolean) : [];
  const st = { level: "mid", goal: 4, ...loadState() };
  const now = Date.now();
  const weekCount = list.filter((h) => (h?.date || 0) >= now - 6048e5).length;
  const latest = list[list.length - 1] || null;
  const mid = Math.max(1, Math.floor(list.length / 2));
  const avg = (a) =>
    a.length ? a.reduce((x, y) => x + (y?.mastery || 0), 0) / a.length : 0;
  const trendDelta =
    list.length >= 2
      ? Math.round(avg(list.slice(mid)) - avg(list.slice(0, mid)))
      : 0;
  const tail = list
    .filter(
      (t) =>
        t.first === latest.first &&
        t.last === latest.last &&
        t.bpm === latest.bpm,
    )
    .slice(-3)
    .map((h) => h?.mastery || 0);
  const plateau =
    tail.length === 3 &&
    Math.max(...tail) - Math.min(...tail) <= 3 &&
    tail[2] < 95;
  const weak = latest?.weak
    ? tr("ölçü ", "bar ") + latest.weak
    : tr("ritim", "rhythm");
  const prev = list
    .slice(0, -1)
    .findLast(
      (t) =>
        t.first === latest.first &&
        t.last === latest.last &&
        t.bpm === latest.bpm,
    );
  const delta = prev ? (latest.mastery ?? 0) - (prev.mastery ?? 0) : 0;
  const effectText = prev
    ? tr(
        "Aynı bölüm ve tempoda önceki denemeye göre fark ",
        "Change since comparable take ",
      ) +
      (delta > 0 ? "+" : "") +
      delta +
      "/100"
    : tr(
        "Karşılaştırma için aynı bölümü aynı tempoda tekrar çal.",
        "Repeat this passage at the same tempo to compare.",
      );
  const render = () => {
    const wrap = el("section", "", { class: "mentor-coach" });
    wrap.append(el("h3", tr("Yerel Gitar Koçu", "Local Guitar Coach")));
    const goalRow = el("div", "", { class: "mentor-goal" });
    goalRow.append(
      el(
        "span",
        tr(
          `Haftalık Hedef: ${weekCount}/${st.goal} oturum `,
          `Weekly Goal: ${weekCount}/${st.goal} sessions `,
        ),
      ),
    );
    const goalIn = el("input", "", {
      type: "number",
      min: 1,
      max: 14,
      value: st.goal,
      "aria-label": tr("Haftalık hedef", "Weekly goal"),
    });
    goalIn.addEventListener("change", () => {
      st.goal = clamp(parseInt(goalIn.value, 10) || 4, 1, 14);
      saveState(st);
      render();
    });
    goalRow.append(goalIn);
    wrap.append(goalRow);
    const trendTxt =
      trendDelta > 2
        ? tr(
            `Uzun vadeli eğilim: Yükseliş (+${trendDelta}%)`,
            `Long-term trend: Up (+${trendDelta}%)`,
          )
        : trendDelta < -2
          ? tr(
              `Uzun vadeli eğilim: Düşüş (${trendDelta}%)`,
              `Long-term trend: Down (${trendDelta}%)`,
            )
          : tr(
              `Uzun vadeli eğilim: Dengeli (${trendDelta}%)`,
              `Long-term trend: Steady (${trendDelta}%)`,
            );
    if (list.length >= 2) wrap.append(el("p", trendTxt));
    if (plateau)
      wrap.append(
        el(
          "p",
          tr(
            "Plato tespit edildi: Tempoyu %15 düşürüp zayıf ölçüleri böl.",
            "Plateau detected: drop tempo 15% and isolate weak measures.",
          ),
        ),
      );
    wrap.append(el("p", effectText));
    const lvlRow = el("label", tr("Seviye: ", "Level: "));
    const sel = el("select");
    [
      ["beg", tr("Başlangıç", "Beginner")],
      ["mid", tr("Orta", "Intermediate")],
      ["adv", tr("İleri", "Advanced")],
    ].forEach(([v, lbl]) => {
      const o = el("option", lbl, { value: v });
      if (st.level === v) o.selected = true;
      sel.append(o);
    });
    sel.addEventListener("change", () => {
      st.level = sel.value;
      saveState(st);
      render();
    });
    lvlRow.append(sel);
    wrap.append(lvlRow);
    const base = latest?.bpm || currentBpm || 90;
    const ratio = plateau
      ? 0.85
      : st.level === "adv"
        ? 1.05
        : st.level === "beg"
          ? 0.75
          : 0.9;
    const target = clamp(Math.round(base * ratio), 30, 240);
    root.dataset.target = String(target);
    if (Number.isInteger(latest?.suggestedBpm))
      wrap.append(
        el(
          "p",
          tr("Önceki öneri ", "Previous target ") +
            latest.suggestedBpm +
            " BPM · " +
            tr("Çalınan ", "Played ") +
            latest.bpm +
            " BPM",
        ),
      );

    const planMap = {
      beg: [
        tr(
          `%75 tempo (${Math.max(30, Math.round(base * 0.75))} BPM) ile 2 ölçülük döngü`,
          `2-bar loops at 75% tempo (${Math.max(30, Math.round(base * 0.75))} BPM)`,
        ),
        tr(`Odak: ${weak} temel tekniği`, `Focus: ${weak} fundamentals`),
      ],
      mid: [
        tr(
          `%90 tempo (${Math.max(30, Math.round(base * 0.9))} BPM) ile zayıf geçişler`,
          `Weak transitions at 90% tempo (${Math.max(30, Math.round(base * 0.9))} BPM)`,
        ),
        tr(
          `Odak: ${weak} + tam bölüm akışı`,
          `Focus: ${weak} + full section flow`,
        ),
      ],
      adv: [
        tr(
          `%105 tempo (${Math.min(240, Math.round(base * 1.05))} BPM) ile kesintisiz çalım`,
          `Full run at 105% tempo (${Math.min(240, Math.round(base * 1.05))} BPM)`,
        ),
        tr(
          `Odak: ${weak} dinamik ve ton kontrolü`,
          `Focus: ${weak} dynamics & tone`,
        ),
      ],
    };
    const ul = el("ul");
    const plan = planMap[st.level] || planMap.mid;
    if (plateau) plan[0] = target + " BPM · " + weak;
    for (const item of plan) ul.append(el("li", item));
    wrap.append(el("h4", tr("Kişisel Şarkı Planı", "Personal Song Plan")), ul);
    root.replaceChildren(wrap);
  };
  render();
}
