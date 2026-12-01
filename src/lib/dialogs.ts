// 確認ダイアログ（iPhone版）
import { Alert } from "react-native";

export const confirmAsk = (msg: string, ok = "OK") =>
  new Promise<boolean>((res) => Alert.alert("確認", msg, [{ text: "キャンセル", style: "cancel", onPress: () => res(false) }, { text: ok, style: "destructive", onPress: () => res(true) }], { cancelable: true, onDismiss: () => res(false) }));
export const notice = (msg: string) => Alert.alert("", msg);
