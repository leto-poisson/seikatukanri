// 編集シート: ToDo・予定・テンプレート管理
import React, { useEffect, useState } from "react";
import { Platform, Text, View } from "react-native";
import { addDays, describe, nextAfter, parse, todayKey, W, type Freq } from "../lib/recur";
import { all, db, get, put, remove, setLocal } from "../lib/store";
import { COLORS, MAX_IMAGES, type Block, type List, type Template, type Todo } from "../lib/types";
import { isWeekly, weekCount } from "../lib/todo";
import { addImages } from "../lib/images";
import { askPermission, canNotifyWhenClosed } from "../lib/notify";
import { confirmAsk, notice } from "../lib/dialogs";
import { downloadIcs } from "../lib/ics";
import { uid } from "../lib/time";
import { AlertPicker, Thumb } from "./Parts";
import { DateField, TimeField } from "./Pickers";
import { Btn, Chip, Field, Input, Row, Sheet, T, useAskText, useTheme } from "./ui";

const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x));

function Colors({ value, onChange }: { value: string; onChange: (c: string) => void }) {
  const c = useTheme();
  return <Row>{COLORS.map((col) => <Text key={col} onPress={() => onChange(col)} style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: col, borderWidth: 3, borderColor: col === value ? c.ink : "transparent", overflow: "hidden" }}> </Text>)}</Row>;
}
function Weekdays({ value, onChange }: { value: number[]; onChange: (v: number[]) => void }) {
  return <Row>{W.map((w, i) => <Chip key={w} title={w} on={value.includes(i)} onPress={() => onChange(value.includes(i) ? value.filter((x) => x !== i) : [...value, i].sort())} />)}</Row>;
}
const icsAvailable = Platform.OS === "web";   // iPhone版はアプリ自体が閉じていても通知するので不要

/* ---------------- 予定（円グラフのブロック） ---------------- */
export function BlockEditor({ block, init, onClose }: { block?: Block | null; init?: Partial<Block>; onClose: () => void }) {
  const isNew = !block;
  const [b, setB] = useState<Block>(() => block ? clone({ alerts: [], ...block }) : { id: "blk:" + uid(), type: "block", updatedAt: 0, date: todayKey(), start: "09:00", end: "10:00", title: "", color: COLORS[0], alerts: [], ...init } as Block);
  const set = (p: Partial<Block>) => setB({ ...b, ...p });
  const save = async () => {
    if (!b.title.trim()) return notice("名前を入れてください");
    if (!b.start || !b.end || b.start === b.end) return notice("開始と終了を入れてください");
    if (b.alerts?.length) await askPermission();
    put({ ...b, title: b.title.trim() }); onClose();
  };
  return (
    <Sheet visible title={isNew ? "予定を追加" : "予定を編集"} onClose={onClose}>
      <Input testID="bTitle" placeholder="例：会議、めし、インターン準備" value={b.title} onChangeText={(title) => set({ title })} autoFocus={isNew} />
      <Field label="日付"><DateField value={b.date} onChange={(v) => v && set({ date: v })} testID="bDate" /></Field>
      <Row>
        <Field label="開始"><TimeField value={b.start} onChange={(v) => v && set({ start: v })} testID="bStart" /></Field>
        <Field label="終了"><TimeField value={b.end} onChange={(v) => v && set({ end: v })} testID="bEnd" /></Field>
      </Row>
      <AlertPicker value={b.alerts || []} onChange={(alerts) => set({ alerts })} />
      <Field label="色"><Colors value={b.color} onChange={(color) => set({ color })} /></Field>
      <Row style={{ marginTop: 12 }}>
        <Btn testID="bSave" title="保存" onPress={save} />
        {!isNew ? <Btn title="削除" kind="danger" onPress={() => { remove(b.id); onClose(); }} /> : null}
        {icsAvailable ? <Btn title="標準カレンダーに登録" kind="ghost" onPress={() => downloadIcs({ uid: b.id, title: b.title || "予定", date: b.date, start: b.start, end: b.end, alerts: b.alerts || [] })} /> : null}
      </Row>
    </Sheet>
  );
}

/* ---------------- ToDo ---------------- */
const FREQS: [Freq, string][] = [["none", "なし"], ["daily", "毎日"], ["weekly", "毎週"], ["monthly", "毎月"], ["yearly", "毎年"], ["weeklyCount", "週◯回"]];
const UNIT: Record<string, string> = { daily: "日", weekly: "週", monthly: "か月", yearly: "年" };

