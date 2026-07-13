"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { ModelRef, ProviderInfo } from "../lib/types";

const CREDENTIALS_KEY = "aether-credentials";
const SELECTED_KEY = "aether-selected-models";
const ACTIVE_KEY = "aether-active-model";

const DEFAULT_MODELS: ModelRef[] = [
  { provider: "openai", model: "auto" },
];

type ProviderCreds = { apiKey: string; baseUrl: string };

function readJSON<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function useConfig() {
  const [providers, setProviders] = useState<ProviderInfo[]>([]);
  const [configLoading, setConfigLoading] = useState(true);

  // Per-provider credentials. Each provider remembers its own key + base URL.
  const [credentials, setCredentials] = useState<Record<string, ProviderCreds>>({});

  // The provider currently being browsed in settings.
  const [browseProvider, setBrowseProvider] = useState("openai");
  const [availableModels, setAvailableModels] = useState<string[]>(["auto"]);
  const [modelsLive, setModelsLive] = useState(false);
  const [modelsLoading, setModelsLoading] = useState(false);

  // Multi-selected models + the active one used in chat.
  const [selectedModels, setSelectedModels] = useState<ModelRef[]>(DEFAULT_MODELS);
  const [activeModel, setActiveModelState] = useState<ModelRef>(DEFAULT_MODELS[0]);

  // ---- Hydrate persisted settings once on mount ----
  const hydrated = useRef(false);
  useEffect(() => {
    if (hydrated.current) return;
    hydrated.current = true;

    // Migrate old single-key format OR load new per-provider format.
    const raw = readJSON<Record<string, unknown> | null>(CREDENTIALS_KEY, null);
    if (raw) {
      // Old format: { apiKey: "...", baseUrl: "..." }
      if (typeof raw.apiKey === "string" || typeof raw.baseUrl === "string") {
        const migrated: Record<string, ProviderCreds> = {};
        if (browseProvider) {
          migrated[browseProvider] = {
            apiKey: (raw.apiKey as string) || "",
            baseUrl: (raw.baseUrl as string) || "",
          };
        }
        setCredentials(migrated);
      } else {
        // New format: { openai: { apiKey, baseUrl }, groq: { ... } }
        setCredentials(raw as Record<string, ProviderCreds>);
      }
    }

    const sel = readJSON<ModelRef[] | null>(SELECTED_KEY, null);
    if (sel && Array.isArray(sel) && sel.length > 0) setSelectedModels(sel);

    const act = readJSON<ModelRef | null>(ACTIVE_KEY, null);
    if (act && act.provider && act.model) {
      setActiveModelState(act);
      setBrowseProvider(act.provider);
    }
  }, []);

  // ---- Load provider catalog ----
  useEffect(() => {
    fetch("/api/config")
      .then((r) => r.json())
      .then((d) => {
        setProviders(d.providers ?? []);
        setConfigLoading(false);
      })
      .catch(() => setConfigLoading(false));
  }, []);

  // Shorthand for the browsed provider's credentials.
  const browseCreds = credentials[browseProvider] ?? { apiKey: "", baseUrl: "" };

  // ---- Fetch the live model list for the browsed provider ----
  useEffect(() => {
    let cancelled = false;
    setModelsLoading(true);
    const params = new URLSearchParams({ provider: browseProvider });
    if (browseCreds.apiKey) params.set("apiKey", browseCreds.apiKey);
    if (browseCreds.baseUrl) params.set("baseUrl", browseCreds.baseUrl);
    fetch(`/api/models?${params.toString()}`)
      .then((r) => r.json())
      .then((d) => {
        if (cancelled) return;
        const list = (d.models ?? []) as string[];
        setAvailableModels(list.length ? list : ["auto"]);
        setModelsLive(!!d.live);
      })
      .catch(() => {
        if (!cancelled) setAvailableModels(["auto"]);
      })
      .finally(() => !cancelled && setModelsLoading(false));
    return () => {
      cancelled = true;
    };
  }, [browseProvider, browseCreds.apiKey, browseCreds.baseUrl]);

  // ---- Persist helpers ----
  const persistCreds = useCallback((next: Record<string, ProviderCreds>) => {
    try {
      localStorage.setItem(CREDENTIALS_KEY, JSON.stringify(next));
    } catch {
      /* ignore */
    }
  }, []);

  const setApiKey = useCallback(
    (k: string) => {
      setCredentials((prev) => {
        const next = {
          ...prev,
          [browseProvider]: {
            ...(prev[browseProvider] ?? { apiKey: "", baseUrl: "" }),
            apiKey: k,
          },
        };
        persistCreds(next);
        return next;
      });
    },
    [browseProvider, persistCreds],
  );

  const setBaseUrl = useCallback(
    (u: string) => {
      setCredentials((prev) => {
        const next = {
          ...prev,
          [browseProvider]: {
            ...(prev[browseProvider] ?? { apiKey: "", baseUrl: "" }),
            baseUrl: u,
          },
        };
        persistCreds(next);
        return next;
      });
    },
    [browseProvider, persistCreds],
  );

  // Get credentials for a specific provider (used by chat to send the right key).
  const getCredentialsForProvider = useCallback(
    (providerId: string): ProviderCreds => {
      return credentials[providerId] ?? { apiKey: "", baseUrl: "" };
    },
    [credentials],
  );

  const isSelected = useCallback(
    (ref: ModelRef) =>
      selectedModels.some((s) => s.provider === ref.provider && s.model === ref.model),
    [selectedModels],
  );

  const toggleModel = useCallback((provider: string, model: string) => {
    setSelectedModels((prev) => {
      const exists = prev.some((s) => s.provider === provider && s.model === model);
      let next: ModelRef[];
      if (exists) {
        next = prev.filter((s) => !(s.provider === provider && s.model === model));
        if (next.length === 0) next = DEFAULT_MODELS;
      } else {
        next = [...prev, { provider, model }];
      }
      try {
        localStorage.setItem(SELECTED_KEY, JSON.stringify(next));
      } catch {
        /* ignore */
      }
      return next;
    });
  }, []);

  const removeModel = useCallback((ref: ModelRef) => {
    setSelectedModels((prev) => {
      let next = prev.filter((s) => !(s.provider === ref.provider && s.model === ref.model));
      if (next.length === 0) next = DEFAULT_MODELS;
      try {
        localStorage.setItem(SELECTED_KEY, JSON.stringify(next));
      } catch {
        /* ignore */
      }
      return next;
    });
  }, []);

  const setActiveModel = useCallback((provider: string, model: string) => {
    const ref: ModelRef = { provider, model };
    setActiveModelState(ref);
    try {
      localStorage.setItem(ACTIVE_KEY, JSON.stringify(ref));
    } catch {
      /* ignore */
    }
  }, []);

  return {
    providers,
    configLoading,
    // Per-provider credentials
    credentials,
    getCredentialsForProvider,
    // Shorthand for the browsed provider (used by SettingsDrawer + models fetch)
    apiKey: browseCreds.apiKey,
    setApiKey,
    baseUrl: browseCreds.baseUrl,
    setBaseUrl,
    // browsing
    browseProvider,
    setBrowseProvider,
    availableModels,
    modelsLive,
    modelsLoading,
    // selection + active
    selectedModels,
    isSelected,
    toggleModel,
    removeModel,
    activeModel,
    setActiveModel,
    // active aliases for downstream components
    provider: activeModel.provider,
    model: activeModel.model,
  };
}
