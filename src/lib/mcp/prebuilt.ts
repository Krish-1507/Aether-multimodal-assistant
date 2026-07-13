import type { BuiltinServer } from "./types";
import { webSearch, scrapePage, deepResearch, formatSearchResults } from "../research";

// Namespaced tool name helper so tools across servers never collide.
export function ns(server: string, tool: string) {
  return `mcp__${server}__${tool}`;
}

// ---- Web Research MCP ----------------------------------------------------
const webServer: BuiltinServer = {
  meta: {
    name: "web",
    label: "Web Research",
    description:
      "Live web search, page scraping, and multi-source deep research with citations. Grounds answers in real-world, current data.",
    transport: "builtin",
    icon: "globe",
    kind: "prebuilt",
  },
  tools: [
    {
      definition: {
        type: "function",
        function: {
          name: ns("web", "search"),
          description: "Search the web for current info. Prefer this over guessing.",
          parameters: {
            type: "object",
            properties: { query: { type: "string" } },
            required: ["query"],
          },
        },
      },
      execute: async (args) => {
        const q = String(args.query ?? "").trim();
        if (!q) return "Error: query is required.";
        const results = await webSearch(q, 6);
        return formatSearchResults(results);
      },
    },
    {
      definition: {
        type: "function",
        function: {
          name: ns("web", "scrape"),
          description: "Read the text content of a web page by URL.",
          parameters: {
            type: "object",
            properties: {
              url: { type: "string" },
              max_chars: { type: "number" },
            },
            required: ["url"],
          },
        },
      },
      execute: async (args) => {
        const url = String(args.url ?? "").trim();
        if (!url) return "Error: url is required.";
        const page = await scrapePage(url, Number(args.max_chars) || 6000);
        return `Title: ${page.title || "(none)"}\nURL: ${page.url}\nWord count: ${page.wordCount}\n\n${page.text}`;
      },
    },
    {
      definition: {
        type: "function",
        function: {
          name: ns("web", "deep_research"),
          description: "Research a question across multiple web sources with citations.",
          parameters: {
            type: "object",
            properties: {
              query: { type: "string" },
              sources: { type: "number" },
            },
            required: ["query"],
          },
        },
      },
      execute: async (args) => {
        const q = String(args.query ?? "").trim();
        if (!q) return "Error: query is required.";
        const brief = await deepResearch(q, Number(args.sources) || 4);
        return (
          brief.briefing +
          "\n\nSOURCE_URLS:\n" +
          brief.sources.map((s, i) => `[${i + 1}] ${s.url}`).join("\n")
        );
      },
    },
  ],
};

// ---- GitHub MCP (public REST API, keyless) -------------------------------
const githubServer: BuiltinServer = {
  meta: {
    name: "github",
    label: "GitHub",
    description: "Search public repositories and read files/READMEs from GitHub. No token required for public data.",
    transport: "builtin",
    icon: "code",
    kind: "prebuilt",
  },
  tools: [
    {
      definition: {
        type: "function",
        function: {
          name: ns("github", "search_repos"),
          description: "Search public GitHub repositories.",
          parameters: {
            type: "object",
            properties: {
              query: { type: "string" },
              language: { type: "string" },
            },
            required: ["query"],
          },
        },
      },
      execute: async (args) => {
        let q = String(args.query ?? "");
        if (args.language) q += ` language:${args.language}`;
        const res = await fetch(
          `https://api.github.com/search/repositories?q=${encodeURIComponent(q)}&sort=stars&per_page=5`,
          { headers: { Accept: "application/vnd.github+json", "User-Agent": "AetherAgent" }, signal: AbortSignal.timeout(12000) },
        );
        if (!res.ok) return `GitHub search failed (HTTP ${res.status}).`;
        const json = await res.json();
        const items = (json.items ?? []).slice(0, 5);
        if (!items.length) return "No repositories found.";
        return items
          .map((r: any, i: number) =>
            `[${i + 1}] ${r.full_name} (★${r.stargazers_count})\n${r.description || "(no description)"}\n${r.html_url}`,
          )
          .join("\n\n");
      },
    },
    {
      definition: {
        type: "function",
        function: {
          name: ns("github", "get_readme"),
          description: "Fetch a GitHub repository README.",
          parameters: {
            type: "object",
            properties: { repo: { type: "string" } },
            required: ["repo"],
          },
        },
      },
      execute: async (args) => {
        const repo = String(args.repo ?? "").trim();
        const res = await fetch(`https://api.github.com/repos/${repo}/readme`, {
          headers: { Accept: "application/vnd.github.raw", "User-Agent": "AetherAgent" },
          signal: AbortSignal.timeout(12000),
        });
        if (!res.ok) return `Could not fetch README (HTTP ${res.status}). Check owner/repo.`;
        const text = await res.text();
        return text.slice(0, 6000);
      },
    },
  ],
};

