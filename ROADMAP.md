# Roadmap

Aether Agent is a community project. These are the directions we want to grow
in. Contributions are welcome for anything listed here (or anything else you
think improves the assistant).

## Near term
- More prebuilt MCP servers (filesystem, email, calendar, databases).
- Streaming tool-call progress in the UI with cancel/retry.
- Optional dense embeddings (local ONNX model or a provider embedding endpoint)
  to replace the hashing-trick memory when available.
- Real video generation via additional provider endpoints beyond the preview card.

## Mid term
- Multi-user accounts, auth, and per-user isolated memory.
- Conversation export/import and cross-device sync.
- A plugin registry for sharing skills and MCP server definitions.
- Tokens/cost tracking per conversation and per provider.

## Long term
- Self-improving skills that the agent can propose and the user approves.
- Agent-to-agent orchestration across multiple configured providers.
- Official Helm chart and Kubernetes deployment guide.

## Ideas welcome
Open an issue with the `enhancement` label to propose something new.
