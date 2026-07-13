"use client";

import { useCallback, useEffect, useState } from "react";
import type { ConversationSummary } from "../lib/types";

export function useConversations() {
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);

  const refresh = useCallback(async () => {
    try {
      const res = await fetch("/api/conversations");
      const data = await res.json();
      setConversations(data.conversations ?? []);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const createConversation = useCallback(
    async (model: string, provider: string) => {
      const res = await fetch("/api/conversations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: "New conversation",
          model,
          provider,
        }),
      });
      const data = await res.json();
      await refresh();
      return data.conversation;
    },
    [refresh],
  );

  const deleteConversation = useCallback(
    async (id: number) => {
      await fetch(`/api/conversations/${id}`, { method: "DELETE" });
      await refresh();
    },
    [refresh],
  );

  const renameConversation = useCallback(
    async (id: number, title: string) => {
      await fetch(`/api/conversations/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title }),
      });
      await refresh();
    },
    [refresh],
  );

  return {
    conversations,
    refresh,
    createConversation,
    deleteConversation,
    renameConversation,
  };
}
