export function band(root, tr = (t) => t) {
  if (!root) return { sync() {}, stop() {}, unlock() {}, counts: false };
  if (typeof root._bandCleanup === "function") root._bandCleanup();
  const s = {
    trackBpm: 120,
    offset: 0,
    style: "rock",
    click: true,
    counts: true,
    vTrack: 0.8,
    vDrums: 0.7,
    vBass: 0.65,
    vClick: 0.5,
  };
  const STYLES = {
    rock: {
      k: [0, 8, 10],
      sn: [4, 12],
      hh: [0, 2, 4, 6, 8, 10, 12, 14],
      b: [0, 0, 2, 0, 4, 5, 8, 0, 10, 7, 12, 5, 14, 3],
    },
    pop: {
      k: [0, 6, 8, 14],
      sn: [4, 12],
      hh: [0, 2, 4, 6, 8, 10, 12, 14],
      b: [0, 0, 6, 0, 8, 7, 12, 5, 14, 7],
    },
    funk: {
      k: [0, 7, 10],
      sn: [4, 12, 15],
      hh: [0, 1, 2, 3, 4, 6, 8, 9, 10, 12, 14],
      b: [0, 0, 3, 0, 6, 3, 8, 5, 10, 7, 14, 10],
    },
    blues: {
      k: [0, 6, 12],
      sn: [4, 12],
      hh: [0, 3, 4, 7, 8, 11, 12, 15],
      b: [0, 0, 4, 4, 8, 7, 12, 9],
    },
    off: { k: [], sn: [], hh: [], b: [] },
  };
  let ctx = null,
    noiseBuf = null,
    url = null,
    lastStep = null,
    dead = false;
  const audio = new Audio();
  audio.preload = "auto";
  audio.preservesPitch =
    audio.mozPreservesPitch =
    audio.webkitPreservesPitch =
      true;

  const unlock = () => {
    if (dead) return null;
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      const buf = ctx.createBuffer(1, ctx.sampleRate * 0.25, ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      noiseBuf = buf;
    }
    if (ctx.state === "suspended") ctx.resume().catch(() => {});
    return ctx;
  };

  const playClick = (accent, countIn) => {
    const c = unlock();
    if (!c || s.vClick <= 0.001) return;
    const t = c.currentTime,
      o = c.createOscillator(),
      g = c.createGain();
    o.type = countIn ? "triangle" : "sine";
    o.frequency.setValueAtTime(
      countIn ? (accent ? 1480 : 1040) : accent ? 1200 : 880,
      t,
    );
    g.gain.setValueAtTime(0.001, t);
    g.gain.exponentialRampToValueAtTime(0.35 * s.vClick, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.045);
    o.connect(g).connect(c.destination);
    o.start(t);
    o.stop(t + 0.05);
  };

  const playKick = () => {
    const c = unlock();
    if (!c || s.vDrums <= 0.001) return;
    const t = c.currentTime,
      o = c.createOscillator(),
      g = c.createGain();
    o.type = "sine";
    o.frequency.setValueAtTime(145, t);
    o.frequency.exponentialRampToValueAtTime(42, t + 0.11);
    g.gain.setValueAtTime(0.65 * s.vDrums, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
    o.connect(g).connect(c.destination);
    o.start(t);
    o.stop(t + 0.17);
  };

  const playNoise = (freq, type, dur, amp) => {
    const c = unlock();
    if (!c || !noiseBuf || s.vDrums <= 0.001) return;
    const t = c.currentTime,
      src = c.createBufferSource(),
      f = c.createBiquadFilter(),
      g = c.createGain();
    src.buffer = noiseBuf;
    f.type = type;
    f.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(amp * s.vDrums, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(f).connect(g).connect(c.destination);
    src.start(t);
    src.stop(t + dur + 0.01);
  };

  const playBass = (semi, dur) => {
    const c = unlock();
    if (!c || s.vBass <= 0.001) return;
    const t = c.currentTime,
      o = c.createOscillator(),
      f = c.createBiquadFilter(),
      g = c.createGain();
    o.type = "sawtooth";
    o.frequency.setValueAtTime(55 * Math.pow(2, semi / 12), t);
    f.type = "lowpass";
    f.frequency.setValueAtTime(420, t);
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.32 * s.vBass, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(f).connect(g).connect(c.destination);
    o.start(t);
    o.stop(t + dur + 0.02);
  };

  const el = (tag, css, props = {}) => {
    const n = document.createElement(tag);
    if (css) n.style.cssText = css;
    Object.assign(n, props);
    return n;
  };

  const wrap = el(
    "div",
    "display:flex;flex-wrap:wrap;gap:8px;align-items:center;padding:8px 10px;border-radius:8px;background:#13201d;color:#ffe4b9;font:12px/1.3 system-ui,sans-serif;border:1px solid rgba(255,255,255,.12)",
  );
  const rowCss = "display:inline-flex;align-items:center;gap:5px";
  const inCss =
    "background:#11201d;color:#ffe4b9;border:1px solid #686554;border-radius:5px;padding:3px 6px;font:inherit";

  const fileIn = el("input", "display:none", {
    type: "file",
    accept: "audio/*",
  });
  const upBtn = el("button", inCss + ";cursor:pointer", {
    type: "button",
    textContent: tr("Altyapı Yükle", "Upload Track"),
  });
  const clrBtn = el("button", inCss + ";cursor:pointer;display:none", {
    type: "button",
    textContent: "×",
    title: tr("Kaldır", "Clear"),
  });
  upBtn.onclick = () => {
    unlock();
    fileIn.click();
  };
  fileIn.onchange = () => {
    const f = fileIn.files && fileIn.files[0];
    if (!f) return;
    if (url) URL.revokeObjectURL(url);
    url = URL.createObjectURL(f);
    audio.src = url;
    audio.volume = s.vTrack;
    upBtn.textContent = f.name.slice(0, 18);
    clrBtn.style.display = "";
  };
  clrBtn.onclick = () => {
    audio.pause();
    audio.removeAttribute("src");
    audio.load();
    if (url) {
      URL.revokeObjectURL(url);
      url = null;
    }
    fileIn.value = "";
    upBtn.textContent = tr("Altyapı Yükle", "Upload Track");
    clrBtn.style.display = "none";
  };

  const num = (lbl, val, step, min, max, cb) => {
    const l = el("label", rowCss);
    l.append(el("span", "opacity:.8", { textContent: lbl }));
    const i = el("input", inCss + ";width:56px", {
      type: "number",
      value: String(val),
      step: String(step),
      min: String(min),
      max: String(max),
    });
    i.oninput = () => cb(Number(i.value));
    l.append(i);
    return l;
  };
  const chk = (lbl, val, cb) => {
    const l = el("label", rowCss + ";cursor:pointer");
    const i = el("input", "", { type: "checkbox", checked: val });
    i.onchange = () => {
      unlock();
      cb(i.checked);
    };
    l.append(i, el("span", "", { textContent: lbl }));
    return l;
  };
  const vol = (lbl, val, cb) => {
    const l = el("label", rowCss);
    l.append(el("span", "opacity:.8", { textContent: lbl }));
    const i = el("input", "width:58px;accent-color:#fabe67", {
      type: "range",
      min: "0",
      max: "1",
      step: "0.01",
      value: String(val),
    });
    i.oninput = () => {
      unlock();
      cb(Number(i.value));
    };
    l.append(i);
    return l;
  };

  const stySel = el("select", inCss);
  [
    ["rock", "Rock"],
    ["pop", "Pop"],
    ["funk", "Funk"],
    ["blues", "Blues"],
    ["off", tr("Kapalı", "Off")],
  ].forEach(([v, t]) =>
    stySel.append(el("option", "", { value: v, textContent: t })),
  );
  stySel.onchange = () => {
    unlock();
    s.style = stySel.value;
  };

  wrap.append(
    fileIn,
    upBtn,
    clrBtn,
    num(tr("Parça BPM", "Track BPM"), s.trackBpm, 1, 30, 300, (v) => {
      if (v >= 30 && v <= 300) s.trackBpm = v;
    }),
    num(tr("Kayma (sn)", "Offset (s)"), s.offset, 0.05, -60, 60, (v) => {
      if (Number.isFinite(v)) s.offset = v;
    }),
    el("label", rowCss, { textContent: tr("Ritim", "Style") + " " }),
    stySel,
    chk(tr("Tık", "Click"), s.click, (v) => {
      s.click = v;
    }),
    chk(tr("Sayım", "Count-in"), s.counts, (v) => {
      s.counts = v;
    }),
    vol(tr("Parça", "Track"), s.vTrack, (v) => {
      s.vTrack = v;
      audio.volume = v;
    }),
    vol(tr("Davul", "Drums"), s.vDrums, (v) => {
      s.vDrums = v;
    }),
    vol(tr("Bas", "Bass"), s.vBass, (v) => {
      s.vBass = v;
    }),
    vol(tr("Metronom", "Click"), s.vClick, (v) => {
      s.vClick = v;
    }),
  );
  stySel.setAttribute("aria-label", tr("Ritim", "Style"));
  audio.onerror = () => {
    if (url) upBtn.textContent = tr("Dosya okunamadı", "Cannot play file");
  };
  root.replaceChildren(wrap);

  const stop = () => {
    if (!audio.paused) audio.pause();
    lastStep = null;
  };
  const sync = (seconds, bpm, playing) => {
    if (dead || !playing) {
      stop();
      return;
    }
    const b = Math.max(20, Math.min(320, Number(bpm) || 120));
    if (seconds < 0) audio.pause();
    else if (url && !audio.error) {
      const rate = Math.max(0.25, Math.min(4, b / s.trackBpm));
      const target = seconds * rate + s.offset;
      if (Math.abs(audio.playbackRate - rate) > 0.005)
        audio.playbackRate = rate;
      audio.volume = s.vTrack;
      if (target < 0 || (audio.duration && target >= audio.duration)) {
        if (!audio.paused) audio.pause();
      } else {
        if (Math.abs(audio.currentTime - target) > 0.12)
          audio.currentTime = target;
        if (audio.paused) audio.play().catch(() => {});
      }
    }
    const step = Math.floor(seconds * (b / 60) * 4);
    if (lastStep === null || step < lastStep || step - lastStep > 4)
      lastStep = step - 1;
    const pat = STYLES[s.style] || STYLES.off,
      dur = 15 / b;
    for (let st = lastStep + 1; st <= step; st++) {
      if (st < 0) {
        if (s.counts && st % 4 === 0) playClick(st % 16 === 0, true);
      } else {
        const p = st % 16;
        if (s.click && p % 4 === 0) playClick(p === 0, false);
        if (pat.k.includes(p)) playKick();
        if (pat.sn.includes(p)) playNoise(1400, "bandpass", 0.12, 0.45);
        if (pat.hh.includes(p)) playNoise(7500, "highpass", 0.045, 0.22);
        const bi = pat.b.findIndex((v, i) => i % 2 === 0 && v === p);
        if (bi !== -1 && bi % 2 === 0)
          playBass(pat.b[bi + 1], Math.min(0.45, dur * 1.8));
      }
    }
    lastStep = step;
  };

  const onHide = (e) => (e.persisted ? stop() : cleanup());
  const cleanup = () => {
    dead = true;
    stop();
    if (url) {
      URL.revokeObjectURL(url);
      url = null;
    }
    audio.removeAttribute("src");
    if (ctx && ctx.state !== "closed") ctx.close().catch(() => {});
    window.removeEventListener("pagehide", onHide);
  };
  window.addEventListener("pagehide", onHide);
  root._bandCleanup = cleanup;
  return {
    sync,
    stop,
    unlock,
    get counts() {
      return s.counts;
    },
  };
}
