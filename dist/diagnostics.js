const LIVE_MS = 8000;
const CHANNELS = new Set(["left", "right", "mix"]);
const toDb = (v) => (v > 1e-5 ? +(20 * Math.log10(v)).toFixed(1) : -100);
const toMs = (v) => (Number.isFinite(v) ? +(v * 1000).toFixed(1) : null);
const getLang = (doc) =>
  /^tr\b/i.test(doc?.documentElement?.lang || "") ? "tr" : "en";
const mapErr = (n) =>
  n === "NotAllowedError" || n === "PermissionDeniedError"
    ? "denied"
    : n === "NotFoundError" || n === "DevicesNotFoundError"
      ? "not_found"
      : n === "NotReadableError" || n === "TrackStartError"
        ? "busy"
        : n === "OverconstrainedError"
          ? "overconstrained"
          : "error";
const stopTracks = (s) =>
  s?.getTracks?.().forEach((tr) => {
    try {
      tr.stop();
    } catch {}
  });

const T = {
  en: {
    title: "Audio Interface Diagnostics",
    refresh: "Refresh",
    start: "Start 8s Live Check",
    stop: "Stop Check",
    download: "Download Private JSON",
    sys: "System & Inputs",
    audio: "Rates & Reported Latencies",
    live: "Live Meters (8s)",
    findings: "Findings",
    idle: "Ready",
    requesting: "Waiting for mic permission...",
    running: "Testing",
    done: "Completed",
    stopped: "Stopped",
    disconnected: "Disconnected",
    error: "Error",
    yes: "Yes",
    no: "No",
    na: "N/A",
    def: "Default",
    sel: "Selected",
    input: "Audio Input",
    none: "No audio inputs detected.",
    lSec: "Secure context",
    lApi: "Audio APIs",
    lPerm: "Mic permission",
    lDev: "Inputs",
    lTgt: "Target",
    lCsr: "Context rate",
    lTsr: "Track rate",
    lBl: "Base latency",
    lOl: "Output latency",
    ch: { left: "Left", right: "Right", mix: "Mix" },
    lv: { error: "ERROR", warn: "WARN", ok: "OK", info: "INFO" },
    fSec: "Insecure context: HTTPS or localhost is required for microphone access.",
    fApi: "WebAudio or MediaDevices API is unavailable in this browser.",
    fPerm: "Microphone permission is denied. Allow access in browser settings.",
    fNoDev:
      "No audio input devices were found. Check USB connection and drivers.",
    fDisc: "Audio input disconnected during the live check.",
    fErr: {
      denied: "Microphone access was denied.",
      not_found: "Selected audio input was not found.",
      busy: "Audio input is busy or unreadable by another app.",
      overconstrained: "Selected input constraints are unsupported.",
      unsupported: "Live capture is unsupported here.",
      audio_ctx: "Failed to start WebAudio context.",
      error: "Live audio check failed.",
    },
    fSrMis: "Sample rate mismatch between AudioContext and input track.",
    fSrLow: "AudioContext sample rate is below 44.1 kHz.",
    fLat: "High reported audio latency (>30 ms). Check buffer size or driver.",
    fClip: "Clipping detected: lower interface preamp gain or enable pad.",
    fOtherCh: "Signal detected on the other channel; check channel selection.",
    fLow: "Very low or no signal: check cable, instrument volume, and gain.",
    fNoise:
      "High noise floor (>-50 dBFS): lower gain or check grounding/noise.",
    fOk: "Signal headroom and noise floor look healthy.",
    fReady: "Passive check complete. Run the 8s live check to inspect levels.",
  },
  tr: {
    title: "Ses Arayüzü Tanılama",
    refresh: "Yenile",
    start: "8 sn Canlı Test",
    stop: "Testi Durdur",
    download: "Anonim raporu indir",
    sys: "Sistem ve Girişler",
    audio: "Örnekleme ve Bildirilen Gecikme",
    live: "Canlı Ölçüm (8 sn)",
    findings: "Bulgular",
    idle: "Hazır",
    requesting: "Mikrofon izni bekleniyor...",
    running: "Ölçülüyor",
    done: "Tamamlandı",
    stopped: "Durduruldu",
    disconnected: "Bağlantı Kesildi",
    error: "Hata",
    yes: "Evet",
    no: "Hayır",
    na: "Yok",
    def: "Varsayılan",
    sel: "Seçili",
    input: "Ses Girişi",
    none: "Ses girişi bulunamadı.",
    lSec: "Güvenli bağlam",
    lApi: "Ses API",
    lPerm: "Mikrofon izni",
    lDev: "Girişler",
    lTgt: "Hedef",
    lCsr: "Tarayıcı örnekleme hızı",
    lTsr: "Giriş örnekleme hızı",
    lBl: "Temel gecikme",
    lOl: "Çıkış gecikmesi",
    ch: { left: "Sol", right: "Sağ", mix: "Karışım" },
    lv: { error: "HATA", warn: "UYARI", ok: "TAMAM", info: "BİLGİ" },
    fSec: "Güvenli bağlam yok: mikrofon erişimi için HTTPS veya localhost gerekir.",
    fApi: "Bu tarayıcıda WebAudio veya MediaDevices API kullanılamıyor.",
    fPerm: "Mikrofon izni reddedildi. Tarayıcı ayarlarından izin verin.",
    fNoDev:
      "Ses giriş aygıtı bulunamadı. USB bağlantısı ve sürücüleri kontrol edin.",
    fDisc: "Canlı test sırasında ses girişi bağlantısı kesildi.",
    fErr: {
      denied: "Mikrofon erişimi reddedildi.",
      not_found: "Seçili ses girişi bulunamadı.",
      busy: "Ses girişi meşgul veya başka bir uygulama tarafından kullanılıyor.",
      overconstrained: "Seçili giriş kısıtları desteklenmiyor.",
      unsupported: "Canlı ses yakalama desteklenmiyor.",
      audio_ctx: "WebAudio bağlamı başlatılamadı.",
      error: "Canlı ses testi başarısız oldu.",
    },
    fSrMis: "AudioContext ve giriş izi örnekleme hızları uyuşmuyor.",
    fSrLow: "AudioContext örnekleme hızı 44.1 kHz altında.",
    fLat: "Bildirilen ses gecikmesi yüksek (>30 ms). Tampon boyutunu veya sürücüyü kontrol edin.",
    fClip:
      "Kırpma (clipping) algılandı: arayüz kazancını azaltın veya pad açın.",
    fOtherCh: "Sinyal diğer kanalda algılandı; kanal seçimini kontrol edin.",
    fLow: "Sinyal çok düşük veya yok: kablo, enstrüman sesi ve kazancı kontrol edin.",
    fNoise:
      "Gürültü tabanı yüksek (>-50 dBFS): kazancı düşürün veya topraklamayı kontrol edin.",
    fOk: "Sinyal seviyesi ve gürültü tabanı sağlıklı görünüyor.",
    fReady:
      "Pasif kontrol tamamlandı. Seviyeleri ölçmek için 8 sn canlı testi çalıştırın.",
  },
};

