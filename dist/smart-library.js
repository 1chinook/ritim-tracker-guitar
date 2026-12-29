const instances = new WeakMap();
let seq = 0;

const hex6 = (v) => {
  const s = String(v || "")
    .trim()
    .toLowerCase();
  if (/^#[0-9a-f]{6}$/.test(s)) return s;
  if (/^#[0-9a-f]{3}$/.test(s))
    return `#${s[1]}${s[1]}${s[2]}${s[2]}${s[3]}${s[3]}`;
  return "";
};

const readJson = (key) => {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const val = JSON.parse(raw);
    return val && typeof val === "object" ? val : null;
  } catch {
    return null;
  }
};

const mk = (tag, props = {}, ...kids) => {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null) continue;
    if (k === "className") node.className = v;
    else if (k === "text") node.textContent = v;
    else if (
      k.startsWith("aria-") ||
      k === "role" ||
      k === "for" ||
      k === "list"
    )
      node.setAttribute(k, String(v));
    else node[k] = v;
  }
  for (const kid of kids) if (kid != null) node.append(kid);
  return node;
};

const setText = (el, s) => {
  if (el.textContent !== s) el.textContent = s;
};

const setAttr = (el, a, s) => {
  if (el.getAttribute(a) !== s) el.setAttribute(a, s);
};

