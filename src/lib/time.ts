import { pad, parse, W } from "./recur";

export const toMin = (t: string) => { const [h, m] = t.split(":").map(Number); return h * 60 + m; };
export const toHM = (m: number) => `${pad(Math.floor(m / 60) % 24)}:${pad(m % 60)}`;
export const durMin = (b: { start: string; end: string }) => { const d = toMin(b.end) - toMin(b.start); return d <= 0 ? d + 1440 : d; };
export const fmtDur = (m: number) => `${Math.floor(m / 60)}:${pad(m % 60)}`;
export const nowMin = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };
export const dateLabel = (k: string) => { const d = parse(k); return `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()}(${W[d.getDay()]})`; };
export const shortDate = (k: string) => { const d = parse(k); return `${d.getMonth() + 1}/${d.getDate()}(${W[d.getDay()]})`; };
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
/** 日付+時刻 → Date */
export const at = (date: string, time: string) => { const d = parse(date); const [h, m] = time.split(":").map(Number); d.setHours(h, m, 0, 0); return d; };
