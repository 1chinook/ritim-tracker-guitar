const EXPECTED = [40, 45, 50, 55, 59, 64];
const MAX_ATTACKS = 60;
const NOTES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
const COPY = {
  tr: {
    help: "Standart akortta kalından inceye E2 · A2 · D3 · G3 · B3 · E4 çal. Her boş tele bir kez vur. Serbest kaydı bitirince veya dosyayı analiz edince sonucu burada kontrol et.",
    btn: "Telleri kontrol et",
    noData: "Henüz değerlendirilecek serbest kayıt yok.",
    ready: "Değerlendirmeye hazır.",
    source: "Kaynak",
    mic: "Ses girişi",
    file: "Dosya",
    expected: "Beklenen",
    actual: "Algılanan",
    gridLabel: "Tel doğrulama sonuçları",
    extra: (n) => `${n} fazla`,
    pct: (p) => `(%${p})`,
    status: {
      correct: "Doğru",
      wrong: "Yanlış",
      unknown: "Belirsiz",
      missing: "Eksik",
    },
  },
  en: {
    help: "Use standard tuning. Pick each open string once from low to high E2 · A2 · D3 · G3 · B3 · E4. Check the result here after a free take or file analysis.",
    btn: "Verify Strings",
    noData: "No completed free take available yet.",
    ready: "Ready to evaluate.",
    source: "Source",
    mic: "Audio input",
    file: "File",
    expected: "Expected",
    actual: "Actual",
    gridLabel: "String verification results",
    extra: (n) => `${n} extra`,
    pct: (p) => `(${p}%)`,
    status: {
      correct: "Correct",
      wrong: "Wrong",
      unknown: "Unknown",
      missing: "Missing",
    },
  },
};

const midiName = (m) =>
  Number.isInteger(m)
    ? `${NOTES[((m % 12) + 12) % 12]}${Math.floor(m / 12) - 1}`
    : null;
const getLang = () =>
  typeof document !== "undefined" &&
  (document.documentElement?.lang || "").toLowerCase().startsWith("en")
    ? "en"
    : "tr";

export function evaluateStrings(attacks) {
  const list = Array.isArray(attacks) ? attacks : [];
  const n = Math.min(list.length, MAX_ATTACKS);
  const midis = new Array(n);
  for (let j = 0; j < n; j++)
    midis[j] =
      Number.isInteger(list[j]?.midi) &&
      list[j].midi >= 0 &&
      list[j].midi <= 127
        ? list[j].midi
        : null;
  const m = EXPECTED.length;
  const dp = Array.from({ length: m + 1 }, () => new Int32Array(n + 1));
  for (let i = m - 1; i >= 0; i--) dp[i][n] = m - i;
  for (let j = n - 1; j >= 0; j--) dp[m][j] = n - j;
  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      const sub = dp[i + 1][j + 1] + (EXPECTED[i] === midis[j] ? 0 : 1);
      const del = dp[i + 1][j] + 1;
      const ins = dp[i][j + 1] + 1;
      dp[i][j] = Math.min(sub, del, ins);
    }
  }
  const rows = [];
  let i = 0,
    j = 0,
    correct = 0,
    extra = Math.max(0, list.length - MAX_ATTACKS);
  while (i < m || j < n) {
    if (
      i < m &&
      j < n &&
      dp[i][j] === dp[i + 1][j + 1] + (EXPECTED[i] === midis[j] ? 0 : 1)
    ) {
      const expected = EXPECTED[i++];
      const actual = midis[j++];
      const status =
        actual === expected ? "correct" : actual === null ? "unknown" : "wrong";
      if (status === "correct") correct++;
      rows.push({ expected, actual, status });
    } else if (i < m && dp[i][j] === dp[i + 1][j] + 1) {
      rows.push({ expected: EXPECTED[i++], actual: null, status: "missing" });
    } else {
      extra++;
      j++;
    }
  }
  return { rows, correct, extra, total: m };
}

export function createStringCheck(root) {
  if (!root || typeof document === "undefined") return () => {};
  let latest = null,
    lastResult = null,
    lastSource = null;
  const el = (tag, cls, text) => {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined) node.textContent = text;
    return node;
  };
  const body = el("div", "string-check-body");
  const help = el("p", "string-check-help");
  const btn = el("button", "ghost");
  btn.id = "verifyStrings";
  btn.type = "button";
  const statusEl = el("p", "string-check-status");
  statusEl.setAttribute("role", "status");
  statusEl.setAttribute("aria-live", "polite");
  const grid = el("div", "string-results");
  grid.setAttribute("role", "list");
  grid.hidden = true;
  body.append(help, root.querySelector("#startStrings"), btn, statusEl, grid);
  root.append(body);
  const srcText = (src, t) =>
    src === "file"
      ? t.file
      : src === "microphone" || !src
        ? t.mic
        : String(src);

  const render = () => {
    const t = COPY[getLang()];
    help.textContent = t.help;
    btn.textContent = t.btn;
    btn.disabled = !latest;
    grid.setAttribute("aria-label", t.gridLabel);
    while (grid.firstChild) grid.removeChild(grid.firstChild);
    if (!lastResult) {
      grid.hidden = true;
      statusEl.textContent = latest
        ? `${t.source}: ${srcText(latest.source, t)} · ${t.ready}`
        : t.noData;
      return;
    }
    const { rows, correct, extra, total } = lastResult;
    const score =
      extra > 0
        ? `${correct}/${total} · ${t.extra(extra)}`
        : `${correct}/${total} ${t.pct(Math.round((correct / total) * 100))}`;
    statusEl.textContent = `${t.source}: ${srcText(lastSource, t)} · ${score}`;
    for (const row of rows) {
      const exp = midiName(row.expected);
      const act =
        midiName(row.actual) ?? (row.status === "unknown" ? "?" : "—");
      const st = t.status[row.status];
      const cell = el("div", `string-cell string-${row.status}`);
      cell.setAttribute("role", "listitem");
      cell.setAttribute("data-status", row.status);
      cell.setAttribute(
        "aria-label",
        `${t.expected} ${exp}, ${t.actual} ${act}, ${st}`,
      );
      cell.append(
        el("span", "string-expected", exp),
        el("span", "string-actual", act),
        el("span", "string-status", st),
      );
      grid.append(cell);
    }
    grid.hidden = false;
  };

  btn.addEventListener("click", () => {
    if (!latest) {
      lastResult = null;
      lastSource = null;
    } else {
      lastResult = evaluateStrings(latest.attacks);
      lastSource = latest.source;
    }
    render();
  });
  document.addEventListener("preferenceschange", render);
  render();
  return function remember(attacks, source) {
    latest = Array.isArray(attacks)
      ? {
          attacks: attacks.map(({ midi }) => ({ midi })),
          source: source || "microphone",
        }
      : null;
    lastResult = null;
    lastSource = null;
    render();
  };
}