export function library(root, tr, redraw) {
  const existing = root && instances.get(root);
  if (existing) {
    existing.ctx.tr = tr;
    existing.ctx.redraw = redraw;
    return existing.api;
  }

  const ctx = { tr, redraw };
  const t = (trText, enText) =>
    typeof ctx.tr === "function" ? ctx.tr(trText, enText) : trText;
  const draw = () => {
    if (typeof ctx.redraw === "function") ctx.redraw();
  };
  const uid = (p) => `lib-${++seq}-${p}`;

  const state = {
    q: "",
    fav: false,
    recent: false,
    sort: "default",
    playlist: "",
  };
  let editing = null;
  let lastPlSig = "";

  const searchIn = mk("input", {
    id: uid("q"),
    type: "search",
    autocomplete: "off",
  });
  const favBtn = mk("button", { type: "button", "aria-pressed": "false" });
  const recBtn = mk("button", { type: "button", "aria-pressed": "false" });

  const optDef = mk("option", { value: "default" });
  const optRec = mk("option", { value: "recent" });
  const optTit = mk("option", { value: "title" });
  const optFav = mk("option", { value: "favorite" });
  const sortSel = mk(
    "select",
    { id: uid("sort") },
    optDef,
    optRec,
    optTit,
    optFav,
  );

  const plSel = mk("select", { id: uid("pl") });
  const resetBtn = mk("button", { type: "button", hidden: true });

  const bar = mk(
    "section",
    { className: "sp-card sp-library", role: "region", hidden: true },
    mk(
      "div",
      { className: "sx-row" },
      searchIn,
      favBtn,
      recBtn,
      sortSel,
      plSel,
      resetBtn,
    ),
  );

  const edTitleId = uid("edtitle");
  const edTitle = mk("strong", { id: edTitleId });
  const edStatus = mk("div", { role: "status", "aria-live": "polite" });

  const noteIn = mk("textarea", { id: uid("note"), rows: 2 });
  const noteLbl = mk("label", { for: noteIn.id });

  const labelIn = mk("input", { id: uid("label"), type: "text" });
  const labelLbl = mk("label", { for: labelIn.id });

  const plList = mk("datalist", { id: uid("pllist") });
  const plIn = mk("input", { id: uid("edpl"), type: "text", list: plList.id });
  const plLbl = mk("label", { for: plIn.id });

  const colorPick = mk("input", {
    id: uid("colp"),
    type: "color",
    value: "#4a90e2",
  });
  const colorIn = mk("input", { id: uid("col"), type: "text", maxLength: 7 });
  const colorLbl = mk("label", { for: colorIn.id });
  const colorClr = mk("button", { type: "button" });

  const saveBtn = mk("button", { type: "submit" });
  const clearBtn = mk("button", { type: "button" });
  const cancelBtn = mk("button", { type: "button" });

  const ed = mk(
    "form",
    {
      className: "sp-card sp-library",
      role: "region",
      "aria-labelledby": edTitleId,
      hidden: true,
      noValidate: true,
    },
    mk("div", { className: "sx-row" }, edTitle),
    mk("div", { className: "sx-row" }, noteLbl, noteIn),
    mk("div", { className: "sx-row" }, labelLbl, labelIn),
    mk("div", { className: "sx-row" }, plLbl, plIn),
    mk("div", { className: "sx-row" }, colorLbl, colorPick, colorIn, colorClr),
    edStatus,
    mk("div", { className: "sx-row" }, saveBtn, clearBtn, cancelBtn),
    plList,
  );

  const syncLabels = () => {
    setAttr(
      bar,
      "aria-label",
      t("Kişisel kütüphane araç çubuğu", "Personal library toolbar"),
    );
    const qLbl = t("Kaset ara", "Search tapes");
    setAttr(searchIn, "aria-label", qLbl);
    if (searchIn.placeholder !== qLbl) searchIn.placeholder = qLbl;
    setText(favBtn, t("Favoriler", "Favorites"));
    setText(recBtn, t("Son çalınanlar", "Recent"));
    setAttr(sortSel, "aria-label", t("Sıralama", "Sort"));
    setText(optDef, t("Varsayılan sıra", "Default order"));
    setText(optRec, t("Son çalınan", "Recently played"));
    setText(optTit, t("Başlık (A-Z)", "Title (A-Z)"));
    setText(optFav, t("Favoriler önce", "Favorites first"));
    setAttr(plSel, "aria-label", t("Çalma listesi", "Playlist"));
    setText(resetBtn, t("Sıfırla", "Reset"));

    setText(noteLbl, t("Kişisel not", "Personal note"));
    setText(labelLbl, t("Etiket", "Label"));
    setText(plLbl, t("Çalma listesi", "Playlist"));
    setText(colorLbl, t("Özel renk", "Custom color"));
    setAttr(colorPick, "aria-label", t("Renk seçici", "Color picker"));
    const colPh = t("Renk kodu (#rrggbb)", "Color hex (#rrggbb)");
    setAttr(colorIn, "aria-label", colPh);
    if (colorIn.placeholder !== colPh) colorIn.placeholder = colPh;
    setText(colorClr, t("Rengi temizle", "Clear color"));
    setText(saveBtn, t("Kaydet", "Save"));
    setText(clearBtn, t("Temizle", "Clear"));
    setText(cancelBtn, t("İptal", "Cancel"));
    if (editing) {
      setText(
        edTitle,
        `${t("Kaset bilgileri", "Tape details")}: ${editing.name}`,
      );
    }
  };

  const closeEditor = (doRedraw) => {
    const opener = editing && editing.opener;
    editing = null;
    ed.hidden = true;
    setText(edStatus, "");
    if (doRedraw) draw();
    if (opener && opener.isConnected && typeof opener.focus === "function")
      opener.focus();
  };

  searchIn.addEventListener("input", () => {
    state.q = searchIn.value;
    draw();
  });

  favBtn.addEventListener("click", () => {
    state.fav = !state.fav;
    setAttr(favBtn, "aria-pressed", String(state.fav));
    draw();
  });

  recBtn.addEventListener("click", () => {
    state.recent = !state.recent;
    setAttr(recBtn, "aria-pressed", String(state.recent));
    draw();
  });

  sortSel.addEventListener("change", () => {
    state.sort = sortSel.value;
    draw();
  });

  plSel.addEventListener("change", () => {
    state.playlist = plSel.value;
    draw();
  });

  resetBtn.addEventListener("click", () => {
    state.q = "";
    state.fav = false;
    state.recent = false;
    state.sort = "default";
    state.playlist = "";
    searchIn.value = "";
    setAttr(favBtn, "aria-pressed", "false");
    setAttr(recBtn, "aria-pressed", "false");
    sortSel.value = "default";
    plSel.value = "";
    draw();
  });

  colorPick.addEventListener("input", () => {
    colorIn.value = colorPick.value;
  });

  colorIn.addEventListener("input", () => {
    const h = hex6(colorIn.value);
    if (h) colorPick.value = h;
  });

  colorClr.addEventListener("click", () => {
    colorIn.value = "";
    colorIn.focus();
  });

  clearBtn.addEventListener("click", () => {
    noteIn.value = "";
    labelIn.value = "";
    plIn.value = "";
    colorIn.value = "";
    setText(edStatus, "");
    noteIn.focus();
  });

  cancelBtn.addEventListener("click", () => closeEditor(true));

  ed.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      e.preventDefault();
      closeEditor(true);
    }
  });

  ed.addEventListener("submit", (e) => {
    e.preventDefault();
    if (!editing) return;
    const rawColor = colorIn.value.trim();
    const normColor = rawColor ? hex6(rawColor) : "";
    if (rawColor && !normColor) {
      setText(
        edStatus,
        t("Geçersiz renk kodu (#rrggbb).", "Invalid color hex (#rrggbb)."),
      );
      colorIn.focus();
      return;
    }
    const cur = readJson(editing.key);
    if (
      !cur ||
      cur.version !== 2 ||
      cur.revision !== editing.rev ||
      JSON.stringify(cur.meta) !== editing.originalMeta
    ) {
      setText(
        edStatus,
        t(
          "Kayıt değişti veya sürüm uyumsuz; yeniden açın.",
          "Record changed or version mismatch; reopen it.",
        ),
      );
      return;
    }
    const prevMeta = cur.meta && typeof cur.meta === "object" ? cur.meta : {};
    const next = Object.assign({}, cur, {
      meta: Object.assign({}, prevMeta, {
        note: noteIn.value.trim(),
        label: labelIn.value.trim(),
        playlist: plIn.value.trim(),
        color: normColor,
      }),
    });
    try {
      localStorage.setItem(editing.key, JSON.stringify(next));
    } catch {
      setText(edStatus, t("Kaydedilemedi.", "Could not save."));
      return;
    }
    closeEditor(true);
  });

  if (root && root.parentNode) {
    root.parentNode.insertBefore(bar, root);
    root.parentNode.insertBefore(ed, root);
  }
  syncLabels();

  const filter = (tapes) => {
    const list = Array.isArray(tapes) ? tapes : [];
    syncLabels();
    bar.hidden = list.length === 0;

    const playlists = [
      ...new Set(
        list
          .map((x) => String(x?.item?.meta?.playlist || "").trim())
          .filter(Boolean),
      ),
    ].sort((a, b) => a.localeCompare(b));

    const allPl = t("Tüm listeler", "All playlists");
    const sig = `${allPl}\0${playlists.join("\0")}`;
    if (sig !== lastPlSig) {
      lastPlSig = sig;
      plSel.replaceChildren(
        mk("option", { value: "", text: allPl }),
        ...playlists.map((p) => mk("option", { value: p, text: p })),
      );
      plList.replaceChildren(
        ...playlists.map((p) => mk("option", { value: p })),
      );
    }
    if (state.playlist && !playlists.includes(state.playlist))
      state.playlist = "";
    plSel.value = state.playlist;
    sortSel.value = state.sort;
    resetBtn.hidden = !(
      state.q ||
      state.fav ||
      state.recent ||
      state.playlist ||
      state.sort !== "default"
    );

    if (!list.length) return [];

    const q = state.q.trim().toLowerCase();
    const out = list.filter((entry) => {
      const it = entry && entry.item ? entry.item : {};
      const m = it.meta && typeof it.meta === "object" ? it.meta : {};
      if (state.fav && !it.favorite) return false;
      if (state.recent && !(Number(it.lastPlayed) > 0)) return false;
      if (state.playlist && String(m.playlist || "").trim() !== state.playlist)
        return false;
      if (q) {
        const hay =
          `${it.title || ""}\n${m.note || ""}\n${m.label || ""}\n${m.playlist || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const sortMode =
      state.sort === "default" && state.recent ? "recent" : state.sort;
    if (sortMode === "recent") {
      out.sort(
        (a, b) =>
          (Number(b?.item?.lastPlayed) || 0) -
          (Number(a?.item?.lastPlayed) || 0),
      );
    } else if (sortMode === "title") {
      out.sort((a, b) =>
        String(a?.item?.title || "").localeCompare(
          String(b?.item?.title || ""),
          undefined,
          { sensitivity: "base" },
        ),
      );
    } else if (sortMode === "favorite") {
      out.sort(
        (a, b) =>
          Number(Boolean(b?.item?.favorite)) -
            Number(Boolean(a?.item?.favorite)) ||
          (Number(b?.item?.lastPlayed) || 0) -
            (Number(a?.item?.lastPlayed) || 0),
      );
    }
    return out;
  };

  const edit = (key, name) => {
    const rec = readJson(key);
    const meta =
      rec && rec.meta && typeof rec.meta === "object" ? rec.meta : {};
    editing = {
      key,
      name: String(name || rec?.title || key || t("Kaset", "Tape")),
      rev: rec?.revision,
      originalMeta: JSON.stringify(rec?.meta),
      opener: document.activeElement,
    };
    syncLabels();

    noteIn.value = typeof meta.note === "string" ? meta.note : "";
    labelIn.value = typeof meta.label === "string" ? meta.label : "";
    plIn.value = typeof meta.playlist === "string" ? meta.playlist : "";
    const col = typeof meta.color === "string" ? meta.color.trim() : "";
    colorIn.value = col;
    colorPick.value = hex6(col) || "#4a90e2";

    const ok = Boolean(rec && rec.version === 2);
    saveBtn.disabled = !ok;
    setText(
      edStatus,
      !rec
        ? t("Kayıt bulunamadı.", "Record not found.")
        : rec.version !== 2
          ? t(
              "Kayıt sürümü desteklenmiyor.",
              "Record version is not supported.",
            )
          : "",
    );

    ed.hidden = false;
    if (typeof ed.scrollIntoView === "function")
      ed.scrollIntoView({ block: "nearest" });
    noteIn.focus();
  };

  const api = { filter, edit };
  if (root) instances.set(root, { api, ctx });
  return api;
}
