const STORE_KEY = "sx.bindings.v1";
const LETTERS = "abcdefghijklmnopqrstuvwxyz";
const ACTIONS = [
  { id: "r", key: "r", cc: 64, t: "Kayıt", e: "Record" },
  { id: "p", key: "p", cc: 65, t: "Oynat", e: "Play" },
  { id: "b", key: "b", cc: 66, t: "Başa sar", e: "Rewind" },
  { id: "l", key: "l", cc: 67, t: "Döngü", e: "Loop" },
  { id: "f", key: "f", cc: null, t: "Odak", e: "Focus" },
];
let seq = 0;

const parseKey = (v) => {
  if (typeof v !== "string") return null;
  const s = v.trim().toLowerCase();
  return /^[a-z]$/.test(s) ? s : null;
};

const parseCc = (v) => {
  if (v === "" || v == null || typeof v === "boolean") return null;
  const n =
    typeof v === "number"
      ? v
      : /^\d+$/.test(String(v).trim())
        ? Number(v)
        : NaN;
  return Number.isInteger(n) && n >= 0 && n <= 119 ? n : null;
};

const defaults = () =>
  Object.fromEntries(ACTIONS.map((a) => [a.id, { key: a.key, cc: a.cc }]));

const sanitize = (raw) => {
  const src =
    raw && typeof raw === "object" && !Array.isArray(raw) ? raw : null;
  const out = {};
  const usedKeys = new Set();
  const usedCcs = new Set();
  const ccSet = new Set();

  for (const a of ACTIONS) {
    const entry =
      src &&
      src[a.id] &&
      typeof src[a.id] === "object" &&
      !Array.isArray(src[a.id])
        ? src[a.id]
        : null;
    let key = null;
    let cc;
    if (entry) {
      const k = parseKey(entry.key);
      if (k && !usedKeys.has(k)) {
        key = k;
        usedKeys.add(k);
      }
      if ("cc" in entry && (entry.cc === null || entry.cc === "")) {
        cc = null;
        ccSet.add(a.id);
      } else if ("cc" in entry) {
        const c = parseCc(entry.cc);
        if (c !== null && !usedCcs.has(c)) {
          cc = c;
          usedCcs.add(c);
          ccSet.add(a.id);
        }
      }
    }
    out[a.id] = { key, cc };
  }

  for (const a of ACTIONS) {
    if (!out[a.id].key) {
      let k = !usedKeys.has(a.key) ? a.key : null;
      if (!k) {
        for (const ch of LETTERS) {
          if (!usedKeys.has(ch)) {
            k = ch;
            break;
          }
        }
      }
      out[a.id].key = k;
      usedKeys.add(k);
    }
    if (!ccSet.has(a.id)) {
      if (a.cc !== null && !usedCcs.has(a.cc)) {
        out[a.id].cc = a.cc;
        usedCcs.add(a.cc);
      } else {
        out[a.id].cc = null;
      }
    }
  }
  return out;
};

const load = () => {
  try {
    return sanitize(JSON.parse(localStorage.getItem(STORE_KEY) || "null"));
  } catch {
    return defaults();
  }
};

const save = (state) => {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage errors
  }
};

const eventLetter = (e) => {
  if (!e || !e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || e.isComposing)
    return null;
  if (typeof e.key === "string") {
    const k = e.key.toLowerCase();
    if (/^[a-z]$/.test(k)) return k;
  }
  if (typeof e.code === "string") {
    const m = /^Key([A-Z])$/.exec(e.code);
    if (m) return m[1].toLowerCase();
  }
  return null;
};

const el = (tag, props, ...children) => {
  const node = document.createElement(tag);
  if (props) {
    for (const [k, v] of Object.entries(props)) {
      if (v == null) continue;
      if (k === "className") node.className = v;
      else if (k === "text") node.textContent = v;
      else node.setAttribute(k, String(v));
    }
  }
  for (const ch of children) {
    if (ch != null) node.append(ch);
  }
  return node;
};

