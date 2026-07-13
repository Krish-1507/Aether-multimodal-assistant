"use client";

import { useState } from "react";
import type { ChatMsg } from "../../lib/types";
import { Markdown, useCopy } from "../Markdown";
import { Icon, toolIcon } from "../Icon";

export function ConversationView({
  messages,
  empty,
  onNewChat,
}: {
  messages: ChatMsg[];
  empty: boolean;
  onNewChat: () => void;
}) {
  if (empty) {
    return <EmptyState onNewChat={onNewChat} />;
  }

  return (
    <div className="max-w-[760px] mx-auto px-4 sm:px-6 py-7 space-y-7">
      {messages.map((m) => (
        <MessageRow key={m.id} msg={m} />
      ))}
    </div>
  );
}

const EXAMPLES = [
  { icon: "globe", label: "Search the web for today's top AI headlines", prompt: "Search the web for today's top AI headlines and summarize" },
  { icon: "image", label: "Generate an image of a futuristic city", prompt: "Generate an image of a futuristic city at dusk" },
  { icon: "calculator", label: "Calculate 245 × 18 + 12%", prompt: "Calculate 245 * 18 + 12%" },
  { icon: "code", label: "Write a function to flatten a nested list", prompt: "Write a JavaScript function to flatten a nested list" },
] as const;

