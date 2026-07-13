// Unified LLM provider abstraction.
// Supports many providers by routing through either the OpenAI-compatible
// chat completions protocol or provider-specific APIs. API keys can come from
// server environment variables OR be supplied per-request by the user.

export type ChatRole = "system" | "user" | "assistant" | "tool";

export type ChatMessage = {
  role: ChatRole;
  content: string;
  name?: string;
  tool_calls?: ToolCallRequest[];
  tool_call_id?: string;
};

export type ToolCallRequest = {
  id: string;
  type: "function";
  function: { name: string; arguments: string };
};

export type ToolDefinition = {
  type: "function";
  function: {
    name: string;
    description: string;
    parameters: Record<string, unknown>;
  };
};

export type ChatRequest = {
  model: string;
  messages: ChatMessage[];
  tools?: ToolDefinition[];
  temperature?: number;
  maxTokens?: number;
  apiKey?: string;
  baseUrl?: string;
  // Explicit provider id. Takes priority over model-name detection.
  provider?: string;
};

export type ChatCompletionChunk = {
  delta: Partial<Pick<ChatMessage, "role" | "content">>;
  tool_calls?: ToolCallRequest[];
};

export type ProviderConfig = {
  id: string;
  label: string;
  // Where to read the key from env if user doesn't supply one.
  envKey: string;
  // Default OpenAI-compatible base URL, if applicable.
  baseUrl?: string;
  // Some providers need model-name remapping for chat vs images.
  chat?: boolean;
  image?: boolean;
  video?: boolean;
  // Whether the provider is OpenAI-compatible (chat completions JSON).
  openAiCompatible: boolean;
};

export const PROVIDERS: ProviderConfig[] = [
  {
    id: "openai",
    label: "OpenAI",
    envKey: "OPENAI_API_KEY",
    baseUrl: "https://api.openai.com/v1",
    chat: true,
    image: true,
    openAiCompatible: true,
  },
  {
    id: "anthropic",
    label: "Anthropic (Claude)",
    envKey: "ANTHROPIC_API_KEY",
    baseUrl: "https://api.anthropic.com/v1",
    chat: true,
    openAiCompatible: false,
  },
  {
    id: "google",
    label: "Google Gemini",
    envKey: "GOOGLE_API_KEY",
    baseUrl: "https://generativelanguage.googleapis.com/v1beta",
    chat: true,
    openAiCompatible: false,
  },
  {
    id: "openrouter",
    label: "OpenRouter",
    envKey: "OPENROUTER_API_KEY",
    baseUrl: "https://openrouter.ai/api/v1",
    chat: true,
    openAiCompatible: true,
  },
  {
    id: "groq",
    label: "Groq",
    envKey: "GROQ_API_KEY",
    baseUrl: "https://api.groq.com/openai/v1",
    chat: true,
    openAiCompatible: true,
  },
  {
    id: "mistral",
    label: "Mistral",
    envKey: "MISTRAL_API_KEY",
    baseUrl: "https://api.mistral.ai/v1",
    chat: true,
    openAiCompatible: true,
  },
  {
    id: "deepseek",
    label: "DeepSeek",
    envKey: "DEEPSEEK_API_KEY",
    baseUrl: "https://api.deepseek.com/v1",
    chat: true,
    openAiCompatible: true,
  },
  {
    id: "xai",
    label: "xAI (Grok)",
    envKey: "XAI_API_KEY",
    baseUrl: "https://api.x.ai/v1",
    chat: true,
    openAiCompatible: true,
  },
  {
    id: "custom",
    label: "Custom (OpenAI-compatible)",
    envKey: "CUSTOM_API_KEY",
    baseUrl: "",
    chat: true,
    openAiCompatible: true,
  },
];

export function getProvider(id: string): ProviderConfig | undefined {
  return PROVIDERS.find((p) => p.id === id);
}

