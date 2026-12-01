// リマインドの発火予定を計算する（iPhone・Web共通）
import { all } from "./store";
import { addDays, todayKey } from "./recur";
import { alertLabel, type Block, type Todo } from "./types";
import { at, shortDate } from "./time";

export type Fire = { key: string; title: string; body: string; when: number };

export function upcomingFires(fromMs: number, toMs: number): Fire[] {
  const items = [
    ...all<Todo>("todo").filter((t) => !t.done && t.due && t.time && t.repeat?.freq !== "weeklyCount")
      .map((t) => ({ id: t.id, title: t.title, date: t.due!, time: t.time!, alerts: t.alerts, kind: "締切" })),
    ...all<Block>("block").map((b) => ({ id: b.id, title: b.title, date: b.date, time: b.start, alerts: b.alerts || [], kind: "開始" })),
  ];
  const out: Fire[] = [];
  for (const it of items) {
    for (const a of it.alerts || []) {
      const when = at(it.date, it.time).getTime() - a * 60000;
      if (when < fromMs || when > toMs) continue;
      const day = it.date === todayKey() ? "今日" : it.date === addDays(todayKey(), 1) ? "明日" : shortDate(it.date);
      out.push({ key: `${it.id}|${it.date}|${it.time}|${a}`, title: it.title, body: `${it.kind} ${day} ${it.time}${a ? "（" + alertLabel(a) + "）" : ""}`, when });
    }
  }
  return out.sort((x, y) => x.when - y.when);
}
