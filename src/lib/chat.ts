import { db } from "@/db";
import { conversations, messages } from "@/db/schema";
import { eq, asc } from "drizzle-orm";
import type { ChatMessage, ToolCallRequest } from "./providers";

export async function getOrCreateConversation(
  id: number | null,
  model: string,
  provider: string,
  firstUserText: string,
): Promise<number> {
  if (id) {
    const existing = await db
      .select()
      .from(conversations)
      .where(eq(conversations.id, id))
      .limit(1);
    if (existing.length) return existing[0].id;
  }
  const title =
    firstUserText.length > 48 ? firstUserText.slice(0, 48) + "…" : firstUserText;
  const [row] = await db
    .insert(conversations)
    .values({ title, model, provider })
    .returning();
  return row.id;
}

export async function getHistory(conversationId: number, limit = 20): Promise<ChatMessage[]> {
  const rows = await db
    .select()
    .from(messages)
    .where(eq(messages.conversationId, conversationId))
    .orderBy(asc(messages.createdAt))
    .limit(limit);
  return rows.map((r) => ({ role: r.role as ChatMessage["role"], content: r.content }));
}

export async function appendMessage(
  conversationId: number,
  role: string,
  content: string,
  extra: {
    reasoning?: string;
    toolCalls?: { id: string; name: string; args: Record<string, unknown>; result?: string }[];
    model?: string;
    provider?: string;
    tokens?: number;
  } = {},
) {
  await db.insert(messages).values({
    conversationId,
    role,
    content,
    reasoning: extra.reasoning,
    toolCalls: extra.toolCalls ?? [],
    model: extra.model,
    provider: extra.provider,
    tokens: extra.tokens ?? 0,
  });
  await db
    .update(conversations)
    .set({ updatedAt: new Date() })
    .where(eq(conversations.id, conversationId));
}

export function parseToolCalls(calls: ToolCallRequest[] | undefined) {
  if (!calls) return [];
  return calls
    .filter((c) => c.function?.name)
    .map((c) => {
      let args: Record<string, unknown> = {};
      try {
        args = JSON.parse(c.function.arguments || "{}");
      } catch {
        args = {};
      }
      return { id: c.id, name: c.function.name, args };
    });
}
