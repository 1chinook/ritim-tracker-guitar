import { existsSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
export async function loadPlaywright() {
  try {
    return await import("playwright");
  } catch {
    const fallback = path.join(
      os.homedir(),
      ".cache",
      "codex-runtimes",
      "codex-primary-runtime",
      "dependencies",
      "node",
      "node_modules",
      "playwright",
      "index.mjs",
    );
    if (existsSync(fallback)) {
      return await import(pathToFileURL(fallback).href);
    }
    throw new Error(
      "Playwright bulunamadi. 'npm i -D playwright' veya Codex runtime Playwright gerekli.",
    );
  }
}
export async function launchBrowser(chromium) {
  try {
    return await chromium.launch({ headless: true, channel: "chrome" });
  } catch {
    return await chromium.launch({ headless: true });
  }
}
