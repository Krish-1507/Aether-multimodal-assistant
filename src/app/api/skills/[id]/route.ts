import { NextRequest } from "next/server";
import { db } from "@/db";
import { skills } from "@/db/schema";
import { eq } from "drizzle-orm";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

export async function PATCH(req: NextRequest, { params }: Params) {
  const { id } = await params;
  const body = await req.json().catch(() => ({}));
  const sid = Number(id);
  if (typeof body.enabled === "boolean") {
    await db.update(skills).set({ enabled: body.enabled }).where(eq(skills.id, sid));
  }
  return Response.json({ ok: true });
}

export async function DELETE(_req: NextRequest, { params }: Params) {
  const { id } = await params;
  await db.delete(skills).where(eq(skills.id, Number(id)));
  return Response.json({ ok: true });
}
