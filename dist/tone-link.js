import { parseScore, serializeScore } from "./score-document.js";
import { createTabPlayer } from "./tab-player.js";

const tr = (a, b) => (document.documentElement.lang === "en" ? b : a);
const find = (id) => document.getElementById(id);
const normalize = (value) =>
  value.trim().replace(/\s+/g, " ").toLocaleLowerCase("tr");
const prefix = "ritim.song.v1.";

export function createSongDesk(openSong) {
  const player = createTabPlayer();
  const form = find("songDesk"),
    input = find("songSearch"),
    select = find("toneChoice"),
    link = find("toneOpen"),
    status = find("songStatus"),
    save = find("saveTab"),
    forget = find("forgetTab"),
    feedback = find("memoryStatus");
  let title = "",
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
      find("songList").replaceChildren(
        ...Object.keys(localStorage)
          .filter((k) => k.startsWith(prefix))
          .map(
            (k) => new Option(k.slice(prefix.length), k.slice(prefix.length)),
          ),
      );
    } catch {
      /* Browser storage is optional. */
    }
  }
  suggestions();
  save.onclick = () => {
    try {
      localStorage.setItem(
        key(),
        serializeScore({ ...score, bpm }, { song: true }),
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
    find("activeSong").textContent = title;
    find("songMemory").hidden = false;
    feedback.textContent = "";
    if (!retain) {
      let restored = null;
      saved = false;
      try {
        const raw = localStorage.getItem(key());
        saved = raw !== null;
        if (saved) restored = parseScore(raw, { song: true });
      } catch {
        feedback.textContent = tr(
          "Kayıt okunamadı. Tab dosyası seç.",
          "Cannot read saved tab. Choose a file.",
        );
      }
      openSong(restored, title);
    }
    link.hidden = select.hidden = true;
    link.removeAttribute("href");
    select.replaceChildren();
    status.textContent = tr("Ton aranıyor…", "Looking for tone…");
    try {
      const response = await fetch("/api/tones", {
        headers: { "X-Ritim-Izi": "tones" },
      });
      if (!response.ok) throw Error();
      const { tones, port } = await response.json();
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
      };
      select.onchange();
      link.textContent = matches.length
        ? tr("Tonu aç ↗", "Open tone ↗")
        : tr("Yeni ton hazırla ↗", "Prepare new tone ↗");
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
      score = next;
      bpm = tempo;
      refresh();
      player.load(score, bpm);
    },
    setBusy(value) {
      busy = value;
      for (const control of form.elements) control.disabled = value;
      refresh();
      player.setBusy(value);
    },
    follow: player.follow,
  };
}