export function resolveApiKey(
  providerId: string,
  userKey?: string,
): { key?: string; error?: string } {
  if (userKey && userKey.trim().length > 0) {
    return { key: userKey.trim() };
  }
  const provider = getProvider(providerId);
  if (!provider) return { error: `Unknown provider: ${providerId}` };
  const envKey = process.env[provider.envKey];
  if (!envKey) {
    return {
      error: `No API key found. Provide a key for ${provider.label} or set ${provider.envKey} in the environment.`,
    };
  }
  return { key: envKey };
}

// Streaming chat completion that yields token deltas and tool calls.
export async function* streamChat(
  req: ChatRequest,
): AsyncGenerator<ChatCompletionChunk> {
  // The explicit provider always wins. This is critical: model names like
  // "llama-3.3-70b-versatile" cannot be detected reliably, so we must trust
  // the provider the user actually selected.
  const providerId =
    req.provider && req.provider !== "auto"
      ? req.provider
      : req.model.startsWith("custom")
        ? "custom"
        : detectProvider(req.model);
  const provider = getProvider(providerId) ?? getProvider("openai");
  if (!provider) {
    throw new Error("No provider available for the requested model.");
  }

  const resolved = resolveApiKey(provider.id, req.apiKey);
  if (resolved.error || !resolved.key) {
    throw new Error(resolved.error ?? "Missing API key");
  }
  const apiKey = resolved.key;
  const baseUrl =
    req.baseUrl || provider.baseUrl || "https://api.openai.com/v1";

  if (provider.openAiCompatible) {
    yield* streamOpenAiCompatible({
      ...req,
      apiKey,
      baseUrl,
      model: remapModel(provider.id, req.model),
    });
  } else if (provider.id === "anthropic") {
    yield* streamAnthropic({ ...req, apiKey, baseUrl });
  } else if (provider.id === "google") {
    yield* streamGoogle({ ...req, apiKey, baseUrl });
  } else {
    throw new Error(`Provider ${provider.id} is not supported yet.`);
  }
}

function detectProvider(model: string): string {
  const m = model.toLowerCase();
  if (m.startsWith("gpt") || m.startsWith("o1") || m.startsWith("o3") || m.startsWith("dall"))
    return "openai";
  if (m.startsWith("claude")) return "anthropic";
  if (m.startsWith("gemini")) return "google";
  if (m.includes("groq")) return "groq";
  if (m.startsWith("mixtral") || m.startsWith("mistral")) return "mistral";
  if (m.startsWith("deepseek")) return "deepseek";
  if (m.startsWith("grok")) return "xai";
  return "openrouter";
}

// Map friendly model ids to provider-specific ids.
function remapModel(providerId: string, model: string): string {
  if (model.startsWith("custom/")) return model.replace("custom/", "");
  if (model === "auto") {
    const map: Record<string, string> = {
      openai: "gpt-4o-mini",
      openrouter: "openai/gpt-4o-mini",
      groq: "llama-3.3-70b-versatile",
      mistral: "mistral-small-latest",
      deepseek: "deepseek-chat",
      xai: "grok-2-latest",
    };
    return map[providerId] ?? model;
  }
  return model;
}

// ---- Rate-limit-aware fetch with automatic retry -------------------------

const RATE_LIMIT_MAX_RETRIES = 2;

// Parse how long to wait before retrying, in milliseconds.
// Checks the Retry-After header first, then scrapes the wait time from the
// error body (e.g. "Please try again in 28.7325s").
function parseRetryMs(retryAfterHeader: string | null, errorBody: string): number {
  if (retryAfterHeader) {
    const secs = parseFloat(retryAfterHeader);
    if (!Number.isNaN(secs)) return Math.min(Math.ceil(secs * 1000) + 500, 30000);
  }
  const m = errorBody.match(/try again in ([\d.]+)\s*s/i);
  if (m) return Math.min(Math.ceil(parseFloat(m[1]) * 1000) + 500, 30000);
  return -1; // signal: use exponential backoff instead
}

