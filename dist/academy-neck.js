const NOTES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
const TUNINGS = {
  std: [64, 59, 55, 50, 45, 40],
  dropd: [64, 59, 55, 50, 45, 38],
  dadgad: [62, 57, 55, 50, 45, 38],
};
const CHORDS = {
  Am: [
    [5, 0, 0],
    [4, 2, 2],
    [3, 2, 3],
    [2, 1, 1],
    [1, 0, 0],
  ],
  C: [
    [5, 3, 3],
    [4, 2, 2],
    [3, 0, 0],
    [2, 1, 1],
    [1, 0, 0],
  ],
  G: [
    [6, 3, 2],
    [5, 2, 1],
    [4, 0, 0],
    [3, 0, 0],
    [2, 0, 0],
    [1, 3, 3],
  ],
  D: [
    [4, 0, 0],
    [3, 2, 1],
    [2, 3, 3],
    [1, 2, 2],
  ],
};
const SCALES = {
  pentm: [0, 3, 5, 7, 10],
  maj: [0, 2, 4, 5, 7, 9, 11],
  min: [0, 2, 3, 5, 7, 8, 10],
};
const INLAYS = [3, 5, 7, 9, 12, 15, 17, 19, 21, 24];
const STORE = "rg_neck_v1";
const NS = "http://www.w3.org/2000/svg";

const CSS = `
.rg-neck{--bg:#1c1613;--panel:#28201b;--ink:#f4e9d8;--mut:#b9a892;--acc:#e08a3c;--bdr:#46372d;font:13px/1.3 system-ui,sans-serif;color:var(--ink);background:var(--bg);border:1px solid var(--bdr);border-radius:10px;padding:8px;box-sizing:border-box;width:100%;max-width:100%;overflow:hidden}
.rg-neck *{box-sizing:border-box}
.rg-bar{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin-bottom:8px;background:var(--panel);padding:6px;border-radius:8px;border:1px solid var(--bdr)}
.rg-bar label{display:inline-flex;align-items:center;gap:4px;font-size:12px;color:var(--mut);white-space:nowrap}
.rg-bar select,.rg-bar input[type=number]{background:#17120f;color:var(--ink);border:1px solid var(--bdr);border-radius:5px;padding:3px 5px;font-size:12px;max-width:100%}
.rg-bar input[type=checkbox]{accent-color:var(--acc);margin:0}
.rg-scroll{width:100%;overflow-x:auto;-webkit-overflow-scrolling:touch;border-radius:8px;background:#120d0b;border:1px solid var(--bdr)}
.rg-scroll svg{display:block;height:auto;user-select:none;touch-action:pan-x}
.rg-hit{cursor:pointer;fill:transparent}
.rg-hit:hover{fill:rgba(244,233,216,.12)}
.rg-pulse{animation:rgp .35s ease-out}
@keyframes rgp{0%{opacity:1;r:13}100%{opacity:0;r:22}}
`;

