const DAY = 864e5,
  KEY = "tapeCoach.goalDays";
const ERRS = new Set([
  "early",
  "late",
  "wrong",
  "missing",
  "extra",
  "uncertain",
]);
let memGoal = 5,
  uid = 0;
const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
const avg = (a) => (a.length ? a.reduce((s, v) => s + v, 0) / a.length : 0);
const sign = (n) => (n > 0 ? `+${n}` : `${n}`);
const dayKey = (ms) => {
  const d = new Date(ms);
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
};
const validTakes = (takes) =>
  (Array.isArray(takes) ? takes : [])
    .filter(
      (x) =>
        x &&
        typeof x === "object" &&
        !x.draft &&
        x.completed !== false &&
        (typeof x.clip === "string" ? x.clip.trim() : Boolean(x.clip)) &&
        Number.isFinite(x.at) &&
        x.at > 0 &&
        Number.isFinite(x.mastery) &&
        x.mastery >= 0 &&
        x.mastery <= 100 &&
        (x.bpm == null || (Number.isFinite(x.bpm) && x.bpm >= 0)) &&
        (x.rows == null || Array.isArray(x.rows)),
    )
    .sort((a, b) => b.at - a.at);
const stats = (list) => ({
  takes: list.length,
  days: new Set(list.map((x) => dayKey(x.at))).size,
  avgMastery: Math.round(avg(list.map((x) => x.mastery))),
  avgBpm: Math.round(avg(list.map((x) => x.bpm).filter((b) => b > 0))),
});
const analyze = (list) => {
  if (!list.length) return null;
  const errMap = new Map(),
    measMap = new Map();
  list.forEach((tk, i) => {
    for (const r of tk.rows || []) {
      if (!r || !ERRS.has(r.status)) continue;
      const e =
        errMap.get(r.status) ||
        errMap
          .set(r.status, { type: r.status, count: 0, s: new Set(), ms: [] })
          .get(r.status);
      e.count++;
      e.s.add(i);
      if (Number.isFinite(r.ms)) e.ms.push(r.ms);
      if (Number.isFinite(r.measure) && r.measure > 0) {
        const m =
          measMap.get(r.measure) ||
          measMap
            .set(r.measure, { measure: r.measure, count: 0, s: new Set() })
            .get(r.measure);
        m.count++;
        m.s.add(i);
      }
    }
  });
  const eTop = [...errMap.values()].sort(
    (a, b) =>
      b.s.size - a.s.size || b.count - a.count || a.type.localeCompare(b.type),
  )[0];
  const mTop = [...measMap.values()].sort(
    (a, b) => b.s.size - a.s.size || b.count - a.count || a.measure - b.measure,
  )[0];
  const latest = list[0],
    prevM = list.slice(1, 4).map((x) => x.mastery);
  const trend = prevM.length ? Math.round(latest.mastery - avg(prevM)) : 0;
  const baseBpm =
    latest.bpm > 0
      ? Math.round(latest.bpm)
      : Math.round(avg(list.map((x) => x.bpm).filter((b) => b > 0))) || 80;
  const m = latest.mastery;
  const step =
    m >= 92 && trend >= 0
      ? 6
      : m >= 84 && trend >= -2
        ? 3
        : m < 65 || trend <= -8
          ? -Math.max(5, Math.round(baseBpm * 0.1))
          : m < 75
            ? -4
            : 0;
  const targetBpm = clamp(baseBpm + step, 30, 240);
  const error =
    eTop?.s.size >= 2
      ? {
          type: eTop.type,
          count: eTop.count,
          sessions: eTop.s.size,
          avgMs: eTop.ms.length ? Math.round(avg(eTop.ms)) : null,
        }
      : null;
  const weakMeasure =
    mTop?.s.size >= 2
      ? { measure: mTop.measure, count: mTop.count, sessions: mTop.s.size }
      : null;
  const plan = [
    ["isolate", -12, 12],
    ["drill", -8, 15],
    ["bridge", -5, 15],
    ["groove", -2, 18],
    ["lock", 0, 18],
    ["stretch", 4, 15],
    ["record", 0, 20],
  ].map(([focus, off, mins], idx) => ({
    day: idx + 1,
    focus,
    bpm: clamp(targetBpm + off, 30, 240),
    mins,
  }));
  return {
    takes: list.length,
    latestMastery: Math.round(m),
    trend,
    baseBpm,
    targetBpm,
    error,
    weakMeasure,
    plan,
  };
};

