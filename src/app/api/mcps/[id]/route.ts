import { NextRequest } from "next/server";
import { db } from "@/db";
import { mcps } from "@/db/schema";
import { eq } from "drizzle-orm";
import { connectMcpServer, listRemoteTools } from "@/lib/mcp/client";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

// Test connection / refresh tools for a custom MCP server.
export async function POST(_req: NextRequest, { params }: Params) {
  const { id } = await params;
  const convId = Number(id);
  const rows = await db.select().from(mcps).where(eq(mcps.id, convId)).limit(1);
  if (!rows.length) return Response.json({ error: "Not found" }, { status: 404 });
  const row = rows[0];
  if (!row.url) return Response.json({ error: "No URL configured" }, { status: 400 });
  const init = await connectMcpServer(row.url, row.headers ?? {});
  if (!init.ok) return Response.json({ error: init.error ?? "Connection failed" }, { status: 502 });
  const tools = await listRemoteTools(row.url, row.headers ?? {});
  return Response.json({ connected: true, protocolVersion: init.protocolVersion, tools });
}

// Toggle enabled, or delete.
export async function PATCH(req: NextRequest, { params }: Params) {
  const { id } = await params;
  const body = await req.json().catch(() => ({}));
  const convId = Number(id);
  if (typeof body.enabled === "boolean") {
    await db.update(mcps).set({ enabled: body.enabled }).where(eq(mcps.id, convId));
  }
  return Response.json({ ok: true });
}

export async function DELETE(_req: NextRequest, { params }: Params) {
  const { id } = await params;
  await db.delete(mcps).where(eq(mcps.id, Number(id)));
  return Response.json({ ok: true });
}
