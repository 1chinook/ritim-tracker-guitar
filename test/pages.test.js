import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";

const read = (filename) =>
  readFileSync(new URL(`../dist/${filename}`, import.meta.url), "utf8");

test("Ana sayfa çalışma seansını, raporu ve planı sunar", () => {
  const home = read("index.html");
  assert.match(home, /<select id="themeToggle"/);
  assert.match(home, /<select id="languageSelect"/);
  for (const id of [
    "liveNote",
    "referenceFile",
    "recordBtn",
    "report",
    "weeklyPlan",
  ])
    assert.ok(home.includes(`id="${id}"`), id);
  assert.ok(!home.includes("editor.html"));
  assert.ok(!existsSync(new URL("../dist/editor.html", import.meta.url)));
  assert.ok(!existsSync(new URL("../dist/tab-editor.js", import.meta.url)));
});

test("Her sayfanın yerel stil ve giriş dosyaları bulunur", () => {
  for (const match of read("index.html").matchAll(
    /(?:src|href)="([^"#]+\.(?:css|js|html))"/g,
  )) {
    assert.ok(
      existsSync(new URL(`../dist/${match[1]}`, import.meta.url)),
      match[1],
    );
  }
});

test("Ana uygulama diğer sayfanın DOM elemanlarına bağımlı değildir", () => {
  const home = read("index.html");
  const script = read("app.js");
  for (const match of script.matchAll(/find\("([\w-]+)"\)/g)) {
    assert.ok(home.includes(`id="${match[1]}"`), match[1]);
  }
  assert.ok(!script.includes("demoBtn"));
  assert.ok(!script.includes("initializeTabEditor"));
});
