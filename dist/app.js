import { initExperience } from "./experience.js";
import { openStudio } from "./studio-nav.js";
import { createStringCheck } from "./string-check.js";
import { createAcademy } from "./academy.js";
import { analyzeRhythm, AnalysisError } from "./rhythm.js";
import { GuitarRecorder, Metronome } from "./audio.js";
import { createTapeCoach } from "./tape-coach.js";
import { initializePreferences, setText, t } from "./preferences.js";
import { initializeTuner } from "./tuner.js";
import { initializeInputControls } from "./input-controls.js";
import { inputError } from "./guitar-input.js";
import { createSongDesk } from "./tone-link.js";
import { maximumNotes } from "./tab-model.js";
import { parseScore } from "./score-document.js";
import { ScoreImportClient } from "./score-import-client.js";
import { loadScoreDraft } from "./score-storage.js";
import {
  maximumSessionSeconds,
  createReference,
  createWarmup,
  fretPositions,
  noteName,
  PracticeSession,
} from "./practice-session.js";
import { createCoachView } from "./coach-view.js";
import { createCalibration } from "./calibration.js";
import { createCalibrationView } from "./calibration-view.js";
import { createPitchLearning } from "./pitch-learning.js";
import { createRecordingPlayer } from "./recording-player.js";
import { createPracticeView } from "./practice-view.js";

import { alignReference } from "./sound-check.js";
import {
  initializeStudio,
  showWaveform,
  displayLevel,
} from "./studio-instruments.js";
initializePreferences();
const find = (id) => document.getElementById(id);
const record = find("recordBtn");
const player = createRecordingPlayer(find("reportPlayback"));
initializeStudio();
const learning = createPitchLearning();
const calibration = createCalibrationView(player, learning);
const canvas = find("liveCanvas");
const mode = find("practiceMode");
const bpm = find("bpmInput");
const dial = find("tempoDial");
const density = find("noteDensity");
const countIn = find("countIn");
const metronome = new Metronome();
const importer = new ScoreImportClient();
const coach = createCoachView();
const practiceView = createPracticeView();
let state = "idle";
const tape = createTapeCoach(setTempo);
let session = null;
let loadedReference = null;
let imported = null;
let importPending = false;
let importAttempt = 0;
let recordAttempt = 0;
let lastRender = -Infinity;
let lastWaveformSignal = -Infinity;
let recentTrail = "";
let markedTarget = null;
let pageHidden = false;
let lastLiveView = [];
let tabScore = null;
const desk = createSongDesk(
  (score, name, tempo) => {
    stopMetronome();
    importAttempt++;
    importer.close();
    importPending = false;
    imported = null;
    loadedReference = null;
    tabScore = null;
    find("referenceParts").hidden = true;
    find("settingsToggle").setAttribute("aria-expanded", "true");
    mode.value = "song";
    mode.dispatchEvent(new Event("change", { bubbles: true }));
    setText("#referenceStatus", "");
    if (score) activateReference(score, name, tempo);
  },
  updateReference,
  setTempo,
);

const rememberStrings = createStringCheck(find("strings"));
const academy = createAcademy(desk, () => state === "idle");
function showMessage(message = "") {
  setText("#message", message);
  find("message").hidden = !message;
  find("stageMessage").textContent = message ? find("message").textContent : "";
}

function status(message, parameters) {
  setText("#recordStatus", message, parameters);
  find("stageStatus").textContent = find("recordStatus").textContent;
}

