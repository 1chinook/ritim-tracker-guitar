import { t } from "./preferences.js";

const key = "ritim-sessions-v1";
const limit = 30;
const valid = (value, max) =>
  Number.isFinite(value) && value >= 0 && value <= max;

export function createHistory(storage = () => localStorage) {
  let entries = [],
    persistent = true;
  try {
    const data = JSON.parse(storage().getItem(key) ?? "[]");
    if (Array.isArray(data))
      entries = data
        .slice(-limit)
        .filter(
          (row) =>
            row &&
            valid(row.date, 8640000000000000) &&
            valid(row.target, 240) &&
            valid(row.duration, 181) &&
            (row.score === null || valid(row.score, 100)) &&
            (row.tempo === null || valid(row.tempo, 2000)) &&
            Number.isSafeInteger(row.count) &&
            row.count >= 0,
        )
        .map(({ date, target, duration, score, tempo, count }) => ({
          date,
          target,
          duration,
          score,
          tempo,
          count,
        }));
  } catch {
    persistent = false;
  }
  const seen = new WeakSet();
  function save() {
    try {
      if (entries.length) storage().setItem(key, JSON.stringify(entries));
      else storage().removeItem(key);
      persistent = true;
    } catch {
      persistent = false;
    }
  }
  return {
    get entries() {
      return entries;
    },
    get persistent() {
      return persistent;
    },
    add(report) {
      if (seen.has(report) || !report.attackCount) return;
      seen.add(report);
      const { rhythm } = report;
      entries = [
        ...entries,
        {
          date: Date.now(),
          duration: Math.round(report.duration),
          target: report.bpm,
          count: report.attackCount,
          score: rhythm?.consistencyScore ?? null,
          tempo: rhythm ? Math.round(rhythm.estimatedBpm) : null,
        },
      ].slice(-limit);
      save();
    },
    clear() {
      entries = [];
      save();
    },
  };
}

export function historyView() {
  const history = createHistory();
  const find = (id) => document.getElementById(id);
  const metric = find("trendMetric");
  let renderedLanguage;
  function render() {
    renderedLanguage = document.documentElement.lang;
    const rows = history.entries;
    find("historyData").hidden = !rows.length;
    find("historyNotice").textContent =
      (!history.persistent
        ? t("Depolama kullanılamıyor. Değişiklikler kaydedilemeyebilir.") + " "
        : "") +
      t(
        rows.length
          ? "Son 30 seansın özeti bu tarayıcıda tutulur. Ses saklanmaz."
          : "İlk vuruşlu seansından sonra gelişimini burada görebilirsin.",
      );
    const dates = new Intl.DateTimeFormat(document.documentElement.lang, {
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    });
    const labels = rows.map((row) =>
      [
        dates.format(row.date),
        row.duration + " " + t("sn"),
        row.count + " " + t("vuruş"),
        t("Hedef") + " " + row.target + " BPM",
        (row.tempo ?? "—") + " BPM",
        t("Tutarlılık") + " " + (row.score ?? "—") + "/100",
      ].join(" · "),
    );
    find("pastSessions").replaceChildren(
      ...labels
        .map((label) => {
          const li = document.createElement("li");
          li.textContent = label;
          return li;
        })
        .reverse(),
    );
    const range =
      metric.value === "score"
        ? 100
        : Math.max(1, ...rows.map((row) => row.tempo ?? 0));
    const trend = find("trend");
    trend.replaceChildren(
      ...rows.map((row, i) => {
        const bar = document.createElement("div");
        const value = row[metric.value];
        bar.title = labels[i];
        bar.setAttribute("aria-label", labels[i]);
        bar.setAttribute("role", "img");
        bar.textContent = value ?? "—";
        bar.style.setProperty("--height", (100 * (value ?? 0)) / range + "%");
        return bar;
      }),
    );
    trend.scrollLeft = trend.scrollWidth;
  }
  metric.onchange = render;
  find("clearSessions").onclick = () => {
    if (!confirm(t("Tüm seans özetleri silinsin mi?"))) return;
    history.clear();
    document.dispatchEvent(new Event("sessionscleared"));
    render();
    find("historyTitle").tabIndex = -1;
    find("historyTitle").focus();
  };
  document.addEventListener("preferenceschange", () => {
    if (renderedLanguage !== document.documentElement.lang) render();
  });
  render();
  return (report) => {
    history.add(report);
    render();
    return history.entries;
  };
}
