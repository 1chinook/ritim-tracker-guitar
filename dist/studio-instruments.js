import { setText } from "./preferences.js";

const find = (id) => document.getElementById(id);
const frequencies = [
  80, 110, 160, 220, 320, 450, 640, 900, 1250, 1800, 2500, 3500, 4800, 6500,
];
const edges = [
  50,
  ...frequencies.slice(1).map((f, i) => Math.sqrt(f * frequencies[i])),
  8000,
];

function dial(tuner) {
  const labels = tuner
    ? ["−50", "−30", "−10", "+10", "+30", "+50"]
    : ["−60", "−48", "−36", "−24", "−12", "0"];
  const marks = Array.from({ length: 31 }, (_, i) => {
    const major = i % 6 === 0;
    const color = (tuner ? Math.abs(i - 15) <= 1 : i >= 26)
      ? tuner
        ? "#14735c"
        : "#c13114"
      : "#342419";
    return (
      '<g transform="rotate(' +
      ((i - 15) * 100) / 30 +
      ' 120 130)" fill="' +
      color +
      '"><path stroke="currentColor" style="color:' +
      color +
      '" stroke-width="' +
      (major ? 2 : 1) +
      '" d="M120 24v' +
      (major ? 13 : 6) +
      '"/>' +
      (major ? '<text x="120" y="19">' + labels[i / 6] + "</text>" : "") +
      "</g>"
    );
  }).join("");
  return (
    '<svg viewBox="0 0 240 124" aria-hidden="true" text-anchor="middle">' +
    (tuner ? '<path fill="#22856455" d="M111 25H129L120 130Z"/>' : "") +
    marks +
    '<path fill="none" stroke="#573c26" stroke-width="2" d="M39 62 A106 106 0 0 1 201 62"/><text x="120" y="66" style="font-size:21px">' +
    (tuner ? "0" : "VU") +
    '</text><text x="120" y="84">' +
    (tuner ? "CENT" : "dBFS") +
    '</text><path class="pointer" stroke="#b43213" stroke-width="2.5" d="M120 130V26"/><circle cx="120" cy="130" r="21" fill="#242221" /></svg>'
  );
}

export function displayLevel(level) {
  const face = find("vuFace");
  face.style.setProperty(
    "--swing",
    Math.min(50, Math.max(-50, 50 + ((level?.db ?? -72) * 100) / 60)) + "deg",
  );
  face.classList.toggle("clipped", !!level?.clipped);
  const bands = find("bands").children;
  for (let i = 0; i < bands.length; i++) {
    let value = 0;
    if (level?.spectrum) {
      const end = Math.min(
        level.spectrum.length,
        Math.ceil(edges[i + 1] / level.binHz),
      );
      for (let j = Math.ceil(edges[i] / level.binHz); j < end; j++)
        value = Math.max(value, level.spectrum[j]);
    }
    bands[i].style.height = (Math.round((value / 255) * 12) * 100) / 12 + "%";
  }
}

function physicalKeys() {
  let context;
  document.addEventListener("click", (event) => {
    if (
      !find("clicks").checked ||
      !event.target.closest("button,#clicks") ||
      document.querySelector(".studio-layout").dataset.state !== "idle" ||
      event.target.closest(
        "#recordBtn,#inputTest,#noiseCheck,#delayCheck,#tunerToggle,#metronomeBtn",
      )
    )
      return;
    if (!window.AudioContext) return;
    context ??= new AudioContext();
    const buffer = context.createBuffer(
      1,
      Math.round(context.sampleRate * 0.032),
      context.sampleRate,
    );
    const samples = buffer.getChannelData(0);
    for (let i = 0; i < samples.length; i++) {
      const time = i / context.sampleRate;
      samples[i] =
        0.045 * (Math.random() - 0.5) * Math.exp(-time * 270) +
        0.036 * Math.sin(2700 * time) * Math.exp(-time * 130);
    }
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.connect(context.destination);
    source.start();
  });
  window.addEventListener("pagehide", () => {
    void context?.close();
    context = null;
  });
}

