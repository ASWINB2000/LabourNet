export interface StoredFile {
  data: Buffer;
  contentType: string;
}

/** Where uploaded files live. Keys look like `jobs/<jobId>/<uuid>-plan.pdf`. */
export interface StorageDriver {
  put(key: string, data: Buffer, contentType: string): Promise<void>;
  get(key: string): Promise<StoredFile | null>;
  delete(key: string): Promise<void>;
}
