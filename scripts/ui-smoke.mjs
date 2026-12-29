import http from "node:http";
import assert from "node:assert/strict";
import { loadPlaywright, launchBrowser } from "./browser.mjs";
import { readFile } from "node:fs/promises";

import path from "node:path";
import { fileURLToPath } from "node:url";

const publicDirectory = fileURLToPath(new URL("../dist/", import.meta.url));
const contentTypes = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mp3": "audio/mpeg",
  ".mjs": "text/javascript; charset=utf-8",
};
const widths = [320, 390, 768, 1024, 1280, 1440];

function startStaticServer() {
  const server = http.createServer(async (request, response) => {
    try {
      const pathname = decodeURIComponent(
        new URL(request.url, "http://127.0.0.1").pathname,
      );
      if (pathname === "/favicon.ico") {
        response.writeHead(204).end();
        return;
      }
      const filename = path.resolve(
        publicDirectory,
        `.${pathname === "/" ? "/index.html" : pathname}`,
      );
      const relative = path.relative(publicDirectory, filename);
      if (relative.startsWith("..") || path.isAbsolute(relative)) {
        response.writeHead(403).end("Forbidden");
        return;
      }
      const content = await readFile(filename);
      response.writeHead(200, {
        "Content-Type":
          contentTypes[path.extname(filename)] || "application/octet-stream",
      });
      response.end(content);
    } catch {
      response.writeHead(404).end("Not found");
    }
  });

  return new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      resolve({ server, url: `http://127.0.0.1:${address.port}` });
    });
  });
}

