const DB_NAME = "rec-recovery";
const STORE = "takes";
export const MAX_COUNT = 12;
export const MAX_BYTES = 150 * 1024 * 1024;
let dbPromise = null;

function openDB() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      const store = db.objectStoreNames.contains(STORE)
        ? req.transaction.objectStore(STORE)
        : db.createObjectStore(STORE, { keyPath: "id" });
      if (!store.indexNames.contains("at")) store.createIndex("at", "at");
    };
    req.onsuccess = () => {
      const db = req.result;
      db.onclose = () => {
        dbPromise = null;
      };
      db.onversionchange = () => {
        db.close();
        dbPromise = null;
      };
      resolve(db);
    };
    req.onerror = () => reject(req.error);
  }).catch((error) => {
    dbPromise = null;
    throw error;
  });
  return dbPromise;
}

function txDone(tx) {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () =>
      reject(tx.error || new DOMException("Transaction aborted", "AbortError"));
  });
}

export async function putTake(take) {
  if (take?.blob?.size > MAX_BYTES) throw new RangeError("150 MB");
  if (
    !take ||
    typeof take.id !== "string" ||
    !Number.isFinite(take.at) ||
    !(take.blob instanceof Blob)
  ) {
    throw new TypeError("take requires { id: string, at: number, blob: Blob }");
  }
  const db = await openDB();
  const tx = db.transaction(STORE, "readwrite");
  const store = tx.objectStore(STORE);
  store.put(take);
  let count = 0;
  let bytes = 0;
  store.index("at").openCursor(null, "prev").onsuccess = (e) => {
    const cur = e.target.result;
    if (!cur) return;
    const size = cur.value.blob?.size || 0;
    if (count >= MAX_COUNT || bytes + size > MAX_BYTES) {
      cur.delete();
    } else {
      count++;
      bytes += size;
    }
    cur.continue();
  };
  await txDone(tx);
}

export async function listTakes() {
  const db = await openDB();
  const tx = db.transaction(STORE, "readonly");
  const items = [];
  tx.objectStore(STORE).index("at").openCursor(null, "prev").onsuccess = (
    e,
  ) => {
    const cur = e.target.result;
    if (!cur) return;
    items.push(cur.value);
    cur.continue();
  };
  await txDone(tx);
  return items;
}

export async function deleteTake(id) {
  const db = await openDB();
  const tx = db.transaction(STORE, "readwrite");
  tx.objectStore(STORE).delete(id);
  await txDone(tx);
}

export async function wav(blob) {
  const Ctx = globalThis.AudioContext || globalThis.webkitAudioContext;
  const ctx = new Ctx();
  try {
    const audio = await ctx.decodeAudioData(await blob.arrayBuffer());
    const ch = audio.numberOfChannels;
    const len = audio.length;
    const sr = audio.sampleRate;
    const dataSize = len * ch * 2;
    const buf = new ArrayBuffer(44 + dataSize);
    const v = new DataView(buf);
    const str = (o, s) => {
      for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i));
    };
    str(0, "RIFF");
    v.setUint32(4, 36 + dataSize, true);
    str(8, "WAVE");
    str(12, "fmt ");
    v.setUint32(16, 16, true);
    v.setUint16(20, 1, true);
    v.setUint16(22, ch, true);
    v.setUint32(24, sr, true);
    v.setUint32(28, sr * ch * 2, true);
    v.setUint16(32, ch * 2, true);
    v.setUint16(34, 16, true);
    str(36, "data");
    v.setUint32(40, dataSize, true);
    const chans = Array.from({ length: ch }, (_, i) => audio.getChannelData(i));
    for (let i = 0, o = 44; i < len; i++) {
      for (let c = 0; c < ch; c++, o += 2) {
        const s = Math.max(-1, Math.min(1, chans[c][i]));
        v.setInt16(o, s < 0 ? s * 0x8000 : s * 0x7fff, true);
      }
    }
    return new Blob([buf], { type: "audio/wav" });
  } finally {
    await ctx.close().catch(() => {});
  }
}

// Check limits and merge under the same lock. Unlike recording, restore must never evict takes.
export async function mergeTakes(takes) {
  if (!takes.length) return;
  const tx = (await openDB()).transaction(STORE, "readwrite");
  const store = tx.objectStore(STORE);
  const read = store.getAll();
  read.onsuccess = () => {
    const all = read.result;
    const fresh = takes.filter((t) => !all.some((x) => x.id === t.id));
    if (
      all.length + fresh.length > MAX_COUNT ||
      all.concat(fresh).reduce((n, x) => n + x.blob.size, 0) > MAX_BYTES
    ) {
      tx.abort();
      return;
    }
    for (const t of fresh) store.add(t);
  };
  await txDone(tx);
}
