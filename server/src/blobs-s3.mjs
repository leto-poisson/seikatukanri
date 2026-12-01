// 画像の保存先(S3)。Lambda は画像本体を中継せず、端末が S3 と直接やり取りする
import { S3Client, GetObjectCommand } from "@aws-sdk/client-s3";
import { createPresignedPost } from "@aws-sdk/s3-presigned-post";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

export function s3Blobs({ bucket, client = new S3Client({}) }) {
  return {
    // サイズ上限と形式を S3 側で強制する署名付きフォーム
    uploadForm: (key) =>
      createPresignedPost(client, {
        Bucket: bucket,
        Key: key,
        Conditions: [["content-length-range", 1, MAX_IMAGE_BYTES], ["eq", "$Content-Type", "image/jpeg"]],
        Fields: { "Content-Type": "image/jpeg" },
        Expires: 300,
      }),
    downloadUrl: (key) => getSignedUrl(client, new GetObjectCommand({ Bucket: bucket, Key: key }), { expiresIn: 300 }),
  };
}
