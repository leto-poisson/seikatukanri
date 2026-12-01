import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
// index.html に埋め込まれた繰り返し計算のコードを取り出して検証する
const html = readFileSync(new URL("../../web/index.html", import.meta.url), "utf8");
const code = html.match(/<script id="recur">([\s\S]*?)<\/script>/)[1];
const ctx = {}; vm.runInNewContext(code, ctx);
const R = ctx.Recur;

test("繰り返しなし", () => {
  assert.ok(R.occursOn("2026-12-05", { freq: "none" }, "2026-12-05"));
  assert.ok(!R.occursOn("2026-12-05", { freq: "none" }, "2026-12-06"));
  assert.equal(R.nextAfter("2026-12-05", { freq: "none" }, "2026-12-05"), null);
});
test("毎日・3日ごと・期限", () => {
  assert.equal(R.nextAfter("2026-12-01", { freq: "daily", interval: 3 }, "2026-12-01"), "2026-12-04");
  assert.equal(R.nextAfter("2026-12-01", { freq: "daily", until: "2026-12-02" }, "2026-12-02"), null);
});
test("毎週 土曜 / 隔週 月水", () => {
  // 2026-12-05 は土曜
  assert.equal(R.nextAfter("2026-12-05", { freq: "weekly" }, "2026-12-05"), "2026-12-12");
  const r = { freq: "weekly", interval: 2, byDay: [1, 3] };   // 開始 2026-11-30(月)
  assert.equal(R.nextAfter("2026-11-30", r, "2026-11-30"), "2026-12-02");
  assert.equal(R.nextAfter("2026-11-30", r, "2026-12-02"), "2026-12-14");
});
test("毎月13日 / 毎月 第2土曜 / 31日はない月を飛ばす", () => {
  assert.equal(R.nextAfter("2026-06-13", { freq: "monthly" }, "2026-06-13"), "2026-07-13");
  assert.equal(R.nextAfter("2026-06-13", { freq: "monthly", monthMode: "weekday" }, "2026-06-13"), "2026-07-11"); // 第2土曜
  assert.equal(R.nextAfter("2026-01-31", { freq: "monthly" }, "2026-01-31"), "2026-03-31");
});
test("毎年", () => {
  assert.equal(R.nextAfter("2026-06-13", { freq: "yearly" }, "2026-06-13"), "2027-06-13");
  assert.equal(R.describe("2026-06-13", { freq: "monthly", monthMode: "weekday" }), "毎月 第2土曜");
});