function sync() {
  const busy = state !== "idle";
  document.querySelectorAll("#studioOpen,[data-sx]").forEach((el) => {
    el.disabled = busy;
  });
  const isSong = mode.value !== "free";
  inputControls.setDisabled(busy);
  for (const id of ["startStrings", "inspectLast", "checkLast", "msc11"])
    find(id).disabled = busy;
  document
    .querySelectorAll(
      "#practiceMode, #bpmInput, #tempoDial, #tempoDown, #tempoUp, #noteDensity, #metronomeBtn, #fileInput, #referenceFile, #oldDraft, #referencePart, #referenceFirst, #referenceLast",
    )
    .forEach((control) => {
      control.disabled = busy;
    });
  find("tunerToggle").disabled = busy && state !== "tuning";
  countIn.disabled = busy || isSong;
  find("referenceApply").disabled = busy || importPending;
  find("analyzeBtn").disabled = busy || !find("fileInput").files.length;
  record.disabled =
    !["idle", "preparing", "recording"].includes(state) ||
    (state === "idle" && mode.value === "song" && !loadedReference);
  setText(
    record,
    state === "recording"
      ? "Seansı bitir"
      : state === "preparing"
        ? "İptal et"
        : "Seansı başlat",
  );
  document
    .querySelectorAll("[data-mode]")
    .forEach((button) => (button.disabled = busy));
  find("takeTab").disabled = record.disabled;
  find("takeTab").textContent =
    state === "recording" ? "■ STOP" : state === "preparing" ? "×" : "● REC";
  record.dataset.recording = String(state === "recording");
  document.querySelector(".studio-layout").dataset.state = state;
}

function setState(next) {
  state = next;
  if (next === "preparing" || next === "recording") openStudio("calisma");
  if (next === "idle") academy.stop();
  find("saveTakes").disabled = next !== "idle";
  find("reviewDesk").inert = next !== "idle";
  if (next !== "idle") window.dispatchEvent(new Event("academy-stop"));
  tape.setBusy(next !== "idle");
  desk.setBusy(next !== "idle");
  sync();
}

function readBpm() {
  if (!bpm.checkValidity())
    throw new AnalysisError("Hedef tempo 30–240 BPM arasında olmalı.");
  return Number(bpm.value);
}

function referenceForMode() {
  const target = readBpm();
  if (mode.value === "warmup") return createReference(createWarmup(target));
  if (mode.value === "song" && desk.clip) {
    if (desk.clip.events.length > maximumNotes)
      throw new AnalysisError(
        t("Yalnızca tab takibi. Kayıt için daha kısa bir bölüm seç."),
      );
    const reference = createReference(desk.clip, target);
    for (const note of reference.notes) note.measure += desk.offset;
    return reference;
  }
  return null;
}

function updateDeck() {
  const layout = document.querySelector(".studio-layout");
  if (layout.dataset.tape !== mode.value) layout.dataset.tape = mode.value;
  document.querySelectorAll("[data-mode]").forEach((button) => {
    button.setAttribute(
      "aria-pressed",
      String(button.dataset.mode === mode.value),
    );
    button.disabled = mode.disabled;
  });
  find("tapeMode").textContent = mode.selectedOptions[0].textContent;
  find("tapeTempo").textContent = bpm.checkValidity()
    ? bpm.value + " BPM"
    : "—";
  if (!bpm.checkValidity()) return;
  dial.value = bpm.value;
  dial.parentElement.style.setProperty(
    "--angle",
    -135 + ((Number(dial.value) - 30) / 210) * 270 + "deg",
  );
}

function setTempo(value) {
  if (bpm.disabled) return;
  const next = Math.min(240, Math.max(30, Math.round(value)));
  if (Number(bpm.value) === next) return;
  bpm.value = String(next);
  bpm.dispatchEvent(new Event("input", { bubbles: true }));
}

find("tempoDown").addEventListener("click", () =>
  setTempo(Number(bpm.value) - 1),
);
find("tempoUp").addEventListener("click", () =>
  setTempo(Number(bpm.value) + 1),
);
dial.addEventListener("input", () => setTempo(Number(dial.value)));
let drag;
dial.addEventListener("pointerdown", (event) => {
  if (event.button !== 0 || dial.disabled || !event.isPrimary) return;
  event.preventDefault();
  dial.focus({ preventScroll: true });
  dial.setPointerCapture(event.pointerId);
  drag = { x: event.clientX, y: event.clientY, bpm: Number(dial.value) };
});
dial.addEventListener("pointermove", (event) => {
  if (!drag || !dial.hasPointerCapture(event.pointerId)) return;
  setTempo(drag.bpm + event.clientX - drag.x + drag.y - event.clientY);
});
dial.addEventListener("lostpointercapture", () => {
  drag = null;
});

