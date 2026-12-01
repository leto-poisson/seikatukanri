// ToDo・予定・テンプレートの操作（画面に依存しない部分）
import { addDays, nextAfter, occursOn, todayKey, weekKeys } from "./recur";
import { all, commit, get, put, putRaw, removeRaw } from "./store";
import { type Block, type Template, type Todo } from "./types";
import { toMin, uid } from "./time";

export const isWeekly = (t: Todo) => t.repeat?.freq === "weeklyCount";
export const weekCount = (t: Todo) => { const wk = weekKeys(todayKey()); return (t.doneDates || []).filter((d) => wk.includes(d)).length; };
export const weekGoalMet = (t: Todo) => weekCount(t) >= (t.repeat.count || 1);
export const isOpen = (t: Todo) => !t.done && !(isWeekly(t) && weekGoalMet(t));
export const doneToday = (t: Todo) => t.done || (isWeekly(t) && (t.doneDates || []).includes(todayKey()));

export function completeTodo(id: string) {
  const src = get<Todo>(id); if (!src) return;
  const t: Todo = JSON.parse(JSON.stringify(src)), k = todayKey();
  if (isWeekly(t)) {   // 週◯回: 今日の実施をオン/オフ
    const ds = new Set(t.doneDates || []); ds.has(k) ? ds.delete(k) : ds.add(k);
    t.doneDates = [...ds].filter((d) => d >= addDays(k, -90)).sort();
  } else if (t.done) t.done = false;
  else if (t.repeat?.freq && t.repeat.freq !== "none" && t.due) {
    const anchor = t.repeat.anchor || t.due, next = nextAfter(anchor, t.repeat, t.due);
    if (next) { t.repeat = { ...t.repeat, anchor }; t.due = next; t.lastDone = k; } else { t.done = true; t.doneAt = Date.now(); }
  } else { t.done = true; t.doneAt = Date.now(); }
  put(t);
}

/** その日が締切のToDo（繰り返し含む・完了済みも） */
export const todosDueOn = (k: string) =>
  all<Todo>("todo").filter((t) => t.due && (t.done ? t.due === k : occursOn(t.due, t.repeat, k)))
    .sort((a, b) => (a.time || "99").localeCompare(b.time || "99"));
export const blocksOn = (k: string) => all<Block>("block").filter((b) => b.date === k).sort((a, b) => toMin(a.start) - toMin(b.start));

export function applyTemplate(tid: string, date: string, replace: boolean) {
  const t = get<Template>(tid); if (!t) return;
  if (replace) blocksOn(date).forEach((b) => removeRaw(b.id));
  t.blocks.forEach((b) => putRaw({ alerts: [], ...JSON.parse(JSON.stringify(b)), id: "blk:" + uid(), type: "block", date } as Block));
  commit();
}
export function saveTemplate(name: string, date: string) {
  put({ id: "tpl:" + uid(), type: "template", name, days: [], updatedAt: 0,
    blocks: blocksOn(date).map(({ start, end, title, color, alerts }) => ({ start, end, title, color, alerts: alerts || [] })) } as Template);
}
