const KEY = "ritim_izi_rig_v1";
const LAYOUTS = ["HSS", "SSS", "HH", "HSH", "SS"];
const GAUGES = [
  ".008-.038",
  ".009-.042",
  ".009-.046",
  ".010-.046",
  ".010-.052",
  ".011-.049",
];
const TUNINGS = [
  "E Standard",
  "Eb Standard",
  "D Standard",
  "Drop D",
  "Drop C",
  "Open G",
  "DADGAD",
];
const POS_EN = ["Bridge", "Bridge+Mid", "Middle", "Mid+Neck", "Neck"];
const DEFAULT_RIG = Object.freeze({
  id: "mooer-msc11-pro",
  name: "Mooer MSC11 Pro",
  frets: 22,
  layout: "HSS",
  pickup: 1,
  strings: ".009-.042",
  tuning: "E Standard",
  calibrationMs: 0,
});
const I18N = {
  en: {
    title: "Guitar Rig Profiles",
    profile: "Active Profile",
    add: "New",
    del: "Delete",
    name: "Guitar Model",
    frets: "Frets",
    layout: "Pickup Layout",
    strings: "Strings Gauge",
    tuning: "Tuning",
    cal: "Calibration (ms)",
    selector: "5-Way Pickup Selector",
    save: "Save",
    apply: "Apply delay",
    exp: "Export Tone JSON",
    copy: "Copy JSON",
    pos: POS_EN,
    custom: "Custom Guitar",
    saved: "Profile saved.",
    added: "Profile created.",
    removed: "Profile deleted.",
    applied: "Applied to Offset: ",
    missingDelay: "Offset element not found.",
    exported: "Equipment JSON exported.",
    copied: "Equipment JSON copied.",
    copyErr: "Clipboard unavailable.",
    errName: "Model name required (1-60 chars).",
    errFrets: "Frets must be 12-36.",
    errLayout: "Invalid pickup layout.",
    errStrings: "Valid gauge required (e.g. .009-.042).",
    errTuning: "Tuning required (1-40 chars).",
    errCal: "Calibration must be 0 to 350 ms.",
  },
  tr: {
    title: "Gitar Ekipman Profilleri",
    profile: "Aktif Profil",
    add: "Yeni",
    del: "Sil",
    name: "Gitar Modeli",
    frets: "Perde Sayısı",
    layout: "Manyetik Düzeni",
    strings: "Tel Kalınlığı",
    tuning: "Akort",
    cal: "Kalibrasyon (ms)",
    selector: "5 Yollu Manyetik Seçici",
    save: "Kaydet",
    apply: "Gecikmeyi uygula",
    exp: "Ekipmanı indir (JSON)",
    copy: "JSON Kopyala",
    pos: ["Köprü", "Köprü+Orta", "Orta", "Orta+Sap", "Sap"],
    custom: "Özel Gitar",
    saved: "Profil kaydedildi.",
    added: "Profil oluşturuldu.",
    removed: "Profil silindi.",
    applied: "Offset uygulandı: ",
    missingDelay: "Offset öğesi bulunamadı.",
    exported: "Ekipman JSON indirildi.",
    copied: "Ekipman JSON kopyalandı.",
    copyErr: "Pano kullanılamıyor.",
    errName: "Model adı gerekli (1-60 karakter).",
    errFrets: "Perde sayısı 12-36 tam sayı olmalı.",
    errLayout: "Geçersiz manyetik düzeni.",
    errStrings: "Geçerli tel kalınlığı girin (örn. .009-.042).",
    errTuning: "Akort gerekli (1-40 karakter).",
    errCal: "Kalibrasyon 0 ile 350 ms arası olmalı.",
  },
};

const lang = () =>
  /^tr\b/i.test(document.documentElement?.lang || "") ? "tr" : "en";
