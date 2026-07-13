import { PROVIDERS, getModelsForProvider } from "@/lib/providers";

export const dynamic = "force-dynamic";

// Public configuration for the UI: providers, models, and which env keys are set.
export async function GET() {
  const providers = PROVIDERS.map((p) => ({
    id: p.id,
    label: p.label,
    chat: !!p.chat,
    image: !!p.image,
    openAiCompatible: p.openAiCompatible,
    models: getModelsForProvider(p.id),
    // Only reveal whether a key is configured, never the key itself.
    configured: !!process.env[p.envKey],
  }));
  return Response.json({ providers });
}
