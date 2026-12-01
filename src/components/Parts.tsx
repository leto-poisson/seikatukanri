// ToDo行・通知選択・画像サムネイルなど、複数の画面で使う部品
import React, { useEffect, useState } from "react";
import { Image, Modal, Pressable, Text, View } from "react-native";
import { addDays, describe, todayKey } from "../lib/recur";
import { get } from "../lib/store";
import { completeTodo, doneToday, isWeekly, weekCount, weekGoalMet } from "../lib/todo";
import { ALERT_CHOICES, alertLabel, MAX_ALERTS, type List, type Todo } from "../lib/types";
import { imageUri } from "../lib/images";
import { notice } from "../lib/dialogs";
import { nowMin, shortDate, toHM } from "../lib/time";
import { Btn, Check, Chip, Dot, Field, Row, useTheme } from "./ui";

export function dueText(t: Todo) {
  if (isWeekly(t)) return `↻週${t.repeat.count}回　今週 ${weekCount(t)}/${t.repeat.count}${weekGoalMet(t) ? " 達成" : ""}`;
  if (!t.due) return "";
  const k = todayKey(), day = t.due === k ? "今日" : t.due === addDays(k, 1) ? "明日" : shortDate(t.due);
  const rep = describe(t.due, t.repeat);
  return `${day}${t.time ? " " + t.time : ""}${t.alerts?.length ? " 🔔" : ""}${rep ? " ↻" + rep : ""}`;
}
const overdue = (t: Todo) => !t.done && !!t.due && !isWeekly(t) && (t.due < todayKey() || (t.due === todayKey() && !!t.time && t.time < toHM(nowMin())));

export function TodoRow({ t, onOpen }: { t: Todo; onOpen: (t: Todo) => void }) {
  const c = useTheme(), L = get<List>(t.listId) || get<List>("list:default"), done = doneToday(t);
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 9, borderBottomWidth: 1, borderColor: c.line }}>
      <Check testID="todoCheck" on={done} onPress={() => completeTodo(t.id)} />
      <Pressable testID="todoOpen" style={{ flex: 1 }} onPress={() => onOpen(t)}>
        <Text style={{ color: done ? c.sub : c.ink, fontSize: 15, textDecorationLine: done ? "line-through" : "none" }}>{t.title}</Text>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 4, marginTop: 2, flexWrap: "wrap" }}>
          <Dot color={L?.color || c.acc} size={7} />
          <Text style={{ color: c.sub, fontSize: 12 }}>{L?.name}　</Text>
          <Text style={{ color: overdue(t) ? c.warn : c.sub, fontSize: 12 }}>{dueText(t)}</Text>
          {t.attachments?.length ? <Text style={{ color: c.sub, fontSize: 12 }}>　📎{t.attachments.length}</Text> : null}
        </View>
        {isWeekly(t) ? (
          <View style={{ height: 6, backgroundColor: c.bg, borderRadius: 3, overflow: "hidden", marginTop: 4 }}>
            <View style={{ height: 6, width: `${Math.min(100, (weekCount(t) / (t.repeat.count || 1)) * 100)}%`, backgroundColor: c.acc }} />
          </View>
        ) : null}
      </Pressable>
    </View>
  );
}

/** リマインド（5つまで）: ちょうど / 1〜23時間前 / 1〜3日前 */
export function AlertPicker({ value, onChange }: { value: number[]; onChange: (v: number[]) => void }) {
  const [open, setOpen] = useState(false);
  const add = (m: number) => {
    if (value.includes(m)) return;
    if (value.length >= MAX_ALERTS) return notice(`通知は${MAX_ALERTS}つまでです`);
    onChange([...value, m].sort((a, b) => a - b)); setOpen(false);
  };
  return (
    <Field label={`リマインド（${MAX_ALERTS}つまで）`}>
      <Row>
        {value.map((m) => <Chip key={m} on title={`${alertLabel(m)} ×`} onPress={() => onChange(value.filter((x) => x !== m))} />)}
        <Chip testID="addAlert" title={open ? "閉じる" : "＋ 通知を追加"} onPress={() => setOpen(!open)} />
      </Row>
      {open ? <Row style={{ marginTop: 8 }}>{ALERT_CHOICES.filter((m) => !value.includes(m)).map((m) => <Chip key={m} testID={`alert-${m}`} title={alertLabel(m)} onPress={() => add(m)} />)}</Row> : null}
    </Field>
  );
}

export function Thumb({ k, onRemove }: { k: string; onRemove?: () => void }) {
  const c = useTheme();
  const [uri, setUri] = useState<string | null | undefined>(undefined);
  const [big, setBig] = useState(false);
  useEffect(() => { let alive = true; imageUri(k).then((u) => alive && setUri(u)); return () => { alive = false; }; }, [k]);
  return (
    <View>
      <Pressable testID="thumb" onPress={() => uri && setBig(true)} style={{ width: 76, height: 76, borderRadius: 10, overflow: "hidden", backgroundColor: c.bg, borderWidth: 1, borderColor: c.line, alignItems: "center", justifyContent: "center" }}>
        {uri ? <Image testID="thumbImg" source={{ uri }} style={{ width: 76, height: 76 }} /> : <Text style={{ color: c.sub, fontSize: 11 }}>{uri === null ? "未取得" : "読込中"}</Text>}
      </Pressable>
      {onRemove ? <Pressable onPress={onRemove} style={{ position: "absolute", top: 2, right: 2, width: 22, height: 22, borderRadius: 11, backgroundColor: "rgba(0,0,0,.6)", alignItems: "center", justifyContent: "center" }}><Text style={{ color: "#fff", fontSize: 12 }}>×</Text></Pressable> : null}
      <Modal visible={big} transparent onRequestClose={() => setBig(false)}>
        <Pressable onPress={() => setBig(false)} style={{ flex: 1, backgroundColor: "rgba(0,0,0,.92)", justifyContent: "center" }}>
          {uri ? <Image source={{ uri }} style={{ width: "100%", height: "100%" }} resizeMode="contain" /> : null}
        </Pressable>
      </Modal>
    </View>
  );
}
export { Btn };
