import "server-only";
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { EMBEDDING_LENGTH } from "./constants";

/**
 * Face embeddings are stored encrypted with AES-256-GCM. Layout: version(1) | iv(12, random per record) |
 * auth tag(16) | ciphertext (Float32 little-endian). The worker id is bound in as additional authenticated
 * data, so a ciphertext copied onto another worker's row fails to decrypt. The key comes from the
 * `FACE_ENCRYPTION_KEY` env var: 32 bytes, base64 (`openssl rand -base64 32`).
 */
const VERSION = 1;
const IV_LEN = 12;
const TAG_LEN = 16;

export class FaceCryptoError extends Error {}

function key(): Buffer {
  const raw = process.env.FACE_ENCRYPTION_KEY;
  if (!raw) throw new FaceCryptoError("FACE_ENCRYPTION_KEY is not set.");
  const k = Buffer.from(raw, "base64");
  if (k.length !== 32) throw new FaceCryptoError("FACE_ENCRYPTION_KEY must be 32 bytes, base64 encoded.");
  return k;
}

export function faceEncryptionConfigured(): boolean {
  try {
    key();
    return true;
  } catch {
    return false;
  }
}

export function encryptEmbedding(embedding: ArrayLike<number>, workerId: string): Buffer {
  if (embedding.length !== EMBEDDING_LENGTH) throw new FaceCryptoError("Unexpected embedding length.");
  const plain = Buffer.from(new Float32Array(Array.from(embedding)).buffer);
  const iv = randomBytes(IV_LEN);
  const cipher = createCipheriv("aes-256-gcm", key(), iv, { authTagLength: TAG_LEN });
  cipher.setAAD(Buffer.from(workerId, "utf8"));
  const ct = Buffer.concat([cipher.update(plain), cipher.final()]);
  return Buffer.concat([Buffer.from([VERSION]), iv, cipher.getAuthTag(), ct]);
}

/** Throws FaceCryptoError when the data was modified, belongs to another worker or the key is wrong. */
export function decryptEmbedding(blob: Uint8Array, workerId: string): Float32Array {
  const b = Buffer.from(blob);
  if (b.length < 1 + IV_LEN + TAG_LEN + 4 || b[0] !== VERSION) throw new FaceCryptoError("Unreadable face profile.");
  const iv = b.subarray(1, 1 + IV_LEN);
  const tag = b.subarray(1 + IV_LEN, 1 + IV_LEN + TAG_LEN);
  const ct = b.subarray(1 + IV_LEN + TAG_LEN);
  try {
    const decipher = createDecipheriv("aes-256-gcm", key(), iv, { authTagLength: TAG_LEN });
    decipher.setAAD(Buffer.from(workerId, "utf8"));
    decipher.setAuthTag(tag);
    const plain = Buffer.concat([decipher.update(ct), decipher.final()]);
    const out = new Float32Array(plain.length / 4);
    for (let i = 0; i < out.length; i++) out[i] = plain.readFloatLE(i * 4);
    if (out.length !== EMBEDDING_LENGTH) throw new FaceCryptoError("Unexpected embedding length.");
    return out;
  } catch (e) {
    if (e instanceof FaceCryptoError) throw e;
    throw new FaceCryptoError("Face profile failed its integrity check.");
  }
}
