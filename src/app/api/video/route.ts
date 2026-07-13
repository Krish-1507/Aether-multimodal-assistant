import { NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { generateVideo } from "@/lib/media";
import { db } from "@/db";
import { generations } from "@/db/schema";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(req: NextRequest) {
  let body: any;
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const {
    prompt,
    model = "auto",
    duration = 5,
    apiKey,
    baseUrl,
    provider = "openai",
  } = body;

  if (!prompt || typeof prompt !== "string") {
    return Response.json({ error: "Prompt is required" }, { status: 400 });
  }

  const [row] = await db
    .insert(generations)
    .values({ type: "video", prompt, status: "pending", conversationId: body.conversationId ?? null })
    .returning();

  try {
    const { url, status, meta } = await generateVideo({
      prompt,
      model,
      duration,
      apiKey,
      baseUrl,
      provider,
    });
    await db.update(generations).set({ url, status, meta }).where(eq(generations.id, row.id));
    return Response.json({ id: row.id, url, status, meta });
  } catch (err) {
    await db.update(generations).set({ status: "error", meta: { error: (err as Error).message } }).where(eq(generations.id, row.id));
    return Response.json({ error: (err as Error).message }, { status: 502 });
  }
}
