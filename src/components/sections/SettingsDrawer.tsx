"use client";

import { useMemo, useState, type ReactNode } from "react";
import type { ModelRef, ProviderInfo } from "../../lib/types";
import { Icon, type IconName } from "../Icon";
import type { useExtensions } from "../../hooks/useExtensions";

type Ext = ReturnType<typeof useExtensions>;
type SettingsTab = "models" | "mcps" | "skills";

export function SettingsDrawer({
  open,
  onClose,
  providers,
  loading,
  browseProvider,
  setBrowseProvider,
  availableModels,
  modelsLive,
  modelsLoading,
  selectedModels,
  isSelected,
  toggleModel,
  removeModel,
  activeModel,
  setActiveModel,
  apiKey,
  setApiKey,
  baseUrl,
  setBaseUrl,
  ext,
}: {
  open: boolean;
  onClose: () => void;
  providers: ProviderInfo[];
  loading: boolean;
  browseProvider: string;
  setBrowseProvider: (id: string) => void;
  availableModels: string[];
  modelsLive: boolean;
  modelsLoading: boolean;
  selectedModels: ModelRef[];
  isSelected: (ref: ModelRef) => boolean;
  toggleModel: (provider: string, model: string) => void;
  removeModel: (ref: ModelRef) => void;
  activeModel: ModelRef;
  setActiveModel: (provider: string, model: string) => void;
  apiKey: string;
  setApiKey: (k: string) => void;
  baseUrl: string;
  setBaseUrl: (u: string) => void;
  ext: Ext;
}) {
  const [tab, setTab] = useState<SettingsTab>("models");
  const enabledServers = ext.servers.filter((s) => s.enabled).length;
  const enabledSkills = ext.skills.filter((s) => s.enabled).length;

  return (
    <div className={`fixed inset-0 z-50 ${open ? "" : "pointer-events-none"}`}>
      <div
        className={`absolute inset-0 bg-black/70 transition-opacity duration-300 ${open ? "opacity-100" : "opacity-0"}`}
        onClick={onClose}
      />
      <div
        className={`absolute right-0 top-0 h-full w-full max-w-md glass border-l border-[var(--border)] transition-transform duration-300 ease-out flex flex-col ${
          open ? "translate-x-0" : "translate-x-full"
        }`}
      >
        <div className="flex items-center justify-between px-5 h-[60px] border-b border-[var(--border)] shrink-0">
          <h2 className="text-[15px] font-semibold tracking-tight flex items-center gap-2">
            <Icon name="settings" className="w-[18px] h-[18px] text-[var(--muted)]" />
            Settings
          </h2>
          <button onClick={onClose} className="p-2 rounded-lg hover:bg-white/5 text-[var(--muted)] hover:text-white transition" aria-label="Close">
            <Icon name="close" className="w-5 h-5" />
          </button>
        </div>

        {/* Sub-tabs */}
        <div className="flex items-center gap-1 px-4 py-2.5 border-b border-[var(--border)] shrink-0">
          {([
            { id: "models", label: "Models", icon: "cpu" },
            { id: "mcps", label: "MCPs", icon: "grid", badge: enabledServers },
            { id: "skills", label: "Skills", icon: "sparkles", badge: enabledSkills },
          ] as { id: SettingsTab; label: string; icon: IconName; badge?: number }[]).map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[13px] font-medium transition ${
                tab === t.id ? "bg-white/[0.08] text-white" : "text-[var(--muted)] hover:text-white"
              }`}
            >
              <Icon name={t.icon} className="w-3.5 h-3.5" />
              {t.label}
              {t.badge ? (
                <span className="ml-0.5 text-[10px] tnum px-1.5 rounded-full bg-[var(--accent-soft)] text-[var(--accent)]">{t.badge}</span>
              ) : null}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          {tab === "models" && (
            <ModelsTab
              providers={providers}
              loading={loading}
              browseProvider={browseProvider}
              setBrowseProvider={setBrowseProvider}
              availableModels={availableModels}
              modelsLive={modelsLive}
              modelsLoading={modelsLoading}
              selectedModels={selectedModels}
              isSelected={isSelected}
              toggleModel={toggleModel}
              removeModel={removeModel}
              activeModel={activeModel}
              setActiveModel={setActiveModel}
              apiKey={apiKey}
              setApiKey={setApiKey}
              baseUrl={baseUrl}
              setBaseUrl={setBaseUrl}
            />
          )}
          {tab === "mcps" && <McpsTab ext={ext} />}
          {tab === "skills" && <SkillsTab ext={ext} />}
        </div>
      </div>
    </div>
  );
}

function SectionLabel({ children }: { children: ReactNode }) {
  return (
    <label className="text-[12px] font-medium text-[var(--muted)] uppercase tracking-[0.1em] flex items-center">
      {children}
    </label>
  );
}

// ---------- Models tab (existing content) ----------
function ModelsTab({
  providers,
  loading,
  browseProvider,
  setBrowseProvider,
  availableModels,
  modelsLive,
  modelsLoading,
  selectedModels,
  isSelected,
  toggleModel,
  removeModel,
  activeModel,
  setActiveModel,
  apiKey,
  setApiKey,
  baseUrl,
  setBaseUrl,
}: {
  providers: ProviderInfo[];
  loading: boolean;
  browseProvider: string;
  setBrowseProvider: (id: string) => void;
  availableModels: string[];
  modelsLive: boolean;
  modelsLoading: boolean;
  selectedModels: ModelRef[];
  isSelected: (ref: ModelRef) => boolean;
  toggleModel: (provider: string, model: string) => void;
  removeModel: (ref: ModelRef) => void;
  activeModel: ModelRef;
  setActiveModel: (provider: string, model: string) => void;
  apiKey: string;
  setApiKey: (k: string) => void;
  baseUrl: string;
  setBaseUrl: (u: string) => void;
}) {
  const [filter, setFilter] = useState("");
  const current = providers.find((p) => p.id === browseProvider);
  const filteredModels = useMemo(() => {
    const f = filter.trim().toLowerCase();
    if (!f) return availableModels;
    return availableModels.filter((m) => m.toLowerCase().includes(f));
  }, [availableModels, filter]);

  return (
    <div className="space-y-6">
      <section>
        <SectionLabel>Provider</SectionLabel>
        <div className="mt-2.5 grid grid-cols-2 gap-2">
          {loading ? (
            <p className="text-[13px] text-[var(--faint)]">Loading providers…</p>
          ) : (
            providers.map((p) => {
              const active = browseProvider === p.id;
              return (
                <button
                  key={p.id}
                  onClick={() => setBrowseProvider(p.id)}
                  className={`relative px-3 py-2.5 rounded-xl text-left text-[13px] border transition ${
                    active ? "border-[var(--accent)] bg-[var(--accent-soft)] text-white" : "border-[var(--border)] bg-[var(--surface-2)] text-[var(--text)]/90 hover:border-[var(--border-strong)] hover:bg-white/[0.04]"
                  }`}
                >
                  <div className="font-medium flex items-center justify-between gap-1">
                    <span className="truncate">{p.label}</span>
                    {p.configured && <Icon name="key" className="w-3 h-3 text-[var(--success)] shrink-0" />}
                  </div>
                  <div className="text-[10.5px] text-[var(--faint)] mt-0.5 capitalize">{[p.chat && "chat", p.image && "image"].filter(Boolean).join(" · ")}</div>
                </button>
              );
            })
          )}
        </div>
      </section>

      <section>
        <SectionLabel>Your models<span className="normal-case tracking-normal text-[var(--faint)] ml-1.5 tnum">{selectedModels.length}</span></SectionLabel>
        {selectedModels.length === 0 ? (
          <p className="mt-2.5 text-[12.5px] text-[var(--faint)]">Pick models below to add them.</p>
        ) : (
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {selectedModels.map((m) => {
              const active = activeModel.provider === m.provider && activeModel.model === m.model;
              return (
                <div key={`${m.provider}:${m.model}`} className={`group flex items-center gap-1 pl-2.5 pr-1 py-1 rounded-lg text-[12px] border transition ${active ? "border-[var(--accent)] bg-[var(--accent-soft)] text-white" : "border-[var(--border)] bg-[var(--surface-2)] text-[var(--text)]/90 hover:border-[var(--border-strong)]"}`}>
                  <button onClick={() => setActiveModel(m.provider, m.model)} className="flex items-center gap-1.5 max-w-[200px]">
                    {active && <Icon name="check" className="w-3 h-3 text-[var(--accent)] shrink-0" />}
                    <span className="truncate">{m.model}</span>
                  </button>
                  <button onClick={() => removeModel(m)} className="p-0.5 rounded text-[var(--faint)] hover:text-red-300 transition">
                    <Icon name="close" className="w-3 h-3" strokeWidth={2.2} />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <section>
        <SectionLabel>Available models<span className="normal-case tracking-normal text-[var(--faint)] ml-1.5 tnum">{availableModels.length}</span></SectionLabel>
        <div className="mt-2.5 flex items-center gap-2">
          <div className="field flex items-center gap-2 px-2.5 flex-1">
            <Icon name="globe" className="w-3.5 h-3.5 text-[var(--faint)] shrink-0" />
            <input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder={`Filter ${current?.label ?? ""} models…`} className="flex-1 bg-transparent border-0 py-1.5 text-[12.5px] outline-none placeholder:text-[var(--faint)]" />
          </div>
          <span className={`text-[10.5px] px-2 py-1 rounded-full border flex items-center gap-1 shrink-0 ${modelsLive ? "border-[rgba(16,185,129,0.3)] text-[var(--success)] bg-[rgba(16,185,129,0.08)]" : "border-[var(--border)] text-[var(--faint)] bg-[var(--surface-2)]"}`}>
            {modelsLoading ? <span className="w-2 h-2 rounded-full bg-current animate-pulse-glow" /> : <span className={`w-2 h-2 rounded-full ${modelsLive ? "bg-[var(--success)]" : "bg-[var(--faint)]"}`} />}
            {modelsLoading ? "loading" : modelsLive ? "live" : "default"}
          </span>
        </div>
        <div className="mt-2.5 max-h-[280px] overflow-y-auto rounded-xl border border-[var(--border)] bg-[var(--surface-2)] p-1">
          {filteredModels.length === 0 ? (
            <p className="px-3 py-3 text-[12.5px] text-[var(--faint)]">No models match your filter.</p>
          ) : (
            filteredModels.map((m) => {
              const sel = isSelected({ provider: browseProvider, model: m });
              return (
                <button key={m} onClick={() => toggleModel(browseProvider, m)} className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-left transition ${sel ? "bg-[var(--accent-soft)]" : "hover:bg-white/5"}`}>
                  <span className={`grid place-items-center w-4 h-4 rounded-[5px] border shrink-0 transition ${sel ? "border-[var(--accent)] bg-[var(--accent)] text-white" : "border-[var(--border-strong)] text-transparent"}`}>
                    <Icon name="check" className="w-3 h-3" strokeWidth={3} />
                  </span>
                  <span className={`text-[13px] truncate ${sel ? "text-white" : "text-[var(--text)]/90"}`}>{m}</span>
                </button>
              );
            })
          )}
        </div>
      </section>

      <section>
        <SectionLabel>API Key for {current?.label ?? browseProvider}{current?.configured && <span className="text-[var(--success)] normal-case tracking-normal inline-flex items-center gap-1 ml-1"><Icon name="check" className="w-3 h-3" /> env</span>}</SectionLabel>
        <div className="mt-2.5 field px-3 flex items-center gap-2">
          <Icon name="key" className="w-4 h-4 text-[var(--faint)] shrink-0" />
          <input type="password" value={apiKey} onChange={(e) => setApiKey(e.target.value)} placeholder="Paste your API key here" className="flex-1 bg-transparent border-0 py-2.5 text-[13.5px] outline-none tnum placeholder:text-[var(--faint)]" />
        </div>
        <p className="text-[11.5px] text-[var(--faint)] mt-1.5 leading-relaxed">
          Each provider stores its own key. This key is used when you chat with {current?.label ?? "this provider"} models. Keys stay in your browser and are sent to your server only.
        </p>
      </section>

      {current?.openAiCompatible && (
        <section>
          <SectionLabel>Base URL</SectionLabel>
          <div className="mt-2.5 field px-3 flex items-center gap-2">
            <Icon name="link" className="w-4 h-4 text-[var(--faint)] shrink-0" />
            <input value={baseUrl} onChange={(e) => setBaseUrl(e.target.value)} placeholder="https://your-endpoint/v1" className="flex-1 bg-transparent border-0 py-2.5 text-[13.5px] outline-none tnum placeholder:text-[var(--faint)]" />
          </div>
        </section>
      )}
    </div>
  );
}

