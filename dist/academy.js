import { createTakeWriter } from "./take-writer.js";
import { setText } from "./preferences.js";
import { performanceCoach } from "./perf-coach.js";
import { createGhost } from "./perf-ghost.js";
import { remote } from "./academy-remote.js";
import { review } from "./academy-review.js";
import { lesson } from "./academy-coach.js";
import { putTake } from "./academy-store.js";
import { assess, verdict } from "./adaptive.js";
import { migrateLegacyDraft, validateScore } from "./score-document.js";
const find = (id) => document.getElementById(id);
const tr = (x, y) => (document.documentElement.lang === "en" ? y : x);
const kinds = {
  strings: "Tel atlama",
  early: "Erken giriş",
  late: "Geç giriş",
  speed: "Hız",
  position: "Pozisyon geçişi",
  chords: "Akor arpeji",
  rhythm: "Ritim",
};
export function createAcademy(desk, idle) {
  remote(find("remoteDesk"), tr);
  const opt = find("saveTakes"),
    status = find("reviewStatus");
  try {
    opt.checked = localStorage.getItem("academy-save") === "1";
  } catch {}
  opt.onchange = () => {
    try {
      localStorage.setItem("academy-save", opt.checked ? "1" : "0");
    } catch {}
  };
  let current, last, noticeId;
  const signature = () =>
    JSON.stringify([desk.offset, desk.clip?.tuning, desk.clip?.events]);
  const ghost = createGhost(find("ghostDesk"), tr);
  function selectGhost() {
    ghost.select(
      find("activeSong").textContent,
      signature(),
      Number(find("bpmInput").value),
    );
  }
  window.addEventListener("clip-change", selectGhost);
  window.addEventListener("academy-stop", ghost.stop);
  function start(score, bpm, label) {
    if (!idle()) return;
    window.dispatchEvent(new Event("academy-stop"));
    desk.exercise(validateScore(score, { song: true }), bpm, label);
  }
  const refresh = review(
    find("reviewDesk"),
    tr,
    (take, row) => {
      if (!take.clip) return;
      const m = (row?.measure ?? take.offset + 1) - take.offset;
      const events = take.clip.events.filter((_, i) => take.measures[i] === m);
      start(
        {
          ...take.clip,
          events:
            events.filter((e) => e.notes.length).length >= 2
              ? events
              : take.clip.events,
        },
        take.bpm,
        tr("Ölçü ", "Measure ") + (m + take.offset),
      );
    },
    (takes) => {
      performanceCoach(find("weeklyStudio"), takes, tr);
      ghost.update(takes);
      selectGhost();
    },
  );
  refresh();
  find("smartLesson").onclick = () => {
    const clip = desk.clip;
    if (!clip) return;
    const rows =
      last?.signature === signature()
        ? last.rows
        : clip.events.map((e) => ({
            ...e,
            status: e.notes.length > 1 ? "wrong" : "correct",
          }));
    const plan = lesson(rows, +find("bpmInput").value);
    const score = migrateLegacyDraft({
      version: 1,
      bpm: plan.bpm,
      notes: plan.notes.map((n) => ({ ...n, beats: 1 })),
    });
    score.tuning = clip.tuning;
    start(score, plan.bpm, tr(kinds[plan.kind], plan.kind));
  };

  const write = createTakeWriter({
    putTake,
    refresh,
    notify(state, take) {
      if (take.draft ? take.id !== noticeId : take.id !== last?.id) return;
      const msg = {
        draft: "Ara kayıt alındı",
        saved: "Kayıt saklandı",
        temporary:
          "Geçici kayıt · Yeni kayıttan veya sayfayı kapatmadan önce indir.",
        failed: "Kayıt saklanamadı. Şimdi indir.",
        draftFailed: "Ara kayıt saklanamadı.",
        refreshError: "Kayıt listesi yenilenemedi. Kaydı indir.",
      }[state];
      if (take.id === noticeId) setText(status, msg);
      if (!take.draft) setText("#takeNotice", msg);
    },
  });
  return {
    stop() {
      ghost.stop();
      current = null;
      opt.disabled = false;
    },
    follow: ghost.sync,
    begin(bpm, ref) {
      const clip = ref ? desk.clip : null;
      if (clip) {
        selectGhost();
        ghost.start();
      }
      let tick = 0;
      const measures = clip?.events.map((e) => {
        const bar =
          1 +
          Math.floor(
            tick / ((clip.ppq * clip.meter.beats * 4) / clip.meter.unit),
          );
        tick += e.durationTicks;
        return bar;
      });
      current = {
        id: globalThis.crypto?.randomUUID?.() ?? String(Date.now()),
        at: Date.now(),
        bpm,
        title: clip ? find("activeSong").textContent : tr("Serbest", "Free"),
        clip,
        measures,
        offset: desk.offset,
        signature: signature(),
        persist: opt.checked,
      };
      noticeId = current.id;
      setText(status, "");
      opt.disabled = true;
    },
    draft(blob) {
      if (current?.persist)
        write({
          ...current,
          blob,
          draft: true,
          duration: (Date.now() - current.at) / 1000,
          rows: [],
        });
    },
    complete(blob, report, completed) {
      opt.disabled = false;
      if (!current) return;
      const raw = report.song?.rows || [];
      const rows = raw
        .map(({ target, attack, ...r }) => ({
          time: target?.time ?? attack?.time ?? 0,
          measure: target?.measure,
          notes: target ? [target] : [],
          ms: Number.isFinite(r.offset) ? Math.round(r.offset * 1000) : null,
          status: verdict(r),
        }))
        .sort((a, b) => a.time - b.time);
      last = { ...current, rows };
      setText("#takeNotice", "Kayıt hazırlanıyor…");
      write({
        ...last,
        duration: report.duration,
        mastery: assess(raw, current.bpm, current.bpm, completed).mastery,
        blob,
        draft: false,
        completed,
      });
      current = null;
    },
  };
}