// Wraps fetch so that a 429 rate-limit response is retried automatically.
// On each retry, the optional onRetry callback can shrink the request body
// (e.g. strip tools, lower max_tokens) to fit within the remaining token budget.
async function fetchWithRetry(
  url: string,
  init: RequestInit,
  onRetry?: (attempt: number) => RequestInit,
): Promise<Response> {
  let currentInit = init;
  for (let attempt = 0; attempt <= RATE_LIMIT_MAX_RETRIES; attempt++) {
    const res = await fetch(url, currentInit);
    if (res.status !== 429) return res;

    // Rate limited. Read the body to extract the retry hint.
    const body = await res.text().catch(() => "");
    if (attempt === RATE_LIMIT_MAX_RETRIES) {
      throw new Error(
        `This model is rate-limited right now after ${RATE_LIMIT_MAX_RETRIES + 1} attempts. ` +
          `Please wait a moment and try again, or switch to a different model in the chat picker. ` +
          (body ? `Provider details: ${body.slice(0, 200)}` : ""),
      );
    }

    let waitMs = parseRetryMs(res.headers.get("retry-after"), body);
    if (waitMs < 0) waitMs = Math.min(2000 * Math.pow(2, attempt), 30000);
    await new Promise((r) => setTimeout(r, waitMs));
    // Shrink the request on retry to fit within the remaining token budget.
    if (onRetry) currentInit = onRetry(attempt);
  }
  throw new Error("Rate-limit retries exhausted.");
}

// Detect whether an error means the model does not support tool/function calling.
function isToolUnsupportedError(status: number, body: string): boolean {
  const text = `${status} ${body}`.toLowerCase();
  return (
    text.includes("tool") ||
    text.includes("function_call") ||
    text.includes("function call") ||
    text.includes("not support") && (text.includes("tool") || text.includes("function"))
  );
}

// Build the request body for an OpenAI-compatible chat request. Parameters that
// are not universally supported (tools, stream_options, temperature for
// reasoning models) are included conditionally so requests succeed on the
// widest range of providers.
function buildOpenAiBody(
  req: ChatRequest,
  includeTools: boolean,
  isReasoning: boolean,
): Record<string, unknown> {
  const body: Record<string, unknown> = {
    model: req.model,
    messages: req.messages,
    stream: true,
    max_tokens: req.maxTokens ?? 768,
  };
  // Reasoning models (o1, o3, deepseek-reasoner, etc.) reject temperature.
  if (!isReasoning) {
    body.temperature = req.temperature ?? 0.7;
  }
  if (includeTools && req.tools && req.tools.length > 0) {
    body.tools = req.tools;
  }
  return body;
}

