import {
  pgTable,
  serial,
  text,
  integer,
  jsonb,
  timestamp,
  boolean,
  doublePrecision,
} from "drizzle-orm/pg-core";

// A conversation thread — the unit of conversational memory.
export const conversations = pgTable("conversations", {
  id: serial("id").primaryKey(),
  title: text("title").notNull().default("New conversation"),
  model: text("model").notNull().default("auto"),
  provider: text("provider").notNull().default("auto"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

// Individual messages within a conversation.
export const messages = pgTable("messages", {
  id: serial("id").primaryKey(),
  conversationId: integer("conversation_id")
    .notNull()
    .references(() => conversations.id, { onDelete: "cascade" }),
  role: text("role").notNull(), // user | assistant | system | tool
  content: text("content").notNull().default(""),
  // Reasoning / thinking trace shown to the user for transparency.
  reasoning: text("reasoning"),
  // Tool invocations emitted by the agent for this message.
  toolCalls: jsonb("tool_calls").$type<ToolCall[]>().default([]),
  // Used for image/video assistant messages.
  attachments: jsonb("attachments").$type<Attachment[]>().default([]),
  model: text("model"),
  provider: text("provider"),
  tokens: integer("tokens").default(0),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// Media generations (image / video) persisted for the gallery + memory.
export const generations = pgTable("generations", {
  id: serial("id").primaryKey(),
  conversationId: integer("conversation_id").references(() => conversations.id, {
    onDelete: "set null",
  }),
  type: text("type").notNull(), // image | video
  prompt: text("prompt").notNull(),
  url: text("url"),
  status: text("status").notNull().default("pending"), // pending | done | error
  meta: jsonb("meta").$type<Record<string, unknown>>().default({}),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export type ToolCall = {
  id: string;
  name: string;
  args: Record<string, unknown>;
  result?: string;
};

export type Attachment = {
  type: "image" | "video";
  url: string;
  prompt?: string;
};

// Long-term semantic memory. Embeddings are stored as float arrays and
// ranked by cosine similarity computed in SQL (no pgvector dependency).
export const memories = pgTable("memories", {
  id: serial("id").primaryKey(),
  conversationId: integer("conversation_id").references(() => conversations.id, {
    onDelete: "cascade",
  }),
  role: text("role").notNull(), // user | assistant
  content: text("content").notNull(),
  embedding: doublePrecision("embedding").array().notNull(),
  importance: integer("importance").notNull().default(1),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// Model Context Protocol (MCP) servers — prebuilt (builtin) or custom (HTTP/SSE).
export const mcps = pgTable("mcps", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(), // slug, unique per server
  label: text("label").notNull(),
  description: text("description").notNull().default(""),
  kind: text("kind").notNull().default("prebuilt"), // prebuilt | custom
  transport: text("transport").notNull().default("builtin"), // builtin | http
  url: text("url"), // for http transport
  command: text("command"), // for stdio-style config (stored, not executed in-process)
  headers: jsonb("headers").$type<Record<string, string>>().default({}),
  enabled: boolean("enabled").notNull().default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// Skills — reusable instruction presets / personas injected into the system prompt.
export const skills = pgTable("skills", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  label: text("label").notNull().default(""),
  description: text("description").notNull().default(""),
  prompt: text("prompt").notNull().default(""),
  kind: text("kind").notNull().default("prebuilt"), // prebuilt | custom
  enabled: boolean("enabled").notNull().default(false),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export type Conversation = typeof conversations.$inferSelect;
export type Message = typeof messages.$inferSelect;
export type Generation = typeof generations.$inferSelect;
export type Memory = typeof memories.$inferSelect;
export type Mcp = typeof mcps.$inferSelect;
export type Skill = typeof skills.$inferSelect;
