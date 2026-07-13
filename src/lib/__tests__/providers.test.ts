import { describe, it, expect, beforeEach, afterEach } from "vitest";
import {
  PROVIDERS,
  getProvider,
  resolveApiKey,
  getModelsForProvider,
} from "../providers";

describe("provider catalog", () => {
  it("exposes the full supported provider set", () => {
    const ids = PROVIDERS.map((p) => p.id);
    expect(ids).toEqual(
      expect.arrayContaining([
        "openai",
        "anthropic",
        "google",
        "openrouter",
        "groq",
        "mistral",
        "deepseek",
        "xai",
        "custom",
      ]),
    );
  });
});

describe("getProvider", () => {
  it("finds a provider by id", () => {
    expect(getProvider("groq")?.label).toContain("Groq");
  });

  it("returns undefined for an unknown id", () => {
    expect(getProvider("does-not-exist")).toBeUndefined();
  });
});

describe("resolveApiKey", () => {
  const original = process.env;
  beforeEach(() => {
    process.env = { ...original };
  });
  afterEach(() => {
    process.env = original;
  });

  it("prefers a user-supplied key", () => {
    const r = resolveApiKey("openai", "sk-user");
    expect(r.key).toBe("sk-user");
    expect(r.error).toBeUndefined();
  });

  it("falls back to the environment variable", () => {
    process.env.OPENAI_API_KEY = "sk-env";
    const r = resolveApiKey("openai");
    expect(r.key).toBe("sk-env");
  });

  it("errors when no key is available", () => {
    delete process.env.OPENAI_API_KEY;
    const r = resolveApiKey("openai");
    expect(r.error).toMatch(/API key/);
  });

  it("errors for an unknown provider", () => {
    const r = resolveApiKey("unknown-provider", "");
    expect(r.error).toMatch(/Unknown provider/);
  });
});

describe("getModelsForProvider", () => {
  it("returns 'auto' plus provider-specific models", () => {
    const models = getModelsForProvider("groq");
    expect(models[0]).toBe("auto");
    expect(models).toContain("llama-3.3-70b-versatile");
  });
});
