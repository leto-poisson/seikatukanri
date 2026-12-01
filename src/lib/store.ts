// データの保存・取得（iPhone: 端末内ストレージ / Web: localStorage）
// HTML版と同じキー・形式なので、同じURLで開けばWeb版のデータはそのまま引き継がれる
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useSyncExternalStore } from "react";
import { COLORS, type Rec } from "./types";

export const KEY = "seikatsu-log-v3";
export type Meta = { server: string; token: string; lastSync: number; dirty: string[]; lastOk: number; err: string; lastExport: string | null };
export type Local = { fired: Record<string, number>; pendingImgs: string[] };
export type DB = { recs: Record<string, Rec>; meta: Meta; local: Local };

const blankMeta = (): Meta => ({ server: "", token: "", lastSync: 0, dirty: [], lastOk: 0, err: "", lastExport: null });
let DB: DB = { recs: {}, meta: blankMeta(), local: { fired: {}, pendingImgs: [] } };
let version = 0, loaded = false;
const listeners = new Set<() => void>();
const changeHooks = new Set<() => void>();

export const db = () => DB;
export const isLoaded = () => loaded;
export function emit() { version++; listeners.forEach((l) => l()); }
/** 画面の再描画用。データが変わるたびに数字が変わる */
export function useDB() {
  return useSyncExternalStore((cb) => { listeners.add(cb); return () => { listeners.delete(cb); }; }, () => version, () => version);
}
/** データ変更時に呼ばれる処理（通知の再予約・同期など）を登録 */
export const onChange = (fn: () => void) => { changeHooks.add(fn); return () => { changeHooks.delete(fn); }; };

let saveTimer: ReturnType<typeof setTimeout> | undefined;
export function persist(now = false) {
  clearTimeout(saveTimer);
  const write = () => AsyncStorage.setItem(KEY, JSON.stringify(DB)).catch(() => {});
  if (now) return write();
  saveTimer = setTimeout(write, 200);
}

export async function load() {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (raw) {
      const j = JSON.parse(raw);
      DB = { recs: j.recs || {}, meta: { ...blankMeta(), ...j.meta }, local: { fired: {}, pendingImgs: [], ...j.local } };
    }
  } catch {}
  if (!get("list:default")) putRaw({ id: "list:default", type: "list", name: "やること", color: COLORS[5], order: 0 } as Rec);
  loaded = true; persist(); emit();
}

export function putRaw(rec: Rec) {
  rec.updatedAt = Math.max(Date.now(), (DB.recs[rec.id]?.updatedAt || 0) + 1);
  DB.recs[rec.id] = rec;
  if (!DB.meta.dirty.includes(rec.id)) DB.meta.dirty.push(rec.id);
}
/** 複数の putRaw の後に1回呼ぶ */
export function commit() { persist(); emit(); changeHooks.forEach((f) => f()); }
export function put<T extends Rec>(rec: T) { putRaw(rec); commit(); }
export function remove(id: string) { const r = DB.recs[id]; if (r) put({ id, type: r.type, deleted: true } as Rec); }
export function removeRaw(id: string) { const r = DB.recs[id]; if (r) putRaw({ id, type: r.type, deleted: true } as Rec); }
export function all<T extends Rec = Rec>(type: T["type"]): T[] {
  return Object.values(DB.recs).filter((r) => r.type === type && !r.deleted) as T[];
}
export function get<T extends Rec = Rec>(id: string): T | null {
  const r = DB.recs[id]; return r && !r.deleted ? (r as T) : null;
}
export function setMeta(p: Partial<Meta>) { Object.assign(DB.meta, p); persist(); emit(); }
export function setLocal(p: Partial<Local>) { Object.assign(DB.local, p); persist(); }

/** サーバー・バックアップから受け取ったレコードを、新しい方を残す形で取り込む */
export function applyRemote(r: Rec) {
  const l = DB.recs[r.id];
  if (!l || r.updatedAt > l.updatedAt) { DB.recs[r.id] = r; DB.meta.dirty = DB.meta.dirty.filter((x) => x !== r.id); return true; }
  return false;
}
export function resetLocal(keep: Partial<Meta>) {
  DB = { recs: {}, meta: { ...blankMeta(), ...keep }, local: { fired: {}, pendingImgs: [] } };
  putRaw({ id: "list:default", type: "list", name: "やること", color: COLORS[5], order: 0 } as Rec);
  DB.meta.dirty = [];
  commit();
}
