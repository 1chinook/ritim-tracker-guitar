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
import { guitarTunings } from "./guitar-tunings.js";

const MAX_FRET = 22;
const STD = [64, 59, 55, 50, 45, 40];
const NOTES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
const ROOT_NAMES = [
  "C",
  "C# / Db",
  "D",
  "D# / Eb",
  "E",
  "F",
  "F# / Gb",
  "G",
  "G# / Ab",
  "A",
  "A# / Bb",
  "B",
];
const STORE_KEY = "ritim-izi-fretboard-v1";
const INLAYS = new Set([3, 5, 7, 9, 12, 15, 17, 19, 21]);
const FALLBACK_TUNINGS = [
  { id: "standard", name: "Standard (EADGBE)", notes: STD },
];

const INTERVALS = {
  all: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
  major: [0, 2, 4, 5, 7, 9, 11],
  minor: [0, 2, 3, 5, 7, 8, 10],
  triad: [0, 4, 7],
  minTriad: [0, 3, 7],
};

// 5 movable minor pentatonic boxes (standard tuning), rows s1..s6: [[offset, finger], ...]
const PENT_BOXES = [
  {
    shift: 0,
    rows: [
      [
        [0, 1],
        [3, 4],
      ],
      [
        [0, 1],
        [3, 4],
      ],
      [
        [0, 1],
        [2, 3],
      ],
      [
        [0, 1],
        [2, 3],
      ],
      [
        [0, 1],
        [2, 3],
      ],
      [
        [0, 1],
        [3, 4],
      ],
    ],
  },
  {
    shift: 2,
    rows: [
      [
        [1, 2],
        [3, 4],
      ],
      [
        [1, 2],
        [3, 4],
      ],
      [
        [0, 1],
        [2, 3],
      ],
      [
        [0, 1],
        [3, 4],
      ],
      [
        [0, 1],
        [3, 4],
      ],
      [
        [1, 2],
        [3, 4],
      ],
    ],
  },
  {
    shift: 4,
    rows: [
      [
        [1, 1],
        [3, 3],
      ],
      [
        [1, 1],
        [4, 4],
      ],
      [
        [0, 1],
        [3, 4],
      ],
      [
        [1, 1],
        [3, 3],
      ],
      [
        [1, 1],
        [3, 3],
      ],
      [
        [1, 1],
        [3, 3],
      ],
    ],
  },
  {
    shift: 7,
    rows: [
      [
        [0, 1],
        [3, 4],
      ],
      [
        [1, 2],
        [3, 4],
      ],
      [
        [0, 1],
        [2, 3],
      ],
      [
        [0, 1],
        [2, 3],
      ],
      [
        [0, 1],
        [3, 4],
      ],
      [
        [0, 1],
        [3, 4],
      ],
    ],
  },
  {
    shift: 9,
    rows: [
      [
        [1, 2],
        [3, 4],
      ],
      [
        [1, 2],
        [3, 4],
      ],
      [
        [0, 1],
        [3, 4],
      ],
      [
        [0, 1],
        [3, 4],
      ],
      [
        [1, 2],
        [3, 4],
      ],
      [
        [1, 2],
        [3, 4],
      ],
    ],
  },
];

// 5 movable CAGED major chord shapes (standard tuning): [sIdx(0=s1..5=s6), offset, openFinger, barreFinger]
const CAGED = [
  {
    name: "C",
    openPc: 0,
    notes: [
      [0, 0, 0, 1],
      [1, 1, 1, 2],
      [2, 0, 0, 1],
      [3, 2, 2, 3],
      [4, 3, 3, 4],
    ],
  },
  {
    name: "A",
    openPc: 9,
    notes: [
      [0, 0, 0, 1],
      [1, 2, 3, 4],
      [2, 2, 2, 3],
      [3, 2, 1, 2],
      [4, 0, 0, 1],
    ],
  },
  {
    name: "G",
    openPc: 7,
    notes: [
      [0, 3, 4, 4],
      [1, 0, 0, 1],
      [2, 0, 0, 1],
      [3, 0, 0, 1],
      [4, 2, 2, 2],
      [5, 3, 3, 3],
    ],
  },
  {
    name: "E",
    openPc: 4,
    notes: [
      [0, 0, 0, 1],
      [1, 0, 0, 1],
      [2, 1, 1, 2],
      [3, 2, 3, 4],
      [4, 2, 2, 3],
      [5, 0, 0, 1],
    ],
  },
  {
    name: "D",
    openPc: 2,
    notes: [
      [0, 2, 2, 3],
      [1, 3, 3, 4],
      [2, 2, 1, 2],
      [3, 0, 0, 1],
    ],
  },
];

