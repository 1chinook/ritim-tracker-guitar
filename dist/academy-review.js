import { inspect } from "./perf-inspector.js";
import { listTakes, deleteTake, wav } from "./academy-store.js";

const CSS = `
.ac-rev{font-family:system-ui,sans-serif;color:#eee;background:#18161a;border:1px solid #35303c;border-radius:12px;padding:12px;display:grid;gap:10px;max-width:860px}
.ac-rev *{box-sizing:border-box}
.ac-top,.ac-ctl,.ac-decks,.ac-row{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
.ac-decks{justify-content:space-between;background:#231f28;border:1px solid #3d3647;border-radius:10px;padding:10px}
.ac-deck{flex:1 1 210px;background:#141217;border:1px solid #3b3544;border-radius:8px;padding:8px;display:grid;gap:6px;cursor:pointer}
.ac-deck.on{border-color:#f59e0b;box-shadow:0 0 0 1px #f59e0b inset}
.ac-reels{display:flex;justify-content:space-around;align-items:center;background:#0d0b0f;border-radius:6px;padding:8px;border:1px solid #2b2633}
.ac-reel{width:34px;height:34px;border-radius:50%;border:3px dashed #d4a373;background:radial-gradient(circle,#222 28%,#555 30%,#111 60%)}
.ac-rev.play .ac-deck.on .ac-reel{animation:ac-spin 1.4s linear infinite}
@keyframes ac-spin{to{transform:rotate(360deg)}}
.ac-vu{width:140px;height:54px;background:#1d1a14;border:2px solid #4a4134;border-radius:6px;position:relative;overflow:hidden;flex:0 0 auto}
.ac-vu-scale{position:absolute;inset:6px 8px 16px;border-top:2px solid #d97706;border-radius:50% 50% 0 0;opacity:.75}
.ac-vu-needle{position:absolute;left:50%;bottom:4px;width:2px;height:40px;background:#ef4444;transform-origin:bottom center;transform:rotate(-45deg);transition:transform 45ms linear}
.ac-vu-lbl{position:absolute;bottom:2px;left:0;right:0;text-align:center;font-size:10px;color:#d6c7a9;letter-spacing:1px}
.ac-btn{background:#2d2735;color:#f3f4f6;border:1px solid #494056;border-radius:6px;padding:5px 10px;font-size:12px;cursor:pointer}
.ac-btn:hover{background:#3a3245}.ac-btn.on{background:#d97706;border-color:#f59e0b;color:#111;font-weight:600}
.ac-btn.warn{background:#7f1d1d;border-color:#ef4444}
.ac-seek{flex:1 1 160px;accent-color:#f59e0b}
.ac-tab{display:flex;gap:4px;overflow-x:auto;background:#100e13;border:1px solid #322c3a;border-radius:8px;padding:8px;font-family:ui-monospace,monospace;font-size:11px}
.ac-col{min-width:42px;padding:4px;border-radius:5px;border:1px solid #26212d;background:#18151d;text-align:center;cursor:pointer;flex:0 0 auto;display:grid;gap:2px}
.ac-col.act{border-color:#f59e0b;background:#2b2113}
.ac-col.err{border-color:#ef4444;background:#2a1417}
.ac-col-m{font-size:9px;color:#9ca3af}
.ac-list{display:flex;gap:6px;overflow-x:auto;padding-bottom:2px}
.ac-item{background:#221e28;border:1px solid #383142;border-radius:6px;padding:5px 8px;font-size:11px;cursor:pointer;white-space:nowrap}
.ac-item.on{border-color:#f59e0b;color:#fde68a}
.ac-msg{padding:10px;border-radius:8px;background:#2a1a1d;border:1px solid #7f1d1d;color:#fecaca;font-size:13px}
.ac-meta{font-size:12px;color:#cbd5e1}
`;

const el = (tag, cls, text) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
};

const isErr = (r) =>
  r && r.status && !/^(ok|hit|correct|good)$/i.test(String(r.status));
const fmt = (s) =>
  !Number.isFinite(s)
    ? "0:00"
    : `${Math.floor((s || 0) / 60)}:${String(Math.floor((s || 0) % 60)).padStart(2, "0")}`;

