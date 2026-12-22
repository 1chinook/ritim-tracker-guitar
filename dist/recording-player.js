import { setText, t } from "./preferences.js";

function clock(seconds) {
  const whole = Math.floor(seconds);
  return Math.floor(whole / 60) + ":" + String(whole % 60).padStart(2, "0");
}

export function createRecordingPlayer(container) {
  const panel = document
    .getElementById("recordingPlayer")
    .content.firstElementChild.cloneNode(true);
  container.append(panel);
  const audio = panel.querySelector("audio");
  const play = panel.querySelector(".play-button");
  const range = panel.querySelector("input");
  const time = panel.querySelector(".audio-time");
  const mute = panel.querySelector(".audio-mute");
  const download = panel.querySelector(".audio-download");
  const message = panel.querySelector(".audio-error");
  let fallbackDuration = 0;
  let url;
  setText(panel.querySelector(".audio-title"), "Seans kaydı");
  setText(download, "Kaydı indir");

  function sync() {
    const duration = Number.isFinite(audio.duration)
      ? audio.duration
      : fallbackDuration;
    const position = Math.min(audio.currentTime, duration);
    const label = audio.paused ? "Kaydı oynat" : "Kaydı duraklat";
    play.firstElementChild.textContent = audio.paused ? "▶" : "Ⅱ";
    play.setAttribute("aria-label", t(label));
    play.title = t(label);
    range.disabled = audio.readyState === 0 || duration <= 0;
    range.max = String(duration);
    range.value = String(position);
    range.setAttribute(
      "aria-valuetext",
      clock(position) + " / " + clock(duration),
    );
    range.setAttribute("aria-label", t("Kayıt konumu"));
    time.textContent = clock(position) + " / " + clock(duration);
    mute.setAttribute("aria-pressed", String(audio.muted));
    setText(mute, audio.muted ? "Sesi aç" : "Sesi kapat");
  }

  function error() {
    if (panel.hidden) return;
    setText(message, "Kayıt oynatılamadı.");
    message.hidden = false;
  }

  for (const event of [
    "loadedmetadata",
    "durationchange",
    "play",
    "pause",
    "timeupdate",
    "ended",
    "volumechange",
  ])
    audio.addEventListener(event, sync);
  audio.addEventListener("error", error);
  play.addEventListener("click", () => {
    if (audio.paused) void audio.play().catch(error);
    else audio.pause();
  });
  range.addEventListener("input", () => {
    audio.currentTime = Number(range.value);
    sync();
  });
  mute.addEventListener("click", () => {
    audio.muted = !audio.muted;
  });
  document.addEventListener("preferenceschange", sync);
  const pause = () => audio.pause();

  function clear() {
    panel.hidden = true;
    message.hidden = true;
    pause();
    if (!url) return;
    audio.removeAttribute("src");
    audio.load();
    URL.revokeObjectURL(url);
    url = null;
    fallbackDuration = 0;
    download.removeAttribute("href");
  }

  return {
    pause,
    clear,
    setSource(blob, filename, duration) {
      clear();
      url = URL.createObjectURL(blob);
      fallbackDuration = duration;
      audio.src = url;
      download.href = url;
      download.download = filename;
      panel.hidden = false;
      sync();
    },
    position: () => audio.currentTime,
    async playFrom(seconds) {
      if (!url) return;
      message.hidden = true;
      try {
        audio.currentTime = Math.max(0, seconds);
        await audio.play();
      } catch {
        error();
      }
    },
  };
}
