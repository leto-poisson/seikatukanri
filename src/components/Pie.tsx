// 1日の円グラフ。タップ位置の角度から「どの予定か / 空き時間か」を判定する（iPhone・Webで同じ動き）
import React, { useRef, useState } from "react";
import { Platform, Pressable } from "react-native";
import Svg, { Circle, G, Line, Path, Text as SvgText } from "react-native-svg";
import type { Block } from "../lib/types";
import { durMin, fmtDur, nowMin, toHM, toMin } from "../lib/time";
import { useTheme } from "./ui";

const R = 110, VB = 260;
const pt = (min: number, r: number): [number, number] => { const a = (min / 1440) * 2 * Math.PI - Math.PI / 2; return [r * Math.cos(a), r * Math.sin(a)]; };

export function Pie({ blocks, showNow, onBlock, onEmpty }: { blocks: Block[]; showNow: boolean; onBlock: (b: Block) => void; onEmpty: (startMin: number) => void }) {
  const c = useTheme();
  const [size, setSize] = useState(300);
  const ref = useRef<any>(null);
  const press = (e: any) => {
    let { locationX, locationY } = e.nativeEvent;
    if (Platform.OS === "web" || locationX == null) {   // Web版はタップ位置を画面座標から計算する
      const r = (ref.current as any).getBoundingClientRect();
      locationX = e.nativeEvent.clientX - r.left; locationY = e.nativeEvent.clientY - r.top;
    }
    if (!Number.isFinite(locationX) || !Number.isFinite(locationY)) return;
    const x = (locationX / size) * VB - VB / 2, y = (locationY / size) * VB - VB / 2;
    if (Math.hypot(x, y) > R + 4) return;
    let a = Math.atan2(y, x) + Math.PI / 2; if (a < 0) a += 2 * Math.PI;
    const m = (a / (2 * Math.PI)) * 1440;
    const hit = blocks.find((b) => { const st = toMin(b.start), d = durMin(b); return ((m - st + 1440) % 1440) < d; });
    hit ? onBlock(hit) : onEmpty(Math.floor(m / 30) * 30);
  };
  const nm = nowMin();
  return (
    <Pressable ref={ref} testID="pie" onPress={press} onLayout={(e) => setSize(e.nativeEvent.layout.width)} style={{ width: "100%", maxWidth: 440, aspectRatio: 1, alignSelf: "center" }}>
      <Svg width="100%" height="100%" viewBox={`${-VB / 2} ${-VB / 2} ${VB} ${VB}`} pointerEvents="none">
        <Circle r={R} fill={c.free} />
        {blocks.map((b) => {
          const st = toMin(b.start), d = durMin(b);
          if (d >= 1440) return <Circle key={b.id} r={R} fill={b.color} />;
          const [x1, y1] = pt(st, R), [x2, y2] = pt(st + d, R);
          return <Path key={b.id} testID="slice" d={`M0 0L${x1.toFixed(2)} ${y1.toFixed(2)}A${R} ${R} 0 ${d > 720 ? 1 : 0} 1 ${x2.toFixed(2)} ${y2.toFixed(2)}Z`} fill={b.color} stroke={c.card} strokeWidth={0.6} />;
        })}
        {blocks.filter((b) => durMin(b) >= 30).map((b) => {
          const d = durMin(b), [x, y] = pt(toMin(b.start) + d / 2, R * 0.66), fs = d >= 90 ? 9 : 7;
          const t = (b.title.length > 8 ? b.title.slice(0, 8) + "…" : b.title) + (b.alerts?.length ? "🔔" : "");
          return (
            <G key={"t" + b.id}>
              <SvgText x={x} y={y} fontSize={fs} fill="#fff" textAnchor="middle" fontWeight="700">{t}</SvgText>
              <SvgText x={x} y={y + fs + 1} fontSize={fs - 1.5} fill="#fff" textAnchor="middle">{fmtDur(d)}</SvgText>
            </G>
          );
        })}
        {[...Array(24)].map((_, h) => {
          const [a, b] = pt(h * 60, R), [cx, cy] = pt(h * 60, R - 5), [tx, ty] = pt(h * 60, R + 11);
          return (
            <G key={"h" + h}>
              <Line x1={a} y1={b} x2={cx} y2={cy} stroke={c.card} strokeWidth={1} />
              <SvgText x={tx} y={ty + 3} fontSize={8} fill={c.sub} textAnchor="middle">{h}</SvgText>
            </G>
          );
        })}
        {showNow ? (
          <G>
            <Line x1={0} y1={0} x2={pt(nm, R)[0]} y2={pt(nm, R)[1]} stroke={c.ink} strokeWidth={1.5} />
            <Circle r={3} fill={c.ink} />
            <SvgText y={-8} fontSize={14} fontWeight="700" fill={c.card} stroke={c.card} strokeWidth={3} textAnchor="middle">{toHM(nm)}</SvgText>
            <SvgText y={-8} fontSize={14} fontWeight="700" fill={c.ink} textAnchor="middle">{toHM(nm)}</SvgText>
          </G>
        ) : null}
      </Svg>
    </Pressable>
  );
}
