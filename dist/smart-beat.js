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

const STORAGE_KEY = "ritim_izi_rhythm_lab_v1";
const TIMBRES = ["wood", "rim", "tick"];
const KIND_ORDER = { strong: 0, normal: 1, sub: 2, poly: 3 };
const DEFAULTS = {
  bpm: 100,
  beats: 4,
  division: 1,
  swing: 50,
  poly: 0,
  accents: [2, 1, 1, 1],
  timbre: "wood",
  rampStep: 0,
  rampBars: 4,
  silentEvery: 0,
};

function clampInt(v, min, max, fallback) {
  const n = Number(v);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, Math.round(n)));
}

function clampNum(v, min, max, fallback) {
  const n = Number(v);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

function roundAt(v) {
  return Math.round(v * 1e6) / 1e6;
}

function normalizeAccents(accents, beats) {
  const out = new Array(beats);
  const hasArr = Array.isArray(accents);
  for (let i = 0; i < beats; i++) {
    const def = i === 0 ? 2 : 1;
    if (
      hasArr &&
      i < accents.length &&
      accents[i] !== null &&
      accents[i] !== undefined &&
      accents[i] !== ""
    ) {
      out[i] = clampInt(accents[i], 0, 2, def);
    } else {
      out[i] = def;
    }
  }
  return out;
}

function sanitizeState(raw) {
  const src = raw && typeof raw === "object" ? raw : {};
  const beats = clampInt(src.beats, 2, 12, DEFAULTS.beats);
  return {
    bpm: clampInt(src.bpm, 30, 240, DEFAULTS.bpm),
    beats,
    division: clampInt(src.division, 1, 4, DEFAULTS.division),
    swing: clampNum(src.swing, 50, 75, DEFAULTS.swing),
    poly: clampInt(src.poly, 0, 9, DEFAULTS.poly),
    accents: normalizeAccents(src.accents, beats),
    timbre: TIMBRES.includes(src.timbre) ? src.timbre : DEFAULTS.timbre,
    rampStep: clampInt(src.rampStep, 0, 30, DEFAULTS.rampStep),
    rampBars: clampInt(src.rampBars, 1, 16, DEFAULTS.rampBars),
    silentEvery: clampInt(src.silentEvery, 0, 16, DEFAULTS.silentEvery),
  };
}

export function beatPattern(cfg = {}) {
  const src = cfg && typeof cfg === "object" ? cfg : {};
  const beats = clampInt(src.beats, 2, 12, 4);
  const division = clampInt(src.division, 1, 4, 1);
  const swing = clampNum(src.swing, 50, 75, 50);
  const poly = clampInt(src.poly, 0, 9, 0);
  const accents = normalizeAccents(src.accents, beats);
  const evenDiv = division % 2 === 0;
  const pairDur = evenDiv ? 2 / division : 0;
  const swingRatio = swing / 100;
  const events = [];

  for (let b = 0; b < beats; b++) {
    const acc = accents[b];
    if (acc === 2) events.push({ at: roundAt(b), kind: "strong" });
    else if (acc === 1) events.push({ at: roundAt(b), kind: "normal" });

    for (let s = 1; s < division; s++) {
      let offset;
      if (evenDiv) {
        const pair = Math.floor(s / 2);
        offset = s % 2 === 1 ? (pair + swingRatio) * pairDur : pair * pairDur;
      } else {
        offset = s / division;
      }
      events.push({ at: roundAt(b + offset), kind: "sub" });
    }
  }

  for (let p = 0; p < poly; p++) {
    events.push({ at: roundAt((p * beats) / poly), kind: "poly" });
  }

  events.sort(
    (a, b) =>
      a.at - b.at || (KIND_ORDER[a.kind] ?? 9) - (KIND_ORDER[b.kind] ?? 9),
  );
  return events;
}

function setStyles(node, styles) {
  Object.assign(node.style, styles);
  return node;
}

function makeNoiseBuffer(ctx) {
  const len = Math.max(1, Math.floor(ctx.sampleRate * 0.04));
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const ch = buf.getChannelData(0);
  for (let i = 0; i < len; i++) {
    ch[i] = (Math.random() * 2 - 1) * (1 - i / len);
  }
  return buf;
}

function scheduleClick(ctx, bus, noiseBuf, time, kind, timbre) {
  const t = Math.max(time, ctx.currentTime + 0.002);
  const gainMap = { strong: 0.46, normal: 0.31, sub: 0.16, poly: 0.27 };
  const peak = gainMap[kind] || 0.24;

  if (timbre === "rim") {
    const freqs = { strong: 2450, normal: 1780, sub: 3150, poly: 1240 };
    const f = freqs[kind] || 1780;
    const dur = kind === "sub" ? 0.02 : 0.032;

    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.setValueAtTime(f, t);
    bp.Q.setValueAtTime(3.6, t);
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.0001, t);
    ng.gain.linearRampToValueAtTime(peak * 0.9, t + 0.0015);
    ng.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(bp);
    bp.connect(ng);
    ng.connect(bus);
    src.start(t);
    src.stop(t + dur + 0.005);

    const osc = ctx.createOscillator();
    osc.type = "sine";
    osc.frequency.setValueAtTime(f * 0.46, t);
    osc.frequency.exponentialRampToValueAtTime(
      Math.max(120, f * 0.28),
      t + 0.018,
    );
    const og = ctx.createGain();
    og.gain.setValueAtTime(0.0001, t);
    og.gain.linearRampToValueAtTime(peak * 0.55, t + 0.0015);
    og.gain.exponentialRampToValueAtTime(0.0001, t + 0.022);
    osc.connect(og);
    og.connect(bus);
    osc.start(t);
    osc.stop(t + 0.028);
    return;
  }

  if (timbre === "tick") {
    const freqs = { strong: 1760, normal: 1175, sub: 2350, poly: 880 };
    const f = freqs[kind] || 1175;
    const dur = kind === "sub" ? 0.016 : 0.024;
    const osc = ctx.createOscillator();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(f, t);
    const hp = ctx.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.setValueAtTime(500, t);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + 0.001);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(hp);
    hp.connect(g);
    g.connect(bus);
    osc.start(t);
    osc.stop(t + dur + 0.005);
    return;
  }

  const freqs = { strong: 1160, normal: 820, sub: 1460, poly: 610 };
  const f = freqs[kind] || 820;
  const dur = kind === "sub" ? 0.026 : 0.044;
  const osc = ctx.createOscillator();
  osc.type = "sine";
  osc.frequency.setValueAtTime(f, t);
  osc.frequency.exponentialRampToValueAtTime(Math.max(120, f * 0.72), t + 0.02);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(peak, t + 0.002);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g);
  g.connect(bus);
  osc.start(t);
  osc.stop(t + dur + 0.006);
}

