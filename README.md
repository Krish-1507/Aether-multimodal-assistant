# Aether Agent

<div align="center">

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![CI](https://github.com/Krish-1507/Aether-multimodal-assistant/actions/workflows/ci.yml/badge.svg)](https://github.com/Krish-1507/Aether-multimodal-assistant/actions/workflows/ci.yml)
[![Version](https://img.shields.io/badge/version-1.0.0-green.svg)](CHANGELOG.md)
[![Stars](https://img.shields.io/github/stars/Krish-1507/Aether-multimodal-assistant?style=social)](https://github.com/Krish-1507/Aether-multimodal-assistant)

</div>

Aether Agent is an open source, self-hosted AI assistant that reasons with
tools, remembers your conversations, and answers from verified real-world
sources instead of guessing.

It is built to be a foundation you can study, extend, and ship. Bring any model
provider, connect any tools through the Model Context Protocol, and keep full
control of your data and your keys.

Built with Next.js (App Router), TypeScript, PostgreSQL, Drizzle ORM, and
Tailwind CSS.

**Created and maintained by Krish J.**

---

## Table of Contents

- [What Makes It Different](#what-makes-it-different)
- [Features](#features)
- [Architecture](#architecture)
- [Getting Started](#getting-started)
- [Configuration](#configuration)
- [Providers and Models](#providers-and-models)
- [Grounding and Research](#grounding-and-research)
- [MCP Servers](#mcp-servers)
- [Skills](#skills)
- [Memory](#memory)
- [API Reference](#api-reference)
- [Tech Stack](#tech-stack)
- [Deployment](#deployment)
- [Notes & Limitations](#notes--limitations)
- [Contributing](#contributing)
- [Author](#author)
- [License](#license)

---

## What Makes It Different

Most chat front ends repeat whatever the model generates. Aether is built around
a few different principles.

**Grounded answers.** The system prompt forbids fabrication. For anything
factual, current, or uncertain, the agent searches the web and reads sources
before it answers, then cites them. If it cannot verify a claim, it says so.

**Real tool use.** The agent runs in a loop. It can call a tool, read the result,
decide it needs more, call another tool, and keep going for up to eight rounds
before producing a final answer. This is what lets it do real research rather
than one-shot replies.

**Bring your own model.** One key field works across OpenAI, Anthropic, Google
Gemini, OpenRouter, Groq, Mistral, DeepSeek, xAI, and any OpenAI-compatible
endpoint. The list of available models is pulled live from each provider, so you
always see exactly what your key can access.

**Bring your own tools.** Connect any spec-compliant MCP server by URL, or use
the built-in ones. Tools from every server are merged into a single toolkit the
agent can call.

**Private memory.** Every message is turned into a vector and stored in your own
Postgres database. The agent recalls relevant context across all of your
conversations using similarity search. Nothing leaves your server.

---

## Features

### Chat and Reasoning
- Streaming responses rendered token by token
- Multi-turn agent loop with tool chaining across up to eight rounds
- Live model switching from the chat composer
- Reasoning traces and fully inspectable tool-call cards
- Long-term semantic memory that spans conversations

### Grounding and Research
- Keyless web search through DuckDuckGo
- Page scraping with a from-scratch HTML parser, no external dependencies
- Deep research that gathers several sources and returns a cited briefing
- A grounding system prompt that refuses to invent facts, URLs, numbers, or dates

### MCP Servers
- Prebuilt servers that need no key: Web Research, GitHub, Knowledge Base, Utilities
- Custom remote servers connected by URL over the Streamable HTTP JSON-RPC transport
- Automatic tool discovery and namespacing so tools never collide
- Connection testing from the settings panel

### Skills
- Reusable behavior presets injected into the system prompt
- Prebuilt skills: Deep Research, Fact Checker, Concise, Code Expert, Tutor, Data Analyst
- Full support for custom skills

### Media
- Image generation through OpenAI-compatible image endpoints
- A video generation pathway with a graceful preview fallback

---

## Architecture

```
src/
  app/
    api/
      chat/            Streaming agent loop, grounded and multi-tool
      mcps/            MCP server management and connection tests
      skills/          Skill management and auto-seeding
      models/          Live model discovery per provider
      conversations/   Conversation history and memory management
      image/           Image generation pathway
      video/           Video generation pathway
      gallery/         Generated media archive
      config/          Provider catalog for the UI
      health/          Health check
    page.tsx           Main application shell
    layout.tsx
  lib/
    mcp/
      registry.ts      Builds the active toolkit from core tools plus all MCPs
      prebuilt.ts      Built-in MCP server implementations
      client.ts        JSON-RPC client for remote MCP servers
      types.ts         Shared MCP type definitions
    research.ts        Web search, scraping, and deep research
    embeddings.ts      Keyless local vector embeddings
    memory.ts          Vector storage and cosine recall in pure SQL
    providers.ts       Multi-provider abstraction with streaming
    media.ts           Image and video generation
    skills.ts          Prebuilt skill definitions
    chat.ts            Conversation and message database helpers
    tools.ts           Shared tool types
  db/
    schema.ts          Drizzle schema for all tables
    index.ts           Postgres connection pool
  components/          React UI components
  hooks/               Client state hooks
```

### How a request flows

1. The client sends a message plus the selected provider, model, and optional key.
2. The chat route loads the conversation history and recalls long-term memories by
   similarity to the new message.
3. It assembles the active toolkit, combining core tools with every enabled MCP
   server, including tools discovered from remote servers.
4. It builds a system prompt that enforces grounding and appends any enabled skills.
5. The agent loop begins. Each turn the model may call tools. Tools run and their
   results feed back into the next turn.
6. When the model has no more tool calls, the final answer streams back to the
   client and is saved to memory.

---

## Getting Started

### Prerequisites

- Node.js 20 or newer
- PostgreSQL 15 or newer

### Install and run

```bash
git clone https://github.com/Krish-1507/Aether-multimodal-assistant.git aether-agent
cd aether-agent
npm install
cp .env.example .env
```

Edit `.env` and set `DATABASE_URL` to point at your Postgres instance. Then create
the database tables and start the development server.

```bash
npx drizzle-kit push
npm run dev
```

Open http://localhost:3000 in your browser.

For a production build:

```bash
npm run build
npm run start
```

---

## Configuration

All configuration lives in environment variables. Only `DATABASE_URL` is required.

```env
# Required
DATABASE_URL=postgresql://user:password@localhost:5432/aether

# Optional provider keys. Add any subset.
# Keys can also be entered per session in the UI.
OPENAI_API_KEY=
ANTHROPIC_API_KEY=
GOOGLE_API_KEY=
OPENROUTER_API_KEY=
GROQ_API_KEY=
MISTRAL_API_KEY=
DEEPSEEK_API_KEY=
XAI_API_KEY=
CUSTOM_API_KEY=
```

### How keys are handled

Keys entered in the UI are stored only in your browser through localStorage. They
are sent to your own server with each request and forwarded to the provider. They
are never written to the database and never returned in any response. Keys set as
environment variables stay entirely server-side.

---

## Providers and Models

Aether supports a wide range of providers through a single interface.

| Provider | Transport | Notes |
| --- | --- | --- |
| OpenAI | OpenAI-compatible | Chat and image |
| Anthropic | Native | Claude models |
| Google Gemini | Native | Gemini models |
| OpenRouter | OpenAI-compatible | Access many providers through one key |
| Groq | OpenAI-compatible | Fast inference |
| Mistral | OpenAI-compatible | Mistral models |
| DeepSeek | OpenAI-compatible | DeepSeek models |
| xAI | OpenAI-compatible | Grok models |
| Custom | OpenAI-compatible | Any endpoint that speaks the OpenAI format |

When you select a provider, Aether calls that provider's model list endpoint and
shows every model your key can access. You can select as many models as you want.
The model you mark active is the one used in chat, and you can swap it at any time
from the composer.

---

## Grounding and Research

The agent is instructed to never answer a factual question from memory alone.
Instead it uses the Web Research MCP, which provides three tools.

- **search** runs a keyless web search and returns ranked results with URLs and
  snippets.
- **scrape** fetches a specific page and extracts its readable text content.
- **deep_research** runs a search, scrapes the top sources, and returns a
  consolidated briefing attributed to each source.

When the agent uses web data, it cites sources inline and lists the source URLs at
the end of its answer. If sources disagree, it explains the disagreement. If it
cannot verify something, it says so directly rather than guessing.

---

## MCP Servers

MCP stands for Model Context Protocol. An MCP server is a small service that
exposes tools an agent can call. Aether supports both built-in servers and remote
servers you connect by URL.

### Prebuilt servers

These run in-process and need no key or extra setup.

| Server | Tools | Purpose |
| --- | --- | --- |
| Web Research | search, scrape, deep_research | Grounded answers from live web data |
| GitHub | search_repos, get_readme | Find repositories and read their README files |
| Knowledge Base | remember, recall | Save durable notes and recall them later |
| Utilities | calculator, current_time, run_code | Math, time, and sandboxed code |

### Custom servers

To connect a remote MCP server, open Settings, go to the MCPs tab, and click Add.
Enter the server URL and any headers it requires. Aether performs the standard
MCP handshake (initialize, then tools/list), discovers every tool the server
exposes, and registers them automatically.

Tools are namespaced as `mcp__<server>__<tool>` so they never collide across
servers. You can test a server's connection at any time from its row in the list.

---

## Skills

Skills are behavior presets. When enabled, a skill's instructions are appended to
the system prompt to shape how the agent behaves. You can enable several at once.

Prebuilt skills include Deep Research, Fact Checker, Concise, Code Expert, Tutor,
and Data Analyst. You can also create custom skills with your own instructions.

---

## Memory

Aether keeps two kinds of memory.

**Short-term memory** is the message history of the current conversation. It is
loaded for every request so the agent has context.

**Long-term memory** spans all conversations. Every message is converted to a
512-dimensional vector and stored in Postgres. When a new message arrives, Aether
searches for the most similar past messages and includes them as faint context.

### How it works without pgvector

pgvector is not required. Embeddings are stored as native Postgres arrays of
double precision numbers. Similarity is computed directly in SQL using an unnest
join and a dot product over normalized vectors, which is equivalent to cosine
similarity. This keeps memory working on any standard Postgres installation.

Embeddings use a deterministic hashing-trick model implemented in
`src/lib/embeddings.ts`. It needs no API key and no network call, so memory works
even before you configure any provider.

---

## API Reference

All endpoints are JSON over HTTP unless noted.

### Chat

`POST /api/chat`

Streams a Server-Sent Events response. The agent reasons and may call tools
across multiple rounds before producing a final answer.

Request body:

```json
{
  "message": "What are the latest developments in fusion energy?",
  "conversationId": 12,
  "provider": "groq",
  "model": "llama-3.3-70b-versatile",
  "apiKey": "optional user key",
  "baseUrl": "optional custom endpoint"
}
```

Stream events: `meta`, `token`, `tool`, `done`, `error`.

### Conversations

| Method | Path | Purpose |
| --- | --- | --- |
| GET | /api/conversations | List recent conversations |
| POST | /api/conversations | Create a conversation |
| GET | /api/conversations/:id | Get a conversation with its messages |
| PATCH | /api/conversations/:id | Rename a conversation |
| DELETE | /api/conversations/:id | Delete a conversation |

### Models and Config

| Method | Path | Purpose |
| --- | --- | --- |
| GET | /api/config | List providers and which keys are configured |
| GET | /api/models?provider=groq&apiKey=... | List available models for a provider |

### MCP Servers

| Method | Path | Purpose |
| --- | --- | --- |
| GET | /api/mcps | List configured servers and the prebuilt catalog |
| POST | /api/mcps | Enable a prebuilt server or add a custom one |
| POST | /api/mcps/:id | Test a server connection and list its tools |
| PATCH | /api/mcps/:id | Enable or disable a server |
| DELETE | /api/mcps/:id | Remove a custom server |

### Skills

| Method | Path | Purpose |
| --- | --- | --- |
| GET | /api/skills | List skills (seeds prebuilt skills on first read) |
| POST | /api/skills | Create a custom skill |
| PATCH | /api/skills/:id | Enable or disable a skill |
| DELETE | /api/skills/:id | Delete a custom skill |

### Media

| Method | Path | Purpose |
| --- | --- | --- |
| POST | /api/image | Generate an image from a prompt |
| POST | /api/video | Generate a video from a prompt |
| GET | /api/gallery | List past generations |

### Other

| Method | Path | Purpose |
| --- | --- | --- |
| GET | /api/health | Returns ok when the database is reachable |

---

## Tech Stack

- Next.js 16 with the App Router and Turbopack
- React 19
- TypeScript throughout
- Drizzle ORM with PostgreSQL
- Tailwind CSS v4

---

## Deployment

The fastest way to self-host is Docker:

```bash
docker compose up -d --build
```

This spins up Postgres and Aether, runs the schema migration, and serves the app
on http://localhost:3000. For manual setup, environment variables, and one-click
hosts (Railway, Render, Fly.io), see [DEPLOY.md](DEPLOY.md).

## Notes & Limitations

- **Memory is heuristic, not semantic.** Long-term memory uses a deterministic
  hashing-trick embedding computed locally with no API key. It captures broad
  topical similarity but is weaker than a dense transformer embedding. For
  stronger recall, wire in a real embedding model.
- **Video generation is a preview.** When no video-capable provider is
  configured, the video pathway returns an animated placeholder card instead of
  real video. Connect a compatible provider (e.g. OpenAI Sora) for actual
  generation.
- **Sandboxed code is not a hard boundary.** The Utilities MCP runs short
  JavaScript snippets in-process. Do not run untrusted code on a shared host.
  See [SECURITY.md](SECURITY.md).

---

## Contributing

Contributions are welcome. Please read [CONTRIBUTING.md](CONTRIBUTING.md) to get
started, and review our [Code of Conduct](CODE_OF_CONDUCT.md). For security
concerns, see [SECURITY.md](SECURITY.md).

---

## Author

Aether Agent is created and maintained by **Krish J**.

If this project helped you, consider giving the repository a star. Contributions,
feedback, and ideas are always welcome.

---

## License

Released under the [MIT License](LICENSE), copyright (c) 2026 Krish J and Aether
Agent contributors.
