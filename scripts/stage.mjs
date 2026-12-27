import { randomUUID } from "node:crypto";
const sessions = new Map();
const normalize = (s) => s.trim().replace(/\s+/g, " ").toLocaleLowerCase("tr");
export function changes(preset, chain, state) {
  const values = Object.create(null);
  if (
    !Array.isArray(preset.chain) ||
    !preset.chain.length ||
    preset.chain.length !== chain.devices.length
  )
    throw Error();
  const model = preset.model?.name;
  if (
    model &&
    !chain.devices.some((d) => d.name === "AGT NAM - " + model) &&
    !state.models?.some((m) => m.active && m.name === model)
  )
    throw Error();
  for (const [i, d] of preset.chain.entries()) {
    const current = chain.devices[i];
    if (
      d.name !== current.name ||
      d.class_name !== current.class_name ||
      !Array.isArray(d.params) ||
      d.params.length !== current.params.length
    )
      throw Error();
    for (const [j, p] of d.params.entries()) {
      const q = current.params[j];
      if (
        q.name !== p.name ||
        q.is_quantized !== p.is_quantized ||
        !/^\d+$/.test(q.key)
      )
        throw Error();
      if (q.min === q.max) continue;
      const discrete = q.is_quantized;
      const value = discrete ? p.raw : p.norm;
      if (
        !Number.isFinite(value) ||
        value < (discrete ? q.min : 0) ||
        value > (discrete ? q.max : 1)
      )
        throw Error();
      if (value !== (discrete ? q.value : q.norm))
        values[q.key] = discrete ? { raw: value } : { norm: value };
    }
  }
  if (Object.keys(values).length > 64) throw Error();
  return values;
}
export async function stage(req, origin, readPresets) {
  if (
    req.headers.origin !== "http://" + req.headers.host ||
    req.headers["content-type"] !== "application/json"
  )
    throw Error();
  let size = 0;
  const chunks = [];
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 2048) throw Error();
    chunks.push(chunk);
  }
  const { action, id, key, song } = JSON.parse(
    Buffer.concat(chunks).toString(),
  );
  async function live(cmd) {
    const res = await fetch(origin + "/api/live", {
      method: "POST",
      redirect: "error",
      headers: { origin, "Content-Type": "application/json" },
      signal: AbortSignal.timeout(4000),
      body: JSON.stringify(cmd),
    });
    if (!res.ok) throw Error();
    return res.json();
  }
  for (const [k, v] of sessions) if (v.until < Date.now()) sessions.delete(k);
  if (action === "close") {
    sessions.delete(key);
    return {};
  }
  if (action === "check") {
    const state = await live({ action: "state" });
    if (!state.token || typeof state.track !== "string") throw Error();
    const token = randomUUID();
    if (sessions.size >= 8) sessions.delete(sessions.keys().next().value);
    sessions.set(token, {
      token: state.token,
      origin,
      track: state.track,
      until: Date.now() + 60000,
    });
    return { track: state.track, key: token };
  }
  const s = sessions.get(key);
  if (!s || s.origin !== origin || s.busy) throw Error();
  s.busy = true;
  try {
    if (action === "arm" && !s.list) {
      const list = (await readPresets()).filter(
        (p) => normalize(p.song) === normalize(song),
      );
      if (!list.length || new Set(list.map((p) => p.id)).size !== list.length)
        throw Error();
      s.list = list;
      s.until = Date.now() + 3600000;
      return { armed: true };
    }
    if (action !== "play") throw Error();
    const preset = s.list.find((p) => p.id === id);
    if (!preset) throw Error();
    const token = s.token;
    const state = await live({ action: "state" });
    if (state.token !== token || state.track !== s.track) throw Error();
    const chain = await live({ action: "inspect_chain", token });
    if (chain.token !== token) throw Error();
    const values = changes(preset, chain, state);
    if (
      !sessions.has(key) ||
      Date.now() > s.until ||
      (req.destroyed && req.aborted)
    )
      throw Error();
    const count = Object.keys(values).length;
    if (
      count &&
      (await live({ action: "set_params", token, values })).count !== count
    )
      throw Error();
    return { applied: id };
  } catch (e) {
    sessions.delete(key);
    throw e;
  } finally {
    s.busy = false;
  }
}
