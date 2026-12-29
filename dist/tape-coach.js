import { createHistory } from "./session-history.js";
import {
  drills,
  levels,
  minutes,
  actions,
  validProfile,
  validReply,
  day,
  summarize,
  localPlan,
  schedule,
  validPlan,
} from "./tape-model.js";

const $ = (id) => document.getElementById(id);
const lang = () => document.documentElement.lang;
const tr = (a, b) => (lang() === "en" ? b : a);
const title = (id) => tr(...drills[id]).split(" • ")[0];
const labels = () =>
  tr(
    ["Plan hazırla", "Son seans", "7 gün", "30 gün", "Sor"],
    ["Build plan", "Last session", "7 days", "30 days", "Ask"],
  );
const options = (values, caption = (x) => x) =>
  values
    .map((x) => '<option value="' + x + '">' + caption(x) + "</option>")
    .join("");
function panel() {
  return `
<header><h2>TAPE COACH</h2><i aria-hidden="true"></i><b>TC–02</b></header><p id="tcSong"></p>
<button type="button" data-sx="path">${tr("Günlük hedefler ve XP", "Daily goals & XP")}</button><div id="tcSongPlan" hidden>${tr("Şarkıya göre günlük plan", "Daily song plan")} ${[15, 30, 60].map((m) => '<button type="button" class="tc-song-start" data-minutes="' + m + '">' + m + tr(" dk", " min") + "</button>").join("")}</div>
<div class="tc-profile">
<label>${tr("Seviye", "Level")}<select id="tcLevel">${options(levels, (x) => tr(["Başlangıç", "Orta", "İleri"], ["Beginner", "Intermediate", "Advanced"])[levels.indexOf(x)])}</select></label>
<label>${tr("Odak", "Focus")}<select id="tcGoal">${options(Object.keys(drills), title)}</select></label>
<label>${tr("Dakika / gün", "Min / day")}<select id="tcMinutes">${options(minutes)}</select></label>
<label>${tr("Hedef BPM", "Target BPM")}<input id="tcBpm" type="number" min="30" max="240" required></label>
</div>
<div class="tc-console">
<div class="tc-side">
<div class="tc-strip"><strong>A · ${tr("GÜNLÜK PLAN", "DAILY PLAN")}</strong><span id="tcDone"></span></div>
<div id="tcList"></div>
<div id="tcTimer" hidden><span role="timer" id="tcTime"></span> <button id="tcStop">${tr("Durdur", "Stop")}</button></div>
<div class="tc-strip"><strong>B · ${tr("İLERLEME", "PROGRESS")}</strong><a href="#history">${tr("Geçmiş", "History")} ↘</a></div>
<div id="tcStats"></div>
<p id="tcBadges"></p>
<small>${tr("Son 30 seans · Süre hedefi işaretlediğin alıştırmalara göre hesaplanır.", "Last 30 sessions · Time goal uses checked exercises.")}</small>
</div>
<div class="tc-terminal">
<div class="tc-screen" role="status"><strong id="tcSource"></strong><p id="tcAnswer"></p><small id="tcUsage"></small></div>
<strong>GEMINI 3.5 FLASH-LITE</strong>
<div class="tc-actions">${actions
    .slice(0, 4)
    .map(
      (action, i) =>
        '<button data-action="' + action + '">' + labels()[i] + "</button>",
    )
    .join("")}</div>
<form id="tcChat"><label for="tcQuestion">${tr("Koça sor", "Ask the coach")}</label>
<div><input id="tcQuestion" required maxlength="280" autocomplete="off" placeholder="${tr("Pena hızımı nasıl artırırım?", "How can I pick faster?")}"><button data-action="chat">${labels()[4]} ↗</button></div></form>
<small>${tr("Tuşa basınca profil, sayısal özet ve sohbette soru ile son konuşmadan kısa bir kesit Google’a gider. Kişisel bilgi yazma. Ses cihazda kalır.", "On request Google receives your profile, stats and, for chat, your question and a short excerpt of the last exchange. Avoid personal information. Audio stays local.")}</small>
<button data-sx="progress">${tr("Gelişim ve hedefler", "Progress & goals")}</button> <button id="tcReset">${tr("Koç belleğini sıfırla", "Reset coach memory")}</button>
</div></div>`;
}
const key = "ritim-tape-v1";
function load() {
  try {
    return JSON.parse(localStorage.getItem(key)) || {};
  } catch {
    return {};
  }
}
function defaults() {
  return { level: "beginner", goal: "rhythm", minutes: 15, bpm: 80 };
}
function advice(s, p) {
  if (!s.sessions)
    return (
      tr(
        "İlk ölçüm için kısa bir ritim seansı kaydet.\n",
        "Record a short rhythm session for a baseline.\n",
      ) + tr(...drills[p.goal])
    );
  const timing =
    s.score === null
      ? tr(
          "Vuruş verisi sınırlı. Daha uzun bir tur dene.",
          "Limited beat data. Try a longer take.",
        )
      : s.score < 75
        ? tr(
            "Ritmi sabitlemek için karttaki tempoyu takip et.",
            "Follow the tempo on the card to steady your timing.",
          )
        : tr(
            "Ritmin dengeli. Üç temiz tur hedefle.",
            "Steady timing. Aim for three clean rounds.",
          );
  return (
    timing +
    " " +
    (s.bpmError > 5
      ? tr(
          "Hedef tempodan uzaklaşıyorsun. Tıklara odaklan.",
          "Tempo drifts from target. Follow the clicks.",
        )
      : tr(...drills[p.goal]))
  );
}
function summary(s) {
  return (
    s.sessions +
    " " +
    tr("seans", "takes") +
    " · " +
    Math.round(s.seconds / 60) +
    " " +
    tr("dk", "min") +
    " · " +
    tr("Ritim ", "Timing ") +
    (s.score ?? "—") +
    (s.change !== null
      ? " (" + (s.change > 0 ? "+" : "") + s.change + ")"
      : "") +
    " · Δ BPM " +
    (s.bpmError ?? "—")
  );
}

