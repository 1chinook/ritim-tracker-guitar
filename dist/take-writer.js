export function createTakeWriter({ putTake, refresh, notify }) {
  let tail,
    queue = Promise.resolve();
  async function save(take) {
    let state = "temporary",
      memory = take;
    if (take.persist) {
      try {
        await putTake(take);
        memory = null;
        state = take.draft ? "draft" : "saved";
      } catch {
        state = take.draft ? "draftFailed" : "failed";
      }
    }
    if (!take.draft) {
      try {
        if ((await refresh(take.id, memory)) === false) state = "refreshError";
      } catch {
        state = "refreshError";
      }
    }
    notify(state, take);
  }
  return function write(take) {
    // Only the last pending draft is replaceable. Never overwrite a final or an active write.
    if (tail?.take.draft && tail.take.id === take.id) {
      tail.take = take;
      return queue;
    }
    const entry = { take };
    tail = entry;
    queue = queue
      .then(() => {
        if (tail === entry) tail = null;
        return save(entry.take);
      })
      .catch((error) => console.error("Take notification failed", error));
    return queue;
  };
}
