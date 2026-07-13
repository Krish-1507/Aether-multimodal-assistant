import { resolveApiKey, getProvider } from "./providers";

// Image generation via OpenAI-compatible endpoints (DALL·E / compatible).
export async function generateImage(opts: {
  prompt: string;
  model?: string;
  size?: string;
  apiKey?: string;
  baseUrl?: string;
  provider?: string;
}): Promise<{ url: string; meta: Record<string, unknown> }> {
  const providerId = opts.provider ?? "openai";
  const provider = getProvider(providerId);
  if (!provider || !provider.baseUrl) {
    throw new Error("Selected provider does not support image generation.");
  }
  const resolved = resolveApiKey(providerId, opts.apiKey);
  if (resolved.error || !resolved.key) {
    throw new Error(resolved.error ?? "Missing API key");
  }

  const res = await fetch(
    `${provider.baseUrl.replace(/\/$/, "")}/images/generations`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${resolved.key}`,
      },
      body: JSON.stringify({
        prompt: opts.prompt,
        model: opts.model && opts.model !== "auto" ? opts.model : "gpt-image-1",
        size: opts.size ?? "1024x1024",
        n: 1,
      }),
    },
  );

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Image generation failed (${res.status}): ${text.slice(0, 300)}`);
  }
  const json = await res.json();
  const data = json.data?.[0];
  // OpenAI may return b64_json instead of a URL.
  if (data?.url) return { url: data.url, meta: {} };
  if (data?.b64_json) {
    return {
      url: `data:image/png;base64,${data.b64_json}`,
      meta: { base64: true },
    };
  }
  throw new Error("Image generation returned no usable data.");
}

// Video generation pathway.
// Uses OpenAI Sora-compatible endpoint when available, otherwise produces a
// graceful, descriptive placeholder so the pathway always responds.
export async function generateVideo(opts: {
  prompt: string;
  model?: string;
  duration?: number;
  apiKey?: string;
  baseUrl?: string;
  provider?: string;
}): Promise<{ url: string; status: "done" | "placeholder"; meta: Record<string, unknown> }> {
  const providerId = opts.provider ?? "openai";
  const provider = getProvider(providerId);
  const useSora =
    provider?.id === "openai" && (opts.model ?? "auto") !== "placeholder";
  const resolved = resolveApiKey(providerId, opts.apiKey);

  if (useSora && resolved.key) {
    try {
      const res = await fetch(
        `${provider!.baseUrl!.replace(/\/$/, "")}/videos/generations`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${resolved.key}`,
          },
          body: JSON.stringify({
            model: opts.model && opts.model !== "auto" ? opts.model : "sora",
            prompt: opts.prompt,
            duration: opts.duration ?? 5,
            n: 1,
          }),
        },
      );
      if (res.ok) {
        const json = await res.json();
        const url = json.data?.[0]?.url ?? json.data?.[0]?.b64_json;
        if (url) {
          return {
            url: url.startsWith("data:") || url.startsWith("http")
              ? url
              : `data:video/mp4;base64,${url}`,
            status: "done",
            meta: {},
          };
        }
      }
      // fall through to placeholder on unexpected response
    } catch {
      // fall through to placeholder
    }
  }

  // Deterministic placeholder "video" as an animated SVG card.
  const svg = buildVideoPlaceholder(opts.prompt);
  return {
    url: `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`,
    status: "placeholder",
    meta: { note: "Preview card. Connect a video-capable provider for real video." },
  };
}

function buildVideoPlaceholder(prompt: string): string {
  const safe = prompt.replace(/[<>&]/g, "").slice(0, 80);
  return `<svg xmlns='http://www.w3.org/2000/svg' width='640' height='360' viewBox='0 0 640 360'>
  <defs><linearGradient id='g' x1='0' y1='0' x2='1' y2='1'>
    <stop offset='0' stop-color='#4f46e5'/><stop offset='1' stop-color='#a855f7'/>
  </linearGradient></defs>
  <rect width='640' height='360' fill='url(#g)'/>
  <circle cx='320' cy='160' r='46' fill='rgba(255,255,255,0.9)'/>
  <polygon points='305,138 305,182 344,160' fill='#4f46e5'/>
  <text x='320' y='250' fill='white' font-family='sans-serif' font-size='20' text-anchor='middle'>${safe}</text>
  <text x='320' y='285' fill='rgba(255,255,255,0.75)' font-family='sans-serif' font-size='13' text-anchor='middle'>Video preview card</text>
</svg>`;
}