export function summarizeChannel(frames = []) {
  if (!frames.length)
    return { peak: 0, peakDb: -100, noiseFloorDb: -100, clips: 0, frames: 0 };
  let peak = 0,
    clips = 0;
  const dbs = [];
  for (const f of frames) {
    if (f.peak > peak) peak = f.peak;
    clips += f.clips || 0;
    dbs.push(Number.isFinite(f.rmsDb) ? f.rmsDb : toDb(f.rms || 0));
  }
  dbs.sort((a, b) => a - b);
  return {
    peak: +peak.toFixed(4),
    peakDb: toDb(peak),
    noiseFloorDb: +(dbs[Math.floor(dbs.length * 0.2)] ?? -100).toFixed(1),
    clips,
    frames: frames.length,
  };
}

export function analyzeDiagnostics(data = {}, lang = "en") {
  const t = T[lang === "tr" ? "tr" : "en"];
  const findings = [];
  const add = (id, level, text) => findings.push({ id, level, text });
  if (data.secure === false) add("insecure_context", "error", t.fSec);
  if (data.hasAudioApi === false || data.hasMediaDevices === false)
    add("missing_api", "error", t.fApi);
  if (data.permission === "denied") add("permission_denied", "error", t.fPerm);
  if (data.hasMediaDevices !== false && data.deviceCount === 0)
    add("no_inputs", "warn", t.fNoDev);
  const sr = data.sampleRates || {},
    lat = data.latenciesMs || {},
    live = data.live || {};
  if (
    Number.isFinite(sr.context) &&
    Number.isFinite(sr.track) &&
    Math.abs(sr.context - sr.track) > 1
  )
    add("sr_mismatch", "warn", t.fSrMis);
  else if (Number.isFinite(sr.context) && sr.context < 44100)
    add("sr_low", "warn", t.fSrLow);
  const totalLat =
    (Number.isFinite(lat.base) ? lat.base : 0) +
    (Number.isFinite(lat.output) ? lat.output : 0);
  if (
    (Number.isFinite(lat.base) || Number.isFinite(lat.output)) &&
    totalLat > 30
  )
    add("high_latency", "warn", t.fLat);
  if (live.disconnected) add("disconnected", "error", t.fDisc);
  if (live.errorCode)
    add("live_error", "error", t.fErr[live.errorCode] || t.fErr.error);
  const chs = live.channels || {},
    act = chs.active;
  if (act && act.frames > 0) {
    let signalWarn = false;
    if (act.clips > 0 || act.peakDb >= -0.5) {
      add("clipping", "error", t.fClip);
      signalWarn = true;
    }
    if (act.peakDb < -45) {
      const other =
        data.channel === "left"
          ? chs.right
          : data.channel === "right"
            ? chs.left
            : null;
      add(
        other && other.peakDb > -30 ? "wrong_channel" : "low_signal",
        "warn",
        other && other.peakDb > -30 ? t.fOtherCh : t.fLow,
      );
      signalWarn = true;
    }
    if (live.durationMs >= 2000 && act.noiseFloorDb > -50) {
      add("high_noise", "warn", t.fNoise);
      signalWarn = true;
    }
    if (!signalWarn && !live.disconnected && !live.errorCode)
      add("signal_ok", "ok", t.fOk);
  } else if (!findings.length) add("passive_ready", "info", t.fReady);
  return { findings };
}