function updateReference() {
  updateDeck();
  desk.update(
    tabScore,
    mode.value === "song" && bpm.checkValidity() ? Number(bpm.value) : 0,
  );
  find("referenceInputs").hidden = mode.value !== "song";
  find("densityLabel").hidden = mode.value !== "free";
  let reference = null;
  try {
    reference = referenceForMode();
    showMessage();
  } catch (error) {
    showMessage(error.message);
  }
  loadedReference = mode.value === "song" ? reference : null;
  setText(
    "#modeHint",
    mode.value === "free"
      ? "Tempo ölçümü için eşit aralıklarla en az beş nota çal."
      : "Dört vuruşu dinle. Parçaya bir sonraki vuruşta, varsa ilk susla başla.",
  );
  prepareReferenceStrip(reference);
  renderLive(null, reference);
  sync();
}

function updateMetronome() {
  const button = find("metronomeBtn");
  setText(button, metronome.isPlaying ? "Metronomu durdur" : "Metronomu aç");
  button.setAttribute("aria-pressed", String(metronome.isPlaying));
}

function stopMetronome() {
  metronome.stop();
  updateMetronome();
}

function position({ string, fret }) {
  return t("{string}. tel / {fret}. perde", { string, fret });
}

function prepareReferenceStrip(reference) {
  markedTarget = null;
  const strip = find("referenceStrip");
  strip.replaceChildren();
  if (!reference) return;
  for (const target of reference.notes) {
    const item = document.createElement("li");
    const note = document.createElement("strong");
    const fret = document.createElement("small");
    note.textContent = noteName(target.midi);
    setText(fret, "{string}. tel / {fret}. perde", target);
    item.append(note, fret);
    strip.append(item);
  }
}

function displayMetric(id, value) {
  const node = find(id);
  const text = String(value);
  if (node.textContent !== text) node.textContent = text;
}

function renderLive(report, reference = session?.reference, finished = false) {
  lastLiveView = [report, reference, finished];
  const rhythm = report?.rhythm;
  const current = report?.preview ?? report?.latest;
  const detected = current?.midi != null;
  displayMetric(
    "pitchTrust",
    current ? Math.round(current.confidence * 100) + "%" : "—",
  );
  displayMetric("liveBpm", rhythm ? Math.round(rhythm.estimatedBpm) : "—");
  displayMetric("liveConsistency", rhythm ? rhythm.consistencyScore : "—");
  displayMetric("liveNote", detected ? noteName(current.midi) : "—");
  const positions = detected
    ? fretPositions(current.midi, reference?.tuning)
    : [];
  setText(
    "#livePositions",
    positions.length
      ? "Olası konumlar · {positions}"
      : current
        ? "Bu vuruşta gitar konumu belirlenemedi."
        : "Tek tek çal. Duyulan notanın olası tel ve perdeleri burada görünür.",
    { positions: positions.map(position).join(" · ") },
  );
  const attacks = report?.attacks ?? [];
  find("noteTrail").hidden = !attacks.length;
  const trail = attacks.map((attack) =>
    attack.midi === null ? "?" : noteName(attack.midi),
  );
  const key = trail.join(" ");
  if (key !== recentTrail) {
    recentTrail = key;
    find("noteTrail").replaceChildren(
      ...trail.map((label) => {
        const item = document.createElement("li");
        item.textContent = label;
        return item;
      }),
    );
  }
  find("songLive").hidden = !reference;
  if (!reference) {
    practiceView.render(report);
    return;
  }
  const elapsed = report?.duration ?? 0;
  if (state === "recording" && report && mode.value === "song") {
    const rows = (report.song?.rows || []).filter(
      (r) =>
        r.status !== "missing" || r.target.time + r.target.tolerance <= elapsed,
    );
    academy.follow(elapsed, rows);
    desk.score(rows);
    desk.follow(
      Math.max(0, elapsed - (inputControls.profile().delay || 0) / 1000),
      report.song?.rows,
      (report.preview ?? report.latest)?.midi,
    );
  }
  const targetIndex = reference.notes.findIndex(
    (note) => elapsed <= note.time + note.tolerance,
  );
  const target = !finished && reference.notes[targetIndex];
  practiceView.render(report, reference, target);
  if (target) {
    setText("#songTarget", "Sıradaki · {note} · {position} · {time} sn", {
      note: noteName(target.midi),
      position: position(target),
      time: target.time.toFixed(1),
    });
  } else {
    setText("#songTarget", "Referans bölümü sona erdi.");
  }
  const song = report?.song;
  setText(
    "#songProgress",
    "{correct}/{total} doğru nota · {wrong} farklı · {missing} eksik",
    {
      correct: song?.correct ?? 0,
      total: reference.notes.length,
      wrong: song?.wrong ?? 0,
      missing: song?.missing ?? 0,
    },
  );
  const strip = find("referenceStrip");
  const next = target ? strip.children[targetIndex] : null;
  if (next !== markedTarget) {
    markedTarget?.removeAttribute("aria-current");
    next?.setAttribute("aria-current", "step");
    if (next && report) {
      const left = next.offsetLeft;
      if (
        left < strip.scrollLeft ||
        left + next.offsetWidth > strip.scrollLeft + strip.clientWidth
      )
        strip.scrollLeft = left;
    }
    if (!report) strip.scrollLeft = 0;
    markedTarget = next;
  }
}

