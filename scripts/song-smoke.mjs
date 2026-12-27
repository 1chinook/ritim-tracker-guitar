import assert from "node:assert/strict";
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
await writeFile(
  presetsPath,
  JSON.stringify(
    ["Giriş", "Solo"].map((part, i) => ({
      id: "demo" + i,
      song,
      part,
      secret: "private",
    })),
  ),
);
let launches = 0;
const agt = createAppServer({
  presetsPath,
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
  async function prepare(name) {
    await page.fill("#songSearch", name);
    await Promise.all([
      page.waitForResponse(url + "/api/tones"),
      page.click("#prepareSong"),
    ]);
  }
  await prepare(song);
  await page.selectOption("#toneChoice", "demo1");
  const [other] = await Promise.all([
    page.waitForEvent("popup"),
    page.click("#toneOpen"),
  ]);
  other.setDefaultTimeout(15000);
  await other.waitForSelector("#recall:enabled", { state: "attached" });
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
  await page.fill("#bpmInput", "60");
  await page.click("#saveTab");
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
  await fresh.click('[data-open-drawer="drawerReference"]', { timeout: 15000 });
  await fresh.waitForSelector("p:has-text('Ritim İzi · Yeni şarkı')", {
    timeout: 4000,
  });
  assert.equal(await fresh.inputValue("#tones"), "");
  assert(await fresh.isDisabled("#recall"));
  await fresh.close();
  agt.close();
  agt.closeAllConnections();
  await page.reload();
  await prepare("ilk & son");
  await page.waitForSelector("#songStatus:has-text('BASLAT')");
  assert.equal(await page.inputValue("#bpmInput"), "60");
  await page.setViewportSize({ width: 320, height: 740 });
  assert(await page.isVisible("#tabPlayer"));
  assert(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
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
  await browser?.close();
  server?.close();
  agt.close();
  await unlink(presetsPath);
  await rmdir(folder);
}
