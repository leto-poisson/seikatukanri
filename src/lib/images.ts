// 画像（iPhone版）: 端末の書類フォルダに保存し、同期時にS3へ直接アップロード
import { Directory, File, Paths } from "expo-file-system";
import { compress, newKey, pick } from "./images.shared";
import { db, setLocal } from "./store";
import { api } from "./sync";

const dir = () => { const d = new Directory(Paths.document, "img"); if (!d.exists) d.create(); return d; };
const fileOf = (key: string) => new File(dir(), key.slice(4));

/** 写真を選んで保存し、キーを返す */
export async function addImages(limit: number): Promise<string[]> {
  const keys: string[] = [];
  for (const a of await pick(limit)) {
    const out = await compress(a), key = newKey();
    new File(out.uri).move(fileOf(key));
    keys.push(key);
  }
  return keys;
}

export async function imageUri(key: string): Promise<string | null> {
  const f = fileOf(key);
  if (f.exists) return f.uri;
  if (!db().meta.server) return null;
  try { const { url } = await api<{ url: string }>("/download-url", { key }); return (await File.downloadFileAsync(url, f)).uri; }
  catch { return null; }
}

export async function uploadPending() {
  for (const key of [...db().local.pendingImgs]) {
    const f = fileOf(key);
    if (f.exists) {
      const { url, fields } = await api<{ url: string; fields: Record<string, string> }>("/upload-url", { key });
      const fd = new FormData();
      for (const [k, v] of Object.entries(fields)) fd.append(k, v);
      fd.append("file", { uri: f.uri, name: "image.jpg", type: "image/jpeg" } as any);
      const r = await fetch(url, { method: "POST", body: fd });
      if (!r.ok) throw new Error("画像の送信に失敗 " + r.status);
    }
    setLocal({ pendingImgs: db().local.pendingImgs.filter((k) => k !== key) });
  }
}
