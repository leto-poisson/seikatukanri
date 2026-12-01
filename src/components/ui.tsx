// 共通の見た目部品
import React, { createContext, useContext } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View, useColorScheme, type StyleProp, type TextStyle, type ViewStyle } from "react-native";

const light = { bg: "#f4f5f7", card: "#ffffff", ink: "#1f2a37", sub: "#6b7280", line: "#e5e7eb", acc: "#0ea5e9", warn: "#dc2626", free: "#d1d5db" };
const dark = { bg: "#0b0f17", card: "#1a2130", ink: "#f3f4f6", sub: "#9ca3af", line: "#2d3748", acc: "#38bdf8", warn: "#f87171", free: "#374151" };
export type Theme = typeof light;
export const useTheme = (): Theme => (useColorScheme() === "dark" ? dark : light);

export function Card({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  const c = useTheme();
  return <View style={[{ backgroundColor: c.card, borderColor: c.line, borderWidth: 1, borderRadius: 14, padding: 14, marginVertical: 6 }, style]}>{children}</View>;
}
export function H({ children, right }: { children: React.ReactNode; right?: React.ReactNode }) {
  const c = useTheme();
  return <View style={[s.row, { justifyContent: "space-between", marginBottom: 10 }]}><Text style={{ color: c.ink, fontSize: 15, fontWeight: "700", flexShrink: 1 }}>{children}</Text>{right}</View>;
}
export function T({ children, sub, style, ...p }: { children?: React.ReactNode; sub?: boolean; style?: StyleProp<TextStyle>; numberOfLines?: number }) {
  const c = useTheme();
  return <Text {...p} style={[{ color: sub ? c.sub : c.ink, fontSize: sub ? 12 : 15 }, style]}>{children}</Text>;
}
export function Btn({ title, onPress, kind = "main", small, disabled, testID }: { title: string; onPress: () => void; kind?: "main" | "ghost" | "danger"; small?: boolean; disabled?: boolean; testID?: string }) {
  const c = useTheme();
  const bg = kind === "main" ? c.acc : kind === "danger" ? c.warn : "transparent";
  return (
    <Pressable testID={testID} accessibilityRole="button" disabled={disabled} onPress={onPress}
      style={({ pressed }) => ({ backgroundColor: bg, borderRadius: 10, paddingVertical: small ? 5 : 10, paddingHorizontal: small ? 10 : 16, borderWidth: kind === "ghost" ? 1 : 0, borderColor: c.line, opacity: disabled ? 0.5 : pressed ? 0.7 : 1 })}>
      <Text style={{ color: kind === "ghost" ? c.sub : "#fff", fontWeight: kind === "ghost" ? "400" : "700", fontSize: small ? 13 : 15 }}>{title}</Text>
    </Pressable>
  );
}
export function Chip({ title, on, onPress, color, testID }: { title: string; on?: boolean; onPress: () => void; color?: string; testID?: string }) {
  const c = useTheme();
  return (
    <Pressable testID={testID} accessibilityRole="button" onPress={onPress}
      style={{ flexDirection: "row", alignItems: "center", gap: 5, borderRadius: 999, paddingVertical: 6, paddingHorizontal: 12, borderWidth: 1, borderColor: on ? c.acc : c.line, backgroundColor: on ? c.acc : c.bg }}>
      {color ? <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: color }} /> : null}
      <Text style={{ color: on ? "#fff" : c.ink, fontSize: 13 }}>{title}</Text>
    </Pressable>
  );
}
export function Check({ on, color, onPress, testID }: { on: boolean; color?: string; onPress: () => void; testID?: string }) {
  const c = useTheme(), col = color || c.acc;
  return (
    <Pressable testID={testID} accessibilityRole="checkbox" accessibilityState={{ checked: on }} onPress={onPress} hitSlop={8}
      style={{ width: 26, height: 26, borderRadius: 13, borderWidth: 2, borderColor: col, backgroundColor: on ? col : "transparent", alignItems: "center", justifyContent: "center" }}>
      {on ? <Text style={{ color: "#fff", fontSize: 14 }}>✓</Text> : null}
    </Pressable>
  );
}
export function Field({ label, children }: { label?: string; children: React.ReactNode }) {
  const c = useTheme();
  return <View style={{ marginVertical: 8 }}>{label ? <Text style={{ color: c.sub, fontSize: 13, marginBottom: 6 }}>{label}</Text> : null}{children}</View>;
}
export function Input(p: React.ComponentProps<typeof TextInput>) {
  const c = useTheme();
  return <TextInput placeholderTextColor={c.sub} {...p} style={[{ backgroundColor: c.bg, borderColor: c.line, borderWidth: 1, borderRadius: 8, padding: 10, color: c.ink, fontSize: 15 }, p.style]} />;
}
export const Row = ({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) => <View style={[s.row, { flexWrap: "wrap", gap: 8 }, style]}>{children}</View>;
export const Dot = ({ color, size = 10 }: { color: string; size?: number }) => <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: color }} />;
export function Divider() { const c = useTheme(); return <View style={{ height: 1, backgroundColor: c.line }} />; }

/** 下から出る編集シート */
export function Sheet({ visible, title, onClose, children }: { visible: boolean; title: string; onClose: () => void; children: React.ReactNode }) {
  const c = useTheme();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={{ flex: 1, backgroundColor: "rgba(0,0,0,.45)" }} onPress={onClose} />
      <View style={{ position: "absolute", left: 0, right: 0, bottom: 0, maxHeight: "92%", alignItems: "center" }}>
        <View style={{ backgroundColor: c.card, borderTopLeftRadius: 18, borderTopRightRadius: 18, width: "100%", maxWidth: 560, maxHeight: "100%", flexShrink: 1 }}>
          <View style={[s.row, { justifyContent: "space-between", padding: 16, paddingBottom: 6 }]}>
            <Text style={{ color: c.ink, fontSize: 18, fontWeight: "700" }}>{title}</Text>
            <Btn title="閉じる" kind="ghost" small onPress={onClose} testID="close" />
          </View>
          <ScrollView style={{ flexShrink: 1 }} keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 16, paddingTop: 4, paddingBottom: 40 }}>{children}</ScrollView>
        </View>
      </View>
    </Modal>
  );
}

// ---- 文字入力のダイアログ（Web・iPhone共通。window.prompt はiPhoneで使えないため自作） ----
type Ask = { title: string; initial: string; resolve: (v: string | null) => void } | null;
const AskCtx = createContext<(title: string, initial?: string) => Promise<string | null>>(async () => null);
export const useAskText = () => useContext(AskCtx);
export function AskTextHost({ children }: { children: React.ReactNode }) {
  const [ask, setAsk] = React.useState<Ask>(null);
  const [val, setVal] = React.useState("");
  const open = React.useCallback((title: string, initial = "") => new Promise<string | null>((resolve) => { setVal(initial); setAsk({ title, initial, resolve }); }), []);
  const done = (v: string | null) => { ask?.resolve(v); setAsk(null); };
  return (
    <AskCtx.Provider value={open}>
      {children}
      <Sheet visible={!!ask} title={ask?.title || ""} onClose={() => done(null)}>
        <Input testID="askInput" value={val} onChangeText={setVal} autoFocus onSubmitEditing={() => done(val)} />
        <Row style={{ marginTop: 12 }}><Btn testID="askOk" title="OK" onPress={() => done(val)} /></Row>
      </Sheet>
    </AskCtx.Provider>
  );
}

export const s = StyleSheet.create({ row: { flexDirection: "row", alignItems: "center" } });
