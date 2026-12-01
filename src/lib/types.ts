import type { Repeat } from "./recur";

// サーバーと同期するレコード（HTML版と同じ形式。データはそのまま引き継げる）
export type Base = { id: string; updatedAt: number; deleted?: boolean };
export type List = Base & { type: "list"; name: string; color: string; order?: number };
export type Todo = Base & {
  type: "todo"; listId: string; title: string; note?: string;
  due: string | null; time: string | null; alerts: number[]; repeat: Repeat;
  done: boolean; doneAt?: number; lastDone?: string; doneDates?: string[];
  attachments?: { key: string }[];
};
export type TBlock = { start: string; end: string; title: string; color: string; alerts?: number[] };
export type Block = Base & TBlock & { type: "block"; date: string };
export type Template = Base & { type: "template"; name: string; days: number[]; blocks: TBlock[] };
export type Rec = List | Todo | Block | Template | (Base & { type: string; [k: string]: unknown });

export const COLORS = ["#c62828", "#ef9a9a", "#ec407a", "#8e24aa", "#5e35b1", "#1e88e5", "#00897b", "#43a047", "#f9a825", "#6d4c41"];
/** 通知: ちょうど / 1〜23時間前 / 1・2・3日前（分単位） */
export const ALERT_CHOICES = [0, ...Array.from({ length: 23 }, (_, i) => (i + 1) * 60), 1440, 2880, 4320];
export const alertLabel = (m: number) => (!m ? "ちょうど" : m < 1440 ? `${m / 60}時間前` : `${m / 1440}日前`);
export const MAX_ALERTS = 5, MAX_IMAGES = 5;
