export function createStage(find, tr, normalize) {
  const desk = find("stageDesk"),
    check = find("checkLive"),
    arm = find("armLive"),
    info = find("stageInfo");
  let key,
    song,
    tones = [],
    previews = {},
    channel,
    armed = false,
    version = 0,
    pending,
    last,
    busy = false;
  async function request(action, params = {}) {
    const response = await fetch("/api/stage", {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Ritim-Izi": "tones" },
      body: JSON.stringify({ action, key, ...params }),
      keepalive: action === "close",
    });
    if (!response.ok) throw Error();
    return response.json();
  }
  function reset() {
    version++;
    if (key) request("close").catch(() => {});
    key = last = pending = undefined;
    armed = busy = false;
    check.disabled = false;
    arm.hidden = true;
    arm.disabled = false;
    arm.textContent = tr("Oturumda ton geçişi", "Session tone switching");
    info.textContent = "";
  }
  function fail() {
    reset();
    info.textContent = tr(
      "Geçiş kapalı · Live kanalını ve cihaz zincirini kontrol et.",
      "Switching off · Check Live channel and device chain.",
    );
  }
  check.onclick = async () => {
    reset();
    const turn = version;
    check.disabled = true;
    try {
      const result = await request("check");
      if (turn !== version) return;
      key = result.key;
      channel = result.track;
      info.textContent = "Live · " + channel;
      arm.hidden = !tones.length;
      check.disabled = false;
    } catch {
      if (turn === version) fail();
    }
  };
  arm.onclick = async () => {
    if (armed) return reset();
    if (
      !confirm(
        tr(
          "Bu oturumda en fazla 1 saat, bölüm değiştikçe bu Live kanalının ayarları güncellensin mi? ",
          "Update this Live channel at section changes for up to one hour? ",
        ) +
          channel +
          " · " +
          song,
      )
    )
      return;
    const turn = version;
    arm.disabled = true;
    try {
      await request("arm", { song });
      if (turn !== version) return;
      armed = true;
      arm.disabled = false;
      arm.textContent = tr("Geçişi kapat", "Stop switching");
      info.textContent = "● Live · " + channel;
    } catch {
      if (turn === version) fail();
    }
  };
  function preview(id) {
    const selected = tones.find((t) => t.id === id);
    find("tonePreview").textContent = selected
      ? [selected.part, Object.hasOwn(previews, id) ? previews[id] : ""]
          .filter(Boolean)
          .join(" · ")
      : "";
  }
  async function drain() {
    const turn = version;
    busy = true;
    try {
      while (pending) {
        const tone = pending;
        pending = null;
        await request("play", { id: tone.id });
        if (turn !== version) return;
        info.textContent = "● " + channel + " · " + tone.part;
        preview(tone.id);
      }
      busy = false;
    } catch {
      if (turn === version) fail();
    }
  }
  return {
    preview,
    async prepare(id, valid) {
      const tone = tones.find((t) => t.id === id);
      if (!tone || busy || check.disabled || arm.disabled || !valid())
        return false;
      const turn = version + 1;
      await check.onclick();
      if (turn !== version || !key || !valid()) return false;
      await arm.onclick();
      if (turn !== version || !armed) return false;
      if (!valid()) {
        reset();
        return false;
      }
      pending = tone;
      last = tone.part;
      await drain();
      if (turn !== version || !armed) return false;
      if (!valid()) {
        reset();
        return false;
      }
      return true;
    },
    close() {
      reset();
      desk.hidden = true;
    },
    setup(title, matches, details) {
      song = title;
      tones = matches;
      previews = details || {};
      find("liveTake").hidden = !matches.length;
      desk.hidden = false;
    },
    play(name) {
      if (!armed || name === last) return;
      last = name;
      const matches = name
        ? tones.filter((t) => normalize(t.part) === normalize(name))
        : [];
      pending = matches.length === 1 ? matches[0] : null;
      if (pending && !busy) drain();
    },
  };
}
