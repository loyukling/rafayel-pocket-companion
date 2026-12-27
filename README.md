# 🐚 Rafayel Pocket Companion | 祁煜・口袋陪伴

A Rafayel-inspired digital companion combining Notion productivity, AI companionship, serverless architecture and privacy-conscious session management.

## Live companion

[Open Rafayel Pocket Companion](https://loyukling.github.io/rafayel-pocket-companion/)

## Overview

A personal digital companion designed to make working, studying and tracking personal goals more enjoyable through an ocean-blue and lavender interface with Traditional Chinese dialogue.

## Features

- Notion task synchronisation and completion updates.
- Automatic task refresh.
- Companion Key session persistence using `sessionStorage`.
- Automatic reconnection and authentication error handling.
- Lock Companion control to clear the active session.
- Personal productivity and visual companionship.

## Architecture

```mermaid
flowchart LR
    A[GitHub Pages frontend] -->|Authenticated HTTPS requests| B[Cloudflare Worker]
    B -->|Notion API| C[Notion]
```

| Component | Purpose |
| --- | --- |
| GitHub Pages | Hosts the companion interface |
| HTML, CSS and JavaScript | Frontend experience |
| Cloudflare Workers | Serverless API gateway |
| Notion API | Task retrieval and updates |
| Session Storage | Tab-scoped Companion Key persistence |

## Security and privacy

Keep Notion integration tokens and backend secrets in Cloudflare Worker secrets, never in public repository files. The Companion Key is stored in browser session storage for convenience; it remains accessible to same-origin JavaScript and is not a substitute for a hardened authentication system. Use the Lock Companion control on shared devices.

## Roadmap

- [x] Visual companion interface
- [x] Notion task integration
- [x] Automatic task refresh
- [x] Session persistence and locking
- [ ] Direct AI companion integration
- [ ] Enhanced voice interactions and wellness reminders

AI companionship is part of the broader project vision; direct integration with the separate ChatGPT companion has not been verified.

## Disclaimer

An unofficial personal fan project inspired by Rafayel from Love and Deepspace. Not affiliated with or endorsed by the original creators.
