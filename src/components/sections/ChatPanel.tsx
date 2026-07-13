"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { ChatMsg, ModelRef, ProviderInfo, ToolCall } from "../../lib/types";
import { Icon } from "../Icon";
import { ModelPicker } from "../ModelPicker";
import { ConversationView } from "./ConversationView";

type SSEEvent =
  | { event: "meta"; data: { conversationId: number; provider: string; model: string } }
  | { event: "token"; data: { text: string } }
  | { event: "tool"; data: ToolCall & { status: "running" | "done" } }
  | { event: "done"; data: { conversationId: number; memories?: number } }
  | { event: "error"; data: { message: string } };

export function ChatPanel({
  conversationId,
  provider,
  model,
  apiKey,
  baseUrl,
  onConversationsChanged,
  onNewChat,
  selectedModels,
  activeModel,
  onSelectActive,
  providers,
}: {
  conversationId: number | null;
  provider: string;
  model: string;
  apiKey: string;
  baseUrl: string;
  onConversationsChanged: () => void;
  onNewChat: () => void;
  selectedModels: ModelRef[];
  activeModel: ModelRef;
  onSelectActive: (provider: string, model: string) => void;
  providers: ProviderInfo[];
}) {
  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [streamingConvId, setStreamingConvId] = useState<number | null>(null);
  const [lastMemories, setLastMemories] = useState(0);
  const scrollRef = useRef<HTMLDivElement>(null);

  // Load conversation messages when id changes.
  const loadMessages = useCallback(async (id: number) => {
    const res = await fetch(`/api/conversations/${id}`);
    if (!res.ok) return;
    const data = await res.json();
    const msgs: ChatMsg[] = (data.messages ?? []).map((m: any) => ({
      id: String(m.id),
      role: m.role,
      content: m.content,
      reasoning: m.reasoning,
      toolCalls: m.toolCalls ?? [],
      attachments: m.attachments ?? [],
    }));
    setMessages(msgs);
  }, []);

  useEffect(() => {
    if (conversationId) {
      setMessages([]);
      loadMessages(conversationId);
    } else {
      setMessages([]);
    }
  }, [conversationId, loadMessages]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, busy]);

  const send = useCallback(async () => {
    const text = input.trim();
    if (!text || busy) return;
    setError(null);
    setInput("");
    setBusy(true);

    // Build optimistic user message.
    const userMsg: ChatMsg = {
      id: `u-${Date.now()}`,
      role: "user",
      content: text,
    };
    setMessages((prev) => [...prev, userMsg]);

    const assistantMsg: ChatMsg = {
      id: `a-${Date.now()}`,
      role: "assistant",
      content: "",
      reasoning: "",
      toolCalls: [],
      pending: true,
    };
    setMessages((prev) => [...prev, assistantMsg]);

    const convIdForStream = conversationId;

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: text,
          conversationId: convIdForStream,
          provider,
          model,
          apiKey: apiKey || undefined,
          baseUrl: baseUrl || undefined,
        }),
      });

      if (!res.ok || !res.body) {
        const errText = await res.text();
        let errMsg = "Request failed. Check your API key and provider in Settings.";
        try {
          const parsed = JSON.parse(errText);
          if (parsed.error) errMsg = parsed.error;
        } catch {
          if (errText) errMsg = errText;
        }
        throw new Error(errMsg);
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n\n");
        buffer = lines.pop() ?? "";
        for (const chunk of lines) {
          const trimmed = chunk.trim();
          if (!trimmed.startsWith("data:")) continue;
          const json = trimmed.slice(5).trim();
          if (!json) continue;
          let evt: SSEEvent;
          try {
            evt = JSON.parse(json);
          } catch {
            continue;
          }
          handleEvent(evt);
        }
      }
    } catch (e) {
      setError((e as Error).message);
      setMessages((prev) => prev.filter((m) => m.id !== assistantMsg.id));
    } finally {
      setBusy(false);
      setMessages((prev) =>
        prev.map((m) => (m.id === assistantMsg.id ? { ...m, pending: false } : m)),
      );
      onConversationsChanged();
    }

    function handleEvent(evt: SSEEvent) {
      if (evt.event === "meta") {
        setStreamingConvId(evt.data.conversationId);
      } else if (evt.event === "token") {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantMsg.id ? { ...m, content: m.content + evt.data.text } : m,
          ),
        );
      } else if (evt.event === "tool") {
        setMessages((prev) =>
          prev.map((m) => {
            if (m.id !== assistantMsg.id) return m;
            const existing = (m.toolCalls ?? []).find((t) => t.id === evt.data.id);
            if (existing) {
              return {
                ...m,
                toolCalls: (m.toolCalls ?? []).map((t) =>
                  t.id === evt.data.id ? { ...t, status: evt.data.status, result: evt.data.result } : t,
                ),
              };
            }
            return {
              ...m,
              toolCalls: [
                ...(m.toolCalls ?? []),
                {
                  id: evt.data.id,
                  name: evt.data.name,
                  args: evt.data.args,
                  status: evt.data.status,
                  result: evt.data.result,
                } as ToolCall,
              ],
            };
          }),
        );
      } else if (evt.event === "done") {
        setStreamingConvId(evt.data.conversationId);
        setLastMemories(evt.data.memories ?? 0);
      } else if (evt.event === "error") {
        setError(evt.data.message);
      }
    }
  }, [input, busy, conversationId, provider, model, apiKey, baseUrl, onConversationsChanged]);

  const effectiveConvId = streamingConvId ?? conversationId;

  return (
    <div className="h-full flex flex-col">
      <div ref={scrollRef} className="flex-1 overflow-y-auto">
        <ConversationView messages={messages} empty={messages.length === 0} onNewChat={onNewChat} />
      </div>

      <div className="border-t border-[var(--border)] bg-[var(--surface)] px-4 py-3.5">
        <div className="max-w-[760px] mx-auto">
          {error && (
            <div className="mb-2.5 text-[13px] text-red-300 bg-red-500/[0.08] border border-red-500/25 rounded-xl px-3.5 py-2.5">
              {error}
            </div>
          )}
          <div className="field flex items-end gap-2 px-2 py-2">
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  send();
                }
              }}
              rows={1}
              placeholder="Message Aether…"
              className="flex-1 resize-none bg-transparent border-0 px-3 py-2 text-[14.5px] leading-relaxed outline-none placeholder:text-[var(--faint)] max-h-40"
            />
            <button
              onClick={send}
              disabled={busy || !input.trim()}
              className="btn-primary h-9 w-9 shrink-0 rounded-[10px] grid place-items-center"
              aria-label="Send message"
            >
              {busy ? (
                <span className="w-3.5 h-3.5 rounded-full border-2 border-white/40 border-t-white animate-spin" />
              ) : (
                <Icon name="arrowUp" className="w-[18px] h-[18px]" strokeWidth={2.2} />
              )}
            </button>
          </div>
          <div className="mt-2 px-1 flex items-center gap-2 flex-wrap">
            <ModelPicker
              selectedModels={selectedModels}
              activeModel={activeModel}
              providers={providers}
              onSelect={onSelectActive}
            />
            <div className="text-[11px] text-[var(--faint)] flex items-center gap-1.5 ml-auto">
              {effectiveConvId ? (
                <>
                  <span className="w-1.5 h-1.5 rounded-full bg-[var(--success)]" />
                  <span className="tnum">#{effectiveConvId}</span>
                </>
              ) : (
                <span>New conversation starts automatically</span>
              )}
              {lastMemories > 0 && (
                <>
                  <span>·</span>
                  <span className="flex items-center gap-1 text-[var(--accent)]" title="Long-term memories recalled">
                    <Icon name="sparkles" className="w-3 h-3" />
                    {lastMemories} recalled
                  </span>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