function EmptyState({ onNewChat }: { onNewChat: () => void }) {
  return (
    <div className="h-full grid place-items-center p-6">
      <div className="text-center max-w-xl animate-fade-in">
        <h1 className="text-[28px] font-semibold tracking-tight">
          How can I help today?
        </h1>
        <p className="mt-2.5 text-[14.5px] text-[var(--muted)] leading-relaxed">
          Aether reasons step by step, remembers your conversation, and routes to the right
          tool — across chat, image, and video.
        </p>

        <div className="mt-7 grid sm:grid-cols-2 gap-2.5 text-left">
          {EXAMPLES.map((ex) => (
            <button
              key={ex.label}
              onClick={onNewChat}
              className="group flex items-center gap-3 px-4 py-3 rounded-xl border border-[var(--border)] bg-[var(--surface-2)] hover:border-[var(--border-strong)] hover:bg-white/[0.04] transition"
            >
              <span className="text-[var(--accent)] grid place-items-center w-8 h-8 rounded-lg bg-[var(--accent-soft)] shrink-0">
                <Icon name={ex.icon} className="w-4 h-4" />
              </span>
              <span className="text-[13px] text-[var(--text)]/90 leading-snug">{ex.label}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

function MessageRow({ msg }: { msg: ChatMsg }) {
  if (msg.role === "user") {
    return (
      <div className="flex justify-end animate-fade-in">
        <div className="max-w-[82%] rounded-2xl rounded-br-md bg-white/[0.07] border border-[var(--border)] px-4 py-2.5 text-[14.5px] leading-relaxed text-[var(--text)] whitespace-pre-wrap break-words">
          {msg.content}
        </div>
      </div>
    );
  }

  return (
    <div className="flex gap-3.5 animate-fade-in">
      <span className="w-8 h-8 rounded-[10px] bg-[var(--surface-3)] border border-[var(--border)] grid place-items-center text-[var(--muted)] shrink-0 text-[13px] font-semibold">
        A
      </span>

      <div className="flex-1 min-w-0 space-y-3 pt-0.5">
        {msg.reasoning && msg.reasoning.length > 12 && <ReasoningBlock text={msg.reasoning} />}
        {msg.toolCalls && msg.toolCalls.length > 0 && (
          <div className="space-y-2">
            {msg.toolCalls.map((t) => (
              <ToolCallCard key={t.id} call={t} />
            ))}
          </div>
        )}

        {msg.content && (
          <div className="text-[15px] leading-[1.7] text-[var(--text)]">
            <Markdown content={msg.content} />
          </div>
        )}

        {!msg.content && msg.pending && <TypingDots />}

        {msg.attachments && msg.attachments.length > 0 && (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {msg.attachments.map((a, i) => (
              <a key={i} href={a.url} target="_blank" rel="noreferrer" className="block">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={a.url} alt={a.prompt || "generated"} className="rounded-xl border border-[var(--border)] w-full object-cover" />
              </a>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function ReasoningBlock({ text }: { text: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-2)]/60 overflow-hidden">
      <button onClick={() => setOpen((o) => !o)} className="w-full flex items-center gap-2 px-3 py-2 text-left">
        <Icon name="sparkles" className="w-3.5 h-3.5 text-[var(--accent)]" />
        <span className="text-[12px] font-medium text-[var(--muted)]">Reasoning</span>
        <Icon name={open ? "chevronUp" : "chevronDown"} className="w-3.5 h-3.5 text-[var(--faint)] ml-auto" />
      </button>
      {open && (
        <p className="px-3 pb-3 -mt-0.5 text-[13px] text-[var(--muted)] leading-relaxed whitespace-pre-wrap">{text}</p>
      )}
    </div>
  );
}

function TypingDots() {
  return (
    <div className="flex gap-1.5 items-center py-1.5">
      <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent)] animate-pulse-glow" />
      <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent)] animate-pulse-glow" style={{ animationDelay: "0.18s" }} />
      <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent)] animate-pulse-glow" style={{ animationDelay: "0.36s" }} />
    </div>
  );
}

function ToolCallCard({ call }: { call: NonNullable<ChatMsg["toolCalls"]>[number] }) {
  const [open, setOpen] = useState(false);
  const { copied, copy } = useCopy();
  const running = call.status === "running";
  const args = JSON.stringify(call.args ?? {}, null, 2);
  const hasResult = typeof call.result === "string" && call.result.length > 0;
  const name = call.name.replace(/_/g, " ");

  return (
    <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-2)] overflow-hidden">
      <button onClick={() => setOpen((o) => !o)} className="w-full flex items-center gap-2.5 px-3 py-2 text-left">
        <span className={`grid place-items-center w-6 h-6 rounded-md shrink-0 ${running ? "bg-[rgba(245,158,11,0.14)] text-[var(--warning)]" : "bg-[var(--accent-soft)] text-[var(--accent)]"}`}>
          <Icon name={toolIcon(call.name)} className="w-3.5 h-3.5" />
        </span>
        <span className="text-[13px] font-medium text-[var(--text)] capitalize">{name}</span>
        <span className={`flex items-center gap-1 text-[10.5px] px-1.5 py-0.5 rounded-full font-medium ${running ? "bg-[rgba(245,158,11,0.12)] text-[var(--warning)]" : "bg-[rgba(16,185,129,0.12)] text-[var(--success)]"}`}>
          <span className={`w-1.5 h-1.5 rounded-full ${running ? "bg-[var(--warning)] animate-pulse-glow" : "bg-[var(--success)]"}`} />
          {running ? "Running" : "Done"}
        </span>
        <Icon name={open ? "chevronUp" : "chevronDown"} className="w-4 h-4 text-[var(--faint)] ml-auto" />
      </button>
      {open && (
        <div className="px-3 pb-3 space-y-2.5">
          <div>
            <p className="text-[10.5px] uppercase tracking-wider text-[var(--faint)] mb-1">Arguments</p>
            <pre className="overflow-x-auto rounded-lg bg-black/40 border border-[var(--border)] p-2.5 text-[12px] text-[var(--muted)] tnum">{args}</pre>
          </div>
          {hasResult && (
            <div>
              <div className="flex items-center justify-between mb-1">
                <p className="text-[10.5px] uppercase tracking-wider text-[var(--faint)]">Result</p>
                <button onClick={() => copy(call.result as string)} className="flex items-center gap-1 text-[11px] text-[var(--accent)] hover:text-white transition">
                  <Icon name={copied ? "check" : "copy"} className="w-3 h-3" />
                  {copied ? "Copied" : "Copy"}
                </button>
              </div>
              <pre className="max-h-52 overflow-auto rounded-lg bg-black/40 border border-[var(--border)] p-2.5 text-[12px] text-[var(--success)]/90">{call.result}</pre>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
