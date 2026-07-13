import { NextRequest } from "next/server";
import { db } from "@/db";
import { skills } from "@/db/schema";
import { eq } from "drizzle-orm";
import { PREBUILT_SKILLS } from "@/lib/skills";

export const dynamic = "force-dynamic";

// Ensure prebuilt skills exist in the DB on first read, then list all.
export async function GET() {
  const existing = await db.select().from(skills);
  const existingNames = new Set(existing.map((s) => s.name));
  const toSeed = PREBUILT_SKILLS.filter((s) => !existingNames.has(s.name));
  if (toSeed.length) {
    await db.insert(skills).values(
      toSeed.map((s) => ({
        name: s.name,
        label: s.label,
        description: s.description,
        prompt: s.prompt,
        kind: s.kind,
        enabled: false,
      })),
    );
  }
  const all = await db.select().from(skills).orderBy(skills.createdAt);
  return Response.json({ skills: all });
}

// Add a custom skill.
export async function POST(req: NextRequest) {
  let body: any;
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "Invalid JSON" }, { status: 400 });
  }
  const { label, description, prompt } = body;
  if (!prompt || typeof prompt !== "string") {
    return Response.json({ error: "prompt is required" }, { status: 400 });
  }
  const name = (body.name || label || "custom-skill-" + Date.now())
    .toString()
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, "-")
    .slice(0, 40);
  const [row] = await db
    .insert(skills)
    .values({
      name,
      label: label || name,
      description: description || "Custom skill",
      prompt,
      kind: "custom",
      enabled: !!body.enabled,
    })
    .returning();
  return Response.json({ skill: row });
}