function resetLive() {
  find("timer").closest(".live-board").style.setProperty("--travel", "0%");
  find("timer").textContent = "00:00";
  lastWaveformSignal = -Infinity;
  canvas.hidden = true;
  canvas.getContext("2d").clearRect(0, 0, canvas.width, canvas.height);
  renderLive(null);
}

function showSession(report, blob, filename, tuning, source = "microphone") {
  const file = source === "file";
  const checkable = file || mode.value === "free";
  find("inspectLast").hidden = file;
  find("takeNotice").hidden = file;
  find("checkLast").hidden = !checkable;
  if (checkable) rememberStrings(report.allAttacks, source);
  find("studioReturn").hidden = true;
  const screenClosed = practiceView.complete(report);
  if (blob.size) player.setSource(blob, filename, report.duration);
  else player.clear();
  calibration.setLatest(
    createCalibration(report, { audioName: filename, tuning }),
    blob,
  );
  coach.show(report);
  tape.review(report, practiceView.sessions);
  showWaveform(report);
  Promise.resolve(screenClosed).then(() => {
    openStudio("rapor", true);
    find("reportHeading").focus({ preventScroll: true });
  });
}

function pausePlayback() {
  player.pause();
  calibration.pause();
}

function stopRecording() {
  if (state !== "recording") return;
  setState("finishing");
  status("Seans değerlendiriliyor…");
  recorder.stop();
}

const recorder = new GuitarRecorder({
  canvas,
  onLevel(level) {
    desk.level(level?.db);
    inputControls.setLevel(level);
    const now = performance.now();
    if (state === "recording" && level?.db > -45) lastWaveformSignal = now;
    canvas.hidden =
      state !== "recording" || !level || now - lastWaveformSignal > 500;
  },
  onTime(seconds) {
    const total = session.reference?.duration ?? 180;
    find("timer")
      .closest(".live-board")
      .style.setProperty(
        "--travel",
        Math.min(24, (24 * seconds) / total) + "%",
      );
    find("timer").textContent =
      String(Math.floor(seconds / 60)).padStart(2, "0") +
      ":" +
      String(seconds % 60).padStart(2, "0");
  },
  onSamples(samples, time) {
    if (!session || !["recording", "finishing"].includes(state)) return;
    const previous = session.preview;
    const pending = session.pending;
    session.push(samples, time);
    if (
      state === "recording" &&
      (previous !== session.preview ||
        (pending && pending !== session.pending) ||
        session.time - lastRender >= 0.12)
    ) {
      lastRender = session.time;
      renderLive(session.report());
    }
    if (session.reference && session.time >= session.reference.duration + 0.18)
      stopRecording();
  },
  onChunk(blob) {
    academy.draft(blob);
  },
  onComplete(blob, extension) {
    const report = session.report(true);
    const completed =
      !session.reference || report.duration >= session.reference.duration;
    academy.complete(blob, report, completed);
    if (report.song) desk.score(report.song.rows);
    renderLive(report, session.reference, true);
    setState("idle");
    status("Seans tamamlandı.");
    showSession(
      report,
      blob,
      "gitar-kaydi." + extension,
      session.reference?.tuning,
    );
    if (mode.value === "song" && session.reference)
      desk.finish(report, completed);
  },
  onError(message) {
    recordAttempt++;
    stopMetronome();
    session = null;
    setState("idle");
    status("Kayıt bekleniyor");
    showMessage(message);
  },
});

