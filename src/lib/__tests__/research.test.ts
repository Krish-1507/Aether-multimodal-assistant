import { describe, it, expect } from "vitest";
import { formatSearchResults, type SearchResult } from "../research";

describe("formatSearchResults", () => {
  it("returns a no-results message when empty", () => {
    expect(formatSearchResults([])).toBe("No results found.");
  });

  it("formats indexed results with title, url, and snippet", () => {
    const results: SearchResult[] = [
      {
        title: "Fusion energy",
        url: "https://example.com/fusion",
        snippet: "Recent progress in fusion.",
      },
    ];
    const out = formatSearchResults(results);
    expect(out).toContain("[1] Fusion energy");
    expect(out).toContain("https://example.com/fusion");
    expect(out).toContain("Recent progress in fusion.");
  });

  it("numbers multiple results sequentially", () => {
    const results: SearchResult[] = [
      { title: "A", url: "https://a.test", snippet: "a" },
      { title: "B", url: "https://b.test", snippet: "b" },
    ];
    const out = formatSearchResults(results);
    expect(out).toContain("[1] A");
    expect(out).toContain("[2] B");
  });
});
