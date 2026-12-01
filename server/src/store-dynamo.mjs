// DynamoDB 保存先
// テーブル: pk = "u#<user>", sk = レコードID
// LSI byServerAt: pk + serverAt(サーバー受信時刻) → 差分取得をQuery一発で行う
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient, PutCommand, GetCommand, QueryCommand } from "@aws-sdk/lib-dynamodb";

export function dynamoStore({ table, user = "me", client }) {
  const ddb = DynamoDBDocumentClient.from(client || new DynamoDBClient({}), {
    marshallOptions: { removeUndefinedValues: true },
  });
  const pk = `u#${user}`;

  return {
    async putIfNewer(rec) {
      try {
        await ddb.send(
          new PutCommand({
            TableName: table,
            Item: { pk, sk: rec.id, updatedAt: rec.updatedAt, serverAt: rec.serverAt, data: rec },
            // 新規、またはサーバー側より新しい変更のみ書き込む
            ConditionExpression: "attribute_not_exists(sk) OR updatedAt < :u",
            ExpressionAttributeValues: { ":u": rec.updatedAt },
          })
        );
        return { ok: true };
      } catch (e) {
        if (e.name !== "ConditionalCheckFailedException") throw e;
        const g = await ddb.send(new GetCommand({ TableName: table, Key: { pk, sk: rec.id } }));
        return { ok: false, current: g.Item?.data };
      }
    },

    async listSince(since) {
      const out = [];
      let ExclusiveStartKey;
      do {
        const r = await ddb.send(
          new QueryCommand({
            TableName: table,
            IndexName: "byServerAt",
            KeyConditionExpression: "pk = :p AND serverAt > :s",
            ExpressionAttributeValues: { ":p": pk, ":s": since },
            ExclusiveStartKey,
          })
        );
        out.push(...(r.Items || []).map((i) => i.data));
        ExclusiveStartKey = r.LastEvaluatedKey;
      } while (ExclusiveStartKey);
      return out;
    },
  };
}
