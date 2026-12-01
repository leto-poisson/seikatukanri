// 4つの画面: 予定（円グラフ）・カレンダー・ToDo・設定
import React, { useEffect, useState } from "react";
import { Platform, Pressable, Text, View } from "react-native";
import { addDays, parse, todayKey, W } from "./lib/recur";
import { all, db, get, put, putRaw, commit, removeRaw, resetLocal, applyRemote, setMeta } from "./lib/store";
import { applyTemplate, blocksOn, isOpen, saveTemplate, todosDueOn } from "./lib/todo";
import { COLORS, type Block, type List, type Template, type Todo } from "./lib/types";
import { askPermission, permissionText } from "./lib/notify";
import { confirmAsk, notice } from "./lib/dialogs";
import { connect, isSyncing, scheduleSync, sync } from "./lib/sync";
import { dateLabel, toHM, uid } from "./lib/time";
import { Calendar } from "./components/Calendar";
import { Pie } from "./components/Pie";
import { TodoRow } from "./components/Parts";
import { Btn, Card, Chip, Dot, H, Input, Row, T, useAskText, useTheme } from "./components/ui";

export type Open = {
  todo: (t?: Todo | null, init?: Partial<Todo>) => void;
  block: (b?: Block | null, init?: Partial<Block>) => void;
  templates: () => void;
};

/* ================= 予定（円グラフ） ================= */
export function DayScreen({ date, setDate, open }: { date: string; setDate: (d: string) => void; open: Open }) {
  const ask = useAskText(), dow = parse(date).getDay();
  const [, tick] = useState(0);
  useEffect(() => { const i = setInterval(() => tick((n) => n + 1), 60000); return () => clearInterval(i); }, []);   // 現在時刻の針
  const tpls = all<Template>("template").sort((a, b) => Number((b.days || []).includes(dow)) - Number((a.days || []).includes(dow)));
  const apply = async (t: Template) => {
    const n = blocksOn(date).length;
    const replace = n ? await confirmAsk(`この日の予定${n}件を消して「${t.name}」に置き換えますか？\n（キャンセルなら追加のみ）`, "置き換える") : false;
    applyTemplate(t.id, date, replace);
  };
  return (
    <>
      <Card>
        <Row style={{ justifyContent: "space-between", flexWrap: "nowrap" }}>
          <Btn testID="dPrev" title="◀" kind="ghost" small onPress={() => setDate(addDays(date, -1))} />
          <T style={{ fontSize: 17, fontWeight: "700" }}>{dateLabel(date)}</T>
          <Btn testID="dNext" title="▶" kind="ghost" small onPress={() => setDate(addDays(date, 1))} />
          <Btn testID="dToday" title="今日へ" small onPress={() => setDate(todayKey())} />
        </Row>
        <Pie blocks={blocksOn(date)} showNow={date === todayKey()} onBlock={(b) => open.block(b)}
          onEmpty={(st) => open.block(null, { date, start: toHM(st), end: toHM(Math.min(st + 60, 1439)) })} />
        <T sub style={{ textAlign: "center" }}>予定をタップで編集 ／ 空いている所をタップでその時刻に追加</T>
      </Card>
      <Card>
        <H right={<Row>
          <Btn testID="saveTpl" small kind="ghost" title="この日をテンプレ化" onPress={async () => {
            if (!blocksOn(date).length) return notice("この日に予定がありません");
            const n = await ask("テンプレート名（例：平日、バイトの日）"); if (n?.trim()) { saveTemplate(n.trim(), date); open.templates(); }
          }} />
          <Btn small kind="ghost" title="管理" onPress={open.templates} />
        </Row>}>テンプレート</H>
        <Row>
          {tpls.length ? tpls.map((t) => { const on = (t.days || []).includes(dow); return <Chip key={t.id} testID="tplChip" on={on} title={t.name + (on ? `（${W[dow]}曜）` : "")} onPress={() => apply(t)} />; })
            : <T sub>「この日をテンプレ化」で定常スケジュールを保存できます</T>}
        </Row>
      </Card>
    </>
  );
}

