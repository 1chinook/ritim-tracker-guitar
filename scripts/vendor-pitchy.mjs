import { readFile, mkdir, writeFile } from "node:fs/promises";

const output = new URL("../dist/vendor/pitchy/", import.meta.url);
const read = (path) =>
  readFile(new URL("../node_modules/" + path, import.meta.url), "utf8");
for (const [name, version] of [
  ["pitchy", "4.1.0"],
  ["fft.js", "4.0.4"],
]) {
  if (JSON.parse(await read(name + "/package.json")).version !== version)
    throw new Error("Unexpected version: " + name);
}
const pitchy = await read("pitchy/index.js");
const fft = await read("fft.js/lib/fft.js");
const license = (await read("fft.js/README.md")).split("#### LICENSE")[1];
if (
  !license ||
  !pitchy.includes('from "fft.js"') ||
  !fft.includes("module.exports = FFT;")
)
  throw new Error("Review upstream module format and license");
await mkdir(output, { recursive: true });
// Browser ESM entry points, no bundler or runtime network access.
for (const [name, body] of Object.entries({
  "index.js": pitchy.replace('from "fft.js"', 'from "./fft.js"'),
  "fft.js": fft.replace("module.exports = FFT;", "export default FFT;"),
  "LICENSE.txt":
    "Pitchy 4.1.0\n" +
    (await read("pitchy/LICENSE")) +
    "\nfft.js 4.0.4\n" +
    license,
}))
  await writeFile(new URL(name, output), body);
