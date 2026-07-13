export type ProviderInfo = {
  id: string;
  label: string;
  chat: boolean;
  image: boolean;
  openAiCompatible: boolean;
  models: string[];
  configured: boolean;
};

export type ModelRef = { provider: string; model: string };

export type ToolCall = {
  id: string;
  name: string;
  args: Record<string, unknown>;
  result?: string;
  status?: "running" | "done";
};

export type ChatMsg = {
  id: string;
  role: "user" | "assistant" | "system" | "tool";
  content: string;
  reasoning?: string | null;
  toolCalls?: ToolCall[];
  attachments?: { type: "image" | "video"; url: string; prompt?: string }[];
  pending?: boolean;
};

export type ConversationSummary = {
  id: number;
  title: string;
  model: string;
  provider: string;
  createdAt: string;
  updatedAt: string;
};

export type Generation = {
  id: number;
  conversationId: number | null;
  type: "image" | "video";
  prompt: string;
  url: string | null;
  status: "pending" | "done" | "error";
  meta: Record<string, unknown>;
  createdAt: string;
};
