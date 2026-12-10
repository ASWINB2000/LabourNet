import "server-only";
import { randomUUID } from "node:crypto";
import { UserError } from "@/lib/errors";
import { LocalStorage } from "./local";
import { S3Storage } from "./s3";
import type { StorageDriver } from "./types";
import { checkUpload, safeFilename } from "./validate";

let driver: StorageDriver | undefined;

export function getStorage(): StorageDriver {
  driver ??= process.env.STORAGE_DRIVER === "s3" ? new S3Storage() : new LocalStorage();
  return driver;
}

export interface SavedFile {
  key: string;
  filename: string;
  mimeType: string;
  sizeBytes: number;
}

/** Validates (type by content, max 10 MB) and stores a browser File under `<prefix>/<uuid>-<name>`. */
export async function saveUpload(prefix: string, file: File): Promise<SavedFile> {
  const bytes = Buffer.from(await file.arrayBuffer());
  const check = checkUpload({ name: file.name, size: bytes.length, bytes });
  if (!check.ok) throw new UploadError(check.error);
  const filename = safeFilename(file.name, check.ext);
  const key = `${prefix}/${randomUUID()}-${filename}`;
  await getStorage().put(key, bytes, check.type);
  return { key, filename, mimeType: check.type, sizeBytes: bytes.length };
}

export class UploadError extends UserError {}
