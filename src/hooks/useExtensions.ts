"use client";

import { useCallback, useEffect, useState } from "react";

export type McpServer = {
  id: number;
  name: string;
  label: string;
  description: string;
  kind: "prebuilt" | "custom";
  transport: "builtin" | "http" | "stdio";
  url: string | null;
  command: string | null;
  enabled: boolean;
};

export type PrebuiltMeta = {
  name: string;
  label: string;
  description: string;
  transport: string;
  icon?: string;
};

export type Skill = {
  id: number;
  name: string;
  label: string;
  description: string;
  prompt: string;
  kind: "prebuilt" | "custom";
  enabled: boolean;
};

export function useExtensions() {
  const [servers, setServers] = useState<McpServer[]>([]);
  const [prebuilt, setPrebuilt] = useState<PrebuiltMeta[]>([]);
  const [skills, setSkills] = useState<Skill[]>([]);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const [mcpRes, skillRes] = await Promise.all([
        fetch("/api/mcps").then((r) => r.json()),
        fetch("/api/skills").then((r) => r.json()),
      ]);
      setServers(mcpRes.servers ?? []);
      setPrebuilt(mcpRes.prebuilt ?? []);
      setSkills(skillRes.skills ?? []);
    } catch {
      /* ignore */
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const toggleServer = useCallback(async (id: number, enabled: boolean) => {
    setServers((prev) => prev.map((s) => (s.id === id ? { ...s, enabled } : s)));
    await fetch(`/api/mcps/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ enabled }),
    });
  }, []);

  const deleteServer = useCallback(async (id: number) => {
    setServers((prev) => prev.filter((s) => s.id !== id));
    await fetch(`/api/mcps/${id}`, { method: "DELETE" });
  }, []);

  const addPrebuilt = useCallback(
    async (name: string) => {
      await fetch("/api/mcps", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "add_prebuilt", name }),
      });
      await refresh();
    },
    [refresh],
  );

  const addCustomServer = useCallback(
    async (data: { label: string; url: string; headers?: Record<string, string> }) => {
      const res = await fetch("/api/mcps", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      const json = await res.json();
      await refresh();
      return json;
    },
    [refresh],
  );

  const testServer = useCallback(async (id: number) => {
    const res = await fetch(`/api/mcps/${id}`, { method: "POST" });
    return res.json();
  }, []);

  const toggleSkill = useCallback(async (id: number, enabled: boolean) => {
    setSkills((prev) => prev.map((s) => (s.id === id ? { ...s, enabled } : s)));
    await fetch(`/api/skills/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ enabled }),
    });
  }, []);

  const deleteSkill = useCallback(async (id: number) => {
    setSkills((prev) => prev.filter((s) => s.id !== id));
    await fetch(`/api/skills/${id}`, { method: "DELETE" });
  }, []);

  const addCustomSkill = useCallback(
    async (data: { label: string; description: string; prompt: string }) => {
      await fetch("/api/skills", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...data, enabled: true }),
      });
      await refresh();
    },
    [refresh],
  );

  return {
    servers,
    prebuilt,
    skills,
    loading,
    refresh,
    toggleServer,
    deleteServer,
    addPrebuilt,
    addCustomServer,
    testServer,
    toggleSkill,
    deleteSkill,
    addCustomSkill,
  };
}
