import { NextRequest } from "next/server";
import { db } from "@/db";
import { mcps } from "@/db/schema";
import { eq } from "drizzle-orm";
import { prebuiltCatalog } from "@/lib/mcp/registry";
import { ensureConnected, listRemoteTools, connectMcpServer } from "@/lib/mcp/client";

export const dynamic = "force-dynamic";

// List configured MCP servers + the prebuilt catalog.
export async function GET() {
  const rows = await db.select().from(mcps).orderBy(mcps.createdAt);
  return Response.json({ servers: rows, prebuilt: prebuiltCatalog() });
}

// Add a custom MCP server (HTTP transport) or enable a prebuilt one by name.
export async function POST(req: NextRequest) {
  let body: any;
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const { action } = body;

  if (action === "add_prebuilt" && body.name) {
    // Insert/enable a prebuilt server.
    const existing = await db.select().from(mcps).where(eq(mcps.name, body.name)).limit(1);
    if (existing.length) {
      await db.update(mcps).set({ enabled: true }).where(eq(mcps.name, body.name));
      return Response.json({ ok: true });
    }
    const meta = prebuiltCatalog().find((p) => p.name === body.name);
    await db.insert(mcps).values({
      name: body.name,
      label: meta?.label ?? body.name,
      description: meta?.description ?? "",
      kind: "prebuilt",
      transport: "builtin",
      enabled: true,
    });
    return Response.json({ ok: true });
  }

  // Add a custom HTTP MCP server.
  const { label, url, headers, command } = body;
  if (!url || typeof url !== "string") {
    return Response.json({ error: "url is required for a custom MCP server" }, { status: 400 });
  }
  const name = (body.name || label || "custom-" + Date.now())
    .toString()
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, "-")
    .slice(0, 40);

  // Try to connect and discover tools (best effort — store regardless).
  let connected = false;
  let toolCount = 0;
  try {
    const init = await connectMcpServer(url, headers ?? {});
    if (init.ok) {
      connected = true;
      const tools = await listRemoteTools(url, headers ?? {});
      toolCount = tools.length;
    }
  } catch {
    /* store anyway; user can retry */
  }

  const [row] = await db
    .insert(mcps)
    .values({
      name,
      label: label || name,
      description: body.description || `Custom MCP server at ${url}`,
      kind: "custom",
      transport: command ? "stdio" : "http",
      url,
      command: command || null,
      headers: headers ?? {},
      enabled: true,
    })
    .returning();

  return Response.json({ server: row, connected, toolCount });
}