export function TodoEditor({ todo, init, onClose }: { todo?: Todo | null; init?: Partial<Todo>; onClose: () => void }) {
  const isNew = !todo;
  const [t, setT] = useState<Todo>(() => {
    const base: Todo = todo ? clone(todo) : { id: "todo:" + uid(), type: "todo", updatedAt: 0, listId: "list:default", title: "", note: "", due: null, time: null, alerts: [], repeat: { freq: "none" }, done: false, attachments: [], ...init } as Todo;
    base.repeat = { interval: 1, byDay: [], monthMode: "date", until: null, count: 3, ...base.repeat };
    base.alerts ||= []; base.attachments ||= [];
    return base;
  });
  const [newImgs, setNewImgs] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const set = (p: Partial<Todo>) => setT((x) => ({ ...x, ...p }));
  const setR = (p: Partial<Todo["repeat"]>) => setT((x) => ({ ...x, repeat: { ...x.repeat, ...p } }));
  const f = t.repeat.freq, weekly = f === "weeklyCount";
  const lists = all<List>("list");

  const addImg = async () => {
    setBusy(true);
    try { const keys = await addImages(MAX_IMAGES - (t.attachments?.length || 0)); setNewImgs((n) => [...n, ...keys]); setT((x) => ({ ...x, attachments: [...(x.attachments || []), ...keys.map((key) => ({ key }))] })); }
    catch (e) { console.warn("addImages failed", e); notice("画像を読み込めませんでした"); }
    setBusy(false);
  };
  const save = async () => {
    if (busy) return;
    const x: Todo = clone({ ...t, title: t.title.trim() });
    if (!x.title) return notice("やることを入れてください");
    if (isWeekly(x)) { x.due = null; x.time = null; x.alerts = []; }
    else {
      if (x.alerts.length && !x.time) return notice("リマインドには期限時刻が必要です");
      if (x.repeat.freq !== "none" && !x.due) return notice("繰り返しには期限日が必要です");
      if (x.repeat.freq === "weekly" && x.repeat.byDay?.length && x.due && !x.repeat.byDay.includes(parse(x.due).getDay()))
        x.due = nextAfter(x.due, x.repeat, addDays(x.due, -1)) || x.due;   // 期限日を選んだ曜日に合わせる
      x.repeat.anchor = x.due || undefined;
    }
    if (x.alerts.length) await askPermission();
    const kept = new Set((x.attachments || []).map((a) => a.key));
    setLocal({ pendingImgs: [...new Set([...db().local.pendingImgs, ...newImgs.filter((k) => kept.has(k))])] });
    put(x); onClose();
  };
  const desc = weekly ? `週${t.repeat.count}回（今週 ${weekCount(t)}回済み）` : t.due && f !== "none" ? "繰り返し：" + describe(t.due, t.repeat) + (t.time ? " " + t.time : "") : f !== "none" ? "繰り返しには期限日が必要です" : "";

  return (
    <Sheet visible title={isNew ? "ToDoを追加" : "ToDoを編集"} onClose={onClose}>
      <Input testID="tTitle" placeholder="やること" value={t.title} onChangeText={(title) => set({ title })} autoFocus={isNew} />
      <Field label="リスト"><Row>{lists.map((l) => <Chip key={l.id} title={l.name} color={l.color} on={l.id === t.listId} onPress={() => set({ listId: l.id })} />)}</Row></Field>
      <Field label="繰り返し"><Row>{FREQS.map(([k, l]) => <Chip key={k} testID={`f-${k}`} title={l} on={f === k} onPress={() => { setR({ freq: k }); if (k !== "none" && k !== "weeklyCount" && !t.due) set({ due: todayKey() }); }} />)}</Row></Field>
      {weekly ? (
        <Field label="1週間の回数（曜日は自由。やった日にチェック）">
          <Row><Input testID="tCount" keyboardType="number-pad" value={String(t.repeat.count || "")} onChangeText={(v) => setR({ count: Math.min(7, Math.max(1, parseInt(v, 10) || 1)) })} style={{ width: 70 }} /><T>回／週</T></Row>
        </Field>
      ) : (
        <>
          <Field label="期限日">
            <Row>
              <DateField value={t.due} onChange={(due) => set({ due })} clearable testID="tDue" />
              <Chip testID="q-0" title="今日" onPress={() => set({ due: todayKey() })} />
              <Chip title="明日" onPress={() => set({ due: addDays(todayKey(), 1) })} />
              <Chip title="1週間後" onPress={() => set({ due: addDays(todayKey(), 7) })} />
            </Row>
          </Field>
          <Field label="期限時刻（5分単位）"><TimeField value={t.time} onChange={(time) => set({ time })} clearable testID="tTime" /></Field>
          <AlertPicker value={t.alerts} onChange={(alerts) => set({ alerts })} />
          {f !== "none" ? (
            <>
              <Field label="間隔"><Row><Input keyboardType="number-pad" value={String(t.repeat.interval || 1)} onChangeText={(v) => setR({ interval: Math.max(1, parseInt(v, 10) || 1) })} style={{ width: 70 }} /><T>{UNIT[f]}ごと</T></Row></Field>
              {f === "weekly" ? <Field label="曜日"><Weekdays value={t.repeat.byDay || []} onChange={(byDay) => setR({ byDay })} /></Field> : null}
              {f === "monthly" ? <Field label="毎月の基準"><Row><Chip title="同じ日付" on={t.repeat.monthMode !== "weekday"} onPress={() => setR({ monthMode: "date" })} /><Chip title="同じ「第◯◯曜日」" on={t.repeat.monthMode === "weekday"} onPress={() => setR({ monthMode: "weekday" })} /></Row></Field> : null}
              <Field label="繰り返しの終了日（なしなら無期限）"><DateField value={t.repeat.until || null} onChange={(until) => setR({ until })} clearable /></Field>
            </>
          ) : null}
        </>
      )}
      <Field label={`画像（${MAX_IMAGES}枚まで）`}>
        <Row>
          {(t.attachments || []).map((a, i) => <Thumb key={a.key} k={a.key} onRemove={() => set({ attachments: t.attachments!.filter((_, j) => j !== i) })} />)}
          {(t.attachments?.length || 0) < MAX_IMAGES ? <Btn testID="addImg" title={busy ? "処理中…" : "＋画像"} kind="ghost" onPress={addImg} disabled={busy} /> : null}
        </Row>
      </Field>
      <Field label="メモ"><Input value={t.note || ""} onChangeText={(note) => set({ note })} multiline style={{ minHeight: 60 }} /></Field>
      {desc ? <T sub>{desc}</T> : null}
      <Row style={{ marginTop: 12 }}>
        <Btn testID="tSave" title={busy ? "画像を処理中…" : "保存"} onPress={save} disabled={busy} />
        {!isNew ? <Btn title="削除" kind="danger" onPress={async () => { if (await confirmAsk("削除しますか？", "削除")) { remove(t.id); onClose(); } }} /> : null}
        {icsAvailable && !weekly ? <Btn title="標準カレンダーに登録" kind="ghost" onPress={() => t.due ? downloadIcs({ uid: t.id, title: t.title || "ToDo", note: t.note, date: t.due, start: t.time, end: null, alerts: t.alerts, repeat: t.repeat }) : notice("期限日を入れてください")} /> : null}
      </Row>
      {!canNotifyWhenClosed && t.alerts.length ? <T sub style={{ marginTop: 8 }}>※Web版の通知はアプリを開いている間だけ鳴ります</T> : null}
    </Sheet>
  );
}

