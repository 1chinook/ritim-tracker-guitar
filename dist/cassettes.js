import { library } from "./smart-library.js";
export function shelf(prefix, open, tr) {
  const root = document.getElementById("cassetteShelf");
  const tools = library(root, tr, draw);
  function draw() {
    root.replaceChildren();
    try {
      const tapes = [];
      for (const key of Object.keys(localStorage)) {
        if (!key.startsWith(prefix)) continue;
        try {
          const item = JSON.parse(localStorage.getItem(key));
          if (item?.version !== 2 || !item.tab) continue;
          tapes.push({ key, item });
        } catch {
          /* Ignore one broken cassette. */
        }
      }
      tapes.sort(
        (a, b) => Number(!!b.item.favorite) - Number(!!a.item.favorite),
      );
      for (const { key, item } of tools.filter(tapes)) {
        const tape = document.createElement("article");
        const button = document.createElement("button"),
          star = document.createElement("button");
        const name =
          typeof item.title === "string"
            ? item.title
            : key.slice(prefix.length);
        const seed = [...name].reduce(
          (n, c) => (n * 31 + c.codePointAt(0)) >>> 0,
          0,
        );
        tape.style.setProperty("--angle", 30 + (seed % 120) + "deg");
        tape.style.setProperty("--stripe", 4 + (seed % 8) + "px");
        const p = item.progress || {};
        const heading = document.createElement("strong");
        heading.textContent = name;
        const stats = document.createElement("small");
        stats.textContent = [
          tr("Ölçü ", "Bar ") + (p.first || 1) + "–" + (p.last || "…"),
          (p.best || "—") + " BPM",
          Math.floor((p.secondsTotal || 0) / 60) +
            ":" +
            String(Math.floor((p.secondsTotal || 0) % 60)).padStart(2, "0"),
        ].join(" · ");
        const pct = p.history?.at?.(-1)?.mastery;
        if (Number.isFinite(pct))
          stats.textContent += " · " + Math.round(pct) + "%";
        button.append(heading, document.createElement("i"), stats);
        button.onclick = () => open(name);
        star.textContent = item.favorite ? "★" : "☆";
        star.setAttribute("aria-pressed", String(!!item.favorite));
        star.setAttribute("aria-label", tr("Favori ", "Favorite ") + name);
        star.onclick = () => {
          try {
            const latest = JSON.parse(localStorage.getItem(key));
            latest.favorite = !latest.favorite;
            localStorage.setItem(key, JSON.stringify(latest));
            draw();
            root
              .querySelectorAll("article")
              [
                item.favorite ? tapes.length - 1 : 0
              ]?.querySelector("[aria-pressed]")
              .focus();
          } catch {
            star.textContent = "!";
          }
        };
        const colors = ["#f5b46d", "#86d6b6", "#e99c94", "#b7b5ed"];
        tape.style.setProperty(
          "--label",
          colors[
            item.cover ??
              [...name].reduce((n, c) => n + c.codePointAt(0), 0) % 4
          ],
        );
        const cover = document.createElement("button");
        cover.type = "button";
        cover.className = "cover";
        cover.textContent = "◩";
        cover.title = tr("Kapak rengini değiştir", "Change cover color");
        cover.onclick = () => {
          try {
            const latest = JSON.parse(localStorage.getItem(key));
            if (latest.meta) delete latest.meta.color;
            latest.cover =
              ((latest.cover ??
                [...name].reduce((n, c) => n + c.codePointAt(0), 0)) +
                1) %
              4;
            localStorage.setItem(key, JSON.stringify(latest));
            tape.style.setProperty("--label", colors[latest.cover]);
          } catch {
            cover.textContent = "!";
          }
        };
        if (/^#[a-f0-9]{6}$/i.test(item.meta?.color))
          tape.style.setProperty("--label", item.meta.color);
        const edit = document.createElement("button");
        edit.type = "button";
        edit.className = "sp-edit";
        edit.textContent =
          "✎ " + (item.meta?.label || tr("Not ve liste", "Notes & list"));
        edit.title = item.meta?.note || edit.textContent;
        edit.onclick = () => tools.edit(key, name);
        tape.append(button, star, cover, edit);
        root.append(tape);
      }
    } catch {
      /* Storage may be disabled. */
    }
  }
  draw();
  return draw;
}