export function bindings(root, tr = (_, e) => e) {
  const uid = `sx-bind-${++seq}`;
  const helpId = `${uid}-help`;
  let state = load();
  const keyMap = new Map();
  const ccMap = new Map();
  const inputs = {};
  const labels = Object.fromEntries(ACTIONS.map((a) => [a.id, tr(a.t, a.e)]));

  const help = el("p", { id: helpId });
  const status = el("p", {
    role: "status",
    "aria-live": "polite",
    "aria-atomic": "true",
  });

  const announce = (msg) => {
    status.textContent = msg;
  };

  const sync = () => {
    keyMap.clear();
    ccMap.clear();
    const parts = [];
    for (const a of ACTIONS) {
      const b = state[a.id];
      keyMap.set(b.key, a.id);
      if (b.cc !== null) ccMap.set(b.cc, a.id);
      inputs[a.id].keyInput.value = b.key;
      inputs[a.id].ccInput.value = b.cc === null ? "" : String(b.cc);
      const ccTxt =
        b.cc === null ? tr("CC yok", "no CC") : `${tr("CC", "CC")} ${b.cc}`;
      parts.push(
        `${tr("Alt", "Alt")}+${b.key.toUpperCase()} ${labels[a.id]} (${ccTxt})`,
      );
    }
    help.textContent = `${tr("Etkin kısayollar", "Active shortcuts")}: ${parts.join(" · ")}`;
  };

  const applyKey = (id, raw) => {
    const k = parseKey(raw);
    if (!k) {
      inputs[id].keyInput.value = state[id].key;
      announce(
        tr(
          "Geçersiz tuş: yalnızca a–z harfi girin.",
          "Invalid key: enter a single letter a–z.",
        ),
      );
      return;
    }
    if (k === state[id].key) {
      inputs[id].keyInput.value = k;
      return;
    }
    const other = ACTIONS.find((a) => a.id !== id && state[a.id].key === k);
    if (other) state[other.id].key = state[id].key;
    state[id].key = k;
    save(state);
    sync();
    announce(
      other
        ? `${tr("Tuş çakıştı; diğer eylemle takas edildi:", "Key collided; swapped with:")} ${labels[other.id]}`
        : `${labels[id]}: ${tr("Alt", "Alt")}+${k.toUpperCase()}`,
    );
  };

  const applyCc = (id, input) => {
    if (input.validity && input.validity.badInput) {
      input.value = state[id].cc === null ? "" : String(state[id].cc);
      announce(
        tr(
          "Geçersiz CC: 0–119 arası tam sayı girin veya boş bırakın.",
          "Invalid CC: enter an integer 0–119 or leave blank.",
        ),
      );
      return;
    }
    const raw = input.value.trim();
    if (raw === "") {
      if (state[id].cc === null) return;
      state[id].cc = null;
      save(state);
      sync();
      announce(`${labels[id]}: ${tr("CC kaldırıldı.", "CC cleared.")}`);
      return;
    }
    const n = parseCc(raw);
    if (n === null) {
      input.value = state[id].cc === null ? "" : String(state[id].cc);
      announce(
        tr(
          "Geçersiz CC: 0–119 arası tam sayı girin veya boş bırakın.",
          "Invalid CC: enter an integer 0–119 or leave blank.",
        ),
      );
      return;
    }
    if (n === state[id].cc) {
      input.value = String(n);
      return;
    }
    const other = ACTIONS.find((a) => a.id !== id && state[a.id].cc === n);
    if (other) state[other.id].cc = state[id].cc;
    state[id].cc = n;
    save(state);
    sync();
    announce(
      other
        ? `${tr("CC çakıştı; diğer eylemle takas edildi:", "CC collided; swapped with:")} ${labels[other.id]}`
        : `${labels[id]}: ${tr("CC", "CC")} ${n}`,
    );
  };

  const form = el("form", {
    novalidate: "",
    "aria-label": tr(
      "Klavye ve MIDI eşleme düzenleyici",
      "Keyboard and MIDI bindings editor",
    ),
    "aria-describedby": helpId,
  });

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const active = document.activeElement;
    for (const a of ACTIONS) {
      if (active === inputs[a.id].ccInput) applyCc(a.id, active);
      else if (active === inputs[a.id].keyInput) applyKey(a.id, active.value);
    }
  });

  for (const a of ACTIONS) {
    const actId = `${uid}-act-${a.id}`;
    const keyId = `${uid}-k-${a.id}`;
    const ccId = `${uid}-c-${a.id}`;

    const keyInput = el("input", {
      id: keyId,
      type: "text",
      size: 2,
      autocomplete: "off",
      spellcheck: "false",
      "aria-label": `${labels[a.id]} — ${tr("Alt tuşu (a–z)", "Alt key (a–z)")}`,
      "aria-describedby": helpId,
    });
    keyInput.addEventListener("focus", () => keyInput.select());
    keyInput.addEventListener("keydown", (e) => {
      if (
        !e.ctrlKey &&
        !e.metaKey &&
        !e.altKey &&
        e.key &&
        e.key.length === 1
      ) {
        e.preventDefault();
        applyKey(a.id, e.key);
      }
    });
    keyInput.addEventListener("input", () => {
      if (keyInput.value !== "") applyKey(a.id, keyInput.value);
    });
    keyInput.addEventListener("change", () => applyKey(a.id, keyInput.value));

    const ccInput = el("input", {
      id: ccId,
      type: "number",
      min: 0,
      max: 119,
      step: 1,
      inputmode: "numeric",
      placeholder: tr("Yok", "None"),
      "aria-label": `${labels[a.id]} — ${tr("MIDI CC (0–119)", "MIDI CC (0–119)")}`,
      "aria-describedby": helpId,
    });
    ccInput.addEventListener("change", () => applyCc(a.id, ccInput));

    inputs[a.id] = { keyInput, ccInput };

    form.append(
      el(
        "div",
        { className: "sx-row", role: "group", "aria-labelledby": actId },
        el("span", { id: actId, text: labels[a.id] }),
        el("label", { for: keyId, text: `${tr("Alt", "Alt")}+` }),
        keyInput,
        el("label", { for: ccId, text: tr("MIDI CC", "MIDI CC") }),
        ccInput,
      ),
    );
  }

  const resetBtn = el("button", {
    type: "button",
    text: tr("Varsayılana dön", "Reset defaults"),
  });
  resetBtn.addEventListener("click", () => {
    state = defaults();
    save(state);
    sync();
    announce(
      tr("Varsayılan eşlemeler geri yüklendi.", "Default bindings restored."),
    );
  });

  form.append(el("div", { className: "sx-row" }, resetBtn), help, status);

  const details = el(
    "details",
    null,
    el("summary", {
      text: tr("Klavye ve MIDI eşlemeleri", "Keyboard & MIDI bindings"),
    }),
    form,
  );

  sync();
  if (root) root.append(details);

  return {
    key(e) {
      const k = eventLetter(e);
      return k ? (keyMap.get(k) ?? null) : null;
    },
    cc(num) {
      const n = parseCc(num);
      return n !== null ? (ccMap.get(n) ?? null) : null;
    },
  };
}