// ---------- MCPs tab ----------
function McpsTab({ ext }: { ext: Ext }) {
  const [showAdd, setShowAdd] = useState(false);
  const [label, setLabel] = useState("");
  const [url, setUrl] = useState("");
  const [headerInput, setHeaderInput] = useState("");
  const [feedback, setFeedback] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const configuredNames = new Set(ext.servers.map((s) => s.name));

  const addServer = async () => {
    if (!url.trim()) return;
    setBusy(true);
    setFeedback(null);
    const headers: Record<string, string> = {};
    headerInput.split("\n").forEach((line) => {
      const [k, ...v] = line.split(":");
      if (k && v.length) headers[k.trim()] = v.join(":").trim();
    });
    const res = await ext.addCustomServer({ label: label || url, url: url.trim(), headers });
    setBusy(false);
    setShowAdd(false);
    setLabel("");
    setUrl("");
    setHeaderInput("");
    if (res.connected) setFeedback(`Connected — discovered ${res.toolCount} tool(s).`);
    else setFeedback("Saved, but could not connect right now. You can test it later.");
    setTimeout(() => setFeedback(null), 5000);
  };

  return (
    <div className="space-y-5">
      <div className="rounded-xl bg-[var(--surface-2)] border border-[var(--border)] p-3.5">
        <p className="text-[12.5px] font-medium text-[var(--text)] flex items-center gap-1.5">
          <Icon name="grid" className="w-3.5 h-3.5 text-[var(--accent)]" />
          Model Context Protocol
        </p>
        <p className="text-[12px] text-[var(--faint)] leading-relaxed mt-1">
          MCP servers expose tools the agent can call. Enable prebuilt servers or connect any spec-compliant remote MCP server.
        </p>
      </div>

      <SectionLabel>Prebuilt servers</SectionLabel>
      <div className="space-y-2">
        {ext.prebuilt.map((p) => {
          const server = ext.servers.find((s) => s.name === p.name);
          const enabled = !!server?.enabled;
          return (
            <div key={p.name} className="flex items-start gap-3 p-3 rounded-xl border border-[var(--border)] bg-[var(--surface-2)]">
              <span className="grid place-items-center w-8 h-8 rounded-lg bg-[var(--accent-soft)] text-[var(--accent)] shrink-0">
                <Icon name={(p.icon as IconName) || "cpu"} className="w-4 h-4" />
              </span>
              <div className="flex-1 min-w-0">
                <div className="text-[13px] font-medium text-[var(--text)]">{p.label}</div>
                <div className="text-[11.5px] text-[var(--faint)] leading-snug mt-0.5">{p.description}</div>
              </div>
              <Toggle on={enabled} onClick={() => (server ? ext.toggleServer(server.id, !enabled) : ext.addPrebuilt(p.name))} />
            </div>
          );
        })}
      </div>

      <div className="flex items-center justify-between">
        <SectionLabel>Custom servers</SectionLabel>
        <button onClick={() => setShowAdd((s) => !s)} className="text-[12px] text-[var(--accent)] hover:text-white flex items-center gap-1">
          <Icon name="plus" className="w-3.5 h-3.5" strokeWidth={2.2} />
          Add
        </button>
      </div>

      {showAdd && (
        <div className="space-y-2.5 p-3.5 rounded-xl border border-[var(--border)] bg-[var(--surface-2)] animate-fade-in">
          <input value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Label (e.g. My Filesystem)" className="field w-full px-3 py-2 text-[13px] outline-none" />
          <input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="MCP server URL (https://…/mcp)" className="field w-full px-3 py-2 text-[12.5px] outline-none tnum" />
          <textarea value={headerInput} onChange={(e) => setHeaderInput(e.target.value)} placeholder={"Headers (optional)\nAuthorization: Bearer …"} rows={2} className="field w-full px-3 py-2 text-[12px] outline-none tnum resize-none" />
          <div className="flex gap-2">
            <button onClick={addServer} disabled={busy || !url.trim()} className="btn-primary px-3.5 py-2 text-[12.5px] flex items-center gap-1.5">
              {busy ? <span className="w-3 h-3 rounded-full border-2 border-white/40 border-t-white animate-spin" /> : <Icon name="check" className="w-3.5 h-3.5" />}
              {busy ? "Connecting…" : "Connect"}
            </button>
            <button onClick={() => setShowAdd(false)} className="btn-ghost px-3 py-2 text-[12.5px]">Cancel</button>
          </div>
        </div>
      )}

      {feedback && <div className="text-[12px] text-[var(--success)] bg-[rgba(16,185,129,0.08)] border border-[rgba(16,185,129,0.25)] rounded-lg px-3 py-2">{feedback}</div>}

      <div className="space-y-2">
        {ext.servers.filter((s) => s.kind === "custom").map((s) => (
          <CustomServerRow key={s.id} server={s} ext={ext} />
        ))}
        {ext.servers.filter((s) => s.kind === "custom").length === 0 && !showAdd && (
          <p className="text-[12px] text-[var(--faint)] px-1">No custom servers yet. Add any MCP-compatible endpoint above.</p>
        )}
      </div>
    </div>
  );
}

