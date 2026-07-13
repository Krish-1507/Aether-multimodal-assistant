import { desc } from "drizzle-orm";
import { db } from "@/db";
import { generations } from "@/db/schema";

export const dynamic = "force-dynamic";

// Gallery of recent image/video generations (agent memory of media).
export async function GET() {
  const rows = await db
    .select()
    .from(generations)
    .orderBy(desc(generations.createdAt))
    .limit(60);
  return Response.json({ generations: rows });
}