async function* streamOpenAiCompatible(
  req: ChatRequest & { apiKey: string; baseUrl: string },
): AsyncGenerator<ChatCompletionChunk> {
  const url = `${req.baseUrl.replace(/\/$/, "")}/chat/completions`;
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    Authorization: `Bearer ${req.apiKey}`,
  };
  if (req.baseUrl.includes("openrouter.ai")) {
    headers["HTTP-Referer"] = "https://agent.app";
    headers["X-Title"] = "Aether Agent";
  }

  const isReasoning = /o1-|o3-|o4-|reasoner|reasoning/i.test(req.model);
  const hasTools = !!(req.tools && req.tools.length > 0);
  // Try with tools first. If the model rejects tools, retry without them.
  const attempts = hasTools ? [true, false] : [false];

  for (const includeTools of attempts) {
    const res = await fetchWithRetry(
      url,
      {
        method: "POST",
        headers,
        body: JSON.stringify(buildOpenAiBody(req, includeTools, isReasoning)),
      },
      // On rate-limit retry: strip tools and shrink max_tokens to fit the
      // remaining per-minute token budget. Tools are the single biggest cost.
      () => ({
        method: "POST",
        headers,
        body: JSON.stringify(buildOpenAiBody({ ...req, maxTokens: 512 }, false, isReasoning)),
      }),
    );

    if (!res.ok || !res.body) {
      const text = await res.text().catch(() => "");
      if (includeTools && isToolUnsupportedError(res.status, text)) continue;
      throw new Error(`Provider error (${res.status}): ${text.slice(0, 300)}`);
    }

    // Stream the response. Track whether we need to retry without tools.
    let retryWithoutTools = false;
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";
      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed.startsWith("data:")) continue;
        const data = trimmed.slice(5).trim();
        if (data === "[DONE]") return;
        try {
          const json = JSON.parse(data);
          if (json.error) {
            const msg = json.error.message || JSON.stringify(json.error);
            if (includeTools && isToolUnsupportedError(0, msg)) {
              retryWithoutTools = true;
              break;
            }
            throw new Error(`Provider error: ${msg.slice(0, 300)}`);
          }
          const choice = json.choices?.[0];
          if (!choice) continue;
          const delta = choice.delta ?? {};
          yield {
            delta: {
              role: delta.role,
              content: delta.content ?? "",
            },
            tool_calls: delta.tool_calls,
          };
        } catch (e) {
          if (e instanceof Error && e.message.startsWith("Provider error:")) throw e;
          // ignore non-JSON keepalive lines
        }
      }
      if (retryWithoutTools) break;
    }
    if (!retryWithoutTools) return; // completed successfully
  }
  throw new Error(
    "The request could not be completed with this model. It may not support tool/function calling. " +
      "Try selecting a different model in the chat picker.",
  );
}

async function* streamAnthropic(
  req: ChatRequest & { apiKey: string; baseUrl: string },
): AsyncGenerator<ChatCompletionChunk> {
  // Convert messages to Anthropic format.
  const system = req.messages
    .filter((m) => m.role === "system")
    .map((m) => m.content)
    .join("\n");
  const conv = req.messages
    .filter((m) => m.role !== "system")
    .map((m) => ({
      role: m.role === "assistant" ? "assistant" : "user",
      content: m.content,
    }));

  const res = await fetchWithRetry(`${req.baseUrl.replace(/\/$/, "")}/messages`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": req.apiKey,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model: req.model === "auto" ? "claude-3-5-sonnet-latest" : req.model,
      max_tokens: req.maxTokens ?? 768,
      system: system || undefined,
      messages: conv,
      stream: true,
    }),
  });

  if (!res.ok || !res.body) {
    const text = await res.text();
    throw new Error(`Anthropic error (${res.status}): ${text.slice(0, 300)}`);
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed.startsWith("data:")) continue;
      const data = trimmed.slice(5).trim();
      try {
        const json = JSON.parse(data);
        if (json.type === "content_block_delta" && json.delta?.type === "text_delta") {
          yield { delta: { content: json.delta.text } };
        }
      } catch {
        // ignore
      }
    }
  }
}

