// 画像（Web版）: ブラウザのIndexedDBに保存（HTML版と同じ保存場所）し、同期時にS3へ直接アップロード
import { compress, newKey, pick } from "./images.shared";
import { db, setLocal } from "./store";
import { api } from "./sync";

let opening: Promise<IDBDatabase> | undefined;
const open = () => opening ||= new Promise((res, rej) => {
  const r = indexedDB.open("seikatsu-img", 1);
  r.onupgradeneeded = () => r.result.createObjectStore("img");
  r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
});
async function tx<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest): Promise<T> {
  const d = await open();
  return new Promise((res, rej) => { const t = d.transaction("img", mode), q = fn(t.objectStore("img")); t.oncomplete = () => res(q.result as T); t.onerror = () => rej(t.error); });
}
const idbGet = (k: string) => tx<Blob | undefined>("readonly", (s) => s.get(k));
const idbPut = (k: string, v: Blob) => tx("readwrite", (s) => s.put(v, k));
const cache = new Map<string, string>();

export async function addImages(limit: number): Promise<string[]> {
  const keys: string[] = [];
  for (const a of await pick(limit)) {
    const out = await compress(a), key = newKey();
    await idbPut(key, await (await fetch(out.uri)).blob());
    keys.push(key);
  }
  return keys;
}

export async function imageUri(key: string): Promise<string | null> {
  if (cache.has(key)) return cache.get(key)!;
  let blob = await idbGet(key).catch(() => undefined);
  if (!blob && db().meta.server && navigator.onLine) {
    try { const { url } = await api<{ url: string }>("/download-url", { key }); const r = await fetch(url); if (r.ok) { blob = await r.blob(); await idbPut(key, blob); } } catch {}
  }
  if (!blob) return null;
  const u = URL.createObjectURL(blob); cache.set(key, u); return u;
}

export async function uploadPending() {
  for (const key of [...db().local.pendingImgs]) {
    const blob = await idbGet(key).catch(() => undefined);
    if (blob) {
      const { url, fields } = await api<{ url: string; fields: Record<string, string> }>("/upload-url", { key });
      const fd = new FormData();
      for (const [k, v] of Object.entries(fields)) fd.append(k, v);
      fd.append("file", blob, "image.jpg");
      const r = await fetch(url, { method: "POST", body: fd });
      if (!r.ok) throw new Error("画像の送信に失敗 " + r.status);
    }
    setLocal({ pendingImgs: db().local.pendingImgs.filter((k) => k !== key) });
  }
}
