import { describe, it, expect } from "vitest";
import { formatMemoryContext, type MemoryHit } from "../memory";

describe("formatMemoryContext", () => {
  it("returns an empty string when there are no hits", () => {
    expect(formatMemoryContext([])).toBe("");
  });

  it("labels and renders user and assistant hits", () => {
    const hits: MemoryHit[] = [
      {
        id: 1,
        role: "user",
        content: "What is pgvector?",
        conversationId: 1,
        distance: 0.2,
      },
      {
        id: 2,
        role: "assistant",
        content: "It is a vector similarity extension for Postgres.",
        conversationId: 1,
        distance: 0.3,
      },
    ];
    const out = formatMemoryContext(hits);
    expect(out).toContain("User (earlier)");
    expect(out).toContain("Assistant (earlier)");
    expect(out).toContain("pgvector");
    expect(out).toContain("Postgres");
  });

  it("truncates long content", () => {
    const long = "x".repeat(500);
    const out = formatMemoryContext([
      { id: 1, role: "user", content: long, conversationId: 1, distance: 0.1 },
    ]);
    expect(out.length).toBeLessThan(long.length);
    expect(out).toContain("...");
  });
});
