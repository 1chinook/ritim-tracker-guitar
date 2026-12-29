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
import { detectPitch } from "./pitch.js";
import { AnalysisError, analyzeRhythm } from "./rhythm.js";

const VERSION = "0.9.3";
const STORE_KEY = "ritim_izi_lab_bench_v1";
const MAX_BYTES = 10 * 1024 * 1024;
const MAX_SEC = 30;
const MIN_SEC = 0.25;
const WIN_SIZE = 2048;
const MAX_STORE = 16;
const SVG_NS = "http://www.w3.org/2000/svg";

const num = (v, fb) => (typeof v === "number" && Number.isFinite(v) ? v : fb);
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const rnd = (v, d = 2) => {
  if (typeof v !== "number" || !Number.isFinite(v)) return null;
  const p = 10 ** d;
  return Math.round(v * p) / p;
};
const fmt = (v, u = "", d = 2) =>
  v == null || !Number.isFinite(v) ? "—" : `${v.toFixed(d)}${u}`;
const fmtSigned = (v, u = "", d = 2) =>
  v == null || !Number.isFinite(v)
    ? "—"
    : `${v > 0 ? "+" : ""}${v.toFixed(d)}${u}`;
const nowMs = () =>
  typeof performance !== "undefined" && typeof performance.now === "function"
    ? performance.now()
    : Date.now();

function stats(arr) {
  if (!arr.length) return { avg: 0, p95: 0, max: 0, sum: 0 };
  let sum = 0,
    max = -Infinity;
  for (let i = 0; i < arr.length; i++) {
    const x = arr[i];
    sum += x;
    if (x > max) max = x;
  }
  const s = arr.slice().sort((a, b) => a - b);
  const p95 = s[Math.min(s.length - 1, Math.floor(s.length * 0.95))];
  return { avg: sum / arr.length, p95, max, sum };
}

function median(arr) {
  if (!arr.length) return null;
  const s = arr.slice().sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length & 1 ? s[m] : (s[m - 1] + s[m]) / 2;
}

function readHeapMb() {
  const m = typeof performance !== "undefined" ? performance.memory : null;
  if (!m || !Number.isFinite(m.usedJSHeapSize)) return null;
  return {
    used: rnd(m.usedJSHeapSize / 1048576, 2),
    total: rnd(m.totalJSHeapSize / 1048576, 2),
    limit: rnd(m.jsHeapSizeLimit / 1048576, 2),
  };
}

export function fixture(bpm = 100, hz = 110, rate = 44100) {
  const b = clamp(num(bpm, 100), 30, 240);
  const f = clamp(num(hz, 110), 65, 1200);
  const sr = Math.round(clamp(num(rate, 44100), 8000, 96000));
  const beats = Math.max(8, Math.ceil(b / 20));
  const stepSec = 60 / b;
  const leadSec = 0.08;
  const totalSec = Math.min(leadSec + beats * stepSec + 0.12, MAX_SEC);
  const len = Math.max(WIN_SIZE, Math.round(totalSec * sr));
  const out = new Float32Array(len);
  const noteLen = Math.max(1, Math.round(Math.min(stepSec * 0.62, 0.5) * sr));
  const atkLen = Math.max(1, Math.round(0.003 * sr));
  const relLen = Math.max(1, Math.round(0.015 * sr));
  const twoPi = Math.PI * 2;
  const harms = [1, 0.52, 0.26, 0.13, 0.06];
  const decays = [5.5, 9.5, 14, 19, 25];
  for (let k = 0; k < beats; k++) {
    const start = Math.round((leadSec + k * stepSec) * sr);
    if (start >= len) break;
    const dur = Math.min(len - start, noteLen);
    for (let i = 0; i < dur; i++) {
      const t = i / sr;
      const a = i < atkLen ? i / atkLen : 1;
      const r = i > dur - relLen ? Math.max(0, (dur - i) / relLen) : 1;
      let v = 0;
      for (let h = 0; h < harms.length; h++) {
        const fh = f * (h + 1);
        if (fh < sr * 0.45)
          v += harms[h] * Math.exp(-decays[h] * t) * Math.sin(twoPi * fh * t);
      }
      const click =
        i < atkLen ? 0.1 * (1 - i / atkLen) * Math.sin(twoPi * f * 7.3 * t) : 0;
      out[start + i] = clamp((v * 0.52 + click) * a * r, -0.95, 0.95);
    }
  }
  return out;
}

