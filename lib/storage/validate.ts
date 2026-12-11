/** Upload rules shared by the browser (early feedback) and the server (the check that counts). */

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

export const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp", "application/pdf"] as const;
export type AllowedType = (typeof ALLOWED_TYPES)[number];

const EXT: Record<AllowedType, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "application/pdf": "pdf",
};

/** Content type from the file's first bytes, so a renamed .exe cannot pass as a drawing. */
export function sniffType(b: Uint8Array): AllowedType | null {
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b.length >= 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return "image/png";
  if (b.length >= 12 && b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50) return "image/webp";
  if (b.length >= 5 && b[0] === 0x25 && b[1] === 0x50 && b[2] === 0x44 && b[3] === 0x46 && b[4] === 0x2d) return "application/pdf";
  return null;
}

export type UploadCheck = { ok: true; type: AllowedType; ext: string } | { ok: false; error: string };

export function checkUpload(file: { name: string; size: number; bytes: Uint8Array }): UploadCheck {
  if (file.size === 0) return { ok: false, error: `${file.name} is empty.` };
  if (file.size > MAX_UPLOAD_BYTES) return { ok: false, error: `${file.name} is larger than 10 MB.` };
  const type = sniffType(file.bytes);
  if (!type) return { ok: false, error: `${file.name} is not a JPEG, PNG, WebP or PDF file.` };
  return { ok: true, type, ext: EXT[type] };
}

/** "Floor plan (v2).PDF" -> "floor-plan-v2.pdf" */
export function safeFilename(name: string, ext: string): string {
  const base = name.replace(/\.[^.]*$/, "").normalize("NFKD").replace(/[^\w]+/g, "-").replace(/^-+|-+$/g, "").toLowerCase().slice(0, 60);
  return `${base || "file"}.${ext}`;
}
