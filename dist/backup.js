import {
  listTakes,
  mergeTakes,
  MAX_COUNT,
  MAX_BYTES,
} from "./academy-store.js";
import { createHistory } from "./session-history.js";
import { validateScore } from "./score-document.js";
const LIMIT = 24 * 1024 * 1024;
const key = "ritim-sessions-v1";
function check(ok) {
  if (!ok) throw new Error("Invalid or oversized studio archive");
}
const num = (x, max) => Number.isFinite(x) && x >= 0 && x <= max;
function history(rows) {
  check(Array.isArray(rows) && rows.length <= 30);
  const clean = createHistory(() => ({
    getItem: () => JSON.stringify(rows),
  })).entries;
  check(clean.length === rows.length);
  return clean;
}
function take(t, blob) {
  const {
    id,
    at,
    title,
    duration,
    bpm,
    offset = 0,
    draft,
    mastery,
    completed,
  } = t;
  check(
    typeof id === "string" &&
      /^[a-zA-Z0-9_-]{1,100}$/.test(id) &&
      num(at, 8640000000000000) &&
      typeof title === "string" &&
      title.length <= 1024 &&
      num(duration, 86400) &&
      num(bpm, 240) &&
      Number.isInteger(offset) &&
      num(offset, 1000000),
  );
  const clip = t.clip == null ? null : validateScore(t.clip, { song: true });
  let ticks = 0;
  const measures = clip?.events.map((e) => {
    const m =
      1 +
      Math.floor(ticks / ((clip.ppq * clip.meter.beats * 4) / clip.meter.unit));
    ticks += e.durationTicks;
    return m;
  });
  check(Array.isArray(t.rows) && t.rows.length <= 50000);
  const rows = t.rows.map(({ time, measure, status, ms, notes }) => {
    check(
      num(time, 86400) &&
        (measure == null || num(measure, 1000000)) &&
        typeof status === "string" &&
        /^[a-z_-]{1,32}$/i.test(status) &&
        (ms == null || (num(Math.abs(ms), 86400000) && Number.isFinite(ms))) &&
        Array.isArray(notes) &&
        notes.length <= 6,
    );
    return {
      time,
      measure,
      status,
      ms,
      notes: notes.map(({ string, fret }) => {
        check(num(string, 6) && num(fret, 24));
        return { string, fret };
      }),
    };
  });
  return {
    id,
    at,
    title,
    duration,
    bpm,
    offset,
    draft: draft === true,
    mastery: num(mastery, 100) ? mastery : undefined,
    completed: completed === true,
    clip,
    measures,
    signature: JSON.stringify([offset, clip?.tuning, clip?.events]),
    rows,
    blob,
    persist: true,
  };
}
export function pack(rows, takes) {
  const manifest = {
    format: "ritim-izi",
    version: 1,
    history: history(rows),
    takes: takes.map((t) => {
      const {
        id,
        at,
        title,
        duration,
        bpm,
        offset,
        draft,
        mastery,
        completed,
        clip,
        rows,
        blob,
      } = take(t, t.blob);
      return {
        id,
        at,
        title,
        duration,
        bpm,
        offset,
        draft,
        mastery,
        completed,
        clip,
        rows,
        size: blob.size,
        type: blob.type,
      };
    }),
  };
  const data = new TextEncoder().encode(JSON.stringify(manifest));
  check(data.length <= LIMIT);
  const head = new DataView(new ArrayBuffer(4));
  head.setUint32(0, data.length);
  return new Blob([head, data, ...takes.map((t) => t.blob)], {
    type: "application/octet-stream",
  });
}
export async function unpack(file) {
  check(file.size >= 4 && file.size <= 4 + LIMIT + MAX_BYTES);
  const length = new DataView(await file.slice(0, 4).arrayBuffer()).getUint32(
    0,
  );
  let start = 4 + length;
  check(
    length <= LIMIT && start <= file.size && file.size - start <= MAX_BYTES,
  );
  const m = JSON.parse(await file.slice(4, start).text());
  check(
    m.format === "ritim-izi" &&
      m.version === 1 &&
      Array.isArray(m.takes) &&
      m.takes.length <= MAX_COUNT,
  );
  const seen = new Set();
  const takes = m.takes.map((t) => {
    check(
      !seen.has(t.id) &&
        Number.isSafeInteger(t.size) &&
        t.size > 0 &&
        start + t.size <= file.size &&
        typeof t.type === "string" &&
        /^(audio\/(webm|mp4|ogg|wav|x-wav)(; *codecs=[\w., "-]+)?)?$/i.test(
          t.type,
        ),
    );
    seen.add(t.id);
    const blob = file.slice(start, start + t.size, t.type);
    start += t.size;
    return take(t, blob);
  });
  check(start === file.size);
  return { rows: history(m.history), takes };
}
export async function restore({ rows, takes }) {
  const saved = localStorage.getItem(key);
  const current = history(JSON.parse(saved ?? "[]"));
  const merged = [
    ...new Map(
      [...current, ...rows].map((r) => [JSON.stringify(r), r]),
    ).values(),
  ].sort((a, b) => a.date - b.date);
  check(merged.length <= 30);

  // Audio is committed first. Retrying after a localStorage failure skips the saved IDs.
  await mergeTakes(takes);
  if (localStorage.getItem(key) !== saved) throw Error("Storage changed");
  if (merged.length) localStorage.setItem(key, JSON.stringify(merged));
}
export function mountBackup(root) {
  const tr = (a, b) => (document.documentElement.lang === "en" ? b : a);
  const el = (tag, text) => {
    const n = document.createElement(tag);
    n.textContent = text;
    root.append(n);
    return n;
  };
  el("h3", tr("Seans arşivi", "Session archive"));
  el(
    "p",
    tr(
      "Son 30 seans ve cihazda saklanan en fazla 12 ses kaydı (150 MB). Dosya kişisel ses içerir. Mevcut kayıtların üzerine yazılmaz.",
      "Last 30 sessions and up to 12 local recordings (150 MB). Contains private audio. Existing takes are never overwritten.",
    ),
  );
  const save = el("button", tr("Yedeği indir", "Download backup"));
  save.type = "button";
  const label = el("label", tr("Yedeği aç (.rizi)", "Open backup (.rizi)"));
  const input = document.createElement("input");
  input.type = "file";
  input.accept = ".rizi";
  label.append(input);
  const out = el("p", "");
  out.setAttribute("role", "status");
  let active = true;
  async function run(fn, exporting = false) {
    input.disabled = save.disabled = true;
    out.textContent = "…";
    try {
      await fn();
    } catch {
      out.textContent = exporting
        ? tr(
            "Yedek oluşturulamadı. Kayıtları ve dosya boyutunu kontrol et.",
            "Backup failed. Check recordings and file size.",
          )
        : tr(
            "Dosyayı ve boş alanı kontrol et. Sınır aşıldıysa eski kayıtları koruyoruz. Kısmi aktarımı aynı dosyayla tekrar deneyebilirsin.",
            "Check the file and available space. Limits protect older takes. Retry partial imports with the same file.",
          );
    } finally {
      input.value = "";
      input.disabled = save.disabled = false;
    }
  }
  save.onclick = () =>
    run(async () => {
      const takes = await listTakes();
      const blob = pack(JSON.parse(localStorage.getItem(key) ?? "[]"), takes);
      await unpack(blob);
      if (!active) return;
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "studio-" + new Date().toISOString().slice(0, 10) + ".rizi";
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 60000);
      out.textContent = tr("Yedek hazır.", "Backup ready.");
    }, true);
  input.onchange = () => {
    const file = input.files[0];
    if (!file) return;
    run(async () => {
      const data = await unpack(file);
      if (!active) return;
      out.textContent =
        data.rows.length +
        tr(" seans · ", " sessions · ") +
        data.takes.length +
        tr(" kayıt", " takes");
      if (
        !confirm(
          out.textContent +
            tr(
              " — Birleştirip sayfayı yenile? Kaydedilmemiş değişiklikler kaybolur.",
              " — Merge and reload? Unsaved changes will be lost.",
            ),
        )
      ) {
        out.textContent = "";
        return;
      }
      await restore(data);
      location.reload();
    });
  };
  return () => {
    active = false;
    save.onclick = input.onchange = null;
    root.replaceChildren();
  };
}