const inputControls = initializeInputControls({
  onMeter: displayLevel,
  onStart() {
    pausePlayback();
    stopMetronome();
    setState("testing");
  },
  onStop() {
    setState("idle");
  },
});

const tuner = initializeTuner({
  getInputOptions: () => ({
    ...inputControls.options(),
    threshold: inputControls.profile().noise?.threshold,
  }),
  onLevel: (level) => inputControls.setLevel(level),
  onInputReady: (info) => inputControls.showConnection(info),
  onStart() {
    pausePlayback();
    stopMetronome();
    setState("tuning");
  },
  onStop() {
    setState("idle");
  },
});

const toolKeys = document.querySelectorAll("#tools button");
function ensureTool() {
  if (!document.querySelector('#tools [aria-expanded="true"]'))
    selectTool(find("sourceKey"));
}
if (document.body.dataset.view === "tools") ensureTool();
document.addEventListener("enter-tools", ensureTool);
document.addEventListener("leave-tools", () => selectTool(null));
function selectTool(selected) {
  if (selected !== find("sourceKey")) {
    if (state === "testing") inputControls.stop();
    if (state === "tuning") tuner.stop();
  }
  if (!find("calibration").hidden && selected !== find("calibrationKey"))
    pausePlayback();
  for (const key of toolKeys) {
    const active = key === selected;
    key.setAttribute("aria-expanded", String(active));
    find(key.getAttribute("aria-controls")).hidden = !active;
  }
}
for (const key of toolKeys) {
  key.addEventListener("click", () => {
    selectTool(key.getAttribute("aria-expanded") === "true" ? null : key);
  });
}
find("checkLast").onclick = () => selectTool(find("sourceKey"));
find("startStrings").onclick = () => {
  selectTool(null);
  mode.value = "free";
  mode.dispatchEvent(new Event("change", { bubbles: true }));
};
find("reviewNotes").addEventListener("click", () => {
  openStudio("tools");
  selectTool(find("calibrationKey"));
  find("calibrationKey").focus({ preventScroll: true });
  find("tools").scrollIntoView({ block: "start" });
});

record.addEventListener("click", async () => {
  if (state === "recording") {
    stopRecording();
    return;
  }
  if (state === "preparing") {
    recordAttempt++;
    stopMetronome();
    recorder.dispose();
    session = null;
    setState("idle");
    status("Kayıt bekleniyor");
    return;
  }
  if (state !== "idle") return;
  const attempt = ++recordAttempt;
  try {
    const target = readBpm();
    const reference = referenceForMode();
    if (mode.value === "song" && !reference)
      throw new AnalysisError("Önce bir referans bölümü seç.");
    const profile = inputControls.profile();
    const aligned = alignReference(reference, profile.delay);
    if (aligned && aligned.duration + 0.2 > maximumSessionSeconds)
      throw new AnalysisError(
        "Parça bu tempoda çok uzun. Daha kısa bir bölüm seç.",
      );
    setState("preparing");
    showMessage();
    pausePlayback();
    stopMetronome();
    status("Ses girişi hazırlanıyor…");
    const info = await recorder.prepare(inputControls.options());
    if (!info || attempt !== recordAttempt) return;
    inputControls.showConnection(info);
    session = new PracticeSession(info.sampleRate, {
      live: true,
      threshold: profile.noise?.threshold,
      predictPitch: learning.forSession(reference?.tuning),
      bpm: target,
      density: Number(density.value),
      reference: aligned,
    });
    lastRender = -Infinity;
    prepareReferenceStrip(reference);
    resetLive();
    if (reference || countIn.checked) {
      const ready = await metronome.countIn(target, (remaining) =>
        status("Hazır ol: {remaining}", { remaining }),
      );
      if (!ready || attempt !== recordAttempt) return;
    }
    setState("recording");
    recorder.start();
    academy.begin(target, session.reference);
    status("Kaydediliyor");
  } catch (error) {
    if (attempt !== recordAttempt) return;
    recorder.dispose();
    session = null;
    setState("idle");
    status("Kayıt bekleniyor");
    showMessage(
      error instanceof AnalysisError ? error.message : inputError(error),
    );
  }
});