const { server, url } = await startStaticServer();
let browser;
try {
  const { chromium } = await loadPlaywright();
  browser = await launchBrowser(chromium);
  const page = await browser.newPage();

  const errors = [];
  page.on("pageerror", (error) => errors.push(`pageerror: ${error.message}`));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(`console: ${message.text()}`);
  });

  const calls = [];
  await page.route("**/api/coach", (route) => {
    const data = route.request().postDataJSON();
    calls.push(data);
    return route.fulfill({
      json:
        data.action === "chat"
          ? { error: "quota" }
          : { answer: "<b>Test</b>", ids: ["fingers", "picking", "strings"] },
    });
  });
  await page.goto(url, { waitUntil: "networkidle" });

  // Fixed layers on the textured background repaint the viewport on every scroll.
  assert.ok(
    !(
      await page.evaluate(
        () => getComputedStyle(document.body).backgroundAttachment,
      )
    ).includes("fixed"),
    "Studio background must scroll with the page",
  );
  await page.setViewportSize({ width: 320, height: 790 });
  await page.click("#studioOpen");
  const tab = async (i, selector) => {
    await page.locator("#sx>.sx-row:nth-child(2) button").nth(i).click();
    await page.waitForSelector("#sx .sx " + selector, { timeout: 3000 });
    assert.ok(
      await page.$eval("#sx", (el) => el.scrollWidth <= el.clientWidth + 1),
      "panel " + i,
    );
  };
  await tab(2, "form");
  await page.locator("#sx [role=radio]").last().click({ timeout: 3000 });
  assert.equal(
    await page.evaluate(
      async () => (await import("/rig.js")).activeRig().pickup,
    ),
    5,
  );
  await tab(4, "input");
  assert.deepEqual(
    await page.evaluate(async () => {
      const { pack, unpack, restore } = await import("/backup.js");
      const { listTakes, deleteTake } = await import("/academy-store.js");
      const date = Date.now();
      const row = {
        target: 100,
        tempo: 112,
        date,
        count: 80,
        score: 80,
        duration: 60,
      };
      const data = await unpack(
        pack(
          [row, { ...row, date: date - 1000 }],
          [
            {
              id: "test",
              title: "Test",
              at: date,
              bpm: 100,
              duration: 1,
              rows: [],
              blob: new Blob(["abc"], { type: "audio/webm;codecs=opus" }),
            },
          ],
        ),
      );
      await restore(data);
      await restore(data);
      const result = [
        (await listTakes()).length,
        JSON.parse(localStorage.getItem("ritim-sessions-v1")).length,
      ];
      await deleteTake("test");
      return result;
    }),
    [1, 2],
  );
  await tab(5, "button");
  await tab(1, "meter");
  await page.evaluate(() => {
    navigator.mediaDevices.getUserMedia = async () => {
      throw new DOMException("Denied", "NotAllowedError");
    };
  });
  const live = page.locator("#sx .sx button").nth(1);
  await live.click();
  await page.waitForFunction(
    () => document.querySelector("#sx output")?.textContent === "Hata",
    null,
    { timeout: 2500 },
  );
  await page.evaluate(() => {
    navigator.mediaDevices.getUserMedia = async () => {
      const c = (window.fakeCtx = new AudioContext()),
        dest = c.createMediaStreamDestination(),
        osc = c.createOscillator();
      dest.channelCount = 1;
      osc.connect(dest);
      osc.start();
      window.fakeTrack = dest.stream.getTracks()[0];
      window.fakeTrack.getSettings = () => ({ channelCount: 1 });
      return dest.stream;
    };
  });
  await live.click();
  await page.waitForFunction(
    () => document.querySelector("#sx meter")?.value > 0,
    null,
    { timeout: 3000 },
  );
  const levels = await page
    .locator("#sx meter")
    .evaluateAll((ms) => ms.map((m) => m.value));
  assert.ok(
    levels[0] > 0.95 && levels[1] === 0 && levels[2] > 0.95,
    JSON.stringify(levels),
  );
  await live.click();
  const download = page.waitForEvent("download");
  await page.locator("#sx .sx button").nth(2).click();
  const report = JSON.parse(
    await readFile(await (await download).path(), "utf8"),
  );
  assert.ok(report.live.durationMs > 0 && report.live.channels.mix.peakDb > -1);
  assert.equal(await page.evaluate(() => window.fakeTrack.readyState), "ended");
  await page.evaluate(() => window.fakeCtx.close());
  await live.click();
  await page.waitForFunction(() => window.fakeTrack.readyState === "live");
  await tab(3, "meter");
  assert.equal(await page.evaluate(() => window.fakeTrack.readyState), "ended");
  await page.evaluate(() => window.fakeCtx.close());
  await page.locator("#sx .sx button").last().click();
  assert.equal(await page.inputValue("#tcBpm"), "92");
  assert.equal(await page.getAttribute("body", "data-view"), "tape");
  assert.equal(calls.length, 0);
  await page.evaluate(() => localStorage.clear());
  await page.goto(url + "?smoke=reset", { waitUntil: "networkidle" });
  console.log("Studio panels passed", errors);
  const overflows = [];
  for (const width of widths) {
    await page.setViewportSize({ width, height: 900 });
    const metrics = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    }));
    if (metrics.scrollWidth > metrics.innerWidth) {
      overflows.push({ width, ...metrics });
    }
  }

  const initialState = await page.evaluate(() => ({
    hasCassette: Boolean(document.querySelector(".cassette")),
    reportLinkHidden: Boolean(document.querySelector("#reportLink")?.hidden),
    planLinkHidden: Boolean(document.querySelector("#planLink")?.hidden),
  }));

  await page.selectOption("#themeToggle", "dark");
  const darkTheme = await page.evaluate(
    () => document.documentElement.dataset.theme || "",
  );
  await page.selectOption("#themeToggle", "light");

  await page.selectOption("#languageSelect", "en");
  const enLang = await page.evaluate(() => document.documentElement.lang);
  assert.equal(await page.textContent("[data-action=review]"), "Last session");
  assert.equal(await page.textContent("#historyTitle"), "Session history");
  await page.selectOption("#languageSelect", "tr");
  page.setDefaultTimeout(5000);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.click("[data-mode=warmup]");
  await page.click("#settingsToggle");
  assert.equal(await page.isVisible("#settingsBody"), false);
  await page.click("#neck summary");
  await page.waitForSelector("#frets .aim");
  assert.equal(await page.textContent("#frets .aim"), "A2");
  await page.focus("#frets button");
  await page.keyboard.press("ArrowRight");
  assert.equal(await page.locator('#frets [aria-pressed="true"]').count(), 1);
  assert.match(await page.textContent("#selectedFret"), /F4/);
  await page.click("#expandBoard");
  await page.waitForSelector("#calisma.expanded");
  assert.ok(await page.isVisible("#recordBtn"));
  await page.click("#expandBoard");
  await page.waitForSelector("#calisma:not(.expanded)");
  await page.evaluate(() => {
    document.querySelector("#calisma").requestFullscreen = () =>
      Promise.reject(new Error("unsupported"));
    localStorage.setItem(
      "ritim-sessions-v1",
      JSON.stringify([
        {
          date: Date.now(),
          target: 80,
          score: 92,
          tempo: 83,
          count: 6,
          duration: 5,
        },
      ]),
    );
  });
  await page.click("#expandBoard");
  await page.keyboard.press("Escape");
  await page.waitForSelector("#calisma:not(.expanded)");
  await page.click("#expandBoard");
  await page.evaluate(() => {
    document.querySelector("#focusTab").click();
    location.hash = "history";
  });
  await page.waitForSelector('body[data-view="history"]');
  assert.equal(await page.locator(".topbar").evaluate((el) => el.inert), false);
  assert.notEqual(
    await page.evaluate(() => getComputedStyle(document.body).overflowY),
    "hidden",
  );
  await page.click('.page-navigation a[href="#calisma"]');
  await page.route("**/polar.glb", (route) =>
    route.fulfill({ body: "invalid model" }),
  );
  await page.click("#msc11");
  await page.waitForFunction(() =>
    document
      .querySelector("#mscViewer output")
      ?.textContent.includes("Blender"),
  );
  assert.ok(await page.isVisible("#mscViewer img"));
  assert.ok(
    await page
      .locator("#mscViewer output")
      .evaluate((el) => el.clientHeight < 120),
  );
  await page.keyboard.press("Escape");
  await page.waitForSelector("#mscViewer", { state: "detached" });
  await page.selectOption("#languageSelect", "en");
  assert.equal((await page.textContent("#expandBoard")).trim(), "Full screen");
  await page.selectOption("#languageSelect", "tr");
  assert.equal((await page.textContent("#expandBoard")).trim(), "Tam ekran");
  await page.reload();
  assert.equal(await page.textContent("#trend"), "92");
  const view = async (id) => {
    await page.click('.page-navigation a[href="#' + id + '"]');
    await page.waitForSelector('body[data-view="' + id + '"]');
  };
  await view("history");
  assert.ok(await page.isHidden(".studio-layout"));
  await page.selectOption("#trendMetric", "tempo");
  assert.equal(await page.textContent("#trend"), "83");
  await page.click("#history summary");
  page.once("dialog", (dialog) => dialog.accept());
  await page.click("#clearSessions");
  assert.equal(await page.isVisible("#historyData"), false);
  assert.equal(
    await page.evaluate(() => localStorage.getItem("ritim-sessions-v1")),
    null,
  );

  // Keep the probe inside Web Audio and feed a known 96 ms echo to the input.
  await page.setViewportSize({ width: 320, height: 850 });
  await view("calisma");
  await page.click(".finish summary");
  for (const f of ["black", "wood", "silver", "classic"]) {
    await page.selectOption("#finish", f);
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
  }
  await page.click("[data-mode=warmup]");
  assert.equal(await page.inputValue("#practiceMode"), "warmup");
  await page.click("[data-mode=free]");
  await page.uncheck("#countIn");
  await page.evaluate(() => {
    const Native = AudioContext;
    const streamContext = new Native();
    navigator.mediaDevices.getUserMedia = async () =>
      streamContext.createMediaStreamDestination().stream;
    window.AudioContext = class extends Native {
      createMediaStreamSource() {
        const bus = (this.bus = this.createGain());
        const osc = this.createOscillator(),
          gain = this.createGain();
        osc.frequency.value = 110;
        // A2 with a second harmonic five times stronger than the fundamental.
        if (window.strong)
          osc.setPeriodicWave(
            this.createPeriodicWave(
              new Float32Array(4),
              new Float32Array([0, 0.2, 1, 0.06]),
            ),
          );
        gain.gain.value = window.strong ? 0.16 : 0.002;
        osc.connect(gain).connect(bus);
        osc.start();
        return bus;
      }
      createBufferSource() {
        const src = super.createBufferSource();
        const delay = this.createDelay();
        delay.delayTime.value = 0.096;
        delay.connect(this.bus);
        const connect = src.connect.bind(src);
        src.connect = () => connect(delay);
        return src;
      }
    };
  });
  await view("tools");
  assert.ok(await page.isVisible("#sourceSettings"));
  assert.ok(await page.isHidden(".studio-layout"));
  await page.goBack();
  await page.waitForSelector("body[data-view=calisma]");
  await page.goForward();
  await page.waitForSelector("#sourceSettings");
  assert.ok(await page.isDisabled("#verifyStrings"));
  await page.click("#noiseCheck");
  await page.click("#inputTest");
  assert.match(await page.textContent("#checkStatus"), /iptal/);
  await page.click("#noiseCheck");
  await page.waitForSelector("#noiseCheck:enabled");
  assert.match(await page.textContent("#checkSummary"), /dBFS/);
  await page.click("#delayCheck");
  await page.waitForSelector("#delayCheck:enabled");
  assert.match(await page.textContent("#checkSummary"), /96 ms/);
  const initialChannel = await page.inputValue("#inputChannel");
  await page.selectOption("#inputChannel", "right");
  assert.equal(await page.inputValue("#manualDelay"), "");
  await page.fill("#manualDelay", "42");
  await page.locator("#manualDelay").blur();
  await page.selectOption("#inputChannel", initialChannel);
  assert.equal(await page.inputValue("#manualDelay"), "96");
  await page.evaluate(() => (window.strong = true));
  await page.click("#tunerToggle");
  await page.waitForSelector('#tunerMeter[data-tuning="in-tune"]');
  assert.equal(await page.textContent("#tunerNote"), "A2");
  await page.click("#tunerToggle");
  await page.click("#sourceKey");
  await view("calisma");
  await page.click("#recordBtn");
  await page.waitForFunction(() =>
    document.querySelector("#pitchTrust").textContent.includes("%"),
  );
  assert.ok(await page.isDisabled("#tcQuestion"));
  await page.click('.page-navigation a[href="#history"]');
  assert.ok(await page.isVisible("#recordBtn"));
  assert.equal(await page.getAttribute("body", "data-view"), "calisma");
  await page.waitForTimeout(650);
  await page.click("#recordBtn");
  await page.waitForSelector("#waveSeek:enabled");
  await page.locator("#waveSeek").focus();
  await page.keyboard.press("ArrowRight");
  assert.ok(Number(await page.inputValue("#waveSeek")) > 0);
  await page.waitForFunction(
    () => document.querySelector("#reportPlayback audio").currentTime > 0,
  );
  assert.equal(calls.length, 0);
  await view("tape");
  await page.selectOption("#tcGoal", "picking");
  await page.click("[data-action=plan]");
  await page.waitForSelector("#tcQuestion:enabled");
  await view("rapor");
  assert.match(await page.textContent("#takeNotice"), /Geçici kayıt/);
  await page.click("#inspectLast");
  await page.waitForSelector("#reviewPanel[open]");
  await view("rapor");
  await page.click("#checkLast");
  await page.waitForSelector("#strings[open] > summary:focus");
  await page.click("#verifyStrings");
  assert.equal(await page.locator(".string-cell").count(), 6);
  await page.click("#startStrings");
  await page.waitForSelector("#recordBtn:focus");
  assert.equal(await page.inputValue("#practiceMode"), "free");
  assert.equal(await page.textContent("#tcAnswer"), "<b>Test</b>");
  assert.equal(await page.locator("#tcAnswer b").count(), 0);
  await view("tape");
  await page.locator("#tcList input").first().check();
  await page.reload({ waitUntil: "networkidle" });
  assert.ok(await page.locator("#tcList input").first().isChecked());
  await page.click("[data-action=plan]");
  assert.match(await page.textContent("#tcSource"), /BELLEK/);
  assert.equal(calls.length, 1);
  await page.fill("#tcQuestion", "Pena?");
  await page.click("[data-action=chat]");
  await page.waitForSelector("#tcQuestion:enabled");
  assert.match(await page.textContent("#tcSource"), /kota/);
  assert.equal(calls.length, 2);
  await page.locator(".tc-start").first().click();
  assert.ok(await page.isVisible("#tcTimer"));
  assert.match(await page.textContent("#tcTime"), /\d+:\d\d/);
  await page.click("#tcStop");
  assert.ok(await page.isHidden("#tcTimer"));

  // Exercise decoding and the existing detector with isolated standard tuning tones.
  await view("tools");
  await page.click("#fileKey");
  const rate = 44100;
  const wav = Buffer.alloc(44 + 6 * rate * 2);
  wav.write("RIFF");
  wav.writeUInt32LE(wav.length - 8, 4);
  wav.write("WAVEfmt ", 8);
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20);
  wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(rate, 24);
  wav.writeUInt32LE(rate * 2, 28);
  wav.writeUInt16LE(2, 32);
  wav.writeUInt16LE(16, 34);
  wav.write("data", 36);
  wav.writeUInt32LE(wav.length - 44, 40);
  for (const [i, midi] of [40, 45, 50, 55, 59, 64].entries()) {
    const hz = 440 * 2 ** ((midi - 69) / 12);
    for (let j = 0; j < rate * 0.6; j++) {
      const t = j / rate;
      wav.writeInt16LE(
        Math.round(22000 * Math.sin(2 * Math.PI * hz * t) * Math.exp(-4 * t)),
        44 + 2 * (rate * i + 8820 + j),
      );
    }
  }
  await page.setInputFiles("#fileInput", {
    name: "strings.wav",
    mimeType: "audio/wav",
    buffer: wav,
  });
  await page.click("#analyzeBtn");
  await page.waitForSelector("#checkLast:enabled");
  assert.ok(await page.isHidden("#inspectLast"));
  await page.click("#checkLast");
  await page.click("#verifyStrings");
  assert.match(await page.textContent(".string-check-status"), /Dosya · 6\/6 /);
  const ok =
    errors.length === 0 &&
    overflows.length === 0 &&
    initialState.hasCassette &&
    initialState.reportLinkHidden &&
    initialState.planLinkHidden &&
    darkTheme === "dark" &&
    enLang === "en";

  console.log(
    JSON.stringify({
      ok,
      widthsChecked: widths.length,
      overflows,
      initialState,
      darkTheme,
      enLang,
      errors,
    }),
  );

  await page.evaluate(() => localStorage.clear());
  await page.goto(url + "?smoke=smart", { waitUntil: "networkidle" });
  page.setDefaultTimeout(12000);
  for (const tab of ["neck", "beat", "lab", "path"]) {
    await page.click("#smartStrip [data-sx=" + tab + "]");
    const pane = page.locator("#sx .sx");
    await pane.locator("button").first().waitFor();
    await page.setViewportSize({ width: 320, height: 720 });
    assert(
      await page
        .locator("#sx")
        .evaluate((n) => n.scrollWidth <= n.clientWidth + 1),
    );
    await page.setViewportSize({ width: 1280, height: 800 });
    if (tab === "neck") {
      assert.equal(await pane.locator("[data-f]").count(), 138);
      await pane.locator("button").nth(2).click();
      const [, name, string] = (await pane.innerText()).match(
        /Bul: ([A-G]#?) . Tel (\d)/,
      );
      const s = +string - 1,
        f =
          ("C C# D D# E F F# G G# A A# B".split(" ").indexOf(name) -
            [4, 11, 7, 2, 9, 4][s] +
            12) %
          12;
      await pane.locator('[data-s="' + s + '"][data-f="' + f + '"]').click();
      await page.waitForFunction(
        () =>
          JSON.parse(localStorage.getItem("ritim.smart.activity.v1"))?.at(-1)
            ?.notes === 1,
      );
    }
    if (tab === "beat") {
      await pane.getByText("Shuffle · 67%").click();
      assert.equal(await pane.locator("select").first().inputValue(), "2");
      await pane.locator("button").first().click();
      await page.waitForFunction(
        () =>
          JSON.parse(localStorage.getItem("ritim.smart.activity.v1"))?.at(-1)
            ?.rhythm >= 1,
      );
    }
    if (tab === "lab") {
      await pane.locator("button").first().click();
      await page.waitForFunction(() =>
        document.querySelector("#sx pre")?.textContent.includes("medianHz"),
      );
      const r = JSON.parse(await pane.locator("pre").textContent());
      assert.equal(r.comparison.baseline.version, "0.9.2");
      assert.equal(r.comparison.previous, null);
      assert(
        Math.abs(r.pitch.medianHz - 110) < 1 &&
          Math.abs(r.rhythm.estimatedBpm - 100) < 1,
      );
      await pane.locator("select").first().selectOption("file");
      await pane.locator("button").first().click();
      assert.equal(await pane.locator("pre").textContent(), "");
      assert(await pane.locator("button").nth(3).isDisabled());
      // One silent second. No valid pitch or rhythm, and no private filename in JSON.
      const wave = Buffer.alloc(44 + 16000);
      wave.write("RIFF");
      wave.writeUInt32LE(wave.length - 8, 4);
      wave.write("WAVEfmt ", 8);
      wave.writeUInt32LE(16, 16);
      wave.writeUInt16LE(1, 20);
      wave.writeUInt16LE(1, 22);
      wave.writeUInt32LE(8000, 24);
      wave.writeUInt32LE(16000, 28);
      wave.writeUInt16LE(2, 32);
      wave.writeUInt16LE(16, 34);
      wave.write("data", 36);
      wave.writeUInt32LE(16000, 40);
      await pane.locator("input[type=file]").setInputFiles({
        name: "private-test.wav",
        mimeType: "audio/wav",
        buffer: wave,
      });
      await pane.locator("button").first().click();
      await page.waitForFunction(() =>
        document
          .querySelector("#sx pre")
          ?.textContent.includes('"mode": "file"'),
      );
      const report = await pane.locator("pre").textContent();
      assert(!report.includes("private-test"));
      assert.equal(JSON.parse(report).pitch.medianHz, null);
      assert.equal(JSON.parse(report).rhythm.estimatedBpm, null);
      assert.equal(JSON.parse(report).comparison.baseline, null);
    }
    if (tab === "path") {
      await pane.locator("select").nth(1).selectOption("scales");
      await pane.locator("select").nth(2).selectOption("20");
      await pane.locator("button").first().click();
      assert.equal(await page.inputValue("#tcMinutes"), "20");
      assert.equal(await page.inputValue("#tcGoal"), "scales");
    } else await page.keyboard.press("Escape");
  }
  assert.deepEqual(errors, []);
  console.log("smart OK");
  if (!ok) process.exitCode = 1;
} finally {
  if (browser) await browser.close();
  await new Promise((resolve) => server.close(resolve));
}
