export function remote(root, tr = (t) => t) {
  if (!root) return () => {};
  const $ = (id) => document.getElementById(id);
  const el = (t, c, x) => {
    const n = document.createElement(t);
    if (c) n.className = c;
    if (x != null) n.textContent = x;
    return n;
  };
  const isHidden = (n) =>
    !n ||
    n.closest("[hidden], [inert]") ||
    n.classList.contains("hidden") ||
    getComputedStyle(n).display === "none";
  const click = (id) => {
    const n = $(id);
    if (n && !n.disabled && !isHidden(n)) n.click();
  };
  const toggleLoop = () => {
    const n = $("repeatTab");
    if (!n || n.disabled || isHidden(n)) return;
    n.checked = !n.checked;
    n.dispatchEvent(new Event("change", { bubbles: true }));
  };
  const setFocus = (on) => {
    const p = $("tabPlayer");
    if (p) p.classList.toggle("academyFocus", Boolean(on && !isHidden(p)));
  };
  const acts = {
    r: () => click("recordBtn"),
    p: () => click("tabPlay"),
    b: () => click("tabReset"),
    l: toggleLoop,
    f: () => {
      const p = $("tabPlayer");
      if (p && !isHidden(p)) p.classList.toggle("academyFocus");
    },
  };
  const onKey = (e) => {
    if (
      document.querySelector("dialog[open]") ||
      e.defaultPrevented ||
      e.repeat ||
      e.ctrlKey ||
      e.metaKey
    )
      return;
    if (e.key === "Escape") return setFocus(false);
    const t = e.target;
    if (
      t &&
      (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.isContentEditable)
    )
      return;
    const fn =
      e.altKey &&
      (acts[e.key.toLowerCase()] ||
        acts[e.code?.replace(/^Key/, "").toLowerCase()]);
    if (fn) {
      e.preventDefault();
      fn();
    }
  };
  const obs = new MutationObserver(() => {
    const p = $("tabPlayer");
    if (p?.classList.contains("academyFocus") && isHidden(p))
      p.classList.remove("academyFocus");
  });
  if ($("tabPlayer"))
    obs.observe($("tabPlayer"), {
      attributes: true,
      attributeFilter: ["hidden", "class", "style"],
    });
  const midiMap = {
    64: acts.r,
    65: acts.p,
    66: acts.b,
    67: acts.l,
    60: acts.r,
    61: acts.p,
    62: acts.b,
    63: acts.l,
  };
  const down = new Set(),
    last = new Map();
  const test = el("input"),
    monitor = el("output"),
    label = el("label");
  test.type = "checkbox";
  test.onchange = () => {
    down.clear();
    monitor.textContent = "";
  };
  label.append(
    test,
    tr(" MIDI testi · komutlar durur", " MIDI test · actions paused"),
  );
  const onMidi = ({ data }) => {
    if (document.querySelector("dialog[open]") || !data || data.length < 3)
      return;
    const [st, num, val] = data,
      type = st & 0xf0;
    const isCc = type === 0xb0 && num >= 64 && num <= 67;
    const isNote = (type === 0x90 || type === 0x80) && num >= 60 && num <= 63;
    if (!isCc && !isNote) return;
    if (test.checked) {
      monitor.textContent = (isCc ? "CC " : "Note ") + num + " · " + val;
      return;
    }
    const key = (isCc ? "c" : "n") + num;
    if (type === 0x80 || (isCc ? val < 64 : val === 0))
      return void down.delete(key);
    if (down.has(key)) return;
    down.add(key);
    const now = performance.now();
    if (now - (last.get(key) ?? -Infinity) < 220) return;
    last.set(key, now);
    midiMap[num]?.();
  };
  root.replaceChildren();
  const help = el(
    "div",
    "remote-help",
    tr(
      "Kısayollar: Alt+R Kayıt · Alt+P Oynat · Alt+B Başa Sar · Alt+L Döngü · Alt+F Odak (Esc Çıkış)",
      "Shortcuts: Alt+R Record · Alt+P Play · Alt+B Rewind · Alt+L Loop · Alt+F Focus (Esc Exit)",
    ),
  );
  const row = el("div", "remote-midi");
  const btn = el(
    "button",
    "remote-midi-btn",
    tr("MIDI Pedalı Bağla", "Connect MIDI Footswitch"),
  );
  btn.type = "button";
  const status = el(
    "span",
    "remote-midi-status",
    tr("MIDI kapalı", "MIDI off"),
  );
  status.setAttribute("aria-live", "polite");
  row.append(btn, status);
  root.append(help, row, label, monitor);
  let access = null,
    disposed = false;
  const bound = new Set();
  const bindPorts = () => {
    if (!access) return;
    down.clear();
    for (const p of bound) p.onmidimessage = null;
    bound.clear();
    for (const p of access.inputs.values())
      if (p.state === "connected") {
        p.onmidimessage = onMidi;
        bound.add(p);
      }
    status.textContent = bound.size
      ? tr(
          `MIDI bağlı (${bound.size} giriş) · CC64-67 / Nota 60-63`,
          `MIDI connected (${bound.size} in) · CC64-67 / Note 60-63`,
        )
      : tr("MIDI hazır, cihaz bekleniyor", "MIDI ready, waiting for device");
  };
  btn.addEventListener("click", async () => {
    if (!navigator.requestMIDIAccess)
      return void (status.textContent = tr(
        "Tarayıcı Web MIDI desteklemiyor",
        "Web MIDI not supported",
      ));
    if (access) {
      access.onstatechange = null;
      for (const port of bound) port.onmidimessage = null;
      bound.clear();
      access = null;
      status.textContent = tr("MIDI kapalı", "MIDI off");
      btn.textContent = tr("MIDI Pedalı Bağla", "Connect MIDI Footswitch");
      return;
    }
    btn.disabled = true;
    status.textContent = tr("MIDI bağlanıyor...", "Connecting MIDI...");
    try {
      access = await navigator.requestMIDIAccess({ sysex: false });
      if (disposed) return;
      access.onstatechange = bindPorts;
      bindPorts();
      btn.disabled = false;
      btn.textContent = tr("MIDI bağlantısını kes", "Disconnect MIDI");
    } catch {
      status.textContent = tr(
        "MIDI izni reddedildi veya hata oluştu",
        "MIDI permission denied or error",
      );
      btn.disabled = false;
    }
  });
  window.addEventListener("keydown", onKey);
  return () => {
    disposed = true;
    window.removeEventListener("keydown", onKey);
    obs.disconnect();
    for (const p of bound) p.onmidimessage = null;
    if (access) access.onstatechange = null;
  };
}
