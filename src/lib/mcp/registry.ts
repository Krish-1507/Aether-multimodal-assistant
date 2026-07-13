import { db } from "@/db";
import { mcps } from "@/db/schema";
import { eq } from "drizzle-orm";
import type { ToolDefinition } from "../providers";
import { PREBUILT_SERVERS, getBuiltinServer } from "./prebuilt";
import { ensureConnected, listRemoteTools, callRemoteTool } from "./client";
import type { BuiltinServer } from "./types";

export type ActiveToolkit = {
  definitions: ToolDefinition[];
  execute: (name: string, args: Record<string, unknown>) => Promise<string>;
  toolServer: Record<string, string>; // toolName -> server label (for UI)
};

const coreServer: BuiltinServer = {
  meta: {
    name: "core",
    label: "Core",
    description: "Image generation.",
    transport: "builtin",
    icon: "image",
    kind: "prebuilt",
  },
  tools: [
    {
      definition: {
        type: "function",
        function: {
          name: "generate_image",
          description: "Generate an image from a prompt. Use only when asked for an image.",
          parameters: {
            type: "object",
            properties: {
              prompt: { type: "string" },
              size: { type: "string" },
            },
            required: ["prompt"],
          },
        },
      },
      execute: async (args) => {
        // Defer import to avoid circulars with the chat route.
        const { generateImage } = await import("../media");
        try {
          const { url } = await generateImage({
            prompt: String(args.prompt ?? ""),
            size: (args.size as string) || "1024x1024",
          });
          return `Image generated successfully. URL: ${url}`;
        } catch (e) {
          return `Image generation unavailable: ${(e as Error).message}`;
        }
      },
    },
  ],
};

// The toolkit is assembled per request: core tools (always on) + every
// enabled builtin MCP + every enabled custom HTTP MCP (discovered live).
export async function getActiveToolkit(): Promise<ActiveToolkit> {
  const definitions: ToolDefinition[] = [];
  const executors = new Map<string, (args: Record<string, unknown>) => Promise<string>>();
  const toolServer: Record<string, string> = {};

  const register = (
    serverLabel: string,
    def: ToolDefinition,
    exec: (args: Record<string, unknown>) => Promise<string>,
  ) => {
    definitions.push(def);
    executors.set(def.function.name, exec);
    toolServer[def.function.name] = serverLabel;
  };

  // 1. Always-on core tools.
  for (const t of coreServer.tools) register(coreServer.meta.label, t.definition, t.execute);

  // 2. Enabled MCP servers from the DB.
  const rows = await db.select().from(mcps).where(eq(mcps.enabled, true));

  for (const row of rows) {
    if (row.transport === "builtin" || row.kind === "prebuilt") {
      const server = getBuiltinServer(row.name);
      if (!server) continue;
      for (const t of server.tools) register(server.meta.label, t.definition, t.execute);
    } else if (row.transport === "http" && row.url) {
      // Discover tools from a remote MCP server.
      try {
        await ensureConnected(row.url, row.headers ?? {});
        const remoteTools = await listRemoteTools(row.url, row.headers ?? {});
        for (const rt of remoteTools) {
          register(
            row.label,
            rt,
            (args) => callRemoteTool(row.url!, rt.function.name, args, row.headers ?? {}),
          );
        }
      } catch {
        // skip unreachable server
      }
    }
  }

  const execute = async (name: string, args: Record<string, unknown>) => {
    const fn = executors.get(name);
    if (!fn) return `Tool "${name}" is not available.`;
    try {
      return await fn(args);
    } catch (e) {
      return `Tool "${name}" failed: ${(e as Error).message}`;
    }
  };

  return { definitions, execute, toolServer };
}

// Static list of prebuilt servers for the settings UI / seeding.
export function prebuiltCatalog() {
  return PREBUILT_SERVERS.map((s) => s.meta);
}
