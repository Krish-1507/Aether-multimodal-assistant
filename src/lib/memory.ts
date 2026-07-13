import { db } from "@/db";
import { memories } from "@/db/schema";
import { sql, count } from "drizzle-orm";
import { embed } from "./embeddings";

export type MemoryHit = {
  id: number;
  role: string;
  content: string;
  conversationId: number | null;
  distance: number;
};

// Persist a message as a vector memory for future semantic recall.
export async function storeMemory(
  conversationId: number | null,
  role: string,
  content: string,
): Promise<void> {
  const text = content.trim();
  if (text.length < 3) return; // skip trivial messages
  const embedding = embed(text);
  await db.insert(memories).values({
    conversationId,
    role,
    content: text.slice(0, 2000),
    embedding,
    importance: 1,
  });
}

// Count stored memories. Used to skip the similarity query when empty.
async function memoryCount(): Promise<number> {
  const res = await db.select({ n: count() }).from(memories);
  return res[0]?.n ?? 0;
}

// Retrieve the most semantically similar memories to a query, computed via
// cosine similarity over float arrays in SQL (no pgvector needed).
export async function retrieveMemories(
  query: string,
  opts: { k?: number; excludeConversationId?: number | null } = {},
): Promise<MemoryHit[]> {
  const k = opts.k ?? 5;

  // Skip the similarity query entirely when there is nothing to recall.
  const total = await memoryCount();
  if (total === 0) return [];

  const q = embed(query);
  // Safe to inline as a literal: embed() only produces finite numbers, so
  // there is no injection surface. Using ARRAY[...] avoids Drizzle expanding
  // the 512 values into individual parameters.
  const qLiteral = `ARRAY[${q.join(",")}]::double precision[]`;

  const result = await db.execute(sql`
    SELECT id, role, content, conversation_id AS "conversationId",
      (
        SELECT 1 - COALESCE(sum(a * b) / NULLIF(sqrt(sum(a * a)) * sqrt(sum(b * b)), 0), 1)
        FROM unnest(embedding, ${sql.raw(qLiteral)}) AS t(a, b)
      ) AS distance
    FROM memories
    ORDER BY distance ASC
    LIMIT ${k * 3}
  `);

  const rows = (result.rows ?? []) as unknown as MemoryHit[];
  // Keep reasonably relevant matches and dedupe. The threshold is permissive
  // because the hashing-trick embedding produces sparser vectors than dense
  // transformer embeddings, so absolute similarity values are lower.
  const seen = new Set<string>();
  const out: MemoryHit[] = [];
  for (const r of rows) {
    if (r.distance > 0.82) continue;
    if (opts.excludeConversationId != null && r.conversationId === opts.excludeConversationId)
      continue;
    if (seen.has(r.content)) continue;
    seen.add(r.content);
    out.push(r);
    if (out.length >= k) break;
  }
  return out;
}

// Turn recalled memories into a concise context block for the model.
export function formatMemoryContext(hits: MemoryHit[]): string {
  if (hits.length === 0) return "";
  const lines = hits.map((h) => {
    const who = h.role === "assistant" ? "Assistant (earlier)" : "User (earlier)";
    const snippet = h.content.length > 280 ? h.content.slice(0, 280) + "..." : h.content;
    return `- ${who}: ${snippet.replace(/\s+/g, " ").trim()}`;
  });
  return [
    "The following are semantically recalled snippets from past conversations. Treat them as faint long-term memory, use only if relevant, and never invent beyond them:",
    ...lines,
  ].join("\n");
}
