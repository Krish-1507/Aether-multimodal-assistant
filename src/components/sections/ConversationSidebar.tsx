"use client";

import { useEffect, useRef, useState } from "react";
import type { ConversationSummary } from "../../lib/types";
import { Icon } from "../Icon";

function timeAgo(iso: string): string {
  const then = new Date(iso).getTime();
  const diff = Date.now() - then;
  const m = Math.floor(diff / 60000);
  if (m < 1) return "now";
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h`;
  const d = Math.floor(h / 24);
  if (d < 7) return `${d}d`;
  return new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

export function ConversationSidebar({
  conversations,
  activeConvId,
  onSelect,
  onNewChat,
  onOpenGallery,
  onOpenSettings,
  onRename,
  onDelete,
}: {
  conversations: ConversationSummary[];
  activeConvId: number | null;
  onSelect: (id: number) => void;
  onNewChat: () => void;
  onOpenGallery: () => void;
  onOpenSettings: () => void;
  onRename: (id: number, title: string) => void;
  onDelete: (id: number) => void;
}) {
  return (
    <aside className="glass w-full h-full flex flex-col border-r border-[var(--border)]">
      <div className="p-3 border-b border-[var(--border)]">
        <button onClick={onNewChat} className="btn-primary w-full py-2.5 text-[13px] flex items-center justify-center gap-2">
          <Icon name="plus" className="w-4 h-4" strokeWidth={2.2} />
          New conversation
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-2 py-3 space-y-0.5">
        <p className="px-2.5 pb-1.5 text-[10.5px] uppercase tracking-[0.14em] text-[var(--faint)] font-medium">
          Recent
        </p>
        {conversations.length === 0 && (
          <div className="px-2.5 py-6 text-center">
            <p className="text-[13px] text-[var(--muted)]">No conversations yet</p>
            <p className="text-[12px] text-[var(--faint)] mt-1">Start one to see it here.</p>
          </div>
        )}
        {conversations.map((c) => (
          <ConversationRow
            key={c.id}
            conversation={c}
            active={c.id === activeConvId}
            onSelect={() => onSelect(c.id)}
            onRename={(title) => onRename(c.id, title)}
            onDelete={() => onDelete(c.id)}
          />
        ))}
      </div>

      <div className="p-2 border-t border-[var(--border)] grid grid-cols-2 gap-2">
        <button onClick={onOpenGallery} className="btn-ghost py-2 text-[13px] flex items-center justify-center gap-2">
          <Icon name="grid" className="w-4 h-4" />
          Gallery
        </button>
        <button onClick={onOpenSettings} className="btn-ghost py-2 text-[13px] flex items-center justify-center gap-2">
          <Icon name="settings" className="w-4 h-4" />
          Settings
        </button>
      </div>
    </aside>
  );
}

function ConversationRow({
  conversation,
  active,
  onSelect,
  onRename,
  onDelete,
}: {
  conversation: ConversationSummary;
  active: boolean;
  onSelect: () => void;
  onRename: (title: string) => void;
  onDelete: () => void;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const [title, setTitle] = useState(conversation.title);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const handler = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [menuOpen]);

  useEffect(() => {
    setTitle(conversation.title);
  }, [conversation.title]);

  const commitRename = () => {
    const trimmed = title.trim();
    if (trimmed && trimmed !== conversation.title) {
      onRename(trimmed);
    } else {
      setTitle(conversation.title);
    }
    setRenaming(false);
    setMenuOpen(false);
  };

  const handleDelete = () => {
    setMenuOpen(false);
    onDelete();
  };

  if (renaming) {
    return (
      <div className="px-2 py-1.5">
        <input
          autoFocus
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") commitRename();
            if (e.key === "Escape") {
              setTitle(conversation.title);
              setRenaming(false);
            }
          }}
          onBlur={commitRename}
          className="w-full bg-[var(--surface-3)] border border-[var(--accent)] rounded-lg px-2.5 py-2 text-[13.5px] outline-none"
        />
      </div>
    );
  }

  return (
    <div className="relative">
      <button
        onClick={onSelect}
        className={`group relative w-full text-left px-3 py-2.5 rounded-lg transition ${
          active ? "bg-white/[0.06]" : "hover:bg-white/[0.035]"
        }`}
      >
        {active && (
          <span className="absolute left-0 top-1/2 -translate-y-1/2 h-5 w-[2.5px] rounded-full bg-[var(--accent)]" />
        )}
        <div className={`truncate text-[13.5px] font-medium pr-7 ${active ? "text-white" : "text-[var(--text)]/90"}`}>
          {conversation.title}
        </div>
        <div className="flex items-center gap-1.5 mt-0.5">
          <span className="text-[11px] text-[var(--faint)] tnum">{timeAgo(conversation.updatedAt)}</span>
          <span className="text-[var(--faint)]">·</span>
          <span className="text-[11px] text-[var(--faint)] truncate">{conversation.model}</span>
        </div>
      </button>

      {/* Action menu trigger */}
      <button
        onClick={(e) => {
          e.stopPropagation();
          setMenuOpen((o) => !o);
        }}
        className={`absolute top-2.5 right-2 p-1.5 rounded-md transition ${
          active ? "text-[var(--muted)]" : "text-[var(--faint)] opacity-0 group-hover:opacity-100"
        } hover:bg-white/10 hover:text-white`}
        aria-label="Conversation actions"
      >
        <Icon name="dots" className="w-[14px] h-[14px]" />
      </button>

      {/* Dropdown menu */}
      {menuOpen && (
        <div
          ref={menuRef}
          className="absolute right-2 top-10 z-30 w-[140px] rounded-lg border border-[var(--border)] bg-[var(--surface-2)] shadow-xl shadow-black/50 animate-fade-in p-1"
        >
          <button
            onClick={(e) => {
              e.stopPropagation();
              setRenaming(true);
            }}
            className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md text-[12.5px] text-[var(--text)] hover:bg-white/5 transition text-left"
          >
            <Icon name="pencil" className="w-3.5 h-3.5 text-[var(--muted)]" />
            Rename
          </button>
          <button
            onClick={handleDelete}
            className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md text-[12.5px] text-red-300 hover:bg-red-500/10 transition text-left"
          >
            <Icon name="trash" className="w-3.5 h-3.5" />
            Delete
          </button>
        </div>
      )}
    </div>
  );
}