const tr = (k) => I18N[lang()][k];
const uid = () =>
  `rig-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;

function el(tag, attrs = {}, ...kids) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs))
    if (v != null && k !== "style") n.setAttribute(k, String(v));
  if (
    kids.length === 1 &&
    (typeof kids[0] === "string" || typeof kids[0] === "number")
  )
    n.textContent = String(kids[0]);
  else
    for (const c of kids)
      if (c != null)
        n.append(
          typeof c === "object" ? c : document.createTextNode(String(c)),
        );
  return n;
}

function validate(raw, idFallback) {
  const err = {};
  const name = typeof raw?.name === "string" ? raw.name.trim() : "";
  if (!name || name.length > 60) err.name = "errName";
  const frets =
    typeof raw?.frets === "number" ||
    (typeof raw?.frets === "string" && raw.frets.trim())
      ? Number(raw.frets)
      : NaN;
  if (!Number.isInteger(frets) || frets < 12 || frets > 36)
    err.frets = "errFrets";
  const layout = LAYOUTS.includes(raw?.layout) ? raw.layout : "";
  if (!layout) err.layout = "errLayout";
  const p = Number(raw?.pickup);
  const pickup = Number.isInteger(p) && p >= 1 && p <= 5 ? p : 1;
  const strings = typeof raw?.strings === "string" ? raw.strings.trim() : "";
  if (!strings || strings.length > 30 || !/^[\d./\-\sA-Za-z]+$/.test(strings))
    err.strings = "errStrings";
  const tuning = typeof raw?.tuning === "string" ? raw.tuning.trim() : "";
  if (!tuning || tuning.length > 40) err.tuning = "errTuning";
  const cRaw = raw?.calibrationMs;
  const cal =
    typeof cRaw === "number" || (typeof cRaw === "string" && cRaw.trim())
      ? Number(cRaw)
      : NaN;
  if (!Number.isFinite(cal) || cal < 0 || cal > 350)
    err.calibrationMs = "errCal";
  const id =
    typeof raw?.id === "string" && /^[\w-]{1,48}$/.test(raw.id)
      ? raw.id
      : idFallback;
  return {
    ok: !Object.keys(err).length,
    err,
    value: {
      id,
      name,
      frets,
      layout,
      pickup,
      strings,
      tuning,
      calibrationMs: Math.round(cal),
    },
  };
}

function load() {
  try {
    const parsed = JSON.parse(localStorage.getItem(KEY) || "");
    const seen = new Set();
    const list = (Array.isArray(parsed?.profiles) ? parsed.profiles : [])
      .slice(0, 24)
      .map((x) => validate(x, uid()))
      .filter((r) => r.ok && !seen.has(r.value.id) && seen.add(r.value.id))
      .map((r) => r.value);
    if (list.length)
      return {
        activeId: list.some((p) => p.id === parsed.activeId)
          ? parsed.activeId
          : list[0].id,
        profiles: list,
      };
  } catch {}
  return { activeId: DEFAULT_RIG.id, profiles: [{ ...DEFAULT_RIG }] };
}

let state = load();
const subs = new Set();
const mounts = new WeakMap();
let seq = 0;
let temporary = false;
const persist = () => {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
    temporary = false;
  } catch {
    temporary = true;
  }
};
const notify = () => subs.forEach((fn) => fn());
const current = () =>
  state.profiles.find((p) => p.id === state.activeId) || state.profiles[0];

export function activeRig() {
  const p = current();
  return { ...p, pickup: Number(p.pickup) };
}

export function setPickup(position) {
  if (
    typeof position !== "number" &&
    (typeof position !== "string" || !position.trim())
  )
    return null;
  const n = Number(position);
  if (!Number.isInteger(n) || n < 1 || n > 5) return null;
  const p = current();
  if (p.pickup !== n) {
    p.pickup = n;
    persist();
    notify();
  }
  return activeRig();
}

export const equipmentJson = (p) =>
  JSON.stringify(
    {
      format: "auto-guitar-tone-equipment",
      version: 1,
      exportedAt: new Date().toISOString(),
      equipment: {
        name: p.name,
        frets: p.frets,
        pickupLayout: p.layout,
        pickup: p.pickup,
        pickupPosition: POS_EN[p.pickup - 1],
        stringsGauge: p.strings,
        tuning: p.tuning,
        calibrationMs: p.calibrationMs,
      },
    },
    null,
    2,
  );

export function mountRig(root) {
  if (!(root instanceof Element))
    throw new TypeError("mountRig requires an Element");
  mounts.get(root)?.();
  const px = `rig${++seq}-`;
  const heading = el("h2", { id: `${px}h` });
  const profLbl = el("label", { for: `${px}prof` });
  const profSel = el("select", { id: `${px}prof` });
  const addBtn = el("button", { type: "button" });
  const delBtn = el("button", { type: "button" });
  const gaugeList = el(
    "datalist",
    { id: `${px}gl` },
    ...GAUGES.map((g) => el("option", { value: g })),
  );
  const tuneList = el(
    "datalist",
    { id: `${px}tl` },
    ...TUNINGS.map((t) => el("option", { value: t })),
  );
  const inputs = {
    name: el("input", {
      id: `${px}name`,
      type: "text",
      maxlength: 60,
      required: "",
    }),
    frets: el("input", {
      id: `${px}frets`,
      type: "number",
      min: 12,
      max: 36,
      step: 1,
      required: "",
    }),
    layout: el(
      "select",
      { id: `${px}layout` },
      ...LAYOUTS.map((l) => el("option", { value: l }, l)),
    ),
    strings: el("input", {
      id: `${px}strings`,
      type: "text",
      maxlength: 30,
      list: `${px}gl`,
      required: "",
    }),
    tuning: el("input", {
      id: `${px}tuning`,
      type: "text",
      maxlength: 40,
      list: `${px}tl`,
      required: "",
    }),
    calibrationMs: el("input", {
      id: `${px}cal`,
      type: "number",
      min: 0,
      max: 350,
      step: 1,
      required: "",
    }),
  };
  const labels = Object.fromEntries(
    Object.keys(inputs).map((k) => [k, el("label", { for: inputs[k].id })]),
  );
  const legend = el("legend");
  const posBtns = [1, 2, 3, 4, 5].map((pos) =>
    el("button", { type: "button", role: "radio", "data-pos": pos }),
  );
  const radioGroup = el(
    "div",
    { class: "sx-row", role: "radiogroup", "aria-labelledby": `${px}lg` },
    ...posBtns,
  );
  legend.id = `${px}lg`;
  const saveBtn = el("button", { type: "submit" });
  const applyBtn = el("button", { type: "button" });
  const expBtn = el("button", { type: "button" });
  const copyBtn = el("button", { type: "button" });
  const status = el("output", { role: "status", "aria-live": "polite" });
  const form = el(
    "form",
    { novalidate: "" },
    el(
      "div",
      { class: "sx-grid" },
      ...Object.keys(inputs).map((k) => el("div", {}, labels[k], inputs[k])),
    ),
    el("fieldset", {}, legend, radioGroup),
    el("div", { class: "sx-row" }, saveBtn, applyBtn, expBtn, copyBtn),
  );
  const setStatus = (msg) => {
    status.textContent = [
      msg,
      temporary
        ? lang() === "tr"
          ? "Depolama kapalı. Profil sadece bu sekmede geçerli."
          : "Storage unavailable. Profile only available in this tab."
        : "",
    ]
      .filter(Boolean)
      .join(" ");
  };
  const syncProfiles = () => {
    profSel.replaceChildren(
      ...state.profiles.map((p) => el("option", { value: p.id }, p.name)),
    );
    profSel.value = state.activeId;
    addBtn.disabled = state.profiles.length >= 24;
    delBtn.disabled = state.profiles.length <= 1;
  };
  const syncFields = () => {
    const p = current();
    for (const [k, inp] of Object.entries(inputs)) {
      inp.value = String(p[k]);
      inp.removeAttribute("aria-invalid");
    }
  };
  const syncPickup = () => {
    const active = current().pickup;
    const names = tr("pos");
    posBtns.forEach((b, i) => {
      const on = i + 1 === active;
      b.textContent = `${i + 1} · ${names[i]}`;
      b.setAttribute("aria-checked", String(on));
      b.tabIndex = on ? 0 : -1;
      b.toggleAttribute("data-active", on);
    });
  };
  const applyLang = () => {
    heading.textContent = tr("title");
    profLbl.textContent = tr("profile");
    addBtn.textContent = tr("add");
    delBtn.textContent = tr("del");
    labels.name.textContent = tr("name");
    labels.frets.textContent = tr("frets");
    labels.layout.textContent = tr("layout");
    labels.strings.textContent = tr("strings");
    labels.tuning.textContent = tr("tuning");
    labels.calibrationMs.textContent = tr("cal");
    legend.textContent = tr("selector");
    saveBtn.textContent = tr("save");
    applyBtn.textContent = tr("apply");
    expBtn.textContent = tr("exp");
    copyBtn.textContent = tr("copy");
    syncPickup();
  };
  const commit = () => {
    const p = current();
    const res = validate(
      {
        id: p.id,
        pickup: p.pickup,
        name: inputs.name.value,
        frets: inputs.frets.value,
        layout: inputs.layout.value,
        strings: inputs.strings.value,
        tuning: inputs.tuning.value,
        calibrationMs: inputs.calibrationMs.value,
      },
      p.id,
    );
    for (const [k, inp] of Object.entries(inputs)) {
      if (res.err[k]) inp.setAttribute("aria-invalid", "true");
      else inp.removeAttribute("aria-invalid");
    }
    if (!res.ok) {
      setStatus(Object.values(res.err).map(tr).join(" "));
      return false;
    }
    Object.assign(p, res.value);
    persist();
    notify();
    return true;
  };
  let seenId = state.activeId;
  const onStore = () => {
    syncProfiles();
    syncPickup();
    if (state.activeId !== seenId) {
      seenId = state.activeId;
      syncFields();
    }
  };
  profSel.addEventListener("change", () => {
    state.activeId = profSel.value;
    persist();
    notify();
    setStatus("");
  });
  addBtn.addEventListener("click", () => {
    if (state.profiles.length >= 24) return;
    const p = {
      ...DEFAULT_RIG,
      id: uid(),
      name: `${tr("custom")} ${state.profiles.length + 1}`,
    };
    state.profiles.push(p);
    state.activeId = p.id;
    persist();
    notify();
    inputs.name.focus();
    setStatus(tr("added"));
  });
  delBtn.addEventListener("click", () => {
    if (
      state.profiles.length <= 1 ||
      !confirm(
        lang() === "tr"
          ? "Seçili gitar profili silinsin mi?"
          : "Delete this guitar profile?",
      )
    )
      return;
    state.profiles = state.profiles.filter((p) => p.id !== state.activeId);
    state.activeId = state.profiles[0].id;
    persist();
    notify();
    setStatus(tr("removed"));
  });
  posBtns.forEach((b, i) =>
    b.addEventListener("click", () => setPickup(i + 1)),
  );
  radioGroup.addEventListener("keydown", (e) => {
    const cur = current().pickup;
    const next =
      e.key === "ArrowRight" || e.key === "ArrowDown"
        ? (cur % 5) + 1
        : e.key === "ArrowLeft" || e.key === "ArrowUp"
          ? ((cur + 3) % 5) + 1
          : e.key === "Home"
            ? 1
            : e.key === "End"
              ? 5
              : 0;
    if (!next) return;
    e.preventDefault();
    setPickup(next);
    posBtns[next - 1].focus();
  });
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    if (commit()) setStatus(tr("saved"));
  });
  applyBtn.addEventListener("click", () => {
    const raw = inputs.calibrationMs.value;
    const ms = raw.trim() ? Number(raw) : NaN;
    if (!raw.trim() || !Number.isFinite(ms) || ms < 0 || ms > 350) {
      inputs.calibrationMs.setAttribute("aria-invalid", "true");
      return setStatus(tr("errCal"));
    }
    inputs.calibrationMs.removeAttribute("aria-invalid");
    const rounded = Math.round(ms);
    inputs.calibrationMs.value = String(rounded);
    current().calibrationMs = rounded;
    persist();
    notify();
    const target = document.getElementById("manualDelay");
    if (!target || !("value" in target)) return setStatus(tr("missingDelay"));
    const lo =
      target.min !== "" && Number.isFinite(Number(target.min))
        ? Number(target.min)
        : -Infinity;
    const hi =
      target.max !== "" && Number.isFinite(Number(target.max))
        ? Number(target.max)
        : Infinity;
    const applied = Math.min(hi, Math.max(lo, rounded));
    target.value = String(applied);
    target.dispatchEvent(new Event("change", { bubbles: true }));
    setStatus(`${tr("applied")}${applied} ms`);
  });
  expBtn.addEventListener("click", () => {
    if (!commit()) return;
    const rig = activeRig();
    const slug =
      rig.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "") || "guitar-rig";
    const url = URL.createObjectURL(
      new Blob([equipmentJson(rig)], { type: "application/json" }),
    );
    el("a", { href: url, download: `${slug}-auto-guitar-tone.json` }).click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setStatus(tr("exported"));
  });
  copyBtn.addEventListener("click", () => {
    if (!commit()) return;
    if (!navigator.clipboard?.writeText) return setStatus(tr("copyErr"));
    navigator.clipboard.writeText(equipmentJson(activeRig())).then(
      () => setStatus(tr("copied")),
      () => setStatus(tr("copyErr")),
    );
  });
  const mo = new MutationObserver(applyLang);
  mo.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["lang"],
  });
  subs.add(onStore);
  root.replaceChildren(
    el(
      "section",
      { "aria-labelledby": `${px}h` },
      heading,
      el("div", { class: "sx-row" }, profLbl, profSel, addBtn, delBtn),
      form,
      status,
      gaugeList,
      tuneList,
    ),
  );
  syncProfiles();
  syncFields();
  applyLang();
  const dispose = () => {
    subs.delete(onStore);
    mo.disconnect();
    if (mounts.get(root) === dispose) mounts.delete(root);
    root.replaceChildren();
  };
  mounts.set(root, dispose);
  return dispose;
}
