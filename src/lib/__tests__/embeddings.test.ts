import { describe, it, expect } from "vitest";
import { embed, cosine, EMBED_DIM } from "../embeddings";

describe("embed", () => {
  it("returns a normalized vector of length EMBED_DIM", () => {
    const v = embed("hello world");
    expect(v.length).toBe(EMBED_DIM);
    const norm = Math.sqrt(v.reduce((s, x) => s + x * x, 0));
    expect(norm).toBeCloseTo(1, 5);
  });

  it("is deterministic for identical input", () => {
    expect(embed("fusion energy")).toEqual(embed("fusion energy"));
  });

  it("produces different vectors for different input", () => {
    expect(embed("cats")).not.toEqual(embed("quantum computing"));
  });

  it("returns a zero vector for empty or stopword-only input", () => {
    expect(embed("   ")).toEqual(new Array(EMBED_DIM).fill(0));
    expect(embed("the a and or")).toEqual(new Array(EMBED_DIM).fill(0));
  });
});

describe("cosine", () => {
  it("is ~1 for an identical normalized vector", () => {
    const v = embed("neural networks");
    expect(cosine(v, v)).toBeCloseTo(1, 5);
  });

  it("is lower for dissimilar text", () => {
    const a = embed("banana bread recipe");
    const b = embed("rust systems programming");
    expect(cosine(a, b)).toBeLessThan(0.9);
  });
});
