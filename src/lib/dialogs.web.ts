// 確認ダイアログ（Web版）
export const confirmAsk = async (msg: string, _ok = "OK") => window.confirm(msg);
export const notice = (msg: string) => window.alert(msg);