/* ================= カレンダー ================= */
export function CalScreen({ sel, setSel, open, toDay }: { sel: string; setSel: (k: string) => void; open: Open; toDay: (k: string) => void }) {
  const c = useTheme();
  const [month, setMonth] = useState(sel.slice(0, 7));
  const bl = blocksOn(sel), td = todosDueOn(sel);
  return (
    <>
      <Card><Calendar month={month} setMonth={setMonth} sel={sel} setSel={setSel} /></Card>
      <Card>
        <H right={<Btn small kind="ghost" title="円グラフで見る" onPress={() => toDay(sel)} />}>{dateLabel(sel)}</H>
        {bl.map((b) => (
          <Pressable key={b.id} testID="calBlock" onPress={() => open.block(b)} style={{ flexDirection: "row", gap: 10, paddingVertical: 9, borderBottomWidth: 1, borderColor: c.line, alignItems: "center" }}>
            <View style={{ width: 6, alignSelf: "stretch", borderRadius: 3, backgroundColor: b.color }} />
            <View style={{ flex: 1 }}><T>{b.title}</T><T sub>予定　{b.start}〜{b.end}{b.alerts?.length ? " 🔔" : ""}</T></View>
            <T sub>›</T>
          </Pressable>
        ))}
        {td.map((t) => <TodoRow key={t.id} t={t} onOpen={open.todo} />)}
        {!bl.length && !td.length ? <T sub>この日の予定・締切はありません（＋で追加）</T> : null}
      </Card>
    </>
  );
}

/* ================= ToDo ================= */
export function TodoScreen({ open, curList, setCurList }: { open: Open; curList: string; setCurList: (l: string) => void }) {
  const ask = useAskText();
  const [showDone, setShowDone] = useState(false);
  const lists = all<List>("list").sort((a, b) => (a.order || 0) - (b.order || 0));
  const todos = all<Todo>("todo");
  const cnt = (id: string) => todos.filter((t) => isOpen(t) && (id === "all" || t.listId === id)).length;
  const key = (t: Todo) => (t.repeat?.freq === "weeklyCount" ? "0000" : t.due || "9999") + (t.time || "99");
  const items = todos.filter((t) => (curList === "all" || t.listId === curList) && (showDone || isOpen(t)))
    .sort((a, b) => Number(!isOpen(a)) - Number(!isOpen(b)) || key(a).localeCompare(key(b)));
  const addList = async () => {
    const n = await ask("リスト名（例：仕事、留学関係）"); if (!n?.trim()) return;
    const id = "list:" + uid(); put({ id, type: "list", name: n.trim(), color: COLORS[lists.length % COLORS.length], order: lists.length, updatedAt: 0 } as List); setCurList(id);
  };
  const editList = async () => {
    const l = get<List>(curList); if (!l) return;
    const n = await ask("リスト名を変更（空にすると削除）", l.name); if (n === null) return;
    if (n.trim()) return put({ ...l, name: n.trim() });
    if (curList === "list:default") return notice("最初のリストは消せません");
    if (!(await confirmAsk(`「${l.name}」を削除しますか？中のToDoは「やること」に移ります`, "削除"))) return;
    todos.filter((t) => t.listId === curList).forEach((t) => putRaw({ ...t, listId: "list:default" }));
    removeRaw(curList); commit(); setCurList("all");
  };
  return (
    <>
      <Card>
        <Row>
          <Chip testID="list-all" title={`すべて ${cnt("all")}`} on={curList === "all"} onPress={() => setCurList("all")} />
          {lists.map((l) => <Chip key={l.id} title={`${l.name} ${cnt(l.id) || ""}`} color={l.color} on={curList === l.id} onPress={() => setCurList(l.id)} />)}
          <Chip testID="addList" title="＋リスト" onPress={addList} />
          {curList !== "all" ? <Chip title="リストを編集" onPress={editList} /> : null}
        </Row>
      </Card>
      <Card>
        <H right={<Btn small kind="ghost" title={showDone ? "完了を隠す" : "完了を表示"} onPress={() => setShowDone(!showDone)} />}>{curList === "all" ? "すべて" : get<List>(curList)?.name || ""}</H>
        {items.length ? items.map((t) => <TodoRow key={t.id} t={t} onOpen={open.todo} />) : <T sub>ToDoなし。右下の＋で追加</T>}
      </Card>
    </>
  );
}

