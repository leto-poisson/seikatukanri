// 標準カレンダー用ファイル(.ics)を作る。Web版で「閉じていても鳴る通知」が欲しいときに使う
import { addDays, parse, type Repeat } from "./recur";
import { toHM, toMin } from "./time";

export type IcsEvent = { uid: string; title: string; note?: string; date: string; start: string | null; end: string | null; alerts: number[]; repeat?: Repeat };

export function buildIcs(e: IcsEvent) {
  const d = e.date.replace(/-/g, ""), x = (s: string) => s.replace(/[\\;,]/g, (m) => "\\" + m).replace(/\n/g, "\\n");
  const DAY = ["SU", "MO", "TU", "WE", "TH", "FR", "SA"], r = e.repeat || { freq: "none" };
  const F = ({ daily: "DAILY", weekly: "WEEKLY", monthly: "MONTHLY", yearly: "YEARLY" } as Record<string, string>)[r.freq];
  let rrule = "";
  if (F) {
    rrule = `RRULE:FREQ=${F};INTERVAL=${r.interval || 1}`;
    if (F === "WEEKLY" && r.byDay?.length) rrule += ";BYDAY=" + r.byDay.map((i) => DAY[i]).join(",");
    if (F === "MONTHLY" && r.monthMode === "weekday") { const s = parse(e.date); rrule += `;BYDAY=${Math.ceil(s.getDate() / 7)}${DAY[s.getDay()]}`; }
    if (r.until) rrule += ";UNTIL=" + r.until.replace(/-/g, "") + "T235959";
  }
  const end = e.end || (e.start ? toHM(Math.min(toMin(e.start) + 30, 1439)) : null);
  const endDate = e.start && end && toMin(end) <= toMin(e.start) ? addDays(e.date, 1).replace(/-/g, "") : d;
  const lines = [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//seikatsu-log//JA", "BEGIN:VEVENT",
    `UID:${e.uid}@seikatsu-log`, `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, "").slice(0, 15)}Z`,
    e.start ? `DTSTART:${d}T${e.start.replace(":", "")}00` : `DTSTART;VALUE=DATE:${d}`,
    e.start ? `DTEND:${endDate}T${end!.replace(":", "")}00` : `DTEND;VALUE=DATE:${addDays(e.date, 1).replace(/-/g, "")}`,
    `SUMMARY:${x(e.title)}`, e.note ? `DESCRIPTION:${x(e.note)}` : "", rrule,
    ...e.alerts.map((m) => `BEGIN:VALARM\r\nACTION:DISPLAY\r\nDESCRIPTION:${x(e.title)}\r\nTRIGGER:-PT${m}M\r\nEND:VALARM`),
    "END:VEVENT", "END:VCALENDAR",
  ];
  return lines.filter(Boolean).join("\r\n");
}

export function downloadIcs(e: IcsEvent) {
  if (typeof document === "undefined") return;
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([buildIcs(e)], { type: "text/calendar" }));
  a.download = `${e.title.slice(0, 20)}.ics`; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 3000);
}