function activateReference(score, name, tempo) {
  tabScore = score;
  bpm.value = tempo ?? Math.round(score.bpm);
  setText("#referenceStatus", "{name} çalışmaya hazır.", { name });
  updateReference();
}

find("referenceFile").addEventListener("change", async (event) => {
  const file = event.target.files[0];
  event.target.value = "";
  if (!file || state !== "idle") return;
  const attempt = ++importAttempt;
  importer.close();
  imported = null;
  loadedReference = null;
  tabScore = null;
  find("referenceParts").hidden = true;
  importPending = true;
  updateReference();
  setText("#referenceStatus", "Referans okunuyor…");
  try {
    if (/\.json$/i.test(file.name)) {
      if (!file.size || file.size > 1024 * 1024)
        throw new AnalysisError(
          "Boş olmayan ve en fazla 1 MB bir JSON dosyası seç.",
        );
      const content = await file.text();
      if (attempt !== importAttempt || pageHidden) return;
      let score;
      try {
        score = parseScore(content, { song: desk.hasTitle });
      } catch {
        throw new AnalysisError("Ritim İzi JSON dosyası okunamadı.");
      }
      activateReference(score, file.name);
      return;
    }
    const info = await importer.open(file);
    if (attempt !== importAttempt || pageHidden) return;
    imported = { ...info, title: info.title || file.name };
    const part = find("referencePart");
    part.replaceChildren(
      ...info.parts.map(({ key, name }) => new Option(name, key)),
    );
    const first = find("referenceFirst");
    const last = find("referenceLast");
    first.max = last.max = info.measures;
    first.value = "1";
    last.value = String(
      desk.hasTitle ? info.measures : Math.min(info.measures, 4),
    );
    find("referenceParts").hidden = false;
    setText("#referenceStatus", "{name} · {count} ölçü. Parti ve bölüm seç.", {
      name: imported.title,
      count: info.measures,
    });
  } catch (error) {
    if (attempt !== importAttempt) return;
    importer.close();
    setText("#referenceStatus", error.message);
  } finally {
    if (attempt === importAttempt) {
      importPending = false;
      sync();
    }
  }
});

find("referenceApply").addEventListener("click", async () => {
  if (!imported || state !== "idle" || importPending) return;
  const attempt = importAttempt;
  const first = Number(find("referenceFirst").value);
  const last = Number(find("referenceLast").value);
  if (
    !Number.isInteger(first) ||
    !Number.isInteger(last) ||
    first < 1 ||
    first > last ||
    last > imported.measures
  ) {
    setText("#referenceStatus", "Geçerli bir ölçü aralığı seç.");
    return;
  }
  loadedReference = null;
  tabScore = null;
  importPending = true;
  updateReference();
  try {
    const { score, warnings } = await importer.convert(
      find("referencePart").value,
      first,
      last,
      desk.hasTitle,
    );
    if (attempt !== importAttempt || pageHidden) return;
    activateReference(score, imported.title);
    if (warnings.length && loadedReference)
      setText("#referenceStatus", "{name} · {warning}", {
        name: imported.title,
        warning: warnings.map((warning) => t(warning)).join(" "),
      });
  } catch (error) {
    if (attempt === importAttempt) setText("#referenceStatus", error.message);
  } finally {
    if (attempt === importAttempt) {
      importPending = false;
      sync();
    }
  }
});

