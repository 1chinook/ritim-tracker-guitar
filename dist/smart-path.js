import {
  el,
  button,
  field,
  select,
  number,
  tr,
  read,
  save,
} from "./smart-ui.js";
import { insights } from "./progress.js";

const GOALS = [
  "rhythm",
  "picking",
  "chords",
  "scales",
  "speed",
  "fingers",
  "strings",
];
const GENRES = ["rock", "metal", "blues", "jazz", "funk", "acoustic", "pop"];
const MINS = [5, 10, 15, 20, 30, 45, 60];
const STORE_KEY = "ritim_izi_career_v1";
const DEF_PREFS = { genre: "rock", goal: "rhythm", target: 120, minutes: 15 };

const num = (v, d = 0) => (typeof v === "number" && Number.isFinite(v) ? v : d);

function dayKey(ms) {
  const d = new Date(ms);
  if (Number.isNaN(d.getTime())) return "";
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function cleanRows(rows) {
  if (!Array.isArray(rows)) return [];
  return rows
    .filter((r) => r && typeof r === "object")
    .map((r) => ({
      date: num(r.date, 0),
      target: Math.max(0, num(r.target, 0)),
      duration: Math.max(0, num(r.duration, 0)),
      tempo: r.tempo == null ? null : num(r.tempo, null),
      score:
        r.score == null ? null : Math.min(100, Math.max(0, num(r.score, 0))),
      count: Math.max(0, num(r.count, 0)),
    }));
}

function cleanWins(wins) {
  if (!Array.isArray(wins)) return [];
  return wins
    .filter((w) => w && typeof w === "object" && typeof w.day === "string")
    .map((w) => ({
      day: w.day.slice(0, 10),
      notes: Math.max(0, Math.round(num(w.notes, 0))),
      rhythm: Math.max(0, Math.round(num(w.rhythm, 0))),
    }));
}

function cleanPrefs(p) {
  const o = p && typeof p === "object" ? p : {};
  const genre = GENRES.includes(o.genre) ? o.genre : DEF_PREFS.genre;
  const goal = GOALS.includes(o.goal) ? o.goal : DEF_PREFS.goal;
  const target = Math.min(
    240,
    Math.max(40, Math.round(num(Number(o.target), DEF_PREFS.target))),
  );
  const minutes = MINS.includes(Number(o.minutes))
    ? Number(o.minutes)
    : DEF_PREFS.minutes;
  return { genre, goal, target, minutes };
}

function safeInsights(rows) {
  try {
    const res = insights(rows);
    if (res)
      return {
        ...res,
        issue:
          {
            rushing: tr("Öne kaçma", "Rushing"),
            dragging: tr("Geride kalma", "Dragging"),
            inconsistent: tr("Düzensiz ritim", "Uneven rhythm"),
            low_score: tr("Düşük skor", "Low score"),
          }[res.issue] || null,
      };
  } catch {}
  return {
    issue: null,
    recommendation: { goal: "rhythm", bpm: 80, advice: "" },
    streak: 0,
    current: { minutes: 0, avgScore: null, sessions: 0 },
    previous: { minutes: 0, avgScore: null, sessions: 0 },
  };
}

function goalName(g) {
  const m = {
    rhythm: tr("Ritim", "Rhythm"),
    picking: tr("Pena Tekniği", "Picking"),
    chords: tr("Akor Geçişi", "Chords"),
    scales: tr("Gam & Diziler", "Scales"),
    speed: tr("Hız & Kontrol", "Speed"),
    fingers: tr("Parmak Bağımsızlığı", "Fingers"),
    strings: tr("Tel & Klavye", "Strings"),
  };
  return m[g] || m.rhythm;
}

function genreName(g) {
  const m = {
    rock: tr("Rock", "Rock"),
    metal: tr("Metal", "Metal"),
    blues: tr("Blues", "Blues"),
    jazz: tr("Caz", "Jazz"),
    funk: tr("Funk", "Funk"),
    acoustic: tr("Akustik", "Acoustic"),
    pop: tr("Pop", "Pop"),
  };
  return m[g] || m.rock;
}

function fmtDur(sec) {
  if (!sec || sec <= 0) return "—";
  const m = Math.floor(sec / 60);
  const s = Math.round(sec % 60);
  return m > 0
    ? `${m} ${tr("dk", "m")}${s ? ` ${s} ${tr("sn", "s")}` : ""}`
    : `${s} ${tr("sn", "s")}`;
}

export function career(rows, wins, now = Date.now()) {
  const list = cleanRows(rows);
  const wlist = cleanWins(wins);
  const nowMs = Number.isFinite(now) ? now : Date.now();
  const anchor = new Date(nowMs);
  const y0 = anchor.getFullYear(),
    m0 = anchor.getMonth(),
    d0 = anchor.getDate();
  const today = dayKey(nowMs);

  const byDay = new Map();
  const getDay = (k) => {
    if (!byDay.has(k))
      byDay.set(k, { day: k, sec: 0, sessions: 0, notes: 0, rhythm: 0 });
    return byDay.get(k);
  };

  let xp = 0,
    totalSec = 0,
    totalCount = 0,
    bestScore = null,
    bestCleanBpm = null,
    bestAnyBpm = null,
    longestSec = 0;
  let cleanSessions = 0,
    midBpmClean = 0,
    fastClean = 0,
    highAcc = 0;

  for (const r of list) {
    totalSec += r.duration;
    totalCount += r.count;
    if (r.duration > longestSec) longestSec = r.duration;
    if (r.score != null && (bestScore == null || r.score > bestScore))
      bestScore = Math.round(r.score);
    const bpmRef = r.target || r.tempo || 0;
    if (bpmRef > 0 && (bestAnyBpm == null || bpmRef > bestAnyBpm))
      bestAnyBpm = Math.round(bpmRef);
    const clean = r.score != null && r.score >= 75;
    if (bpmRef > 0 && clean && (bestCleanBpm == null || bpmRef > bestCleanBpm))
      bestCleanBpm = Math.round(bpmRef);
    if (r.score != null && r.score >= 80) cleanSessions++;
    if (r.score != null && r.score >= 85) highAcc++;
    if (clean && bpmRef >= 60 && bpmRef <= 115) midBpmClean++;
    if (bpmRef >= 120 && r.score != null && r.score >= 80) fastClean++;
    xp +=
      Math.round((r.duration / 60) * 10) +
      (r.duration >= 60 ? 15 : 5) +
      (r.score != null ? Math.round(r.score * 0.4) : 0) +
      Math.min(20, Math.round(r.count * 0.5));
    const k = r.date > 0 ? dayKey(r.date) : "";
    if (k) {
      const d = getDay(k);
      d.sec += r.duration;
      d.sessions += 1;
    }
  }

  let totalNotes = 0,
    totalRhythm = 0;
  for (const w of wlist) {
    totalNotes += w.notes;
    totalRhythm += w.rhythm;
    xp += w.notes * 3 + w.rhythm * 4;
    if (w.day) {
      const d = getDay(w.day);
      d.notes += w.notes;
      d.rhythm += w.rhythm;
    }
  }

  const totalMin = Math.round(totalSec / 60);
  const sessions = list.length;

  // The cumulative threshold to enter level n is 40 * (n² - 1).
  const level = Math.floor(Math.sqrt(xp / 40 + 1));
  const nextXp = 120 + (level - 1) * 80;
  const rem = xp - 40 * (level * level - 1);
  const pct = Math.min(100, Math.round((rem / nextXp) * 100));
  const rank =
    level < 3
      ? tr("Aday Gitarist", "Rookie Guitarist")
      : level < 5
        ? tr("Ritim Öğrencisi", "Rhythm Apprentice")
        : level < 8
          ? tr("Sahne Adayı", "Stage Contender")
          : level < 12
            ? tr("Stüdyo Gitaristi", "Session Guitarist")
            : tr("Teyp Ustası", "Tape Virtuoso");

  const activeDay = (k) => {
    const d = byDay.get(k);
    return !!(
      d &&
      (d.sec > 0 || d.sessions > 0 || d.notes > 0 || d.rhythm > 0)
    );
  };
  let streak = 0;
  let off = activeDay(today) ? 0 : 1;
  while (off < 3650) {
    const k = dayKey(new Date(y0, m0, d0 - off).getTime());
    if (!activeDay(k)) break;
    streak++;
    off++;
  }

  let bestDayMin = 0;
  for (const d of byDay.values()) {
    const m = Math.round(d.sec / 60);
    if (m > bestDayMin) bestDayMin = m;
  }

  const heatmap = [];
  for (let i = 0; i < 35; i++) {
    const dt = new Date(y0, m0, d0 - (34 - i));
    const k = dayKey(dt.getTime());
    const d = byDay.get(k);
    const min = d ? Math.round(d.sec / 60) : 0;
    const sc = d ? d.sessions : 0;
    const nt = d ? d.notes : 0;
    const rh = d ? d.rhythm : 0;
    const act = min + nt * 0.5 + rh * 0.75 + (sc > 0 && min === 0 ? 2 : 0);
    const lvl = act <= 0 ? 0 : act < 10 ? 1 : act < 20 ? 2 : act < 35 ? 3 : 4;
    heatmap.push({
      day: k,
      weekday: dt.getDay(),
      min,
      sessions: sc,
      notes: nt,
      rhythm: rh,
      level: lvl,
    });
  }

  const td = byDay.get(today) || { sec: 0, sessions: 0, notes: 0, rhythm: 0 };
  const todayMin = Math.round(td.sec / 60);
  const missions = [
    {
      id: "min",
      title: tr("10 dk Pratik", "10 min Practice"),
      cur: todayMin,
      goal: 10,
      done: todayMin >= 10,
    },
    {
      id: "rhy",
      title: tr("8 Ölçü Ritim", "8 Rhythm Bars"),
      cur: td.rhythm,
      goal: 8,
      done: td.rhythm >= 8,
    },
    {
      id: "not",
      title: tr("10 Doğru Nota", "10 Correct Notes"),
      cur: td.notes,
      goal: 10,
      done: td.notes >= 10,
    },
  ];

  const topBpm = bestCleanBpm != null ? bestCleanBpm : bestAnyBpm;
  const badges = [
    {
      id: "first",
      name: tr("İlk Kayıt", "First Take"),
      desc: tr("1 oturum tamamla", "Complete 1 session"),
      unlocked: sessions >= 1,
    },
    {
      id: "s3",
      name: tr("3 Gün Seri", "3-Day Streak"),
      desc: tr("Üst üste 3 gün çalış", "Practice 3 days in a row"),
      unlocked: streak >= 3,
    },
    {
      id: "s7",
      name: tr("Haftalık Seri", "7-Day Streak"),
      desc: tr("Üst üste 7 gün çalış", "Practice 7 days in a row"),
      unlocked: streak >= 7,
    },
    {
      id: "acc",
      name: tr("Keskin Kulak", "Sharp Ear 90%+"),
      desc: tr("90+ skor al", "Score 90+ in a session"),
      unlocked: bestScore != null && bestScore >= 90,
    },
    {
      id: "bpm",
      name: tr("130+ BPM", "130+ BPM Clean"),
      desc: tr("130+ BPM temiz çal", "Play clean at 130+ BPM"),
      unlocked: bestCleanBpm != null && bestCleanBpm >= 130,
    },
    {
      id: "rhy",
      name: tr("Ritim Ustası", "50 Rhythm Bars"),
      desc: tr("50 ölçü ritim tamamla", "Log 50 rhythm bars"),
      unlocked: totalRhythm >= 50,
    },
    {
      id: "not",
      name: tr("Klavye Kaşifi", "50 Correct Notes"),
      desc: tr("50 doğru nota bul", "Answer 50 notes right"),
      unlocked: totalNotes >= 50,
    },
    {
      id: "hr",
      name: tr("1 Saat Bant", "1 Hour on Tape"),
      desc: tr("Toplam 60 dk pratik", "Accumulate 60 min"),
      unlocked: totalMin >= 60,
    },
  ];

  const mkSkill = (id, tier, req, rawPts, metric) => {
    const spct = Math.min(100, Math.max(0, Math.round(rawPts)));
    return {
      id,
      name: goalName(id),
      tier,
      req,
      pct: spct,
      lvl: Math.min(5, Math.floor(spct / 20)),
      metric,
      unlocked: true,
    };
  };
  const skills = [
    mkSkill(
      "rhythm",
      1,
      [],
      totalRhythm * 2 + sessions * 8,
      `${totalRhythm} ${tr("ölçü", "bars")}`,
    ),
    mkSkill(
      "strings",
      1,
      [],
      totalNotes * 2 + sessions * 4,
      `${totalNotes} ${tr("nota", "notes")}`,
    ),
    mkSkill(
      "fingers",
      1,
      [],
      totalMin * 2 + sessions * 6,
      `${totalMin} ${tr("dk", "min")}`,
    ),
    mkSkill(
      "picking",
      2,
      ["rhythm"],
      totalCount * 1.5 + cleanSessions * 16,
      `${totalCount} ${tr("tekrar", "reps")}`,
    ),
    mkSkill(
      "chords",
      2,
      ["fingers"],
      midBpmClean * 22 + totalMin,
      `${midBpmClean} ${tr("temiz", "clean")}`,
    ),
    mkSkill(
      "scales",
      2,
      ["strings"],
      totalNotes + highAcc * 18,
      `${highAcc} ${tr("85+ skor", "85+ runs")}`,
    ),
    mkSkill(
      "speed",
      3,
      ["picking", "scales"],
      fastClean * 25 + Math.max(0, (bestCleanBpm || 0) - 100),
      topBpm ? `${topBpm} BPM` : "—",
    ),
  ];
  const sMap = Object.fromEntries(skills.map((s) => [s.id, s]));
  for (const s of skills)
    s.unlocked = s.req.every((id) => sMap[id] && sMap[id].lvl >= 1);

  return {
    xp,
    level,
    inLevel: rem,
    nextXp,
    pct,
    rank,
    streak,
    totals: { sessions, totalMin, totalNotes, totalRhythm, totalCount },
    records: {
      bestScore,
      bestBpm: topBpm,
      longestSec,
      streak,
      totalMin,
      bestDayMin,
    },
    missions,
    badges,
    skills,
    heatmap,
  };
}

export function daily(rows, prefs) {
  const list = cleanRows(rows);
  const ins = safeInsights(list);
  const rec = ins.recommendation || {};
  const cur = ins.current || { minutes: 0, avgScore: null, sessions: 0 };
  const prev = ins.previous || { minutes: 0, avgScore: null, sessions: 0 };
  const cp = cleanPrefs(prefs);
  const goal =
    prefs && GOALS.includes(prefs.goal)
      ? prefs.goal
      : GOALS.includes(rec.goal)
        ? rec.goal
        : cp.goal;
  const { genre, target, minutes } = cp;

  const recent = list
    .slice()
    .sort((a, b) => a.date - b.date)
    .slice(-5);
  const scored = recent.filter((r) => r.score != null);
  const avgScore =
    cur.avgScore != null
      ? num(cur.avgScore, null)
      : scored.length
        ? scored.reduce((s, r) => s + r.score, 0) / scored.length
        : null;
  const recentBpm = recent.length
    ? recent.reduce((s, r) => s + (r.target || r.tempo || 80), 0) /
      recent.length
    : null;

  const recBpm = num(rec.bpm, 0);
  let base =
    recBpm >= 40 && recentBpm
      ? recentBpm * 0.45 + recBpm * 0.55
      : recBpm >= 40
        ? recBpm
        : recentBpm || Math.round(target * 0.72);

  if (ins.issue || (avgScore != null && avgScore < 72)) base *= 0.92;
  else if (avgScore != null && avgScore >= 88) base += 4;

  let comparison;
  if (prev.sessions > 0) {
    const dMin = Math.round(num(cur.minutes) - num(prev.minutes));
    const dScore =
      cur.avgScore != null && prev.avgScore != null
        ? Math.round(cur.avgScore - prev.avgScore)
        : null;
    if (dScore != null && dScore >= 3 && !ins.issue) base += 2;
    else if (dScore != null && dScore <= -5) base -= 4;
    const minStr = `${dMin >= 0 ? "+" : ""}${dMin} ${tr("dk", "min")}`;
    const scStr =
      dScore == null
        ? ""
        : `, ${tr("skor", "score")} ${dScore >= 0 ? "+" : ""}${dScore}`;
    comparison = tr(
      `Geçen haftaya göre: ${minStr}${scStr}.`,
      `Vs last week: ${minStr}${scStr}.`,
    );
  } else if (cur.sessions > 0) {
    comparison = tr(
      `Bu hafta ${cur.sessions} oturum (${Math.round(num(cur.minutes))} dk) — temel çizgi oluşuyor.`,
      `This week: ${cur.sessions} sessions (${Math.round(num(cur.minutes))} min) — building baseline.`,
    );
  } else {
    comparison = tr(
      "Henüz haftalık kayıt yok; güvenli başlangıç temposu seçildi.",
      "No weekly history yet; starting at a steady baseline tempo.",
    );
  }

  const bpm = Math.max(40, Math.min(target, Math.min(240, Math.round(base))));
  const warmBpm = Math.max(40, bpm - 10);
  const pushBpm = Math.min(target, bpm + (ins.issue ? 0 : 5));

  const m1 = Math.max(1, Math.floor(minutes * 0.25));
  let m2 = Math.max(1, Math.round(minutes * 0.5));
  let m3 = minutes - m1 - m2;
  if (m3 < 1) {
    m2 = Math.max(1, m2 - (1 - m3));
    m3 = minutes - m1 - m2;
  }

  const gCue = {
    rock: tr(
      "palm-mute 8'lik power akorlar ve güçlü 2-4 vuruş",
      "palm-muted 8th power chords and driving 2-4 backbeat",
    ),
    metal: tr(
      "sıkı downpicking, 16'lık gallop ve net tel susturma",
      "tight downpicking, 16th gallops, and crisp muting",
    ),
    blues: tr(
      "12 ölçülük shuffle üçleme hissi ve kontrollü bend",
      "12-bar shuffle triplet feel and controlled bends",
    ),
    jazz: tr(
      "swing 8'likler, shell akorlar ve ii-V-I ses bağlantısı",
      "swing 8ths, shell voicings, and ii-V-I voice leading",
    ),
    funk: tr(
      "16'lık hayalet vuruşlar ve keskin sol el susturma",
      "16th ghost strums and crisp fretting-hand muting",
    ),
    acoustic: tr(
      "dengeli dinamik arpej/ritim ve temiz tel tınısı",
      "balanced dynamic strumming/fingerstyle and clean ring",
    ),
    pop: tr(
      "sabit pocket groove ve akıcı akor geçişleri",
      "locked pocket groove and seamless chord changes",
    ),
  }[genre];

  const ex = {
    rhythm: [
      tr(
        `${warmBpm} BPM'de 1-2-3-4 sayarak susturulmuş vuruşlarla tıklamaya kilitlen.`,
        `Lock to the click at ${warmBpm} BPM with muted quarter/eighth strums.`,
      ),
      tr(
        `${bpm} BPM'de 4 ölçü tam vuruş + 2 ölçü sessiz sayım ile iç zamanı sına.`,
        `At ${bpm} BPM, alternate 4 bars playing and 2 bars silent counting for internal time.`,
      ),
    ],
    picking: [
      tr(
        `${warmBpm} BPM'de tek telde gevşek bilekle alternate picking (A-Ü) ısıt.`,
        `Warm up relaxed wrist alternate picking (D-U) on one string at ${warmBpm} BPM.`,
      ),
      tr(
        `${bpm} BPM'de 3-4 tel arası inside/outside geçişlerde eşit atak koru.`,
        `Keep even attack across 3-4 string inside/outside crossings at ${bpm} BPM.`,
      ),
    ],
    chords: [
      tr(
        `${warmBpm} BPM'de iki akor arasında her vuruş öncesi parmakları hazırla.`,
        `Prep finger shapes before each beat between two chords at ${warmBpm} BPM.`,
      ),
      tr(
        `${bpm} BPM'de 4 akorlu döngüyü duraksamadan ve cızırtısız çevir.`,
        `Loop a 4-chord progression at ${bpm} BPM with zero pause or fret buzz.`,
      ),
    ],
    scales: [
      tr(
        `${warmBpm} BPM'de pentatonik/majör pozisyonu iki oktav temiz çık-in.`,
        `Ascend and descend two octaves cleanly in position at ${warmBpm} BPM.`,
      ),
      tr(
        `${bpm} BPM'de 3'lü/4'lü gruplamalarla tel geçişlerini senkronize et.`,
        `Run 3- or 4-note groupings at ${bpm} BPM keeping both hands synced.`,
      ),
    ],
    speed: [
      tr(
        `${warmBpm} BPM'de 1-2-3-4 kromatik deseni minimum parmak hareketiyle çal.`,
        `Play 1-2-3-4 chromatic lines at ${warmBpm} BPM with minimal finger lift.`,
      ),
      tr(
        `${bpm} BPM'de 2 vuruş kısa hız patlamaları (burst) + 2 vuruş gevşeme yap.`,
        `Do 2-beat clean speed bursts followed by 2-beat reset at ${bpm} BPM.`,
      ),
    ],
    fingers: [
      tr(
        `${warmBpm} BPM'de örümcek (spider) egzersizinde parmakları telden kaldırma.`,
        `Run the spider drill at ${warmBpm} BPM keeping unused fingers anchored.`,
      ),
      tr(
        `${bpm} BPM'de 3-4. parmak hammer-on/pull-off eşitliği ve tutarlılığı çalış.`,
        `Drill ring/pinky hammer-ons and pull-offs for even volume at ${bpm} BPM.`,
      ),
    ],
    strings: [
      tr(
        `${warmBpm} BPM'de her tıklamada farklı telde aynı notayı klavyede bul.`,
        `Locate the same target note on a new string each click at ${warmBpm} BPM.`,
      ),
      tr(
        `${bpm} BPM'de oktav şekilleri ve tel atlamalı triad arpejleri uygula.`,
        `Practice octave shapes and string-skipping triads at ${bpm} BPM.`,
      ),
    ],
  }[goal];

  const errNote = ins.issue
    ? ` ${tr("Hata odağı:", "Fix focus:")} ${ins.issue}${rec.advice ? ` — ${rec.advice}` : ""}`
    : rec.advice
      ? ` ${rec.advice}`
      : "";

  const s1 = `${ex[0]}${ins.issue ? ` ${tr("Tempo yerine netliğe odaklan.", "Prioritize clarity over speed.")}` : ""}`;
  const s2 = `${ex[1]}${errNote}`;
  const s3 = tr(
    `${genreName(genre)} tarzında (${gCue}) ${bpm}–${pushBpm} BPM aralığında ${goalName(goal).toLowerCase()} odağını 8 ölçülük müzikal cümleye taşı (hedef: ${target} BPM).`,
    `Apply ${goalName(goal).toLowerCase()} in ${genreName(genre)} style (${gCue}) at ${bpm}–${pushBpm} BPM across an 8-bar musical groove (long-term target: ${target} BPM).`,
  );

  return {
    goal,
    bpm,
    minutes,
    genre,
    target,
    issue: ins.issue || null,
    advice: rec.advice || "",
    comparison,
    steps: [
      {
        minutes: m1,
        title: tr("Isınma & Kilitleme", "Warm-up & Lock"),
        text: s1,
      },
      { minutes: m2, title: tr("Ana Teknik Blok", "Core Technique"), text: s2 },
      {
        minutes: m3,
        title: tr("Tarz Uygulaması", "Genre Application"),
        text: s3,
      },
    ],
  };
}

function sty(node, css) {
  Object.assign(node.style, css);
  return node;
}

function clear(node) {
  while (node && node.firstChild) node.removeChild(node.firstChild);
}

function progBar(pct, label, colorVar = "--accent") {
  const wrap = sty(el("div"), {
    width: "100%",
    height: "8px",
    borderRadius: "4px",
    overflow: "hidden",
    color: "var(--signal)",
    background: "var(--board)",
    border: "1px solid var(--shell)",
  });
  wrap.setAttribute("role", "progressbar");
  wrap.setAttribute("aria-valuemin", "0");
  wrap.setAttribute("aria-valuemax", "100");
  wrap.setAttribute("aria-valuenow", String(Math.round(pct)));
  wrap.setAttribute("aria-label", label);
  wrap.appendChild(
    sty(el("div"), {
      width: `${Math.max(0, Math.min(100, pct))}%`,
      height: "100%",
      background: `var(${colorVar})`,
    }),
  );
  return wrap;
}

export function mount(root, options = {}) {
  if (!root) return () => {};
  const cleanups = [];
  const on = (node, ev, fn) => {
    node.addEventListener(ev, fn);
    cleanups.push(() => node.removeEventListener(ev, fn));
  };

  clear(root);
  const rows = cleanRows(options.rows);
  const wins = cleanWins(options.wins);
  const data = career(rows, wins);
  let prefs = cleanPrefs(read(STORE_KEY, DEF_PREFS));

  const shell = sty(el("div"), {
    display: "flex",
    flexDirection: "column",
    gap: "12px",
    width: "100%",
    maxWidth: "100%",
    boxSizing: "border-box",
    color: "var(--ink)",
  });

  // 1. Career Header + Daily Missions
  const headCard = sty(el("section", "", "sp-card"), {
    display: "flex",
    flexDirection: "column",
    gap: "10px",
    minWidth: "0",
  });
  const topRow = sty(el("div", "", "sx-row"), {
    justifyContent: "space-between",
    alignItems: "center",
    gap: "8px",
  });
  const titleWrap = el("div");
  titleWrap.appendChild(
    el("h2", tr("Gitarist Kariyeri", "Guitarist Career"), "sp-title"),
  );
  titleWrap.appendChild(
    sty(el("div", `${tr("Seviye", "Level")} ${data.level} · ${data.rank}`), {
      fontSize: "0.88rem",
      opacity: "0.85",
    }),
  );
  const streakPill = sty(el("div", "", "sx-row"), {
    alignItems: "center",
    gap: "6px",
    padding: "4px 8px",
    borderRadius: "6px",
    color: "var(--signal)",
    background: "var(--board)",
    fontSize: "0.82rem",
    fontWeight: "600",
  });
  if (data.streak > 0) streakPill.appendChild(el("span", "", "sp-led"));
  streakPill.appendChild(
    el("span", `${data.streak} ${tr("gün seri", "day streak")}`),
  );
  topRow.append(titleWrap, streakPill);
  headCard.appendChild(topRow);

  const xpMeta = sty(el("div", "", "sx-row"), {
    justifyContent: "space-between",
    fontSize: "0.8rem",
    gap: "6px",
  });
  xpMeta.append(
    el("span", `${data.xp} XP`),
    el("span", `${data.inLevel} / ${data.nextXp} XP (${data.pct}%)`),
  );
  headCard.append(
    xpMeta,
    progBar(
      data.pct,
      tr("Seviye XP ilerlemesi", "Level XP progress"),
      "--accent",
    ),
  );

  const mTitle = sty(el("div", tr("Günlük Görevler", "Daily Missions")), {
    fontSize: "0.8rem",
    fontWeight: "700",
    marginTop: "2px",
  });
  const mGrid = sty(el("div", "", "sx-grid"), {
    gridTemplateColumns: "repeat(auto-fit, minmax(120px, 1fr))",
    gap: "8px",
  });
  for (const m of data.missions) {
    const box = sty(el("div"), {
      padding: "8px",
      borderRadius: "6px",
      color: "var(--signal)",
      background: "var(--board)",
      display: "flex",
      flexDirection: "column",
      gap: "5px",
      minWidth: "0",
    });
    const mr = sty(el("div", "", "sx-row"), {
      justifyContent: "space-between",
      alignItems: "center",
      gap: "4px",
      fontSize: "0.8rem",
    });
    const ml = sty(el("span", "", "sx-row"), {
      alignItems: "center",
      gap: "5px",
      fontWeight: "600",
    });
    if (m.done) ml.appendChild(el("span", "", "sp-led"));
    ml.appendChild(el("span", m.title));
    mr.append(ml, el("span", `${m.cur}/${m.goal}`));
    box.append(
      mr,
      progBar(
        Math.min(100, (m.cur / m.goal) * 100),
        m.title,
        m.done ? "--signal" : "--accent",
      ),
    );
    mGrid.appendChild(box);
  }
  headCard.append(mTitle, mGrid);
  shell.appendChild(headCard);

  // 2. TAPE COACH 2.0 Profile & Adaptive 3-Part Plan
  const coachCard = sty(el("section", "", "sp-card"), {
    display: "flex",
    flexDirection: "column",
    gap: "10px",
    minWidth: "0",
  });
  coachCard.appendChild(
    el(
      "h3",
      tr("TAPE COACH 2.0 · Günlük Plan", "TAPE COACH 2.0 · Daily Plan"),
      "sp-title",
    ),
  );

  const ctrlGrid = sty(el("div", "", "sx-grid"), {
    gridTemplateColumns: "repeat(auto-fit, minmax(115px, 1fr))",
    gap: "8px",
  });
  const selGenre = select(
    GENRES.map((g) => [g, genreName(g)]),
    prefs.genre,
  );
  const selGoal = select(
    GOALS.map((g) => [g, goalName(g)]),
    prefs.goal,
  );
  const inpTarget = number(prefs.target, 40, 240, 5);
  const selMin = select(
    MINS.map((m) => [String(m), `${m} ${tr("dk", "min")}`]),
    String(prefs.minutes),
  );
  for (const c of [selGenre, selGoal, inpTarget, selMin])
    sty(c, { width: "100%", boxSizing: "border-box", minWidth: "0" });
  ctrlGrid.append(
    field(tr("Tarz", "Genre"), selGenre),
    field(tr("Odak Teknik", "Focus Technique"), selGoal),
    field(tr("Hedef BPM", "Target BPM"), inpTarget),
    field(tr("Günlük Süre", "Daily Minutes"), selMin),
  );
  coachCard.appendChild(ctrlGrid);

  const planBox = sty(el("div"), {
    display: "flex",
    flexDirection: "column",
    gap: "8px",
    minWidth: "0",
  });
  const statusLive = sty(el("div"), {
    fontSize: "0.8rem",
    minHeight: "1.1em",
    color: "var(--signal)",
  });
  statusLive.setAttribute("aria-live", "polite");
  coachCard.append(planBox, statusLive);

  let currentPlan = null;
  function renderPlan() {
    clear(planBox);
    currentPlan = daily(rows, prefs);
    const pills = sty(el("div", "", "sx-row"), {
      gap: "6px",
      alignItems: "center",
    });
    for (const txt of [
      goalName(currentPlan.goal),
      `${currentPlan.bpm} BPM`,
      `${currentPlan.minutes} ${tr("dk", "min")}`,
      genreName(currentPlan.genre),
    ]) {
      pills.appendChild(
        sty(el("span", txt), {
          padding: "3px 8px",
          borderRadius: "999px",
          fontSize: "0.78rem",
          fontWeight: "700",
          color: "var(--signal)",
          background: "var(--board)",
          border: "1px solid var(--shell)",
        }),
      );
    }
    planBox.appendChild(pills);
    planBox.appendChild(
      sty(el("div", currentPlan.comparison), {
        fontSize: "0.8rem",
        opacity: "0.85",
      }),
    );

    if (currentPlan.issue) {
      const warn = sty(el("div", "", "sx-row"), {
        alignItems: "center",
        gap: "6px",
        padding: "7px 9px",
        borderRadius: "6px",
        color: "var(--signal)",
        background: "var(--board)",
        borderLeft: "3px solid var(--signal)",
        fontSize: "0.8rem",
      });
      warn.append(
        el("span", "", "sp-led"),
        el(
          "span",
          `${tr("Tekrarlanan hata:", "Repeated issue:")} ${currentPlan.issue}${currentPlan.advice ? ` — ${currentPlan.advice}` : ""}`,
        ),
      );
      planBox.appendChild(warn);
    }

    const ol = sty(el("ol"), {
      margin: "0",
      paddingLeft: "18px",
      display: "flex",
      flexDirection: "column",
      gap: "6px",
    });
    for (const st of currentPlan.steps) {
      const li = sty(el("li"), {
        fontSize: "0.84rem",
        lineHeight: "1.35",
        overflowWrap: "anywhere",
      });
      const head = sty(el("div"), { fontWeight: "700", marginBottom: "2px" });
      head.textContent = `${st.title} (${st.minutes} ${tr("dk", "min")})`;
      li.append(head, el("div", st.text));
      ol.appendChild(li);
    }
    planBox.appendChild(ol);

    const ctaRow = sty(el("div", "", "sx-row"), {
      alignItems: "center",
      gap: "8px",
      marginTop: "2px",
    });
    const cta = button(
      tr("Hedefi TAPE COACH’a aktar", "Send goal to TAPE COACH"),
      () => {
        if (typeof options.apply === "function") {
          if (
            !options.apply(
              currentPlan.goal,
              currentPlan.bpm,
              currentPlan.minutes,
            )
          )
            return;
          statusLive.textContent = tr(
            `Uygulandı: ${goalName(currentPlan.goal)} · ${currentPlan.bpm} BPM · ${currentPlan.minutes} dk`,
            `Activated: ${goalName(currentPlan.goal)} · ${currentPlan.bpm} BPM · ${currentPlan.minutes} min`,
          );
        } else {
          statusLive.textContent = tr(
            "TAPE COACH bağlantısı hazır değil.",
            "TAPE COACH apply handler unavailable.",
          );
        }
      },
    );
    sty(cta, {
      background: "var(--board)",
      color: "var(--signal)",
      fontWeight: "700",
    });
    ctaRow.appendChild(cta);
    planBox.appendChild(ctaRow);
  }

  function updatePrefs() {
    prefs = cleanPrefs({
      genre: selGenre.value,
      goal: selGoal.value,
      target: Number(inpTarget.value),
      minutes: Number(selMin.value),
    });
    save(STORE_KEY, prefs);
    statusLive.textContent = "";
    renderPlan();
  }
  on(selGenre, "change", updatePrefs);
  on(selGoal, "change", updatePrefs);
  on(selMin, "change", updatePrefs);
  on(inpTarget, "change", updatePrefs);
  renderPlan();
  shell.appendChild(coachCard);

  // 3. Accessible 35-Day Heatmap
  const mapCard = sty(el("section", "", "sp-card"), {
    display: "flex",
    flexDirection: "column",
    gap: "8px",
    minWidth: "0",
  });
  const mapHead = sty(el("div", "", "sx-row"), {
    justifyContent: "space-between",
    alignItems: "center",
    gap: "6px",
  });
  mapHead.appendChild(
    el(
      "h3",
      tr("35 Günlük Pratik Haritası", "35-Day Practice Heatmap"),
      "sp-title",
    ),
  );
  const legend = sty(el("div", "", "sx-row"), {
    alignItems: "center",
    gap: "4px",
    fontSize: "0.72rem",
  });
  legend.appendChild(el("span", tr("Az", "Less")));
  const lvOp = ["0.12", "0.32", "0.55", "0.78", "1"];
  for (let i = 0; i < 5; i++) {
    legend.appendChild(
      sty(el("span"), {
        width: "10px",
        height: "10px",
        borderRadius: "2px",
        display: "inline-block",
        background: i === 0 ? "var(--board)" : "var(--accent)",
        opacity: i === 0 ? "1" : lvOp[i],
        border: "1px solid var(--shell)",
      }),
    );
  }
  legend.appendChild(el("span", tr("Çok", "More")));
  mapHead.appendChild(legend);
  mapCard.appendChild(mapHead);

  const mapScroll = sty(el("div", "", "sp-scroll"), { paddingBottom: "2px" });
  const mapWrap = sty(el("div", "", "sx-row"), {
    alignItems: "flex-start",
    gap: "10px",
  });
  const grid = sty(el("div"), {
    display: "grid",
    gridTemplateRows: "repeat(7, 20px)",
    gridAutoFlow: "column",
    gridAutoColumns: "20px",
    gap: "4px",
    flexShrink: "0",
  });
  grid.setAttribute("role", "group");
  grid.setAttribute(
    "aria-label",
    tr("Son 35 gün aktivite ızgarası", "Last 35 days activity grid"),
  );

  const detail = sty(el("div"), {
    fontSize: "0.8rem",
    padding: "8px",
    borderRadius: "6px",
    color: "var(--signal)",
    background: "var(--board)",
    flex: "1 1 130px",
    minWidth: "0",
    lineHeight: "1.4",
  });
  detail.setAttribute("aria-live", "polite");

  const cellBtns = [];
  let selIdx = data.heatmap.length - 1;
  function showDay(idx) {
    selIdx = idx;
    const h = data.heatmap[idx];
    for (let i = 0; i < cellBtns.length; i++) {
      cellBtns[i].setAttribute("aria-pressed", i === idx ? "true" : "false");
      cellBtns[i].style.borderColor =
        i === idx ? "var(--signal)" : "var(--shell)";
    }
    detail.textContent = `${h.day}: ${h.min} ${tr("dk", "min")} · ${h.sessions} ${tr("oturum", "sessions")} · ${h.rhythm} ${tr("ölçü", "bars")} · ${h.notes} ${tr("nota", "notes")}`;
  }

  data.heatmap.forEach((h, i) => {
    const lbl = `${h.day}: ${h.min} ${tr("dk", "min")}, ${h.sessions} ${tr("oturum", "sessions")}, ${h.rhythm} ${tr("ritim", "rhythm")}, ${h.notes} ${tr("nota", "notes")}`;
    const b = button("", () => showDay(i));
    b.setAttribute("aria-label", lbl);
    b.title = lbl;
    sty(b, {
      width: "20px",
      height: "20px",
      padding: "2px",
      margin: "0",
      borderRadius: "4px",
      color: "var(--signal)",
      background: "var(--board)",
      border: "1px solid var(--shell)",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      cursor: "pointer",
    });
    if (h.level > 0) {
      b.appendChild(
        sty(el("span"), {
          width: "100%",
          height: "100%",
          borderRadius: "2px",
          display: "block",
          background: h.level === 4 ? "var(--signal)" : "var(--accent)",
          opacity: lvOp[h.level],
        }),
      );
    }
    cellBtns.push(b);
    grid.appendChild(b);
  });
  showDay(selIdx);
  mapWrap.append(grid, detail);
  mapScroll.appendChild(mapWrap);
  mapCard.appendChild(mapScroll);
  shell.appendChild(mapCard);

  // 4. Personal Records & Badges
  const midGrid = sty(el("div", "", "sx-grid"), {
    gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
    gap: "12px",
  });

  const recCard = sty(el("section", "", "sp-card"), {
    display: "flex",
    flexDirection: "column",
    gap: "8px",
    minWidth: "0",
  });
  recCard.appendChild(
    el("h3", tr("Kişisel Rekorlar", "Personal Records"), "sp-title"),
  );
  const recGrid = sty(el("div", "", "sx-grid"), {
    gridTemplateColumns: "repeat(auto-fit, minmax(96px, 1fr))",
    gap: "6px",
  });
  const r = data.records;
  for (const [k, v] of [
    [
      tr("En Yüksek Skor", "Best Score"),
      r.bestScore != null ? `${r.bestScore}%` : "—",
    ],
    [
      tr("En İyi Tempo", "Top Clean BPM"),
      r.bestBpm != null ? `${r.bestBpm}` : "—",
    ],
    [tr("En Uzun Oturum", "Longest Run"), fmtDur(r.longestSec)],
    [tr("Aktif Seri", "Active Streak"), `${r.streak} ${tr("gün", "d")}`],
    [tr("Toplam Süre", "Total Time"), `${r.totalMin} ${tr("dk", "min")}`],
    [
      tr("En İyi Gün", "Best Day"),
      r.bestDayMin > 0 ? `${r.bestDayMin} ${tr("dk", "min")}` : "—",
    ],
  ]) {
    const tile = sty(el("div"), {
      padding: "7px",
      borderRadius: "6px",
      color: "var(--signal)",
      background: "var(--board)",
      minWidth: "0",
    });
    tile.append(
      sty(el("div", k), { fontSize: "0.72rem", opacity: "0.8" }),
      sty(el("div", v), {
        fontSize: "0.96rem",
        fontWeight: "700",
        marginTop: "2px",
      }),
    );
    recGrid.appendChild(tile);
  }
  recCard.appendChild(recGrid);

  const bdgCard = sty(el("section", "", "sp-card"), {
    display: "flex",
    flexDirection: "column",
    gap: "8px",
    minWidth: "0",
  });
  const uCount = data.badges.filter((b) => b.unlocked).length;
  bdgCard.appendChild(
    el(
      "h3",
      `${tr("Rozetler", "Badges")} (${uCount}/${data.badges.length})`,
      "sp-title",
    ),
  );
  const bdgRow = sty(el("div", "", "sx-row"), { gap: "6px" });
  for (const b of data.badges) {
    const chip = sty(el("div", "", "sx-row"), {
      alignItems: "center",
      gap: "5px",
      padding: "5px 8px",
      borderRadius: "6px",
      color: "var(--signal)",
      background: "var(--board)",
      fontSize: "0.78rem",
      opacity: b.unlocked ? "1" : "0.52",
      border: `1px solid ${b.unlocked ? "var(--accent)" : "var(--shell)"}`,
    });
    chip.title = b.desc;
    if (b.unlocked) chip.appendChild(el("span", "", "sp-led"));
    chip.appendChild(el("span", b.name));
    bdgRow.appendChild(chip);
  }
  bdgCard.appendChild(bdgRow);
  midGrid.append(recCard, bdgCard);
  shell.appendChild(midGrid);

  // 5. Technique Skill Tree
  const treeCard = sty(el("section", "", "sp-card"), {
    display: "flex",
    flexDirection: "column",
    gap: "8px",
    minWidth: "0",
  });
  treeCard.appendChild(
    el("h3", tr("Teknik Beceri Ağacı", "Technique Skill Tree"), "sp-title"),
  );
  const tierNames = [
    [1, tr("Aşama 1 · Temel", "Tier 1 · Foundation")],
    [2, tr("Aşama 2 · Akıcılık", "Tier 2 · Fluency")],
    [3, tr("Aşama 3 · Ustalık", "Tier 3 · Mastery")],
  ];
  for (const [tier, label] of tierNames) {
    treeCard.appendChild(
      sty(el("div", label), {
        fontSize: "0.76rem",
        fontWeight: "700",
        opacity: "0.8",
      }),
    );
    const tGrid = sty(el("div", "", "sx-grid"), {
      gridTemplateColumns: "repeat(auto-fit, minmax(120px, 1fr))",
      gap: "8px",
    });
    for (const sk of data.skills.filter((s) => s.tier === tier)) {
      const node = sty(el("div"), {
        padding: "8px",
        borderRadius: "6px",
        color: "var(--signal)",
        background: "var(--board)",
        border: `1px solid ${sk.unlocked ? "var(--accent)" : "var(--shell)"}`,
        opacity: sk.unlocked ? "1" : "0.68",
        display: "flex",
        flexDirection: "column",
        gap: "4px",
        minWidth: "0",
      });
      const hr = sty(el("div", "", "sx-row"), {
        justifyContent: "space-between",
        alignItems: "center",
        fontSize: "0.8rem",
        fontWeight: "700",
      });
      const nl = sty(el("span", "", "sx-row"), {
        alignItems: "center",
        gap: "5px",
      });
      if (sk.lvl > 0) nl.appendChild(el("span", "", "sp-led"));
      nl.appendChild(el("span", sk.name));
      hr.append(nl, el("span", `Lv ${sk.lvl}/5`));
      node.append(
        hr,
        progBar(
          sk.pct,
          `${sk.name} ${sk.pct}%`,
          sk.lvl >= 5 ? "--signal" : "--accent",
        ),
      );
      const sub = sk.unlocked
        ? sk.metric
        : `${tr("Ön koşul:", "Requires:")} ${sk.req.map(goalName).join(" + ")}`;
      node.appendChild(
        sty(el("div", sub), { fontSize: "0.72rem", opacity: "0.85" }),
      );
      tGrid.appendChild(node);
    }
    treeCard.appendChild(tGrid);
  }
  shell.appendChild(treeCard);

  root.appendChild(shell);
  return () => {
    while (cleanups.length) cleanups.pop()();
    clear(root);
  };
}
