import "server-only";
import type { StorageDriver, StoredFile } from "./types";

/**
 * S3 / Cloudflare R2 driver. Stub: wire `@aws-sdk/client-s3` here when deploying
 * (env: S3_BUCKET, S3_REGION, S3_ENDPOINT, S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY).
 * Files stay private; the authenticated /api/files route streams them, or hand out short-lived signed URLs.
 */
export class S3Storage implements StorageDriver {
  private fail(): never {
    throw new Error("S3 storage is not configured yet. Set STORAGE_DRIVER=local for development.");
  }
  async put(_key: string, _data: Buffer, _contentType: string): Promise<void> {
    void _key; void _data; void _contentType;
    this.fail();
  }
  async get(_key: string): Promise<StoredFile | null> {
    void _key;
    return this.fail();
  }
  async delete(_key: string): Promise<void> {
    void _key;
    this.fail();
  }
}
