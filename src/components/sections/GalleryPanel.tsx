"use client";

import { useEffect, useState } from "react";
import type { Generation } from "../../lib/types";
import { Icon } from "../Icon";

export function GalleryPanel() {
  const [items, setItems] = useState<Generation[]>([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    const res = await fetch("/api/gallery");
    const data = await res.json();
    setItems(data.generations ?? []);
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, []);

  return (
    <div className="h-full overflow-y-auto">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-2.5">
            <span className="grid place-items-center w-8 h-8 rounded-lg bg-[var(--accent-soft)] text-[var(--accent)]">
              <Icon name="grid" className="w-[17px] h-[17px]" />
            </span>
            <h2 className="text-[18px] font-semibold tracking-tight">Generation Gallery</h2>
          </div>
          <button onClick={load} className="btn-ghost px-3 py-1.5 text-[13px] flex items-center gap-1.5">
            <Icon name="refresh" className="w-3.5 h-3.5" />
            Refresh
          </button>
        </div>

        {loading ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="aspect-square rounded-xl shimmer" />
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="surface rounded-2xl p-12 text-center">
            <span className="grid place-items-center w-12 h-12 rounded-xl bg-[var(--surface-2)] text-[var(--faint)] mx-auto mb-3">
              <Icon name="image" className="w-5 h-5" />
            </span>
            <p className="text-[14px] text-[var(--muted)]">No generations yet</p>
            <p className="text-[13px] text-[var(--faint)] mt-1">Use the Image or Video tab to create some.</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
            {items.map((g) => (
              <a
                key={g.id}
                href={g.url ?? "#"}
                target="_blank"
                rel="noreferrer"
                className="group relative rounded-xl overflow-hidden border border-[var(--border)] bg-[var(--surface-2)]"
              >
                {g.url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={g.url}
                    alt={g.prompt}
                    className="w-full aspect-square object-cover group-hover:scale-[1.04] transition duration-300"
                  />
                ) : (
                  <div className="w-full aspect-square grid place-items-center text-[var(--faint)] text-[12px] capitalize">
                    {g.status}
                  </div>
                )}
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/40 to-transparent p-2.5 pt-8">
                  <span className="text-[10px] uppercase tracking-wider px-1.5 py-0.5 rounded bg-white/15 text-white/90 backdrop-blur">
                    {g.type}
                  </span>
                  <p className="text-[11.5px] text-white/90 line-clamp-2 mt-1.5 leading-snug">{g.prompt}</p>
                </div>
              </a>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