export function buildPrivateReport(data = {}, lang = "en") {
  const safeLang = lang === "tr" ? "tr" : "en";
  const chs = data.live?.channels || null;
  const pickCh = (c) =>
    c
      ? {
          peak: +c.peak || 0,
          peakDb: c.peakDb ?? -100,
          noiseFloorDb: c.noiseFloorDb ?? -100,
          clips: +c.clips || 0,
          frames: +c.frames || 0,
        }
      : null;
  return {
    schema: "audio-diagnostics/1",
    generatedAt: new Date().toISOString(),
    lang: safeLang,
    privacy: "redacted",
    system: {
      secureContext: Boolean(data.secure),
      webAudio: Boolean(data.hasAudioApi),
      mediaDevices: Boolean(data.hasMediaDevices),
      permission: String(data.permission || "unknown"),
      inputDeviceCount: Number(data.deviceCount) || 0,
      deviceSelection:
        data.deviceSelection === "selected" ? "selected" : "default",
      channelMode: CHANNELS.has(data.channel) ? data.channel : "mix",
    },
    audio: {
      contextSampleRate: Number.isFinite(data.sampleRates?.context)
        ? data.sampleRates.context
        : null,
      trackSampleRate: Number.isFinite(data.sampleRates?.track)
        ? data.sampleRates.track
        : null,
      baseLatencyMs: Number.isFinite(data.latenciesMs?.base)
        ? data.latenciesMs.base
        : null,
      outputLatencyMs: Number.isFinite(data.latenciesMs?.output)
        ? data.latenciesMs.output
        : null,
    },
    live: {
      status: String(data.live?.status || "idle"),
      durationMs: Math.max(0, Math.round(Number(data.live?.durationMs) || 0)),
      disconnected: Boolean(data.live?.disconnected),
      errorCode: data.live?.errorCode ? String(data.live.errorCode) : null,
      channels: chs
        ? {
            left: pickCh(chs.left),
            right: pickCh(chs.right),
            mix: pickCh(chs.mix),
            active: pickCh(chs.active),
          }
        : null,
    },
    findings: analyzeDiagnostics(data, safeLang).findings,
  };
}

