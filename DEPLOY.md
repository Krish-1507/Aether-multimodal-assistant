# Deploying Aether Agent

Aether Agent is a standard Next.js 16 app. It needs **Node.js 20+** and a
**PostgreSQL 15+** database. Only `DATABASE_URL` is required; provider API keys
are optional and can be entered per-session in the UI.

All secrets stay server-side (env vars) or in your browser (UI-entered keys).
Never commit a `.env` file — it is git-ignored.

## Quick start with Docker (recommended)

```bash
cp .env.example .env   # set DATABASE_URL if you change the defaults
docker compose up -d --build
```

This starts Postgres and the app, runs `drizzle-kit push` to create tables, and
serves the app on http://localhost:3000.

## Manual / VPS

```bash
npm install
cp .env.example .env        # set DATABASE_URL
npx drizzle-kit push        # create tables
npm run build
npm run start               # or: npm run dev for development
```

## Environment variables

| Variable | Required | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | Yes | Postgres connection string |
| `OPENAI_API_KEY` | No | OpenAI chat + image |
| `ANTHROPIC_API_KEY` | No | Anthropic Claude |
| `GOOGLE_API_KEY` | No | Google Gemini |
| `OPENROUTER_API_KEY` | No | OpenRouter (many models, one key) |
| `GROQ_API_KEY` | No | Groq fast inference |
| `MISTRAL_API_KEY` | No | Mistral |
| `DEEPSEEK_API_KEY` | No | DeepSeek |
| `XAI_API_KEY` | No | xAI Grok |
| `CUSTOM_API_KEY` | No | Any OpenAI-compatible endpoint |

## One-click hosts

Because it is a plain Node app, you can deploy to Railway, Render, Fly.io, or
any PaaS that runs a `package.json` start script. Set the build command to
`npm run build`, the start command to `npm run start`, and add the
`DATABASE_URL` plus any provider keys as environment variables. Run
`npx drizzle-kit push` once against your database to create the schema.

## Before going public

See `SECURITY.md` for the deployment checklist: serve over HTTPS, keep Postgres
private with a strong password, keep `.env` out of version control, and put a
reverse proxy or rate limiting in front of the app.
