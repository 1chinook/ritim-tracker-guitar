const NS = "http://www.w3.org/2000/svg";
const el = (d, tag, cls, txt) => {
  const n = d.createElement(tag);
  if (cls) n.className = cls;
  if (txt != null) n.textContent = txt;
  return n;
};
const sv = (d, tag, a) => {
  const n = d.createElementNS(NS, tag);
  for (const k in a) n.setAttribute(k, a[k]);
  return n;
};
const CSS = `
.ps-transport{box-sizing:border-box;width:100%;min-width:260px;max-width:900px;height:56px;padding:0 clamp(5px,1.8%,14px);display:flex;align-items:center;justify-content:space-between;gap:clamp(4px,1.5%,16px);border-radius:6px;border:1px solid #3c4249;background:repeating-linear-gradient(90deg,rgba(255,255,255,.018) 0 1px,transparent 1px 3px),linear-gradient(180deg,#2e3237 0%,#1d2024 52%,#141619 100%);box-shadow:inset 0 1px 0 rgba(255,255,255,.12),inset 0 -1px 0 rgba(0,0,0,.7),0 2px 6px rgba(0,0,0,.45);color:#72e8c8;font-family:system-ui,-apple-system,sans-serif;overflow:hidden;user-select:none}
.ps-transport *{box-sizing:border-box}
.ps-transport .ps-cnt{flex:0 0 auto;display:flex;flex-direction:column;align-items:center;gap:2px}
.ps-transport .ps-drums{display:flex;align-items:center;padding:2px 3px;border-radius:3px;background:#080a0c;border:1px solid #3a4047;box-shadow:inset 0 2px 5px #000,0 1px 0 rgba(255,255,255,.06)}
.ps-transport .ps-d{width:13px;height:24px;margin:0 .5px;border-radius:2px;text-align:center;font:700 14px/24px ui-monospace,'Cascadia Mono',Consolas,monospace;font-variant-numeric:tabular-nums;color:#ffb74d;text-shadow:0 0 6px rgba(255,183,77,.45);background:linear-gradient(180deg,#07090b 0%,#1c2026 24%,#282d34 50%,#15181d 76%,#07090b 100%);box-shadow:inset 0 1px 0 rgba(255,255,255,.08),inset 0 -1px 0 rgba(0,0,0,.85)}
.ps-transport .ps-sep{width:5px;text-align:center;font:700 12px/24px ui-monospace,monospace;color:#72e8c8;opacity:.8}
.ps-transport.is-play .ps-sep{color:#ffb74d;opacity:1}
.ps-transport .ps-lbl{font:600 7px/1 system-ui,sans-serif;letter-spacing:.08em;color:#72e8c8;opacity:.76;text-transform:uppercase}
.ps-transport .ps-bay{flex:1 1 70px;min-width:68px;max-width:380px;height:42px;position:relative;display:flex;align-items:center;justify-content:space-evenly;border-radius:4px;border:1px solid #363c43;background:radial-gradient(ellipse at 50% 45%,#171b20 0%,#0a0c0f 100%);box-shadow:inset 0 2px 6px rgba(0,0,0,.92),0 1px 0 rgba(255,255,255,.06);overflow:hidden}
.ps-transport.is-play .ps-bay{border-color:#446660}
.ps-transport .ps-bay::before{content:'';position:absolute;left:15%;right:15%;top:50%;height:9px;transform:translateY(-50%);background:linear-gradient(180deg,rgba(114,232,200,.08),#13100e 25%,#13100e 75%,rgba(114,232,200,.08));border-top:1px solid rgba(255,183,77,.14);border-bottom:1px solid rgba(255,183,77,.14)}
.ps-transport .ps-reel{width:29px;height:29px;position:relative;z-index:1;flex:0 0 auto;will-change:transform}
.ps-transport .ps-vu{flex:0 1 108px;min-width:66px;height:42px;border-radius:4px;border:1px solid #383e45;background:radial-gradient(ellipse at 50% 92%,rgba(255,183,77,.15),#0c0f12 72%);box-shadow:inset 0 2px 6px rgba(0,0,0,.92),0 1px 0 rgba(255,255,255,.06);overflow:hidden}
.ps-transport.is-peak .ps-vu{border-color:#8a6230;background:radial-gradient(ellipse at 50% 92%,rgba(255,165,64,.26),#0d0f12 72%)}
.ps-transport .ps-vu svg{width:100%;height:100%;display:block}
.ps-transport .ps-rec{flex:0 0 auto;min-width:26px;display:flex;flex-direction:column;align-items:center;gap:3px}
.ps-transport .ps-led{width:13px;height:13px;border-radius:50%;border:1.5px solid #484e56;background:radial-gradient(circle at 35% 30%,#6b352a,#2a120f 65%,#140807);box-shadow:inset 0 1px 2px rgba(255,255,255,.16),0 1px 0 rgba(255,255,255,.07);transition:background .12s,box-shadow .12s}
.ps-transport.is-rec .ps-led{border-color:#ffb74d;background:radial-gradient(circle at 35% 30%,#fff1c2,#ff9d3b 38%,#e03a24 85%);box-shadow:0 0 8px #ff6b35,0 0 14px rgba(255,183,77,.55),inset 0 1px 2px rgba(255,255,255,.65);animation:ps-rec-pulse 1.1s ease-in-out infinite}
.ps-transport.is-rec .ps-rec .ps-lbl{color:#ffb74d;opacity:1}
@keyframes ps-rec-pulse{0%,100%{opacity:1}50%{opacity:.68}}
@media (prefers-reduced-motion:reduce){.ps-transport,.ps-transport *{animation:none!important;transition:none!important}}`;
function makeReel(doc) {
  const s = sv(doc, "svg", {
    viewBox: "0 0 36 36",
    class: "ps-reel",
    "aria-hidden": "true",
  });
  const cut =
    "M13.2 11.85L10.86 8.86A11.6 11.6 0 0125.14 8.86L22.8 11.85A7.8 7.8 0 0013.2 11.85Z";
  s.append(
    sv(doc, "circle", {
      cx: 18,
      cy: 18,
      r: 16.5,
      fill: "#171311",
      stroke: "#2c2723",
      "stroke-width": 0.8,
    }),
    sv(doc, "circle", {
      cx: 18,
      cy: 18,
      r: 14.4,
      fill: "none",
      stroke: "#24201c",
      "stroke-width": 0.7,
    }),
    sv(doc, "circle", {
      cx: 18,
      cy: 18,
      r: 12.6,
      fill: "#2c3239",
      stroke: "#72e8c8",
      "stroke-width": 0.7,
      "stroke-opacity": 0.72,
    }),
    ...[0, 120, 240].map((a) =>
      sv(doc, "path", {
        d: cut,
        fill: "#0f1113",
        stroke: "#1c2126",
        "stroke-width": 0.5,
        transform: `rotate(${a} 18 18)`,
      }),
    ),
    sv(doc, "circle", {
      cx: 18,
      cy: 18,
      r: 6.8,
      fill: "#1b2025",
      stroke: "#72e8c8",
      "stroke-width": 0.6,
      "stroke-opacity": 0.55,
    }),
    sv(doc, "circle", {
      cx: 18,
      cy: 18,
      r: 5.1,
      fill: "none",
      stroke: "#d8e3e7",
      "stroke-width": 1.7,
      "stroke-dasharray": "1.8 3.54",
    }),
    sv(doc, "circle", { cx: 18, cy: 18, r: 3.4, fill: "#0a0c0e" }),
    sv(doc, "circle", { cx: 18, cy: 18, r: 1.2, fill: "#ffb74d" }),
  );
  return s;
}
function makeVu(doc) {
  const s = sv(doc, "svg", { viewBox: "0 0 88 40", "aria-hidden": "true" });
  s.append(
    sv(doc, "path", {
      d: "M18.7 20.3A34 34 0 0162 14.2",
      fill: "none",
      stroke: "#72e8c8",
      "stroke-width": 1.5,
      "stroke-opacity": 0.8,
    }),
    sv(doc, "path", {
      d: "M62 14.2A34 34 0 0169.3 20.3",
      fill: "none",
      stroke: "#ffb74d",
      "stroke-width": 2.2,
    }),
  );
  for (let i = 0; i <= 12; i++) {
    const a = ((-48 + i * 8) * Math.PI) / 180,
      r2 = i % 2 ? 36.4 : 38.2;
    s.append(
      sv(doc, "line", {
        x1: (44 + 34 * Math.sin(a)).toFixed(1),
        y1: (43 - 34 * Math.cos(a)).toFixed(1),
        x2: (44 + r2 * Math.sin(a)).toFixed(1),
        y2: (43 - r2 * Math.cos(a)).toFixed(1),
        stroke: i >= 10 ? "#ffb74d" : "#72e8c8",
        "stroke-width": i % 2 ? 0.8 : 1.2,
        "stroke-opacity": i >= 10 ? 0.95 : 0.75,
      }),
    );
  }
  const txt = sv(doc, "text", {
    x: 44,
    y: 31,
    "text-anchor": "middle",
    fill: "#72e8c8",
    "font-size": 7,
    "font-weight": 700,
    "letter-spacing": 1.2,
    opacity: 0.75,
  });
  txt.textContent = "VU";
  const needle = sv(doc, "line", {
    x1: 44,
    y1: 43,
    x2: 44,
    y2: 11,
    stroke: "#ffb74d",
    "stroke-width": 1.6,
    "stroke-linecap": "round",
  });
  s.append(
    txt,
    needle,
    sv(doc, "circle", {
      cx: 44,
      cy: 43,
      r: 5,
      fill: "#23272c",
      stroke: "#72e8c8",
      "stroke-width": 0.9,
    }),
    sv(doc, "circle", { cx: 44, cy: 43, r: 1.8, fill: "#ffb74d" }),
  );
  return { svg: s, needle };
}
export function transport(root, tr = (t) => t) {
  if (!root) throw new TypeError("transport: root required");
  const doc = root.ownerDocument,
    t = typeof tr === "function" ? tr : (s) => s;
  const wrap = el(doc, "div", "ps-transport");
  wrap.setAttribute("role", "region");
  wrap.setAttribute(
    "aria-label",
    t("Analog kayıt göstergesi", "Analog tape transport"),
  );
  const cnt = el(doc, "div", "ps-cnt"),
    drums = el(doc, "div", "ps-drums");
  cnt.setAttribute("role", "group");
  cnt.setAttribute("aria-label", t("Süre sayacı", "Time counter"));
  const digitEls = [0, 1, 2, 3].map(() => el(doc, "span", "ps-d", "0")),
    sep = el(doc, "span", "ps-sep", ":");
  sep.setAttribute("aria-hidden", "true");
  drums.append(digitEls[0], digitEls[1], sep, digitEls[2], digitEls[3]);
  cnt.append(drums, el(doc, "span", "ps-lbl", t("DK:SN", "MM:SS")));
  const bay = el(doc, "div", "ps-bay"),
    reelA = makeReel(doc),
    reelB = reelA.cloneNode(true);
  bay.setAttribute("aria-hidden", "true");
  reelB.style.transform = "rotate(38deg)";
  bay.append(reelA, reelB);
  const vuWrap = el(doc, "div", "ps-vu"),
    vu = makeVu(doc);
  vuWrap.setAttribute("role", "img");
  vuWrap.setAttribute(
    "aria-label",
    t("Ses seviyesi VU göstergesi", "VU level meter"),
  );
  vuWrap.append(vu.svg);
  const recWrap = el(doc, "div", "ps-rec"),
    led = el(doc, "span", "ps-led");
  recWrap.setAttribute("role", "status");
  recWrap.append(led, el(doc, "span", "ps-lbl", t("KAYIT", "REC")));
  wrap.append(cnt, bay, vuWrap, recWrap);
  root.replaceChildren(wrap);
  const rn = root.getRootNode?.(),
    host = rn === doc ? doc.head || doc.documentElement : rn || root;
  if (!host.querySelector("#ps-transport-css")) {
    const s = el(doc, "style");
    s.id = "ps-transport-css";
    s.textContent = CSS;
    host.appendChild(s);
  }
  const rm = doc.defaultView?.matchMedia?.("(prefers-reduced-motion: reduce)"),
    digits = [0, 0, 0, 0];
  let prevSec = -1,
    prevDeg = NaN,
    prevRec,
    prevPlay,
    prevPeak,
    angle = 0,
    lastTs = 0;
  function update(seconds, db, recording, playing) {
    const sec =
      Number.isFinite(seconds) && seconds > 0
        ? Math.min(5999, Math.floor(seconds))
        : 0;
    if (sec !== prevSec) {
      prevSec = sec;
      const m = (sec / 60) | 0,
        r = sec % 60,
        n = [(m / 10) | 0, m % 10, (r / 10) | 0, r % 10];
      for (let i = 0; i < 4; i++)
        if (n[i] !== digits[i]) {
          digits[i] = n[i];
          digitEls[i].textContent = String(n[i]);
        }
    }
    const cDb = Number.isFinite(db) ? (db < -60 ? -60 : db > 0 ? 0 : db) : -60,
      deg = Math.round((48 + cDb * 1.6) * 5) / 5,
      peak = cDb >= -3;
    if (deg !== prevDeg) {
      prevDeg = deg;
      vu.needle.setAttribute("transform", `rotate(${deg} 44 43)`);
    }
    if (peak !== prevPeak) {
      prevPeak = peak;
      wrap.classList.toggle("is-peak", peak);
    }
    const rec = Boolean(recording),
      play = Boolean(playing);
    if (rec !== prevRec) {
      prevRec = rec;
      wrap.classList.toggle("is-rec", rec);
      recWrap.setAttribute(
        "aria-label",
        rec
          ? t("Kayıt aktif", "Recording active")
          : t("Kayıt kapalı", "Recording off"),
      );
    }
    if (play !== prevPlay) {
      prevPlay = play;
      wrap.classList.toggle("is-play", play);
      if (!play) lastTs = 0;
    }
    if (play && !rm?.matches) {
      const now = performance.now(),
        dt = lastTs
          ? Math.min(0.1, Math.max(0, (now - lastTs) / 1000))
          : 1 / 60;
      lastTs = now;
      angle = (angle + dt * 96) % 7200; // Both reels return to their starting angles after 20 turns.
      reelA.style.transform = `rotate(${angle.toFixed(1)}deg)`;
      reelB.style.transform = `rotate(${((angle * 1.15 + 38) % 360).toFixed(1)}deg)`;
    }
  }
  update(0, -60, false, false);
  return update;
}
