import { NextRequest } from "next/server";
import { streamChat, type ChatMessage, type ChatRole } from "@/lib/providers";
import {
  getOrCreateConversation,
  getHistory,
  appendMessage,
} from "@/lib/chat";
import { retrieveMemories, formatMemoryContext, storeMemory } from "@/lib/memory";
import { getActiveToolkit } from "@/lib/mcp/registry";
import { db } from "@/db";
import { skills as skillsTable } from "@/db/schema";
import { eq } from "drizzle-orm";

export const dynamic = "force-dynamic";
export const maxDuration = 90;

const SYSTEM_PROMPT = `You are Aether, an agentic AI assistant with tools and memory.

RULES:
1. Do NOT guess on facts, current events, numbers, or anything uncertain. Use the web tools to verify first.
2. Cite sources as [1], [2] with URLs when using web data.
3. If unsure, say so instead of fabricating.

You have tools (web search, scrape, research, github, calculator, memory). Chain them across turns when a question needs research. Use any provided memory as faint context only. Be concise, use markdown.`;

export async function POST(req: NextRequest) {
  let body: any;
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const {
    message,
    conversationId,
    model = "auto",
    provider = "auto",
    apiKey,
    baseUrl,
  } = body;

  if (!message || typeof message !== "string") {
    return Response.json({ error: "Message is required" }, { status: 400 });
  }

  const providerId =
    provider && provider !== "auto"
      ? provider
      : model.startsWith("custom")
        ? "custom"
        : inferProvider(model);

  // All pre-stream setup (DB reads, toolkit assembly, memory recall) is wrapped
  // so that a failure returns a clear JSON error instead of a bare 500.
  let convId: number;
  let toolkit: Awaited<ReturnType<typeof getActiveToolkit>>;
  let fullMessages: ChatMessage[];
  let memoryHits: { length: number };

  try {
    convId = await getOrCreateConversation(
      conversationId ?? null,
      model,
      providerId,
      message,
    );

    // Assemble the active toolkit (core tools + enabled MCPs, incl. remote ones).
    toolkit = await getActiveToolkit();

    // Gather enabled skills and append their instructions to the system prompt.
    const enabledSkillRows = await db
      .select()
      .from(skillsTable)
      .where(eq(skillsTable.enabled, true));
    const skillBlock = enabledSkillRows
      .map((s) => s.prompt)
      .filter(Boolean)
      .map((p) => `\n\n[ACTIVE SKILL]\n${p}`)
      .join("");
    const systemPrompt = SYSTEM_PROMPT + skillBlock;

    // Load short-term history and long-term semantic memory.
    const history = await getHistory(convId, 24);
    const hits = await retrieveMemories(message, { k: 5, excludeConversationId: convId });
    memoryHits = hits;
    const memoryBlock = formatMemoryContext(hits);

    fullMessages = [
      { role: "system", content: systemPrompt },
      ...history.map((m) => ({
        role: m.role as ChatRole,
        content: m.content,
      })),
      ...(memoryBlock
        ? ([{ role: "system" as ChatRole, content: memoryBlock }] as ChatMessage[])
        : []),
      { role: "user", content: message },
    ];
    await appendMessage(convId, "user", message);
    // Persist the user turn into long-term vector memory.
    storeMemory(convId, "user", message).catch(() => {});
  } catch (err) {
    const msg = (err as Error).message || "Failed to initialize the chat request.";
    return Response.json({ error: msg }, { status: 500 });
  }

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const send = (event: string, data: unknown) => {
        controller.enqueue(
          encoder.encode(`data: ${JSON.stringify({ event, data })}\n\n`),
        );
      };

      send("meta", { conversationId: convId, provider: providerId, model });

      try {
        let assistantText = "";
        let toolCalls: { id: string; name: string; args: Record<string, unknown>; result?: string }[] = [];
        let reasoning = "";
        let turn = 0;
        const maxTurns = 8; // allow multi-hop deep research with tool chaining
        let currentMessages = [...fullMessages];

        while (turn < maxTurns) {
          turn++;
          let acc = "";
          let pendingTools: { id: string; name: string; args: Record<string, unknown> }[] = [];

          for await (const chunk of streamChat({
            model,
            provider: providerId,
            messages: currentMessages,
            tools: toolkit.definitions,
            apiKey,
            baseUrl,
          })) {
            if (chunk.delta.content) {
              acc += chunk.delta.content;
              if (acc.length <= 4) reasoning = acc; // first tokens act as a thinking trace
              send("token", { text: chunk.delta.content });
            }
            if (chunk.tool_calls) {
              for (const tc of chunk.tool_calls) {
                const existing = pendingTools.find((t) => t.id === tc.id);
                if (existing) {
                  existing.args = accumulateArgs(existing.args, tc.function?.arguments);
                } else {
                  pendingTools.push({
                    id: tc.id,
                    name: tc.function?.name ?? "unknown",
                    args: tc.function?.arguments ? tryParse(tc.function.arguments) : {},
                  });
                }
              }
            }
          }

          if (pendingTools.length > 0) {
            // Execute tools and feed results back.
            for (const t of pendingTools) {
              send("tool", { id: t.id, name: t.name, args: t.args, status: "running" });
              const result = await toolkit.execute(t.name, t.args);
              send("tool", { id: t.id, name: t.name, args: t.args, result, status: "done" });
              toolCalls.push({ id: t.id, name: t.name, args: t.args, result });
            }
            // Build tool messages for the model.
            const assistantToolMsg: ChatMessage = {
              role: "assistant",
              content: acc,
              tool_calls: pendingTools.map((t) => ({
                id: t.id,
                type: "function",
                function: { name: t.name, arguments: JSON.stringify(t.args) },
              })),
            };
            const toolResults: ChatMessage[] = toolCalls.map((t) => ({
              role: "tool",
              content: (t.result as string) ?? "",
              tool_call_id: t.id,
            }));
            currentMessages = [
              ...currentMessages,
              assistantToolMsg,
              ...toolResults,
            ];
            assistantText = acc;
            // Loop again to let the model use the tool results.
            continue;
          }

          // No tool calls — final answer.
          assistantText = acc;
          break;
        }

        await appendMessage(convId, "assistant", assistantText, {
          reasoning: reasoning || undefined,
          toolCalls: toolCalls.length ? toolCalls : undefined,
          model,
          provider: providerId,
        });
        // Persist the assistant turn into long-term vector memory.
        if (assistantText.trim().length > 0) {
          storeMemory(convId, "assistant", assistantText).catch(() => {});
        }

        send("done", { conversationId: convId, memories: memoryHits.length });
      } catch (err) {
        send("error", { message: (err as Error).message });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}

function tryParse(s: string): Record<string, unknown> {
  try {
    return JSON.parse(s);
  } catch {
    return {};
  }
}

function accumulateArgs(acc: Record<string, unknown>, part?: string): Record<string, unknown> {
  if (!part) return acc;
  // Tool-call args stream in fragments; merge by naive JSON repair.
  const merged = JSON.stringify(acc).slice(0, -1) + part;
  try {
    return JSON.parse(merged + "}");
  } catch {
    try {
      return JSON.parse(merged);
    } catch {
      return acc;
    }
  }
}

function inferProvider(model: string): string {
  const m = model.toLowerCase();
  if (m.startsWith("gpt") || m.startsWith("o1") || m.startsWith("o3") || m.startsWith("dall"))
    return "openai";
  if (m.startsWith("claude")) return "anthropic";
  if (m.startsWith("gemini")) return "google";
  if (m.includes("groq")) return "groq";
  if (m.startsWith("mistral")) return "mistral";
  if (m.startsWith("deepseek")) return "deepseek";
  if (m.startsWith("grok")) return "xai";
  return "openrouter";
}
