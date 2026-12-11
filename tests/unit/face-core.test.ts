import { describe, expect, it } from "vitest";
import { decryptEmbedding, encryptEmbedding, FaceCryptoError } from "@/lib/face/crypto";
import { DEFAULT_MATCH_THRESHOLD, EMBEDDING_LENGTH } from "@/lib/face/constants";
import { fakeEmbedding, fakeStrangerEmbedding } from "@/lib/face/fake";
import { identify, parseThreshold, similarity, verify } from "@/lib/face/match";

describe("face embedding encryption (AES-256-GCM)", () => {
  const emb = fakeEmbedding("worker-1");

  it("round-trips an embedding", () => {
    const blob = encryptEmbedding(emb, "worker-1");
    const back = decryptEmbedding(blob, "worker-1");
    expect(back.length).toBe(EMBEDDING_LENGTH);
    for (let i = 0; i < emb.length; i++) expect(back[i]).toBeCloseTo(emb[i], 5);
  });

  it("does not store the plaintext and uses a fresh IV per record", () => {
    const a = encryptEmbedding(emb, "worker-1");
    const b = encryptEmbedding(emb, "worker-1");
    expect(a.equals(b)).toBe(false);
    expect(a.subarray(1, 13).equals(b.subarray(1, 13))).toBe(false);
    const plain = Buffer.from(new Float32Array(emb).buffer);
    expect(a.includes(plain.subarray(0, 32))).toBe(false);
  });

  it("detects tampering with the ciphertext, tag or IV", () => {
    const blob = encryptEmbedding(emb, "worker-1");
    for (const at of [1, 14, 40, blob.length - 1]) {
      const bad = Buffer.from(blob);
      bad[at] ^= 0x01;
      expect(() => decryptEmbedding(bad, "worker-1")).toThrow(FaceCryptoError);
    }
    expect(() => decryptEmbedding(blob.subarray(0, 20), "worker-1")).toThrow(FaceCryptoError);
  });

  it("is bound to the worker: a profile copied onto another worker fails", () => {
    const blob = encryptEmbedding(emb, "worker-1");
    expect(() => decryptEmbedding(blob, "worker-2")).toThrow(FaceCryptoError);
  });

  it("fails without a key or with a wrong one", () => {
    const blob = encryptEmbedding(emb, "worker-1");
    const saved = process.env.FACE_ENCRYPTION_KEY;
    try {
      process.env.FACE_ENCRYPTION_KEY = Buffer.alloc(32, 7).toString("base64");
      expect(() => decryptEmbedding(blob, "worker-1")).toThrow(FaceCryptoError);
      process.env.FACE_ENCRYPTION_KEY = "short";
      expect(() => encryptEmbedding(emb, "worker-1")).toThrow(FaceCryptoError);
      delete process.env.FACE_ENCRYPTION_KEY;
      expect(() => encryptEmbedding(emb, "worker-1")).toThrow(/not set/);
    } finally {
      process.env.FACE_ENCRYPTION_KEY = saved;
    }
  });

  it("rejects embeddings of the wrong length", () => {
    expect(() => encryptEmbedding([1, 2, 3], "w")).toThrow(FaceCryptoError);
  });
});

describe("face matching", () => {
  const crew = ["a", "b", "c", "d", "e"].map((id) => ({ workerId: id, embedding: fakeEmbedding(id) }));

  it("identical embeddings score 1, strangers score near 0", () => {
    expect(similarity(fakeEmbedding("a"), fakeEmbedding("a"))).toBe(1);
    expect(similarity(fakeEmbedding("a"), fakeEmbedding("b"))).toBeLessThan(0.1);
  });

  it("respects the threshold, including a slightly noisy genuine scan", () => {
    const noisy = fakeEmbedding("a").map((v, i) => v + (i % 2 ? 0.25 : -0.25));
    const s = similarity(noisy, fakeEmbedding("a"));
    expect(s).toBeGreaterThanOrEqual(DEFAULT_MATCH_THRESHOLD);
    expect(verify(noisy, fakeEmbedding("a")).ok).toBe(true);
    expect(verify(noisy, fakeEmbedding("a"), 0.9).ok).toBe(false);
    expect(verify(fakeStrangerEmbedding("a"), fakeEmbedding("a")).ok).toBe(false);
  });

  it("1:N picks the right worker out of the crew", () => {
    for (const c of crew) {
      const res = identify(fakeEmbedding(c.workerId), crew);
      expect(res.matchedWorkerId).toBe(c.workerId);
      expect(res.best?.score).toBe(1);
      expect(res.second!.score).toBeLessThan(0.2);
    }
  });

  it("1:N rejects a stranger", () => {
    const res = identify(fakeEmbedding("not-on-the-crew"), crew);
    expect(res.matchedWorkerId).toBeNull();
    expect(res.best).not.toBeNull();
  });

  it("handles an empty crew and mismatched lengths", () => {
    expect(identify(fakeEmbedding("a"), []).matchedWorkerId).toBeNull();
    expect(similarity([1, 2], [1, 2, 3])).toBe(0);
  });

  it("reads the threshold from config, falling back to Human's default", () => {
    expect(parseThreshold(undefined)).toBe(DEFAULT_MATCH_THRESHOLD);
    expect(parseThreshold("0.62")).toBe(0.62);
    expect(parseThreshold("nonsense")).toBe(DEFAULT_MATCH_THRESHOLD);
    expect(parseThreshold("5")).toBe(DEFAULT_MATCH_THRESHOLD);
  });
});
