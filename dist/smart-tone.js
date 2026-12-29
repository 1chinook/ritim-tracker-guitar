import { activeRig, equipmentJson } from "./rig.js";
import { button, el, tr, read, save } from "./smart-ui.js";
const key = "ritim.tone.pins.v1";
function pins() {
  const entries = read(key, []);
  return Array.isArray(entries)
    ? entries
        .filter(
          (p) =>
            typeof p?.id === "string" &&
            typeof p?.song === "string" &&
            typeof p?.rig === "string",
        )
        .slice(-100)
    : [];
}
export function presetPacket(rig, tone, preview) {
  return {
    ...JSON.parse(equipmentJson(rig)),
    preset: {
      id: tone.id,
      song: tone.song,
      part: tone.part,
      preview: typeof preview === "string" ? preview.slice(0, 1024) : "",
    },
  };
}
export function tonePair(panel, select, matches, previews) {
  panel.replaceChildren();
  panel.hidden = !matches.length;
  if (panel.hidden) return;
  const song = matches[0].song;
  const pinned = pins().find(
    (p) => p.rig === activeRig().id && p.song === song,
  );
  if (matches.some((m) => m.id === pinned?.id)) select.value = pinned.id;
  const info = el("output");
  const show = () => {
    const rig = activeRig();
    info.textContent = [
      rig.name,
      rig.tuning,
      rig.layout + " · " + rig.pickup,
      select.selectedOptions[0]?.text,
    ].join(" / ");
  };
  const pin = button(tr("Gitarla eşle", "Pair with guitar"), () => {
    const rig = activeRig().id;
    const list = pins().filter((p) => p.song !== song || p.rig !== rig);
    list.push({ song, rig, id: select.value });
    show();
    info.textContent += save(key, list.slice(-100)) ? " ✓" : " !";
  });
  const exp = button(tr("Profil ve ton indir", "Export rig and tone"), () => {
    const tone = matches.find((m) => m.id === select.value);
    if (!tone) return;
    const data = presetPacket(activeRig(), tone, previews?.[tone.id]);
    const a = el("a");
    a.download = "ritim-tone.json";
    a.href = URL.createObjectURL(
      new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }),
    );
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  });
  panel.append(info, pin, exp);
  show();
  return show;
}
