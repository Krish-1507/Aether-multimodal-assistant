# Contributing to Aether Agent

Thank you for your interest in contributing. Aether Agent is an open source
project created and maintained by Krish J, and this guide explains how to set up
the project, how to make changes, and what we expect from contributions.

## Getting Started

1. Fork the repository and clone your fork.
2. Install dependencies with `npm install`.
3. Copy `.env.example` to `.env` and set `DATABASE_URL`.
4. Create the database tables with `npx drizzle-kit push`.
5. Start the development server with `npm run dev`.

You should now be able to open http://localhost:3000.

## Development Workflow

- Create a branch for your work, named after what it changes.
- Keep changes focused. One logical change per pull request is easiest to review.
- Write clear commit messages that describe what changed and why.

Before you open a pull request, make sure all of these pass.

```bash
npm run lint
npm run typecheck
npm run build
```

If you change the database schema, update `src/db/schema.ts` and run
`npx drizzle-kit push` to confirm the change applies cleanly.

## Code Style

- We use TypeScript throughout. Avoid `any` where a real type is possible.
- Keep functions small and focused.
- Add comments for anything non-obvious, especially in the agent loop and the
  provider abstraction.
- For the UI, use the existing design tokens (the CSS custom properties in
  `src/app/globals.css`) so styling stays consistent.

## Project Structure

- `src/app/api/` contains the API routes.
- `src/lib/` contains the core logic: providers, tools, memory, research, and
  the MCP framework.
- `src/db/` contains the schema and database connection.
- `src/components/` contains the React UI.
- `src/hooks/` contains client state hooks.

## Areas That Welcome Contributions

- New prebuilt MCP servers
- New prebuilt skills
- Improved provider support and model detection
- Better error messages and edge-case handling
- Documentation improvements
- Tests

## Pull Requests

When you open a pull request, please include:

- A short summary of what it changes and why
- Any setup steps a reviewer needs
- Notes on breaking changes, if any

A maintainer will review your pull request and may request changes. Please be
patient and responsive during review.

## Reporting Bugs

Open an issue with a clear title and description. Include:

- What you expected to happen
- What actually happened
- Steps to reproduce
- Your browser, operating system, and whether you saw this in development or
  production

For security issues, follow [SECURITY.md](SECURITY.md) instead of opening a
public issue.

## Conduct

All contributors are expected to follow our [Code of Conduct](CODE_OF_CONDUCT.md).
Be kind, be patient, and assume good intent.

Thank you for contributing.
