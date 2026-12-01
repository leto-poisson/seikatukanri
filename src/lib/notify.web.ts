// 通知（Web版）: ブラウザの仕様上、アプリ（タブ）を開いている間だけ鳴る
import { upcomingFires } from "./alerts";
import { db, setLocal } from "./store";

const supported = () => typeof window !== "undefined" && "Notification" in window;

export function initNotifications() {
  setInterval(check, 20000);
  setTimeout(check, 1500);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) check(); });
}
export async function permissionText() {
  if (!supported()) return "この環境では通知を使えません";
  return { granted: "通知は許可されています（アプリを開いている間だけ鳴ります）", denied: "通知がブロックされています（ブラウザの設定で許可）", default: "まだ許可していません" }[Notification.permission];
}
export async function askPermission() {
  if (!supported()) return false;
  if (Notification.permission === "default") await Notification.requestPermission();
  return Notification.permission === "granted";
}
async function show(title: string, body: string) {
  if (!supported() || Notification.permission !== "granted") return;
  try {
    const reg = await navigator.serviceWorker?.getRegistration();
    if (reg) return void reg.showNotification(title, { body, icon: "icon-192.png" });
    new Notification(title, { body });
  } catch {}
}
function check() {
  const now = Date.now(), fired = { ...db().local.fired };
  for (const f of upcomingFires(now - 30 * 60000, now)) {   // 30分以上前の取りこぼしは鳴らさない
    if (fired[f.key]) continue;
    fired[f.key] = now; show(f.title, f.body);
  }
  for (const [k, v] of Object.entries(fired)) if (now - v > 4 * 86400000) delete fired[k];
  setLocal({ fired });
}
export function reschedule() { check(); }
export const canNotifyWhenClosed = false;
