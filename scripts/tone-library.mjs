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
    req.method !== "GET" ||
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
  try {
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
    const tones = list
      .filter((p) => clean(p?.id) && clean(p.song) && clean(p.part))
      .map(({ id, song, part }) => ({ id, song, part }));
    send(200, { port, tones });
  } catch {
    send(503, { error: "offline" });
  }
}