export function weekly(takes, now = Date.now()) {
  const ref = Number.isFinite(now) ? now : Date.now(),
    list = validTakes(takes).filter((t) => t.at <= ref);
  const current = stats(
    list.filter((x) => x.at >= ref - 7 * DAY && x.at <= ref),
  );
  const prior = stats(
    list.filter((x) => x.at >= ref - 14 * DAY && x.at < ref - 7 * DAY),
  );
  const delta = {
    takes: current.takes - prior.takes,
    days: current.days - prior.days,
    mastery: current.avgMastery - prior.avgMastery,
    bpm: current.avgBpm - prior.avgBpm,
  };
  const grouped = new Map(),
    bySong = Object.create(null);
  for (const tk of list) {
    const k = typeof tk.title === "string" ? tk.title.trim() : "";
    (grouped.get(k) || grouped.set(k, []).get(k)).push(tk);
  }
  for (const [k, v] of grouped) bySong[k] = analyze(v);
  return {
    total: list.length,
    current,
    prior,
    delta,
    songs: [...grouped.keys()],
    analysis: analyze(list),
    bySong,
  };
}

const getGoal = () => {
  try {
    const v = Number(globalThis.localStorage?.getItem(KEY));
    return v >= 1 && v <= 7 ? Math.round(v) : memGoal;
  } catch {
    return memGoal;
  }
};
const setGoal = (v) => {
  memGoal = clamp(Math.round(Number.isFinite(Number(v)) ? Number(v) : 5), 1, 7);
  try {
    globalThis.localStorage?.setItem(KEY, String(memGoal));
  } catch {}
  return memGoal;
};
const el = (tag, cls, text, attrs, ...kids) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = String(text);
  if (attrs)
    for (const [k, v] of Object.entries(attrs))
      if (v != null) n.setAttribute(k, String(v));
  if (kids.length) n.append(...kids);
  return n;
};

