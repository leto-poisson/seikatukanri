// 通知（iPhone版）: 端末にあらかじめ予約するので、アプリを閉じていても鳴る
import * as Notifications from "expo-notifications";
import { upcomingFires } from "./alerts";

// iOSが同時に予約できるローカル通知は64件まで（Appleの仕様）。直近のものから60件だけ予約する
const LIMIT = 60;

export function initNotifications() {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
  });
}

export async function permissionText() {
  const p = await Notifications.getPermissionsAsync();
  return p.granted ? "通知は許可されています（アプリを閉じていても鳴ります）" : p.canAskAgain ? "まだ許可していません" : "通知がオフです（設定アプリ → 通知 で許可）";
}
export async function askPermission() {
  const p = await Notifications.getPermissionsAsync();
  if (p.granted || !p.canAskAgain) return p.granted;
  return (await Notifications.requestPermissionsAsync({ ios: { allowAlert: true, allowBadge: false, allowSound: true } })).granted;
}

let timer: ReturnType<typeof setTimeout> | undefined;
/** データが変わったら予約をまとめて作り直す */
export function reschedule() {
  clearTimeout(timer);
  timer = setTimeout(async () => {
    try {
      if (!(await Notifications.getPermissionsAsync()).granted) return;
      await Notifications.cancelAllScheduledNotificationsAsync();
      const now = Date.now();
      for (const f of upcomingFires(now + 5000, now + 60 * 86400000).slice(0, LIMIT)) {
        await Notifications.scheduleNotificationAsync({
          content: { title: f.title, body: f.body, sound: true },
          trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: new Date(f.when) },
        });
      }
    } catch (e) { console.warn("reschedule failed", e); }
  }, 800);
}
export const canNotifyWhenClosed = true;