export function review(root, tr, practice, onTakes) {
  if (!document.getElementById("ac-rev-css")) {
    const st = el("style");
    st.id = "ac-rev-css";
    st.textContent = CSS;
    document.head.appendChild(st);
  }
  root.replaceChildren();
  const wrap = el("div", "ac-rev");
  root.appendChild(wrap);

  const audio = document.createElement("audio");
  audio.preload = "auto";
  audio.preservesPitch =
    audio.webkitPreservesPitch =
    audio.mozPreservesPitch =
      true;

  let takes = [],
    cur = null,
    best = null,
    deck = "last",
    mode = "A",
    rate = 1;
  let objUrl = "",
    raf = 0,
    ctx = null,
    analyser = null,
    data = null,
    srcNode = null;
  let lastIdx = -1,
    synthIdx = -1,
    delArmed = false,
    errRow = null;
  let colEls = [],
    vuNeedle = null,
    seekEl = null,
    timeEl = null,
    playBtn = null,
    pracBtn = null;

  const revoke = () => {
    if (objUrl) {
      URL.revokeObjectURL(objUrl);
      objUrl = "";
    }
  };
  const activeTake = () => (deck === "best" && best ? best : cur);

  const ensureAudio = () => {
    if (ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    analyser = ctx.createAnalyser();
    analyser.fftSize = 256;
    data = new Uint8Array(analyser.frequencyBinCount);
    srcNode = ctx.createMediaElementSource(audio);
    srcNode.connect(analyser);
    analyser.connect(ctx.destination);
  };

  const playNote = (midi) => {
    if (!ctx || !Number.isFinite(midi)) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.value = 440 * Math.pow(2, (midi - 69) / 12);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.18, now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0008, now + 0.35);
    osc.connect(g);
    g.connect(analyser || ctx.destination);
    osc.start(now);
    osc.stop(now + 0.38);
  };

  let until = Infinity;
  const pause = () => {
    until = Infinity;
    audio.onloadedmetadata = null;
    audio.pause();
    wrap.classList.remove("play");
    if (playBtn) playBtn.textContent = tr("Oynat", "Play");
    cancelAnimationFrame(raf);
    if (vuNeedle) vuNeedle.style.transform = "rotate(-45deg)";
  };

  const tick = () => {
    cancelAnimationFrame(raf);
    const t = activeTake();
    const ct = audio.currentTime || 0;
    if (ct >= until) {
      pause();
      return;
    }
    if (seekEl && t) seekEl.value = String(ct);
    if (timeEl && t)
      timeEl.textContent = `${fmt(ct)} / ${fmt(t.duration || audio.duration || 0)}`;
    if (analyser && data && vuNeedle) {
      analyser.getByteTimeDomainData(data);
      let sum = 0;
      for (let i = 0; i < data.length; i++) {
        const v = (data[i] - 128) / 128;
        sum += v * v;
      }
      const deg = -45 + Math.min(1, Math.sqrt(sum / data.length) * 3.5) * 90;
      vuNeedle.style.transform = `rotate(${deg.toFixed(1)}deg)`;
    }
    if (t && Array.isArray(t.rows) && t.rows.length) {
      let idx = -1;
      for (let i = 0; i < t.rows.length; i++) {
        if (t.rows[i].time <= ct + 0.04) idx = i;
        else break;
      }
      if (idx !== lastIdx) {
        if (colEls[lastIdx]) colEls[lastIdx].classList.remove("act");
        if (colEls[idx]) {
          colEls[idx].classList.add("act");
          colEls[idx].scrollIntoView({
            behavior: "smooth",
            inline: "center",
            block: "nearest",
          });
        }
        lastIdx = idx;
      }
      if (!audio.paused && mode === "B" && idx > synthIdx && idx >= 0) {
        const notes = t.rows[idx].notes || [];
        for (let i = 0; i < notes.length; i++) playNote(notes[i].midi);
        synthIdx = idx;
      }
    }
    if (!audio.paused) raf = requestAnimationFrame(tick);
  };

  const loadTake = (t, seekTo, autoPlay) => {
    pause();
    revoke();
    lastIdx = synthIdx = -1;
    if (!t?.blob) {
      audio.removeAttribute("src");
      audio.load();
      return;
    }
    objUrl = URL.createObjectURL(t.blob);
    audio.onloadedmetadata = null;
    audio.src = objUrl;
    audio.load();
    audio.playbackRate = rate;
    audio.muted = mode === "B";
    const apply = () => {
      audio.onloadedmetadata = null;
      if (seekEl && !t.duration && Number.isFinite(audio.duration))
        seekEl.max = String(audio.duration);
      if (Number.isFinite(seekTo))
        audio.currentTime = Math.min(
          seekTo,
          t.duration || audio.duration || seekTo,
        );
      if (autoPlay) {
        ensureAudio();
        if (ctx && ctx.state === "suspended") ctx.resume();
        audio
          .play()
          .then(() => {
            wrap.classList.add("play");
            if (playBtn) playBtn.textContent = tr("Duraklat", "Pause");
            tick();
          })
          .catch(() => {});
      }
    };
    if (audio.readyState >= 1) apply();
    else audio.onloadedmetadata = apply;
  };

  const render = () => {
    wrap.replaceChildren();
    delArmed = false;
    if (!takes.length) {
      wrap.appendChild(
        el("div", "ac-meta", tr("Henüz kayıt yok.", "No recordings yet.")),
      );
      return;
    }
    lastIdx = -1;
    const t = activeTake();
    if (!t.rows?.length) mode = "A";
    const list = el("div", "ac-list");
    for (const item of takes) {
      const lbl = `${item.title || tr("Kayıt", "Take")} · ${item.bpm || 0}bpm · ${Math.round(item.mastery || 0)}%${item.draft ? tr(" · Kurtarılan", " · Recovered") : item.completed === false ? tr(" · Yarım", " · Partial") : ""}`;
      const b = el(
        "button",
        `ac-item${cur && item.id === cur.id ? " on" : ""}`,
        lbl,
      );
      b.onclick = () => select(item.id);
      list.appendChild(b);
    }
    wrap.appendChild(list);

    const decks = el("div", "ac-decks");
    const mkDeck = (key, title, tk) => {
      const d = el("button", `ac-deck${deck === key ? " on" : ""}`);
      d.append(
        el(
          "div",
          "ac-meta",
          `${title}: ${tk ? `${Math.round(tk.mastery || 0)}% · ${new Date(tk.at).toLocaleDateString()}` : tr("Yok", "None")}`,
        ),
      );
      const r = el("div", "ac-reels");
      r.append(el("div", "ac-reel"), el("div", "ac-reel"));
      d.appendChild(r);
      d.disabled = !tk;
      if (tk)
        d.onclick = () => {
          if (deck === key) return;
          const pos = audio.currentTime || 0,
            playing = !audio.paused;
          deck = key;
          render();
          loadTake(activeTake(), pos, playing);
        };
      return d;
    };
    const vu = el("div", "ac-vu");
    vuNeedle = el("div", "ac-vu-needle");
    vu.append(el("div", "ac-vu-scale"), vuNeedle, el("div", "ac-vu-lbl", "VU"));
    decks.append(
      mkDeck("last", tr("Seçili", "Selected"), cur),
      vu,
      mkDeck("best", tr("En İyi", "Best"), best),
    );
    wrap.appendChild(decks);

    const ctl = el("div", "ac-ctl");
    playBtn = el(
      "button",
      "ac-btn",
      audio.paused ? tr("Oynat", "Play") : tr("Duraklat", "Pause"),
    );
    playBtn.onclick = () => {
      if (!audio.paused) {
        pause();
        return;
      }
      ensureAudio();
      if (ctx && ctx.state === "suspended") ctx.resume();
      synthIdx = audio.ended || audio.currentTime < 0.05 ? -1 : lastIdx;
      audio
        .play()
        .then(() => {
          wrap.classList.add("play");
          playBtn.textContent = tr("Duraklat", "Pause");
          tick();
        })
        .catch(() => {});
    };
    const abBtn = el(
      "button",
      `ac-btn${mode === "B" ? " on" : ""}`,
      mode === "A"
        ? tr("A: Kayıt", "A: Recording")
        : tr("B: Referans", "B: Reference"),
    );
    abBtn.disabled = !t.rows?.length;
    abBtn.onclick = () => {
      mode = mode === "A" ? "B" : "A";
      audio.muted = mode === "B";
      synthIdx = lastIdx;
      abBtn.className = `ac-btn${mode === "B" ? " on" : ""}`;
      abBtn.textContent =
        mode === "A"
          ? tr("A: Kayıt", "A: Recording")
          : tr("B: Referans", "B: Reference");
    };
    ctl.append(playBtn, abBtn);
    for (const sp of [0.5, 0.75, 1]) {
      const sb = el("button", `ac-btn${rate === sp ? " on" : ""}`, `${sp}x`);
      sb.onclick = () => {
        rate = sp;
        audio.playbackRate = sp;
        render();
      };
      ctl.appendChild(sb);
    }
    seekEl = el("input", "ac-seek");
    seekEl.setAttribute("aria-label", tr("Kayıt konumu", "Recording position"));
    seekEl.type = "range";
    seekEl.min = "0";
    seekEl.step = "0.05";
    seekEl.max = String(t.duration || 1);
    seekEl.value = String(audio.currentTime || 0);
    seekEl.oninput = () => {
      audio.currentTime = Number(seekEl.value);
      synthIdx = -1;
      tick();
    };
    timeEl = el(
      "span",
      "ac-meta",
      `${fmt(audio.currentTime)} / ${fmt(t.duration || 0)}`,
    );
    ctl.append(seekEl, timeEl);
    wrap.appendChild(ctl);

    const tab = el("div", "ac-tab");
    colEls = [];
    errRow = (t.rows || []).find(isErr) || (t.rows || [])[0] || null;
    for (const row of t.rows || []) {
      const col = el("button", `ac-col${isErr(row) ? " err" : ""}`);
      col.title = row.status;
      col.appendChild(el("div", "ac-col-m", `M${row.measure ?? "-"}`));
      const map = new Map((row.notes || []).map((n) => [n.string, n.fret]));
      for (let s = 1; s <= 6; s++)
        col.appendChild(el("div", "", map.has(s) ? String(map.get(s)) : "-"));
      col.onclick = () => {
        audio.currentTime = row.time || 0;
        synthIdx = -1;
        errRow = row;
        tick();
      };
      colEls.push(col);
      tab.appendChild(col);
    }
    wrap.appendChild(tab);

    const bar = el("div", "ac-row");
    pracBtn = el(
      "button",
      "ac-btn",
      tr("Hatalı Bölümü Çalış", "Practice Section"),
    );
    pracBtn.disabled = !t.clip || !t.rows?.some((r) => r.notes?.length);
    pracBtn.onclick = () => {
      if (typeof practice === "function") practice(t, errRow);
    };
    const dlBtn = el("button", "ac-btn", tr("WAV İndir", "Download WAV"));
    dlBtn.onclick = async () => {
      try {
        const res = await wav(t.blob);
        const u = URL.createObjectURL(
          res instanceof Blob ? res : new Blob([res], { type: "audio/wav" }),
        );
        const a = el("a");
        a.href = u;
        a.download = `${(t.title || "take").replace(/[^\w-]+/g, "_")}.wav`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(u), 2000);
      } catch {
        dlBtn.textContent = tr("WAV oluşturulamadı", "WAV export failed");
      }
    };
    const delBtn = el("button", "ac-btn", tr("Sil", "Delete"));
    delBtn.onclick = async () => {
      if (!delArmed) {
        delArmed = true;
        delBtn.className = "ac-btn warn";
        delBtn.textContent = tr("Silmeyi Onayla", "Confirm Delete");
        return;
      }
      try {
        if (t === memory) memory = null;
        else await deleteTake(t.id);
        await refresh();
      } catch {
        wrap.appendChild(
          el("div", "ac-msg", tr("Silme başarısız.", "Delete failed.")),
        );
      }
    };
    bar.append(pracBtn, dlBtn, delBtn);
    wrap.appendChild(bar);
    if (t.clip && t.rows?.length && !t.draft) {
      const inspector = el("div", "perf-inspector");
      wrap.append(inspector);
      inspect(inspector, t, takes, tr, (time) => {
        if (mode === "B") {
          mode = "A";
          render();
        }
        loadTake(t, Math.max(0, time - 0.3), true);
        until = time + 0.85;
      });
    }
  };

  const select = (id) => {
    cur = takes.find((x) => x.id === id) || takes[0] || null;
    const same =
      cur?.clip && cur?.rows?.length && !cur.draft
        ? takes.filter(
            (x) =>
              x.title === cur.title &&
              x.bpm === cur.bpm &&
              !x.draft &&
              x.completed !== false &&
              x.rows?.length &&
              x.signature === cur.signature,
          )
        : [];
    best = same.sort((a, b) => (b.mastery || 0) - (a.mastery || 0))[0] || null;
    deck = "last";
    render();
    loadTake(cur, 0, false);
  };

  audio.addEventListener("error", () => {
    pause();
    if (objUrl)
      wrap.append(
        el(
          "div",
          "ac-msg",
          tr("Bu kayıt çözülemedi.", "Cannot decode recording."),
        ),
      );
  });
  audio.addEventListener("play", () =>
    window.dispatchEvent(new Event("review-start")),
  );
  audio.addEventListener("ended", pause);
  window.addEventListener("academy-stop", pause);
  window.addEventListener("pagehide", (e) => {
    pause();
    if (!e.persisted) revoke();
  });

  let memory;
  async function refresh(id, temp = memory) {
    pause();
    try {
      memory = temp;
      takes = (
        (await listTakes().catch((e) => {
          if (!temp) throw e;
          return [];
        })) || []
      )
        .slice()
        .sort((a, b) => (b.at || 0) - (a.at || 0));
      if (memory) takes = [memory, ...takes.filter((t) => t.id !== memory.id)];
      onTakes?.(takes);
      select(id ?? (cur && cur.id));
    } catch {
      revoke();
      wrap.replaceChildren(
        el(
          "div",
          "ac-msg",
          tr(
            "Kayıt deposuna (IndexedDB) erişilemiyor.",
            "Recording storage (IndexedDB) is unavailable.",
          ),
        ),
      );
      return false;
    }
  }
  return refresh;
}
