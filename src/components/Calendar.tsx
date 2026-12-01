// 月カレンダー（月曜はじまり）
import React from "react";
import { Pressable, Text, View } from "react-native";
import { addDays, fmt, occursOn, parse, todayKey } from "../lib/recur";
import { all } from "../lib/store";
import type { Block, Todo } from "../lib/types";
import { Btn, useTheme } from "./ui";

export function Calendar({ month, setMonth, sel, setSel }: { month: string; setMonth: (m: string) => void; sel: string; setSel: (k: string) => void }) {
  const c = useTheme();
  const [y, m] = month.split("-").map(Number), first = parse(month + "-01");
  const start = addDays(month + "-01", -((first.getDay() + 6) % 7)), today = todayKey();
  const todos = all<Todo>("todo").filter((t) => !t.done && t.due), blocks = all<Block>("block");
  const shift = (n: number) => { const d = parse(month + "-01"); d.setMonth(d.getMonth() + n); setMonth(fmt(d).slice(0, 7)); };
  const hd = ["月", "火", "水", "木", "金", "土", "日"];
  return (
    <View>
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
        <Btn title="◀" kind="ghost" small onPress={() => shift(-1)} testID="mPrev" />
        <Text style={{ color: c.ink, fontSize: 17, fontWeight: "700" }}>{y}年{m}月</Text>
        <Btn title="▶" kind="ghost" small onPress={() => shift(1)} testID="mNext" />
      </View>
      <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
        {hd.map((w, i) => <Text key={w} style={{ width: "14.2857%", textAlign: "center", fontSize: 12, paddingVertical: 4, color: i === 5 ? "#3b82f6" : i === 6 ? "#ef4444" : c.sub }}>{w}</Text>)}
        {[...Array(42)].map((_, i) => {
          const k = addDays(start, i), d = parse(k), dow = d.getDay(), isSel = k === sel;
          const n = todos.filter((t) => occursOn(t.due, t.repeat, k)).length, nb = blocks.some((b) => b.date === k);
          const col = isSel ? "#fff" : dow === 0 ? "#ef4444" : dow === 6 ? "#3b82f6" : c.ink;
          return (
            <Pressable key={k} testID={k === today ? "calToday" : "calDay"} onPress={() => setSel(k)}
              style={{ width: "14.2857%", minHeight: 48, paddingVertical: 6, borderRadius: 10, alignItems: "center", opacity: k.slice(0, 7) !== month ? 0.35 : 1,
                backgroundColor: isSel ? c.acc : "transparent", borderWidth: k === today && !isSel ? 2 : 0, borderColor: c.acc }}>
              <Text style={{ color: col, fontSize: 15 }}>{d.getDate()}</Text>
              <View style={{ flexDirection: "row", gap: 2, marginTop: 3, minHeight: 6 }}>
                {[...Array(Math.min(n, 3))].map((_, j) => <View key={j} style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: isSel ? "#fff" : c.acc }} />)}
                {nb ? <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: isSel ? "#fff" : "#9ca3af" }} /> : null}
              </View>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
