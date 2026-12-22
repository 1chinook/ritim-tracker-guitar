import { setText, t } from "./preferences.js";
import { noteName } from "./practice-session.js";
import { createRecordingPlayer } from "./recording-player.js";
import {
  calibrationLimit,
  correctCalibration,
  parseCalibration,
  rowTime,
} from "./calibration.js";

const pageSize = 16;
const labels = {
  detected: "Algılandı",
  correct: "Doğru nota",
  wrong: "Farklı nota",
  uncertain: "Belirsiz nota",
  missing: "Eksik vuruş",
  extra: "Fazla vuruş",
  manual: "Elle eklendi",
};
const find = (id) => document.getElementById(id);

export function createCalibrationView(reportPlayer, learning) {
  const latestButton = find("calibrationLatest");
  const filter = find("calibrationFilter");
  const form = find("calibrationEdit");
  const kind = find("calibrationKind");
  const time = find("calibrationTime");
  const string = find("calibrationString");
  const fret = find("calibrationFret");
  const attachedPlayer = createRecordingPlayer(find("calibrationPlayback"));
  let latest;
  let active;
  let audio;
  let editing;
  let dirty = false;
  let page = 0;
  let opening = 0;

  const status = (message, values) =>
    setText("#calibrationStatus", message, values);
  function showLearning() {
    find("resetLearning").hidden = !learning.count;
    find("learningStatus").hidden = !learning.count && learning.persistent;
    setText(
      "#learningStatus",
      learning.persistent
        ? "Sonraki seanslar için bu tarayıcıda {count} nota örneği kayıtlı."
        : "Tarayıcıya kaydedilemedi. {count} örnek bu sayfa açıkken kullanılacak.",
      { count: learning.count },
    );
  }
  showLearning();
  find("resetLearning").addEventListener("click", () => {
    if (
      !window.confirm(
        t("Bu tarayıcıdaki tüm öğrenilmiş nota örnekleri silinsin mi?"),
      )
    )
      return;
    learning.clear();
    showLearning();
    status(
      learning.persistent
        ? "Öğrenilen notalar sıfırlandı."
        : "Tarayıcıdaki örnekler silinemedi.",
    );
  });
  const hasAudio = () => Boolean(audio?.blob.size);
  const currentPlayer = () =>
    audio && audio === latest?.audio ? reportPlayer : attachedPlayer;
  const describePosition = (note, midi) =>
    t("{note} · {string}. tel / {fret}. perde", {
      ...note,
      note: noteName(midi),
    });

  function renderRow(row) {
    const item = document.createElement("li");
    const body = document.createElement("div");
    const header = document.createElement("strong");
    const observation = document.createElement("p");
    const actions = document.createElement("div");
    const edit = document.createElement("button");
    setText(header, "{time} sn · {label}", {
      time: rowTime(row).toFixed(3),
      label: t(labels[row.status]),
    });
    observation.className = "help";
    if (row.detected || row.expected) {
      setText(
        observation,
        row.expected ? "Duyulan {heard} · Hedef {expected}" : "Duyulan {heard}",
        {
          heard:
            row.detected?.midi != null
              ? noteName(row.detected.midi)
              : row.detected
                ? t("Belirsiz nota")
                : "—",
          expected: row.expected
            ? describePosition(row.expected, row.expected.midi)
            : "—",
        },
      );
      body.append(header, observation);
    } else body.append(header);
    if (row.detected?.learnedMidi != null) {
      const learned = document.createElement("p");
      setText(learned, "Kalibrasyonla tanınan {note}", {
        note: noteName(row.detected.learnedMidi),
      });
      body.append(learned);
    }
    if (row.correction) {
      const corrected = document.createElement("p");
      corrected.className = "calibration-corrected";
      if (row.correction.kind === "note") {
        const { correction } = row;
        setText(corrected, "Düzeltilen {position}", {
          position: describePosition(
            correction,
            active.tuning[correction.string - 1] + correction.fret,
          ),
        });
      } else setText(corrected, "Vuruş yoktu");
      body.append(corrected);
    }
    actions.className = "calibration-row-actions";
    edit.type = "button";
    edit.className = "ghost";
    setText(edit, "Düzenle");
    edit.setAttribute(
      "aria-label",
      t("{time} sn vuruşunu düzenle", { time: rowTime(row).toFixed(3) }),
    );
    edit.addEventListener("click", () => editRow(row, item));
    if (hasAudio() && rowTime(row) < active.duration) {
      const listen = document.createElement("button");
      listen.type = "button";
      listen.className = "ghost";
      setText(listen, "Buradan dinle");
      listen.addEventListener(
        "click",
        () => void currentPlayer().playFrom(Math.max(0, rowTime(row) - 0.25)),
      );
      actions.append(listen);
    }
    actions.append(edit);
    item.append(body, actions);
    return item;
  }

  function render() {
    find("calibrationRows").before(form);
    find("calibrationContent").hidden = find("calibrationExport").hidden =
      !active;
    latestButton.hidden = !latest || active?.id === latest.document.id;
    if (!active) return;
    find("calibrationAudioLabel").hidden =
      hasAudio() && audio === latest?.audio;
    setText("#calibrationSource", "{name} · {count} vuruş kaydı", {
      name: active.audioName,
      count: active.entries.length,
    });
    const rows = active.entries
      .filter((row) => {
        if (filter.value === "corrected") return row.correction;
        if (filter.value === "review")
          return (
            !row.correction &&
            ["wrong", "missing", "extra", "uncertain"].includes(row.status)
          );
        return true;
      })
      .sort((first, second) => rowTime(first) - rowTime(second));
    const pages = Math.max(1, Math.ceil(rows.length / pageSize));
    page = Math.max(0, Math.min(page, pages - 1));
    find("calibrationRows").replaceChildren(
      ...rows.slice(page * pageSize, (page + 1) * pageSize).map(renderRow),
    );
    find("calibrationPages").hidden = pages === 1;
    find("calibrationPrev").disabled = page === 0;
    find("calibrationNext").disabled = page === pages - 1;
    setText("#calibrationPage", "{page} / {pages}", { page: page + 1, pages });
    if (!rows.length) {
      const empty = document.createElement("li");
      setText(
        empty,
        filter.value === "all"
          ? "Algılanan vuruş yok. Elle vuruş ekleyebilirsin."
          : "Bu görünümde vuruş yok.",
      );
      find("calibrationRows").append(empty);
    }
  }

  function updateFields() {
    const disabled = kind.value === "false-attack";
    find("calibrationPosition").hidden = disabled;
    time.disabled = string.disabled = fret.disabled = disabled;
  }

  function editRow(row, item) {
    editing = row;
    const corrected = row?.correction;
    const guess = corrected?.kind === "note" ? corrected : row?.expected;
    kind.value = corrected?.kind ?? "note";
    kind.options[1].disabled = !row?.detected;
    time.max = String(active.duration);
    time.value = (
      row
        ? Math.min(active.duration, rowTime(row))
        : Math.min(active.duration, currentPlayer().position())
    ).toFixed(3);
    string.value = guess?.string ?? "";
    fret.value = guess?.fret ?? "";
    setText(
      "#calibrationEditTitle",
      row ? "Vuruşu düzenle" : "Eksik vuruş ekle",
    );
    find("calibrationReset").hidden = !corrected;
    if (item) item.append(form);
    else find("calibrationRows").before(form);
    form.hidden = false;
    updateFields();
    find("calibrationEditTitle").focus();
  }

  function endEdit() {
    editing = null;
    form.hidden = true;
  }

  function open(document, source) {
    reportPlayer.pause();
    active = document;
    audio = source;
    dirty = false;
    page = 0;
    endEdit();
    filter.value = "all";
    attachedPlayer.clear();
    if (source && source !== latest?.audio) {
      attachedPlayer.setSource(source.blob, source.filename, active.duration);
    }
    status("");
    render();
  }

  const canReplace = () =>
    !dirty ||
    window.confirm(
      t(
        "Bu kalibrasyonda JSON olarak kaydedilmemiş düzeltmeler var. Başka bir dosya açılsın mı?",
      ),
    );
  latestButton.addEventListener("click", () => {
    if (latest.document.id === active?.id) return;
    if (!canReplace()) return;
    opening++;
    open(latest.document, latest.audio);
  });
  find("calibrationFile").addEventListener("change", async (event) => {
    const file = event.target.files[0];
    event.target.value = "";
    if (!file) return;
    const attempt = ++opening;
    try {
      if (!file.size || file.size > calibrationLimit)
        throw new Error(
          "Kalibrasyon JSON dosyası boş olamaz ve en fazla 2 MB olabilir.",
        );
      const content = await file.text();
      if (attempt !== opening) return;
      const document = parseCalibration(content);
      if (!canReplace()) return;
      learning.update(document);
      showLearning();
      open(
        document,
        document.id === latest?.document.id
          ? latest.audio
          : document.id === active?.id
            ? audio
            : null,
      );
      status("Kalibrasyon dosyası açıldı.");
    } catch (error) {
      if (attempt === opening) status(error.message);
    }
  });
  find("calibrationAudio").addEventListener("change", (event) => {
    const blob = event.target.files[0];
    event.target.value = "";
    if (!blob?.size || !active) return;
    audio = { blob, filename: blob.name };
    attachedPlayer.setSource(blob, blob.name, active.duration);
    render();
  });
  find("calibrationExport").addEventListener("click", () => {
    const blob = new Blob([JSON.stringify(active, null, 2) + "\n"], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "ritim-kalibrasyon-" + active.id + ".json";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    dirty = false;
    status("Kalibrasyon JSON dosyası indirildi.");
  });
  find("calibrationAdd").addEventListener("click", () => editRow(null));
  kind.addEventListener("change", updateFields);
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    try {
      const correction =
        kind.value === "false-attack"
          ? { kind: kind.value }
          : {
              kind: "note",
              time: time.valueAsNumber,
              string: string.valueAsNumber,
              fret: fret.valueAsNumber,
            };
      correctCalibration(active, editing, correction);
      learning.update(active);
      showLearning();
      dirty = true;
      endEdit();
      render();
      status("Vuruş düzeltildi.");
    } catch (error) {
      status(error.message);
    }
  });
  find("calibrationReset").addEventListener("click", () => {
    correctCalibration(active, editing, null);
    learning.update(active);
    showLearning();
    dirty = true;
    endEdit();
    render();
    status("Düzeltme kaldırıldı.");
  });
  find("calibrationCancel").addEventListener("click", endEdit);
  filter.addEventListener("change", () => {
    page = 0;
    render();
  });
  find("calibrationPrev").addEventListener("click", () => {
    page--;
    render();
  });
  find("calibrationNext").addEventListener("click", () => {
    page++;
    render();
  });
  document.addEventListener("preferenceschange", render);
  window.addEventListener("beforeunload", (event) => {
    if (!dirty) return;
    event.preventDefault();
    event.returnValue = true;
  });

  return {
    setLatest(document, blob) {
      const wasUsingReport = active?.id === latest?.document.id;
      latest = {
        document,
        audio: blob.size ? { blob, filename: document.audioName } : null,
      };
      if (!active || (wasUsingReport && !dirty && form.hidden)) {
        open(document, latest.audio);
      } else {
        if (wasUsingReport && hasAudio())
          attachedPlayer.setSource(audio.blob, audio.filename, active.duration);
        render();
      }
    },
    pause: attachedPlayer.pause,
    dispose: attachedPlayer.clear,
  };
}
