import { verdict } from "./adaptive.js";
let seq = 0;
const mk = (tag, cls, txt, attrs, kids) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (txt != null) n.textContent = txt;
  if (attrs) for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
  if (kids) n.append(...kids);
  return n;
};
const indexRows = (rows) => {
  const pts = [];
  if (Array.isArray(rows))
    for (const r of rows) {
      const tm = r?.time;
      if (Number.isFinite(tm)) pts.push([tm, r.status === "correct" ? 1 : 0]);
    }
  pts.sort((a, b) => a[0] - b[0]);
  const times = new Float64Array(pts.length),
    hits = new Int32Array(pts.length);
  for (let i = 0, acc = 0; i < pts.length; i++) {
    times[i] = pts[i][0];
    hits[i] = acc += pts[i][1];
  }
  return [times, hits];
};
export function bestGhost(takes, title, signature, bpm) {
  const b = Number(bpm);
  if (
    !Array.isArray(takes) ||
    !title ||
    !signature ||
    !Number.isFinite(b) ||
    b <= 0
  )
    return null;
  let best = null;
  for (const t of takes) {
    if (
      !t ||
      t.draft ||
      t.completed === false ||
      !t.clip ||
      !t.rows?.length ||
      !t.blob ||
      typeof t.blob !== "object" ||
      !Number.isFinite(t.mastery)
    )
      continue;
    if (t.title !== title || t.signature !== signature || Number(t.bpm) !== b)
      continue;
    if (
      !best ||
      t.mastery > best.mastery ||
      (t.mastery === best.mastery && (t.at || 0) > (best.at || 0))
    )
      best = t;
  }
  return best;
}
export function createGhost(root, tr) {
  const t = typeof tr === "function" ? tr : (s) => s,
    id = ++seq,
    pctTxt = (p) => t(`%${p}`, `${p}%`);
  const chk = mk("input", "", null, {
    type: "checkbox",
    id: `ghost-opt-${id}`,
    "aria-describedby": `ghost-warn-${id}`,
  });
  const slider = mk("input", "", null, {
    type: "range",
    min: "0",
    max: "100",
    step: "1",
    value: "20",
    "aria-label": t("Hayalet kayıt sesi", "Ghost track volume"),
    "aria-valuetext": pctTxt(20),
  });
  const volOut = mk("output", "ghost-vol-val", pctTxt(20)),
    bestEl = mk("span", "ghost-best");
  const deltaEl = mk("span", "ghost-delta", "", {
      role: "status",
      "aria-live": "polite",
    }),
    msgEl = mk("span", "ghost-msg", "", { role: "alert" });
  const warnEl = mk(
    "small",
    "ghost-warn",
    t(
      "Kulaklık önerilir (mikrofon sızmasını önler)",
      "Headphones recommended (prevents mic bleed)",
    ),
    { id: `ghost-warn-${id}` },
  );
  const box = mk(
    "section",
    "ghost-strip",
    null,
    { "aria-label": t("Ghost Track", "Ghost Track") },
    [
      mk("label", "ghost-toggle", null, null, [
        chk,
        mk("span", "", t("Ghost Track", "Ghost Track")),
      ]),
      mk("label", "ghost-vol", null, null, [
        mk("span", "", t("Ses", "Volume")),
        slider,
        volOut,
      ]),
      bestEl,
      deltaEl,
      msgEl,
      warnEl,
    ],
  );
  if (root) root.replaceChildren(box);
  let takes = [],
    song = { title: "", signature: "", bpm: NaN },
    best = null,
    bestRows = null;
  let gTimes = new Float64Array(0),
    gHits = new Int32Array(0),
    audio = null,
    url = "",
    ended = false,
    vol = 0.2;
  let gIdx = 0,
    lastSec = -1,
    lastSeek = -1,
    lastDelta = "";
  const resetLive = (clr) => {
    gIdx = 0;
    lastSec = lastSeek = -1;
    if (clr) {
      deltaEl.textContent = lastDelta = "";
      delete deltaEl.dataset.trend;
    }
  };
  const cleanupAudio = () => {
    const a = audio,
      u = url;
    audio = null;
    url = "";
    ended = false;
    lastSeek = -1;
    if (a)
      try {
        a.pause();
        a.removeAttribute("src");
        a.load();
      } catch {}
    if (u)
      try {
        URL.revokeObjectURL(u);
      } catch {}
  };
  const onFail = (a) => {
    if (audio === a) {
      cleanupAudio();
      msgEl.textContent = t(
        "Hayalet kayıt oynatılamadı.",
        "Ghost audio failed to play.",
      );
    }
  };
  const fmtDate = (at) => {
    if (!Number.isFinite(at)) return "";
    try {
      return new Date(at).toLocaleDateString(t("tr-TR", "en-US"), {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
      });
    } catch {
      return new Date(at).toISOString().slice(0, 10);
    }
  };
  const refresh = () => {
    const next = bestGhost(takes, song.title, song.signature, song.bpm);
    if (next !== best || next?.rows !== bestRows) {
      best = next;
      bestRows = best?.rows ?? null;
      [gTimes, gHits] = indexRows(bestRows);
      stop();
    }
    chk.disabled = !best;
    slider.disabled = !best;
    if (!best) {
      chk.checked = false;
      bestEl.textContent = t(
        "Eşleşen tamamlanmış kayıt yok",
        "No matching completed take",
      );
      return;
    }
    const sc = Math.round(best.mastery),
      dt = fmtDate(best.at),
      lbl = t(`En iyi: %${sc}`, `Best: ${sc}%`);
    bestEl.textContent = dt ? `${lbl} · ${dt}` : lbl;
  };
  const stop = () => {
    cleanupAudio();
    resetLive(true);
  };
  slider.addEventListener("input", () => {
    const p = Math.max(0, Math.min(100, Number(slider.value) || 0));
    vol = p / 100;
    volOut.textContent = pctTxt(p);
    slider.setAttribute("aria-valuetext", pctTxt(p));
    if (audio) audio.volume = vol;
  });
  chk.addEventListener("change", () => {
    msgEl.textContent = "";
    if (!chk.checked) stop();
  });
  if (typeof window !== "undefined") window.addEventListener("pagehide", stop);
  refresh();
  return {
    update(nextTakes) {
      takes = Array.isArray(nextTakes) ? nextTakes : [];
      refresh();
    },
    select(title, signature, bpm) {
      const diff =
        title !== song.title ||
        signature !== song.signature ||
        Number(bpm) !== Number(song.bpm);
      song = { title, signature, bpm };
      if (diff) {
        msgEl.textContent = "";
        stop();
      }
      refresh();
    },
    start() {
      cleanupAudio();
      resetLive(true);
      msgEl.textContent = "";
      if (!chk.checked || !best?.blob) return;
      try {
        url = URL.createObjectURL(best.blob);
        const a = new Audio(url);
        audio = a;
        a.volume = vol;
        a.preload = "auto";
        a.addEventListener("ended", () => {
          if (audio === a) ended = true;
        });
        a.addEventListener("error", () => onFail(a));
        const p = a.play();
        if (p?.catch) p.catch(() => onFail(a));
      } catch {
        onFail(audio);
      }
    },
    sync(seconds, rows) {
      if (!chk.checked || !best || !Number.isFinite(seconds)) return;
      if (
        audio &&
        !ended &&
        seconds >= 0 &&
        !audio.paused &&
        !audio.seeking &&
        audio.readyState >= 2
      ) {
        const dur = audio.duration;
        if (
          audio.ended ||
          (Number.isFinite(dur) && dur > 0 && seconds >= dur - 0.35)
        )
          ended = true;
        else if (
          Math.abs(audio.currentTime - seconds) > 0.25 &&
          Math.abs(seconds - lastSeek) > 0.5
        )
          try {
            audio.currentTime = seconds;
            lastSeek = seconds;
          } catch {}
      } else if (audio?.ended) ended = true;
      const list = Array.isArray(rows) ? rows : null;
      if (seconds < lastSec) gIdx = 0;
      lastSec = seconds;
      while (gIdx < gTimes.length && gTimes[gIdx] <= seconds) gIdx++;
      let tot = 0,
        hit = 0;
      for (const row of list || []) {
        tot++;
        if (verdict(row) === "correct") hit++;
      }
      if (!gIdx || !tot) return;
      const d = Math.round((hit / tot - gHits[gIdx - 1] / gIdx) * 100);
      const txt = t(
        `Canlı: ${d >= 0 ? "+" : ""}${d} puan`,
        `Live: ${d >= 0 ? "+" : ""}${d} pp`,
      );
      if (txt !== lastDelta) {
        deltaEl.textContent = lastDelta = txt;
        deltaEl.dataset.trend = d > 0 ? "up" : d < 0 ? "down" : "flat";
      }
    },
    stop,
  };
}