function parseWav(buf) {
  if (!buf || buf.byteLength < 44) return null;
  const v = new DataView(buf);
  const tag = (o) =>
    String.fromCharCode(
      v.getUint8(o),
      v.getUint8(o + 1),
      v.getUint8(o + 2),
      v.getUint8(o + 3),
    );
  if (tag(0) !== "RIFF" || tag(8) !== "WAVE") return null;
  let off = 12,
    fmtId = 0,
    ch = 0,
    sr = 0,
    bps = 0,
    dOff = 0,
    dLen = 0;
  while (off + 8 <= v.byteLength) {
    const id = tag(off),
      sz = v.getUint32(off + 4, true),
      body = off + 8;
    if (id === "fmt " && body + 16 <= v.byteLength) {
      fmtId = v.getUint16(body, true);
      ch = v.getUint16(body + 2, true);
      sr = v.getUint32(body + 4, true);
      bps = v.getUint16(body + 14, true);
    } else if (id === "data") {
      dOff = body;
      dLen = Math.min(sz, v.byteLength - body);
      break;
    }
    off = body + sz + (sz & 1);
  }
  const bPer = bps >> 3;
  if (!dOff || !ch || !sr || (fmtId !== 1 && fmtId !== 3)) return null;
  if ((fmtId === 1 && bPer !== 2) || (fmtId === 3 && bPer !== 4)) return null;
  const frames = Math.floor(dLen / (bPer * ch));
  const out = new Float32Array(frames);
  for (let i = 0; i < frames; i++) {
    let s = 0;
    for (let c = 0; c < ch; c++) {
      const p = dOff + (i * ch + c) * bPer;
      s += fmtId === 1 ? v.getInt16(p, true) / 32768 : v.getFloat32(p, true);
    }
    out[i] = s / ch;
  }
  return { samples: out, sampleRate: sr };
}

async function decodeLocalFile(file, isDead) {
  if (!file)
    throw new Error(
      tr(
        "Referans ses dosyası seçilmedi.",
        "No reference audio file selected.",
      ),
    );
  if (!file.size)
    throw new Error(tr("Seçilen dosya boş.", "Selected file is empty."));
  if (file.size > MAX_BYTES)
    throw new Error(
      tr("Dosya 10 MB sınırını aşıyor.", "File exceeds 10 MB size limit."),
    );
  const buf = await file.arrayBuffer();
  if (isDead()) return null;
  const g = typeof globalThis !== "undefined" ? globalThis : {};
  const OAC = g.OfflineAudioContext || g.webkitOfflineAudioContext;
  const AC = g.AudioContext || g.webkitAudioContext;
  let res = null;
  if (OAC || AC) {
    let ctx = null;
    try {
      ctx = OAC ? new OAC(1, 1, 44100) : new AC();
      const ab = await ctx.decodeAudioData(buf.slice(0));
      if (isDead()) return null;
      const chs = Math.max(1, ab.numberOfChannels || 1);
      const mono = new Float32Array(ab.length);
      for (let c = 0; c < chs; c++) {
        const chData = ab.getChannelData(c);
        for (let i = 0; i < ab.length; i++) mono[i] += chData[i] / chs;
      }
      res = { samples: mono, sampleRate: ab.sampleRate };
    } catch {
      res = parseWav(buf);
    } finally {
      if (ctx && typeof ctx.close === "function") {
        try {
          await ctx.close();
        } catch {}
      }
    }
  } else {
    res = parseWav(buf);
  }
  if (!res || !res.samples.length)
    throw new Error(
      tr("Ses dosyası çözümlenemedi.", "Failed to decode audio file."),
    );
  const dur = res.samples.length / res.sampleRate;
  if (dur < MIN_SEC)
    throw new Error(
      tr("Ses süresi en az 0.25 sn olmalı.", "Audio must be at least 0.25 s."),
    );
  if (dur > MAX_SEC)
    throw new Error(
      tr(
        "Ses süresi 30 sn sınırını aşıyor.",
        "Audio exceeds 30 s duration limit.",
      ),
    );
  return res;
}

function pickBaseline(base, key) {
  if (!base || typeof base !== "object") return null;
  const ver =
    typeof base.version === "string" && base.version ? base.version : "0.9.2";
  const sub = base[key] || base.default || base.metrics || base;
  if (!sub || typeof sub !== "object") return null;
  const keys = [
    "avgWinMs",
    "p95WinMs",
    "rhythmMs",
    "busyPct",
    "maxFrameDelayMs",
    "centsErr",
    "bpmErr",
  ];
  if (!keys.some((k) => typeof sub[k] === "number" && Number.isFinite(sub[k])))
    return null;
  return {
    version: /^\d+\.\d+\.\d+$/.test(String(sub.version || ver))
      ? String(sub.version || ver)
      : "?",
    ...Object.fromEntries(keys.map((k) => [k, num(sub[k], null)])),
  };
}

