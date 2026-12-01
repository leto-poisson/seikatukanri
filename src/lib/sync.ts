// サーバー（AWS）との同期。HTML版と同じ手順・同じサーバーを使う
import { applyRemote, commit, db, emit, persist, setMeta } from "./store";
import { uploadPending } from "./images";

let syncing = false;
let timer: ReturnType<typeof setTimeout> | undefined;
export const isSyncing = () => syncing;
export function scheduleSync(ms = 1500) { clearTimeout(timer); timer = setTimeout(sync, ms); }

export async function api<T = any>(path: string, body: unknown): Promise<T> {
  const m = db().meta, ctl = new AbortController(), to = setTimeout(() => ctl.abort(), 20000);
  try {
    const res = await fetch(m.server.replace(/\/+$/, "") + path, {
      method: "POST", signal: ctl.signal,
      headers: { "content-type": "application/json", authorization: "Bearer " + m.token },
      body: JSON.stringify(body),
    });
    if (res.status === 401) throw new Error("合言葉が違います");
    if (!res.ok) throw new Error("サーバーエラー " + res.status);
    return (await res.json()) as T;
  } finally { clearTimeout(to); }
}

export async function sync() {
  const m = db().meta;
  if (!m.server || !m.token) return;
  if (syncing) { scheduleSync(); return; }
  syncing = true; emit();
  const sent = m.dirty.slice(0, 400).map((id) => db().recs[id]).filter(Boolean);
  const sentAt: Record<string, number> = Object.fromEntries(sent.map((r) => [r.id, r.updatedAt]));
  let changed = false;
  try {
    await uploadPending();
    const j = await api<{ serverTime: number; records: any[]; rejected: any[] }>("/sync", { since: m.lastSync, changes: sent });
    for (const r of [...j.records, ...j.rejected]) changed = applyRemote(r) || changed;
    m.dirty = m.dirty.filter((id) => !(id in sentAt) || db().recs[id]?.updatedAt !== sentAt[id]);
    Object.assign(m, { lastSync: j.serverTime - 5000, lastOk: Date.now(), err: "" });
  } catch (e: any) {
    m.err = e?.name === "AbortError" ? "タイムアウト" : /fetch|network/i.test(String(e?.message)) ? "サーバーに届きません（URL・電波を確認）" : String(e?.message || e);
  }
  syncing = false;
  if (changed) commit(); else { persist(); emit(); }
  if (!m.err && m.dirty.length) scheduleSync(300);
}

export function connect(server: string, token: string) {
  const d = db();
  if (server !== d.meta.server) {   // 新しいサーバーには全件・全画像を送る
    d.meta.lastSync = 0; d.meta.dirty = Object.keys(d.recs);
    d.local.pendingImgs = [...new Set(Object.values(d.recs).flatMap((r: any) => (r.type === "todo" && !r.deleted ? (r.attachments || []).map((a: any) => a.key) : [])))];
  }
  setMeta({ server, token, err: "" });
  sync();
}
