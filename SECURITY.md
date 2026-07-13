# Security Policy

This document explains how to report security issues and how Aether Agent is
designed to protect your data and credentials.

## Reporting a Vulnerability

If you find a security vulnerability, please do not open a public issue. Instead,
report it privately so we can fix it before details become public.

You can report a vulnerability by opening a private security advisory on GitHub:

https://github.com/Krish-1507/Aether-multimodal-assistant/security/advisories/new

Please prefer the advisory over email so the report stays confidential. Include
as much detail as you can:

- A description of the issue and its potential impact
- Steps to reproduce it
- The version or commit you tested
- Any suggested fix, if you have one

We will acknowledge your report as soon as we can, usually within a few days, and
we will keep you informed as we work on a fix.

## What We Consider a Security Issue

- Leaking API keys, tokens, or secrets
- Cross-site scripting or other injection flaws
- Bypassing access controls
- Crashing the service through malformed input
- Exposing private conversation or memory data to the wrong user

## Responsible Disclosure

We appreciate responsible disclosure. We are happy to credit researchers who help
us improve security, and we ask that you give us reasonable time to address an
issue before publishing details.

## How Credentials Are Handled

Aether is designed to keep your keys under your control.

- API keys entered in the UI are stored only in your browser through localStorage.
- They are sent to your own server with each request and forwarded to the model
  provider from there.
- They are never written to the database.
- They are never returned in any response or shown in logs.
- Keys set as environment variables stay entirely server-side.

If you deploy Aether for others, make sure it runs behind HTTPS so keys and
messages are encrypted in transit.

## Running Untrusted MCP Servers and Code

The agent can call tools from any MCP server you connect, and the Utilities MCP
can run short JavaScript snippets in a sandbox. Treat this with care.

- Only connect MCP servers you trust.
- The code sandbox uses the JavaScript Function constructor. It runs in the same
  process as the server, so it is not a hard security boundary. Do not run code
  from untrusted users on a shared host.
- In a multi-tenant deployment, place each tenant in its own container or process
  with limited permissions.

## Dependency Hygiene

- Keep dependencies updated. Run `npm audit` regularly and review findings.
- Review any new dependency before adding it.

## Deployment Checklist

Before you expose Aether to the internet, confirm the following.

- The app is served over HTTPS.
- Your PostgreSQL instance is not exposed publicly and uses a strong password.
- Your `.env` file is not committed to version control.
- You have reviewed which MCP servers are enabled.
- You have set rate limits or a reverse proxy for protection against abuse.

Thank you for helping keep Aether Agent secure.
