import { noteName } from "./practice-session.js";
import { standardTuning } from "./score-document.js";
import { t, setText } from "./preferences.js";
import { historyView } from "./session-history.js";

const find = (id) => document.getElementById(id);
function setupScreen() {
  const root = find("calisma"),
    toggle = find("expandBoard");
  function show(active) {
    root.classList.toggle("expanded", active);
    toggle.setAttribute("aria-pressed", String(active));
    setText(toggle, active ? "Ekranı küçült" : "Tam ekran");
    document.querySelector(".topbar").inert = active;
    for (const sibling of root.parentElement.children)
      if (sibling !== root) sibling.inert = active;
  }
  function close() {
    if (!root.classList.contains("expanded")) return;
    show(false);
    if (document.fullscreenElement === root)
      return document.exitFullscreen().catch(() => {});
  }
  toggle.onclick = async () => {
    if (root.classList.contains("expanded")) return close();
    show(true);
    root.scrollTop = 0;
    try {
      await root.requestFullscreen();
    } catch {
      /* Keep the in-page layout on unsupported browsers. */
    }
  };
  document.addEventListener("fullscreenchange", () =>
    show(document.fullscreenElement === root),
  );
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") close();
  });
  window.addEventListener("pagehide", close);
  const settings = find("settingsToggle");
  settings.onclick = () =>
    settings.setAttribute(
      "aria-expanded",
      String(settings.getAttribute("aria-expanded") !== "true"),
    );
  const links = [...document.querySelectorAll(".page-navigation a")];
  function mark(hash) {
    const active =
      links.find((link) => link.hash === hash && !link.hidden) ?? links[0];
    for (const link of links)
      if (link === active) link.setAttribute("aria-current", "location");
      else link.removeAttribute("aria-current");
  }
  window.addEventListener("hashchange", () => mark(location.hash));
  for (const link of links)
    link.addEventListener("click", () => mark(link.hash));
  find("reportHeading").addEventListener("focus", () => mark("#rapor"));
  find("recordBtn").addEventListener("click", () => mark("#calisma"));
  mark(location.hash);
  return close;
}

function fretboard() {
  const neck = find("neck"),
    board = find("frets");
  let columns = 23;
  let selected = 0,
    cache = "",
    previousTarget;
  function select(index) {
    const cell = board.children[index];
    board.children[selected]?.setAttribute("aria-pressed", "false");
    if (board.children[selected]) board.children[selected].tabIndex = -1;
    selected = index;
    cell.tabIndex = 0;
    cell.setAttribute("aria-pressed", "true");
    find("selectedFret").textContent = cell.title;
  }
  board.onclick = (e) => {
    if (e.target.matches("button")) select(Number(e.target.dataset.index));
  };
  board.onkeydown = (e) => {
    const move = {
      ArrowLeft: -1,
      ArrowRight: 1,
      ArrowUp: -columns,
      ArrowDown: columns,
    }[e.key];
    if (!move) return;
    e.preventDefault();
    const next = selected + move;
    if (
      !board.children[next] ||
      (Math.abs(move) === 1 &&
        Math.floor(next / columns) !== Math.floor(selected / columns))
    )
      return;
    select(next);
    board.children[next].focus({ preventScroll: true });
    const left = board.children[next].offsetLeft;
    if (
      left < board.scrollLeft + 46 ||
      left + 46 > board.scrollLeft + board.clientWidth
    )
      board.scrollLeft = Math.max(0, left - board.clientWidth / 2);
  };
  let last;
  function render(midi, tuning = standardTuning, target) {
    last = [midi, tuning, target];
    if (!neck.open) return;
    columns =
      document.querySelector("[data-k=frets]")?.value === "24" ? 25 : 23;
    board.style.gridTemplateColumns = "repeat(" + columns + ",46px)";
    const key = columns + "/" + tuning.join() + document.documentElement.lang;
    if (key !== cache) {
      cache = key;
      previousTarget = null;
      board.replaceChildren(
        ...tuning.flatMap((open, string) =>
          Array.from({ length: columns }, (_, fret) => {
            const cell = document.createElement("button");
            cell.type = "button";
            cell.tabIndex = -1;
            cell.dataset.index = string * columns + fret;
            cell.dataset.fret = fret;
            if (!string) cell.classList.add("firstString");
            cell.setAttribute("aria-pressed", "false");
            cell.dataset.midi = open + fret;
            cell.textContent = noteName(open + fret);
            cell.title = t("{string}. tel · {fret}. perde · {note}", {
              string: string + 1,
              fret,
              note: cell.textContent,
            });
            cell.setAttribute("aria-label", cell.title);
            return cell;
          }),
        ),
      );
      select(Math.min(selected, board.children.length - 1));
    }
    const index =
      target && target.fret < columns
        ? (target.string - 1) * columns + target.fret
        : -1;
    if (previousTarget === index && board.dataset.heard === String(midi))
      return;
    previousTarget = index;
    board.dataset.heard = String(midi);
    for (const cell of board.children) {
      cell.classList.toggle("heard", Number(cell.dataset.midi) === midi);
      cell.classList.toggle("aim", Number(cell.dataset.index) === index);
    }
    const match = board.children[index] ?? board.querySelector(".heard");
    if (match && !board.contains(document.activeElement)) {
      const left = match.offsetLeft;
      if (
        left < board.scrollLeft + match.offsetWidth ||
        left + match.offsetWidth > board.scrollLeft + board.clientWidth
      )
        board.scrollLeft = Math.max(0, left - board.clientWidth / 2);
    }
  }
  document.addEventListener("academy-frets", () => {
    if (last) render(...last);
  });
  neck.ontoggle = () => {
    if (last) render(...last);
  };
  return render;
}