/* ================= 設定 ================= */
export function SettingsScreen() {
  const m = db().meta;
  const [url, setUrl] = useState(m.server), [tok, setTok] = useState(m.token), [perm, setPerm] = useState("");
  useEffect(() => { permissionText().then(setPerm); }, []);
  const pending = m.dirty.length + db().local.pendingImgs.length;
  const status = !m.server ? "未設定。データはこの端末だけに保存中" :
    (isSyncing() ? "同期中… " : "") + (m.lastOk ? `最終同期: ${new Date(m.lastOk).toLocaleString("ja-JP")}` : "まだ同期していません") + (pending ? ` ／ 未送信 ${pending}件` : "") + (m.err ? ` ／ ${m.err}` : "");
  const saveSrv = () => {
    const u = url.trim(), t = tok.trim();
    if (u && !/^https:\/\//.test(u) && !/^http:\/\/localhost(:\d+)?/.test(u)) return notice("URLは https:// で始まるものを入れてください");
    if (t && t.length < 32) return notice("合言葉は32文字以上です");
    connect(u, t);
  };
  return (
    <>
      <Card>
        <H>リマインド</H>
        <T sub>{perm}</T>
        <Row style={{ marginTop: 8 }}><Btn small title="通知を許可" onPress={async () => { await askPermission(); setPerm(await permissionText()); }} /></Row>
        {Platform.OS === "web" ? <T sub style={{ marginTop: 8 }}>Web版の通知はアプリを開いている間だけ鳴ります。確実に鳴らしたいものは編集画面の「標準カレンダーに登録」を使うか、iPhone版を使ってください。</T> : null}
      </Card>
      <Card>
        <H>クラウド同期</H>
        <Input testID="srvUrl" placeholder="https://xxxx.execute-api.ap-northeast-1.amazonaws.com" value={url} onChangeText={setUrl} autoCapitalize="none" autoCorrect={false} />
        <Input testID="srvTok" placeholder="合言葉（32文字以上）" value={tok} onChangeText={setTok} secureTextEntry autoCapitalize="none" style={{ marginTop: 8 }} />
        <Row style={{ marginTop: 8 }}><Btn testID="srvSave" title="保存して同期" onPress={saveSrv} /><Btn testID="syncNow" title="今すぐ同期" kind="ghost" onPress={() => sync()} /></Row>
        <T sub style={{ marginTop: 8, color: m.err ? "#dc2626" : undefined }}>{status}</T>
      </Card>
      {Platform.OS === "web" ? <Backup /> : null}
      <Card>
        <H>この端末のデータを消す</H>
        <T sub>サーバー側は残り、次の同期で戻ってきます。</T>
        <Row style={{ marginTop: 8 }}><Btn small kind="danger" title="消す" onPress={async () => { if (await confirmAsk("この端末のデータを消しますか？", "消す")) { resetLocal({ server: m.server, token: m.token }); scheduleSync(100); } }} /></Row>
      </Card>
    </>
  );
}

function Backup() {
  const m = db().meta;
  const exp = () => {
    setMeta({ lastExport: new Date().toISOString() });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([JSON.stringify({ format: "seikatsu-v3", recs: db().recs })], { type: "application/json" }));
    a.download = `seikatsu-${todayKey()}.json`; a.click();
  };
  const imp = () => {
    const i = document.createElement("input"); i.type = "file"; i.accept = ".json,application/json";
    i.onchange = async () => {
      try {
        const inc = JSON.parse(await i.files![0].text()); if (inc.format !== "seikatsu-v3") throw 0;
        let n = 0; for (const r of Object.values<any>(inc.recs)) if (applyRemote(r)) { db().meta.dirty.push(r.id); n++; }
        commit(); scheduleSync(100); notice(`${n}件を取り込みました`);
      } catch { notice("このファイルは読み込めません"); }
    };
    i.click();
  };
  return (
    <Card>
      <H>バックアップ（ファイル）</H>
      <Row><Btn small kind="ghost" title="書き出し(.json)" onPress={exp} /><Btn small kind="ghost" title="読み込み" onPress={imp} /></Row>
      <T sub style={{ marginTop: 8 }}>{m.lastExport ? `最終書き出し: ${new Date(m.lastExport).toLocaleString("ja-JP")}` : "画像はファイルに含まれません（サーバーに保存されます）"}</T>
    </Card>
  );
}
export { Dot };
