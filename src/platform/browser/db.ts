// Browser storage (IndexedDB): the autosaved project, its images, and imported
// fonts. Everything here can fail (private windows, full disk, blocked
// storage); callers decide what to do then.

type StoreName = "project" | "images" | "fonts";

let opening: Promise<IDBDatabase> | undefined;

function openDb(): Promise<IDBDatabase> {
  opening ??= new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open("rainmeter-editor", 1);
    request.onupgradeneeded = () => {
      for (const name of ["project", "images", "fonts"] as StoreName[]) {
        request.result.createObjectStore(name);
      }
    };
    request.onsuccess = () => {
      const db = request.result;
      // The browser can close it (e.g. storage cleared): reopen next time.
      db.onclose = () => (opening = undefined);
      db.onversionchange = () => {
        db.close();
        opening = undefined;
      };
      resolve(db);
    };
    request.onerror = () => reject(request.error);
  });
  opening.catch(() => (opening = undefined));
  return opening;
}

export const requestResult = <T>(request: IDBRequest<T>) =>
  new Promise<T>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });

/** Run `work` in one transaction; resolves once it is fully written. */
export async function transact<T>(
  stores: StoreName[],
  mode: IDBTransactionMode,
  work: (store: (name: StoreName) => IDBObjectStore) => Promise<T>,
): Promise<T> {
  const tx = (await openDb()).transaction(stores, mode);
  const done = new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onabort = tx.onerror = () =>
      reject(tx.error ?? new Error("Browser storage failed."));
  });
  done.catch(() => {}); // Reported through the await below.
  const result = await work((name) => tx.objectStore(name));
  await done;
  return result;
}
