// 日付・時刻の入力（Web版: ブラウザ標準の入力欄）
import React from "react";
import { View } from "react-native";
import { Btn, useTheme } from "./ui";

type P = { value: string | null; onChange: (v: string | null) => void; clearable?: boolean; testID?: string };

function Native({ type, value, onChange, testID }: { type: "date" | "time"; value: string; onChange: (v: string) => void; testID?: string }) {
  const c = useTheme();
  return React.createElement("input", {
    type, value, step: type === "time" ? 300 : undefined, "data-testid": testID,
    onChange: (e: any) => onChange(e.target.value),
    style: { background: c.bg, color: c.ink, border: `1px solid ${c.line}`, borderRadius: 8, padding: 8, font: "inherit", fontSize: 15, colorScheme: "light dark" },
  });
}
export function DateField({ value, onChange, clearable, testID }: P) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
      <Native type="date" value={value || ""} onChange={(v) => onChange(v || null)} testID={testID} />
      {clearable && value ? <Btn title="なし" kind="ghost" small onPress={() => onChange(null)} /> : null}
    </View>
  );
}
export function TimeField({ value, onChange, clearable, testID }: P) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
      <Native type="time" value={value || ""} onChange={(v) => onChange(v || null)} testID={testID} />
      {clearable && value ? <Btn title="なし" kind="ghost" small onPress={() => onChange(null)} /> : null}
    </View>
  );
}
