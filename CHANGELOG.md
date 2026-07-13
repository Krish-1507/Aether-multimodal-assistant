# Changelog

All notable changes to this project are listed here.

The format is based on [Keep a Changelog](https://keepachangelog.com/), and this
project follows [Semantic Versioning](https://semver.org/).

## [1.0.0]

The first public release, created by Krish J.

### Added

- Agentic chat with streaming responses and a multi-turn reasoning loop that
  chains tool calls across up to eight rounds.
- Multi-provider support for OpenAI, Anthropic, Google Gemini, OpenRouter, Groq,
  Mistral, DeepSeek, xAI, and any OpenAI-compatible custom endpoint.
- Live model discovery. The list of available models is pulled from each
  provider's own API so you see exactly what your key can access.
- Multi-model selection with live switching from the chat composer.
- Grounded answering enforced by the system prompt, backed by keyless web search,
  page scraping, and deep multi-source research with citations.
- Model Context Protocol support with four prebuilt servers (Web Research,
  GitHub, Knowledge Base, Utilities) and the ability to connect any remote MCP
  server by URL with automatic tool discovery.
- Skills, including six prebuilt behavior presets and full support for custom
  skills.
- Long-term semantic memory using keyless local embeddings and cosine similarity
  search computed in pure SQL, so it works on any Postgres installation without
  pgvector.
- Image and video generation pathways with a generation gallery.
- Conversation management with editable titles and full history.
- API key handling that keeps keys in the browser by default and forwards them to
  providers from the server, never storing them in the database.
- Documentation: README, SECURITY, CONTRIBUTING, CODE OF Conduct, and this
  changelog.

### Fixed

- Provider routing now uses the provider you selected rather than guessing from
  the model name. This fixes request failures for providers such as Groq and
  OpenRouter where model names cannot be detected reliably.

[1.0.0]: https://github.com/Krish-1507/Aether-multimodal-assistant/releases/tag/v1.0.0
