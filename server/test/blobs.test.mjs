import { test } from "node:test";
import assert from "node:assert/strict";
import { S3Client } from "@aws-sdk/client-s3";
import { makeHandler } from "../src/handler.mjs";
import { s3Blobs } from "../src/blobs-s3.mjs";
import { memoryStore } from "./memory-store.mjs";

const TOKEN = "y".repeat(32);
const client = new S3Client({ region: "ap-northeast-1", credentials: { accessKeyId: "AKIAEXAMPLE", secretAccessKey: "secret" } });
const h = makeHandler({ store: memoryStore(), blobs: s3Blobs({ bucket: "my-bucket", client }), token: TOKEN });
const call = async (path, body) => {
  const r = await h({ requestContext: { http: { method: "POST" } }, rawPath: path, headers: { authorization: `Bearer ${TOKEN}` }, body: JSON.stringify(body) });
  return { status: r.statusCode, body: JSON.parse(r.body) };
};

test("アップロード用の署名付きフォーム（サイズ上限・JPEG限定）", async () => {
  const r = await call("/upload-url", { key: "img/abc123def456.jpg" });
  assert.equal(r.status, 200);
  assert.match(r.body.url, /my-bucket/);
  assert.equal(r.body.fields.key, "img/abc123def456.jpg");
  const policy = JSON.parse(Buffer.from(r.body.fields.Policy, "base64").toString());
  assert.deepEqual(policy.conditions.find((c) => c[0] === "content-length-range"), ["content-length-range", 1, 5242880]);
  assert.ok(policy.conditions.some((c) => c[0] === "eq" && c[2] === "image/jpeg"));
});

test("ダウンロード用の署名付きURL", async () => {
  const r = await call("/download-url", { key: "img/abc123def456.jpg" });
  assert.equal(r.status, 200);
  assert.match(r.body.url, /img\/abc123def456\.jpg\?.*X-Amz-Signature=/);
});

test("不正なキーは拒否（パス移動・他形式）", async () => {
  for (const key of ["../secret", "img/../../x.jpg", "img/abc.png", "other/abcdefgh.jpg", 123]) {
    assert.equal((await call("/upload-url", { key })).status, 400, String(key));
  }
});