function svgBarChart(doc, values, label, unit, warnAt) {
  const wrap = el("div", "", "");
  wrap.style.cssText =
    "display:flex;flex-direction:column;gap:4px;min-width:0;max-width:100%";
  const top = el("div", "", "sx-row");
  top.style.cssText =
    "justify-content:space-between;align-items:baseline;font-size:12px;gap:6px";
  const st = stats(values);
  top.append(
    el("strong", label),
    el(
      "span",
      values.length
        ? `${tr("Ort", "Avg")} ${fmt(st.avg, unit, 1)} · ${tr("Tepe", "Peak")} ${fmt(st.max, unit, 1)}`
        : tr("Veri yok", "No data"),
    ),
  );
  wrap.append(top);
  const maxBars = 40;
  const bars = [];
  if (values.length <= maxBars) {
    for (let i = 0; i < values.length; i++) bars.push(values[i]);
  } else {
    const step = values.length / maxBars;
    for (let i = 0; i < maxBars; i++) {
      let mx = 0;
      const a = Math.floor(i * step),
        b = Math.min(values.length, Math.ceil((i + 1) * step));
      for (let j = a; j < b; j++) if (values[j] > mx) mx = values[j];
      bars.push(mx);
    }
  }
  const W = 300,
    H = 76,
    pad = 4;
  const svg = doc.createElementNS(SVG_NS, "svg");
  svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
  svg.setAttribute("role", "img");
  svg.setAttribute(
    "aria-label",
    `${label}: ${values.length} ${tr("örnek", "samples")}, ${tr("ort", "avg")} ${fmt(st.avg, unit, 1)}, ${tr("tepe", "max")} ${fmt(st.max, unit, 1)}`,
  );
  svg.style.cssText =
    "width:100%;height:76px;display:block;background:var(--board);color:var(--signal);border:1px solid var(--ink);border-radius:4px";
  const mk = (t, attrs) => {
    const n = doc.createElementNS(SVG_NS, t);
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, String(v));
    return n;
  };
  const peak = Math.max(st.max, warnAt || 1, 0.1);
  if (warnAt && warnAt < peak) {
    const y = H - pad - (warnAt / peak) * (H - pad * 2);
    svg.append(
      mk("line", {
        x1: 0,
        y1: y.toFixed(1),
        x2: W,
        y2: y.toFixed(1),
        stroke: "var(--signal)",
        "stroke-dasharray": "3 3",
        "stroke-width": 1,
        opacity: 0.7,
      }),
    );
  }
  const bw = bars.length ? (W - pad * 2) / bars.length : 0;
  for (let i = 0; i < bars.length; i++) {
    const bh = Math.max(1.5, (bars[i] / peak) * (H - pad * 2));
    const x = pad + i * bw;
    const y = H - pad - bh;
    const hot = warnAt && bars[i] >= warnAt;
    svg.append(
      mk("rect", {
        x: x.toFixed(1),
        y: y.toFixed(1),
        width: Math.max(1, bw - 1.2).toFixed(1),
        height: bh.toFixed(1),
        fill: hot ? "var(--signal)" : "var(--accent)",
        rx: 1,
      }),
    );
  }
  wrap.append(svg);
  return wrap;
}

function kvRow(k, v) {
  const r = el("div", "", "sx-row");
  r.style.cssText =
    "justify-content:space-between;gap:6px;font-size:12px;border-bottom:1px dashed var(--shell);padding:2px 0";
  const kl = el("span", k);
  kl.style.opacity = "0.82";
  const vl = el("strong", v);
  vl.style.cssText = "font-variant-numeric:tabular-nums;overflow-wrap:anywhere";
  r.append(kl, vl);
  return r;
}