export function pulseData(report, reference, origin, density) {
  const attacks = report?.attacks ?? [];
  const step = 60 / (report?.bpm ?? 80) / (reference ? 1 : density);
  const start = (report?.duration ?? 0) - step * 3.5;
  const ticks = [];
  if (reference) {
    for (const note of reference.notes) {
      if (note.time > start + 4 * step) break;
      if (note.time >= start) ticks.push(note.time);
    }
  } else {
    for (
      let i = Math.ceil((start - origin) / step);
      i <= (start - origin) / step + 4;
      i++
    )
      ticks.push(origin + i * step);
  }
  const last = attacks.at(-1);
  const target =
    last &&
    (reference
      ? reference.notes.reduce((a, b) =>
          Math.abs(a.time - last.time) <= Math.abs(b.time - last.time) ? a : b,
        ).time
      : origin + Math.round((last.time - origin) / step) * step);
  const offset = last ? Math.round((last.time - target) * 1000) : null;
  return {
    ticks,
    attacks: attacks.filter((a) => a.time >= start),
    start,
    span: 4 * step,
    offset,
  };
}

export function createPracticeView() {
  const close = setupScreen(),
    neck = fretboard(),
    save = historyView();
  let origin;
  const track = find("pulseTrack");
  return {
    render(report, reference, target) {
      neck(
        report?.preview?.midi ?? report?.latest?.midi,
        reference?.tuning,
        target,
      );
      if (!report) origin = undefined;
      origin ??= report?.attacks[0]?.time;
      const { ticks, attacks, start, span, offset } = pulseData(
        report,
        reference,
        origin ?? 0,
        Number(find("noteDensity").value),
      );
      find("pulseOffset").textContent =
        offset === null
          ? t(reference ? "Referans" : "İlk vuruşa göre")
          : offset === 0
            ? t("Zamanında")
            : Math.abs(offset) + " ms " + t(offset < 0 ? "erken" : "geç");
      function marker(time, tag) {
        const el = document.createElement(tag);
        el.style.left = ((time - start) / span) * 100 + "%";
        return el;
      }
      track.replaceChildren(
        ...ticks.map((time) => marker(time, "i")),
        ...attacks.map((a) => marker(a.time, "b")),
      );
    },
    sessions: [],
    complete(report) {
      this.sessions = save(report);
      return close();
    },
  };
}
