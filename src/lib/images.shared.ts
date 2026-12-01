import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import * as ImagePicker from "expo-image-picker";

/** 写真を選ぶ（スマホは写真ライブラリ、パソコンはファイル選択） */
export async function pick(limit: number) {
  const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], allowsMultipleSelection: true, selectionLimit: limit, quality: 1 });
  return r.canceled ? [] : r.assets.slice(0, limit);
}
/** 長辺1600pxのJPEGに縮小（通信量と容量の節約） */
export async function compress(asset: { uri: string; width: number; height: number }) {
  const ctx = ImageManipulator.manipulate(asset.uri);
  const w = asset.width || 0, h = asset.height || 0, scale = 1600 / Math.max(w, h);
  if (w && h && scale < 1) ctx.resize({ width: Math.round(w * scale), height: Math.round(h * scale) });   // 縦横とも指定（Web版は片方nullだと失敗する）
  const img = await ctx.renderAsync();
  return img.saveAsync({ format: SaveFormat.JPEG, compress: 0.8 });
}
export const newKey = () => `img/${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}.jpg`;
