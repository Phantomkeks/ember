let database;

function open() {
  if (!database)
    database = new Promise((resolve, reject) => {
      const request = indexedDB.open("ember-journal", 1);
      request.onupgradeneeded = () => {
        request.result.createObjectStore("workouts", { keyPath: "key" });
        request.result.createObjectStore("drafts", { keyPath: "scope" });
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () =>
        reject(
          new Error(
            "Your browser could not open local storage. Enable website storage to save workouts.",
          ),
        );
    });
  return database;
}

async function transaction(store, mode, operation) {
  const db = await open();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, mode);
    let result;
    operation(tx.objectStore(store), (value) => {
      result = value;
    });
    tx.oncomplete = () => resolve(result);
    tx.onerror = () =>
      reject(
        tx.error ||
          new Error("Could not save on this device. Try exporting a backup."),
      );
    tx.onabort = () =>
      reject(tx.error || new Error("Local save was interrupted."));
  });
}

export async function records(scope) {
  const rows = await transaction("workouts", "readonly", (store, done) => {
    const request = store.getAll();
    request.onsuccess = () => done(request.result);
  });
  return rows.filter((row) => row.scope === scope);
}

export async function saveWorkout(scope, payload, deleted = false) {
  const row = {
    key: `${scope}:${payload.id}`,
    id: payload.id,
    scope,
    payload,
    dirty: true,
    deleted,
    revision: crypto.randomUUID(),
  };
  await transaction("workouts", "readwrite", (store) => store.put(row));
  return row;
}

export async function removeWorkout(scope, id) {
  await transaction("workouts", "readwrite", (store) =>
    store.delete(`${scope}:${id}`),
  );
}

// Older versions kept deletion markers for device workouts, which never sync.
export async function purgeDeviceDeletions() {
  await transaction("workouts", "readwrite", (store) => {
    const request = store.getAll();
    request.onsuccess = () => {
      for (const row of request.result)
        if (row.scope === "device" && row.deleted) store.delete(row.key);
    };
  });
}

// Marks rows as synced in one transaction. A row edited again since it was read keeps
// its newer revision and stays dirty.
export async function acknowledge(rows) {
  return transaction("workouts", "readwrite", (store) => {
    for (const row of rows) {
      const request = store.get(row.key);
      request.onsuccess = () => {
        const current = request.result;
        if (!current || current.revision !== row.revision) return;
        if (current.deleted) store.delete(current.key);
        else store.put({ ...current, dirty: false });
      };
    }
  });
}

// remoteIds includes rows that failed validation, so their local copies are kept.
export async function mergeRemote(
  scope,
  payloads,
  remoteIds = new Set(payloads.map((payload) => payload.id)),
) {
  return transaction("workouts", "readwrite", (store) => {
    const request = store.getAll();
    request.onsuccess = () => {
      const existing = new Map(
        request.result
          .filter((row) => row.scope === scope)
          .map((row) => [row.id, row]),
      );
      for (const payload of payloads) {
        const current = existing.get(payload.id);
        if (!current?.dirty)
          store.put({
            key: `${scope}:${payload.id}`,
            id: payload.id,
            scope,
            payload,
            dirty: false,
            deleted: false,
            revision: crypto.randomUUID(),
          });
      }
      for (const current of existing.values()) {
        if (!current.dirty && !remoteIds.has(current.id))
          store.delete(current.key);
      }
    };
  });
}

export async function saveDraft(scope, draft) {
  return transaction("drafts", "readwrite", (store) =>
    draft ? store.put({ scope, draft }) : store.delete(scope),
  );
}

export async function getDraft(scope) {
  return transaction("drafts", "readonly", (store, done) => {
    const request = store.get(scope);
    request.onsuccess = () => done(request.result?.draft || null);
  });
}
