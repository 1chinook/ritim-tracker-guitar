import { stage } from "./stage.mjs";
const clean = (value) =>
  typeof value === "string" &&
  value.trim() &&
  value.length <= 256 &&
  !/[\x00-\x1f]/.test(value);
export async function toneLibrary(req, res) {
  function send(status, data) {
    res.writeHead(status, {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    });
    res.end(JSON.stringify(data));
  }
  const host = req.headers.host;
  if (
    req.method !== (req.url === "/api/stage" ? "POST" : "GET") ||
    !["127.0.0.1", "localhost"].some(
      (name) => host === name + ":" + req.socket.localPort,
    ) ||
    req.headers["x-ritim-izi"] !== "tones"
  )
    return send(403, { error: "origin" });
  const port = Number(process.env.TONE_PORT || 4176);
  if (
    !Number.isInteger(port) ||
    port < 1 ||
    port > 65535 ||
    port === req.socket.localPort
  )
    return send(503, { error: "port" });
  const origin = "http://127.0.0.1:" + port;
  async function readPresets() {
    const response = await fetch(origin + "/api/presets", {
      redirect: "error",
      signal: AbortSignal.timeout(3000),
    });
    if (!response.ok) throw Error();
    const chunks = [];
    let size = 0;
    for await (const chunk of response.body) {
      size += chunk.length;
      if (size > 8388608) throw Error();
      chunks.push(chunk);
    }
    const list = JSON.parse(Buffer.concat(chunks).toString());
    if (!Array.isArray(list)) throw Error();
    return list.filter((p) => clean(p?.id) && clean(p.song) && clean(p.part));
  }
  try {
    if (req.url === "/api/stage") {
      if (req.headers.origin !== "http://" + host)
        return send(403, { error: "origin" });
      return send(200, await stage(req, origin, readPresets));
    }
    const list = await readPresets();
    const previews = Object.fromEntries(
      list.map((p) => [
        p.id,
        [p.amp, ...(Array.isArray(p.chain) ? p.chain.map((d) => d?.name) : [])]
          .filter(clean)
          .slice(0, 12)
          .concat(
            ["drive", "bass", "mid", "treble"]
              .filter((k) => Number.isFinite(p.values?.[k]))
              .map((k) => k + " " + p.values[k]),
          )
          .join(" · "),
      ]),
    );
    const tones = list.map(({ id, song, part }) => ({ id, song, part }));
    send(200, { port, tones, previews });
  } catch {
    send(503, { error: "offline" });
  }
}
