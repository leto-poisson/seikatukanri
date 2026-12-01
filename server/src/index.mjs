// Lambda エントリポイント
import { makeHandler } from "./handler.mjs";
import { dynamoStore } from "./store-dynamo.mjs";
import { s3Blobs } from "./blobs-s3.mjs";

export const handler = makeHandler({
  store: dynamoStore({ table: process.env.TABLE }),
  blobs: s3Blobs({ bucket: process.env.BUCKET }),
  token: process.env.SYNC_TOKEN,
});
