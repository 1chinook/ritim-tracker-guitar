import { performanceDesk } from "./performance.js";
import { neck } from "./academy-neck.js";
import { band } from "./academy-band.js";
import { mentor } from "./academy-coach.js";
import { compileScore } from "./score-timeline.js";
import { ticksPerBeat } from "./score-document.js";
import { createReference } from "./practice-session.js";
import { passage, sections, takeResult } from "./song-studio.js";

import { assess, practiceBrief, advice } from "./adaptive.js";
import { highway } from "./highway.js";
export function createTabPlayer({
  refresh,
  setTempo,
  pickTone,
  persist,
  switchTone,
}) {
  const find = (id) => document.getElementById(id);
  const root = find("tabPlayer"),
    track = find("tabTrack"),
    play = find("tabPlay"),
    seek = find("tabSeek"),
    reset = find("tabReset"),
    time = find("tabTime");
  const a = find("barA"),
    b = find("barB"),
    menu = find("passages"),
    loop = find("repeatTab"),
    speed = find("tabSpeed"),
    auto = find("autoStep"),
    name = find("sectionName"),
    remove = find("removePart"),
    hint = find("takeStatus"),
    retry = find("weakBar");
  const tr = (x, y) => (document.documentElement.lang === "en" ? y : x);
  const back = find("studioReturn");
  const lane = highway(find, tr),
    adaptive = find("adaptiveMode"),
    smart = find("smartLoop");
  let history = [],
    secondsTotal = 0,
    best = 0,
    liveFrame = 0,
    heard,
    playing = false;
  function progress() {
    return {
      first: +a.value,
      last: +b.value,
      tick: +seek.value,
      selected,
      history,
      secondsTotal,
      best,
    };
  }
  function remember() {
    if (timeline && range && bpm) persist(progress());
  }
  function percent(first, last) {
    const take = history.findLast((t) => t.first === first && t.last === last);
    return take ? " · " + take.mastery + "/100" : "";
  }
  function brief() {
    mentor(find("mentor"), tr, history, bpm);
    find("mastery").textContent =
      tr("Ustalık", "Mastery") + (percent(+a.value, +b.value) || " · —");
    find("songAdvice").textContent = advice(history, tr);
    const { error } = practiceBrief(history);
    find("songAdvice").dataset.goal =
      {
        early: "rhythm",
        late: "rhythm",
        wrong: "strings",
        extra: "picking",
        missing: "picking",
        uncertain: "strings",
      }[error] || "speed";
    if (find("tcSongPlan")) find("tcSongPlan").hidden = !history.length;
    if (find("tcSong"))
      find("tcSong").textContent = find("songAdvice").textContent;
  }
  const stage = performanceDesk(find, tr);
  document.addEventListener("leave-practice", () => {
    root.classList.remove("academyFocus", "expanded");
    find("fullTab").textContent = tr("Tam ekran", "Fullscreen");
    if (document.fullscreenElement === root)
      document.exitFullscreen().catch(() => {});
  });
  find("fullTab").onclick = async () => {
    try {
      if (root.classList.contains("expanded")) {
        root.classList.remove("expanded");
        find("fullTab").textContent = tr("Tam ekran", "Fullscreen");
        return;
      }
      if (document.fullscreenElement) await document.exitFullscreen();
      else await root.requestFullscreen();
    } catch {
      find("fullTab").textContent = root.classList.toggle("expanded")
        ? tr("Küçült", "Exit")
        : tr("Tam ekran", "Fullscreen");
    }
  };
  document.addEventListener(
    "fullscreenchange",
    () =>
      (find("fullTab").textContent =
        document.fullscreenElement === root
          ? tr("Küçült", "Exit")
          : tr("Tam ekran", "Fullscreen")),
  );
  find("takeTab").onclick = () => find("recordBtn").click();
  adaptive.onchange = () => {
    if (adaptive.checked) auto.checked = false;
  };
  auto.onchange = () => {
    if (auto.checked) adaptive.checked = false;
  };
  find("halfSpeed").onclick = () => {
    adaptive.checked = true;
    auto.checked = false;
    setTempo(Math.max(30, score.bpm / 2));
    remember();
  };
  speed.onchange = remember;
  seek.onchange = remember;
  back.onclick = () => {
    if (!retry.hidden) retry.click();
    root.scrollIntoView({ block: "center" });
    play.focus({ preventScroll: true });
  };
  let range,
    count,
    marks = [],
    weak,
    selected,
    score,
    bpm,
    timeline,
    frame = 0,
    origin = 0,
    index = 0;
  const rate = () => (bpm * ticksPerBeat) / 60;
  function options() {
    name.placeholder = tr("Bölüm adı · ör. Solo", "Section name · e.g. Solo");
    const item = (m, id) =>
      new Option(
        (m.name ?? tr("Ölçü", "Bars")) +
          " · " +
          m.first +
          "–" +
          m.last +
          percent(m.first, m.last),
        id,
      );
    menu.replaceChildren(
      new Option(
        tr("Tümü", "All") + " · 1–" + count + percent(1, count),
        "all",
      ),
      ...marks.map((m, i) => item(m, "m" + i)),
      ...sections(count).map((m, i) => item(m, "s" + i)),
      new Option(tr("Özel aralık", "Custom range"), "custom"),
    );
    menu.value = selected;
    remove.hidden = !selected.startsWith("m");
  }
  function choose(first, last, id = "custom") {
    pause();
    range = passage(score, timeline, first, last);
    stage.score([]);
    queueMicrotask(() => window.dispatchEvent(new Event("clip-change")));
    a.value = first;
    b.value = last;
    seek.min = range.start;
    seek.max = range.end;
    selected = id;
    lane.select(timeline.events, range);
    brief();
    options();
    const mark = id.startsWith("m") ? marks[+id.slice(1)] : null;
    name.value = mark?.name ?? "";
    if (mark) pickTone(mark.name);
    position(range.start);
    hint.textContent = "";
    retry.hidden = true;
    back.hidden = true;
  }
  function change(first, last, id) {
    choose(first, last, id);
    refresh();
    remember();
  }
  menu.onchange = () => {
    const id = menu.value;
    if (id === "custom") {
      menu.value = selected;
      a.focus();
      return;
    }
    const part =
      id === "all"
        ? { first: 1, last: count }
        : (id.startsWith("m") ? marks : sections(count))[+id.slice(1)];
    change(part.first, part.last, id);
  };
  a.onchange = b.onchange = () => {
    if (!a.checkValidity() || !b.checkValidity() || +a.value > +b.value) {
      a.value = range.start / timeline.measureTicks + 1;
      b.value = Math.ceil(range.end / timeline.measureTicks);
      hint.textContent = tr(
        "A ve B için sıralı, geçerli ölçüler seç.",
        "Select valid bars in ascending order.",
      );
      return;
    }
    change(+a.value, +b.value, "custom");
  };
  find("markPart").onclick = () => {
    const title = name.value.trim();
    if (!title) {
      name.focus();
      hint.textContent = tr("Bölüme bir ad ver.", "Name the section.");
      return;
    }
    const i = marks.findIndex((m) => m.name === title);
    if (i < 0 && marks.length >= 64) {
      hint.textContent = tr("En fazla 64 bölüm.", "Up to 64 sections.");
      return;
    }
    const idx = i < 0 ? marks.length : i;
    marks[idx] = { name: title, first: +a.value, last: +b.value };
    choose(+a.value, +b.value, "m" + idx);
    hint.textContent = tr(
      "Kalıcı olması için tabı kaydet.",
      "Save the TAB to keep this marker.",
    );
  };
  remove.onclick = () => {
    marks.splice(+selected.slice(1), 1);
    choose(+a.value, +b.value, "custom");
  };
  retry.onclick = () => {
    loop.checked = true;
    change(weak, weak, "custom");
  };
  speed.oninput = () => {
    setTempo((score.bpm * Number(speed.value)) / 100);
    speedLabel();
  };
  function speedLabel() {
    speed.min = Math.max(50, Math.ceil(3000 / score.bpm));
    speed.value = Math.round((100 * bpm) / score.bpm);
    find("speedLabel").textContent =
      Math.round((100 * bpm) / score.bpm) +
      "% · " +
      Math.round(bpm) +
      " / " +
      score.bpm +
      " BPM";
  }
  function label() {
    play.textContent =
      document.documentElement.lang === "en"
        ? frame
          ? "Pause"
          : "Follow TAB"
        : frame
          ? "Duraklat"
          : "Tabı izle";
  }

  const mixer = band(find("bandDesk"), tr),
    use = find("useBand"),
    panel = find("neckPanel"),
    draw = neck(find("academyNeck"), tr);
  let countUntil = 0,
    current = [[]];
  panel.ontoggle = () => {
    if (panel.open) draw(...current);
  };
  use.onchange = () => {
    if (use.checked) return mixer.unlock();
    mixer.stop();
    const now = performance.now();
    if (now < countUntil) origin += now - countUntil;
    countUntil = 0;
  };
  find("focusTab").onclick = () => root.classList.toggle("academyFocus");
  window.addEventListener("review-start", () => {
    if (frame) pause();
  });
  function pause() {
    mixer.stop();
    countUntil = 0;
    cancelAnimationFrame(frame);
    frame = 0;
    stage.stop();
    label();
  }
  function position(ticks) {
    const { events, totalTicks, measureTicks } = timeline;
    const tick = Math.max(range.start, Math.min(range.end, ticks));
    const last = index;
    while (index > 0 && events[index].startTicks > tick) index--;
    while (
      events[index + 1]?.startTicks <= tick &&
      events[index + 1].startTicks < range.end
    )
      index++;
    if (last !== index) {
      track.children[last].classList.remove("current");
      track.children[index].classList.add("current");
    }
    const e = events[index];
    if (current[0] !== e.notes || current[1] !== score.tuning) {
      current = [e.notes, score.tuning];
      if (panel.open) draw(...current);
    }
    if (use.checked && (playing || frame)) mixer.sync(tick / rate(), bpm, true);
    lane.show(events, index, score.tuning, range.end, heard);
    {
      const bar = 1 + Math.floor(Math.min(tick, range.end - 1) / measureTicks);
      const part = marks.findLast((m) => m.first <= bar && bar <= m.last);
      stage.position(
        (tick - range.start) / rate(),
        part?.name,
        bar,
        playing,
        !!frame,
      );
      if (playing || frame) switchTone(part?.name);
    }
    const x = e.x + (e.width * (tick - e.startTicks)) / e.durationTicks;
    track.style.transform = "translateX(" + -x + "px)";
    seek.value = Math.floor(tick);
    const value =
      bpm +
      " BPM · " +
      (1 + Math.floor(Math.min(tick, range.end - 1) / measureTicks)) +
      "/" +
      Math.ceil(totalTicks / measureTicks);
    if (time.textContent !== value) time.textContent = value;
  }
  function animate() {
    const now = performance.now();
    if (now < countUntil) {
      if (use.checked) mixer.sync((now - countUntil) / 1000, bpm, true);
      frame = requestAnimationFrame(animate);
      return;
    }
    let tick = ((now - origin) * rate()) / 1000;
    if (tick >= range.end && loop.checked) {
      tick = range.start + ((tick - range.start) % (range.end - range.start));
      origin = now - (tick * 1000) / rate();
    }
    position(tick);
    if (tick >= range.end) {
      pause();
      remember();
    } else frame = requestAnimationFrame(animate);
  }
  play.onclick = () => {
    if (frame) {
      pause();
      remember();
      return;
    }
    if (+seek.value >= range.end) position(range.start);
    window.dispatchEvent(new Event("academy-stop"));
    if (use.checked) {
      mixer.unlock();
      if (mixer.counts) countUntil = performance.now() + 240000 / bpm;
    }
    origin =
      Math.max(performance.now(), countUntil) -
      (Number(seek.value) * 1000) / rate();
    frame = requestAnimationFrame(animate);
    label();
  };
  seek.oninput = () => {
    pause();
    position(+seek.value);
  };
  reset.onclick = () => {
    pause();
    position(0);
    remember();
  };
  window.addEventListener("pagehide", () => {
    pause();
    remember();
  });
  document.addEventListener("preferenceschange", () => {
    label();
    if (timeline) {
      options();
      brief();
    }
  });
  return {
    get progress() {
      return progress();
    },
    get marks() {
      return marks;
    },
    get part() {
      return selected?.startsWith("m") ? marks[+selected.slice(1)]?.name : null;
    },
    get clip() {
      return range?.score;
    },
    get offset() {
      return timeline ? range.start / timeline.measureTicks : 0;
    },
    finish(report, completed) {
      if (!timeline || !report.song) return;
      const result = takeResult(
        report.song.rows,
        completed,
        bpm,
        score.bpm,
        report.duration,
      );
      const rows = report.song.rows;
      lane.paint(rows, report.duration, completed);
      const take = assess(rows, bpm, score.bpm, completed);
      if (completed) {
        history.push({
          ...take,
          suggestedBpm: Number(find("mentor").dataset.target) || undefined,
          first: +a.value,
          last: +b.value,
          weak: result.weak,
          date: Date.now(),
          bpm,
        });
        history = history.slice(-200);
        if (take.clean) best = Math.max(best, bpm);
        options();
        brief();
      }
      secondsTotal += report.duration;
      weak = result.weak;
      retry.hidden = !weak;
      if (adaptive.checked) result.next = take.next;
      const advance = (auto.checked || adaptive.checked) && result.next !== bpm;
      if (advance) {
        try {
          createReference(range.score, result.next);
          setTempo(result.next);
        } catch {
          /* The minimum spacing between attacks can limit speed. */
        }
      }
      if (completed && smart.checked && weak) {
        const original = weak;
        loop.checked = true;
        const notes = rows.filter((r) => r.target?.measure === weak).length;
        const first =
          notes < 2 && weak === +b.value ? Math.max(+a.value, weak - 1) : weak;
        change(
          first,
          notes < 2 ? Math.min(+b.value, weak + 1) : weak,
          "custom",
        );
        weak = original;
        play.click();
      }
      remember();
      hint.textContent = weak
        ? tr("Zor ölçü · ", "Tricky bar · ") + weak
        : advance && bpm === result.next
          ? tr("Yeni tempo · ", "New tempo · ") + bpm + " BPM"
          : tr("Tur bitti · ", "Take ended · ") + bpm + " BPM";
      back.textContent =
        hint.textContent + tr(" · Stüdyoya dön", " · Back to studio");
      back.hidden = false;
    },
    load(next, tempo, restored = [], saved) {
      if (score === next && bpm === tempo) return;
      back.hidden = true;
      pause();
      bpm = tempo;
      root.hidden = !next?.events.length || !tempo;
      find(root.hidden ? "neckHome" : "neckDock").append(panel);
      if (root.hidden) {
        current = [[]];
        draw([]);
      }
      if (score === next && timeline) {
        if (tempo) {
          speedLabel();
          position(+seek.value);
        }
        return;
      }
      score = next;
      timeline = null;
      range = null;
      marks = [];
      lane.reset();
      heard = undefined;
      history = Array.isArray(saved?.history)
        ? saved.history
            .slice(-200)
            .filter(
              (t) =>
                Number.isInteger(t?.mastery) &&
                t.mastery >= 0 &&
                t.mastery <= 100 &&
                Number.isFinite(t.date) &&
                (!t.weak || Number.isInteger(t.weak)),
            )
        : [];
      secondsTotal = Number.isFinite(saved?.secondsTotal)
        ? saved.secondsTotal
        : 0;
      best = Number.isInteger(saved?.best) ? saved.best : 0;
      brief();
      track.replaceChildren();
      if (!score?.events.length) return;
      timeline = compileScore(score, { song: true });
      count = Math.ceil(timeline.totalTicks / timeline.measureTicks);
      a.max = b.max = count;
      if (Array.isArray(restored))
        marks = restored
          .slice(0, 64)
          .filter(
            (m) =>
              typeof m?.name === "string" &&
              m.name.trim() &&
              m.name.length <= 36 &&
              Number.isInteger(m.first) &&
              Number.isInteger(m.last) &&
              m.first >= 1 &&
              m.first <= m.last &&
              m.last <= count,
          );
      loop.checked = false;
      speedLabel();
      let x = 0;
      const fragment = document.createDocumentFragment();
      for (const event of timeline.events) {
        event.x = x;
        event.width = Math.max(30, (76 * event.durationTicks) / ticksPerBeat);
        const column = document.createElement("span");
        column.style.left = x + "px";
        if (!event.offsetInMeasure) column.classList.add("bar");
        for (const note of event.notes) {
          const fret = document.createElement("b");
          fret.textContent = note.fret;
          fret.style.top = 10 + (note.string - 1) * 20 + "px";
          fret.setAttribute("aria-label", note.string + " · " + note.fret);
          column.append(fret);
        }
        if (!event.notes.length) column.textContent = "–";
        fragment.append(column);
        x += event.width;
      }
      track.append(fragment);
      index = 0;
      track.firstChild.classList.add("current");
      if (
        saved &&
        Number.isInteger(saved.first) &&
        Number.isInteger(saved.last) &&
        saved.first >= 1 &&
        saved.first <= saved.last &&
        saved.last <= count
      ) {
        const m = marks.findIndex(
          (x) => x.first === saved.first && x.last === saved.last,
        );
        choose(
          saved.first,
          saved.last,
          m >= 0
            ? "m" + m
            : saved.first === 1 && saved.last === count
              ? "all"
              : "custom",
        );
        if (Number.isFinite(saved.tick) && saved.tick < range.end)
          position(saved.tick);
      } else choose(1, count, "all");
    },
    level: stage.level,
    score: stage.score,
    setBusy(value) {
      stage.stop();
      cancelAnimationFrame(liveFrame);
      playing = false;
      mixer.stop();
      heard = undefined;
      back.disabled = value;
      if (value) back.hidden = true;
      for (const control of root.querySelectorAll("input,select,button"))
        if (!control.closest("#ghostDesk") && control.id !== "stageMode")
          control.disabled = value;
      find("fullTab").disabled = false;
      find("focusTab").disabled = false;
      if (value) {
        stage.score([]);
        pause();
        if (timeline) position(0);
      }
    },
    follow(seconds, rows, midi) {
      if (!timeline) return;
      if (!playing) {
        for (const col of track.querySelectorAll("[data-hit]")) {
          delete col.dataset.hit;
          delete col.dataset.sign;
        }
      }
      playing = true;
      heard = midi;
      if (rows) lane.paint(rows, seconds, false);
      cancelAnimationFrame(liveFrame);
      const start = performance.now();
      function draw() {
        const dt = (performance.now() - start) / 1000;
        position(range.start + (seconds + Math.min(dt, 0.15)) * rate());
        if (dt < 0.15) liveFrame = requestAnimationFrame(draw);
      }
      draw();
    },
  };
}