function CustomServerRow({ server, ext }: { server: Ext["servers"][number]; ext: Ext }) {
  const [testing, setTesting] = useState(false);
  const [result, setResult] = useState<string | null>(null);
  const test = async () => {
    setTesting(true);
    setResult(null);
    try {
      const r = await ext.testServer(server.id);
      setResult(r.connected ? `Connected — ${r.tools?.length ?? 0} tool(s)` : `Failed: ${r.error}`);
    } catch (e) {
      setResult(`Failed: ${(e as Error).message}`);
    } finally {
      setTesting(false);
      setTimeout(() => setResult(null), 5000);
    }
  };
  return (
    <div className="p-3 rounded-xl border border-[var(--border)] bg-[var(--surface-2)]">
      <div className="flex items-center gap-2">
        <span className={`w-2 h-2 rounded-full shrink-0 ${server.enabled ? "bg-[var(--success)]" : "bg-[var(--faint)]"}`} />
        <span className="text-[13px] font-medium text-[var(--text)] flex-1 truncate">{server.label}</span>
        <Toggle on={server.enabled} onClick={() => ext.toggleServer(server.id, !server.enabled)} />
      </div>
      <div className="text-[11px] text-[var(--faint)] tnum mt-1 truncate">{server.url}</div>
      <div className="flex items-center gap-2 mt-2">
        <button onClick={test} disabled={testing} className="btn-ghost px-2.5 py-1 text-[11.5px] flex items-center gap-1">
          {testing ? <span className="w-3 h-3 rounded-full border-2 border-white/30 border-t-white animate-spin" /> : <Icon name="refresh" className="w-3 h-3" />}
          Test
        </button>
        <button onClick={() => ext.deleteServer(server.id)} className="btn-ghost px-2.5 py-1 text-[11.5px] text-red-300/80 flex items-center gap-1">
          <Icon name="trash" className="w-3 h-3" />
          Remove
        </button>
        {result && <span className="text-[11px] text-[var(--muted)] truncate">{result}</span>}
      </div>
    </div>
  );
}

