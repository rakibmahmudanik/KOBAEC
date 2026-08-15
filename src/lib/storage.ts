import { randomUUID } from "crypto";
import { mkdir, writeFile, readFile, unlink } from "fs/promises";
import path from "path";

import { S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

/**
 * Storage abstraction.
 *
 * Sensitive uploads (trade licences, NIDs, complaint evidence) are never
 * served from a public URL. Callers store the returned `key` and hand out
 * short-lived signed URLs through `/api/files/[...key]`, which re-checks
 * permissions on every request.
 *
 * Drivers: "local" writes under ./storage for development; "s3" targets any
 * S3-compatible bucket (Cloudflare R2, Backblaze B2, AWS S3).
 */

const LOCAL_ROOT = path.join(process.cwd(), "storage");

export const ALLOWED_MIME_TYPES = [
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
] as const;

export const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10 MB

export type UploadResult = {
  key: string;
  fileName: string;
  fileSize: number;
  mimeType: string;
};

function driver(): "local" | "s3" {
  return process.env.STORAGE_DRIVER === "s3" ? "s3" : "local";
}

let s3Client: S3Client | null = null;
function getS3(): S3Client {
  if (!s3Client) {
    s3Client = new S3Client({
      region: process.env.S3_REGION ?? "auto",
      endpoint: process.env.S3_ENDPOINT,
      credentials: {
        accessKeyId: process.env.S3_ACCESS_KEY_ID ?? "",
        secretAccessKey: process.env.S3_SECRET_ACCESS_KEY ?? "",
      },
    });
  }
  return s3Client;
}

/**
 * Validates a file before it touches storage. Extension and declared MIME
 * type must agree — a `.pdf` claiming to be `image/png` is rejected rather
 * than trusted.
 */
export function validateFile(file: {
  name: string;
  size: number;
  type: string;
}): { valid: boolean; error?: string } {
  if (file.size > MAX_FILE_SIZE) {
    return { valid: false, error: `File exceeds ${MAX_FILE_SIZE / 1024 / 1024} MB` };
  }
  if (file.size === 0) {
    return { valid: false, error: "File is empty" };
  }
  if (!ALLOWED_MIME_TYPES.includes(file.type as (typeof ALLOWED_MIME_TYPES)[number])) {
    return { valid: false, error: `File type "${file.type}" is not permitted` };
  }

  const ext = path.extname(file.name).toLowerCase();
  const expected: Record<string, string[]> = {
    "application/pdf": [".pdf"],
    "image/jpeg": [".jpg", ".jpeg"],
    "image/png": [".png"],
    "image/webp": [".webp"],
    "application/msword": [".doc"],
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document": [".docx"],
    "application/vnd.ms-excel": [".xls"],
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": [".xlsx"],
  };
  if (!expected[file.type]?.includes(ext)) {
    return { valid: false, error: "File extension does not match its content type" };
  }

  return { valid: true };
}

/** Builds a collision-proof, non-guessable object key. */
export function buildKey(folder: string, fileName: string): string {
  const ext = path.extname(fileName).toLowerCase();
  const safeFolder = folder.replace(/[^a-z0-9/_-]/gi, "");
  return `${safeFolder}/${Date.now()}-${randomUUID()}${ext}`;
}

export async function uploadFile(
  folder: string,
  file: { name: string; size: number; type: string; buffer: Buffer },
): Promise<UploadResult> {
  const check = validateFile(file);
  if (!check.valid) throw new Error(check.error);

  const key = buildKey(folder, file.name);

  if (driver() === "s3") {
    await getS3().send(
      new PutObjectCommand({
        Bucket: process.env.S3_BUCKET,
        Key: key,
        Body: file.buffer,
        ContentType: file.type,
      }),
    );
  } else {
    const target = path.join(LOCAL_ROOT, key);
    await mkdir(path.dirname(target), { recursive: true });
    await writeFile(target, file.buffer);
  }

  return {
    key,
    fileName: file.name,
    fileSize: file.size,
    mimeType: file.type,
  };
}

/** Streams bytes back for the authenticated download route. */
export async function readFileBytes(key: string): Promise<Buffer> {
  if (driver() === "s3") {
    const res = await getS3().send(
      new GetObjectCommand({ Bucket: process.env.S3_BUCKET, Key: key }),
    );
    const chunks: Uint8Array[] = [];
    for await (const chunk of res.Body as AsyncIterable<Uint8Array>) {
      chunks.push(chunk);
    }
    return Buffer.concat(chunks);
  }

  // Guard against path traversal in the key before touching the filesystem.
  const target = path.resolve(LOCAL_ROOT, key);
  if (!target.startsWith(path.resolve(LOCAL_ROOT))) {
    throw new Error("Invalid storage key");
  }
  return readFile(target);
}

/** Time-limited direct URL. S3 only — the local driver proxies instead. */
export async function getDownloadUrl(key: string, expiresIn = 300): Promise<string> {
  if (driver() === "s3") {
    return getSignedUrl(
      getS3(),
      new GetObjectCommand({ Bucket: process.env.S3_BUCKET, Key: key }),
      { expiresIn },
    );
  }
  return `/api/files/${key}`;
}

export async function deleteFile(key: string): Promise<void> {
  if (driver() === "s3") {
    await getS3().send(
      new DeleteObjectCommand({ Bucket: process.env.S3_BUCKET, Key: key }),
    );
    return;
  }
  const target = path.resolve(LOCAL_ROOT, key);
  if (!target.startsWith(path.resolve(LOCAL_ROOT))) return;
  await unlink(target).catch(() => undefined);
}
