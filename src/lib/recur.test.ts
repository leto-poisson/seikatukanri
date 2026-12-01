// 実行: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { describe, nextAfter, occursOn, weekKeys } from "./recur";

test("繰り返しなし", () => {
  assert.ok(occursOn("2026-12-05", { freq: "none" }, "2026-12-05"));
  assert.ok(!occursOn("2026-12-05", { freq: "none" }, "2026-12-06"));
  assert.equal(nextAfter("2026-12-05", { freq: "none" }, "2026-12-05"), null);
});
test("毎日・3日ごと・終了日", () => {
  assert.equal(nextAfter("2026-12-01", { freq: "daily", interval: 3 }, "2026-12-01"), "2026-12-04");
  assert.equal(nextAfter("2026-12-01", { freq: "daily", until: "2026-12-02" }, "2026-12-02"), null);
});
test("毎週 土曜 / 隔週 月水", () => {
  assert.equal(nextAfter("2026-12-05", { freq: "weekly" }, "2026-12-05"), "2026-12-12");
  const r = { freq: "weekly" as const, interval: 2, byDay: [1, 3] };
  assert.equal(nextAfter("2026-11-30", r, "2026-11-30"), "2026-12-02");
  assert.equal(nextAfter("2026-11-30", r, "2026-12-02"), "2026-12-14");
});
test("毎月13日 / 第2土曜 / 31日がない月は飛ばす", () => {
  assert.equal(nextAfter("2026-06-13", { freq: "monthly" }, "2026-06-13"), "2026-07-13");
  assert.equal(nextAfter("2026-06-13", { freq: "monthly", monthMode: "weekday" }, "2026-06-13"), "2026-07-11");
  assert.equal(nextAfter("2026-01-31", { freq: "monthly" }, "2026-01-31"), "2026-03-31");
});
test("毎年・説明文・週◯回", () => {
  assert.equal(nextAfter("2026-06-13", { freq: "yearly" }, "2026-06-13"), "2027-06-13");
  assert.equal(describe("2026-06-13", { freq: "monthly", monthMode: "weekday" }), "毎月 第2土曜");
  assert.equal(describe(null, { freq: "weeklyCount", count: 3 }), "週3回");
  assert.ok(!occursOn("2026-12-01", { freq: "weeklyCount", count: 3 }, "2026-12-01"));
});
test("週は月曜はじまり", () => {
  assert.deepEqual(weekKeys("2026-12-06"), ["2026-11-30", "2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04", "2026-12-05", "2026-12-06"]);
});
