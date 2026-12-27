import { parseScore, validateScore } from "./score-document.js";
import { createTabPlayer } from "./tab-player.js";

const tr = (a, b) => (document.documentElement.lang === "en" ? b : a);
const find = (id) => document.getElementById(id);
const normalize = (value) =>
  value.trim().replace(/\s+/g, " ").toLocaleLowerCase("tr");
const prefix = "ritim.song.v1.";

export function createSongDesk(openSong, refreshReference, setTempo) {
  function pickTone(name) {
    const option = Array.from(select.options).find(
      (o) => normalize(o.textContent) === normalize(name),
    );
    if (option) {
      select.value = option.value;
      select.onchange();
    }
  }
  const player = createTabPlayer({
    refresh: refreshReference,
    setTempo,
    pickTone,
  });
  const form = find("songDesk"),
    input = find("songSearch"),
    select = find("toneChoice"),
    link = find("toneOpen"),
    status = find("songStatus"),
    save = find("saveTab"),
    forget = find("forgetTab"),
    feedback = find("memoryStatus");
  let titles = [],
    restoredMarks = [],
    title = "",
    score = null,
    bpm = 0,
    attempt = 0,
    busy = false,
    saved = false;
  const key = () => prefix + normalize(title);
  function refresh() {
    save.disabled = busy || !score || !bpm;
    forget.hidden = !saved;
    forget.disabled = busy;
  }
  function suggestions() {
    try {
      const library = new Map();
      for (const k of Object.keys(localStorage))
        if (k.startsWith(prefix))
          library.set(k.slice(prefix.length), k.slice(prefix.length));
      for (const song of titles) library.set(normalize(song), song);
      find("songList").replaceChildren(
        ...Array.from(library.values(), (s) => new Option(s, s)),
      );
    } catch {
      /* Browser storage is optional. */
    }
  }
  suggestions();
  async function library() {
    const response = await fetch("/api/tones", {
      headers: { "X-Ritim-Izi": "tones" },
    });
    if (!response.ok) throw Error();
    const data = await response.json();
    titles = data.tones.map((p) => p.song);
    suggestions();
    return data;
  }
  input.addEventListener("focus", () => library().catch(() => {}), {
    once: true,
  });
  find("pickTab").onclick = () => find("referenceFile").click();
  save.onclick = () => {
    try {
      localStorage.setItem(
        key(),
        JSON.stringify({
          version: 2,
          tab: validateScore(score, { song: true }),
          bpm,
          marks: player.marks,
        }),
      );
      saved = true;
      refresh();
      suggestions();
      feedback.textContent = tr(
        "Bu tarayıcıya kaydedildi.",
        "Saved in this browser.",
      );
    } catch {
      feedback.textContent = tr(
        "Kaydedilemedi. Depolama alanını kontrol et.",
        "Cannot save. Check browser storage.",
      );
    }
  };
  forget.onclick = () => {
    try {
      localStorage.removeItem(key());
      saved = false;
      refresh();
      suggestions();
      feedback.textContent = tr("Yerel kayıt silindi.", "Local copy removed.");
    } catch {
      feedback.textContent = tr("Silinemedi.", "Could not remove.");
    }
  };
  input.oninput = () => {
    ++attempt;
    link.hidden = select.hidden = true;
    status.textContent = "";
  };
  form.onsubmit = async (event) => {
    event.preventDefault();
    if (busy || !input.value.trim()) return;
    const current = ++attempt;
    const retain = score && normalize(title) === normalize(input.value);
    title = input.value.trim();
    find("pickTab").hidden = false;
    find("activeSong").textContent = title;
    find("songMemory").hidden = false;
    feedback.textContent = "";
    if (!retain) {
      let restored = null;
      let tempo;
      restoredMarks = [];
      saved = false;
      try {
        const raw = localStorage.getItem(key());
        saved = raw !== null;
        if (saved) {
          const data = JSON.parse(raw);
          if (data?.version === 2 && data.tab) {
            restored = validateScore(data.tab, { song: true });
            if (Number.isInteger(data.bpm) && data.bpm >= 30 && data.bpm <= 240)
              tempo = data.bpm;
            restoredMarks = data.marks;
          } else restored = parseScore(raw, { song: true });
        }
      } catch {
        feedback.textContent = tr(
          "Kayıt okunamadı. Tab dosyası seç.",
          "Cannot read saved tab. Choose a file.",
        );
      }
      openSong(restored, title, tempo);
      restoredMarks = [];
    }
    link.hidden = select.hidden = true;
    link.removeAttribute("href");
    select.replaceChildren();
    status.textContent = tr("Ton aranıyor…", "Looking for tone…");
    try {
      const { tones, port } = await library();
      if (current !== attempt) return;
      if (!Number.isInteger(port) || port < 1 || port > 65535) throw Error();
      const matches = tones.filter(
        (p) => normalize(p.song) === normalize(title),
      );
      for (const p of matches) select.add(new Option(p.part, p.id));
      select.hidden = matches.length < 2;
      select.onchange = () => {
        const params = new URLSearchParams({ ritimSong: title });
        if (select.value) params.set("tone", select.value);
        link.href = "http://127.0.0.1:" + port + "/#" + params;
        link.textContent = select.value
          ? tr("Tonu aç · ", "Open tone · ") +
            select.selectedOptions[0].textContent +
            " ↗"
          : tr("Yeni ton hazırla ↗", "Prepare new tone ↗");
      };
      select.onchange();
      if (player.part) pickTone(player.part);
      link.hidden = false;
      status.textContent =
        title +
        " · " +
        (matches.length
          ? tr(
              "Auto Guitar Tone’da Tonlar panelini aç, kanalı kontrol et ve “Live’da aç” düğmesine bas.",
              "Check the channel in Auto Guitar Tone’s Tonlar panel, then select Live’da aç.",
            )
          : tr(
              "Auto Guitar Tone’da Referans panelinden kendi ses dosyanı aç.",
              "Open your audio in Auto Guitar Tone’s Referans panel.",
            ));
    } catch {
      if (current !== attempt) return;
      status.textContent = tr(
        "Auto Guitar Tone’a ulaşılamadı. BASLAT.bat ile açıp tekrar dene. Tabı kullanabilirsin.",
        "Start Auto Guitar Tone with BASLAT.bat and retry. Tabs still work.",
      );
    }
  };
  return {
    get hasTitle() {
      return !!title;
    },
    update(next, tempo) {
      find("pickTab").hidden = !title || find("practiceMode").value !== "song";
      score = next;
      bpm = tempo;
      refresh();
      player.load(score, bpm, restoredMarks);
    },
    setBusy(value) {
      busy = value;
      for (const control of form.elements) control.disabled = value;
      refresh();
      player.setBusy(value);
    },
    follow: player.follow,
    finish: player.finish,
    get clip() {
      return player.clip;
    },
    get offset() {
      return player.offset;
    },
  };
}
