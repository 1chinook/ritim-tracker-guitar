const DAY_MS = 864e5,
  GOAL_KEY = "guitar_progress_weekly_min",
  DEF_GOAL = 90;
let uid = 0;
const DAYS = {
  en: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
  tr: ["Paz", "Pzt", "Sal", "Çar", "Per", "Cum", "Cmt"],
};
const T = {
  en: {
    title: "Practice Progress",
    last7: "Last 7 days",
    streak: "Streak",
    score: "Avg score",
    tempo: "Sessions & BPM",
    weeklyGoal: "Weekly target (min)",
    dailyTitle: "Daily Practice (Last 7 Days)",
    goals: { rhythm: "Rhythm", picking: "Picking" },
    sessions: (n) => `${n} ${n === 1 ? "session" : "sessions"}`,
    min: (v) => `${v} min`,
    days: (n) => `${n}d`,
    best: (n) => `Best ${n}d`,
    prior7: (v) => `prior 7d: ${v} min`,
    goalStatus: (c, t, p) => `${c} / ${t} min (${p}%)`,
    cta: (g, b) => `Practice ${g} · ${b} BPM`,
    dayAria: (d, m, s) =>
      `${d}: ${m} min, ${s} ${s === 1 ? "session" : "sessions"}`,
    badges: {
      empty: "New",
      inactive: "Paused",
      rushing: "Rushing",
      dragging: "Dragging",
      inconsistent: "Inconsistent",
      low_score: "Focus",
      ready: "Ready +",
      unknown: "More data needed",
      steady: "Steady",
    },
    issues: {
      unknown: "No rhythm score yet. Try a short drill with the metronome.",
      empty:
        "No validated sessions yet. Start a relaxed rhythm drill to set your baseline.",
      inactive:
        "No practice in the last 7 days. Restart with a short, steady warm-up.",
      rushing:
        "Repeated rushing detected recently. Slow down and lock onto the click.",
      dragging:
        "Repeated dragging detected recently. Lower tempo slightly for cleaner picking.",
      inconsistent:
        "Timing or score consistency is fluctuating. Stabilize your pulse first.",
      low_score:
        "Accuracy dipped below 72%. Repeat this tempo cleanly to build control.",
      ready:
        "Strong, steady execution. Push tempo slightly higher to keep progressing.",
      steady:
        "Solid consistency. Keep building clean repetitions at this pace.",
    },
  },
  tr: {
    title: "Pratik İlerlemesi",
    last7: "Son 7 gün",
    streak: "Seri",
    score: "Ort. skor",
    tempo: "Oturum ve BPM",
    weeklyGoal: "Haftalık hedef (dk)",
    dailyTitle: "Günlük Pratik (Son 7 Gün)",
    goals: { rhythm: "Ritim", picking: "Pena" },
    sessions: (n) => `${n} oturum`,
    min: (v) => `${v} dk`,
    days: (n) => `${n}g`,
    best: (n) => `En iyi ${n}g`,
    prior7: (v) => `önceki 7g: ${v} dk`,
    goalStatus: (c, t, p) => `${c} / ${t} dk (%${p})`,
    cta: (g, b) => `${g} Çalış · ${b} BPM`,
    dayAria: (d, m, s) => `${d}: ${m} dk, ${s} oturum`,
    badges: {
      empty: "Yeni",
      inactive: "Ara",
      rushing: "Hızlanma",
      dragging: "Gecikme",
      inconsistent: "Dalgalı",
      low_score: "Odak",
      ready: "Hazır +",
      unknown: "Ölçüm gerekli",
      steady: "Dengeli",
    },
    issues: {
      empty:
        "Henüz doğrulanmış oturum yok. Temel için rahat bir ritim egzersizi başlat.",
      inactive:
        "Son 7 günde pratik kaydı yok. Kısa ve dengeli bir ısınmayla geri dön.",
      rushing:
        "Son oturumlarda tekrarlanan hızlanma var. Tempoyu düşürüp metronoma kilitlen.",
      dragging:
        "Son oturumlarda tekrarlanan gecikme var. Temiz pena için tempoyu biraz indir.",
      inconsistent:
        "Tempo veya skor tutarlılığı dalgalanıyor. Önce nabzını sabitle.",
      low_score:
        "Doğruluk %72 altına indi. Kontrol için bu tempoyu temizce tekrarla.",
      ready: "Güçlü ve dengeli icra. Gelişim için tempoyu biraz artır.",
      unknown: "Henüz ritim puanı yok. Metronomla kısa bir tekrar yap.",
      steady: "İyi tutarlılık. Mevcut tempoda temiz tekrarlarla devam et.",
    },
  },
};

