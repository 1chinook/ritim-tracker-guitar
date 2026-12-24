import { coachingFocus, noteName } from "./practice-session.js";
import { setText, t } from "./preferences.js";

const storageKey = "ritim-weekly-plan-v1";
const drills = {
  signal: [
    "5 dk · Giriş seviyesini kontrol et. Açık La telinde beş ayrı, temiz nota kaydet.",
    "8 dk · {bpm} BPM’de her vuruşta bir nota çal. Üç kez 20 saniye kaydet.",
    "8 dk · Aynı egzersizi tekrarla ve raporda tempo ile tutarlılığı kontrol et.",
  ],
  pulse: [
    "8 dk · {bpm} BPM’de açık bir tele vuruş başına bir kez vur. Üç tur 30 saniye çal.",
    "10 dk · Dört vuruş metronomla hazır ol. Ardından 20 saniye tempoyu kendi içinde sayarak kaydet.",
    "10 dk · Önceki bölümü aynı tempoda kaydet. Üç denemede de aralık sapmasını azaltmayı hedefle.",
  ],
  tempo: [
    "8 dk · {bpm} BPM’de tek notayla metronoma eşlik et. Her tekrarın başında dört vuruş say.",
    "10 dk · Metronom sustuktan sonra 30 saniye çal. Üç denemede hedefin 5 BPM yakınına gel.",
    "10 dk · Aynı hızda iki kısa kayıt al. İkisinde de hedefe yakın kalmayı dene.",
  ],
  notes: [
    "8 dk · Rapordaki ilk yanlış notayı bul. Hedef tel ve perdeyi kontrol edip temiz sesi beş kez tekrarla.",
    "10 dk · Hatalı notanın bir öncesi ve bir sonrasını {bpm} BPM’de küçük bir döngü hâlinde çalış.",
    "12 dk · Aynı parçayı yeniden kaydet. Doğru nota sayısını önceki raporla karşılaştır.",
  ],
  phrase: [
    "8 dk · Eksik ya da fazla vuruş olan ilk ölçüyü bul. Çalmadan önce vuruşları ve susları say.",
    "10 dk · Bölümü {bpm} BPM’de çalış. Her notayı ayrı vur ve suslarda yeni vuruş ekleme.",
    "12 dk · Bölümü baştan sona yeniden kaydet. Eksik, fazla ve belirsiz vuruşları karşılaştır.",
  ],
  progress: [
    "8 dk · {bpm} BPM’de son egzersizi tekrar et. İki temiz turu arka arkaya kaydet.",
    "10 dk · Hızı 5 BPM artır. Tutarlılık düşerse önceki tempoda bir tur daha çalış.",
    "12 dk · İlk günkü tempoda ve yeni tempoda birer kayıt al. Sonuçları karşılaştır.",
  ],
};
const labels = {
  wrong: "Farklı nota",
  uncertain: "Belirsiz nota",
  missing: "Eksik vuruş",
  extra: "Fazla vuruş",
};
const days = [1, 3, 5];

