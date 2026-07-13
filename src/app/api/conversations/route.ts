import { NextRequest } from "next/server";
import { desc } from "drizzle-orm";
import { db } from "@/db";
import { conversations, messages } from "@/db/schema";

export const dynamic = "force-dynamic";

// List conversations (most recent first).
export async function GET() {
  const rows = await db
    .select()
    .from(conversations)
    .orderBy(desc(conversations.updatedAt))
    .limit(50);
  return Response.json({ conversations: rows });
}

// Create a new conversation.
export async function POST(req: NextRequest) {
  let body: any = {};
  try {
    body = await req.json();
  } catch {
    body = {};
  }
  const title = (body.title as string) || "New conversation";
  const model = (body.model as string) || "auto";
  const provider = (body.provider as string) || "auto";
  const [row] = await db
    .insert(conversations)
    .values({ title, model, provider })
    .returning();
  return Response.json({ conversation: row });
}