const isNum = (v) => typeof v === "number" && Number.isFinite(v);
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const round1 = (v) => Math.round(v * 10) / 10;
const avg = (a) => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : null);
const stdDev = (a) => {
  if (a.length < 2) return 0;
  const m = avg(a);
  return Math.sqrt(a.reduce((s, x) => s + (x - m) ** 2, 0) / a.length);
};
const dayIdx = (ms) => {
  const d = new Date(ms);
  return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAY_MS;
};
const getLang = () =>
  typeof document !== "undefined" &&
  /^tr\b/i.test(document.documentElement?.lang || "")
    ? "tr"
    : "en";
const readGoal = () => {
  try {
    const v = Number(localStorage.getItem(GOAL_KEY)?.trim() || DEF_GOAL);
    return isNum(v) ? clamp(Math.round(v), 15, 1200) : DEF_GOAL;
  } catch {
    return DEF_GOAL;
  }
};
const saveGoal = (v) => {
  try {
    localStorage.setItem(GOAL_KEY, String(v));
  } catch {}
};
const setAttrs = (n, o) => {
  for (const [k, v] of Object.entries(o))
    if (v != null) n.setAttribute(k, String(v));
  return n;
};
const el = (tag, attrs, text) => {
  const n = document.createElement(tag);
  if (attrs) setAttrs(n, attrs);
  if (text != null) n.textContent = String(text);
  return n;
};

function validateRows(rows) {
  if (!Array.isArray(rows)) return [];
  const out = [];
  for (const r of rows) {
    if (!r || typeof r !== "object") continue;
    if (
      !isNum(r.date) ||
      r.date < 0 ||
      !isNum(r.target) ||
      r.target < 30 ||
      r.target > 240
    )
      continue;
    if (
      !isNum(r.count) ||
      r.count < 0 ||
      !isNum(r.duration) ||
      r.duration < 0 ||
      r.duration > 86400
    )
      continue;
    const tempo =
      r.tempo == null
        ? null
        : isNum(r.tempo) && r.tempo > 0 && r.tempo <= 400
          ? r.tempo
          : NaN;
    const score =
      r.score == null
        ? null
        : isNum(r.score) && r.score >= 0 && r.score <= 100
          ? r.score
          : NaN;
    if (Number.isNaN(tempo) || Number.isNaN(score)) continue;
    out.push({
      date: r.date,
      target: r.target,
      tempo,
      count: Math.round(r.count),
      duration: r.duration,
      score,
    });
  }
  return out.sort((a, b) => a.date - b.date);
}

function summarize(list) {
  const duration = list.reduce((s, r) => s + r.duration, 0),
    attacks = list.reduce((s, r) => s + r.count, 0);
  const scores = list.filter((r) => r.score !== null).map((r) => r.score),
    tempos = list.filter((r) => r.tempo !== null).map((r) => r.tempo);
  return {
    sessions: list.length,
    duration,
    minutes: round1(duration / 60),
    attacks,
    activeDays: new Set(list.map((r) => dayIdx(r.date))).size,
    avgScore: scores.length ? Math.round(avg(scores)) : null,
    avgBpm: tempos.length ? Math.round(avg(tempos)) : null,
    avgTarget: list.length ? Math.round(avg(list.map((r) => r.target))) : null,
  };
}