export function createCoachView() {
  const find = (id) => document.getElementById(id);
  const planContainer = find("planDays");
  let plan;
  let latestReport;
  function savePlan() {
    try {
      localStorage.setItem(storageKey, JSON.stringify(plan));
    } catch {
      /* The current plan stays available in the page. */
    }
  }

  function showProgress() {
    setText("#weekProgress", "{done} / {total} tamamlandı", {
      done: new Set(plan.done).size,
      total: days.length,
    });
  }
  function renderPlan() {
    find("weeklyPlan").hidden = !plan;
    find("plan").hidden = find("planLink").hidden = !plan;
    if (!plan) return;
    showProgress();
    const date = new Date(plan.created);
    const last = new Date(date);
    last.setDate(date.getDate() + 6);
    const formatter = new Intl.DateTimeFormat(document.documentElement.lang, {
      day: "numeric",
      month: "long",
    });
    setText("#planDate", "{first} – {last}", {
      first: formatter.format(date),
      last: formatter.format(last),
    });
    planContainer.replaceChildren(
      ...drills[plan.focus].map((drill, index) => {
        const item = document.createElement("li");
        const label = document.createElement("label");
        const checkbox = document.createElement("input");
        const title = document.createElement("strong");
        const copy = document.createElement("span");
        checkbox.type = "checkbox";
        checkbox.checked = plan.done.includes(index);
        checkbox.addEventListener("change", () => {
          plan.done = plan.done.filter((day) => day !== index);
          if (checkbox.checked) plan.done.push(index);
          showProgress();
          savePlan();
        });
        setText(title, "{day}. gün", { day: days[index] });
        setText(copy, drill, { bpm: plan.bpm });
        label.append(checkbox, title, copy);
        item.append(label);
        return item;
      }),
    );
  }

  function renderReport({ bpm, rhythm, attackCount, song }) {
    find("rapor").hidden = find("reportLink").hidden = false;
    find("report").hidden = false;
    find("reportBpm").textContent = rhythm
      ? Math.round(rhythm.estimatedBpm) + " BPM"
      : "—";
    find("reportConsistency").textContent = rhythm
      ? rhythm.consistencyScore + " / 100"
      : "—";
    find("reportVariation").textContent = rhythm
      ? Math.round(rhythm.intervalDeviationMs) + " ms"
      : "—";
    find("reportAttacks").textContent = attackCount;
    const notes = find("coachNotes");
    notes.replaceChildren();
    const add = (source, parameters) => {
      const item = document.createElement("li");
      setText(item, source, parameters);
      notes.append(item);
    };
    if (rhythm) {
      const difference = Math.round(rhythm.estimatedBpm - bpm);
      if (Math.abs(difference) >= 5)
        add(
          difference > 0
            ? "Hedeften {distance} BPM hızlısın. Dört vuruş sayıp daha rahat bir hızda tekrar çal."
            : "Hedeften {distance} BPM yavaşsın. Her notayı metronomun vuruşuyla başlat.",
          { distance: Math.abs(difference) },
        );
      else add("Tempon {bpm} BPM hedefine yakın.", { bpm });
      add(
        rhythm.consistencyScore < 85
          ? "Nota aralıkların dalgalanıyor. Açık telde, vuruş başına bir nota ile kısa tekrarlar yap."
          : "Nota aralıkların tutarlı. Aynı düzeni üç kısa kayıtta korumayı dene.",
      );
    } else {
      add(
        song
          ? "Tempo için zamanında eşleşen en az dört vuruş gerekli. Sayımdan sonra daha kısa bir bölümle tekrar dene."
          : "Tempo için en az beş belirgin, eşit aralıklı vuruş gerekli. Giriş seviyesini ve nota sıklığını kontrol et.",
      );
    }

    find("songVerdict").hidden = find("songTotals").hidden = !song;
    find("mistakes").hidden = true;
    if (!song) return;
    const known = song.correct + song.wrong;
    setText(
      "#songVerdict",
      !known
        ? "Nota doğruluğunu değerlendirmek için yeterli net ses yok."
        : song.correct === song.total &&
            !song.extra &&
            !song.early &&
            !song.late
          ? "Referans bölümündeki tüm notaları beklenen zamanda çaldın."
          : "Referans bölümündeki {total} notanın {correct} tanesi doğru ve eşleşti.",
      song,
    );
    setText(
      "#songTotals",
      "{wrong} farklı nota · {uncertain} belirsiz · {missing} eksik · {extra} fazla · {early} erken · {late} geç",
      song,
    );
    if (song.early || song.late)
      add(
        "Erken ve geç girişleri düzeltmek için zorlandığın vuruştan önce içinden say.",
      );
    if (song.wrong || song.uncertain)
      add(
        "Zorlandığın notayı tek başına temiz çal. Sonra bir önceki ve bir sonraki notayı ekle.",
      );
    if (song.missing || song.extra)
      add(
        "Eksik veya fazla vuruşların olduğu ölçülerde notalarla birlikte susları da say.",
      );

    const mistakes = song.rows.filter(
      (row) => row.status !== "correct" || Math.abs(row.offset) > 0.055,
    );
    find("mistakes").hidden = !mistakes.length;
    find("mistakeList").replaceChildren(
      ...mistakes.map(({ target, attack, status, offset }) => {
        const item = document.createElement("li");
        const label =
          labels[status] ?? (offset < 0 ? "Erken vuruş" : "Geç vuruş");
        const time = (target?.time ?? attack.time).toFixed(2);
        const expected = target ? noteName(target.midi) : "—";
        const played = attack?.midi != null ? noteName(attack.midi) : "—";
        if (target)
          setText(
            item,
            "{time} sn · {issue} · hedef {expected} ({string}. tel / {fret}. perde) · duyulan {played}",
            {
              ...target,
              time,
              issue: t(label),
              expected,
              played,
            },
          );
        else
          setText(item, "{time} sn · {issue} · duyulan {played}", {
            time,
            issue: t(label),
            played,
          });
        return item;
      }),
    );
  }

  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    if (
      saved &&
      Object.hasOwn(drills, saved.focus) &&
      Number.isFinite(saved.bpm) &&
      saved.bpm >= 30 &&
      saved.bpm <= 240 &&
      Number.isFinite(saved.created) &&
      Math.abs(Date.now() - saved.created) < 31536000000 &&
      Array.isArray(saved.done) &&
      saved.done.every((day) => [0, 1, 2].includes(day))
    )
      plan = saved;
  } catch {
    /* A later session can create a plan. */
  }
  renderPlan();
  document.addEventListener("preferenceschange", () => {
    if (latestReport) renderReport(latestReport);
    renderPlan();
  });
  return {
    show(report) {
      latestReport = report;
      renderReport(report);
      const focus = coachingFocus(report);
      const bpm = Math.max(
        30,
        Math.min(
          235,
          Math.round(
            report.bpm -
              (["pulse", "notes", "phrase"].includes(focus) ? 10 : 0),
          ),
        ),
      );
      if (
        !plan ||
        (focus !== "signal" &&
          (plan.focus !== focus ||
            plan.bpm !== bpm ||
            Date.now() - plan.created >= 7 * 86400000))
      ) {
        plan = { focus, bpm, created: Date.now(), done: [] };
        savePlan();
      }
      renderPlan();
    },
  };
}