async function* streamGoogle(
  req: ChatRequest & { apiKey: string; baseUrl: string },
): AsyncGenerator<ChatCompletionChunk> {
  const system = req.messages
    .filter((m) => m.role === "system")
    .map((m) => m.content)
    .join("\n");
  const contents = req.messages
    .filter((m) => m.role === "user" || m.role === "assistant")
    .map((m) => ({
      role: m.role === "assistant" ? "model" : "user",
      parts: [{ text: m.content }],
    }));

  const model = req.model === "auto" ? "gemini-1.5-flash" : req.model;
  const res = await fetchWithRetry(
    `${req.baseUrl.replace(/\/$/, "")}/models/${model}:streamGenerateContent?alt=sse&key=${req.apiKey}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        systemInstruction: system ? { parts: [{ text: system }] } : undefined,
        contents,
      }),
    },
  );

  if (!res.ok || !res.body) {
    const text = await res.text();
    throw new Error(`Gemini error (${res.status}): ${text.slice(0, 300)}`);
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed.startsWith("data:")) continue;
      const data = trimmed.slice(5).trim();
      try {
        const json = JSON.parse(data);
        const text = json.candidates?.[0]?.content?.parts?.[0]?.text;
        if (text) yield { delta: { content: text } };
      } catch {
        // ignore
      }
    }
  }
}

export function getModelsForProvider(providerId: string): string[] {
  const common = ["auto"];
  const map: Record<string, string[]> = {
    openai: ["gpt-4o", "gpt-4o-mini", "o3-mini", "gpt-4-turbo"],
    anthropic: ["claude-3-5-sonnet-latest", "claude-3-5-haiku-latest", "claude-3-opus-latest"],
    google: ["gemini-1.5-pro", "gemini-1.5-flash", "gemini-2.0-flash-exp"],
    openrouter: ["openai/gpt-4o", "anthropic/claude-3.5-sonnet", "meta-llama/llama-3.3-70b-instruct"],
    groq: ["llama-3.3-70b-versatile", "mixtral-8x7b-32768", "gemma2-9b-it"],
    mistral: ["mistral-large-latest", "mistral-small-latest"],
    deepseek: ["deepseek-chat", "deepseek-reasoner"],
    xai: ["grok-2-latest", "grok-2-mini-latest"],
    custom: [],
  };
  return [...common, ...(map[providerId] ?? [])];
}

// Fetch the *actual* list of models exposed by a provider's API. Falls back to
// the static list above when no key is available or the endpoint is unreachable.
export async function fetchModels(opts: {
  provider: string;
  apiKey?: string;
  baseUrl?: string;
}): Promise<{ models: string[]; live: boolean }> {
  const provider = getProvider(opts.provider);
  const fallback = { models: getModelsForProvider(opts.provider), live: false };
  if (!provider) return fallback;

  const resolved = resolveApiKey(provider.id, opts.apiKey);
  const baseUrl = (opts.baseUrl || provider.baseUrl || "").replace(/\/$/, "");
  const key = resolved.key;

  try {
    if (provider.openAiCompatible) {
      if (!baseUrl) return fallback;
      const headers: Record<string, string> = {};
      if (key) headers.Authorization = `Bearer ${key}`;
      const res = await fetch(`${baseUrl}/models`, { headers });
      if (!res.ok) return fallback;
      const json = await res.json();
      const ids: string[] = (json.data ?? json.models ?? [])
        .map((m: any) => m.id ?? m.name)
        .filter((x: unknown): x is string => typeof x === "string" && !!x);
      if (ids.length === 0) return fallback;
      ids.sort((a, b) => a.localeCompare(b));
      return { models: ids, live: true };
    }

    if (provider.id === "anthropic") {
      if (!key) return fallback;
      const res = await fetch(`${baseUrl}/models`, {
        headers: { "x-api-key": key, "anthropic-version": "2023-06-01" },
      });
      if (!res.ok) return fallback;
      const json = await res.json();
      const ids: string[] = (json.data ?? [])
        .map((m: any) => m.id ?? m.display_name)
        .filter((x: unknown): x is string => typeof x === "string" && !!x);
      if (ids.length === 0) return fallback;
      ids.sort((a, b) => a.localeCompare(b));
      return { models: ids, live: true };
    }

    if (provider.id === "google") {
      if (!key) return fallback;
      const res = await fetch(`${baseUrl}/models?key=${key}`);
      if (!res.ok) return fallback;
      const json = await res.json();
      const ids: string[] = (json.models ?? [])
        .filter((m: any) => Array.isArray(m.supportedGenerationMethods) &&
          (m.supportedGenerationMethods.includes("generateContent") ||
            m.supportedGenerationMethods.includes("generateContentStream")))
        .map((m: any) => (m.name as string).replace(/^models\//, ""))
        .filter((x: unknown): x is string => typeof x === "string" && !!x);
      if (ids.length === 0) return fallback;
      ids.sort((a, b) => a.localeCompare(b));
      return { models: ids, live: true };
    }
  } catch {
    return fallback;
  }
  return fallback;
}