export function neck(root, tr = (t, e) => e || t) {
  if (!document.getElementById("rg-neck-css")) {
    const s = document.createElement("style");
    s.id = "rg-neck-css";
    s.textContent = CSS;
    document.head.appendChild(s);
  }
  const def = {
    frets: 22,
    capo: 0,
    lefty: false,
    tuning: "std",
    chord: "",
    scale: "",
    root: 9,
    label: "note",
  };
  let st = { ...def };
  try {
    Object.assign(st, JSON.parse(localStorage.getItem(STORE) || "{}"));
  } catch {}
  let activeNotes = [],
    customTuning = null,
    ac = null;

  const save = () => {
    try {
      localStorage.setItem(STORE, JSON.stringify(st));
    } catch {}
  };
  const pluck = (midi) => {
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!ac) ac = new Ctx();
      if (ac.state === "suspended") ac.resume();
      const t = ac.currentTime,
        f = 440 * Math.pow(2, (midi - 69) / 12);
      const o1 = ac.createOscillator(),
        o2 = ac.createOscillator();
      const flt = ac.createBiquadFilter(),
        g = ac.createGain();
      o1.type = "triangle";
      o2.type = "sawtooth";
      o1.frequency.setValueAtTime(f, t);
      o2.frequency.setValueAtTime(f * 2, t);
      flt.type = "lowpass";
      flt.frequency.setValueAtTime(Math.min(4800, f * 6), t);
      flt.frequency.exponentialRampToValueAtTime(
        Math.max(240, f * 1.4),
        t + 1.1,
      );
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.24, t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0008, t + 1.4);
      o1.connect(flt);
      o2.connect(flt);
      flt.connect(g);
      g.connect(ac.destination);
      o1.start(t);
      o2.start(t);
      o1.stop(t + 1.45);
      o2.stop(t + 1.45);
    } catch {}
  };

  root.innerHTML = `<div class="rg-neck"><div class="rg-bar">
    <label><span></span><select data-k="tuning"><option value="std">Standard</option><option value="dropd">Drop D</option><option value="dadgad">DADGAD</option></select></label>
    <label><span></span><select data-k="frets"><option value="22">22</option><option value="24">24</option></select></label>
    <label><span></span><select data-k="capo"></select></label>
    <label><span></span><select data-k="chord"><option value="">-</option><option value="Am">Am</option><option value="C">C</option><option value="G">G</option><option value="D">D</option></select></label>
    <label><span></span><select data-k="scale"><option value="">-</option><option value="pentm"></option><option value="maj"></option><option value="min"></option></select></label>
    <label><span></span><select data-k="root"></select></label>
    <label><span></span><select data-k="label"><option value="note"></option><option value="finger"></option></select></label>
    <label><input type="checkbox" data-k="lefty"><span></span></label>
  </div><div class="rg-scroll"></div></div>`;

  const el = root.firstElementChild,
    scroll = el.querySelector(".rg-scroll");
  const lbls = [
    tr("Akort", "Tuning"),
    tr("Perde", "Frets"),
    tr("Kapo", "Capo"),
    tr("Akor", "Chord"),
    tr("Dizi", "Scale"),
    tr("Kök", "Root"),
    tr("Etiket", "Label"),
    tr("Solak", "Lefty"),
  ];
  el.querySelectorAll(".rg-bar label span").forEach((s, i) => {
    s.textContent = lbls[i];
  });
  const scSel = el.querySelector('[data-k="scale"]');
  scSel.options[1].textContent = tr("Minör Pentatonik", "Minor Pent.");
  scSel.options[2].textContent = tr("Majör", "Major");
  scSel.options[3].textContent = tr("Doğal Minör", "Natural Minor");
  const lbSel = el.querySelector('[data-k="label"]');
  lbSel.options[0].textContent = tr("Nota", "Note");
  lbSel.options[1].textContent = tr("Parmak", "Finger");
  const cpSel = el.querySelector('[data-k="capo"]');
  for (let i = 0; i <= 12; i++)
    cpSel.add(new Option(i ? String(i) : "-", String(i)));
  const rtSel = el.querySelector('[data-k="root"]');
  NOTES.forEach((n, i) => rtSel.add(new Option(n, String(i))));

  el.querySelectorAll("[data-k]").forEach((inp) => {
    const k = inp.dataset.k;
    if (
      inp.type !== "checkbox" &&
      !Array.from(inp.options).some((o) => o.value === String(st[k]))
    )
      st[k] = def[k];
    if (inp.type === "checkbox") inp.checked = !!st[k];
    else {
      inp.value = String(st[k]);
      if (["frets", "capo", "root"].includes(k)) st[k] = +inp.value;
    }
    inp.addEventListener("change", () => {
      st[k] =
        inp.type === "checkbox"
          ? inp.checked
          : ["frets", "capo", "root"].includes(k)
            ? +inp.value
            : inp.value;
      if (k === "tuning") customTuning = null;
      save();
      render();
      document.dispatchEvent(new Event("academy-frets"));
    });
  });

  const svgEl = (tag, attrs = {}, text) => {
    const n = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, String(v));
    if (text != null) n.textContent = text;
    return n;
  };

  let updateDots;
  const render = () => {
    const F = st.frets === 24 ? 24 : 22,
      capo = st.capo | 0,
      lefty = !!st.lefty;
    const tun = customTuning || TUNINGS[st.tuning] || TUNINGS.std;
    const W = F === 24 ? 1140 : 1060,
      H = 196,
      padL = 44,
      padR = 22,
      top = 24,
      bot = 164;
    const span = W - padL - padR,
      denom = 1 - Math.pow(2, -F / 12);
    const fx = (f) => {
      const r = f <= 0 ? 0 : (1 - Math.pow(2, -f / 12)) / denom;
      return lefty ? W - padL - r * span : padL + r * span;
    };
    const sy = (s) => top + ((s - 1) / 5) * (bot - top);
    const svg = svgEl("svg", {
      viewBox: `0 0 ${W} ${H}`,
      width: W,
      height: H,
      role: "group",
      "aria-label": tr("Gitar Klavyesi", "Guitar Fretboard"),
    });
    const defs = svgEl("defs");
    const wg = svgEl("linearGradient", {
      id: "rg-wood",
      x1: 0,
      y1: 0,
      x2: 0,
      y2: 1,
    });
    [
      ["0%", "#3d2314"],
      ["45%", "#2b170d"],
      ["100%", "#1e0f08"],
    ].forEach(([o, c]) =>
      wg.appendChild(svgEl("stop", { offset: o, "stop-color": c })),
    );
    defs.appendChild(wg);
    const grain = svgEl("pattern", {
      id: "rg-grain",
      width: 180,
      height: 34,
      patternUnits: "userSpaceOnUse",
    });
    for (let i = 0; i < 12; i++) {
      const y = i * 2.8;
      grain.appendChild(
        svgEl("path", {
          d:
            "M0 " +
            y +
            " C60 " +
            (y + (i % 4)) +
            " 120 " +
            (y - (i % 5)) +
            " 180 " +
            y,
          stroke: i % 2 ? "#fbc998" : "#100702",
          "stroke-width": 0.5 + (i % 3) * 0.35,
          opacity: 0.12,
          fill: "none",
        }),
      );
    }
    defs.appendChild(grain);
    svg.appendChild(defs);

    const bx = Math.min(fx(0), fx(F)),
      bw = Math.abs(fx(F) - fx(0));
    svg.appendChild(
      svgEl("rect", {
        x: bx,
        y: top - 10,
        width: bw,
        height: bot - top + 20,
        rx: 4,
        fill: "url(#rg-wood)",
        stroke: "#5a3a24",
        "stroke-width": 2,
      }),
    );
    const texture = svg.lastElementChild.cloneNode(false);
    texture.setAttribute("fill", "url(#rg-grain)");
    svg.appendChild(texture);
    INLAYS.filter((f) => f <= F).forEach((f) => {
      const cx = (fx(f - 1) + fx(f)) / 2;
      const ys =
        f === 12 || f === 24
          ? [top + (bot - top) * 0.28, top + (bot - top) * 0.72]
          : [(top + bot) / 2];
      ys.forEach((cy) =>
        svg.appendChild(
          svgEl("circle", { cx, cy, r: 5.5, fill: "#e8dcc4", opacity: 0.72 }),
        ),
      );
    });
    for (let f = 0; f <= F; f++) {
      const x = fx(f),
        nut = f === 0;
      svg.appendChild(
        svgEl("line", {
          x1: x,
          y1: top - 10,
          x2: x,
          y2: bot + 10,
          stroke: nut ? "#f0e2c6" : "#c9b99b",
          "stroke-width": nut ? 6 : 2.2,
        }),
      );
      if (!nut)
        svg.appendChild(
          svgEl("line", {
            x1: x - 0.65,
            x2: x - 0.65,
            y1: top - 10,
            y2: bot + 10,
            stroke: "#fffcea",
            "stroke-width": 0.8,
          }),
        );
      if (f > 0)
        svg.appendChild(
          svgEl(
            "text",
            {
              x: (fx(f - 1) + x) / 2,
              y: bot + 25,
              "text-anchor": "middle",
              fill: "#b9a892",
              "font-size": 10,
            },
            String(f),
          ),
        );
    }
    if (capo > 0 && capo <= F) {
      const cx = (fx(capo - 1) + fx(capo)) / 2;
      svg.appendChild(
        svgEl("rect", {
          x: cx - 4,
          y: top - 14,
          width: 8,
          height: bot - top + 28,
          rx: 3,
          fill: "#d97724",
          stroke: "#f4e9d8",
          "stroke-width": 1,
        }),
      );
    }
    for (let s = 1; s <= 6; s++) {
      const y = sy(s),
        sw = 0.8 + (s - 1) * 0.36;
      svg.appendChild(
        svgEl("line", {
          x1: Math.min(fx(0), fx(F)) - (lefty ? 0 : 12),
          y1: y,
          x2: Math.max(fx(0), fx(F)) + (lefty ? 12 : 0),
          y2: y,
          stroke: s > 3 ? "#c89d66" : "#dfd8cc",
          "stroke-width": sw,
        }),
      );
      const openX = lefty ? W - padL + 22 : padL - 22;
      svg.appendChild(
        svgEl(
          "text",
          {
            x: openX,
            y: y + 4,
            "text-anchor": "middle",
            fill: "#f4e9d8",
            "font-size": 11,
            "font-weight": 700,
          },
          NOTES[(tun[s - 1] + capo) % 12],
        ),
      );
    }

    const scaleSet = SCALES[st.scale]
      ? new Set(SCALES[st.scale].map((v) => (st.root + v) % 12))
      : null;
    const chordMap = new Map(
      (CHORDS[st.chord] || []).map(([s, f, fn]) => [`${s}:${f + capo}`, fn]),
    );
    const dot = (x, y, fill, stroke, txt, r = 9.5, layer = svg) => {
      layer.appendChild(
        svgEl("circle", {
          cx: x,
          cy: y,
          class: "rg-note",
          r,
          fill,
          stroke,
          "pointer-events": "none",
          "stroke-width": 1.6,
        }),
      );
      layer.appendChild(
        svgEl(
          "text",
          {
            x,
            y: y + 3.5,
            "text-anchor": "middle",
            fill: "#140e0a",
            "font-size": 9.5,
            "font-weight": 700,
            "pointer-events": "none",
          },
          txt,
        ),
      );
    };

    for (let s = 1; s <= 6; s++) {
      const y = sy(s);
      for (let f = 0; f <= F; f++) {
        const midi = tun[s - 1] + Math.max(f, capo),
          pc = midi % 12,
          key = `${s}:${f}`;
        const x =
          f === 0 ? (lefty ? fx(0) + 22 : fx(0) - 22) : (fx(f - 1) + fx(f)) / 2;
        const hitW = f === 0 ? 22 : Math.abs(fx(f) - fx(f - 1));
        const hit = svgEl("rect", {
          class: "rg-hit",
          x: x - hitW / 2,
          y: y - 12,
          width: hitW,
          height: 24,
        });
        if (f < capo) continue;
        hit.setAttribute("role", "button");
        hit.setAttribute(
          "aria-label",
          s +
            tr(". tel, ", " string, ") +
            f +
            tr(". perde ", " fret ") +
            NOTES[pc],
        );
        hit.setAttribute("tabindex", s === 1 && f === capo ? "0" : "-1");
        hit.onkeydown = (e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            hit.dispatchEvent(new Event("click"));
            return;
          }
          const dir = lefty ? -1 : 1;
          const move = {
            ArrowLeft: -dir,
            ArrowRight: dir,
            ArrowUp: -(F - capo + 1),
            ArrowDown: F - capo + 1,
          }[e.key];
          if (!move) return;
          e.preventDefault();
          if ((f === capo && move === -1) || (f === F && move === 1)) return;
          const next =
            svg.querySelectorAll(".rg-hit")[
              (s - 1) * (F - capo + 1) + f - capo + move
            ];
          if (next) {
            hit.setAttribute("tabindex", "-1");
            next.setAttribute("tabindex", "0");
            next.focus();
          }
        };
        hit.addEventListener("click", () => {
          pluck(midi);
          const p = svgEl("circle", {
            cx: x,
            cy: y,
            r: 10,
            fill: "none",
            stroke: "#f7c873",
            "stroke-width": 2,
            class: "rg-pulse",
            "pointer-events": "none",
          });
          svg.appendChild(p);
          setTimeout(() => p.remove(), 360);
        });
        svg.appendChild(hit);

        if (scaleSet && scaleSet.has(pc))
          dot(
            x,
            y,
            pc === st.root ? "#e08a3c" : "#528f8b",
            "#f4e9d8",
            NOTES[pc],
            8.5,
          );
        if (chordMap.has(key)) {
          const fn = chordMap.get(key),
            txt = st.label === "finger" && fn ? String(fn) : NOTES[pc];
          dot(x, y, "#d9534f", "#fff3e0", txt, 10);
        }
      }
    }
    scroll.replaceChildren(svg);
    const layer = svgEl("g", { class: "rg-current" });
    svg.appendChild(layer);
    updateDots = () => {
      layer.replaceChildren();
      const base = Math.min(
        ...activeNotes.filter((n) => n.fret).map((n) => n.fret),
      );
      let warned = false;
      for (const note of activeNotes) {
        const f = note.fret + capo;
        if (f > F) {
          if (warned) continue;
          warned = true;
          layer.appendChild(
            svgEl(
              "text",
              {
                x: W / 2,
                "text-anchor": "middle",
                y: 11,
                fill: "#ffce83",
                "font-size": 11,
              },
              tr("Perde sınırı aşıldı", "Outside fret range"),
            ),
          );
          continue;
        }
        const x = f ? (fx(f - 1) + fx(f)) / 2 : fx(0) + (lefty ? 22 : -22);
        const finger = 1 + note.fret - base;
        dot(
          x,
          sy(note.string),
          "#f7c873",
          "#ffffff",
          st.label === "finger" && note.fret && finger <= 4
            ? String(finger)
            : NOTES[(tun[note.string - 1] + f) % 12],
          10.5,
          layer,
        );
      }
      if (activeNotes.length) {
        const x = fx(Math.min(F, activeNotes[0].fret + capo));
        if (
          x < scroll.scrollLeft + 36 ||
          x > scroll.scrollLeft + scroll.clientWidth - 36
        )
          scroll.scrollLeft = x - scroll.clientWidth / 2;
      }
    };
    updateDots();
  };

  render();
  return (notes = [], tuning) => {
    const prior = customTuning;
    activeNotes = Array.isArray(notes) ? notes : [];
    if (Array.isArray(tuning) && tuning.length === 6) {
      customTuning =
        st.tuning !== "std"
          ? null
          : tuning[0] < tuning[5]
            ? [...tuning].reverse()
            : [...tuning];
    } else customTuning = null;
    if (String(customTuning) !== String(prior)) render();
    else updateDots();
  };
}
