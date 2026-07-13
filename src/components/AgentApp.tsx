"use client";

import { useCallback, useState } from "react";
import {
  ChatPanel,
  ConversationSidebar,
  GalleryPanel,
  MediaPanel,
  SettingsDrawer,
} from "./sections";
import { useConfig } from "../hooks/useConfig";
import { useConversations } from "../hooks/useConversations";
import { useExtensions } from "../hooks/useExtensions";
import { Icon, type IconName } from "./Icon";

type Tab = "chat" | "image" | "video" | "gallery";

export default function AgentApp() {
  const [activeConvId, setActiveConvId] = useState<number | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [mobileSidebar, setMobileSidebar] = useState(false);
  const [tab, setTab] = useState<Tab>("chat");

  const cfg = useConfig();
  const {
    providers,
    configLoading,
    apiKey,
    setApiKey,
    baseUrl,
    setBaseUrl,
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
    provider,
    model,
  } = cfg;

  // Credentials for the ACTIVE model's provider (not the browsed one).
  // This is the key fix: each provider keeps its own key, and chat uses the
  // correct key for whichever model is currently active.
  const activeCreds = cfg.getCredentialsForProvider(provider);

  const {
    conversations,
    refresh: refreshConversations,
    createConversation,
    renameConversation,
    deleteConversation,
  } = useConversations();

  const ext = useExtensions();

  const handleNewChat = useCallback(async () => {
    const conv = await createConversation(model, provider);
    setActiveConvId(conv.id);
    setTab("chat");
  }, [createConversation, model, provider]);

  return (
    <div className="flex h-screen w-screen overflow-hidden text-[var(--text)]">
      {/* Sidebar (desktop) */}
      <div className="hidden md:flex md:w-72 lg:w-[300px] shrink-0">
        <ConversationSidebar
          conversations={conversations}
          activeConvId={activeConvId}
          onSelect={(id: number) => {
            setActiveConvId(id);
            setTab("chat");
          }}
          onNewChat={handleNewChat}
          onOpenGallery={() => setTab("gallery")}
          onOpenSettings={() => setSettingsOpen(true)}
          onRename={renameConversation}
          onDelete={deleteConversation}
        />
      </div>

      {/* Mobile sidebar overlay */}
      {mobileSidebar && (
        <div className="fixed inset-0 z-40 md:hidden">
          <div className="absolute inset-0 bg-black/70" onClick={() => setMobileSidebar(false)} />
          <div className="absolute left-0 top-0 h-full w-[280px] animate-fade-in">
            <ConversationSidebar
              conversations={conversations}
              activeConvId={activeConvId}
              onSelect={(id: number) => {
                setActiveConvId(id);
                setTab("chat");
                setMobileSidebar(false);
              }}
              onNewChat={() => {
                handleNewChat();
                setMobileSidebar(false);
              }}
              onOpenGallery={() => {
                setTab("gallery");
                setMobileSidebar(false);
              }}
              onOpenSettings={() => {
                setSettingsOpen(true);
                setMobileSidebar(false);
              }}
              onRename={renameConversation}
              onDelete={deleteConversation}
            />
          </div>
        </div>
      )}

      {/* Main column */}
      <div className="flex-1 flex flex-col min-w-0">
        <TopBar tab={tab} setTab={setTab} onMenu={() => setMobileSidebar(true)} onSettings={() => setSettingsOpen(true)} />
        <div className="flex-1 min-h-0">
          {tab === "chat" && (
            <ChatPanel
              conversationId={activeConvId}
              provider={provider}
              model={model}
              apiKey={activeCreds.apiKey}
              baseUrl={activeCreds.baseUrl}
              onConversationsChanged={refreshConversations}
              onNewChat={handleNewChat}
              selectedModels={selectedModels}
              activeModel={activeModel}
              onSelectActive={setActiveModel}
              providers={providers}
            />
          )}
          {tab === "image" && (
            <MediaPanel type="image" provider={provider} model={model} apiKey={activeCreds.apiKey} baseUrl={activeCreds.baseUrl} conversationId={activeConvId} onGenerated={() => {}} />
          )}
          {tab === "video" && (
            <MediaPanel type="video" provider={provider} model={model} apiKey={activeCreds.apiKey} baseUrl={activeCreds.baseUrl} conversationId={activeConvId} onGenerated={() => {}} />
          )}
          {tab === "gallery" && <GalleryPanel />}
        </div>
      </div>

      <SettingsDrawer
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        providers={providers}
        loading={configLoading}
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
        ext={ext}
      />
    </div>
  );
}

function TopBar({
  tab,
  setTab,
  onMenu,
  onSettings,
}: {
  tab: Tab;
  setTab: (t: Tab) => void;
  onMenu: () => void;
  onSettings: () => void;
}) {
  const tabs: { id: Tab; label: string; icon: IconName }[] = [
    { id: "chat", label: "Chat", icon: "message" },
    { id: "image", label: "Image", icon: "image" },
    { id: "video", label: "Video", icon: "film" },
    { id: "gallery", label: "Gallery", icon: "grid" },
  ];
  return (
    <header className="glass border-b border-[var(--border)] px-3 sm:px-5 h-[60px] flex items-center gap-3 shrink-0">
      <button className="md:hidden text-[var(--muted)] hover:text-white p-2 rounded-lg hover:bg-white/5" onClick={onMenu} aria-label="Menu">
        <Icon name="menu" />
      </button>

      <div className="flex items-center gap-2 shrink-0">
        <span className="font-semibold tracking-tight text-[15px]">Aether</span>
        <span className="hidden sm:inline text-[10px] uppercase tracking-[0.12em] text-[var(--faint)] border border-[var(--border)] rounded px-1.5 py-0.5">
          Agent
        </span>
      </div>

      <nav className="ml-auto flex items-center gap-0.5 bg-[var(--surface-2)] border border-[var(--border)] rounded-xl p-1">
        {tabs.map((t) => {
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`px-3 py-1.5 rounded-lg text-[13px] font-medium transition flex items-center gap-2 ${
                active ? "bg-white/[0.08] text-white shadow-[inset_0_0_0_1px_rgba(255,255,255,0.06)]" : "text-[var(--muted)] hover:text-white"
              }`}
            >
              <Icon name={t.icon} className="w-4 h-4" strokeWidth={active ? 2 : 1.75} />
              <span className="hidden sm:inline">{t.label}</span>
            </button>
          );
        })}
      </nav>

      <button onClick={onSettings} className="ml-1 p-2 rounded-lg hover:bg-white/5 text-[var(--muted)] hover:text-white transition" aria-label="Settings" title="Provider & API key settings">
        <Icon name="settings" />
      </button>
    </header>
  );
}
