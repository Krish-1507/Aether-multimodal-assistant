import { eq, asc } from "drizzle-orm";
import { db } from "@/db";
import { conversations, messages } from "@/db/schema";

export const dynamic = "force-dynamic";

// Get a single conversation with its messages.
export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const convId = Number(id);
  if (!Number.isFinite(convId)) {
    return Response.json({ error: "Invalid id" }, { status: 400 });
  }
  const conv = await db
    .select()
    .from(conversations)
    .where(eq(conversations.id, convId))
    .limit(1);
  if (!conv.length) {
    return Response.json({ error: "Not found" }, { status: 404 });
  }
  const msgs = await db
    .select()
    .from(messages)
    .where(eq(messages.conversationId, convId))
    .orderBy(asc(messages.createdAt));
  return Response.json({ conversation: conv[0], messages: msgs });
}

// Rename a conversation.
export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const convId = Number(id);
  const body = await req.json().catch(() => ({}));
  await db
    .update(conversations)
    .set({ title: body.title ?? "Untitled", updatedAt: new Date() })
    .where(eq(conversations.id, convId));
  return Response.json({ ok: true });
}

// Delete a conversation (cascade removes messages).
export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const convId = Number(id);
  await db.delete(conversations).where(eq(conversations.id, convId));
  return Response.json({ ok: true });
}
