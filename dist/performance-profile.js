export function profileStore(options) {
  function key() {
    const { deviceId, channel } = options();
    return "ritim-profile-v1:" + JSON.stringify([deviceId, channel]);
  }
  return {
    read() {
      const data = {};
      try {
        const { delay, noise } = JSON.parse(
          localStorage.getItem(key()) || "{}",
        );
        if (Number.isInteger(delay) && delay >= 0 && delay <= 350)
          data.delay = delay;
        if (
          Number.isInteger(noise?.db) &&
          noise.db < 0 &&
          Number.isFinite(noise.threshold) &&
          noise.threshold >= 0.006 &&
          noise.threshold <= 0.0625
        )
          data.noise = { db: noise.db, threshold: noise.threshold };
      } catch {}
      return data;
    },
    save(profile) {
      try {
        localStorage.setItem(key(), JSON.stringify(profile));
      } catch {}
    },
    clear() {
      try {
        localStorage.removeItem(key());
      } catch {}
    },
  };
}