export function createTapeCoach(setTempo) {
  const stored = load();
  let profile = validProfile(stored.profile) ? stored.profile : defaults();
  let rows = createHistory().entries,
    notes,
    context = "",
    lastChat,
    controller,
    busy = false;
  let today = day(),
    done = [],
    ids,
    cache = {},
    usage = stored.usage;
  if (today === stored.today) {
    if (validPlan(stored.ids)) ids = stored.ids;
    if (Array.isArray(stored.done))
      done = stored.done.filter((x) => Object.hasOwn(drills, x));
    if (stored.cache && typeof stored.cache === "object") cache = stored.cache;
  }
  function save() {
    try {
      localStorage.setItem(
        key,
        JSON.stringify({ profile, today, ids, done, cache, usage }),
      );
    } catch {
      $("tcUsage").textContent = tr(
        "Bellek yalnızca bu sekmede.",
        "Memory is tab-only.",
      );
    }
  }
  function output(source, message) {
    $("tcSource").textContent = "● " + source;
    $("tcAnswer").textContent = message;
    $("tcUsage").textContent =
      usage?.date === new Date().toISOString().slice(0, 10)
        ? usage.calls +
          "/12 · " +
          usage.tokens +
          " " +
          tr("bildirilen token · UTC", "reported tokens · UTC")
        : tr("Günlük sınır 12 istek · UTC", "Daily limit 12 calls · UTC");
  }
  let timer;
  function stopTimer() {
    clearInterval(timer);
    timer = undefined;
    $("tcTimer").hidden = true;
    updateControls();
  }
  function startTimer(id, minutes, bpm) {
    if (rollover()) return;
    setTempo(bpm);
    const end = Date.now() + minutes * 60000;
    function tick() {
      const left = Math.ceil((end - Date.now()) / 1000);
      if (left <= 0) {
        stopTimer();
        if (!rollover())
          output(
            tr("SÜRE DOLDU", "TIME UP"),
            title(id) +
              tr(" · Tamamladıysan işaretle.", " · Check off if complete."),
          );
        return;
      }
      $("tcTime").textContent =
        title(id) +
        " · " +
        Math.floor(left / 60) +
        ":" +
        String(left % 60).padStart(2, "0");
    }
    timer = setInterval(tick, 1000);
    tick();
    $("tcTimer").hidden = false;
    $("tcStop").onclick = stopTimer;
    updateControls();
    $("tcStop").focus();
  }
  function updateControls() {
    $("tape")
      .querySelectorAll(
        "[data-action],.tc-profile input,.tc-profile select,.tc-start,.tc-song-start,#tcQuestion",
      )
      .forEach(
        (el) =>
          (el.disabled =
            busy ||
            !!controller ||
            (timer !== undefined &&
              el.matches(
                ".tc-start,.tc-song-start,.tc-profile *,[data-action=plan]",
              )) ||
            (el.dataset.action === "review" && !rows.length)),
      );
  }
  function progress(plan) {
    const completed = plan
      .filter((d) => done.includes(d.id))
      .reduce((n, d) => n + d.minutes, 0);
    $("tcDone").textContent =
      completed + "/" + profile.minutes + " " + tr("dk", "min");
    const week = summarize(rows, 7),
      month = summarize(rows, 30);
    $("tcStats").textContent =
      "7 " +
      tr("gün", "days") +
      " / " +
      summary(week) +
      "\n30 " +
      tr("gün", "days") +
      " / " +
      summary(month);
    $("tcBadges").textContent = [
      month.streak + " " + tr("gün seri", "day streak"),
      month.sessions && tr("◆ İlk kayıt", "◆ First take"),
      month.score >= 85 && tr("◆ Sağlam ritim", "◆ Steady beat"),
      completed === profile.minutes && tr("◆ Gün tamam", "◆ Day complete"),
    ]
      .filter(Boolean)
      .join(" · ");
  }
  function render() {
    const stats = summarize(rows, 7);
    ids ??= localPlan(profile, stats);
    const plan = schedule(ids, profile, stats);
    $("tcList").replaceChildren(
      ...plan.map(({ id, minutes, bpm }, i) => {
        const card = document.createElement("div"),
          label = document.createElement("label"),
          box = document.createElement("input"),
          start = document.createElement("button");
        box.type = "checkbox";
        box.checked = done.includes(id);
        box.onchange = () => {
          if (rollover()) return;
          done = box.checked ? [...done, id] : done.filter((x) => x !== id);
          progress(plan);
          save();
        };
        const desc = document.createElement("span");
        desc.textContent =
          "0" +
          (i + 1) +
          " / " +
          minutes +
          " " +
          tr("dk", "min") +
          " · " +
          tr(...drills[id]);
        label.append(box, desc);
        start.className = "tc-start";
        start.textContent = "▶ " + bpm + " BPM";
        start.setAttribute(
          "aria-label",
          title(id) +
            " · " +
            tr("Süreyi başlat ve tempoyu ayarla", "Start timer and set tempo") +
            " " +
            bpm +
            " BPM",
        );
        start.onclick = () => startTimer(id, minutes, bpm);
        card.append(label, start);
        return card;
      }),
    );
    progress(plan);
    updateControls();
  }
  function cancel() {
    controller?.abort();
    controller = null;
    updateControls();
  }
  function rollover() {
    if (day() === today) return false;
    today = day();
    done = [];
    ids = null;
    cache = {};
    context = "";
    lastChat = null;
    cancel();
    init();
    return true;
  }
  function show(action, result, source) {
    if (action === "plan") {
      if (ids.join() !== result.ids.join()) {
        context = "";
        lastChat = null;
      }
      ids = result.ids;
      done = done.filter((x) => ids.includes(x));
      render();
    }
    output(source, result.answer);
  }
  async function ask(action) {
    if (busy || controller || rollover() || !$("tcBpm").reportValidity())
      return;
    const question = $("tcQuestion").value.trim();
    if (action === "chat" && !question) return;
    const stats = summarize(
      action === "review" ? rows.slice(-1) : rows,
      action === "month" ? 30 : action === "review" ? Infinity : 7,
    );
    const payload = { action, lang: lang(), profile, stats };
    if (action === "review") payload.notes = notes;
    if (action === "chat") Object.assign(payload, { question, ids });
    const signature = JSON.stringify(payload);
    if (action === "chat") payload.context = context;
    const hit =
      action === "chat"
        ? lastChat?.signature === signature && lastChat.result
        : cache[action]?.signature === signature && cache[action].result;
    if (validReply(hit, action))
      return show(action, hit, tr("BELLEK", "MEMORY"));
    const task = new AbortController();
    controller = task;
    updateControls();
    output("GEMINI", tr("Düşünüyor…", "Thinking…"));
    const timeout = setTimeout(() => task.abort(), 15000);
    try {
      const response = await fetch("/api/coach", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        signal: task.signal,
      });
      const result = await response.json();
      if (controller !== task) return;
      if (result?.usage) {
        usage = result.usage;
        save();
      }
      if (!response.ok || !validReply(result, action))
        throw Error(result?.error);
      const reply = { answer: result.answer, ids: result.ids };
      if (action === "chat") {
        lastChat = { signature, result: reply };
        context = question.slice(0, 80) + " / " + reply.answer.slice(0, 97);
        $("tcQuestion").value = "";
      } else cache[action] = { signature, result: reply };
      show(action, reply, "GEMINI");
      save();
    } catch (e) {
      if (controller !== task) return;
      const reason = {
        key: tr("API anahtarı yok", "No API key"),
        limit: tr("Günlük sınır", "Daily limit"),
        quota: tr("Gemini kotası", "Gemini quota"),
        busy: tr("Sunucu meşgul", "Server busy"),
      }[e.message];
      output(
        tr("YEREL", "LOCAL") +
          " · " +
          (reason || tr("Gemini erişilemiyor", "Gemini unavailable")),
        summary(stats) + "\n" + advice(stats, profile),
      );
    } finally {
      clearTimeout(timeout);
      if (controller === task) {
        controller = null;
        updateControls();
      }
    }
  }
  function init() {
    if (timer !== undefined) stopTimer();
    const draft = $("tcQuestion")?.value || "";
    $("tape").innerHTML = panel();
    $("tcSong").textContent = $("songAdvice").textContent;
    $("tcSongPlan").hidden = !$("tcSong").textContent;
    for (const button of $("tcSongPlan").querySelectorAll("button")) {
      button.onclick = () => {
        if (rollover()) return;
        const goal = $("songAdvice").dataset.goal;
        const next = {
          ...profile,
          goal,
          bpm: Number($("bpmInput").value),
          minutes: Number(button.dataset.minutes),
        };
        if (!validProfile(next)) return;
        if (
          done.length &&
          !confirm(
            tr(
              "Bugünkü plan ve işaretler yenilensin mi?",
              "Replace today's plan and checkmarks?",
            ),
          )
        )
          return;
        profile = next;
        ids = null;
        done = [];
        cache = {};
        context = "";
        lastChat = null;
        init();
        save();
        output(tr("YEREL", "LOCAL"), $("songAdvice").textContent);
      };
    }
    $("tcQuestion").value = draft;
    for (const field of ["level", "goal", "minutes", "bpm"]) {
      const control = $("tc" + field[0].toUpperCase() + field.slice(1));
      control.value = profile[field];
      control.onchange = () => {
        const next = {
          ...profile,
          [field]:
            typeof profile[field] === "number"
              ? Number(control.value)
              : control.value,
        };
        if (!validProfile(next)) {
          control.value = profile[field];
          return;
        }
        profile = next;
        ids = null;
        done = [];
        cache = {};
        context = "";
        lastChat = null;
        render();
        output(tr("YEREL", "LOCAL"), advice(summarize(rows, 7), profile));
        save();
      };
    }
    $("tape")
      .querySelectorAll("button[data-action]:not([data-action=chat])")
      .forEach((b) => (b.onclick = () => ask(b.dataset.action)));
    $("tcChat").onsubmit = (e) => {
      e.preventDefault();
      ask("chat");
    };
    $("tcReset").onclick = () => {
      if (
        !confirm(
          tr(
            "Profil, plan ve koç belleği silinsin mi?",
            "Clear profile, plan and coach memory?",
          ),
        )
      )
        return;
      cancel();
      profile = defaults();
      $("tcQuestion").value = "";
      clearMemory();
    };
    render();
    output(
      tr("YEREL · 7 GÜN", "LOCAL · 7 DAYS"),
      advice(summarize(rows, 7), profile),
    );
    save();
  }
  function clearMemory() {
    ids = null;
    done = [];
    cache = {};
    lastChat = null;
    context = "";
    notes = undefined;
    init();
  }
  document.addEventListener("sessionscleared", () => {
    cancel();
    rows = [];
    $("tcQuestion").value = "";
    clearMemory();
  });
  let shownLang = lang();
  document.addEventListener("preferenceschange", () => {
    if (shownLang === lang()) return;
    shownLang = lang();
    cancel();
    lastChat = null;
    context = "";
    init();
  });
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) rollover();
  });
  init();
  return {
    applyGoal(goal, bpm, minutes = profile.minutes) {
      const next = { ...profile, goal, bpm, minutes };
      if (!validProfile(next)) {
        alert(tr("Hedef veya tempo geçersiz.", "Invalid goal or tempo."));
        return false;
      }
      if (busy || controller || timer !== undefined) {
        alert(
          tr(
            "Önce devam eden çalışmayı bitir.",
            "Finish the active task first.",
          ),
        );
        return false;
      }
      if (
        (done.length || cache.plan) &&
        !confirm(
          tr(
            "Bugünkü plan ve ilerleme sıfırlansın mı?",
            "Reset today's plan and progress?",
          ),
        )
      )
        return false;
      profile = next;
      clearMemory();
      return true;
    },
    setBusy(value) {
      busy = value;
      if (value && controller) {
        cancel();
        output(tr("YEREL", "LOCAL"), tr("Koç duraklatıldı.", "Coach paused."));
      }
      updateControls();
    },
    review(report, entries) {
      rows = entries;
      rollover();
      lastChat = null;
      context = "";
      notes =
        report.attackCount && report.song
          ? Object.fromEntries(
              [
                "correct",
                "wrong",
                "early",
                "late",
                "missing",
                "extra",
                "uncertain",
              ].map((k) => [k, report.song[k]]),
            )
          : undefined;
      const stats = summarize(
        report.attackCount ? rows.slice(-1) : [],
        Infinity,
      );
      if (timer === undefined && !done.length && !cache.plan) ids = null;
      render();
      output(
        tr("YEREL · SON SEANS", "LOCAL · LAST TAKE"),
        summary(stats) + "\n" + advice(stats, profile),
      );
      save();
    },
  };
}
