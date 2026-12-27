const PAGE = 24;
const LABELS = {
  correct: ["Doğru", "Correct"],
  early: ["Erken", "Early"],
  late: ["Geç", "Late"],
  wrong: ["Yanlış", "Wrong"],
  missing: ["Eksik", "Missing"],
  extra: ["Fazla", "Extra"],
  uncertain: ["Belirsiz", "Uncertain"],
};
const STATUSES = Object.keys(LABELS);
const round1 = (n) => Math.round(n * 10) / 10;
const fmtMs = (ms) =>
  Number.isFinite(ms)
    ? `${Math.round(ms) > 0 ? "+" : ""}${Math.round(ms)}ms`
    : "";
const fmtPct = (n, t) =>
  Number.isFinite(n) ? t(`%${round1(n)}`, `${round1(n)}%`) : "—";
const fmtDelta = (n) =>
  Number.isFinite(n) ? `${n > 0 ? "+" : ""}${round1(n)}%` : "—";
const fmtDate = (at, loc) => {
  if (!Number.isFinite(at)) return "—";
  try {
    return new Date(at).toLocaleString(loc, {
      dateStyle: "short",
      timeStyle: "short",
    });
  } catch {
    return new Date(at).toISOString().slice(0, 16).replace("T", " ");
  }
};
const fmtNotes = (notes, t, full = false) => {
  const out = Array.isArray(notes)
    ? notes
        .filter(
          (n) => n && Number.isFinite(n.string) && Number.isFinite(n.fret),
        )
        .map((n) =>
          full
            ? `${t("Tel", "String")} ${n.string}/${t("Perde", "Fret")} ${n.fret}`
            : `${n.string}/${n.fret}`,
        )
    : [];
  return out.length ? out.join(" ") : "—";
};
const el = (tag, attrs, ...kids) => {
  const n = document.createElement(tag);
  if (attrs)
    for (const [k, v] of Object.entries(attrs)) {
      if (v == null || v === false) continue;
      if (k === "class") n.className = v;
      else if (k === "text") n.textContent = String(v);
      else if (k === "on")
        for (const [e, fn] of Object.entries(v)) n.addEventListener(e, fn);
      else if (k === "data") {
        for (const [d, dv] of Object.entries(v))
          if (dv != null) n.dataset[d] = String(dv);
      } else if (k in n && !k.includes("-") && k !== "list" && k !== "role")
        n[k] = v;
      else n.setAttribute(k, v === true ? "" : String(v));
    }
  for (const c of kids)
    if (c != null && c !== false)
      n.append(typeof c === "object" ? c : document.createTextNode(String(c)));
  return n;
};
const hasKey = (x) =>
  Boolean(
    x &&
      typeof x.title === "string" &&
      x.title.trim() &&
      typeof x.signature === "string" &&
      x.signature.trim(),
  );
const isCompleted = (x) =>
  Boolean(
    hasKey(x) &&
      !x.draft &&
      x.completed !== false &&
      Number.isFinite(x.mastery) &&
      Number.isFinite(x.at),
  );
const sameId = (a, b) =>
  a === b || (a?.id != null && b?.id != null && a.id === b.id);

