import { test } from "node:test";
import assert from "node:assert/strict";
import { makeHandler } from "../src/handler.mjs";
import { dynamoStore } from "../src/store-dynamo.mjs";
import { memoryStore } from "./memory-store.mjs";
import { mockClient } from "aws-sdk-client-mock";
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient, PutCommand, GetCommand, QueryCommand } from "@aws-sdk/lib-dynamodb";

const TOKEN = "x".repeat(32);
const ev = (method, path, body, token = TOKEN) => ({
  requestContext: { http: { method } },
  rawPath: path,
  headers: { Authorization: `Bearer ${token}` },
  body: body === undefined ? undefined : JSON.stringify(body),
});
const call = async (h, ...a) => {
  const r = await h(ev(...a));
  return { status: r.statusCode, body: JSON.parse(r.body) };
};
const rec = (id, updatedAt, extra = {}) => ({ id, type: "task", updatedAt, text: id, ...extra });

// DynamoDB を最小限まねる偽物（条件付き書き込みとLSIクエリ）。DocumentClient をクラス単位でモック
const ddbMock = mockClient(DynamoDBDocumentClient);
function fakeDdbClient() {
  const items = new Map();
  ddbMock.reset();
  ddbMock.on(PutCommand).callsFake((inp) => {
    const it = inp.Item, cur = items.get(it.pk + "|" + it.sk);
    assert.equal(inp.ConditionExpression, "attribute_not_exists(sk) OR updatedAt < :u");
    if (cur && !(cur.updatedAt < inp.ExpressionAttributeValues[":u"])) { const e = new Error("cond"); e.name = "ConditionalCheckFailedException"; throw e; }
    items.set(it.pk + "|" + it.sk, structuredClone(it)); return {};
  });
  ddbMock.on(GetCommand).callsFake((inp) => ({ Item: structuredClone(items.get(inp.Key.pk + "|" + inp.Key.sk)) }));
  ddbMock.on(QueryCommand).callsFake((inp) => {
    assert.equal(inp.IndexName, "byServerAt");
    assert.equal(inp.KeyConditionExpression, "pk = :p AND serverAt > :s");
    const v = inp.ExpressionAttributeValues;
    return { Items: [...items.values()].filter((i) => i.pk === v[":p"] && i.serverAt > v[":s"]).map((i) => structuredClone(i)) };
  });
  return new DynamoDBClient({ region: "ap-northeast-1", credentials: { accessKeyId: "x", secretAccessKey: "x" } });
}

for (const [label, mk] of [["memory", () => memoryStore()], ["dynamo(fake)", () => dynamoStore({ table: "t", client: fakeDdbClient() })]]) {
  test(`${label}: 認証`, async () => {
    const h = makeHandler({ store: mk(), token: TOKEN });
    assert.equal((await call(h, "GET", "/health", undefined, "wrong")).status, 401);
    assert.equal((await call(h, "GET", "/health")).status, 200);
    const weak = makeHandler({ store: mk(), token: "short" });
    assert.equal((await call(weak, "GET", "/health", undefined, "short")).status, 401);
  });

  test(`${label}: 2端末の同期と競合解決`, async () => {
    let t = 1000;
    const h = makeHandler({ store: mk(), token: TOKEN, now: () => ++t });
    // 端末A が2件送る
    let a = await call(h, "POST", "/sync", { since: 0, changes: [rec("task:1", 10), rec("task:2", 10)] });
    assert.equal(a.status, 200);
    assert.equal(a.body.records.length, 2);
    // 端末B が初回同期 → 2件受け取る
    let b = await call(h, "POST", "/sync", { since: 0, changes: [] });
    assert.deepEqual(b.body.records.map((r) => r.id).sort(), ["task:1", "task:2"]);
    assert.ok(!("serverAt" in b.body.records[0]));
    // B が task:1 を更新(新しい) → 採用
    b = await call(h, "POST", "/sync", { since: b.body.serverTime, changes: [rec("task:1", 20, { done: true })] });
    assert.equal(b.body.rejected.length, 0);
    // A が古い版で task:1 を更新 → 拒否され、サーバー版(done:true)が返る
    a = await call(h, "POST", "/sync", { since: a.body.serverTime, changes: [rec("task:1", 15, { text: "old" })] });
    assert.equal(a.body.rejected.length, 1);
    assert.equal(a.body.rejected[0].done, true);
    // 差分取得: A は B の更新を受け取れている
    assert.ok(a.body.records.some((r) => r.id === "task:1" && r.updatedAt === 20));
    // 削除(墓標)も同期される
    b = await call(h, "POST", "/sync", { since: b.body.serverTime, changes: [rec("task:2", 30, { deleted: true })] });
    a = await call(h, "POST", "/sync", { since: a.body.serverTime, changes: [] });
    assert.equal(a.body.records.find((r) => r.id === "task:2").deleted, true);
  });

  test(`${label}: 入力検証`, async () => {
    const h = makeHandler({ store: mk(), token: TOKEN });
    assert.equal((await call(h, "POST", "/sync", { changes: [{ id: "x", type: "evil", updatedAt: 1 }] })).status, 400);
    assert.equal((await call(h, "POST", "/sync", { changes: [{ id: "a b", type: "task", updatedAt: 1 }] })).status, 400);
    assert.equal((await call(h, "POST", "/sync", { changes: [rec("t:1", 1, { big: "x".repeat(30000) })] })).status, 400);
    assert.equal((await call(h, "POST", "/sync", { changes: Array.from({ length: 501 }, (_, i) => rec("t:" + i, 1)) })).status, 413);
    assert.equal((await call(h, "GET", "/nope")).status, 404);
  });
}
