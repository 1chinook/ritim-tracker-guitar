import assert from "node:assert/strict";
import dgram from "node:dgram";
import { once } from "node:events";
import { mkdtemp, writeFile, unlink, rmdir } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { loadPlaywright, launchBrowser } from "./browser.mjs";
import { createEmptyScore } from "../dist/score-document.js";
import { createAppServer } from "../../auto-guitar-tone/server.mjs";

const folder = await mkdtemp(path.join(os.tmpdir(), "ritim-song-"));
const presetsPath = path.join(folder, "tones.json");
const song = "İlk & Son";
const live = dgram.createSocket("udp4");
const writes = [];
const control = {
  name: "Drive",
  key: "453",
  min: 0,
  max: 1,
  norm: 0,
  is_quantized: false,
};
live.on("message", (packet, peer) => {
  const cmd = JSON.parse(packet);
  if (cmd.action === "set_params") writes.push(cmd.values);
  const data =
    cmd.action === "set_params"
      ? { count: 1 }
      : {
          token: "53",
          track: "Studio",
          devices: [{ name: "Amp", class_name: "Amp", params: [control] }],
        };
  live.send(
    Buffer.from(JSON.stringify({ id: cmd.id, data })),
    peer.port,
    peer.address,
  );
});
live.bind(0, "127.0.0.1");
await once(live, "listening");
await writeFile(
  presetsPath,
  JSON.stringify(
    ["Giriş", "Solo"].map((part, i) => ({
      id: "demo" + i,
      song,
      part,
      chain: [
        {
          name: "Amp",
          class_name: "Amp",
          params: [{ ...control, norm: i ? 0.65 : 0.25 }],
        },
      ],
      secret: "private",
    })),
  ),
);
let launches = 0;
const agt = createAppServer({
  presetsPath,
  livePort: live.address().port,
  launchLive: () => {
    launches++;
  },
});
let server, browser;
try {
  agt.listen(0, "127.0.0.1");
  await once(agt, "listening");
  process.env.TONE_PORT = String(agt.address().port);
  process.env.PORT = "0";
  ({ server } = await import("./serve.mjs"));
  if (!server.listening) await once(server, "listening");
  const url = "http://127.0.0.1:" + server.address().port;
  assert.equal((await fetch(url + "/api/tones")).status, 403);
  const library = await (
    await fetch(url + "/api/tones", { headers: { "x-ritim-izi": "tones" } })
  ).json();
  assert.deepEqual(library.tones[1], { id: "demo1", part: "Solo", song });
  browser = await launchBrowser((await loadPlaywright()).chromium);
  const page = await browser.newPage();
  page.setDefaultTimeout(4000);
  const errors = [];
  page
    .context()
    .on("page", (p) => p.on("pageerror", (e) => errors.push(e.message)));
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(url);
  assert(await page.isHidden("#tabPlayer"));
  const initialLoop = await page.isChecked("#repeatTab");
  await page.keyboard.press("Alt+p");
  await page.keyboard.press("Alt+l");
  assert.equal(await page.isChecked("#repeatTab"), initialLoop);
  assert.deepEqual(errors, []);
  async function prepare(name) {
    await page.fill("#songSearch", name);
    await Promise.all([
      page.waitForResponse(url + "/api/tones"),
      page.click("#prepareSong"),
    ]);
  }
  await prepare(song);
  await page.selectOption("#toneChoice", "demo1");
  await page.click("#tonePair button");
  assert.equal(
    await page.evaluate(
      () => JSON.parse(localStorage.getItem("ritim.tone.pins.v1"))[0].id,
    ),
    "demo1",
  );
  const [other] = await Promise.all([
    page.waitForEvent("popup"),
    page.click("#toneOpen"),
  ]);
  other.setDefaultTimeout(15000);
  await other.waitForSelector("#recall:enabled", { state: "attached" });
  await other.waitForFunction(
    () =>
      typeof document.querySelector("#dockOpenMatch")?.onclick === "function",
  );
  if (await other.isHidden("#drawerPresets"))
    await other.click('[data-open-drawer="drawerPresets"]');
  await other.waitForSelector("#recall:enabled");
  assert.equal(await other.inputValue("#tones"), "demo1");
  assert.equal(await other.inputValue("#songName"), song);
  await other.close();
  const score = createEmptyScore(120);
  score.events = Array.from({ length: 160 }, (_, i) => ({
    id: "e" + i,
    durationTicks: 960,
    notes:
      i === 2
        ? []
        : [
            { string: 1, fret: 0, techniques: [] },
            { string: 2, fret: 2, techniques: [] },
          ],
  }));
  await page.setInputFiles("#referenceFile", {
    name: "tab.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(score)),
  });
  await page.waitForSelector("#tabPlayer:not([hidden])");
  assert.equal(await page.locator("#tabTrack b").count(), 318);
  assert(await page.isDisabled("#recordBtn"));
  await page.selectOption("#toneChoice", "demo0");
  await page.selectOption("#passages", "s1");
  assert.equal(await page.inputValue("#barA"), "5");
  assert.equal(await page.inputValue("#barB"), "8");
  await page.fill("#sectionName", "Solo");
  await page.click("#markPart");
  assert.equal(await page.inputValue("#toneChoice"), "demo1");
  assert.match(await page.textContent("#tonePreview"), /Amp/);
  await page.click("#checkLive");
  await page.waitForSelector("#armLive");
  assert.equal(writes.length, 0);
  page.once("dialog", (d) => d.accept());
  await page.click("#armLive");
  await page.waitForSelector("#stageInfo:has-text('●')");
  await page.click("#fullTab");
  await page.waitForFunction(
    () =>
      document.fullscreenElement?.id === "tabPlayer" ||
      document.querySelector("#tabPlayer").classList.contains("expanded"),
  );
  await page.click("#tabPlay");
  const fps = await page.evaluate(
    () =>
      new Promise((resolve) => {
        let count = 0;
        const start = performance.now();
        function sample(t) {
          count++;
          if (t - start > 1200)
            resolve(Math.round((count * 1000) / (t - start)));
          else requestAnimationFrame(sample);
        }
        requestAnimationFrame(sample);
      }),
  );
  console.log("Highway rAF/s", fps);
  await page.click("#fullTab");
  await page.waitForSelector("#stageInfo:has-text('Solo')");
  await page.click("#tabReset");
  assert.deepEqual(writes, [{ 453: { norm: 0.65 } }]);
  await page.click("#armLive");

  await page.click("#stageMode");
  await page.waitForSelector("#tabPlayer.performance #neckPanel[open]");
  assert.match(await page.textContent("#sectionCue"), /Solo/);
  await page.click("#tabPlay");
  await page.waitForSelector("#machine .is-play");
  await page.click("#tabReset");
  await page.click("#stageMode");
  await page.waitForFunction(() => !document.fullscreenElement);
  await page.selectOption("#passages", "all");
  await page.fill("#bpmInput", "60");
  await page.click("#saveTab");
  await page.click("#cassetteShelf .sp-edit");
  await page.evaluate(() => {
    const key = Object.keys(localStorage).find(
      (k) =>
        k.startsWith("ritim.song.v1.") &&
        JSON.parse(localStorage.getItem(k))?.version === 2,
    );
    const rec = JSON.parse(localStorage.getItem(key));
    localStorage.setItem(
      key,
      JSON.stringify({ ...rec, meta: { note: "other tab" } }),
    );
  });
  await page.click(".sp-library button[type=submit]");
  assert(await page.locator(".sp-library textarea").isVisible());
  await page.locator(".sp-library textarea").press("Escape");
  await page.click("#cassetteShelf .sp-edit");
  assert.equal(await page.inputValue(".sp-library textarea"), "other tab");
  await page.fill(".sp-library textarea", "<b>local</b>");
  await page.locator(".sp-library input[type=text]").first().fill("Intro");
  await page.click(".sp-library button[type=submit]");
  await page.waitForSelector("#cassetteShelf .sp-edit:has-text('Intro')");
  await page.fill(".sp-library input[type=search]", "ZZZX");
  assert.equal(await page.locator("#cassetteShelf article").count(), 0);
  await page.fill(".sp-library input[type=search]", "");
  const coverBox = await page
    .locator("#cassetteShelf .cover")
    .first()
    .boundingBox();
  const editBox = await page
    .locator("#cassetteShelf .sp-edit")
    .first()
    .boundingBox();
  assert(coverBox.x >= editBox.x + editBox.width);
  await page.locator("#cassetteShelf .cover").first().focus();
  await page.keyboard.press("Enter");
  assert(await page.evaluate(() => document.activeElement.matches(".cover")));
  await page.click("#cassetteShelf button+button");
  assert.equal(
    await page.getAttribute("#cassetteShelf button+button", "aria-pressed"),
    "true",
  );
  assert.equal(await page.locator("#studioNeck i").count(), 42);
  await page.click("#tabPlay");
  await page.waitForFunction(
    () => +document.querySelector("#tabSeek").value >= 480,
  );
  await page.click("#tabPlay");
  assert(+(await page.inputValue("#tabSeek")) < 1500);
  await page.click("#tabReset");
  assert.equal(await page.inputValue("#tabSeek"), "0");
  await prepare("Yeni şarkı");
  assert(await page.isHidden("#tabPlayer"));
  const [fresh] = await Promise.all([
    page.waitForEvent("popup"),
    page.click("#toneOpen"),
  ]);
  await fresh.waitForSelector("p:has-text('Ritim İzi · Yeni şarkı')", {
    state: "attached",
    timeout: 15000,
  });
  await fresh.waitForFunction(
    () =>
      typeof document.querySelector("#dockOpenMatch")?.onclick === "function",
    null,
    { timeout: 15000 },
  );
  if (await fresh.isHidden("#drawerReference"))
    await fresh.click('[data-open-drawer="drawerReference"]', {
      timeout: 15000,
    });
  await fresh.waitForSelector("p:has-text('Ritim İzi · Yeni şarkı')", {
    timeout: 4000,
  });
  assert.equal(await fresh.inputValue("#tones"), "");
  assert(await fresh.isDisabled("#recall"));
  await fresh.close();
  await page.route("**/api/tones", (route) => route.fulfill({ status: 503 }));
  await page.reload();
  await prepare("ilk & son");
  await page.waitForSelector("#songStatus:has-text('BASLAT')");
  assert.equal(await page.inputValue("#bpmInput"), "60");
  assert.match(await page.textContent('#passages option[value="m0"]'), /Solo/);
  assert.equal(await page.inputValue("#tabSpeed"), "50");
  assert.match(await page.textContent("#speedLabel"), /120 BPM/);
  await page.locator("#tabSpeed").evaluate((el) => {
    el.value = "75";
    el.dispatchEvent(new Event("input"));
  });
  assert.equal(await page.inputValue("#bpmInput"), "90");
  await page.setViewportSize({ width: 320, height: 740 });
  assert(await page.isVisible("#tabPlayer"));
  assert(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  await page.unroute("**/api/tones");
  await prepare("ilk & son");
  for (const e of score.events) e.notes = e.notes.slice(0, 1);
  await page.setInputFiles("#referenceFile", {
    name: "mono.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(score)),
  });
  await page.waitForFunction(
    () => document.querySelectorAll("#tabTrack b").length === 159,
  );
  await page.selectOption("#passages", "s1");
  assert(await page.isEnabled("#recordBtn"));
  await page.selectOption("#toneChoice", "demo1");
  page.once("dialog", (d) => d.dismiss());
  await page.click("#liveTake");
  await page.waitForFunction(
    () => !document.querySelector("#liveTake").disabled,
  );
  assert.equal(writes.length, 1);
  await page.evaluate(() => {
    const ctx = new AudioContext();
    navigator.mediaDevices.getUserMedia = async () =>
      ctx.createMediaStreamDestination().stream;
  });
  page.once("dialog", (d) => d.accept());
  await page.click("#liveTake");
  await page.waitForFunction(
    () =>
      document.querySelector(".studio-layout").dataset.state === "preparing",
  );
  assert.equal(writes.length, 2);
  await page.click("#recordBtn");
  await page.click("#armLive");
  agt.close();
  agt.closeAllConnections();
  await page.click("#neckPanel summary");
  const fret = "[data-k=frets]";
  assert.equal(await page.inputValue(fret), "22");

  assert.equal(await page.locator(".rg-hit").count(), 138);
  await page.focus(".rg-hit");
  await page.keyboard.press("ArrowRight");
  // Observe the 360 ms pulse in the same key event, even on a busy runner.
  await page.evaluate(() =>
    window.addEventListener(
      "keydown",
      () => {
        const rect = document
          .querySelector(".rg-pulse")
          ?.getBoundingClientRect();
        window.pulseVisible = rect?.width > 0 && rect?.height > 0;
      },
      { once: true },
    ),
  );
  await page.keyboard.press("Enter");
  assert(await page.evaluate(() => window.pulseVisible));
  await page.selectOption(fret, "24");
  assert.equal(await page.locator(".rg-hit").count(), 150);
  assert.equal(await page.inputValue(fret), "24");
  await page.selectOption(fret, "22");
  await page.click("#focusTab");
  assert(await page.isVisible("#tabPlayer.academyFocus"));
  assert(await page.isVisible("#repeatTab"));
  await page.keyboard.press("Escape");
  await page.click("#tabPlayer details:has(#useBand) summary");
  await page.check("#useBand");
  await page.click("#tabPlay");
  await page.click("#tabReset");
  await page.uncheck("#useBand");

  await page.click("details:has(> #remoteDesk) summary");
  await page.evaluate(() => {
    const p = (window.pedal = { state: "connected" });
    Object.defineProperty(navigator, "requestMIDIAccess", {
      value: async () => ({ inputs: new Map([["p", p]]) }),
    });
  });
  await page.click(".remote-midi-btn");
  const repeat = await page.isChecked("#repeatTab");
  await page.check("#remoteDesk input[type=checkbox]");
  await page.evaluate(() =>
    window.pedal.onmidimessage({ data: [176, 67, 127] }),
  );
  assert.match(await page.textContent("#remoteDesk"), /CC 67/);
  await page.evaluate(() =>
    window.pedal.onmidimessage({ data: [176, 42, 127] }),
  );
  assert.match(await page.textContent("#remoteDesk"), /CC 42/);
  assert.equal(await page.isChecked("#repeatTab"), repeat);
  await page.uncheck("#remoteDesk input[type=checkbox]");
  await page.evaluate(() =>
    window.pedal.onmidimessage({ data: [176, 67, 32] }),
  );
  assert.equal(await page.isChecked("#repeatTab"), repeat);
  await page.evaluate(() => {
    for (const v of [127, 127, 0])
      window.pedal.onmidimessage({ data: [176, 67, v] });
  });
  assert.equal(await page.isChecked("#repeatTab"), !repeat);
  await page.click(".remote-midi-btn");
  await page.click("#reviewPanel summary");
  assert(!(await page.isChecked("#saveTakes")));
  await page.check("#saveTakes");
  assert(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  await page.fill("#barB", "4");
  await page.locator("#barB").blur();
  assert.equal(await page.inputValue("#barB"), "8");
  await page.fill("#barB", "5");
  await page.locator("#barB").blur();
  assert.equal(await page.getAttribute("#tabSeek", "min"), String(4 * 3840));
  assert.equal(await page.getAttribute("#tabSeek", "max"), String(5 * 3840));
  await page.check("#repeatTab");
  await page.locator("#tabSeek").evaluate((el) => {
    el.value = +el.max - 100;
    el.dispatchEvent(new Event("input"));
  });
  await page.click("#tabPlay");
  await page.waitForFunction(
    () => +document.querySelector("#tabSeek").value < 5 * 3840 - 100,
  );
  await page.click("#tabReset");
  assert.equal(await page.inputValue("#tabSeek"), String(4 * 3840));
  // Replace microphone samples only. The recorder clock, analysis and UI run normally.
  await page.evaluate(async () => {
    const ctx = new AudioContext();
    navigator.mediaDevices.getUserMedia = async () =>
      ctx.createMediaStreamDestination().stream;
    const { PracticeSession } = await import("/practice-session.js");
    const push = PracticeSession.prototype.push;
    PracticeSession.prototype.push = function (samples, start) {
      const signal = new Float32Array(samples.length);
      for (let i = 0; i < signal.length; i++) {
        const t = start + i / this.sampleRate;
        const phase = t % (60 / this.bpm);
        if (window.cleanTake && t < this.reference.duration && phase < 0.18)
          signal[i] = 0.3 * Math.sin(2 * Math.PI * 329.628 * phase);
      }
      push.call(this, signal, start);
    };
  });
  await page.fill("#bpmInput", "100");
  await page.check("#autoStep");
  await page.click("#recordBtn");
  await page.waitForSelector("#machine .is-rec", { timeout: 9000 });
  assert(
    await page
      .locator(".sp-library input[type=search]")
      .evaluate((el) => !!el.closest("[inert]")),
  );
  assert(await page.locator("#cassetteShelf").evaluate((el) => el.inert));

  await page.waitForSelector("#studioReturn", { timeout: 12000 });
  assert.equal(
    await page.locator("#cassetteShelf").evaluate((el) => el.inert),
    false,
  );
  assert.match(await page.textContent("#studioReturn"), /Zor ölçü · 5/);
  assert.equal(await page.inputValue("#bpmInput"), "100");
  await page.click("#studioReturn");
  assert(await page.isChecked("#repeatTab"));
  await page.evaluate(() => {
    window.cleanTake = true;
  });
  await page.evaluate(() => {
    window.Audio = class extends Audio {
      constructor(src) {
        super(src);
        if (src?.startsWith("blob:"))
          this.addEventListener("playing", () => (window.ghostPlayed = true), {
            once: true,
          });
      }
    };
  });
  await page.check("#ghostDesk input[type=checkbox]");
  await page.click("#recordBtn");
  await page.waitForSelector(".ghost-delta:not(:empty)", { timeout: 9000 });
  await page.waitForFunction(() => window.ghostPlayed);
  assert.equal(await page.textContent(".ghost-msg"), "");
  await page.uncheck("#ghostDesk input[type=checkbox]");
  assert.equal(await page.textContent(".ghost-delta"), "");
  await page.waitForSelector("#studioReturn", { timeout: 12000 });
  assert.equal(await page.inputValue("#bpmInput"), "105");
  assert.match(await page.textContent("#mastery"), /100\/100/);
  assert.equal(await page.locator("#barHeat .good").count(), 1);
  assert.match(await page.textContent("#mentor"), /Önceki öneri 90 BPM/);
  await page.click('.page-navigation a[href="#calisma"]');
  await page.click("#saveTab");
  await page.check("#adaptiveMode");
  await page.check("#smartLoop");
  await page.evaluate(() => {
    window.cleanTake = false;
  });
  await page.click("#takeTab");
  await page.waitForSelector("#studioReturn", { timeout: 12000 });
  assert.equal(await page.inputValue("#bpmInput"), "100");
  assert.match(await page.textContent("#tcSong"), /Eksik/);
  assert.equal(await page.locator("#barHeat .bad").count(), 1);
  assert.match(await page.textContent("#tabPlay"), /Duraklat/);
  await page.click('.page-navigation a[href="#calisma"]');
  await page.click("#tabReset");
  await page.reload();
  await page.click("#cassetteShelf button:first-child");
  await page.waitForSelector("#tabPlayer");
  assert.equal(await page.inputValue("#barA"), "5");
  assert.equal(await page.inputValue("#barB"), "5");
  assert.match(await page.textContent("#mastery"), /0\/100/);
  await page.click('.page-navigation a[href="#tape"]');
  for (const m of [15, 60, 30]) {
    await page.click("#tcSongPlan [data-minutes='" + m + "']");
    assert.equal(await page.inputValue("#tcMinutes"), String(m));
  }
  assert.equal(await page.inputValue("#tcMinutes"), "30");
  assert.equal(await page.inputValue("#tcGoal"), "picking");
  await page.click('.page-navigation a[href="#calisma"]');
  await page.click("#reviewPanel summary");
  await page.waitForSelector(".ac-col.err");
  assert.equal(await page.locator(".ac-item").count(), 3);
  assert.equal(
    await page.evaluate(async () => {
      const { wav, listTakes } = await import("/academy-store.js");
      const takes = await listTakes();
      return (await wav(takes[0].blob)).slice(0, 4).text();
    }),
    "RIFF",
  );

  assert.equal(await page.locator(".pc-day").count(), 7);
  const measureFilter = page.locator('select[aria-label="Ölçü filtresi"]');
  await measureFilter.selectOption("5");
  assert((await page.locator(".pi-map button").count()) > 0);
  assert.equal(
    await page.getAttribute(
      '.pi-bars button[data-measure="5"]',
      "aria-pressed",
    ),
    "true",
  );
  await measureFilter.selectOption("");
  await page.locator(".pi-bars button").first().click();
  await page.locator(".pi-map button").first().click();
  await page.waitForSelector(".ac-rev.play");
  await page.waitForFunction(() => !document.querySelector(".ac-rev.play"));
  await page.click(".ac-col.err");
  await page.click(".ac-ctl button:has-text('0.5x')");
  await page.click(".ac-ctl button:nth-child(2)");
  await page.click(".ac-ctl button:first-child");
  await page.waitForSelector(".ac-rev.play");
  await page.waitForFunction(
    () => Number(document.querySelector(".ac-seek").value) > 0.1,
  );
  await page.click(".ac-ctl button:first-child");
  await page.click("#smartLesson");
  await page.waitForSelector("#exitLesson");
  assert(await page.isDisabled("#saveTab"));
  await page.click("#exitLesson");
  assert.equal(await page.inputValue("#barA"), "5");
  assert.equal(await page.inputValue("#bpmInput"), "100");
  await page.click("#reviewDesk .ac-row button:first-child");
  await page.click("#exitLesson");
  assert.equal(await page.inputValue("#barB"), "5");
  await page.click("summary:has-text('Backing Track Studio')");
  await page.check("#useBand");
  await page.fill("#barA", "1");
  await page.locator("#barA").blur();
  await page.getByLabel("Sayım", { exact: true }).uncheck();
  await page.evaluate(async () => {
    const { listTakes, wav } = await import("/academy-store.js");
    const file = new File(
      [await wav((await listTakes())[0].blob)],
      "take.wav",
      { type: "audio/wav" },
    );
    const dt = new DataTransfer();
    dt.items.add(file);
    const input = document.querySelector("#bandDesk input[type=file]");
    input.files = dt.files;
    input.dispatchEvent(new Event("change"));
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () {
      window.track = this;
      return play.call(this);
    };
  });
  await page.click("#tabReset");
  await page.click("#tabPlay");
  await page.waitForFunction(() => window.track?.currentTime > 0.05, null, {
    timeout: 5000,
  });
  await page.click("#tabReset");
  assert(await page.evaluate(() => window.track.paused));
  await page.uncheck("#useBand");
  await page.evaluate(() => {
    const ctx = new AudioContext();
    navigator.mediaDevices.getUserMedia = async () =>
      ctx.createMediaStreamDestination().stream;
    const start = MediaRecorder.prototype.start;
    MediaRecorder.prototype.start = function (...args) {
      window.rec = this;
      return start.apply(this, args);
    };
  });
  await page.click("#recordBtn");
  await page.waitForFunction(
    () =>
      document.querySelector("#reviewStatus").textContent.includes("Ara kayıt"),
    null,
    { timeout: 12000 },
  );
  await page.evaluate(() => window.rec.dispatchEvent(new Event("error")));
  assert(await page.isEnabled("#saveTakes"));
  await page.reload();
  await page.click("#cassetteShelf button:first-child");
  await page.click("#reviewPanel summary");
  await page.waitForSelector(".ac-item:has-text('Kurtarılan')", {
    timeout: 5000,
  });
  await page.click("#forgetTab");
  await page.reload();
  await prepare(song);
  assert(await page.isHidden("#tabPlayer"));
  assert.deepEqual(errors, []);
  assert.equal(launches, 0);
  console.log(
    "Song, tone selection, new tone, chord TAB, tempo, storage, 320px and offline passed.",
  );
} finally {
  live.close();
  await browser?.close();
  server?.close();
  agt.close();
  await unlink(presetsPath);
  await rmdir(folder);
}
