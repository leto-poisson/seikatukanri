// ローカル動作確認用: Webアプリ配信 + 同期API + 画像置き場（すべてメモリ保存）を1つのポートで動かす
// 使い方: npx expo export -p web のあと node dev/local-server.mjs → http://localhost:8787
//         合言葉は環境変数 SYNC_TOKEN（未指定なら下の開発用の値）
import http from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { makeHandler } from "../server/src/handler.mjs";
import { memoryStore } from "../server/test/memory-store.mjs";

const PORT = Number(process.env.PORT || 8787);
const TOKEN = process.env.SYNC_TOKEN || "dev-token-dev-token-dev-token-dev-token";
const WEB = fileURLToPath(new URL("../dist/", import.meta.url));
const BASE = `http://localhost:${PORT}`;
const images = new Map();
// S3 の署名付きURLの代わり（開発用なので認証なし）
const blobs = {
  uploadForm: async (key) => ({ url: `${BASE}/_blob`, fields: { key, "Content-Type": "image/jpeg" } }),
  downloadUrl: async (key) => `${BASE}/_blob?key=${encodeURIComponent(key)}`,
};
const api = makeHandler({ store: memoryStore(), blobs, token: TOKEN });
const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".png": "image/png", ".webmanifest": "application/manifest+json", ".json": "application/json" };

http.createServer(async (req, res) => {
  const url = new URL(req.url, BASE);
  if (["/sync", "/health", "/upload-url", "/download-url"].includes(url.pathname)) {
    let body = ""; for await (const c of req) body += c;
    const r = await api({ requestContext: { http: { method: req.method } }, rawPath: url.pathname, headers: req.headers, body });
    res.writeHead(r.statusCode, r.headers); return res.end(r.body);
  }
  if (url.pathname === "/_blob") {
    if (req.method === "POST") {
      const form = await new Request(BASE, { method: "POST", headers: req.headers, body: req, duplex: "half" }).formData();
      const file = form.get("file");
      if (file.size > 5 * 1024 * 1024) { res.writeHead(400); return res.end("too large"); }
      images.set(form.get("key"), Buffer.from(await file.arrayBuffer()));
      res.writeHead(204); return res.end();
    }
    const img = images.get(url.searchParams.get("key"));
    if (!img) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { "content-type": "image/jpeg" }); return res.end(img);
  }
  let p = normalize(join(WEB, url.pathname === "/" ? "index.html" : url.pathname));
  if (!p.startsWith(WEB)) { res.writeHead(403); return res.end(); }
  try { const data = await readFile(p); res.writeHead(200, { "content-type": MIME[extname(p)] || "application/octet-stream" }); res.end(data); }
  catch { res.writeHead(404); res.end("not found"); }
}).listen(PORT, () => console.log(`${BASE}  token=${TOKEN}`));
