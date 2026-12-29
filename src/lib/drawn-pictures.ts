/** The pictures the Wizard drew and that are paid for. They stay on this device until the piece is
 *  saved, so leaving the page doesn't lose them. Too big for where the draft is kept. */
const DB = "prism-drawings", STORE = "drawn";
/** As many as stay to pick from. */
export const KEEP_DRAWN = 8;

function run<T>(mode: IDBTransactionMode, what: (s: IDBObjectStore) => IDBRequest<T>): Promise<T | undefined> {
  return new Promise((done) => {
    try {
      const open = indexedDB.open(DB, 1);
      open.onupgradeneeded = () => open.result.createObjectStore(STORE);
      open.onerror = () => done(undefined);
      open.onsuccess = () => {
        const db = open.result;
        try {
          const t = db.transaction(STORE, mode), r = what(t.objectStore(STORE));
          t.oncomplete = () => { db.close(); done(r.result); };
          t.onerror = t.onabort = () => { db.close(); done(undefined); };
        } catch { db.close(); done(undefined); }
      };
    } catch { done(undefined); }
  });
}

/** New ones first, and the ones from before after them. A White one comes along with its new Black one, so neither is dropped without the other. */
export const withDrawn = (more: string[], was: string[]) => [...more, ...was.filter((u) => !more.includes(u))].slice(0, KEEP_DRAWN);

export async function loadDrawn(piece: string): Promise<string[]> {
  const got = await run<unknown>("readonly", (s) => s.get(piece));
  return Array.isArray(got) ? got.filter((x): x is string => typeof x === "string") : [];
}
export async function keepDrawn(piece: string, more: string[]): Promise<void> {
  const all = withDrawn(more, await loadDrawn(piece));
  await run("readwrite", (s) => s.put(all, piece));
}
export async function dropDrawn(piece: string): Promise<void> {
  await run("readwrite", (s) => s.delete(piece));
}
