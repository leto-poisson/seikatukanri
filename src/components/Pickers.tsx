// 日付・時刻の入力（iPhone版: iOS標準のピッカー）
import DateTimePicker from "@react-native-community/datetimepicker";
import React from "react";
import { View } from "react-native";
import { fmt, parse, pad, todayKey } from "../lib/recur";
import { Btn } from "./ui";

type P = { value: string | null; onChange: (v: string | null) => void; clearable?: boolean; testID?: string };

export function DateField({ value, onChange, clearable }: P) {
  if (!value) return <Btn title="日付を設定" kind="ghost" small onPress={() => onChange(todayKey())} />;
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
      <DateTimePicker value={parse(value)} mode="date" display="compact" locale="ja-JP" onChange={(_, d) => d && onChange(fmt(d))} />
      {clearable ? <Btn title="なし" kind="ghost" small onPress={() => onChange(null)} /> : null}
    </View>
  );
}
export function TimeField({ value, onChange, clearable }: P) {
  if (!value) return <Btn title="時刻を設定" kind="ghost" small onPress={() => onChange("09:00")} />;
  const d = new Date(); const [h, m] = value.split(":").map(Number); d.setHours(h, m, 0, 0);
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
      <DateTimePicker value={d} mode="time" display="compact" minuteInterval={5} locale="ja-JP" onChange={(_, t) => t && onChange(`${pad(t.getHours())}:${pad(t.getMinutes())}`)} />
      {clearable ? <Btn title="なし" kind="ghost" small onPress={() => onChange(null)} /> : null}
    </View>
  );
}
