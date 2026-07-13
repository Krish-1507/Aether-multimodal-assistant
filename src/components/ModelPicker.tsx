"use client";

import { useEffect, useRef, useState } from "react";
import type { ModelRef, ProviderInfo } from "../lib/types";
import { Icon } from "./Icon";

// Inline dropdown used in the chat composer to swap the active model among
// the user's selected models (possibly across multiple providers).
export function ModelPicker({
  selectedModels,
  activeModel,
  providers,
  onSelect,
}: {
  selectedModels: ModelRef[];
  activeModel: ModelRef;
  providers: ProviderInfo[];
  onSelect: (provider: string, model: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [open]);

  const providerLabel = (id: string) =>
    providers.find((p) => p.id === id)?.label ?? id;

  // Group selected models by provider for readable ordering.
  const groups = selectedModels.reduce<Record<string, string[]>>((acc, m) => {
    (acc[m.provider] ??= []).push(m.model);
    return acc;
  }, {});

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex items-center gap-1.5 max-w-[240px] h-8 px-2.5 rounded-lg bg-[var(--surface-3)] border border-[var(--border)] hover:border-[var(--border-strong)] text-[12px] text-[var(--muted)] hover:text-white transition"
        title="Switch model"
      >
        <Icon name="cpu" className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />
        <span className="truncate font-medium text-[var(--text)]">{activeModel.model}</span>
        <span className="text-[10px] uppercase tracking-wide text-[var(--faint)] shrink-0">
          {providerLabel(activeModel.provider).split(" ")[0]}
        </span>
        <Icon name="chevronDown" className={`w-3.5 h-3.5 shrink-0 transition ${open ? "rotate-180" : ""}`} />
      </button>

      {open && (
        <div className="absolute bottom-[calc(100%+8px)] left-0 z-30 w-[300px] max-h-[320px] overflow-y-auto rounded-xl border border-[var(--border)] bg-[var(--surface-2)] shadow-2xl shadow-black/50 animate-fade-in p-1.5">
          <p className="px-2.5 py-1.5 text-[10.5px] uppercase tracking-[0.12em] text-[var(--faint)]">
            Active model
          </p>
          {Object.entries(groups).map(([prov, models]) => (
            <div key={prov} className="mb-1">
              <div className="px-2.5 py-1 flex items-center gap-1.5">
                <span className="text-[11px] font-medium text-[var(--muted)]">
                  {providerLabel(prov)}
                </span>
                <span className="text-[10px] text-[var(--faint)] tnum">{models.length}</span>
              </div>
              {models.map((m) => {
                const active = activeModel.provider === prov && activeModel.model === m;
                return (
                  <button
                    key={`${prov}:${m}`}
                    onClick={() => {
                      onSelect(prov, m);
                      setOpen(false);
                    }}
                    className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-left text-[13px] transition ${
                      active ? "bg-[var(--accent-soft)] text-white" : "text-[var(--text)]/90 hover:bg-white/5"
                    }`}
                  >
                    {active ? (
                      <Icon name="check" className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />
                    ) : (
                      <span className="w-3.5 h-3.5 shrink-0" />
                    )}
                    <span className="truncate">{m}</span>
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
