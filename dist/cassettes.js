export function shelf(prefix, open, tr) {
  const root = document.getElementById("cassetteShelf");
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
      for (const { key, item } of tapes) {
        const tape = document.createElement("article");
        const button = document.createElement("button"),
          star = document.createElement("button");
        const name =
          typeof item.title === "string"
            ? item.title
            : key.slice(prefix.length);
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
              [item.favorite ? tapes.length - 1 : 0]?.lastChild.focus();
          } catch {
            star.textContent = "!";
          }
        };
        tape.style.setProperty(
          "--label",
          ["#f5b46d", "#86d6b6", "#e99c94", "#b7b5ed"][
            [...name].reduce((n, c) => n + c.codePointAt(0), 0) % 4
          ],
        );
        tape.append(button, star);
        root.append(tape);
      }
    } catch {
      /* Storage may be disabled. */
    }
  }
  draw();
  return draw;
}
