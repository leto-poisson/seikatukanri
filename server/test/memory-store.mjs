// テスト・ローカル開発用のメモリ保存先（DynamoDB版と同じ振る舞い）
export function memoryStore() {
  const m = new Map();
  return {
    async putIfNewer(rec) {
      const cur = m.get(rec.id);
      if (cur && !(cur.updatedAt < rec.updatedAt)) return { ok: false, current: cur };
      m.set(rec.id, structuredClone(rec));
      return { ok: true };
    },
    async listSince(since) {
      return [...m.values()].filter((r) => r.serverAt > since).map((r) => structuredClone(r));
    },
    _map: m,
  };
}
