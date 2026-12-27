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
  await page.selectOption("#practiceMode", "warmup");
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
  await page.selectOption("#languageSelect", "en");
  assert.equal((await page.textContent("#expandBoard")).trim(), "Full screen");
  await page.selectOption("#languageSelect", "tr");
  assert.equal((await page.textContent("#expandBoard")).trim(), "Tam ekran");
  await page.reload();
  assert.equal(await page.textContent("#trend"), "92");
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
  await page.click("#sourceKey");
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
  await page.click("#recordBtn");
  await page.waitForFunction(() =>
    document.querySelector("#pitchTrust").textContent.includes("%"),
  );
  assert.ok(await page.isDisabled("#tcQuestion"));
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
  await page.selectOption("#tcGoal", "picking");
  await page.click("[data-action=plan]");
  await page.waitForSelector("#tcQuestion:enabled");
  assert.equal(await page.textContent("#tcAnswer"), "<b>Test</b>");
  assert.equal(await page.locator("#tcAnswer b").count(), 0);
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

  if (!ok) process.exitCode = 1;
} finally {
  if (browser) await browser.close();
  await new Promise((resolve) => server.close(resolve));
}