// ---------- Skills tab ----------
function SkillsTab({ ext }: { ext: Ext }) {
  const [showAdd, setShowAdd] = useState(false);
  const [label, setLabel] = useState("");
  const [desc, setDesc] = useState("");
  const [prompt, setPrompt] = useState("");

  const addSkill = async () => {
    if (!prompt.trim()) return;
    await ext.addCustomSkill({ label: label || "Custom skill", description: desc, prompt });
    setShowAdd(false);
    setLabel("");
    setDesc("");
    setPrompt("");
  };

  return (
    <div className="space-y-5">
      <div className="rounded-xl bg-[var(--surface-2)] border border-[var(--border)] p-3.5">
        <p className="text-[12.5px] font-medium text-[var(--text)] flex items-center gap-1.5">
          <Icon name="sparkles" className="w-3.5 h-3.5 text-[var(--accent)]" />
          Skills
        </p>
        <p className="text-[12px] text-[var(--faint)] leading-relaxed mt-1">
          Skills are behavior presets injected into the agent&apos;s system prompt when enabled. Combine several at once.
        </p>
      </div>

      <div className="space-y-2">
        {ext.skills.map((s) => {
          return (
            <div key={s.id} className="flex items-start gap-3 p-3 rounded-xl border border-[var(--border)] bg-[var(--surface-2)]">
              <span className="grid place-items-center w-8 h-8 rounded-lg bg-[var(--accent-soft)] text-[var(--accent)] shrink-0">
                <Icon name="sparkles" className="w-4 h-4" />
              </span>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-[13px] font-medium text-[var(--text)]">{s.label}</span>
                  {s.kind === "custom" && <span className="text-[9.5px] uppercase tracking-wide px-1.5 py-0.5 rounded bg-white/5 text-[var(--faint)]">custom</span>}
                </div>
                <div className="text-[11.5px] text-[var(--faint)] leading-snug mt-0.5">{s.description}</div>
              </div>
              <Toggle on={s.enabled} onClick={() => ext.toggleSkill(s.id, !s.enabled)} />
              {s.kind === "custom" && (
                <button onClick={() => ext.deleteSkill(s.id)} className="text-[var(--faint)] hover:text-red-300 p-1">
                  <Icon name="trash" className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          );
        })}
      </div>

      <div>
        <button onClick={() => setShowAdd((s) => !s)} className="btn-ghost px-3.5 py-2 text-[12.5px] flex items-center gap-1.5 w-full justify-center">
          <Icon name="plus" className="w-3.5 h-3.5" strokeWidth={2.2} />
          Create custom skill
        </button>
        {showAdd && (
          <div className="space-y-2.5 mt-2.5 p-3.5 rounded-xl border border-[var(--border)] bg-[var(--surface-2)] animate-fade-in">
            <input value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Skill name (e.g. SQL Expert)" className="field w-full px-3 py-2 text-[13px] outline-none" />
            <input value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="Short description" className="field w-full px-3 py-2 text-[12.5px] outline-none" />
            <textarea value={prompt} onChange={(e) => setPrompt(e.target.value)} placeholder="System prompt instruction for the agent…" rows={4} className="field w-full px-3 py-2 text-[12.5px] outline-none resize-none" />
            <div className="flex gap-2">
              <button onClick={addSkill} disabled={!prompt.trim()} className="btn-primary px-3.5 py-2 text-[12.5px] flex items-center gap-1.5">
                <Icon name="check" className="w-3.5 h-3.5" /> Save skill
              </button>
              <button onClick={() => setShowAdd(false)} className="btn-ghost px-3 py-2 text-[12.5px]">Cancel</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function Toggle({ on, onClick }: { on: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className={`relative w-9 h-5 rounded-full transition shrink-0 ${on ? "bg-[var(--accent)]" : "bg-white/10"}`}
      role="switch"
      aria-checked={on}
    >
      <span className={`absolute top-0.5 w-4 h-4 rounded-full bg-white transition-all ${on ? "left-[18px]" : "left-0.5"}`} />
    </button>
  );
}