// ---- Knowledge Base MCP (uses our vector memory) -------------------------
const knowledgeServer: BuiltinServer = {
  meta: {
    name: "knowledge",
    label: "Knowledge Base",
    description: "Save durable notes to long-term vector memory and recall relevant facts across all conversations.",
    transport: "builtin",
    icon: "aperture",
    kind: "prebuilt",
  },
  tools: [
    {
      definition: {
        type: "function",
        function: {
          name: ns("knowledge", "remember"),
          description: "Save a fact or note to long-term memory.",
          parameters: {
            type: "object",
            properties: { content: { type: "string" } },
            required: ["content"],
          },
        },
      },
      execute: async (args) => {
        const { storeMemory } = await import("../memory");
        const content = String(args.content ?? "").trim();
        if (!content) return "Error: content is required.";
        await storeMemory(null, "assistant", `[NOTE] ${content}`);
        return `Saved to long-term memory: "${content.slice(0, 120)}"`;
      },
    },
    {
      definition: {
        type: "function",
        function: {
          name: ns("knowledge", "recall"),
          description: "Recall relevant notes from long-term memory.",
          parameters: {
            type: "object",
            properties: { query: { type: "string" } },
            required: ["query"],
          },
        },
      },
      execute: async (args) => {
        const { retrieveMemories } = await import("../memory");
        const hits = await retrieveMemories(String(args.query ?? ""), { k: 5 });
        if (!hits.length) return "No relevant memories found.";
        return hits.map((h, i) => `[${i + 1}] (${h.role}) ${h.content.slice(0, 200)}`).join("\n");
      },
    },
  ],
};

// ---- Utilities MCP -------------------------------------------------------
const utilsServer: BuiltinServer = {
  meta: {
    name: "utils",
    label: "Utilities",
    description: "Calculator, current date/time, and sandboxed code execution.",
    transport: "builtin",
    icon: "calculator",
    kind: "prebuilt",
  },
  tools: [
    {
      definition: {
        type: "function",
        function: {
          name: ns("utils", "calculator"),
          description: "Evaluate a math expression.",
          parameters: {
            type: "object",
            properties: { expression: { type: "string" } },
            required: ["expression"],
          },
        },
      },
      execute: async (args) => {
        const expr = String(args.expression ?? "");
        if (!/^[\d+\-*/().%\s]+$/.test(expr)) return "Error: only arithmetic expressions are allowed.";
        try {
          const value = Function(`"use strict"; return (${expr});`)();
          return `= ${value}`;
        } catch {
          return "Error: could not evaluate expression.";
        }
      },
    },
    {
      definition: {
        type: "function",
        function: {
          name: ns("utils", "current_time"),
          description: "Get the current date and time.",
          parameters: { type: "object", properties: {} },
        },
      },
      execute: async () => `${new Date().toUTCString()} (ISO ${new Date().toISOString()})`,
    },
    {
      definition: {
        type: "function",
        function: {
          name: ns("utils", "run_code"),
          description: "Run a short JavaScript snippet.",
          parameters: {
            type: "object",
            properties: { code: { type: "string" } },
            required: ["code"],
          },
        },
      },
      execute: async (args) => {
        try {
          const logs: string[] = [];
          const fn = new Function("console", String(args.code ?? ""));
          const ret = fn({ log: (...a: unknown[]) => logs.push(a.join(" ")) });
          if (ret !== undefined) logs.push("=> " + (typeof ret === "object" ? JSON.stringify(ret) : String(ret)));
          return logs.join("\n") || "(no output)";
        } catch (e) {
          return "Error: " + (e as Error).message;
        }
      },
    },
  ],
};

export const PREBUILT_SERVERS: BuiltinServer[] = [
  webServer,
  githubServer,
  knowledgeServer,
  utilsServer,
];

export function getBuiltinServer(name: string): BuiltinServer | undefined {
  return PREBUILT_SERVERS.find((s) => s.meta.name === name);
}
