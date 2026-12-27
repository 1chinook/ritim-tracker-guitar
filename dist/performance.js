import { transport } from "./perf-meter.js";
import { verdict } from "./adaptive.js";
export function performanceDesk(find, tr) {
  const root = find("tabPlayer"),
    panel = find("neckPanel"),
    button = find("stageMode"),
    meter = transport(find("machine"), tr);
  let restore = false,
    db = -72,
    time = 0;
  function toggle(on) {
    if (on === root.classList.contains("performance")) return;
    if (on) restore = panel.open;
    panel.open = on || restore;
    root.classList.toggle("performance", on);
    button.setAttribute("aria-pressed", String(on));
    button.textContent = on ? tr("Sahneden çık", "Exit stage") : "STAGE";
    if (on) root.scrollTop = 0;
  }
  button.onclick = () => {
    const enter = !root.classList.contains("performance");
    toggle(enter);
    if (
      enter !==
      !!(
        document.fullscreenElement === root ||
        root.classList.contains("expanded")
      )
    )
      find("fullTab").click();
  };
  document.addEventListener("fullscreenchange", () => {
    if (document.fullscreenElement !== root) toggle(false);
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && root.classList.contains("performance"))
      button.click();
  });
  const mirror = () => {
    find("liveMirror").textContent = find("stageInfo").textContent;
  };
  new MutationObserver(mirror).observe(find("stageInfo"), {
    childList: true,
    subtree: true,
    characterData: true,
  });
  return {
    level(value) {
      db = value ?? -72;
    },
    position(seconds, part, bar, rec, play) {
      const cue = part ? part + " · " + bar : tr("Ölçü ", "Bar ") + bar;
      if (find("sectionCue").textContent !== cue)
        find("sectionCue").textContent = cue;
      time = seconds;
      meter(seconds, rec ? db : -72, rec, rec || play);
    },
    stop() {
      meter(time, -72, false, false);
    },
    score(rows) {
      const offset = rows.at(-1)?.offset;
      const ms = Number.isFinite(offset)
        ? (Math.round(offset * 1000) > 0 ? "+" : "") + Math.round(offset * 1000)
        : "—";
      const acc = rows.length
        ? Math.round(
            (100 * rows.filter((r) => verdict(r) === "correct").length) /
              rows.length,
          )
        : "—";
      find("liveScore").textContent = acc + "% · " + ms + " ms";
    },
  };
}
