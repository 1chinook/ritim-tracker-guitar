import http from "node:http";
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const publicDirectory = fileURLToPath(new URL("../dist/", import.meta.url));
const contentTypes = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mp3": "audio/mpeg",
  ".mjs": "text/javascript; charset=utf-8",
};
const widths = [320, 390, 768, 1024, 1280, 1440];

async function loadPlaywright() {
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

async function launchBrowser(chromium) {
  try {
    return await chromium.launch({ headless: true, channel: "chrome" });
  } catch {
    return await chromium.launch({ headless: true });
  }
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
  await page.selectOption("#languageSelect", "tr");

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