export function insights(rows, now = Date.now()) {
  const ts =
      isNum(now) && now >= 0 && now <= 8640000000000000 ? now : Date.now(),
    lang = getLang(),
    t = T[lang];
  const valid = validateRows(rows).filter((r) => r.date <= ts),
    today = dayIdx(ts),
    td = new Date(ts);
  const byDay = new Map(),
    curRows = [],
    prevRows = [];
  for (const r of valid) {
    const idx = dayIdx(r.date),
      age = today - idx;
    if (age >= 0 && age < 7) curRows.push(r);
    else if (age >= 7 && age < 14) prevRows.push(r);
    const b = byDay.get(idx) || { duration: 0, sessions: 0, scores: [] };
    b.duration += r.duration;
    b.sessions += 1;
    if (r.score !== null) b.scores.push(r.score);
    byDay.set(idx, b);
  }
  const current = summarize(curRows),
    previous = summarize(prevRows),
    daily = [];
  for (let off = 6; off >= 0; off--) {
    const idx = today - off,
      d = new Date(td.getFullYear(), td.getMonth(), td.getDate() - off),
      b = byDay.get(idx);
    const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    daily.push({
      dayIndex: idx,
      label: DAYS[lang][d.getDay()],
      date: iso,
      minutes: b ? round1(b.duration / 60) : 0,
      duration: b ? b.duration : 0,
      sessions: b ? b.sessions : 0,
      avgScore: b && b.scores.length ? Math.round(avg(b.scores)) : null,
    });
  }
  let streak = 0,
    cur = byDay.has(today) ? today : byDay.has(today - 1) ? today - 1 : null;
  while (cur !== null && byDay.has(cur)) {
    streak++;
    cur--;
  }
  const active = [...byDay.keys()]
    .filter((k) => k <= today)
    .sort((a, b) => a - b);
  let bestStreak = 0,
    run = 0;
  for (let i = 0; i < active.length; i++) {
    run = i && active[i] === active[i - 1] + 1 ? run + 1 : 1;
    if (run > bestStreak) bestStreak = run;
  }
  const mD = round1(current.minutes - previous.minutes);
  const sD =
    current.avgScore !== null && previous.avgScore !== null
      ? current.avgScore - previous.avgScore
      : null;
  const bD =
    current.avgBpm !== null && previous.avgBpm !== null
      ? current.avgBpm - previous.avgBpm
      : null;
  const trends = {
    minutesDelta: mD,
    minutesDir: mD > 0.5 ? "up" : mD < -0.5 ? "down" : "flat",
    scoreDelta: sD,
    scoreDir: sD === null ? null : sD >= 2 ? "up" : sD <= -2 ? "down" : "flat",
    sessionsDelta: current.sessions - previous.sessions,
    bpmDelta: bD,
  };
  const recent = curRows.length >= 3 ? curRows.slice(-8) : valid.slice(-8);
  const tRows = recent.filter((r) => r.tempo !== null),
    sRows = recent.filter((r) => r.score !== null);
  const rushN = tRows.filter(
    (r) => r.tempo - r.target >= Math.max(3, r.target * 0.03),
  ).length;
  const dragN = tRows.filter(
    (r) => r.target - r.tempo >= Math.max(3, r.target * 0.03),
  ).length;
  const rushing =
    tRows.length >= 2 &&
    rushN >= 2 &&
    rushN >= tRows.length * 0.6 &&
    dragN === 0;
  const dragging =
    tRows.length >= 2 &&
    dragN >= 2 &&
    dragN >= tRows.length * 0.6 &&
    rushN === 0;
  const inconsistent =
    !rushing &&
    !dragging &&
    ((rushN >= 1 && dragN >= 1 && tRows.length >= 2) ||
      (tRows.length >= 3 &&
        stdDev(tRows.map((r) => (r.tempo - r.target) / r.target)) >= 0.045) ||
      (sRows.length >= 3 && stdDev(sRows.map((r) => r.score)) >= 12));
  const rScore = sRows.length ? avg(sRows.map((r) => r.score)) : null;
  const baseBpm = recent.length
    ? Math.round(avg(recent.slice(-4).map((r) => r.target)))
    : 80;
  const rDur = recent.reduce((s, r) => s + r.duration, 0);
  const aps = rDur > 0 ? recent.reduce((s, r) => s + r.count, 0) / rDur : 0;
  let issue = "steady",
    goal = aps >= 2.5 || baseBpm >= 110 ? "picking" : "rhythm",
    bpm = baseBpm;
  if (!valid.length) {
    issue = "empty";
    goal = "rhythm";
    bpm = 80;
  } else if (!curRows.length) {
    issue = "inactive";
    goal = "rhythm";
    bpm = baseBpm - 5;
  } else if (rushing) {
    issue = "rushing";
    goal = "rhythm";
    bpm = baseBpm * 0.92;
  } else if (dragging) {
    issue = "dragging";
    goal = "picking";
    bpm = baseBpm * 0.9;
  } else if (inconsistent) {
    issue = "inconsistent";
    goal = "rhythm";
    bpm = baseBpm * 0.94;
  } else if (rScore === null) {
    issue = "unknown";
    goal = "rhythm";
  } else if (rScore < 72) {
    issue = "low_score";
    bpm = baseBpm * 0.95;
  } else if (rScore >= 85 && sRows.length >= 3) {
    issue = "ready";
    bpm = baseBpm + 5;
  }
  bpm = clamp(Math.round(bpm), 30, 240);
  return {
    lang,
    count: valid.length,
    rows: valid,
    current,
    previous,
    daily,
    streak,
    bestStreak,
    trends,
    flags: { rushing, dragging, inconsistent },
    issue,
    recommendation: { goal, bpm, advice: t.issues[issue] },
  };
}