export function mount(root, options = {}) {
  if (!root || typeof document === "undefined") return () => {};
  const opts = options && typeof options === "object" ? options : {};
  const onWin = typeof opts.win === "function" ? opts.win : null;

  let stored = null;
  try {
    stored = read(STORAGE_KEY, null);
  } catch {}
  let state = sanitizeState(stored);

  let disposed = false;
  let running = false;
  let ctx = null;
  let noiseBuf = null;
  let runBus = null;
  let timerId = 0;
  let rafId = 0;

  let pattern = [];
  let barIndex = 0;
  let barStartTime = 0;
  let eventIdx = 0;
  let liveBpm = state.bpm;
  let isSilentBar = false;
  let pendingBars = [];
  let visualCues = [];
  let activeBeat = -1;
  let activeKind = "";
  let pulseUntil = 0;
  let taps = [];

  const lockables = [];
  const accentBtns = [];
  const lampEls = [];

  const clearNode = (n) => {
    while (n.firstChild) n.removeChild(n.firstChild);
  };

  const persist = () => {
    try {
      save(STORAGE_KEY, state);
    } catch {}
  };

  const getNowMs = () =>
    typeof performance !== "undefined" ? performance.now() : Date.now();

  const accentLabel = (lvl) => {
    if (lvl === 2) return tr("Güçlü", "Strong");
    if (lvl === 1) return tr("Normal", "Normal");
    return tr("Sessiz", "Silent");
  };

  const accentSymbol = (lvl) => (lvl === 2 ? "●" : lvl === 1 ? "◐" : "○");

  const wrap = setStyles(el("div", "", "sp-scroll"), {
    display: "flex",
    flexDirection: "column",
    gap: "10px",
    width: "100%",
    maxWidth: "100%",
    minWidth: "0",
    boxSizing: "border-box",
    color: "var(--ink)",
  });

  // Top panel: display, lamps, transport
  const headCard = setStyles(el("section", "", "sp-card"), {
    display: "flex",
    flexDirection: "column",
    gap: "10px",
    padding: "10px",
    minWidth: "0",
    boxSizing: "border-box",
  });

  const titleRow = setStyles(el("div", "", "sx-row"), {
    justifyContent: "space-between",
    alignItems: "center",
    gap: "8px",
  });
  const titleEl = setStyles(
    el("h2", tr("Ritim Laboratuvarı", "Rhythm Lab"), "sp-title"),
    {
      margin: "0",
      fontSize: "1.05rem",
      lineHeight: "1.2",
    },
  );
  const stateBadge = setStyles(el("span", tr("Hazır", "Ready")), {
    padding: "2px 8px",
    borderRadius: "999px",
    fontSize: "0.75rem",
    fontWeight: "700",
    background: "var(--board)",
    color: "var(--signal)",
    border: "1px solid var(--shell)",
  });
  titleRow.append(titleEl, stateBadge);

  const readoutRow = setStyles(el("div", "", "sx-row"), {
    justifyContent: "space-between",
    alignItems: "center",
    gap: "8px",
    padding: "8px 10px",
    borderRadius: "8px",
    background: "var(--board)",
    border: "1px solid var(--shell)",
  });
  const tempoReadout = setStyles(el("div", "", "sp-title"), {
    fontSize: "1.25rem",
    fontWeight: "700",
    color: "var(--signal)",
  });
  const barReadout = setStyles(el("div", ""), {
    fontSize: "0.9rem",
    fontWeight: "600",
    color: "var(--signal)",
  });
  const auxWrap = setStyles(el("div", ""), {
    display: "flex",
    alignItems: "center",
    gap: "6px",
    fontSize: "0.75rem",
  });
  const auxDot = setStyles(el("span", ""), {
    display: "inline-block",
    width: "10px",
    height: "10px",
    borderRadius: "50%",
    background: "var(--shell)",
    transition: "background 60ms linear, transform 60ms linear",
  });
  auxDot.setAttribute("aria-hidden", "true");
  const auxText = el("span", tr("Alt / Poli", "Sub / Poly"));
  auxWrap.append(auxDot, auxText);
  readoutRow.append(tempoReadout, barReadout, auxWrap);

  const lampRow = setStyles(el("div", "", "sx-row"), {
    gap: "6px",
    alignItems: "center",
    justifyContent: "flex-start",
  });
  lampRow.setAttribute("aria-hidden", "true");

  const transportRow = setStyles(el("div", "", "sx-row"), {
    gap: "8px",
    alignItems: "center",
  });

  const startBtn = button(tr("Başlat", "Start"), () => {
    if (running) stop();
    else start();
  });
  setStyles(startBtn, {
    flex: "1 1 110px",
    minHeight: "36px",
    fontWeight: "700",
  });
  startBtn.setAttribute("aria-pressed", "false");

  const tapBtn = button(tr("Tempo Vur", "Tap Tempo"), () => {
    if (running || disposed) return;
    const now = getNowMs();
    if (taps.length && now - taps[taps.length - 1] > 2400) taps = [];
    taps.push(now);
    if (taps.length > 6) taps.shift();
    if (taps.length >= 2) {
      const avg = (taps[taps.length - 1] - taps[0]) / (taps.length - 1);
      if (avg > 0) {
        const nextBpm = clampInt(Math.round(60000 / avg), 30, 240, state.bpm);
        state.bpm = nextBpm;
        liveBpm = nextBpm;
        bpmInput.value = String(nextBpm);
        persist();
        renderReadout(1, false);
        announce(
          tr(
            "Tempo ayarlandı: " + nextBpm + " BPM",
            "Tempo set: " + nextBpm + " BPM",
          ),
        );
      }
    } else {
      announce(tr("Tempo için tekrar vurun", "Tap again for tempo"));
    }
  });
  setStyles(tapBtn, { flex: "1 1 95px", minHeight: "36px" });

  const resetBtn = button(tr("Sıfırla", "Reset"), () => {
    if (running || disposed) return;
    taps = [];
    state = sanitizeState(DEFAULTS);
    liveBpm = state.bpm;
    syncInputsFromState();
    rebuildBeatsUI();
    persist();
    renderReadout(1, false);
    announce(tr("Varsayılan ayarlar yüklendi", "Defaults restored"));
  });
  setStyles(resetBtn, { flex: "0 1 auto", minHeight: "36px" });

  lockables.push(tapBtn, resetBtn);
  transportRow.append(startBtn, tapBtn, resetBtn);
  headCard.append(titleRow, readoutRow, lampRow, transportRow);

  // Accent editor card
  const accentCard = setStyles(el("section", "", "sp-card"), {
    display: "flex",
    flexDirection: "column",
    gap: "8px",
    padding: "10px",
    minWidth: "0",
    boxSizing: "border-box",
  });
  const accentTitle = setStyles(
    el(
      "div",
      tr(
        "Vurgu Düzeni (Sessiz ○ / Normal ◐ / Güçlü ●)",
        "Accents (Silent ○ / Normal ◐ / Strong ●)",
      ),
    ),
    { fontSize: "0.82rem", fontWeight: "600" },
  );
  const accentRow = setStyles(el("div", "", "sx-row"), { gap: "6px" });
  accentCard.append(accentTitle, accentRow);

  // Settings grid
  const grid = setStyles(el("div", "", "sx-grid"), {
    gap: "10px",
    minWidth: "0",
  });

  const makeFieldCard = (heading) => {
    const c = setStyles(el("section", "", "sp-card"), {
      display: "flex",
      flexDirection: "column",
      gap: "8px",
      padding: "10px",
      minWidth: "0",
      boxSizing: "border-box",
    });
    c.append(
      setStyles(el("div", heading), {
        fontSize: "0.82rem",
        fontWeight: "700",
        opacity: "0.9",
      }),
    );
    return c;
  };

  const styleControl = (ctrl) =>
    setStyles(ctrl, {
      width: "100%",
      maxWidth: "100%",
      minWidth: "0",
      boxSizing: "border-box",
    });

  const styleField = (f) =>
    setStyles(f, {
      display: "flex",
      flexDirection: "column",
      gap: "4px",
      flex: "1 1 115px",
      minWidth: "0",
      fontSize: "0.8rem",
    });

  // Card 1: Tempo, Beats, Subdivision, Timbre
  const meterCard = makeFieldCard(tr("Ölçü ve Ses", "Meter & Sound"));
  const meterRow = setStyles(el("div", "", "sx-row"), { gap: "8px" });

  const bpmInput = styleControl(number(state.bpm, 30, 240, 1));
  const beatsInput = styleControl(number(state.beats, 2, 12, 1));
  const divSelect = styleControl(
    select(
      [
        ["1", tr("1 (Dörtlük)", "1 (Quarter)")],
        ["2", tr("2 (Sekizlik)", "2 (Eighth)")],
        ["3", tr("3 (Üçleme)", "3 (Triplet)")],
        ["4", tr("4 (Onaltılık)", "4 (Sixteenth)")],
      ],
      String(state.division),
    ),
  );
  const timbreSelect = styleControl(
    select(
      [
        ["wood", tr("Tahta", "Woodblock")],
        ["rim", tr("Kasnak", "Rim Click")],
        ["tick", tr("Dijital", "Digital Tick")],
      ],
      state.timbre,
    ),
  );

  meterRow.append(
    styleField(field(tr("Tempo (30-240)", "Tempo (30-240)"), bpmInput)),
    styleField(field(tr("Vuruş (2-12)", "Beats (2-12)"), beatsInput)),
    styleField(field(tr("Alt Bölüm", "Subdivision"), divSelect)),
    styleField(field(tr("Tını", "Timbre"), timbreSelect)),
  );
  meterCard.append(meterRow);

  // Card 2: Swing & Polyrhythm
  const grooveCard = makeFieldCard(
    tr("Swing ve Poliritim", "Swing & Polyrhythm"),
  );
  const grooveRow = setStyles(el("div", "", "sx-row"), { gap: "8px" });

  const swingInput = styleControl(number(state.swing, 50, 75, 1));
  const polyPairs = [["0", tr("Kapalı (0)", "Off (0)")]];
  for (let i = 1; i <= 9; i++) polyPairs.push([String(i), String(i)]);
  const polySelect = styleControl(select(polyPairs, String(state.poly)));

  grooveRow.append(
    styleField(field(tr("Swing % (50-75)", "Swing % (50-75)"), swingInput)),
    styleField(field(tr("Poliritim (0-9)", "Polyrhythm (0-9)"), polySelect)),
  );
  const swingHint = setStyles(
    el(
      "div",
      tr(
        "Swing çift alt bölümlerde (2 ve 4) uygulanır.",
        "Swing applies to even subdivisions (2 and 4).",
      ),
    ),
    { fontSize: "0.73rem", opacity: "0.8" },
  );
  const shuffle = button("Shuffle · 67%", () => {
    divSelect.value = "2";
    swingInput.value = "67";
    commitInputs();
  });
  lockables.push(shuffle);
  grooveCard.append(grooveRow, swingHint, shuffle);

  // Card 3: Ramp & Silent bar
  const pracCard = makeFieldCard(
    tr("Çalışma Otomasyonu", "Practice Automation"),
  );
  const pracRow = setStyles(el("div", "", "sx-row"), { gap: "8px" });

  const rampStepInput = styleControl(number(state.rampStep, 0, 30, 1));
  const rampBarsInput = styleControl(number(state.rampBars, 1, 16, 1));
  const silentInput = styleControl(number(state.silentEvery, 0, 16, 1));

  pracRow.append(
    styleField(field(tr("Hızlanma (+BPM)", "Ramp (+BPM)"), rampStepInput)),
    styleField(field(tr("Her N Ölçüde", "Every N Bars"), rampBarsInput)),
    styleField(field(tr("Sessiz Ölçü (N.)", "Silent Nth Bar"), silentInput)),
  );
  pracCard.append(pracRow);

  lockables.push(
    bpmInput,
    beatsInput,
    divSelect,
    timbreSelect,
    swingInput,
    polySelect,
    rampStepInput,
    rampBarsInput,
    silentInput,
  );
  grid.append(meterCard, grooveCard, pracCard);

  const statusLine = setStyles(el("div", ""), {
    fontSize: "0.78rem",
    minHeight: "1.2em",
    opacity: "0.85",
    padding: "0 2px",
  });
  statusLine.setAttribute("role", "status");
  statusLine.setAttribute("aria-live", "polite");

  wrap.append(headCard, accentCard, grid, statusLine);

  function announce(msg) {
    statusLine.textContent = msg;
  }

  function renderReadout(barNum, silent) {
    const shownBpm = running ? liveBpm : state.bpm;
    tempoReadout.textContent = shownBpm + " BPM";
    barReadout.textContent =
      tr("Ölçü ", "Bar ") +
      barNum +
      (silent ? " · " + tr("Sessiz", "Silent") : "");
    if (!running) {
      stateBadge.textContent = tr("Hazır", "Ready");
      stateBadge.style.background = "var(--board)";
      stateBadge.style.color = "var(--signal)";
    } else if (silent) {
      stateBadge.textContent = tr("Sessiz Ölçü", "Silent Bar");
      stateBadge.style.background = "var(--shell)";
      stateBadge.style.color = "var(--ink)";
    } else {
      stateBadge.textContent = tr("Çalıyor", "Running");
      stateBadge.style.background = "var(--signal)";
      stateBadge.style.color = "var(--board)";
    }
  }

  function updateLamps(beatIdx, kind, silent) {
    for (let i = 0; i < lampEls.length; i++) {
      const lamp = lampEls[i];
      const on = running && i === beatIdx;
      const acc = state.accents[i] ?? 1;
      lamp.className = on ? "sp-led" : "";
      let bg = "var(--board)";
      let fg = "var(--signal)";
      let border =
        acc === 2
          ? "var(--accent)"
          : acc === 1
            ? "var(--shell)"
            : "transparent";
      if (on) {
        bg = silent
          ? "var(--shell)"
          : kind === "strong" || acc === 2
            ? "var(--accent)"
            : "var(--signal)";
        fg = "var(--board)";
        border = bg;
      }
      setStyles(lamp, {
        background: bg,
        color: fg,
        borderColor: border,
        opacity: acc === 0 && !on ? "0.45" : "1",
      });
    }
  }

  function updateAccentBtnVisual(btn, idx) {
    const lvl = state.accents[idx];
    btn.textContent = idx + 1 + " " + accentSymbol(lvl);
    btn.setAttribute(
      "aria-label",
      tr("Vuruş ", "Beat ") + (idx + 1) + ": " + accentLabel(lvl),
    );
    setStyles(btn, {
      minWidth: "42px",
      minHeight: "34px",
      padding: "4px 6px",
      fontSize: "0.78rem",
      fontWeight: lvl === 2 ? "700" : "500",
      borderRadius: "6px",
      border: "1px solid " + (lvl === 2 ? "var(--accent)" : "var(--shell)"),
      background:
        lvl === 2
          ? "var(--accent)"
          : lvl === 1
            ? "var(--board)"
            : "transparent",
      color:
        lvl === 2 ? "var(--board)" : lvl === 1 ? "var(--signal)" : "var(--ink)",
      opacity: lvl === 0 ? "0.55" : "1",
    });
  }

  function rebuildBeatsUI() {
    clearNode(lampRow);
    clearNode(accentRow);
    lampEls.length = 0;
    accentBtns.length = 0;

    for (let i = 0; i < state.beats; i++) {
      const lamp = setStyles(el("div", String(i + 1)), {
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        minWidth: "28px",
        height: "28px",
        padding: "0 6px",
        borderRadius: "999px",
        fontSize: "0.78rem",
        fontWeight: "700",
        border: "2px solid var(--shell)",
        boxSizing: "border-box",
      });
      lampEls.push(lamp);
      lampRow.append(lamp);

      const idx = i;
      const b = button("", () => {
        if (running || disposed) return;
        state.accents[idx] = (state.accents[idx] + 1) % 3;
        updateAccentBtnVisual(b, idx);
        updateLamps(-1, "", false);
        persist();
      });
      updateAccentBtnVisual(b, idx);
      b.disabled = running;
      accentBtns.push(b);
      accentRow.append(b);
    }
    updateLamps(-1, "", false);
  }

  function syncInputsFromState() {
    bpmInput.value = String(state.bpm);
    beatsInput.value = String(state.beats);
    divSelect.value = String(state.division);
    timbreSelect.value = state.timbre;
    swingInput.value = String(state.swing);
    polySelect.value = String(state.poly);
    rampStepInput.value = String(state.rampStep);
    rampBarsInput.value = String(state.rampBars);
    silentInput.value = String(state.silentEvery);
  }

  function commitInputs() {
    if (running || disposed) return;
    const prevBeats = state.beats;
    state.bpm = clampInt(bpmInput.value, 30, 240, state.bpm);
    state.beats = clampInt(beatsInput.value, 2, 12, state.beats);
    state.division = clampInt(divSelect.value, 1, 4, state.division);
    state.timbre = TIMBRES.includes(timbreSelect.value)
      ? timbreSelect.value
      : state.timbre;
    state.swing = clampInt(swingInput.value, 50, 75, state.swing);
    state.poly = clampInt(polySelect.value, 0, 9, state.poly);
    state.rampStep = clampInt(rampStepInput.value, 0, 30, state.rampStep);
    state.rampBars = clampInt(rampBarsInput.value, 1, 16, state.rampBars);
    state.silentEvery = clampInt(silentInput.value, 0, 16, state.silentEvery);
    if (state.beats !== prevBeats) {
      state.accents = normalizeAccents(state.accents, state.beats);
      rebuildBeatsUI();
    }
    liveBpm = state.bpm;
    syncInputsFromState();
    persist();
    renderReadout(1, false);
  }

  for (const ctrl of [
    bpmInput,
    beatsInput,
    divSelect,
    timbreSelect,
    swingInput,
    polySelect,
    rampStepInput,
    rampBarsInput,
    silentInput,
  ]) {
    ctrl.addEventListener("change", commitInputs);
  }

  function setLocked(locked) {
    for (const c of lockables) c.disabled = locked;
    for (const b of accentBtns) b.disabled = locked;
    startBtn.textContent = locked
      ? tr("Durdur", "Stop")
      : tr("Başlat", "Start");
    startBtn.setAttribute("aria-pressed", locked ? "true" : "false");
  }

  function ensureAudio() {
    if (ctx) return ctx;
    const Ctor =
      typeof window !== "undefined" &&
      (window.AudioContext || window.webkitAudioContext);
    if (!Ctor) return null;
    ctx = new Ctor();
    noiseBuf = makeNoiseBuffer(ctx);
    return ctx;
  }

  function drainQueues(audioNow) {
    while (pendingBars.length && pendingBars[0].time <= audioNow) {
      const done = pendingBars.shift();
      if (done.audible && running && !disposed && onWin) {
        try {
          onWin("rhythm");
        } catch {}
      }
    }

    let changed = false;
    let latestBar = barIndex + 1;
    let latestSilent = isSilentBar;
    let pulsed = false;
    let pulseColor = "";

    while (visualCues.length && visualCues[0].time <= audioNow) {
      const c = visualCues.shift();
      latestBar = c.bar;
      latestSilent = c.silent;
      if (c.barStart) {
        changed = true;
      } else if (c.kind === "strong" || c.kind === "normal") {
        activeBeat = c.beat;
        activeKind = c.kind;
        changed = true;
      } else {
        pulsed = true;
        pulseColor = c.kind === "poly" ? "var(--accent)" : "var(--signal)";
        if (activeBeat !== c.beat && state.accents[c.beat] === 0) {
          activeBeat = c.beat;
          activeKind = "sub";
          changed = true;
        }
      }
    }

    if (changed) {
      renderReadout(latestBar, latestSilent);
      updateLamps(activeBeat, activeKind, latestSilent);
    }

    if (pulsed) {
      pulseUntil = audioNow + 0.09;
      auxDot.style.background = pulseColor;
      auxDot.style.transform = "scale(1.35)";
    } else if (pulseUntil > 0 && audioNow >= pulseUntil) {
      pulseUntil = 0;
      auxDot.style.background = "var(--shell)";
      auxDot.style.transform = "scale(1)";
    }
  }

  function schedulerTick() {
    if (!running || disposed || !ctx || !runBus) return;
    const now = ctx.currentTime;

    if (now - barStartTime > (state.beats * 60) / liveBpm + 1.5) {
      stop();
      announce(tr("Zamanlama durduruldu", "Timing reset"));
      return;
    }

    drainQueues(now);
    const horizon = now + 0.12;
    let guard = 0;

    while (guard++ < 64 && running) {
      const secPerBeat = 60 / liveBpm;
      if (eventIdx < pattern.length) {
        const ev = pattern[eventIdx];
        const evTime = barStartTime + ev.at * secPerBeat;
        if (evTime > horizon) break;
        if (!isSilentBar && evTime >= now - 0.04) {
          scheduleClick(ctx, runBus, noiseBuf, evTime, ev.kind, state.timbre);
        }
        if (visualCues.length < 160) {
          visualCues.push({
            time: evTime,
            beat: Math.min(state.beats - 1, Math.floor(ev.at)),
            kind: ev.kind,
            bar: barIndex + 1,
            silent: isSilentBar,
          });
        }
        eventIdx++;
      } else {
        const barEnd = barStartTime + state.beats * secPerBeat;
        if (barEnd > horizon) break;
        const completedBar = barIndex + 1;
        const wasAudible = !isSilentBar && pattern.length > 0;
        pendingBars.push({ time: barEnd, audible: wasAudible });

        barIndex++;
        barStartTime = barEnd;
        if (
          state.rampStep > 0 &&
          state.rampBars > 0 &&
          completedBar % state.rampBars === 0
        ) {
          liveBpm = Math.min(240, liveBpm + state.rampStep);
        }
        isSilentBar =
          state.silentEvery > 0 && (barIndex + 1) % state.silentEvery === 0;
        if (visualCues.length < 160) {
          visualCues.push({
            time: barStartTime,
            barStart: true,
            bar: barIndex + 1,
            silent: isSilentBar,
          });
        }
        eventIdx = 0;
      }
    }
  }

  function rafTick() {
    if (!running || disposed) return;
    if (ctx) drainQueues(ctx.currentTime);
    if (typeof requestAnimationFrame === "function") {
      rafId = requestAnimationFrame(rafTick);
    }
  }

  function start() {
    if (running || disposed) return;
    commitInputs();
    const audio = ensureAudio();
    if (!audio) {
      announce(
        tr(
          "Web Audio bu tarayıcıda desteklenmiyor",
          "Web Audio is not supported in this browser",
        ),
      );
      return;
    }
    if (audio.state === "suspended" && typeof audio.resume === "function") {
      audio.resume().catch(() => {});
    }

    runBus = audio.createGain();
    runBus.gain.setValueAtTime(0.75, audio.currentTime);
    runBus.connect(audio.destination);

    pattern = beatPattern(state);
    barIndex = 0;
    liveBpm = state.bpm;
    barStartTime = audio.currentTime + 0.06;
    eventIdx = 0;
    isSilentBar = state.silentEvery > 0 && 1 % state.silentEvery === 0;
    pendingBars = [];
    visualCues = [
      { time: barStartTime, barStart: true, bar: 1, silent: isSilentBar },
    ];
    activeBeat = -1;
    activeKind = "";
    pulseUntil = 0;
    running = true;

    setLocked(true);
    renderReadout(1, isSilentBar);
    announce(tr("Metronom başlatıldı", "Metronome started"));

    schedulerTick();
    timerId = setInterval(schedulerTick, 25);
    if (typeof requestAnimationFrame === "function") {
      rafId = requestAnimationFrame(rafTick);
    }
  }

  function stop() {
    const wasRunning = running;
    running = false;
    if (timerId) {
      clearInterval(timerId);
      timerId = 0;
    }
    if (rafId && typeof cancelAnimationFrame === "function") {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
    pendingBars = [];
    visualCues = [];
    activeBeat = -1;
    activeKind = "";
    pulseUntil = 0;

    if (runBus) {
      try {
        const t = ctx ? ctx.currentTime : 0;
        runBus.gain.cancelScheduledValues(t);
        runBus.gain.setValueAtTime(0.0001, t);
        runBus.disconnect();
      } catch {}
      runBus = null;
    }

    if (!disposed) {
      auxDot.style.background = "var(--shell)";
      auxDot.style.transform = "scale(1)";
      setLocked(false);
      renderReadout(1, false);
      updateLamps(-1, "", false);
      if (wasRunning) announce(tr("Metronom durduruldu", "Metronome stopped"));
    }
  }

  const onVisibility = () => {
    if (typeof document !== "undefined" && document.hidden && running) stop();
  };
  const onPageHide = () => {
    if (running) stop();
  };

  if (typeof document !== "undefined") {
    document.addEventListener("visibilitychange", onVisibility);
  }
  if (typeof window !== "undefined") {
    window.addEventListener("pagehide", onPageHide);
  }

  clearNode(root);
  root.append(wrap);
  rebuildBeatsUI();
  renderReadout(1, false);
  setLocked(false);

  return function cleanup() {
    if (disposed) return;
    disposed = true;
    stop();
    if (typeof document !== "undefined") {
      document.removeEventListener("visibilitychange", onVisibility);
    }
    if (typeof window !== "undefined") {
      window.removeEventListener("pagehide", onPageHide);
    }
    if (ctx) {
      const c = ctx;
      ctx = null;
      noiseBuf = null;
      try {
        if (typeof c.close === "function") c.close().catch(() => {});
      } catch {}
    }
    clearNode(root);
  };
}