/* ---------------- テンプレート管理 ---------------- */
export function TemplateManager({ onClose }: { onClose: () => void }) {
  const c = useTheme(), ask = useAskText();
  const tpls = all<Template>("template");
  return (
    <Sheet visible title="テンプレート" onClose={onClose}>
      <T sub>曜日を選ぶと、その曜日の予定画面で先頭に表示されます。</T>
      {tpls.length ? tpls.map((t) => (
        <View key={t.id} style={{ paddingVertical: 10, borderBottomWidth: 1, borderColor: c.line, gap: 6 }}>
          <Row style={{ justifyContent: "space-between" }}>
            <T style={{ fontWeight: "700" }}>{t.name}</T>
            <Row>
              <Btn small kind="ghost" title="名前" onPress={async () => { const n = await ask("テンプレート名", t.name); if (n?.trim()) put({ ...t, name: n.trim() }); }} />
              <Btn small kind="ghost" title="削除" onPress={async () => { if (await confirmAsk("削除しますか？", "削除")) remove(t.id); }} />
            </Row>
          </Row>
          <T sub>{t.blocks.map((b) => `${b.start}-${b.end} ${b.title}`).join("、")}</T>
          <Weekdays value={t.days || []} onChange={(days) => put({ ...t, days })} />
        </View>
      )) : <T sub style={{ marginTop: 8 }}>まだありません</T>}
    </Sheet>
  );
}
