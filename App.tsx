import { StatusBar } from "expo-status-bar";
import React, { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, AppState, Platform, Pressable, ScrollView, Text, View } from "react-native";
import { SafeAreaProvider, useSafeAreaInsets } from "react-native-safe-area-context";
import { todayKey } from "./src/lib/recur";
import { db, isLoaded, load, onChange, useDB } from "./src/lib/store";
import { initNotifications, reschedule } from "./src/lib/notify";
import { isSyncing, scheduleSync, sync } from "./src/lib/sync";
import type { Block, Todo } from "./src/lib/types";
import { BlockEditor, TemplateManager, TodoEditor } from "./src/components/Editors";
import { AskTextHost, Btn, Row, Sheet, useTheme } from "./src/components/ui";
import { CalScreen, DayScreen, SettingsScreen, TodoScreen, type Open } from "./src/Screens";

type Tab = "day" | "cal" | "todo" | "set";
type Edit = { kind: "todo"; todo?: Todo | null; init?: Partial<Todo> } | { kind: "block"; block?: Block | null; init?: Partial<Block> } | { kind: "tpl" } | { kind: "add"; date: string } | null;
const TABS: [Tab, string, string][] = [["day", "◐", "予定"], ["cal", "▦", "カレンダー"], ["todo", "✓", "ToDo"], ["set", "⚙", "設定"]];

export default function App() {
  return <SafeAreaProvider><AskTextHost><Main /></AskTextHost></SafeAreaProvider>;
}

function Main() {
  useDB();
  const c = useTheme(), ins = useSafeAreaInsets();
  const [tab, setTab] = useState<Tab>("day");
  const [date, setDate] = useState(todayKey());
  const [calSel, setCalSel] = useState(todayKey());
  const [curList, setCurList] = useState("all");
  const [edit, setEdit] = useState<Edit>(null);

  useEffect(() => {
    initNotifications();
    load().then(() => { reschedule(); sync(); });
    const off = onChange(() => { reschedule(); scheduleSync(); });
    const i = setInterval(() => sync(), 60000);
    const sub = AppState.addEventListener("change", (s) => { if (s === "active") { sync(); reschedule(); } });
    if (Platform.OS === "web" && "serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("sw.js").catch(() => {});
    if (Platform.OS === "web") window.addEventListener("online", () => scheduleSync(100));
    return () => { off(); clearInterval(i); sub.remove(); };
  }, []);

  const open: Open = useMemo(() => ({
    todo: (todo, init) => setEdit({ kind: "todo", todo, init }),
    block: (block, init) => setEdit({ kind: "block", block, init }),
    templates: () => setEdit({ kind: "tpl" }),
  }), []);
  const fab = () => {
    if (tab === "day") open.block(null, { date });
    else if (tab === "todo") open.todo(null, { listId: curList !== "all" ? curList : "list:default" });
    else setEdit({ kind: "add", date: calSel });
  };
  const m = db().meta, pending = m.dirty.length + db().local.pendingImgs.length;
  const syncLabel = !m.server ? "" : isSyncing() ? "⟳ 同期中" : m.err ? "⚠ 同期エラー" : pending ? `↑${pending}` : "✓ 同期済み";
  const title = TABS.find((t) => t[0] === tab)![2];

  if (!isLoaded()) return <View style={{ flex: 1, backgroundColor: c.bg, justifyContent: "center" }}><ActivityIndicator /></View>;
  return (
    <View style={{ flex: 1, backgroundColor: c.bg, paddingTop: ins.top }}>
      <StatusBar style="auto" />
      <View style={{ width: "100%", maxWidth: 760, alignSelf: "center", flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingHorizontal: 16, paddingTop: 10 }}>
        <Text style={{ color: c.ink, fontSize: 20, fontWeight: "700" }}>{title}</Text>
        <Text style={{ color: m.err ? c.warn : c.sub, fontSize: 13 }}>{syncLabel}</Text>
      </View>
      <ScrollView contentContainerStyle={{ width: "100%", maxWidth: 760, alignSelf: "center", padding: 12, paddingBottom: 110 }}>
        {tab === "day" ? <DayScreen date={date} setDate={setDate} open={open} /> : null}
        {tab === "cal" ? <CalScreen sel={calSel} setSel={setCalSel} open={open} toDay={(k) => { setDate(k); setTab("day"); }} /> : null}
        {tab === "todo" ? <TodoScreen open={open} curList={curList} setCurList={setCurList} /> : null}
        {tab === "set" ? <SettingsScreen /> : null}
      </ScrollView>
      {tab !== "set" ? (
        <Pressable testID="fab" onPress={fab} style={{ position: "absolute", right: 18, bottom: 78 + ins.bottom, width: 58, height: 58, borderRadius: 29, backgroundColor: c.acc, alignItems: "center", justifyContent: "center", shadowColor: "#000", shadowOpacity: 0.25, shadowRadius: 8, elevation: 4 }}>
          <Text style={{ color: "#fff", fontSize: 30, lineHeight: 34 }}>＋</Text>
        </Pressable>
      ) : null}
      <View style={{ position: "absolute", left: 0, right: 0, bottom: 0, flexDirection: "row", backgroundColor: c.card, borderTopWidth: 1, borderColor: c.line, paddingBottom: ins.bottom }}>
        {TABS.map(([k, icon, label]) => (
          <Pressable key={k} testID={`tab-${k}`} onPress={() => setTab(k)} style={{ flex: 1, alignItems: "center", paddingVertical: 8 }}>
            <Text style={{ fontSize: 20, color: tab === k ? c.acc : c.sub }}>{icon}</Text>
            <Text style={{ fontSize: 11, fontWeight: "600", color: tab === k ? c.acc : c.sub }}>{label}</Text>
          </Pressable>
        ))}
      </View>

      {edit?.kind === "todo" ? <TodoEditor todo={edit.todo} init={edit.init} onClose={() => setEdit(null)} /> : null}
      {edit?.kind === "block" ? <BlockEditor block={edit.block} init={edit.init} onClose={() => setEdit(null)} /> : null}
      {edit?.kind === "tpl" ? <TemplateManager onClose={() => setEdit(null)} /> : null}
      {edit?.kind === "add" ? (
        <AddChooser date={edit.date} onBlock={() => setEdit({ kind: "block", init: { date: edit.date } })} onTodo={() => setEdit({ kind: "todo", init: { due: edit.date } })} onClose={() => setEdit(null)} />
      ) : null}
    </View>
  );
}

function AddChooser({ date, onBlock, onTodo, onClose }: { date: string; onBlock: () => void; onTodo: () => void; onClose: () => void }) {
  return (
    <Sheet visible title={`${date.slice(5).replace("-", "/")}に追加`} onClose={onClose}>
      <Row><Btn testID="addBlock" title="予定（円グラフ）" onPress={onBlock} /><Btn testID="addTodo" title="ToDo（締切）" onPress={onTodo} /></Row>
    </Sheet>
  );
}
