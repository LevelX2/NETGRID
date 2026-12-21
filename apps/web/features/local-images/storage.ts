import { ImportFailure, type SetId, type Summary } from "./catalog";

export type Sizes = Record<"full" | "preview" | "thumb", Blob>;
const inventory = "packages",
  images = "images";
let connection: Promise<IDBDatabase> | undefined;
function open() {
  return (connection ??= new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open("netgrid-local-card-images", 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore(inventory);
      request.result.createObjectStore(images);
    };
    request.onerror = () => {
      connection = undefined;
      reject(request.error);
    };
    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => {
        db.close();
        connection = undefined;
      };
      db.onclose = () => {
        connection = undefined;
      };
      resolve(db);
    };
  }));
}
async function read<T>(
  store: string,
  key: IDBValidKey,
): Promise<T | undefined> {
  const db = await open();
  return new Promise((resolve, reject) => {
    const request = db.transaction(store).objectStore(store).get(key);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}
export async function listPackages(owner: string) {
  const db = await open();
  return new Promise<Summary[]>((resolve, reject) => {
    const request = db
      .transaction(inventory)
      .objectStore(inventory)
      .getAll(IDBKeyRange.bound([owner], [owner, []]));
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}
export async function readImage(
  owner: string,
  id: SetId,
  key: string,
  size: keyof Sizes,
) {
  const blob = await read<Blob>(images, [owner, id, key, size]);
  if (!(blob instanceof Blob)) throw new ImportFailure("storageError");
  return blob;
}

// A package and its index are published together. A failed replacement leaves
// the previous images intact, including on an asynchronous quota failure.
export async function replacePackage(
  owner: string,
  id: SetId,
  pack?: { summary: Summary; cards: Map<string, Sizes> },
) {
  const db = await open();
  return new Promise<void>((resolve, reject) => {
    const tx = db.transaction([inventory, images], "readwrite");
    tx.oncomplete = () => resolve();
    tx.onabort = () => reject(tx.error ?? new ImportFailure("storageError"));
    try {
      const store = tx.objectStore(images);
      store.delete(IDBKeyRange.bound([owner, id], [owner, id, []]));
      if (!pack) {
        tx.objectStore(inventory).delete([owner, id]);
        return;
      }
      for (const [key, variants] of pack.cards) {
        for (const [variant, blob] of Object.entries(variants))
          store.put(blob, [owner, id, key, variant]);
      }
      tx.objectStore(inventory).put(pack.summary, [owner, id]);
    } catch (error) {
      tx.abort();
      reject(error);
    }
  });
}