export function mount(root, options = {}) {
  if (!root || typeof root.append !== "function") return () => {};
  const doc =
    root.ownerDocument || (typeof document !== "undefined" ? document : null);
  if (!doc) return () => {};
  const version =
    typeof options.version === "string" && options.version
      ? options.version
      : VERSION;

  let disposed = false;
  let running = false;
  let runId = 0;
  let rafId = 0;
  let selectedFile = null;
  let lastReport = null;
  const timers = new Set();
  const urls = new Set();
  const listeners = [];

  const on = (target, ev, fn) => {
    target.addEventListener(ev, fn);
    listeners.push([target, ev, fn]);
  };
  const stopRaf = () => {
    if (rafId && typeof cancelAnimationFrame === "function")
      cancelAnimationFrame(rafId);
    rafId = 0;
  };
  const nextTick = () =>
    new Promise((resolve) => {
      const id = setTimeout(() => {
        timers.delete(id);
        resolve();
      }, 0);
      timers.add(id);
    });

  const wrap = el("section", "", "");
  wrap.style.cssText =
    "display:flex;flex-direction:column;gap:10px;width:100%;max-width:100%;min-width:0;box-sizing:border-box;color:var(--ink)";

  const head = el("div", "", "sx-row");
  head.style.cssText =
    "align-items:center;justify-content:space-between;gap:8px";
  const titleBox = el("div", "", "sx-row");
  titleBox.style.cssText = "align-items:center;gap:8px;min-width:0";
  const led = el("span", "", "sp-led");
  led.setAttribute("aria-label", tr("Durum göstergesi", "Status indicator"));
  led.style.cssText =
    "display:inline-block;width:10px;height:10px;border-radius:50%;background:var(--shell);border:1px solid var(--ink);flex:0 0 auto";
  const title = el(
    "h2",
    tr("Çevrimdışı Test Laboratuvarı", "Offline Test Laboratory"),
    "sp-title",
  );
  title.style.cssText =
    "margin:0;font-size:16px;line-height:1.2;overflow-wrap:anywhere";
  titleBox.append(led, title);
  const verBadge = el("span", `v${version}`);
  verBadge.style.cssText =
    "font-size:11px;padding:2px 6px;border:1px solid var(--ink);border-radius:4px;background:var(--board);color:var(--signal);white-space:nowrap";
  head.append(titleBox, verBadge);
  wrap.append(head);

  const note = el(
    "p",
    tr(
      "Mikrofon ve ses oynatma yok. Yük yüzdesi yalnızca tarayıcıdaki hesaplama süresini gösterir. Sistem CPU kullanımı ve ses kartı gecikmesi ölçülmez. JS bellek yalnızca destekleyen tarayıcılarda görünür.",
      "No microphone or audio playback. Busy % is a JS main-thread CPU proxy only; true system CPU and OS/IO latency cannot be measured. JS heap shows only where supported.",
    ),
  );
  note.style.cssText =
    "margin:0;padding:6px 8px;font-size:11px;line-height:1.35;background:var(--board);color:var(--signal);border-left:3px solid var(--accent);border-radius:4px;overflow-wrap:anywhere";
  wrap.append(note);

  const ctrlCard = el("div", "", "sp-card");
  ctrlCard.style.cssText =
    "display:flex;flex-direction:column;gap:8px;min-width:0;max-width:100%;box-sizing:border-box";

  const row1 = el("div", "", "sx-row");
  row1.style.cssText = "gap:8px;align-items:end";
  const srcSel = select(
    [
      ["synthetic", tr("Sentetik Gitar", "Synthetic Guitar")],
      ["file", tr("Yerel Ses Dosyası", "Local Audio File")],
    ],
    "synthetic",
  );
  const noteSel = select(
    [
      ["110", tr("A2 (110 Hz)", "A2 (110 Hz)")],
      ["82.41", tr("E2 (82.41 Hz)", "E2 (82.41 Hz)")],
      ["146.83", tr("D3 (146.83 Hz)", "D3 (146.83 Hz)")],
      ["196", tr("G3 (196 Hz)", "G3 (196 Hz)")],
      ["246.94", tr("B3 (246.94 Hz)", "B3 (246.94 Hz)")],
      ["329.63", tr("E4 (329.63 Hz)", "E4 (329.63 Hz)")],
    ],
    "110",
  );
  const hzInput = number(110, 65, 1200, 0.01);
  const bpmInput = number(100, 30, 240, 1);
  const srSel = select(
    [
      ["44100", tr("44100 Hz", "44100 Hz")],
      ["48000", tr("48000 Hz", "48000 Hz")],
    ],
    "44100",
  );

  const styleCtl = (lbl, c) => {
    lbl.style.cssText =
      "flex:1 1 120px;min-width:0;max-width:100%;display:flex;flex-direction:column;gap:3px;font-size:12px";
    c.style.cssText =
      "width:100%;max-width:100%;box-sizing:border-box;min-width:0";
    return lbl;
  };
  const fSrc = styleCtl(field(tr("Kaynak", "Source"), srcSel), srcSel);
  const fPreset = styleCtl(
    field(tr("Nota Ön Ayarı", "Note Preset"), noteSel),
    noteSel,
  );
  const fHz = styleCtl(
    field(tr("Beklenen Hz", "Expected Hz"), hzInput),
    hzInput,
  );
  const fBpm = styleCtl(
    field(tr("Beklenen BPM", "Expected BPM"), bpmInput),
    bpmInput,
  );
  const fSr = styleCtl(field(tr("Örnekleme", "Sample Rate"), srSel), srSel);
  row1.append(fSrc, fPreset, fHz, fBpm, fSr);

  const fileInput = el("input");
  fileInput.type = "file";
  fileInput.accept = "audio/*";
  fileInput.setAttribute(
    "aria-label",
    tr(
      "Referans ses dosyası (en fazla 10 MB, 30 sn)",
      "Reference audio file (max 10 MB, 30 s)",
    ),
  );
  const fFile = styleCtl(
    field(
      tr("Ses Dosyası (≤10 MB, ≤30 sn)", "Audio File (≤10 MB, ≤30 s)"),
      fileInput,
    ),
    fileInput,
  );
  fFile.style.display = "none";
  const fileMeta = el("div", "");
  fileMeta.style.cssText = "font-size:11px;opacity:0.85;overflow-wrap:anywhere";

  const actRow = el("div", "", "sx-row");
  actRow.style.cssText = "gap:6px;align-items:center";
  const runBtn = button(tr("Testi Çalıştır", "Run Test"), () => startRun());
  const stopBtn = button(tr("Durdur", "Stop"), () => cancelRun());
  stopBtn.disabled = true;
  const copyBtn = button(tr("JSON Rapor Kopyala", "Copy JSON Report"), () =>
    copyReport(),
  );
  copyBtn.disabled = true;
  const dlBtn = button(tr("JSON İndir", "Download JSON"), () =>
    downloadReport(),
  );
  dlBtn.disabled = true;
  const clrBtn = button(tr("Geçmişi Temizle", "Clear History"), () => {
    save(STORE_KEY, {});
    setStatus(
      tr(
        "Kayıtlı karşılaştırma geçmişi temizlendi.",
        "Saved benchmark history cleared.",
      ),
    );
  });
  actRow.append(runBtn, stopBtn, copyBtn, dlBtn, clrBtn);

  const progWrap = el("div", "");
  progWrap.setAttribute("role", "progressbar");
  progWrap.setAttribute("aria-valuemin", "0");
  progWrap.setAttribute("aria-valuemax", "100");
  progWrap.setAttribute("aria-valuenow", "0");
  progWrap.style.cssText =
    "width:100%;height:6px;background:var(--board);color:var(--signal);border:1px solid var(--ink);border-radius:4px;overflow:hidden";
  const progFill = el("div", "");
  progFill.style.cssText =
    "width:0%;height:100%;background:var(--accent);transition:width 80ms linear";
  progWrap.append(progFill);

  const statusEl = el(
    "div",
    tr(
      "Hazır. Testi başlatmak için düğmeye basın.",
      "Ready. Press Run Test to begin.",
    ),
  );
  statusEl.setAttribute("role", "status");
  statusEl.setAttribute("aria-live", "polite");
  statusEl.style.cssText =
    "font-size:12px;min-height:16px;overflow-wrap:anywhere";

  ctrlCard.append(row1, fFile, fileMeta, actRow, progWrap, statusEl);
  wrap.append(ctrlCard);

  const grid = el("div", "", "sx-grid");
  grid.style.cssText = "gap:8px;min-width:0;max-width:100%";
  const chartBox = el("div", "", "sx-grid");
  chartBox.style.cssText = "gap:8px;min-width:0;max-width:100%";

  const reportCard = el("div", "", "sp-card");
  reportCard.style.cssText =
    "display:none;flex-direction:column;gap:6px;min-width:0;max-width:100%";
  const reportTitle = el(
    "strong",
    tr(
      "Gizlilik Güvenli JSON Sorun Raporu (ses/dosya adı yok)",
      "Privacy-Safe JSON Issue Report (no audio/filename)",
    ),
  );
  reportTitle.style.fontSize = "12px";
  const reportPre = el("pre", "", "sp-scroll");
  reportPre.style.cssText =
    "margin:0;padding:8px;max-height:170px;background:var(--board);color:var(--signal);border:1px solid var(--ink);border-radius:4px;font-size:11px;white-space:pre-wrap;word-break:break-word;box-sizing:border-box";
  reportCard.append(reportTitle, reportPre);

  wrap.append(grid, chartBox, reportCard);
  root.append(wrap);

  function setStatus(msg, isErr = false) {
    if (disposed) return;
    statusEl.textContent = msg;
    statusEl.style.color = isErr ? "var(--signal)" : "var(--ink)";
  }
  function setProgress(pct) {
    if (disposed) return;
    const p = Math.round(clamp(pct, 0, 100));
    progWrap.setAttribute("aria-valuenow", String(p));
    progFill.style.width = `${p}%`;
  }
  function setRunningState(active) {
    running = active;
    runBtn.disabled = active;
    stopBtn.disabled = !active;
    srcSel.disabled = active;
    noteSel.disabled = active;
    hzInput.disabled = active;
    bpmInput.disabled = active;
    srSel.disabled = active;
    fileInput.disabled = active;
    led.style.background = active ? "var(--signal)" : "var(--accent)";
    led.style.boxShadow = active ? "0 0 6px var(--signal)" : "none";
  }

  on(srcSel, "change", () => {
    const isFile = srcSel.value === "file";
    fFile.style.display = isFile ? "flex" : "none";
    fSr.style.display = isFile ? "none" : "flex";
  });
  on(noteSel, "change", () => {
    hzInput.value = noteSel.value;
  });
  on(fileInput, "change", () => {
    const f = fileInput.files && fileInput.files[0] ? fileInput.files[0] : null;
    selectedFile = null;
    fileMeta.textContent = "";
    if (!f) return;
    if (!f.size)
      return setStatus(
        tr("Seçilen dosya boş.", "Selected file is empty."),
        true,
      );
    if (f.size > MAX_BYTES) {
      fileInput.value = "";
      return setStatus(
        tr("Dosya 10 MB sınırını aşıyor.", "File exceeds 10 MB limit."),
        true,
      );
    }
    selectedFile = f;
    fileMeta.textContent = `${tr("Dosya hazır", "File ready")}: ${rnd(f.size / 1024, 1)} KB (${tr("ad kaydedilmez", "filename not stored")})`;
  });

  function cancelRun() {
    if (!running) return;
    runId++;
    stopRaf();
    setRunningState(false);
    setStatus(tr("Test durduruldu.", "Test stopped."));
  }

  function renderResults(res) {
    grid.replaceChildren();
    chartBox.replaceChildren();

    const mkCard = (t) => {
      const c = el("div", "", "sp-card");
      c.style.cssText =
        "display:flex;flex-direction:column;gap:4px;min-width:0;max-width:100%;box-sizing:border-box";
      const h = el("h3", t, "sp-title");
      h.style.cssText = "margin:0 0 4px 0;font-size:13px";
      c.append(h);
      return c;
    };

    const pCard = mkCard(tr("Perde Doğruluğu", "Pitch Accuracy"));
    pCard.append(
      kvRow(tr("Beklenen", "Expected"), fmt(res.input.expectedHz, " Hz", 2)),
      kvRow(
        tr("Ölçülen (Medyan)", "Detected (Median)"),
        fmt(res.pitch.medianHz, " Hz", 2),
      ),
      kvRow(
        tr("Hz Hatası", "Hz Error"),
        fmtSigned(res.pitch.hzError, " Hz", 2),
      ),
      kvRow(
        tr("Sent Hatası", "Cents Error"),
        fmtSigned(res.pitch.centsError, " c", 1),
      ),
      kvRow(
        tr("Geçerli Pencere", "Valid Windows"),
        `${res.pitch.validWindows}/${res.pitch.totalWindows}`,
      ),
    );

    const rCard = mkCard(tr("Ritim Doğruluğu", "Rhythm Accuracy"));
    rCard.append(
      kvRow(
        tr("Beklenen BPM", "Expected BPM"),
        fmt(res.input.expectedBpm, "", 1),
      ),
      kvRow(
        tr("Tahmini BPM", "Estimated BPM"),
        fmt(res.rhythm.estimatedBpm, "", 1),
      ),
      kvRow(
        tr("BPM Hatası", "BPM Error"),
        fmtSigned(res.rhythm.bpmError, "", 2),
      ),
      kvRow(
        tr("Vuruş Sayısı", "Attack Count"),
        String(res.rhythm.attackCount ?? "—"),
      ),
      kvRow(
        tr("Tutarlılık", "Consistency"),
        fmt(res.rhythm.consistencyScore, "", 3),
      ),
    );

    const tCard = mkCard(
      tr("Süre ve Kaynak Vekili", "Timing & Resource Proxy"),
    );
    tCard.append(
      kvRow(
        tr("Pencere Ort / P95", "Win Avg / P95"),
        `${fmt(res.perf.avgWinMs, " ms", 2)} / ${fmt(res.perf.p95WinMs, " ms", 2)}`,
      ),
      kvRow(
        tr("Ritim Analizi", "Rhythm Analysis"),
        fmt(res.perf.rhythmMs, " ms", 2),
      ),
      kvRow(
        tr("Hesaplama yükü", "Busy % (CPU proxy)"),
        fmt(res.perf.busyPct, "%", 1),
      ),
      kvRow(
        tr("RAF Gecikme Ort / Tepe", "RAF Delay Avg / Max"),
        `${fmt(res.perf.avgFrameDelayMs, " ms", 1)} / ${fmt(res.perf.maxFrameDelayMs, " ms", 1)}`,
      ),
      kvRow(
        tr("JS Yığın Belleği", "JS Heap"),
        res.perf.jsHeap
          ? `${res.perf.jsHeap.used} / ${res.perf.jsHeap.total} MB`
          : tr("Desteklenmiyor", "Unavailable"),
      ),
    );

    const cCard = mkCard(tr("Karşılaştırma", "Comparison"));
    const addCmp = (label, cur, ref) => {
      cCard.append(kvRow(label, `v${ref.version || "?"}`));
      cCard.append(
        kvRow(
          tr("Δ Pencere Ort", "Δ Win Avg"),
          fmtSigned(cur.avgWinMs - num(ref.avgWinMs, NaN), " ms", 2),
        ),
        kvRow(
          tr("Δ Ritim Süre", "Δ Rhythm ms"),
          fmtSigned(cur.rhythmMs - num(ref.rhythmMs, NaN), " ms", 2),
        ),
        kvRow(
          tr("Δ Meşguliyet", "Δ Busy %"),
          fmtSigned(cur.busyPct - num(ref.busyPct, NaN), "%", 1),
        ),
        kvRow(
          tr("Δ |Sent|", "Δ |Cents|"),
          fmtSigned(
            Math.abs(num(cur.centsErr, NaN)) - Math.abs(num(ref.centsErr, NaN)),
            " c",
            1,
          ),
        ),
        kvRow(
          tr("Δ |BPM|", "Δ |BPM|"),
          fmtSigned(
            Math.abs(num(cur.bpmErr, NaN)) - Math.abs(num(ref.bpmErr, NaN)),
            "",
            2,
          ),
        ),
      );
    };
    if (res.comparison.previous) {
      addCmp(
        tr("Önceki Çalıştırma", "Previous Run"),
        res.summary,
        res.comparison.previous,
      );
    } else {
      cCard.append(
        kvRow(
          tr("Önceki Çalıştırma", "Previous Run"),
          tr("İlk kayıt", "First run"),
        ),
      );
    }
    if (res.comparison.baseline) {
      addCmp(
        tr(
          "Referans · Chrome 159 (cihaza göre değişir)",
          "Reference · Chrome 159 (device dependent)",
        ),
        res.summary,
        res.comparison.baseline,
      );
    }

    grid.append(pCard, rCard, tCard, cCard);

    const wChart = mkCard(tr("Pencere İşlem Süresi", "Window Processing Time"));
    wChart.append(
      svgBarChart(
        doc,
        res.series.winMs,
        tr("ms / pencere", "ms / window"),
        " ms",
        8,
      ),
    );
    const fChart = mkCard(
      tr("RAF Kare Gecikmesi (>16.7 ms)", "RAF Frame Delay (>16.7 ms)"),
    );
    fChart.append(
      svgBarChart(
        doc,
        res.series.frameDelayMs,
        tr("Gecikme (ms)", "Delay (ms)"),
        " ms",
        16.7,
      ),
    );
    chartBox.append(wChart, fChart);
  }

  async function startRun() {
    if (disposed || running) return;
    const myRun = ++runId;
    const isDead = () => disposed || myRun !== runId;
    const mode = srcSel.value === "file" ? "file" : "synthetic";
    const expHz = clamp(num(parseFloat(hzInput.value), 110), 65, 1200);
    const expBpm = clamp(num(parseFloat(bpmInput.value), 100), 30, 240);
    const reqSr = clamp(num(parseInt(srSel.value, 10), 44100), 8000, 96000);
    hzInput.value = String(expHz);
    bpmInput.value = String(expBpm);

    lastReport = null;
    grid.replaceChildren();
    chartBox.replaceChildren();
    reportPre.textContent = "";
    reportCard.style.display = "none";
    copyBtn.disabled = dlBtn.disabled = true;
    setRunningState(true);
    setProgress(2);
    setStatus(tr("Sinyal hazırlanıyor...", "Preparing signal..."));

    let samples = null;
    let sr = reqSr;
    const frameDelays = [];
    let lastTs = 0;

    const rafLoop = (ts) => {
      if (isDead()) return;
      if (lastTs > 0) frameDelays.push(Math.max(0, ts - lastTs - 16.67));
      lastTs = ts;
      if (typeof requestAnimationFrame === "function")
        rafId = requestAnimationFrame(rafLoop);
    };

    try {
      const tWallStart = nowMs();
      let prepMs = 0;
      if (mode === "file") {
        const t0 = nowMs();
        const dec = await decodeLocalFile(selectedFile, isDead);
        if (isDead() || !dec) return;
        samples = dec.samples;
        sr = dec.sampleRate;
        prepMs = nowMs() - t0;
      } else {
        const t0 = nowMs();
        samples = fixture(expBpm, expHz, reqSr);
        sr = reqSr;
        prepMs = nowMs() - t0;
      }
      if (isDead()) return;

      if (typeof requestAnimationFrame === "function")
        rafId = requestAnimationFrame(rafLoop);
      setStatus(
        tr(
          "Perde pencereleri analiz ediliyor...",
          "Analyzing pitch windows...",
        ),
      );

      const hop = samples.length > sr * 8 ? 2048 : 1024;
      const totalWins = Math.max(
        1,
        Math.floor((samples.length - WIN_SIZE) / hop) + 1,
      );
      const winTimes = [];
      const freqs = [];
      let wIdx = 0;

      while (wIdx < totalWins) {
        if (isDead()) return;
        const sliceStart = nowMs();
        let batch = 0;
        while (wIdx < totalWins && batch < 8 && nowMs() - sliceStart < 12) {
          const off = wIdx * hop;
          const end = Math.min(samples.length, off + WIN_SIZE);
          const win =
            end - off === WIN_SIZE
              ? samples.subarray(off, end)
              : samples.subarray(Math.max(0, samples.length - WIN_SIZE));
          let e = 0;
          for (let i = 0; i < win.length; i += 4) e += win[i] * win[i];
          const rms = Math.sqrt(e / Math.max(1, win.length >> 2));
          const wt0 = nowMs();
          const pr = detectPitch(win, sr);
          winTimes.push(nowMs() - wt0);
          const f = pr?.frequency;
          if (
            rms >= 0.015 &&
            typeof f === "number" &&
            Number.isFinite(f) &&
            f > 20 &&
            f < 4000
          )
            freqs.push(f);
          wIdx++;
          batch++;
        }
        setProgress(10 + (wIdx / totalWins) * 75);
        await nextTick();
      }
      if (isDead()) return;

      setStatus(
        tr("Ritim analizi çalıştırılıyor...", "Running rhythm analysis..."),
      );
      await nextTick();
      if (isDead()) return;

      const rt0 = nowMs();
      let rh = {};
      try {
        rh = analyzeRhythm(samples, sr, expBpm, 1);
      } catch (error) {
        if (!(error instanceof AnalysisError)) throw error;
      }
      const rhythmMs = nowMs() - rt0;
      const wallMs = Math.max(1, nowMs() - tWallStart);
      stopRaf();

      const wSt = stats(winTimes);
      const fSt = stats(frameDelays);
      const medHz = median(freqs);
      const hzErr = medHz != null ? medHz - expHz : null;
      const centsErr =
        medHz != null && medHz > 0 ? 1200 * Math.log2(medHz / expHz) : null;
      const estBpm =
        typeof rh.estimatedBpm === "number" && Number.isFinite(rh.estimatedBpm)
          ? rh.estimatedBpm
          : null;
      const bpmErr = estBpm != null ? estBpm - expBpm : null;
      const workMs = wSt.sum + rhythmMs + (mode === "synthetic" ? prepMs : 0);
      const busyPct = clamp((workMs / wallMs) * 100, 0, 100);
      const heap = readHeapMb();
      const durSec = samples.length / sr;

      const bKey = `${mode}|${rnd(expHz, 1)}|${rnd(expBpm, 1)}|${sr}`;
      const rawStore = read(STORE_KEY, {});
      const store =
        rawStore && typeof rawStore === "object" && !Array.isArray(rawStore)
          ? rawStore
          : {};
      const prev = pickBaseline(store[bKey], bKey);
      const base = pickBaseline(
        options.baseline ?? {
          "synthetic|110|100|44100": {
            version: "0.9.2",
            avgWinMs: 0.052,
            p95WinMs: 0.2,
            rhythmMs: 2.4,
            busyPct: 25.6,
            maxFrameDelayMs: 0,
            centsErr: 0.22,
            bpmErr: 0,
          },
        },
        bKey,
      );

      const summary = {
        version,
        ts: Date.now(),
        avgWinMs: rnd(wSt.avg, 3),
        p95WinMs: rnd(wSt.p95, 3),
        maxWinMs: rnd(wSt.max, 3),
        rhythmMs: rnd(rhythmMs, 2),
        busyPct: rnd(busyPct, 1),
        maxFrameDelayMs: rnd(fSt.max, 2),
        centsErr: rnd(centsErr, 2),
        bpmErr: rnd(bpmErr, 2),
        heapMb: heap ? heap.used : null,
      };

      store[bKey] = summary;
      const keys = Object.keys(store);
      if (keys.length > MAX_STORE) {
        keys.sort((a, b) => num(store[a]?.ts, 0) - num(store[b]?.ts, 0));
        for (let i = 0; i < keys.length - MAX_STORE; i++) delete store[keys[i]];
      }
      save(STORE_KEY, store);

      const result = {
        input: {
          mode,
          expectedHz: expHz,
          expectedBpm: expBpm,
          sampleRate: sr,
          durationSec: rnd(durSec, 2),
        },
        pitch: {
          medianHz: rnd(medHz, 2),
          hzError: rnd(hzErr, 2),
          centsError: rnd(centsErr, 2),
          validWindows: freqs.length,
          totalWindows: winTimes.length,
        },
        rhythm: {
          estimatedBpm: rnd(estBpm, 2),
          bpmError: rnd(bpmErr, 2),
          attackCount: num(rh.attackCount, null),
          consistencyScore: rnd(num(rh.consistencyScore, null), 3),
        },
        perf: {
          totalWallMs: rnd(wallMs, 1),
          avgWinMs: summary.avgWinMs,
          p95WinMs: summary.p95WinMs,
          maxWinMs: summary.maxWinMs,
          rhythmMs: summary.rhythmMs,
          busyPct: summary.busyPct,
          frameSamples: frameDelays.length,
          avgFrameDelayMs: rnd(fSt.avg, 2),
          maxFrameDelayMs: summary.maxFrameDelayMs,
          jsHeap: heap,
        },
        summary,
        comparison: { previous: prev, baseline: base },
        series: { winMs: winTimes, frameDelayMs: frameDelays },
      };

      lastReport = {
        app: "Ritim Izi",
        version,
        schema: 1,
        generatedAt: new Date().toISOString(),
        input: result.input,
        pitch: result.pitch,
        rhythm: result.rhythm,
        perf: result.perf,
        comparison: result.comparison,
        disclaimers: [
          "busyPct is a JS main-thread proxy, not true system CPU usage.",
          "OS and hardware IO latency are not measurable in browser JS.",
          "Privacy-safe report: no raw audio samples or filenames included.",
        ],
      };

      renderResults(result);
      reportPre.textContent = JSON.stringify(lastReport, null, 2);
      reportCard.style.display = "flex";
      copyBtn.disabled = false;
      dlBtn.disabled = false;
      setProgress(100);
      setStatus(
        tr(
          `Tamamlandı (${fmt(wallMs, " ms", 0)}).`,
          `Completed (${fmt(wallMs, " ms", 0)}).`,
        ),
      );
    } catch (err) {
      if (!isDead())
        setStatus(
          err && err.message
            ? err.message
            : tr("Test sırasında hata oluştu.", "Error during test."),
          true,
        );
    } finally {
      samples = null;
      if (!isDead()) {
        stopRaf();
        setRunningState(false);
      }
    }
  }

  async function copyReport() {
    if (!lastReport || disposed) return;
    const text = JSON.stringify(lastReport, null, 2);
    reportPre.textContent = text;
    reportCard.style.display = "flex";
    const nav = typeof navigator !== "undefined" ? navigator : null;
    if (nav && nav.clipboard && typeof nav.clipboard.writeText === "function") {
      try {
        await nav.clipboard.writeText(text);
        if (!disposed)
          setStatus(
            tr(
              "Gizlilik güvenli JSON rapor panoya kopyalandı.",
              "Privacy-safe JSON report copied to clipboard.",
            ),
          );
        return;
      } catch {}
    }
    setStatus(
      tr(
        "Pano erişimi yok; JSON rapor aşağıda gösterildi.",
        "Clipboard unavailable; JSON report shown below.",
      ),
    );
  }

  function downloadReport() {
    if (
      !lastReport ||
      disposed ||
      typeof Blob === "undefined" ||
      typeof URL === "undefined" ||
      typeof URL.createObjectURL !== "function"
    )
      return;
    const blob = new Blob([JSON.stringify(lastReport, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    urls.add(url);
    const a = el("a");
    a.href = url;
    a.download = `ritim-izi-lab-${version}.json`;
    a.click();
    const t = setTimeout(() => {
      timers.delete(t);
      URL.revokeObjectURL(url);
      urls.delete(url);
    }, 1000);
    timers.add(t);
    setStatus(
      tr("JSON sorun raporu indirildi.", "JSON issue report downloaded."),
    );
  }

  return function dispose() {
    if (disposed) return;
    disposed = true;
    runId++;
    stopRaf();
    for (const t of timers) clearTimeout(t);
    timers.clear();
    for (const u of urls) {
      if (
        typeof URL !== "undefined" &&
        typeof URL.revokeObjectURL === "function"
      )
        URL.revokeObjectURL(u);
    }
    urls.clear();
    for (const [target, ev, fn] of listeners)
      target.removeEventListener(ev, fn);
    listeners.length = 0;
    selectedFile = null;
    lastReport = null;
    root.replaceChildren();
  };
}