export function performanceCoach(root, takes, tr) {
  if (!root) return null;
  const t = typeof tr === "function" ? tr : (s) => s,
    id = ++uid,
    data = weekly(takes);
  const errName = (k) =>
    ({
      early: t("Erken vuruş", "Rushing"),
      late: t("Geç vuruş", "Dragging"),
      wrong: t("Yanlış nota", "Wrong note"),
      missing: t("Eksik nota", "Missed note"),
      extra: t("Fazla nota", "Extra note"),
      uncertain: t("Belirsiz vuruş", "Uncertain hit"),
    })[k] || t("Tekrarlayan hata yok", "No recurring error");
  const drill = (a, m) =>
    ({
      early: t(
        `${m} üzerinde 2-4 metronomla aceleyi frenle (${a.targetBpm} BPM).`,
        `Hold back rushing on ${m} with 2&4 click (${a.targetBpm} BPM).`,
      ),
      late: t(
        `${m} üzerinde 16'lık sayarak vuruş önüne otur (${a.targetBpm} BPM).`,
        `Subdivide 16ths on ${m} to lock on beat (${a.targetBpm} BPM).`,
      ),
      wrong: t(
        `${m} parmak yerleşimini 5 temiz tekrar çalış (${a.targetBpm} BPM).`,
        `Loop fingering on ${m} for 5 clean reps (${a.targetBpm} BPM).`,
      ),
      missing: t(
        `${m} geçişinde kesintisiz pena akışıyla eksik notaları tamamla (${a.targetBpm} BPM).`,
        `Keep steady picking on ${m} to eliminate misses (${a.targetBpm} BPM).`,
      ),
      extra: t(
        `${m} sırasında tel susturma ve temiz bırakış çalış (${a.targetBpm} BPM).`,
        `Practice string muting and clean releases on ${m} (${a.targetBpm} BPM).`,
      ),
      uncertain: t(
        `${m} dinamiklerini net artikülasyonla belirginleştir (${a.targetBpm} BPM).`,
        `Articulate dynamics cleanly on ${m} (${a.targetBpm} BPM).`,
      ),
    })[a.error?.type] ||
    t(
      `Parçayı ${a.targetBpm} BPM hedefinde baştan sona akıcı çal.`,
      `Play full run smoothly at ${a.targetBpm} BPM.`,
    );
  const focus = (f, a, m) =>
    ({
      isolate: t(`${m} izole yavaş tekrar`, `Isolate ${m} slowly`),
      drill: !a.error
        ? t("Temel teknik egzersizi", "Fundamentals drill")
        : t(
            `${errName(a.error?.type)} teknik egzersizi`,
            `${errName(a.error?.type)} technical drill`,
          ),
      bridge: t(
        `${m} öncesi ve sonrası geçiş bağı`,
        `Bridge before/after ${m}`,
      ),
      groove: t(
        "Metronomla bütün bölüm akışı",
        "Full-section groove with click",
      ),
      lock: t("Hedef tempoda temiz kayıt denemesi", "Clean target-tempo lock"),
      stretch: t(
        "Kısa hız aşımı ve hedefe dönüş",
        "Brief over-tempo push & settle",
      ),
      record: t(
        "Haftalık kıyas kaydı al ve kontrol et",
        "Record weekly benchmark clip",
      ),
    })[f];
  root.textContent = "";
  const box = el(
    "section",
    "pc-week",
    null,
    {
      "aria-label": t(
        "Tape Coach Haftalık Gelişim",
        "Tape Coach Weekly Progress",
      ),
    },
    el(
      "h2",
      "pc-title",
      t("Tape Coach · Haftalık Gelişim", "Tape Coach · Weekly Progress"),
    ),
  );
  if (!data.total) {
    box.append(
      el(
        "p",
        "pc-empty",
        t(
          "Henüz geçerli kayıt yok. Klipli ve taslak olmayan kayıt alınca haftalık gelişim ve 7 günlük plan oluşur.",
          "No valid takes yet. Record a non-draft clip to unlock weekly progress and a 7-day plan.",
        ),
        { role: "status" },
      ),
    );
    root.append(box);
    return data;
  }
  const { current: cur, prior, delta } = data,
    gId = `pc-goal-${id}`,
    sId = `pc-song-${id}`,
    initG = getGoal();
  const cmp = el(
    "div",
    "pc-compare",
    null,
    {
      role: "region",
      "aria-label": t(
        "Son 7 gün ve önceki 7 gün kıyaslaması",
        "Past 7 vs prior 7 days comparison",
      ),
    },
    el(
      "p",
      "pc-stat",
      t(
        `Son 7 gün: ${cur.takes} kayıt (${sign(delta.takes)}), ${cur.days} gün (${sign(delta.days)}), ustalık %${cur.avgMastery} (${sign(delta.mastery)}), ort. ${cur.avgBpm || "-"} BPM (${sign(delta.bpm)})`,
        `Past 7d: ${cur.takes} takes (${sign(delta.takes)}), ${cur.days} days (${sign(delta.days)}), mastery ${cur.avgMastery}% (${sign(delta.mastery)}), avg ${cur.avgBpm || "-"} BPM (${sign(delta.bpm)})`,
      ),
    ),
    el(
      "p",
      "pc-sub",
      t(
        `Önceki 7 gün: ${prior.takes} kayıt, ${prior.days} gün, ustalık %${prior.avgMastery}, ort. ${prior.avgBpm || "-"} BPM`,
        `Prior 7d: ${prior.takes} takes, ${prior.days} days, mastery ${prior.avgMastery}%, avg ${prior.avgBpm || "-"} BPM`,
      ),
    ),
  );
  const goalIn = el("input", "pc-goal-input", null, {
    id: gId,
    type: "number",
    min: 1,
    max: 7,
    inputmode: "numeric",
    value: initG,
  });
  const prog = el("progress", "pc-progress", null, {
    max: initG,
    value: Math.min(cur.days, initG),
    "aria-label": t("Haftalık hedef ilerlemesi", "Weekly goal progress"),
  });
  const goalTxt = el("span", "pc-goal-status", "", {
    role: "status",
    "aria-live": "polite",
  });
  const syncGoal = (val, force) => {
    const n = Number(val);
    if (!force && (!Number.isInteger(n) || n < 1 || n > 7)) return;
    const g = setGoal(val);
    if (force) goalIn.value = String(g);
    prog.max = g;
    prog.value = Math.min(cur.days, g);
    const pct = Math.min(100, Math.round((cur.days / g) * 100));
    goalTxt.textContent = t(
      `${cur.days}/${g} gün (%${pct})${cur.days >= g ? " · Hedef tamamlandı" : ""}`,
      `${cur.days}/${g} days (${pct}%)${cur.days >= g ? " · Goal met" : ""}`,
    );
  };
  goalIn.addEventListener("input", () => syncGoal(goalIn.value, false));
  goalIn.addEventListener("change", () => syncGoal(goalIn.value, true));
  const goalRow = el(
    "div",
    "pc-goal",
    null,
    null,
    el("label", "pc-label", t("Haftalık gün hedefi:", "Weekly day goal:"), {
      for: gId,
    }),
    goalIn,
    prog,
    goalTxt,
  );
  syncGoal(initG, true);
  const sel = el(
    "select",
    "pc-song-select",
    null,
    { id: sId },
    ...data.songs.map((title) =>
      el("option", null, title || t("Adsız Parça", "Untitled Song"), {
        value: title,
      }),
    ),
  );
  const songRow = el(
    "div",
    "pc-song-bar",
    null,
    null,
    el("label", "pc-label", t("Parça seç:", "Select song:"), { for: sId }),
    sel,
  );
  const detail = el("div", "pc-detail", null, { "aria-live": "polite" });
  const renderSong = () => {
    const a = data.bySong[sel.value] || data.analysis;
    const mTxt = a.weakMeasure
      ? t(`Ölçü ${a.weakMeasure.measure}`, `Measure ${a.weakMeasure.measure}`)
      : t("kritik bölüm", "focus section");
    const eInfo = a.error
      ? `${errName(a.error.type)} (${t(`${a.error.sessions} oturum, ${a.error.count} kez`, `${a.error.sessions} sessions, ${a.error.count}x`)}${a.error.avgMs != null ? `, ${sign(a.error.avgMs)} ms` : ""})`
      : errName();
    const mInfo = a.weakMeasure
      ? `${mTxt} (${t(`${a.weakMeasure.sessions} oturum, ${a.weakMeasure.count} hata`, `${a.weakMeasure.sessions} sessions, ${a.weakMeasure.count} errors`)})`
      : t("Tekrarlayan zayıf ölçü yok", "No recurring weak measure");
    const planEl = el(
      "ol",
      "pc-plan",
      null,
      {
        "aria-label": t(
          "7 günlük kişisel çalışma planı",
          "Personalized 7-day practice plan",
        ),
      },
      ...a.plan.map((d) =>
        el(
          "li",
          "pc-day",
          t(
            `Gün ${d.day}: ${focus(d.focus, a, mTxt)} · ${d.bpm} BPM · ${d.mins} dk`,
            `Day ${d.day}: ${focus(d.focus, a, mTxt)} · ${d.bpm} BPM · ${d.mins} min`,
          ),
        ),
      ),
    );
    detail.textContent = "";
    detail.append(
      el(
        "p",
        "pc-err",
        t(`Tekrarlayan hata: ${eInfo}`, `Recurring error: ${eInfo}`),
      ),
      el("p", "pc-weak", t(`Zayıf ölçü: ${mInfo}`, `Weak measure: ${mInfo}`)),
      el(
        "p",
        "pc-bpm",
        t(
          `Uyarlamalı hedef BPM: ${a.targetBpm} (baz ${a.baseBpm} · ustalık %${a.latestMastery}, eğilim ${sign(a.trend)})`,
          `Adaptive target BPM: ${a.targetBpm} (base ${a.baseBpm} · mastery ${a.latestMastery}%, trend ${sign(a.trend)})`,
        ),
      ),
      el(
        "p",
        "pc-next",
        t(
          `Sıradaki egzersiz: ${drill(a, mTxt)}`,
          `Next exercise: ${drill(a, mTxt)}`,
        ),
      ),
      planEl,
    );
  };
  sel.addEventListener("change", renderSong);
  renderSong();
  box.append(cmp, goalRow, songRow, detail);
  root.append(box);
  return data;
}
