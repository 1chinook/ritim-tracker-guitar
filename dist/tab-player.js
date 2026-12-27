import { compileScore } from "./score-timeline.js";
import { ticksPerBeat } from "./score-document.js";

export function createTabPlayer() {
  const find = (id) => document.getElementById(id);
  const root = find("tabPlayer"),
    track = find("tabTrack"),
    play = find("tabPlay"),
    seek = find("tabSeek"),
    reset = find("tabReset"),
    time = find("tabTime");
  let score,
    bpm,
    timeline,
    frame = 0,
    origin = 0,
    index = 0;
  const rate = () => (bpm * ticksPerBeat) / 60;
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
  function pause() {
    cancelAnimationFrame(frame);
    frame = 0;
    label();
  }
  function position(ticks) {
    const { events, totalTicks, measureTicks } = timeline;
    const tick = Math.max(0, Math.min(totalTicks, ticks));
    const last = index;
    while (index > 0 && events[index].startTicks > tick) index--;
    while (events[index + 1]?.startTicks <= tick) index++;
    if (last !== index) {
      track.children[last].classList.remove("current");
      track.children[index].classList.add("current");
    }
    const e = events[index];
    const x = e.x + (e.width * (tick - e.startTicks)) / e.durationTicks;
    track.style.transform = "translateX(" + -x + "px)";
    seek.value = Math.floor(tick);
    const value =
      bpm +
      " BPM · " +
      (1 + Math.floor(Math.min(tick, totalTicks - 1) / measureTicks)) +
      "/" +
      Math.ceil(totalTicks / measureTicks);
    if (time.textContent !== value) time.textContent = value;
  }
  function animate() {
    const tick = ((performance.now() - origin) * rate()) / 1000;
    position(tick);
    if (tick >= timeline.totalTicks) pause();
    else frame = requestAnimationFrame(animate);
  }
  play.onclick = () => {
    if (frame) return pause();
    if (+seek.value >= timeline.totalTicks) position(0);
    origin = performance.now() - (Number(seek.value) * 1000) / rate();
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
  };
  window.addEventListener("pagehide", pause);
  document.addEventListener("preferenceschange", label);
  return {
    load(next, tempo) {
      if (score === next && bpm === tempo) return;
      pause();
      bpm = tempo;
      score = next;
      timeline = null;
      track.replaceChildren();
      root.hidden = !score?.events.length || !tempo;
      if (root.hidden) return;
      timeline = compileScore(score, { song: true });
      seek.max = timeline.totalTicks;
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
      position(0);
    },
    setBusy(value) {
      for (const control of [play, reset, seek]) control.disabled = value;
      if (value) {
        pause();
        if (timeline) position(0);
      }
    },
    follow(seconds) {
      if (timeline) position(seconds * rate());
    },
  };
}