const mod12 = (n) => ((n % 12) + 12) % 12;
const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
const css = (node, styles) => Object.assign(node.style, styles);
const midiLabel = (m) => `${NOTES[mod12(m)]}${Math.floor(m / 12) - 1}`;

function isStdTuning(notes) {
  return (
    Array.isArray(notes) &&
    notes.length === 6 &&
    notes.every((n) => Number.isFinite(n)) &&
    notes[0] - notes[1] === 5 &&
    notes[1] - notes[2] === 4 &&
    notes[2] - notes[3] === 5 &&
    notes[3] - notes[4] === 5 &&
    notes[4] - notes[5] === 5 &&
    mod12(notes[5]) === 4
  );
}

export function neckMap(rootPc, mode, tuningNotes = STD, position = 1) {
  if (
    !Array.isArray(tuningNotes) ||
    tuningNotes.length !== 6 ||
    !tuningNotes.every(Number.isFinite)
  )
    return [];
  const root = mod12(Math.round(Number(rootPc) || 0));
  const pos = clamp(Math.round(Number(position) || 1), 1, 5);
  const out = [];

  if (mode === "pent") {
    if (!isStdTuning(tuningNotes)) return [];
    const box = PENT_BOXES[pos - 1];
    const f0 = mod12(root - 4 + box.shift);
    for (let s = 0; s < 6; s++) {
      for (const [off, fng] of box.rows[s]) {
        const fret = f0 + off;
        if (fret >= 0 && fret <= MAX_FRET) {
          const finger = fret === 0 ? 0 : f0 === 0 ? Math.min(4, fret) : fng;
          out.push({
            string: s + 1,
            fret,
            pc: mod12(tuningNotes[s] + fret),
            finger,
          });
        }
      }
    }
    return out;
  }

  if (mode === "caged") {
    if (!isStdTuning(tuningNotes)) return [];
    const shape = CAGED[pos - 1];
    const base = mod12(root - shape.openPc);
    for (const [s, off, openF, barreF] of shape.notes) {
      const fret = base + off;
      if (fret >= 0 && fret <= MAX_FRET) {
        const finger = fret === 0 ? 0 : base === 0 ? openF : barreF;
        out.push({
          string: s + 1,
          fret,
          pc: mod12(tuningNotes[s] + fret),
          finger,
        });
      }
    }
    return out;
  }

  const ivs = INTERVALS[mode];
  if (!ivs) return [];
  const allowed = new Set(ivs.map((i) => mod12(root + i)));
  for (let s = 0; s < 6; s++) {
    for (let fret = 0; fret <= MAX_FRET; fret++) {
      const pc = mod12(tuningNotes[s] + fret);
      if (allowed.has(pc))
        out.push({ string: s + 1, fret, pc, finger: fret === 0 ? 0 : null });
    }
  }
  return out;
}

