import { openStudio } from "./studio-nav.js";
import { createHistory } from "./session-history.js";
const $ = (s) => document.querySelector(s);
const tr = (a, b) => (document.documentElement.lang === "en" ? b : a);
function pref(k, v) {
  try {
    if (v === undefined) return localStorage.getItem("sx-" + k);
    localStorage.setItem("sx-" + k, v);
  } catch {}
}
function button(label, action) {
  const el = document.createElement("button");
  el.type = "button";
  el.textContent = label;
  el.onclick = action;
  return el;
}
function row(root) {
  let r = document.createElement("div");
  r.className = "sx-row";
  root.append(r);
  return r;
}
function line(root, text, tag = "p") {
  let p = document.createElement(tag);
  p.textContent = text;
  root.append(p);
  return p;
}
function skin(value) {
  document.documentElement.dataset.finish = ["ocean", "wine"].includes(value)
    ? value
    : "classic";
}
function customize(root) {
  line(root, tr("Kasa kaplaması", "Deck finish"), "h3");
  const bar = row(root);
  for (const [key, label] of [
    ["classic", tr("Klasik", "Classic")],
    ["ocean", tr("Petrol mavisi", "Petrol blue")],
    ["wine", tr("Bordo", "Burgundy")],
  ]) {
    bar.append(
      button(label, () => {
        skin(key);
        pref("finish", key);
        sync();
      }),
    );
  }
  const calm = button(tr("Hareketi azalt", "Reduce motion"), () => {
    let v = document.documentElement.dataset.calm === "on" ? "off" : "on";
    pref("calm", v);
    document.documentElement.dataset.calm = v;
    sync();
  });
  function sync() {
    Array.from(bar.children).forEach((b, i) =>
      b.setAttribute(
        "aria-pressed",
        ["classic", "ocean", "wine"][i] ===
          document.documentElement.dataset.finish,
      ),
    );
    calm.setAttribute(
      "aria-pressed",
      document.documentElement.dataset.calm === "on",
    );
  }
  row(root).append(calm);
  sync();
  line(
    root,
    tr(
      "Klavye · Alt + Shift ve aşağıdaki tuşlar",
      "Keyboard · Alt + Shift and a key below",
    ),
    "h3",
  );
  line(
    root,
    tr(
      "G Rehber · D Tanı · P Gelişim · B Yedekler · Esc Kapat",
      "G Guide · D Diagnostics · P Progress · B Backup · Esc Close",
    ),
  );
}
export function initExperience(tape) {
  skin(pref("finish"));
  document.documentElement.dataset.calm = pref("calm") === "on" ? "on" : "off";
  const welcome = $("#sxWelcome"),
    launcher = $("#studioOpen"),
    dialog = document.createElement("dialog");
  if (!launcher || !welcome || $("#sx")) return;
  dialog.id = "sx";
  dialog.setAttribute("aria-label", "Studio +");
  document.body.append(dialog);
  let dispose,
    version = 0,
    step = 0;
  function release() {
    version++;
    const cleanup = dispose;
    dispose = null;
    cleanup?.();
  }
  function close() {
    try {
      release();
    } finally {
      dialog.close();
    }
  }
  dialog.onclose = () => {
    if (!dialog.open) release();
  };
  dialog.oncancel = (e) => {
    e.preventDefault();
    close();
  };
  dialog.onkeydown = (e) => e.stopPropagation();
  window.addEventListener("pagehide", close);
  function dismiss() {
    welcome.hidden = true;
    pref("welcome", "1");
  }
  function intro() {
    welcome.replaceChildren();
    welcome.hidden = !!pref("welcome");
    if (!welcome.hidden)
      welcome.append(
        tr("İlk seansın mı?", "First session?"),
        button(tr("Hızlı tur", "Quick tour"), () => show("guide")),
        button(tr("Atla", "Skip"), dismiss),
      );
  }
  intro();
  document.addEventListener("preferenceschange", intro);
  function guide(root) {
    const steps = [
      [
        tr("Girişini kontrol et", "Check your input"),
        tr(
          "Gitarı bağla. Araçlar’dan cihaz ve kanalı seç. Tanı ekranında 8 saniye çalarak seviyeyi kontrol et.",
          "Connect your guitar. Select your input and channel in Tools. Play for 8 seconds in Diagnostics to check the level.",
        ),
        tr("Tanıya geç", "Diagnostics"),
        () => show("diag"),
      ],
      [
        tr("Gitarını tanıt", "Set up your guitar"),
        tr(
          "22 perdeli Mooer hazır. Manyetik konumunu ve tel kalınlığını kaydet.",
          "Your 22-fret Mooer is ready. Save your pickup position and string gauge.",
        ),
        tr("Profili aç", "Open profile"),
        () => show("rig"),
      ],
      [
        tr("İlk kaydını hazırla", "Prepare your first take"),
        tr(
          "Isınmayı seç, rahat bir tempo ayarla ve REC’e bas. Gelişim ekranından sonraki çalışmanı TAPE COACH’a aktar.",
          "Choose warmup, set a comfortable tempo and press REC. Send the next exercise to TAPE COACH from Progress.",
        ),
        tr("Isınmayı seç", "Choose warmup"),
        () => {
          dismiss();
          close();
          step = 0;
          openStudio("calisma", true);
          $('[data-mode="warmup"]')?.click();
        },
      ],
    ];
    const [title, info, label, action] = steps[step];
    line(root, "0" + (step + 1) + " / 03 · " + title, "h3");
    line(root, info);
    const bar = row(root);
    if (step)
      bar.append(
        button(tr("Geri", "Back"), () => {
          step--;
          show("guide");
        }),
      );
    bar.append(
      button(label, action),
      button(step === 2 ? tr("Bitir", "Finish") : tr("İleri", "Next"), () => {
        if (step === 2) {
          dismiss();
          close();
          step = 0;
        } else {
          step++;
          show("guide");
        }
      }),
    );
  }
  async function show(tab) {
    if (launcher.disabled) return;
    release();
    const token = version;
    dialog.replaceChildren();
    const head = row(dialog);
    line(head, "STUDIO +   /   092", "strong");
    head.append(button(tr("Kapat ×", "Close ×"), close));
    const nav = row(dialog);
    const names = {
      guide: tr("Rehber", "Guide"),
      diag: tr("Tanı", "Diagnostics"),
      rig: tr("Gitar", "Guitar"),
      progress: tr("Gelişim", "Progress"),
      backup: tr("Yedekler", "Backup"),
      custom: tr("Görünüm ve tuşlar", "Appearance & keys"),
    };
    for (const [k, n] of Object.entries(names)) {
      const b = button(n, () => show(k));
      b.setAttribute("aria-current", tab === k);
      nav.append(b);
    }
    const root = document.createElement("div");
    root.className = "sx";
    dialog.append(root);
    if (!dialog.open) dialog.showModal();
    nav.querySelector("[aria-current=true]")?.focus();
    dialog.scrollTop = 0;
    try {
      if (tab === "guide") return guide(root);
      if (tab === "custom") return customize(root);
      const mod = await {
        diag: () => import("./diagnostics.js"),
        rig: () => import("./rig.js"),
        progress: () => import("./progress.js"),
        backup: () => import("./backup.js"),
      }[tab]();
      if (token !== version) return;
      if (tab === "progress")
        dispose = mod.mountProgress(
          root,
          createHistory().entries,
          (goal, bpm) => {
            if (tape.applyGoal(goal, bpm)) {
              close();
              openStudio("tape", true);
            }
          },
        );
      else
        dispose = (mod.mountRig || mod.mountDiagnostics || mod.mountBackup)(
          root,
        );
    } catch (e) {
      console.warn(e);
      line(
        root,
        tr("Panel açılamadı. Tekrar dene.", "Panel unavailable. Try again."),
      );
    }
  }
  launcher.onclick = () => show("guide");
  document.addEventListener("click", (e) => {
    const tab = e.target.closest("[data-sx]")?.dataset.sx;
    if (tab) show(tab);
  });
  document.addEventListener("keydown", (e) => {
    if (
      e.defaultPrevented ||
      !e.altKey ||
      !e.shiftKey ||
      e.ctrlKey ||
      e.metaKey ||
      e.repeat ||
      e.isComposing ||
      $("dialog[open]") ||
      e.target.closest?.("input,textarea,select,[contenteditable]")
    )
      return;
    const tab = {
      KeyG: "guide",
      KeyD: "diag",
      KeyP: "progress",
      KeyB: "backup",
    }[e.code];
    if (tab && !launcher.disabled) {
      e.preventDefault();
      show(tab);
    }
  });
  new MutationObserver(() => {
    if (dialog.open && launcher.disabled) close();
  }).observe(launcher, { attributes: true, attributeFilter: ["disabled"] });
}
