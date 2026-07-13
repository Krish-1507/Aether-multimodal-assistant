import type { ToolDefinition } from "./providers";

// ---- Tool implementations -------------------------------------------------

export type ToolResult = { id: string; name: string; result: string };

const calculator = async (args: { expression: string }): Promise<string> => {
  const expr = (args.expression || "").toString();
  // Safe-ish eval: only allow numbers, operators and parens.
  if (!/^[\d+\-*/().%\s]+$/.test(expr)) {
    return "Error: only arithmetic expressions are allowed.";
  }
  try {
    const value = Function(`"use strict"; return (${expr});`)();
    return `= ${value}`;
  } catch {
    return "Error: could not evaluate expression.";
  }
};

const webSearch = async (args: { query: string }): Promise<string> => {
  const q = encodeURIComponent(args.query);
  try {
    const res = await fetch(`https://duckduckgo.com/html/?q=${q}`, {
      headers: { "User-Agent": "Mozilla/5.0" },
    });
    const html = await res.text();
    const snippets: string[] = [];
    const re = /result__snippet[^>]*>(.*?)<\/a>/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(html)) !== null && snippets.length < 4) {
      snippets.push(m[1].replace(/<[^>]*>/g, "").trim());
    }
    if (!snippets.length) return "No results found.";
    return `Search results for "${args.query}":\n- ` + snippets.join("\n- ");
  } catch {
    return "Web search is temporarily unavailable.";
  }
};

const fetchUrl = async (args: { url: string }): Promise<string> => {
  try {
    const res = await fetch(args.url, { headers: { "User-Agent": "Mozilla/5.0" } });
    const text = await res.text();
    const cleaned = text
      .replace(/<script[\s\S]*?<\/script>/gi, "")
      .replace(/<style[\s\S]*?<\/style>/gi, "")
      .replace(/<[^>]*>/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 4000);
    return `Content from ${args.url}:\n${cleaned}`;
  } catch {
    return "Could not fetch the URL.";
  }
};

const currentTime = async (): Promise<string> => {
  return `Current UTC time: ${new Date().toUTCString()}`;
};

const codeRun = async (args: { language: string; code: string }): Promise<string> => {
  // For security we only support a tiny sandbox for JS via Function, plus a
  // note that other languages require an external executor.
  if (args.language === "javascript" || args.language === "js") {
    try {
      const logs: string[] = [];
      const fn = new Function("console", args.code);
      const fakeConsole = { log: (...a: unknown[]) => logs.push(a.join(" ")) };
      const ret = fn(fakeConsole);
      if (ret !== undefined) logs.push("=> " + JSON.stringify(ret));
      return logs.join("\n") || "(no output)";
    } catch (e) {
      return "Error: " + (e as Error).message;
    }
  }
  return `Sandboxed execution for '${args.language}' is not available in this environment. Code was received but not executed.`;
};

// ---- Tool registry --------------------------------------------------------

export const TOOL_DEFINITIONS: ToolDefinition[] = [
  {
    type: "function",
    function: {
      name: "calculator",
      description: "Evaluate a math expression. Use for arithmetic, percentages, unit math.",
      parameters: {
        type: "object",
        properties: { expression: { type: "string", description: "e.g. (12*8)/3 + 4" } },
        required: ["expression"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "web_search",
      description: "Search the web for current information, facts, news, or recent events.",
      parameters: {
        type: "object",
        properties: { query: { type: "string" } },
        required: ["query"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "fetch_url",
      description: "Fetch and read the text content of a web page by URL.",
      parameters: {
        type: "object",
        properties: { url: { type: "string" } },
        required: ["url"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "run_code",
      description: "Run a short snippet of code (javascript supported) to compute or demonstrate.",
      parameters: {
        type: "object",
        properties: {
          language: { type: "string", description: "javascript, python, etc." },
          code: { type: "string" },
        },
        required: ["language", "code"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "current_time",
      description: "Get the current date and time in UTC.",
      parameters: { type: "object", properties: {} },
    },
  },
  {
    type: "function",
    function: {
      name: "generate_image",
      description: "Generate an image from a prompt. Use when the user explicitly wants an image.",
      parameters: {
        type: "object",
        properties: {
          prompt: { type: "string" },
          size: { type: "string", description: "1024x1024, 1024x1792, 1792x1024" },
        },
        required: ["prompt"],
      },
    },
  },
];

export async function executeTool(
  name: string,
  args: Record<string, unknown>,
): Promise<string> {
  switch (name) {
    case "calculator":
      return calculator(args as { expression: string });
    case "web_search":
      return webSearch(args as { query: string });
    case "fetch_url":
      return fetchUrl(args as { url: string });
    case "current_time":
      return currentTime();
    case "run_code":
      return codeRun(args as { language: string; code: string });
    default:
      return `Unknown tool: ${name}`;
  }
}

// Lightweight intent classifier used for fast routing before the LLM call.
export function classifyIntent(message: string): {
  intent: "chat" | "image" | "video" | "code" | "search";
  confidence: number;
} {
  const m = message.toLowerCase();
  const imageWords = ["image", "picture", "photo", "draw", "paint", "render", "generate an image"];
  const videoWords = ["video", "animation", "animate", "clip", "film"];
  const codeWords = ["write code", "function", "script", "bug", "debug", "python", "javascript"];
  const searchWords = ["search", "latest", "news", "what is happening", "current"];

  if (videoWords.some((w) => m.includes(w))) return { intent: "video", confidence: 0.8 };
  if (imageWords.some((w) => m.includes(w))) return { intent: "image", confidence: 0.8 };
  if (codeWords.some((w) => m.includes(w))) return { intent: "code", confidence: 0.7 };
  if (searchWords.some((w) => m.includes(w))) return { intent: "search", confidence: 0.6 };
  return { intent: "chat", confidence: 0.5 };
}