let oldDraft;
try {
  oldDraft = loadScoreDraft(localStorage);
} catch {
  /* Keep the prior browser data. */
}
find("oldDraft").hidden = !oldDraft;
find("oldDraft").addEventListener("click", () => {
  if (!oldDraft || state !== "idle") return;
  importAttempt++;
  importPending = false;
  importer.close();
  imported = null;
  loadedReference = null;
  tabScore = null;
  find("referenceParts").hidden = true;
  try {
    activateReference(oldDraft.score, t("Eski taslak"));
  } catch (error) {
    setText("#referenceStatus", error.message);
    updateReference();
  }
});

find("metronomeBtn").addEventListener("click", async () => {
  try {
    if (metronome.isPlaying) metronome.stop();
    else await metronome.start(readBpm());
    updateMetronome();
  } catch (error) {
    showMessage(
      error instanceof AnalysisError
        ? error.message
        : "Metronom başlatılamadı.",
    );
  }
});

find("fileInput").addEventListener("change", sync);
find("analyzeBtn").addEventListener("click", async () => {
  const file = find("fileInput").files[0];
  if (state !== "idle" || !file) return;
  let context;
  try {
    const target = readBpm();
    if (!file.size || file.size > 30 * 1024 * 1024)
      throw new AnalysisError(
        "Boş olmayan ve en fazla 30 MB boyutunda bir ses dosyası seç.",
      );
    showMessage();
    stopMetronome();
    pausePlayback();
    setState("analyzing");
    context = new AudioContext();
    const buffer = await context.decodeAudioData(await file.arrayBuffer());
    if (pageHidden) return;
    let samples = buffer.getChannelData(0);
    let highestEnergy = -1;
    for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
      const candidate = buffer.getChannelData(channel);
      let energy = 0;
      for (let index = 0; index < candidate.length; index += 100)
        energy += candidate[index] ** 2;
      if (energy > highestEnergy) {
        highestEnergy = energy;
        samples = candidate;
      }
    }
    if (buffer.duration < 3 || buffer.duration > 180)
      throw new AnalysisError(
        "3 saniye ile 3 dakika arasında bir kayıt kullan.",
      );
    const notesPerBeat = Number(density.value);
    const recording = new PracticeSession(buffer.sampleRate, {
      predictPitch: learning.forSession(),
      bpm: target,
      density: notesPerBeat,
    });
    for (let index = 0; index < samples.length; index += buffer.sampleRate) {
      recording.push(
        samples.subarray(index, index + buffer.sampleRate),
        index / buffer.sampleRate,
      );
    }
    const report = recording.report(true);
    report.duration = buffer.duration;
    try {
      report.rhythm = analyzeRhythm(
        samples,
        buffer.sampleRate,
        target,
        notesPerBeat,
      );
    } catch (error) {
      if (!(error instanceof AnalysisError)) throw error;
      report.rhythm = null;
    }
    showSession(report, file, file.name, undefined, "file");
  } catch (error) {
    if (!pageHidden)
      showMessage(
        error instanceof AnalysisError
          ? error.message
          : "Ses dosyası okunamadı. Başka bir dosya veya WAV biçimini dene.",
      );
  } finally {
    if (context && context.state !== "closed") await context.close();
    if (!pageHidden) setState("idle");
  }
});

mode.addEventListener("change", updateReference);
bpm.addEventListener("input", () => {
  stopMetronome();
  updateReference();
});

document.addEventListener("preferenceschange", () => {
  updateDeck();
  renderLive(...lastLiveView);
});

window.addEventListener("pagehide", (event) => {
  pageHidden = true;
  recordAttempt++;
  importAttempt++;
  importPending = false;
  importer.close();
  imported = null;
  find("referenceParts").hidden = true;
  recorder.dispose();
  session = null;
  tuner.stop();
  inputControls.stop();
  pausePlayback();
  if (!event.persisted) {
    inputControls.dispose();
    player.clear();
    calibration.dispose();
  }
  metronome.dispose();
});

window.addEventListener("pageshow", (event) => {
  if (!event.persisted) return;
  pageHidden = false;
  setState("idle");
  status("Kayıt bekleniyor");
  updateReference();
});

initExperience(tape);
updateReference();
