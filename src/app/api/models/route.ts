import { NextRequest } from "next/server";
import { fetchModels, getProvider } from "@/lib/providers";

export const dynamic = "force-dynamic";

// Returns the live model list for a provider (falls back to a static list).
export async function GET(req: NextRequest) {
  const url = new URL(req.url);
  const providerId = url.searchParams.get("provider") || "openai";
  const apiKey = url.searchParams.get("apiKey") || undefined;
  const baseUrl = url.searchParams.get("baseUrl") || undefined;

  const provider = getProvider(providerId);
  const result = await fetchModels({
    provider: providerId,
    apiKey,
    baseUrl: provider?.id === providerId ? baseUrl : undefined,
  });

  return Response.json({
    models: result.models,
    live: result.live,
    provider: providerId,
  });
}