export function mountProgress(root, rows, onGoal) {
  if (!root || typeof root.appendChild !== "function") return () => {};
  const data = insights(rows),
    t = T[data.lang],
    rec = data.recommendation,
    cleanups = [];
  const on = (n, ev, fn) => {
    n.addEventListener(ev, fn);
    cleanups.push(() => n.removeEventListener(ev, fn));
  };
  const wrap = el("section", { "aria-label": t.title }),
    head = el("div", { class: "sx-row" });
  head.append(
    el("h3", null, t.title),
    el("small", null, `${t.badges[data.issue]} · ${t.sessions(data.count)}`),
  );
  const kpi = el("div", { class: "sx-grid" });
  const card = (l, v, s) => {
    const a = el("article");
    a.append(el("div", null, l), el("strong", null, v), el("div", null, s));
    return a;
  };
  const mD = data.trends.minutesDelta,
    sD = data.trends.scoreDelta,
    bpmTxt = data.current.avgBpm || data.current.avgTarget;
  kpi.append(
    card(
      t.last7,
      t.min(data.current.minutes),
      `${mD > 0 ? "+" : ""}${mD} (${t.prior7(data.previous.minutes)})`,
    ),
    card(t.streak, t.days(data.streak), t.best(data.bestStreak)),
    card(
      t.score,
      data.current.avgScore !== null ? `${data.current.avgScore}%` : "—",
      sD !== null
        ? `${sD > 0 ? "+" : ""}${sD}`
        : data.previous.avgScore !== null
          ? `${data.previous.avgScore}%`
          : "—",
    ),
    card(
      t.tempo,
      t.sessions(data.current.sessions),
      bpmTxt ? `${bpmTxt} BPM` : "—",
    ),
  );
  let target = readGoal();
  const id = `pg-goal-${++uid}`,
    goalSec = el("section", { "aria-label": t.weeklyGoal }),
    goalRow = el("div", { class: "sx-row" });
  const inp = el("input", {
      id,
      type: "number",
      min: 15,
      max: 1200,
      step: 1,
      value: target,
    }),
    out = el("output", { for: id, "aria-live": "polite" }),
    gm = el("meter", { min: 0 });
  const sync = (v) => {
    target = clamp(Math.round(v), 15, 1200);
    const pct = Math.min(
        999,
        Math.round((data.current.minutes / target) * 100),
      ),
      txt = t.goalStatus(data.current.minutes, target, pct);
    out.textContent = txt;
    setAttrs(gm, {
      max: target,
      low: Math.round(target * 0.4),
      high: Math.round(target * 0.8),
      optimum: target,
      value: data.current.minutes,
      "aria-label": `${t.weeklyGoal}: ${txt}`,
    }).textContent = txt;
  };
  sync(target);
  on(inp, "input", () => {
    const v = Number(inp.value);
    if (inp.value.trim() !== "" && isNum(v) && v >= 15 && v <= 1200) {
      sync(v);
      saveGoal(target);
    }
  });
  on(inp, "change", () => {
    const raw = inp.value.trim(),
      v = raw === "" ? DEF_GOAL : Number(raw);
    sync(isNum(v) ? v : DEF_GOAL);
    inp.value = String(target);
    saveGoal(target);
  });
  goalRow.append(el("label", { for: id }, t.weeklyGoal), inp, out);
  goalSec.append(goalRow, gm);
  const chartSec = el("section", { "aria-label": t.dailyTitle }),
    chart = el("div", {
      class: "sx-grid",
      role: "list",
      "aria-label": t.dailyTitle,
    });
  const maxM = Math.max(15, ...data.daily.map((d) => d.minutes));
  for (const d of data.daily) {
    const it = el("div", { role: "listitem" }),
      desc = t.dayAria(d.label, d.minutes, d.sessions);
    it.append(
      el("div", { title: d.date }, d.label),
      el(
        "meter",
        { min: 0, max: maxM, value: d.minutes, "aria-label": desc },
        t.min(d.minutes),
      ),
      el("div", null, t.min(d.minutes)),
    );
    chart.append(it);
  }
  chartSec.append(el("h4", null, t.dailyTitle), chart);
  const foot = el("div", { class: "sx-row" }),
    btn = el("button", { type: "button" }, t.cta(t.goals[rec.goal], rec.bpm));
  on(btn, "click", () => {
    if (typeof onGoal === "function") onGoal(rec.goal, rec.bpm);
  });
  foot.append(el("p", null, rec.advice), btn);
  wrap.append(head, kpi, goalSec, chartSec, foot);
  root.textContent = "";
  root.appendChild(wrap);
  return () => {
    while (cleanups.length) cleanups.pop()();
    if (wrap.parentNode) wrap.parentNode.removeChild(wrap);
  };
}
