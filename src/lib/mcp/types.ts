import type { ToolDefinition } from "../providers";

// Core MCP type definitions.

export type McpTransport = "builtin" | "http" | "stdio";

export type McpServerMeta = {
  name: string; // slug
  label: string;
  description: string;
  kind: "prebuilt" | "custom";
  transport: McpTransport;
  url?: string;
  command?: string;
  icon?: string; // icon name from our Icon set
  enabled: boolean;
};

// A builtin tool implementation lives in-process.
export type BuiltinTool = {
  definition: ToolDefinition;
  execute: (args: Record<string, unknown>) => Promise<string>;
};

// A builtin MCP server exposes one or more tools.
export type BuiltinServer = {
  meta: Omit<McpServerMeta, "kind" | "enabled"> & { kind: "prebuilt" };
  tools: BuiltinTool[];
};

// A discovered tool from a remote (HTTP) MCP server.
export type RemoteTool = {
  serverName: string;
  definition: ToolDefinition;
};