export function initializeStudio() {
  find("vuFace").innerHTML = dial(false);
  find("tuningFace").innerHTML = dial(true);
  find("bands").replaceChildren(
    ...frequencies.map(() => document.createElement("i")),
  );
  const mode = find("practiceMode");
  for (const tape of document.querySelectorAll("[data-mode]")) {
    tape.onclick = () => {
      if (mode.disabled) return;
      mode.value = tape.dataset.mode;
      mode.dispatchEvent(new Event("change", { bubbles: true }));
    };
  }
  const finish = find("finish"),
    clicks = find("clicks");
  try {
    const saved = localStorage.getItem("ritim-finish");
    if ([...finish.options].some((o) => o.value === saved))
      finish.value = saved;
    clicks.checked = localStorage.getItem("ritim-clicks") === "1";
  } catch {
    /* Storage is optional. */
  }
  function paint() {
    document.querySelector(".studio-layout").dataset.finish = finish.value;
  }
  paint();
  finish.onchange = clicks.onchange = () => {
    paint();
    try {
      localStorage.setItem("ritim-finish", finish.value);
      localStorage.setItem("ritim-clicks", clicks.checked ? "1" : "0");
    } catch {
      /* Session only. */
    }
  };
  physicalKeys();
  const audio = document.querySelector("#reportPlayback audio"),
    seek = find("waveSeek");
  function sync() {
    seek.disabled = !audio.readyState;
    seek.value = audio.currentTime;
  }
  for (const name of ["timeupdate", "loadedmetadata", "emptied"])
    audio.addEventListener(name, sync);
  seek.oninput = () => {
    if (audio.readyState) audio.currentTime = Number(seek.value);
  };
}

export function showWaveform(report) {
  const attacks = report.allAttacks ?? [];
  const confidence = attacks.reduce((sum, a) => sum + (a.confidence ?? 0), 0);
  const low = attacks.filter((a) => a.midi == null);
  setText(
    "#confidenceSummary",
    attacks.length
      ? "Ortalama nota güveni {value}% · Belirsiz {count} / {total}"
      : "Nota güveni için yeterli vuruş yok.",
    {
      value: Math.round((100 * confidence) / attacks.length),
      count: low.length,
      total: attacks.length,
    },
  );
  const values = report.envelope;
  const audio = document.querySelector("#reportPlayback audio");
  find("scope").hidden = !values?.length || !audio.hasAttribute("src");
  if (find("scope").hidden) return;
  const seek = find("waveSeek");
  seek.max = report.duration;
  seek.value = 0;
  seek.disabled = !audio.readyState;
  const canvas = find("envelope"),
    ctx = canvas.getContext("2d");
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  const width = canvas.width,
    mid = canvas.height / 2;
  const scale = mid / values.reduce((max, x) => Math.max(max, x), 0.003);
  ctx.fillStyle = "#95e4c8";
  for (let x = 0; x < width; x += 4) {
    let h = 1;
    for (
      let j = Math.floor((x * values.length) / width);
      j < ((x + 4) * values.length) / width;
      j++
    )
      h = Math.max(h, (values[j] ?? 0) * scale);
    ctx.fillRect(x, mid - h, 3, 2 * h);
  }
  const markers = report.song
    ? report.song.rows
        .filter(
          (row) => row.status !== "correct" || Math.abs(row.offset) > 0.055,
        )
        .map((row) => (row.attack ?? row.target).time)
    : low.map((a) => a.time);
  ctx.fillStyle = "#ff8650";
  for (const time of markers)
    ctx.fillRect(
      Math.min(width - 6, (time / report.duration) * width),
      0,
      6,
      canvas.height,
    );
  setText(
    "#scopeInfo",
    report.song
      ? "Turuncu çizgiler nota ve zamanlama hatalarını gösterir."
      : "Turuncu çizgiler belirsiz notaları gösterir.",
  );
}
