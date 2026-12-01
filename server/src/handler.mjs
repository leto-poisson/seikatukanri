// 同期API本体。保存先(store)は差し替え可能（本番: DynamoDB / テスト: メモリ）
// プロトコル:
//   POST /sync  {since:number, changes:Record[]}
//     -> {serverTime, records: since以降にサーバーへ書かれたレコード, rejected: 競合で負けた変更に対するサーバー側の最新版}
//   GET /health -> {ok:true}
//   POST /upload-url   {key} -> {url, fields}  画像を直接S3へ送るための署名付きフォーム(5MBまで・JPEGのみ)
//   POST /download-url {key} -> {url}          画像を取り出す署名付きURL(5分有効)
// 競合解決: レコード単位で updatedAt が新しい方が勝つ (Last-Write-Wins)
import { timingSafeEqual } from "node:crypto";

export const TYPES = new Set(["settings", "day", "task", "session", "detour", "list", "todo", "block", "template", "routine", "rtlog"]);
const MAX_CHANGES = 500;
const MAX_RECORD_BYTES = 20_000;
const ID_RE = /^[\w:.\-]{1,120}$/;
export const IMG_KEY_RE = /^img\/[a-z0-9]{8,40}\.jpg$/;

const json = (statusCode, obj) => ({
  statusCode,
  headers: { "content-type": "application/json" },
  body: JSON.stringify(obj),
});

export function validateRecord(r) {
  if (!r || typeof r !== "object" || Array.isArray(r)) return "record must be object";
  if (typeof r.id !== "string" || !ID_RE.test(r.id)) return "bad id";
  if (!TYPES.has(r.type)) return "bad type";
  if (!Number.isFinite(r.updatedAt) || r.updatedAt <= 0) return "bad updatedAt";
  if (r.deleted !== undefined && typeof r.deleted !== "boolean") return "bad deleted";
  if (JSON.stringify(r).length > MAX_RECORD_BYTES) return "record too large";
  return null;
}

const strip = ({ serverAt, ...rest }) => rest;

export function makeHandler({ store, blobs, token, now = () => Date.now() }) {
  const tok = Buffer.from(token || "");
  const authed = (h) => {
    const m = /^Bearer (.+)$/.exec(h || "");
    if (!m || tok.length < 16) return false; // 短すぎる合言葉では起動させない
    const b = Buffer.from(m[1]);
    return b.length === tok.length && timingSafeEqual(b, tok);
  };

  return async (event) => {
    const method = event.requestContext?.http?.method || event.httpMethod;
    const path = event.rawPath || event.path;
    const headers = Object.fromEntries(
      Object.entries(event.headers || {}).map(([k, v]) => [k.toLowerCase(), v])
    );
    if (!authed(headers.authorization)) return json(401, { error: "unauthorized" });

    if (method === "GET" && path === "/health") return json(200, { ok: true, serverTime: now() });

    if (method === "POST" && path === "/sync") {
      let body;
      try {
        const raw = event.isBase64Encoded ? Buffer.from(event.body || "", "base64").toString() : event.body || "{}";
        body = JSON.parse(raw);
      } catch {
        return json(400, { error: "bad json" });
      }
      const since = Number.isFinite(body.since) ? body.since : 0;
      const changes = Array.isArray(body.changes) ? body.changes : [];
      if (changes.length > MAX_CHANGES) return json(413, { error: `max ${MAX_CHANGES} changes per request` });
      for (const c of changes) {
        const err = validateRecord(c);
        if (err) return json(400, { error: err, id: c?.id });
      }

      const serverTime = now();
      const rejected = [];
      for (const c of changes) {
        const res = await store.putIfNewer({ ...strip(c), serverAt: serverTime });
        if (!res.ok && res.current) rejected.push(strip(res.current));
      }
      const records = (await store.listSince(since)).map(strip);
      return json(200, { serverTime, records, rejected });
    }

    if (method === "POST" && (path === "/upload-url" || path === "/download-url")) {
      if (!blobs) return json(501, { error: "image storage not configured" });
      let key;
      try { key = JSON.parse(event.body || "{}").key; } catch { return json(400, { error: "bad json" }); }
      if (typeof key !== "string" || !IMG_KEY_RE.test(key)) return json(400, { error: "bad key" });
      return json(200, path === "/upload-url" ? await blobs.uploadForm(key) : { url: await blobs.downloadUrl(key) });
    }

    return json(404, { error: "not found" });
  };
}