export function stats(rows) {
  const counts = Object.fromEntries(STATUSES.map((s) => [s, 0]));
  const byMeasure = new Map(),
    missMap = new Map();
  let total = 0,
    msSum = 0,
    absSum = 0,
    msCount = 0;
  for (const r of Array.isArray(rows) ? rows : []) {
    if (!r || typeof r !== "object") continue;
    const st = Object.hasOwn(LABELS, r.status) ? r.status : "uncertain";
    counts[st]++;
    total++;
    const m = Number.isFinite(r.measure) ? Math.trunc(r.measure) : 0;
    const mb = byMeasure.get(m) || {
      measure: m,
      total: 0,
      correct: 0,
      errors: 0,
    };
    mb.total++;
    if (st === "correct") mb.correct++;
    else mb.errors++;
    byMeasure.set(m, mb);
    if (Number.isFinite(r.ms)) {
      msSum += r.ms;
      absSum += Math.abs(r.ms);
      msCount++;
    }
    if (st !== "correct" && Array.isArray(r.notes)) {
      for (const n of r.notes) {
        if (!n || !Number.isFinite(n.string) || !Number.isFinite(n.fret))
          continue;
        const k = `${n.string}/${n.fret}`,
          cur = missMap.get(k) || { string: n.string, fret: n.fret, count: 0 };
        cur.count++;
        missMap.set(k, cur);
      }
    }
  }
  const measures = [...byMeasure.values()]
    .sort((a, b) => a.measure - b.measure)
    .map((m) => ({
      ...m,
      accuracy: m.total ? round1((m.correct / m.total) * 100) : 0,
    }));
  const missed = [...missMap.values()].sort(
    (a, b) => b.count - a.count || a.string - b.string || a.fret - b.fret,
  );
  return {
    total,
    counts,
    accuracy: total ? round1((counts.correct / total) * 100) : 0,
    avgMs: msCount ? round1(msSum / msCount) : null,
    avgAbsMs: msCount ? round1(absSum / msCount) : null,
    measures,
    missed,
  };
}

export function comparisons(take, takes) {
  const valid = isCompleted(take),
    keyed = hasKey(take);
  const seen = new Set(),
    history = [],
    src = Array.isArray(takes) ? takes : [];
  for (const item of valid ? [take, ...src] : src) {
    if (
      !keyed ||
      !isCompleted(item) ||
      item.title !== take.title ||
      item.bpm !== take.bpm ||
      item.signature !== take.signature
    )
      continue;
    const key = item.id != null ? `id:${item.id}` : item;
    if (seen.has(key)) continue;
    seen.add(key);
    history.push(item);
  }
  history.sort(
    (a, b) =>
      a.at - b.at || String(a.id ?? "").localeCompare(String(b.id ?? "")),
  );
  const peers = history.filter((x) => !sameId(x, take));
  const at = Number.isFinite(take?.at) ? take.at : Infinity;
  let previous = null,
    best = null,
    record = null;
  for (const p of peers) {
    if (p.at > at) continue;
    previous = p;
    if (
      !best ||
      p.mastery > best.mastery ||
      (p.mastery === best.mastery && p.at > best.at)
    )
      best = p;
  }
  for (const h of history)
    if (
      !record ||
      h.mastery > record.mastery ||
      (h.mastery === record.mastery && h.at < record.at)
    )
      record = h;
  const isRecord = valid && (!best || take.mastery > best.mastery);
  const m = Number.isFinite(take?.mastery) ? take.mastery : null;
  return {
    valid,
    history,
    peers,
    previous,
    best,
    record,
    isRecord,
    improvement: m != null && previous ? round1(m - previous.mastery) : null,
    vsBest: m != null && best ? round1(m - best.mastery) : null,
  };
}