export function mount(root, options = {}) {
  root.replaceChildren();
  const tunings =
    Array.isArray(guitarTunings) && guitarTunings.length
      ? guitarTunings
      : FALLBACK_TUNINGS;
  const saved = read(STORE_KEY, {}) || {};
  const initTun = tunings.find((t) => t.id === saved.tuningId) || tunings[0];

  const st = {
    rootPc: mod12(Number(saved.rootPc) || 0),
    mode:
      typeof saved.mode === "string" &&
      (INTERVALS[saved.mode] || saved.mode === "pent" || saved.mode === "caged")
        ? saved.mode
        : "pent",
    pos: clamp(Number(saved.pos) || 1, 1, 5),
    tuningId: initTun.id,
    lefty: Boolean(saved.lefty),
    fingers: saved.fingers !== undefined ? Boolean(saved.fingers) : true,
    game: false,
    maxFret: clamp(Number(saved.maxFret) || 12, 5, MAX_FRET),
    score: 0,
    streak: 0,
    tries: 0,
    best: Math.max(0, Number(saved.best) || 0),
    target: null,
    flash: null,
    focusS: 0,
    focusF: 0,
    inspected: null,
  };

  let flashTimer = 0;
  let cellBtns = [];
  let rowHeaders = [];
  let gridEl = null;

  const getTuning = () =>
    tunings.find((t) => t.id === st.tuningId) || tunings[0];
  const persist = () =>
    save(STORE_KEY, {
      rootPc: st.rootPc,
      mode: st.mode,
      pos: st.pos,
      tuningId: st.tuningId,
      lefty: st.lefty,
      fingers: st.fingers,
      maxFret: st.maxFret,
      best: st.best,
    });

  function makeToggle(label, onClick) {
    const b = button(label, onClick);
    const led = el("span", "", "sp-led");
    css(led, {
      width: "8px",
      height: "8px",
      borderRadius: "50%",
      display: "inline-block",
      flexShrink: "0",
    });
    css(b, {
      display: "inline-flex",
      alignItems: "center",
      gap: "6px",
      whiteSpace: "nowrap",
    });
    b.prepend(led);
    return {
      btn: b,
      set(on) {
        b.setAttribute("aria-pressed", String(on));
        css(led, {
          background: on ? "var(--signal)" : "var(--ink)",
          opacity: on ? "1" : "0.28",
        });
        css(b, { borderColor: on ? "var(--accent)" : "" });
      },
    };
  }

  const wrap = el("div", "", "sp-card");
  css(wrap, {
    display: "flex",
    flexDirection: "column",
    gap: "10px",
    minWidth: "0",
    boxSizing: "border-box",
  });

  // Header & toggles
  const head = el("div", "", "sx-row");
  css(head, {
    justifyContent: "space-between",
    alignItems: "center",
    gap: "8px",
  });
  head.append(el("h2", tr("Klavye Gezgini", "Fretboard Explorer"), "sp-title"));

  const togRow = el("div", "", "sx-row");
  css(togRow, { gap: "6px", alignItems: "center" });
  const leftyTog = makeToggle(tr("Solak", "Lefty"), () => {
    st.lefty = !st.lefty;
    persist();
    buildGrid();
    syncAll();
  });
  const fingerTog = makeToggle(tr("Parmak", "Fingers"), () => {
    st.fingers = !st.fingers;
    persist();
    syncAll();
  });
  const gameTog = makeToggle(tr("Nota Oyunu", "Note Game"), () => {
    st.game = !st.game;
    st.flash = null;
    if (flashTimer) {
      clearTimeout(flashTimer);
      flashTimer = 0;
    }
    if (st.game) {
      st.score = 0;
      st.streak = 0;
      st.tries = 0;
      pickTarget();
    }
    syncAll();
  });
  togRow.append(leftyTog.btn, fingerTog.btn, gameTog.btn);
  head.append(togRow);

  // Controls
  const ctrlGrid = el("div", "", "sx-grid");
  css(ctrlGrid, { gap: "8px", alignItems: "end" });

  const rootSel = select(
    ROOT_NAMES.map((n, i) => [String(i), n]),
    String(st.rootPc),
  );
  const modeSel = select(
    [
      ["all", tr("Tüm Notalar", "All Notes")],
      ["major", tr("Majör Dizi", "Major Scale")],
      ["minor", tr("Minör Dizi", "Minor Scale")],
      ["triad", tr("Majör Üçlü", "Major Triad")],
      ["minTriad", tr("Minör Üçlü", "Minor Triad")],
      ["pent", tr("Minör Pentatonik (5 Kutu)", "Minor Pentatonic (5 Boxes)")],
      ["caged", tr("CAGED Majör Kalıpları", "CAGED Major Shapes")],
    ],
    st.mode,
  );
  const posSel = select(
    [1, 2, 3, 4, 5].map((p) => [String(p), String(p)]),
    String(st.pos),
  );
  const tunSel = select(
    tunings.map((t) => [t.id, t.name]),
    st.tuningId,
  );
  for (const s of [rootSel, modeSel, posSel, tunSel])
    css(s, { width: "100%", minWidth: "0" });

  rootSel.addEventListener("change", () => {
    st.rootPc = Number(rootSel.value);
    persist();
    syncAll();
  });
  modeSel.addEventListener("change", () => {
    st.mode = modeSel.value;
    persist();
    syncAll();
  });
  posSel.addEventListener("change", () => {
    st.pos = Number(posSel.value);
    persist();
    syncAll();
  });
  tunSel.addEventListener("change", () => {
    st.tuningId = tunSel.value;
    if (st.game) pickTarget();
    persist();
    syncAll();
  });

  ctrlGrid.append(
    field(tr("Kök", "Root"), rootSel),
    field(tr("Mod", "Mode"), modeSel),
    field(tr("Pozisyon", "Position"), posSel),
    field(tr("Akort", "Tuning"), tunSel),
  );

  // Nonstandard tuning notice
  const stdWarn = el(
    "div",
    tr(
      "Pentatonik kutular ve CAGED kalıpları standart EADGBE akordu gerektirir; bu akortta devre dışıdır.",
      "Pentatonic boxes and CAGED shapes require standard EADGBE tuning and are disabled for this tuning.",
    ),
    "sp-card",
  );
  stdWarn.setAttribute("role", "status");
  css(stdWarn, {
    borderLeft: "3px solid var(--signal)",
    padding: "6px 10px",
    fontSize: "0.85rem",
    display: "none",
  });

  // Status / Game panel
  const infoCard = el("div", "", "sp-card");
  css(infoCard, {
    padding: "8px 10px",
    display: "flex",
    flexDirection: "column",
    gap: "6px",
  });

  const expRow = el("div", "", "sx-row");
  css(expRow, {
    justifyContent: "space-between",
    alignItems: "center",
    gap: "8px",
    fontSize: "0.88rem",
  });
  const summaryTxt = el("strong", "");
  const inspectTxt = el("span", "");
  inspectTxt.setAttribute("aria-live", "polite");
  const legendTxt = el(
    "span",
    tr("Parmak: 0=Boş, 1-4=İşaret-Serçe", "Fingers: 0=Open, 1-4=Index-Pinky"),
  );
  css(legendTxt, { fontSize: "0.78rem", opacity: "0.8" });
  expRow.append(summaryTxt, inspectTxt, legendTxt);

  const gameRow = el("div", "", "sx-row");
  css(gameRow, {
    justifyContent: "space-between",
    alignItems: "center",
    gap: "8px",
    display: "none",
  });
  const targetTxt = el("strong", "");
  targetTxt.setAttribute("aria-live", "polite");
  css(targetTxt, { color: "var(--accent)", fontSize: "0.96rem" });
  const scoreTxt = el("span", "");
  css(scoreTxt, { fontSize: "0.85rem" });
  const maxFretInput = number(st.maxFret, 5, MAX_FRET, 1);
  css(maxFretInput, { width: "62px" });
  maxFretInput.addEventListener("change", () => {
    st.maxFret = clamp(
      Math.round(Number(maxFretInput.value) || 12),
      5,
      MAX_FRET,
    );
    maxFretInput.value = String(st.maxFret);
    persist();
    if (st.game) {
      pickTarget();
      syncAll();
    }
  });
  const skipBtn = button(tr("Yeni Hedef", "New Target"), () => {
    st.flash = null;
    pickTarget();
    syncAll();
  });
  const feedTxt = el("div", "");
  feedTxt.setAttribute("aria-live", "polite");
  css(feedTxt, { fontSize: "0.84rem", minHeight: "1.1em" });
  gameRow.append(
    targetTxt,
    scoreTxt,
    field(tr("Maks Perde", "Max Fret"), maxFretInput),
    skipBtn,
  );
  infoCard.append(expRow, gameRow, feedTxt);

  // Scrollable fretboard host
  const scroller = el("div", "", "sp-scroll");
  css(scroller, {
    width: "100%",
    maxWidth: "100%",
    overflowX: "auto",
    paddingBottom: "4px",
  });

  const kbdHint = el(
    "div",
    tr(
      "Ok tuşlarıyla klavyede gezinin, Enter/Boşluk ile seçin.",
      "Use arrow keys to navigate the fretboard, Enter/Space to select.",
    ),
  );
  css(kbdHint, { fontSize: "0.76rem", opacity: "0.75" });

  wrap.append(head, ctrlGrid, stdWarn, infoCard, scroller, kbdHint);
  root.append(wrap);

  function pickTarget() {
    const notes = getTuning().notes;
    const prev = st.target;
    const pool = [];
    for (let s = 0; s < 6; s++) {
      const seen = new Set();
      for (let f = 0; f <= st.maxFret; f++) {
        const pc = mod12(notes[s] + f);
        if (!seen.has(pc)) {
          seen.add(pc);
          pool.push({ s, pc });
        }
      }
    }
    const filtered = prev
      ? pool.filter((c) => c.s !== prev.s || c.pc !== prev.pc)
      : pool;
    const list = filtered.length ? filtered : pool;
    st.target = list[Math.floor(Math.random() * list.length)] || {
      s: 0,
      pc: 0,
    };
  }

  function handleCell(s, f) {
    setRoving(s, f, false);
    const notes = getTuning().notes;
    const midi = notes[s] + f;
    const pc = mod12(midi);

    if (!st.game) {
      st.inspected = { s, f, midi };
      inspectTxt.textContent = `${midiLabel(midi)} • ${tr(`Tel ${s + 1} Perde ${f}`, `String ${s + 1} Fret ${f}`)}`;
      return;
    }

    if (!st.target) pickTarget();
    st.tries += 1;
    const ok = s === st.target.s && pc === st.target.pc;
    st.flash = { s, f, pc, ok };
    if (flashTimer) clearTimeout(flashTimer);
    flashTimer = setTimeout(() => {
      st.flash = null;
      flashTimer = 0;
      syncBoard();
    }, 650);

    if (ok) {
      st.score += 1;
      st.streak += 1;
      if (st.score > st.best) {
        st.best = st.score;
        persist();
      }
      feedTxt.textContent = tr(
        `Doğru! ${NOTES[pc]} — Tel ${s + 1}, Perde ${f}`,
        `Correct! ${NOTES[pc]} — String ${s + 1}, Fret ${f}`,
      );
      css(feedTxt, { color: "var(--ink)" });
      if (typeof options.win === "function") options.win("notes");
      pickTarget();
    } else {
      st.streak = 0;
      feedTxt.textContent = tr(
        `Bu ${NOTES[pc]} (Tel ${s + 1}, Perde ${f}). Hedef: Tel ${st.target.s + 1} üzerinde ${NOTES[st.target.pc]}`,
        `That is ${NOTES[pc]} (String ${s + 1}, Fret ${f}). Find ${NOTES[st.target.pc]} on String ${st.target.s + 1}`,
      );
      css(feedTxt, { color: "var(--accent)" });
    }
    syncAll();
  }

  function setRoving(ns, nf, moveFocus) {
    const prev = cellBtns[st.focusS]?.[st.focusF];
    if (prev) prev.tabIndex = -1;
    st.focusS = clamp(ns, 0, 5);
    st.focusF = clamp(nf, 0, MAX_FRET);
    const next = cellBtns[st.focusS]?.[st.focusF];
    if (next) {
      next.tabIndex = 0;
      if (moveFocus) {
        next.focus();
        if (typeof next.scrollIntoView === "function") {
          next.scrollIntoView({ block: "nearest", inline: "nearest" });
        }
      }
    }
  }

  function buildGrid() {
    scroller.replaceChildren();
    cellBtns = Array.from({ length: 6 }, () => new Array(MAX_FRET + 1));
    rowHeaders = new Array(6);

    const frets = Array.from({ length: MAX_FRET + 1 }, (_, i) =>
      st.lefty ? MAX_FRET - i : i,
    );
    const grid = el("div");
    grid.setAttribute("role", "grid");
    grid.setAttribute("aria-label", tr("Gitar Klavyesi", "Guitar Fretboard"));
    css(grid, {
      display: "grid",
      gridTemplateColumns: st.lefty
        ? `repeat(${MAX_FRET + 1}, 40px) 38px`
        : `38px repeat(${MAX_FRET + 1}, 40px)`,
      minWidth: `${38 + (MAX_FRET + 1) * 40}px`,
      background: "var(--board)",
      border: "1px solid var(--ink)",
      borderRadius: "6px",
      overflow: "hidden",
      userSelect: "none",
    });

    grid.addEventListener("focusin", (e) => {
      if (e.target && e.target.dataset && e.target.dataset.s !== undefined) {
        css(e.target, {
          outline: "2px solid var(--signal)",
          outlineOffset: "-2px",
          zIndex: "4",
        });
      }
    });
    grid.addEventListener("focusout", (e) => {
      if (e.target && e.target.dataset && e.target.dataset.s !== undefined) {
        css(e.target, { outline: "none", zIndex: "" });
      }
    });
    grid.addEventListener("keydown", (e) => {
      const dir = st.lefty ? -1 : 1;
      if (e.key === "ArrowRight") {
        e.preventDefault();
        setRoving(st.focusS, st.focusF + dir, true);
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        setRoving(st.focusS, st.focusF - dir, true);
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        setRoving(st.focusS + 1, st.focusF, true);
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setRoving(st.focusS - 1, st.focusF, true);
      } else if (e.key === "Home") {
        e.preventDefault();
        setRoving(st.focusS, st.lefty ? MAX_FRET : 0, true);
      } else if (e.key === "End") {
        e.preventDefault();
        setRoving(st.focusS, st.lefty ? 0 : MAX_FRET, true);
      }
    });

    for (let s = 0; s < 6; s++) {
      const row = el("div");
      row.setAttribute("role", "row");
      css(row, { display: "contents" });

      const hdr = el("div");
      hdr.setAttribute("role", "rowheader");
      css(hdr, {
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontSize: "0.72rem",
        fontWeight: "700",
        height: "38px",
        background: "var(--shell)",
        color: "var(--ink)",
        borderBottom: "1px solid var(--ink)",
        borderRight: st.lefty ? "none" : "1px solid var(--ink)",
        borderLeft: st.lefty ? "1px solid var(--ink)" : "none",
      });
      rowHeaders[s] = hdr;

      const cells = frets.map((f) => {
        const cell = el("div");
        cell.setAttribute("role", "gridcell");
        css(cell, {
          position: "relative",
          height: "38px",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        });

        const btn = el("button");
        btn.type = "button";
        btn.dataset.s = String(s);
        btn.dataset.f = String(f);
        btn.tabIndex = s === st.focusS && f === st.focusF ? 0 : -1;
        const isNut = f === 0;
        const wireW = isNut ? "4px" : "1px";
        const wireProp = st.lefty ? "borderLeft" : "borderRight";
        css(btn, {
          position: "relative",
          width: "100%",
          height: "100%",
          padding: "0",
          margin: "0",
          border: "none",
          [wireProp]: `${wireW} solid var(--ink)`,
          background: isNut ? "var(--shell)" : "transparent",
          color: "var(--ink)",
          cursor: "pointer",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          boxSizing: "border-box",
        });

        // String line
        const line = el("span");
        line.setAttribute("aria-hidden", "true");
        css(line, {
          position: "absolute",
          left: "0",
          right: "0",
          top: "50%",
          height: `${(1 + s * 0.45).toFixed(2)}px`,
          transform: "translateY(-50%)",
          background: "var(--ink)",
          opacity: isNut ? "0.25" : "0.5",
          pointerEvents: "none",
        });
        btn.append(line);

        // Fretboard inlay marker dots
        const singleInlay = INLAYS.has(f) && f !== 12 && s === 2;
        const doubleInlay = f === 12 && (s === 1 || s === 3);
        if (singleInlay || doubleInlay) {
          const dot = el("span");
          dot.setAttribute("aria-hidden", "true");
          css(dot, {
            position: "absolute",
            bottom: "-4px",
            left: "50%",
            width: "8px",
            height: "8px",
            borderRadius: "50%",
            transform: "translateX(-50%)",
            background: "var(--ink)",
            opacity: "0.24",
            pointerEvents: "none",
            zIndex: "1",
          });
          btn.append(dot);
        }

        // Note pill + optional finger badge
        const pill = el("span");
        css(pill, {
          position: "relative",
          zIndex: "2",
          width: "26px",
          height: "26px",
          borderRadius: "50%",
          display: "none",
          alignItems: "center",
          justifyContent: "center",
          fontSize: "0.72rem",
          fontWeight: "700",
          lineHeight: "1",
          pointerEvents: "none",
        });
        const fBadge = el("span");
        css(fBadge, {
          position: "absolute",
          top: "-5px",
          right: "-6px",
          width: "14px",
          height: "14px",
          borderRadius: "50%",
          display: "none",
          alignItems: "center",
          justifyContent: "center",
          fontSize: "9px",
          fontWeight: "700",
          background: "var(--signal)",
          color: "var(--board)",
          border: "1px solid var(--shell)",
          pointerEvents: "none",
        });
        pill.append(fBadge);
        btn.append(pill);
        btn._pill = pill;
        btn._fBadge = fBadge;

        btn.addEventListener("click", () => handleCell(s, f));
        cellBtns[s][f] = btn;
        cell.append(btn);
        return cell;
      });

      if (st.lefty) {
        row.append(...cells, hdr);
      } else {
        row.append(hdr, ...cells);
      }
      grid.append(row);
    }

    // Fret number footer row
    const numRow = el("div");
    numRow.setAttribute("role", "row");
    css(numRow, { display: "contents" });
    const corner = el("div", "#");
    css(corner, {
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      fontSize: "0.7rem",
      height: "22px",
      background: "var(--shell)",
      color: "var(--ink)",
      borderTop: "1px solid var(--ink)",
    });
    const nums = frets.map((f) => {
      const n = el("div", String(f));
      css(n, {
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontSize: "0.72rem",
        height: "22px",
        background: "var(--shell)",
        color: INLAYS.has(f) ? "var(--accent)" : "var(--ink)",
        fontWeight: INLAYS.has(f) ? "700" : "400",
        borderTop: "1px solid var(--ink)",
      });
      return n;
    });
    if (st.lefty) {
      numRow.append(...nums, corner);
    } else {
      numRow.append(corner, ...nums);
    }
    grid.append(numRow);

    gridEl = grid;
    scroller.append(grid);
  }

  function syncBoard() {
    const notes = getTuning().notes;
    const hitMap = new Map();
    if (!st.game) {
      for (const h of neckMap(st.rootPc, st.mode, notes, st.pos)) {
        hitMap.set(`${h.string - 1}:${h.fret}`, h);
      }
    }

    for (let s = 0; s < 6; s++) {
      const hdr = rowHeaders[s];
      const isTargetRow = st.game && st.target && st.target.s === s;
      hdr.textContent = st.game
        ? String(s + 1)
        : `${s + 1} ${NOTES[mod12(notes[s])]}`;
      css(hdr, {
        background: isTargetRow ? "var(--accent)" : "var(--shell)",
        color: isTargetRow ? "var(--shell)" : "var(--ink)",
      });

      for (let f = 0; f <= MAX_FRET; f++) {
        const btn = cellBtns[s][f];
        const pill = btn._pill;
        const fBadge = btn._fBadge;
        const midi = notes[s] + f;
        const pc = mod12(midi);
        const hit = hitMap.get(`${s}:${f}`);
        const fl =
          st.flash && st.flash.s === s && st.flash.f === f ? st.flash : null;

        if (st.game) {
          btn.setAttribute(
            "aria-label",
            tr(`Tel ${s + 1} Perde ${f}`, `String ${s + 1} Fret ${f}`),
          );
          if (fl) {
            pill.firstChild && pill.firstChild.nodeType === 3
              ? (pill.firstChild.nodeValue = NOTES[fl.pc])
              : pill.prepend(NOTES[fl.pc]);
            css(pill, {
              display: "flex",
              background: fl.ok ? "var(--signal)" : "var(--accent)",
              color: fl.ok ? "var(--board)" : "var(--shell)",
              boxShadow: "none",
            });
            css(fBadge, { display: "none" });
          } else {
            css(pill, { display: "none" });
            css(fBadge, { display: "none" });
          }
          continue;
        }

        const isRoot = pc === st.rootPc;
        const lblParts = [
          tr(`Tel ${s + 1} Perde ${f}`, `String ${s + 1} Fret ${f}`),
          midiLabel(midi),
        ];
        if (hit) {
          if (isRoot) lblParts.push(tr("Kök", "Root"));
          if (st.fingers && hit.finger !== null)
            lblParts.push(tr(`Parmak ${hit.finger}`, `Finger ${hit.finger}`));
        }
        btn.setAttribute("aria-label", lblParts.join(", "));

        if (hit) {
          const noteText = NOTES[pc];
          if (pill.firstChild && pill.firstChild.nodeType === 3)
            pill.firstChild.nodeValue = noteText;
          else pill.prepend(noteText);
          css(pill, {
            display: "flex",
            background: isRoot ? "var(--accent)" : "var(--signal)",
            color: isRoot ? "var(--shell)" : "var(--board)",
            boxShadow: isRoot ? "0 0 0 2px var(--signal)" : "none",
          });
          if (st.fingers && hit.finger !== null) {
            fBadge.textContent = String(hit.finger);
            css(fBadge, { display: "flex" });
          } else {
            css(fBadge, { display: "none" });
          }
        } else {
          css(pill, { display: "none" });
          css(fBadge, { display: "none" });
        }
      }
    }
  }

  function syncAll() {
    const tun = getTuning();
    const std = isStdTuning(tun.notes);

    // Disable pentatonic/CAGED shapes on nonstandard tunings
    for (const opt of modeSel.options) {
      opt.disabled = !std && (opt.value === "pent" || opt.value === "caged");
    }
    if (!std && (st.mode === "pent" || st.mode === "caged")) {
      st.mode = st.mode === "pent" ? "minor" : "triad";
      modeSel.value = st.mode;
    }

    const isShape = st.mode === "pent" || st.mode === "caged";
    posSel.disabled = !std || !isShape || st.game;
    rootSel.disabled = st.game;
    modeSel.disabled = st.game;

    // Contextual position labels
    for (let i = 0; i < 5; i++) {
      const opt = posSel.options[i];
      if (!opt) continue;
      opt.textContent =
        st.mode === "caged"
          ? `${i + 1}: ${CAGED[i].name} ${tr("Şekli", "Shape")}`
          : `${tr("Kutu", "Box")} ${i + 1}`;
    }

    css(stdWarn, { display: std ? "none" : "block" });
    leftyTog.set(st.lefty);
    fingerTog.set(st.fingers);
    gameTog.set(st.game);

    css(expRow, { display: st.game ? "none" : "flex" });
    css(gameRow, { display: st.game ? "flex" : "none" });
    css(feedTxt, { display: st.game ? "block" : "none" });

    if (st.game) {
      if (!st.target) pickTarget();
      targetTxt.textContent = tr(
        `Bul: ${NOTES[st.target.pc]} — Tel ${st.target.s + 1} (Perde 0–${st.maxFret})`,
        `Find: ${NOTES[st.target.pc]} — String ${st.target.s + 1} (Frets 0–${st.maxFret})`,
      );
      scoreTxt.textContent = `${tr("Puan", "Score")}: ${st.score}/${st.tries} • ${tr("Seri", "Streak")}: ${st.streak} • ${tr("En İyi", "Best")}: ${st.best}`;
    } else {
      const modeLbl =
        modeSel.options[modeSel.selectedIndex]?.textContent || st.mode;
      const posExtra = isShape
        ? ` • ${posSel.options[st.pos - 1]?.textContent || st.pos}`
        : "";
      summaryTxt.textContent = `${NOTES[st.rootPc]} ${modeLbl}${posExtra}`;
      css(legendTxt, { display: st.fingers && isShape ? "inline" : "none" });
      if (!st.inspected)
        inspectTxt.textContent = tr(
          "Bir perdeye dokunun",
          "Click any fret to inspect",
        );
    }

    syncBoard();
  }

  buildGrid();
  syncAll();

  return function cleanup() {
    if (flashTimer) {
      clearTimeout(flashTimer);
      flashTimer = 0;
    }
    cellBtns = [];
    rowHeaders = [];
    gridEl = null;
    root.replaceChildren();
  };
}