export function mountDiagnostics(root) {
  if (!root) return () => {};
  const doc = root.ownerDocument || document,
    win = doc.defaultView || globalThis;
  const lang = getLang(doc),
    t = T[lang],
    AudioCtx = win.AudioContext || win.webkitAudioContext,
    md = win.navigator?.mediaDevices;
  const el = (tag, cls, text, attrs) => {
    const n = doc.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    if (attrs) for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
    return n;
  };
  const state = {
    secure: Boolean(win.isSecureContext),
    hasAudioApi: Boolean(AudioCtx),
    hasMediaDevices: Boolean(md?.getUserMedia),
    permission: "unknown",
    deviceCount: 0,
    deviceNames: [],
    deviceSelection: "default",
    channel: "mix",
    sampleRates: { context: null, track: null },
    latenciesMs: { base: null, output: null },
    live: {
      status: "idle",
      durationMs: 0,
      disconnected: false,
      errorCode: null,
      channels: null,
    },
  };
  let disposed = false,
    runId = 0,
    timer = 0,
    raf = 0,
    activeStream = null,
    activeCtx = null,
    finishLive = null,
    detachTrack = null,
    permStatus = null;
  const urls = new Map();
  const readTarget = () => {
    const target = doc.getElementById("inputDevice");
    const devId = String(target?.dataset.saved ?? target?.value ?? "").trim();
    const rawCh = String(doc.getElementById("inputChannel")?.value || "mix")
      .trim()
      .toLowerCase();
    state.channel = CHANNELS.has(rawCh) ? rawCh : "mix";
    state.deviceSelection =
      devId && devId !== "default" ? "selected" : "default";
    return { devId, channel: state.channel };
  };
  root.replaceChildren();
  const statusEl = el("output", "", t.idle, {
    role: "status",
    "aria-live": "polite",
  });
  const btnRefresh = el("button", "", t.refresh, { type: "button" });
  const btnLive = el("button", "", t.start, { type: "button" });
  const btnDl = el("button", "", t.download, { type: "button" });
  const sysOut = el("div"),
    devList = el("ul"),
    audioOut = el("div"),
    findingsList = el("ul", "", null, { "aria-live": "polite" });
  const makeMeter = (label) => {
    const m = el("meter", "", null, {
      min: "0",
      max: "1",
      low: "0.05",
      high: "0.85",
      optimum: "0.35",
      "aria-label": label,
    });
    const txt = el("span", "", "-100 dBFS");
    return {
      m,
      txt,
      wrap: (() => {
        const r = el("div", "sx-row");
        r.append(el("span", "", label), m, txt);
        return r;
      })(),
    };
  };
  const mL = makeMeter(t.ch.left),
    mR = makeMeter(t.ch.right),
    mM = makeMeter(t.ch.mix);
  const head = el("div", "sx-row");
  head.append(el("h3", "", t.title), statusEl);
  const actions = el("div", "sx-row");
  actions.append(btnRefresh, btnLive, btnDl);
  const grid = el("div", "sx-grid");
  const c1 = el("section"),
    c2 = el("section"),
    c3 = el("section"),
    c4 = el("section");
  c1.append(el("h4", "", t.sys), sysOut, devList);
  c2.append(el("h4", "", t.audio), audioOut);
  c3.append(el("h4", "", t.live), mL.wrap, mR.wrap, mM.wrap);
  c4.append(el("h4", "", t.findings), findingsList);
  grid.append(c1, c2, c3);
  root.append(
    head,
    actions,
    el(
      "p",
      "",
      lang === "tr"
        ? "İlk 2 saniye sessiz kal, sonra gitar çal. Gecikme tarayıcının bildirdiği değerdir. Gerçek giriş-çıkış süresini Araçlar’da ölç."
        : "Stay quiet for 2 seconds, then play. Latency is browser-reported. Measure round trip in Tools.",
    ),
    grid,
    c4,
  );

  const fmtHz = (v) => (Number.isFinite(v) ? `${v} Hz` : t.na),
    fmtMs = (v) => (Number.isFinite(v) ? `${v} ms` : t.na);
  const updateMeter = (ui, st) => {
    if (state.live.status !== "running")
      ui.m.value = Math.min(1, st?.peak || 0);
    ui.txt.textContent = st?.frames
      ? `${st.peakDb} dBFS | NF ${st.noiseFloorDb} | Clip ${st.clips}`
      : "-100 dBFS";
  };
  const render = (remSec = null) => {
    if (disposed) return;
    if (state.live.status === "idle") readTarget();
    const busy =
      state.live.status === "requesting" || state.live.status === "running";
    statusEl.textContent =
      state.live.status === "running" && remSec != null
        ? `${t.running} (${remSec.toFixed(1)}s)`
        : t[state.live.status] || state.live.status;
    btnLive.textContent = busy ? t.stop : t.start;
    btnRefresh.disabled = busy;
    btnLive.disabled = !state.hasAudioApi || !state.hasMediaDevices;
    sysOut.textContent = `${t.lSec}: ${state.secure ? t.yes : t.no} · ${t.lApi}: ${state.hasAudioApi && state.hasMediaDevices ? t.yes : t.no} · ${t.lPerm}: ${state.permission} · ${t.lDev}: ${state.deviceCount}`;
    audioOut.textContent = `${t.lTgt}: ${state.deviceSelection === "selected" ? t.sel : t.def} / ${t.ch[state.channel]} · ${t.lCsr}: ${fmtHz(state.sampleRates.context)} · ${t.lTsr}: ${fmtHz(state.sampleRates.track)} · ${t.lBl}: ${fmtMs(state.latenciesMs.base)} · ${t.lOl}: ${fmtMs(state.latenciesMs.output)}`;
    devList.replaceChildren(
      ...(state.deviceNames.length
        ? state.deviceNames.map((n) => el("li", "", n))
        : [el("li", "", t.none)]),
    );
    updateMeter(mL, state.live.channels?.left);
    updateMeter(mR, state.live.channels?.right);
    updateMeter(mM, state.live.channels?.mix);
    findingsList.replaceChildren(
      ...analyzeDiagnostics(state, lang).findings.map((f) =>
        el("li", "", `[${t.lv[f.level]}] ${f.text}`),
      ),
    );
  };

  const cleanupLive = () => {
    finishLive = null;
    runId++;
    if (timer) {
      win.clearTimeout(timer);
      timer = 0;
    }
    if (raf) {
      win.cancelAnimationFrame(raf);
      raf = 0;
    }
    if (detachTrack) {
      detachTrack();
      detachTrack = null;
    }
    if (activeStream) {
      stopTracks(activeStream);
      activeStream = null;
    }
    if (activeCtx) {
      const c = activeCtx;
      activeCtx = null;
      try {
        c.close?.().catch(() => {});
      } catch {}
    }
  };
  const enumerate = async () => {
    if (!md?.enumerateDevices) return;
    try {
      const list = (await md.enumerateDevices()).filter(
        (d) => d.kind === "audioinput",
      );
      if (disposed) return;
      state.deviceCount = list.length;
      state.deviceNames = list.map((d, i) => d.label || `${t.input} ${i + 1}`);
    } catch {}
    render();
  };
  const runPassive = async () => {
    if (AudioCtx && state.sampleRates.context == null && !activeCtx) {
      try {
        const c = new AudioCtx();
        state.sampleRates.context = Number.isFinite(c.sampleRate)
          ? c.sampleRate
          : null;
        state.latenciesMs.base = toMs(c.baseLatency);
        state.latenciesMs.output = toMs(c.outputLatency);
        c.close?.().catch(() => {});
      } catch {}
    }
    if (win.navigator?.permissions?.query) {
      try {
        const ps = await win.navigator.permissions.query({
          name: "microphone",
        });
        if (disposed) return;
        if (permStatus) permStatus.onchange = null;
        permStatus = ps;
        state.permission = ps.state;
        ps.onchange = () => {
          if (!disposed) {
            state.permission = ps.state;
            enumerate();
          }
        };
      } catch {}
    }
    await enumerate();
  };
  const sampleBuf = (b) => {
    let peak = 0,
      sum = 0,
      clips = 0;
    for (let i = 0; i < b.length; i++) {
      const v = Math.abs(b[i]);
      if (v > peak) peak = v;
      if (v >= 0.99) clips++;
      sum += v * v;
    }
    return { peak, rms: Math.sqrt(sum / b.length), clips };
  };
  const startLive = async () => {
    if (state.live.status === "requesting" || state.live.status === "running") {
      if (finishLive) return finishLive("stopped");
      cleanupLive();
      state.live.status = "stopped";
      render();
      return;
    }
    if (!md?.getUserMedia || !AudioCtx) {
      state.live = {
        status: "error",
        durationMs: 0,
        disconnected: false,
        errorCode: "unsupported",
        channels: null,
      };
      render();
      return;
    }
    cleanupLive();
    const myRun = runId,
      { devId, channel } = readTarget();
    state.live = {
      status: "requesting",
      durationMs: 0,
      disconnected: false,
      errorCode: null,
      channels: null,
    };
    render();
    let stream;
    try {
      const audio = {
        echoCancellation: false,
        noiseSuppression: false,
        autoGainControl: false,
        channelCount: { ideal: 2 },
        ...(devId && devId !== "default" ? { deviceId: { exact: devId } } : {}),
      };
      stream = await md.getUserMedia({ audio, video: false });
    } catch (e) {
      if (disposed || myRun !== runId) return;
      const code = mapErr(e?.name);
      if (code === "denied") state.permission = "denied";
      state.live = {
        status: "error",
        durationMs: 0,
        disconnected: false,
        errorCode: code,
        channels: null,
      };
      render();
      return;
    }
    if (disposed || myRun !== runId) {
      stopTracks(stream);
      return;
    }
    let ctx;
    try {
      ctx = new AudioCtx({ latencyHint: "interactive" });
      if (ctx.state === "suspended") ctx.resume().catch(() => {});
    } catch {
      stopTracks(stream);
      if (!disposed && myRun === runId) {
        state.live = {
          status: "error",
          durationMs: 0,
          disconnected: false,
          errorCode: "audio_ctx",
          channels: null,
        };
        render();
      }
      return;
    }
    if (disposed || myRun !== runId) {
      stopTracks(stream);
      ctx.close?.().catch(() => {});
      return;
    }
    activeStream = stream;
    activeCtx = ctx;
    state.permission = "granted";
    enumerate();
    const tr = stream.getAudioTracks()[0],
      settings = tr?.getSettings?.(),
      mono = settings?.channelCount === 1,
      srTrack = settings?.sampleRate;
    state.sampleRates.track = Number.isFinite(srTrack) ? srTrack : null;
    try {
      const src = ctx.createMediaStreamSource(stream),
        split = ctx.createChannelSplitter(2),
        anL = ctx.createAnalyser(),
        anR = ctx.createAnalyser();
      anL.fftSize = anR.fftSize = 2048;
      src.connect(split);
      split.connect(anL, 0);
      split.connect(anR, 1);
      const bL = new Float32Array(2048),
        bR = new Float32Array(2048),
        bM = new Float32Array(2048),
        acc = { left: [], right: [], mix: [] },
        t0 = performance.now();
      let lastUi = 0;
      const finish = (st, disc = false) => {
        if (disposed || myRun !== runId) return;
        const left = summarizeChannel(acc.left),
          right = summarizeChannel(acc.right),
          mix = summarizeChannel(acc.mix);
        cleanupLive();
        state.live = {
          status: st,
          durationMs: Math.min(LIVE_MS, performance.now() - t0),
          disconnected: disc,
          errorCode: null,
          channels: {
            left,
            right,
            mix,
            active:
              channel === "left" ? left : channel === "right" ? right : mix,
          },
        };
        render();
      };
      finishLive = finish;
      const onDisc = () => finish("disconnected", true);
      tr?.addEventListener?.("ended", onDisc);
      stream.addEventListener?.("inactive", onDisc);
      detachTrack = () => {
        tr?.removeEventListener?.("ended", onDisc);
        stream.removeEventListener?.("inactive", onDisc);
        try {
          src.disconnect();
          split.disconnect();
        } catch {}
      };
      state.live.status = "running";
      timer = win.setTimeout(() => finish("done"), LIVE_MS);
      const tick = () => {
        if (disposed || myRun !== runId) return;
        const elapsed = performance.now() - t0;
        anL.getFloatTimeDomainData(bL);
        if (mono) bM.set(bL);
        else {
          anR.getFloatTimeDomainData(bR);
          for (let i = 0; i < bM.length; i++) bM[i] = (bL[i] + bR[i]) * 0.5;
        }
        const fL = sampleBuf(bL),
          fR = sampleBuf(bR),
          fM = sampleBuf(bM);
        acc.left.push(fL);
        acc.right.push(fR);
        acc.mix.push(fM);
        state.sampleRates.context = Number.isFinite(ctx.sampleRate)
          ? ctx.sampleRate
          : state.sampleRates.context;
        state.latenciesMs.base = toMs(ctx.baseLatency);
        state.latenciesMs.output = toMs(ctx.outputLatency);
        mL.m.value = Math.min(1, fL.peak);
        mR.m.value = Math.min(1, fR.peak);
        mM.m.value = Math.min(1, fM.peak);
        if (elapsed - lastUi >= 200) {
          lastUi = elapsed;
          state.live.durationMs = elapsed;
          const left = summarizeChannel(acc.left),
            right = summarizeChannel(acc.right),
            mix = summarizeChannel(acc.mix);
          state.live.channels = {
            left,
            right,
            mix,
            active:
              channel === "left" ? left : channel === "right" ? right : mix,
          };
          render(Math.max(0, (LIVE_MS - elapsed) / 1000));
        }
        if (elapsed >= LIVE_MS) finish("done");
        else raf = win.requestAnimationFrame(tick);
      };
      raf = win.requestAnimationFrame(tick);
    } catch {
      cleanupLive();
      state.live.status = "error";
      state.live.errorCode = "audio_ctx";
      render();
    }
  };
  const onDownload = () => {
    const blob = new Blob(
      [JSON.stringify(buildPrivateReport(state, lang), null, 2)],
      { type: "application/json" },
    );
    const url = URL.createObjectURL(blob),
      a = el("a", "", null, {
        href: url,
        download: "audio-diagnostics-report.json",
      });
    a.click();
    urls.set(
      url,
      win.setTimeout(() => {
        URL.revokeObjectURL(url);
        urls.delete(url);
      }, 1000),
    );
  };
  const onDeviceChange = () => {
      if (!disposed) enumerate();
    },
    onTargetChange = () => render();
  const extDev = doc.getElementById("inputDevice"),
    extCh = doc.getElementById("inputChannel");
  btnRefresh.addEventListener("click", runPassive);
  btnLive.addEventListener("click", startLive);
  btnDl.addEventListener("click", onDownload);
  md?.addEventListener?.("devicechange", onDeviceChange);
  extDev?.addEventListener?.("change", onTargetChange);
  extCh?.addEventListener?.("change", onTargetChange);
  render();
  runPassive();
  return () => {
    if (disposed) return;
    disposed = true;
    cleanupLive();
    if (permStatus) {
      permStatus.onchange = null;
      permStatus = null;
    }
    md?.removeEventListener?.("devicechange", onDeviceChange);
    extDev?.removeEventListener?.("change", onTargetChange);
    extCh?.removeEventListener?.("change", onTargetChange);
    for (const [u, id] of urls) {
      win.clearTimeout(id);
      URL.revokeObjectURL(u);
    }
    urls.clear();
    root.replaceChildren();
  };
}