export function inspect(root, take, takes, tr, seek) {
  if (!root) return;
  const t = typeof tr === "function" ? tr : (trText) => trText;
  const loc = t("tr-TR", "en-US");
  if (!take || typeof take !== "object")
    return root.replaceChildren(
      el("p", {
        role: "status",
        text: t("Kayıt seçilmedi.", "No take selected."),
      }),
    );
  const rows = Array.isArray(take.rows)
    ? take.rows.filter((r) => r && typeof r === "object")
    : [];
  const st = stats(rows),
    cmp = comparisons(take, takes);
  const peerMap = new Map(
    [...cmp.peers]
      .reverse()
      .map((p, i) => [p.id != null ? String(p.id) : `${p.at}:${i}`, p]),
  );
  let selKey =
    [...peerMap].find(([, p]) => sameId(p, cmp.previous || cmp.best))?.[0] ||
    peerMap.keys().next().value ||
    "";
  let measure = null,
    page = 0;
  const cmpOut = el("output", { "aria-live": "polite" });
  const renderCmp = () => {
    const ref = peerMap.get(selKey);
    if (!ref) {
      cmpOut.textContent = t(
        "Karşılaştırılacak tamamlanmış kayıt yok.",
        "No completed takes to compare.",
      );
      return;
    }
    const parts = [
      `${fmtDate(ref.at, loc)} (${fmtPct(ref.mastery, t)}) → ${t("Gelişim", "Improvement")}: ${Number.isFinite(take.mastery) ? fmtDelta(take.mastery - ref.mastery) : "—"}`,
    ];
    if (Number.isFinite(take.bpm) && Number.isFinite(ref.bpm))
      parts.push(`BPM: ${ref.bpm}→${take.bpm}`);
    if (Array.isArray(ref.rows) && ref.rows.length)
      parts.push(
        `${t("Doğruluk", "Accuracy")}: ${fmtDelta(st.accuracy - stats(ref.rows).accuracy)}`,
      );
    cmpOut.textContent = parts.join(" · ");
  };
  const cmpSel = peerMap.size
    ? el(
        "select",
        {
          "aria-label": t("Karşılaştırma tarihi", "Comparison date"),
          on: {
            change: (e) => {
              selKey = e.target.value;
              renderCmp();
            },
          },
        },
        ...[...peerMap].map(([k, p]) =>
          el("option", {
            value: k,
            selected: k === selKey,
            text: `${fmtDate(p.at, loc)} · ${fmtPct(p.mastery, t)}`,
          }),
        ),
      )
    : null;
  if (cmpSel) cmpSel.value = selKey;
  const head = el(
    "header",
    { class: "pi-head" },
    el("h2", {
      text: `${"Tape Inspector"} — ${take.title || t("Adsız", "Untitled")}`,
    }),
    el("p", {
      text: [
        Number.isFinite(take.bpm) ? `${take.bpm} BPM` : "",
        fmtDate(take.at, loc),
        `${t("Ustalık", "Mastery")}: ${fmtPct(take.mastery, t)}`,
        take.draft ? t("Taslak", "Draft") : "",
        cmp.isRecord ? t("★ Kişisel Rekor", "★ Personal Record") : "",
      ]
        .filter(Boolean)
        .join(" · "),
    }),
    el("p", {
      text: [
        `${t("Önceki", "Previous")}: ${cmp.previous ? `${fmtPct(cmp.previous.mastery, t)} (${fmtDelta(cmp.improvement)})` : "—"}`,
        `${t("En iyi", "Best")}: ${cmp.best ? `${fmtPct(cmp.best.mastery, t)} (${fmtDelta(cmp.vsBest)})` : "—"}`,
        `${t("Kişisel rekor", "Personal record")}: ${cmp.record ? `${fmtPct(cmp.record.mastery, t)} · ${fmtDate(cmp.record.at, loc)}` : "—"}`,
      ].join(" | "),
    }),
    el(
      "div",
      null,
      cmpSel && el("label", null, `${t("Karşılaştır", "Compare")}: `, cmpSel),
      " ",
      cmpOut,
    ),
  );
  const barsEl = el("div", {
    class: "pi-bars",
    role: "group",
    "aria-label": t("Ölçü doğruluk grafiği", "Measure accuracy bar graph"),
  });
  const mapEl = el("div", {
    class: "pi-map",
    role: "group",
    "aria-label": t("Nota ısı haritası", "Note heatmap"),
  });
  const filterSel = el(
    "select",
    {
      "aria-label": t("Ölçü filtresi", "Measure filter"),
      on: {
        change: (e) => {
          measure = e.target.value === "" ? null : Number(e.target.value);
          page = 0;
          sync();
        },
      },
    },
    el("option", { value: "", text: t("Tüm ölçüler", "All measures") }),
    ...st.measures.map((m) =>
      el("option", {
        value: String(m.measure),
        text: `${t("Ölçü", "Measure")} ${m.measure} (${fmtPct(m.accuracy, t)})`,
      }),
    ),
  );
  const pageInfo = el("span", { "aria-live": "polite" });
  const prevBtn = el("button", {
    type: "button",
    text: t("Önceki", "Previous"),
    on: {
      click: () => {
        if (page > 0) {
          page--;
          renderMap();
        }
      },
    },
  });
  const nextBtn = el("button", {
    type: "button",
    text: t("Sonraki", "Next"),
    on: {
      click: () => {
        page++;
        renderMap();
      },
    },
  });
  const renderBars = () =>
    barsEl.replaceChildren(
      ...(st.measures.length
        ? st.measures.map((m) => {
            const active = measure === m.measure;
            const b = el(
              "button",
              {
                type: "button",
                "aria-pressed": active ? "true" : "false",
                "aria-label": `${t("Ölçü", "Measure")} ${m.measure}: ${fmtPct(m.accuracy, t)} (${m.correct}/${m.total})`,
                data: { measure: m.measure, accuracy: m.accuracy },
                on: {
                  click: () => {
                    measure = active ? null : m.measure;
                    page = 0;
                    sync();
                  },
                },
              },
              el("span", { text: `${t("Ö", "M")}${m.measure}` }),
              " ",
              el("span", { text: fmtPct(m.accuracy, t) }),
            );
            b.style.setProperty("--p", `${m.accuracy}%`);
            return b;
          })
        : [el("p", { text: t("Ölçü verisi yok.", "No measure data.") })]),
    );
  const renderMap = () => {
    const filtered =
      measure == null
        ? rows
        : rows.filter(
            (r) =>
              (Number.isFinite(r.measure) ? Math.trunc(r.measure) : 0) ===
              measure,
          );
    const pages = Math.max(1, Math.ceil(filtered.length / PAGE));
    page = Math.max(0, Math.min(page, pages - 1));
    prevBtn.disabled = page === 0;
    nextBtn.disabled = page >= pages - 1;
    pageInfo.textContent = `${page + 1} / ${pages} (${filtered.length})`;
    const slice = filtered.slice(page * PAGE, (page + 1) * PAGE);
    mapEl.replaceChildren(
      ...(slice.length
        ? slice.map((r) => {
            const sk = Object.hasOwn(LABELS, r.status) ? r.status : "uncertain",
              stLabel = t(...LABELS[sk]),
              msTxt = fmtMs(r.ms);
            const canSeek =
              typeof seek === "function" && Number.isFinite(r.time);
            return el("button", {
              type: "button",
              disabled: !canSeek,
              data: {
                status: sk,
                measure: Number.isFinite(r.measure)
                  ? Math.trunc(r.measure)
                  : "",
              },
              "aria-label": `${t("Ölçü", "Measure")} ${r.measure ?? "—"}, ${fmtNotes(r.notes, t, true)}, ${stLabel}${msTxt ? `, ${msTxt}` : ""}, ${t("hatayı tekrar oynat", "replay error")}`,
              text: `${fmtNotes(r.notes, t)} ${stLabel}${msTxt ? ` ${msTxt}` : ""}`,
              on: {
                click: () => {
                  if (canSeek) seek(r.time);
                },
              },
            });
          })
        : [
            el("p", {
              text: t("Gösterilecek nota yok.", "No notes to display."),
            }),
          ]),
    );
  };
  const sync = () => {
    filterSel.value = measure == null ? "" : String(measure);
    renderBars();
    renderMap();
  };
  const missSec = el(
    "section",
    null,
    el("h3", {
      text: t("En çok kaçırılan tel/perde", "Most missed string/fret"),
    }),
    st.missed.length
      ? el(
          "ol",
          null,
          ...st.missed.slice(0, 8).map((x) =>
            el("li", {
              text: `${t("Tel", "Str")} ${x.string}/${t("Perde", "Fret")} ${x.fret} — ${x.count} ${t("hata", "miss")}`,
            }),
          ),
        )
      : el("p", { text: t("Kaçırılan nota yok.", "No missed notes.") }),
  );
  renderCmp();
  sync();
  root.replaceChildren(
    head,
    el(
      "section",
      null,
      el("h3", { text: t("Ölçü doğruluğu", "Measure accuracy") }),
      barsEl,
    ),
    missSec,
    el(
      "section",
      null,
      el("h3", { text: t("Nota ısı haritası", "Note heatmap") }),
      el("div", null, filterSel, " ", prevBtn, " ", pageInfo, " ", nextBtn),
      mapEl,
    ),
  );
}
