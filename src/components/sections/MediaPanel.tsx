"use client";

import { useState } from "react";
import { Icon, type IconName } from "../Icon";

export function MediaPanel({
  type,
  provider,
  model,
  apiKey,
  baseUrl,
  conversationId,
  onGenerated,
}: {
  type: "image" | "video";
  provider: string;
  model: string;
  apiKey: string;
  baseUrl: string;
  conversationId: number | null;
  onGenerated: () => void;
}) {
  const [prompt, setPrompt] = useState("");
  const [size, setSize] = useState("1024x1024");
  const [duration, setDuration] = useState(5);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<string | null>(null);
  const [status, setStatus] = useState<"idle" | "done" | "placeholder" | "error">("idle");
  const [error, setError] = useState<string | null>(null);
  const [meta, setMeta] = useState<Record<string, unknown> | null>(null);

  const generate = async () => {
    if (!prompt.trim() || busy) return;
    setBusy(true);
    setError(null);
    setResult(null);
    setStatus("idle");
    try {
      const endpoint = type === "image" ? "/api/image" : "/api/video";
      const payload =
        type === "image"
          ? { prompt, model, size, apiKey: apiKey || undefined, baseUrl: baseUrl || undefined, provider, conversationId }
          : { prompt, model, duration, apiKey: apiKey || undefined, baseUrl: baseUrl || undefined, provider, conversationId };
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Generation failed");
      setResult(data.url);
      setStatus(data.status === "placeholder" ? "placeholder" : "done");
      setMeta(data.meta ?? null);
      onGenerated();
    } catch (e) {
      setError((e as Error).message);
      setStatus("error");
    } finally {
      setBusy(false);
    }
  };

  const icon: IconName = type === "image" ? "image" : "film";

  return (
    <div className="h-full overflow-y-auto">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8">
        <div className="surface rounded-2xl p-5 sm:p-6">
          <div className="flex items-center gap-3 mb-1">
            <span className="grid place-items-center w-9 h-9 rounded-xl bg-[var(--accent-soft)] text-[var(--accent)]">
              <Icon name={icon} className="w-[18px] h-[18px]" />
            </span>
            <div>
              <h2 className="text-[17px] font-semibold tracking-tight">
                {type === "image" ? "Image Generation" : "Video Generation"}
              </h2>
            </div>
          </div>
          <p className="text-[13.5px] text-[var(--muted)] mb-5 leading-relaxed">
            {type === "image"
              ? "Describe the image you want — Aether routes it to your configured provider's image model."
              : "Describe a clip. Real video needs a video-capable provider; otherwise a preview card is returned."}
          </p>

          <div className="field px-4 py-1">
            <textarea
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              rows={3}
              placeholder={
                type === "image"
                  ? "A serene nebula over a neon cyberpunk city at dusk, cinematic lighting…"
                  : "A drone shot flying over a calm ocean at sunset, slow cinematic motion…"
              }
              className="w-full resize-none bg-transparent border-0 py-3 text-[14.5px] leading-relaxed outline-none placeholder:text-[var(--faint)]"
            />
          </div>

          <div className="mt-3.5 flex flex-wrap gap-3 items-center">
            {type === "image" ? (
              <select value={size} onChange={(e) => setSize(e.target.value)} className="field px-3 py-2 text-[13px] outline-none cursor-pointer">
                <option>1024x1024</option>
                <option>1024x1792</option>
                <option>1792x1024</option>
              </select>
            ) : (
              <label className="field flex items-center gap-2 px-3 py-2 text-[13px] text-[var(--muted)]">
                <span>Duration</span>
                <input type="number" min={2} max={30} value={duration} onChange={(e) => setDuration(Number(e.target.value))} className="w-14 bg-transparent border-0 outline-none text-[var(--text)] tnum" />
                <span>s</span>
              </label>
            )}
            <button onClick={generate} disabled={busy || !prompt.trim()} className="btn-primary ml-auto px-5 py-2.5 text-[13.5px] flex items-center gap-2">
              {busy ? (
                <>
                  <span className="w-3.5 h-3.5 rounded-full border-2 border-white/40 border-t-white animate-spin" />
                  Generating…
                </>
              ) : (
                <>
                  <Icon name="sparkles" className="w-4 h-4" />
                  Generate {type}
                </>
              )}
            </button>
          </div>

          {error && (
            <div className="mt-4 text-[13px] text-red-300 bg-red-500/[0.08] border border-red-500/25 rounded-xl px-3.5 py-2.5">
              {error}
            </div>
          )}

          {result && (
            <div className="mt-6">
              {status === "placeholder" && (
                <div className="flex items-start gap-2 text-[12px] text-[var(--warning)] mb-2.5 bg-[rgba(245,158,11,0.08)] border border-[rgba(245,158,11,0.25)] rounded-lg px-3 py-2">
                  <Icon name="film" className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                  <span>Preview card — no video-capable provider connected. Connect OpenAI Sora or a compatible endpoint for real video.</span>
                </div>
              )}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={result} alt={prompt} className="w-full rounded-xl border border-[var(--border)]" />
              <div className="mt-3 flex items-center gap-2">
                <a href={result} download className="btn-ghost px-3 py-1.5 text-[12.5px] flex items-center gap-1.5">
                  <Icon name="arrowUp" className="w-3.5 h-3.5 rotate-45" />
                  Open
                </a>
                {meta && Object.keys(meta).length > 0 && (
                  <span className="text-[11px] text-[var(--faint)]">{Object.keys(meta).join(", ")}</span>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
