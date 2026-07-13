// Minimal MCP (Model Context Protocol) client over the Streamable HTTP transport.
// Implements the JSON-RPC handshake: initialize → tools/list → tools/call.
// Works against any spec-compliant MCP HTTP server.

import type { ToolDefinition } from "../providers";

let idCounter = 0;
function nextId() {
  return ++idCounter;
}

type RpcResponse = {
  result?: any;
  error?: { code: number; message: string; data?: unknown };
};

async function rpcCall(
  url: string,
  method: string,
  params: Record<string, unknown> = {},
  headers: Record<string, string> = {},
  sessionId?: string,
): Promise<RpcResponse> {
  const body = {
    jsonrpc: "2.0",
    id: nextId(),
    method,
    params,
  };
  const reqHeaders: Record<string, string> = {
    "Content-Type": "application/json",
    Accept: "application/json, text/event-stream",
    ...headers,
  };
  if (sessionId) reqHeaders["Mcp-Session-Id"] = sessionId;

  const res = await fetch(url, {
    method: "POST",
    headers: reqHeaders,
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(15000),
  });

  const newSession = res.headers.get("Mcp-Session-Id") ?? undefined;
  if (newSession) activeSessions.set(url, newSession);

  const contentType = res.headers.get("content-type") || "";
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    return { error: { code: res.status, message: `HTTP ${res.status}: ${text.slice(0, 200)}` } };
  }

  // Streamable HTTP may respond with SSE (data: {...}) or plain JSON.
  if (contentType.includes("text/event-stream")) {
    const raw = await res.text();
    const dataLines = raw
      .split("\n")
      .filter((l) => l.startsWith("data:"))
      .map((l) => l.slice(5).trim())
      .filter(Boolean);
    for (const line of dataLines) {
      try {
        const parsed = JSON.parse(line);
        if (parsed.id === body.id) return { result: parsed.result, error: parsed.error };
      } catch {
        /* ignore non-JSON */
      }
    }
    return { error: { code: -1, message: "No matching response in SSE stream." } };
  }

  const json = await res.json().catch(() => ({}));
  return { result: json.result, error: json.error };
}

const activeSessions = new Map<string, string>();

export async function connectMcpServer(
  url: string,
  headers: Record<string, string> = {},
): Promise<{ ok: boolean; protocolVersion?: string; error?: string }> {
  try {
    const init = await rpcCall(
      url,
      "initialize",
      {
        protocolVersion: "2024-11-05",
        capabilities: {},
        clientInfo: { name: "aether-agent", version: "1.0.0" },
      },
      headers,
    );
    if (init.error) return { ok: false, error: init.error.message };
    // Send initialized notification (best effort).
    await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json", ...headers },
      body: JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized", params: {} }),
      signal: AbortSignal.timeout(8000),
    }).catch(() => {});
    return { ok: true, protocolVersion: init.result?.protocolVersion };
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
}

export async function listRemoteTools(
  url: string,
  headers: Record<string, string> = {},
): Promise<ToolDefinition[]> {
  const session = activeSessions.get(url);
  const res = await rpcCall(url, "tools/list", {}, headers, session);
  if (res.error || !res.result?.tools) return [];
  return (res.result.tools as any[])
    .filter((t) => t && t.name)
    .map((t) => ({
      type: "function" as const,
      function: {
        name: t.name,
        description: t.description ?? `Remote tool: ${t.name}`,
        parameters: t.inputSchema ?? { type: "object", properties: {} },
      },
    }));
}

export async function callRemoteTool(
  url: string,
  toolName: string,
  args: Record<string, unknown>,
  headers: Record<string, string> = {},
): Promise<string> {
  const session = activeSessions.get(url);
  const res = await rpcCall(
    url,
    "tools/call",
    { name: toolName, arguments: args },
    headers,
    session,
  );
  if (res.error) return `Remote tool error: ${res.error.message}`;
  const content = res.result?.content;
  if (Array.isArray(content)) {
    return content
      .map((c: any) => (typeof c.text === "string" ? c.text : JSON.stringify(c)))
      .join("\n");
  }
  if (typeof res.result === "string") return res.result;
  return JSON.stringify(res.result ?? {}).slice(0, 4000);
}

export async function ensureConnected(
  url: string,
  headers: Record<string, string> = {},
): Promise<void> {
  if (activeSessions.has(url)) return;
  await connectMcpServer(url, headers);
}
