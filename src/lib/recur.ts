// 繰り返しルールの計算（iPhone・Web共通）
export type Freq = "none" | "daily" | "weekly" | "monthly" | "yearly" | "weeklyCount";
export type Repeat = {
  freq: Freq;
  interval?: number;
  byDay?: number[];               // 毎週: 曜日(0=日)
  monthMode?: "date" | "weekday"; // 毎月: 同じ日付 / 同じ「第◯◯曜」
  until?: string | null;          // 終了日 YYYY-MM-DD
  count?: number;                 // 週◯回
  anchor?: string;                // 最初の基準日（完了で期限を進めても曜日・日付がずれないように）
};

export const pad = (n: number) => String(n).padStart(2, "0");
export const parse = (s: string) => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
export const fmt = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const addDays = (s: string, n: number) => { const d = parse(s); d.setDate(d.getDate() + n); return fmt(d); };
export const todayKey = () => fmt(new Date());
const dayDiff = (a: string, b: string) => Math.round((parse(b).getTime() - parse(a).getTime()) / 86400000);
const sundayOf = (s: string) => addDays(s, -parse(s).getDay());
const nth = (d: Date) => Math.ceil(d.getDate() / 7);
export const W = ["日", "月", "火", "水", "木", "金", "土"];
/** 月曜はじまりの週の7日 */
export const weekKeys = (k: string) => { const s = addDays(k, -((parse(k).getDay() + 6) % 7)); return [...Array(7)].map((_, i) => addDays(s, i)); };

export function occursOn(start: string | null | undefined, repeat: Repeat | undefined, date: string): boolean {
  const r = repeat || { freq: "none" };
  if (r.freq === "weeklyCount") return false;            // 週◯回は特定の日に縛られない
  if (!start || date < start) return false;
  if (r.until && date > r.until) return false;
  const iv = Math.max(1, r.interval || 1), s = parse(start), d = parse(date);
  switch (r.freq) {
    case "daily": return dayDiff(start, date) % iv === 0;
    case "weekly": {
      const w = dayDiff(sundayOf(start), sundayOf(date)) / 7;
      const days = r.byDay && r.byDay.length ? r.byDay : [s.getDay()];
      return w % iv === 0 && days.includes(d.getDay());
    }
    case "monthly": {
      const months = (d.getFullYear() - s.getFullYear()) * 12 + d.getMonth() - s.getMonth();
      if (months % iv) return false;
      if (r.monthMode === "weekday") return d.getDay() === s.getDay() && nth(d) === nth(s);
      return d.getDate() === s.getDate();
    }
    case "yearly":
      return (d.getFullYear() - s.getFullYear()) % iv === 0 && d.getMonth() === s.getMonth() && d.getDate() === s.getDate();
    default: return date === start;
  }
}

/** after より後（after自体は含まない）の最初の発生日。なければ null */
export function nextAfter(start: string, repeat: Repeat | undefined, after: string): string | null {
  if (!repeat || repeat.freq === "none" || repeat.freq === "weeklyCount") return null;
  let d = after < start ? addDays(start, -1) : after;
  for (let i = 0; i < 3700; i++) {
    d = addDays(d, 1);
    if (repeat.until && d > repeat.until) return null;
    if (occursOn(start, repeat, d)) return d;
  }
  return null;
}

export function describe(start: string | null | undefined, r?: Repeat): string {
  if (!r || r.freq === "none") return "";
  if (r.freq === "weeklyCount") return `週${r.count || 1}回`;
  if (!start) return "";
  const iv = Math.max(1, r.interval || 1), s = parse(start);
  let t = "";
  if (r.freq === "daily") t = iv === 1 ? "毎日" : `${iv}日ごと`;
  if (r.freq === "weekly") t = (iv === 1 ? "毎週" : `${iv}週ごと`) + " " + (r.byDay && r.byDay.length ? [...r.byDay].sort().map((i) => W[i]).join("・") : W[s.getDay()]);
  if (r.freq === "monthly") t = (iv === 1 ? "毎月" : `${iv}か月ごと`) + (r.monthMode === "weekday" ? ` 第${nth(s)}${W[s.getDay()]}曜` : ` ${s.getDate()}日`);
  if (r.freq === "yearly") t = (iv === 1 ? "毎年" : `${iv}年ごと`) + ` ${s.getMonth() + 1}/${s.getDate()}`;
  return t + (r.until ? `（${r.until}まで）` : "");
}
