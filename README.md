# 🐚 Rafayel Pocket Companion | 傲嬌碎嘴魚・口袋陪伴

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
- Phase 3 intelligent companionship using browser-side rules (no additional API or subscription).
- Phase 4 personalised companionship, with local preferences and optional recovery support.
- Phase 6 interactive visual pet: animated portrait, mood lighting, quiet idle interactions, mini mode and installable PWA.

### Phase 3 — 海洋陪伴日誌

| Feature | Behaviour |
| --- | --- |
| Context-aware dialogue | Traditional Chinese responses based on the latest successfully synced Notion task progress. |
| Proactive encouragement | Celebrates confirmed unchecked-to-checked task transitions and local task completions; initial loads and unchanged refreshes do not count as completions. |
| Rest reminders | Prompts after 25 minutes of active work/study countdown time, including time spent in a background tab. Pause/reset stops counting; completing a five-minute rest countdown or selecting 我休息好了 acknowledges the reminder. |
| Daily summary | Shows today's observed task completion events, focused minutes, completed focus sessions and current Notion progress while connected. |
| Companion mood | Changes according to focus, rest, task progress and pending rest reminders; it does not infer the user's emotional state. |

The daily counters reset at browser-local midnight. These are observed completion events, not unique tasks or a full historical Notion activity report. A task that is unchecked and completed again may be counted again; tracking is most accurate in a single active tab. The focus timer retains its original behaviour and is not restored after a full page reload. Locked or failed synchronization states do not expose current Notion progress.

### Phase 4 — 私人陪伴

| Feature | Behaviour |
| --- | --- |
| Companion memory | Uses the fixed 傲嬌碎嘴魚 personality; stores aggregate companionship days and earned milestone flags. Mood check-in is optional; daily companionship mode is automatic. Can be disabled or cleared in 個人陪伴設定與記憶. |
| Affinity / ocean scrapbook | Unfolds original dialogue at 1, 3 and 7 cumulative companionship days. An explicit dialogue interaction, completed task/focus session or acknowledged rest can mark the day once. No streak requirement, penalties, or dependency on productivity. |
| Adaptive daily companionship | Selects study, work, rest or balance from explicit focus activity, rest reminders, optional check-ins, local time and coarse Notion completion state. When supported, the browser's on-device Prompt API classifies ambiguous idle contexts using only time period and coarse task status; otherwise deterministic local rules apply. Model download is optional and user-initiated. The model cannot change tasks or timers. |
| Time-aware dialogue | Morning, afternoon, evening and late-night greetings use the browser's local time. |
| Emotional check-in | An optional self-reported feeling changes the companion's response. No inferred or diagnosed emotional state. The choice is held in page memory only. |
| Recovery mode | Manually enable softer Phase 3 and Phase 4 dialogue without changing Notion, clearing tasks, or interrupting the original focus timer. Disable whenever you want. The choice is cleared on refresh/lock. |

No additional paid APIs or server changes are needed. The affinity record is a local scrapbook, not a measure of personal worth or a requirement to interact. It does not record dates individually beyond the last marked day, and does not store check-ins or recovery settings.

### Phase 6 — 互動視覺陪伴

- Tap the portrait (or press Enter/Space) or use the interaction buttons for varied, context-aware Traditional Chinese dialogue. Visual effects automatically follow mood and time; system reduced-motion settings always override animation.
- The portrait glow reflects the Phase 3 companion mood (including focus, rest, and recovery). A subtle morning/day/evening/night tint follows browser-local time without replacing either original image.
- **迷你陪伴** shows just the portrait and focus controls in a compact layout. Return to the full interface at any time; the timer and Notion synchronization continue. The existing lock remains available through the mini toolbar. Mini mode is a page layout, not an always-on-top OS overlay or a privacy lock.
- Automatic text dialogue appears after 10 idle minutes, with subsequent greetings spaced 15 minutes apart while the page is visible and no focus/rest timer is running. No missed greetings are replayed. A soft, clipped halo pulse accompanies automatic and button-triggered dialogue when motion is allowed; portrait taps retain their ripple. The optional on-device model selects an appropriate authored response by an English descriptor; if unavailable, slow, or invalid, the app uses a varied local text bank. No audio, private task text, tokens, or stored conversation history.
- **安裝 App** uses the browser's install prompt when available, otherwise displays device-specific instructions. The manifest includes 192/512 px icons derived from the existing supplied portrait without modifying the original. Installation and standalone-window behaviour depend on browser/platform support.
- A scope-limited service worker caches only the public static shell. Requests are network-first; offline fallback applies to static files only. Notion Worker/API requests, authorization-bearing requests, user content, other repositories, and arbitrary query parameters are not cached. Offline Notion synchronization still requires connectivity.
- No visual mode preferences are stored; the previous `rafayel-phase6-visual-v1` record is removed. Mini mode resets on reload.

### Regression tests

Run the dependency-free simulated integration tests:
```sh
node --test tests/phase3.vm.test.cjs tests/sw.test.cjs
```

For additional real-browser checks, install Playwright and Chromium locally:
```sh
npm install --no-save playwright
npx playwright install chromium
node tests/phase3.test.cjs
```

The simulated suite covers Phases 3, 4 and 6, including service-worker privacy and cache freshness. Both suites use a mocked Notion Worker and a fake Companion Key. They do not require access to a real Notion workspace. The browser suite can use an existing Chromium executable via the optional `CHROMIUM_PATH` environment variable.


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

Phase 3 stores only the current browser-local date and numeric daily completion/focus totals in `rafayel-phase3-stats-v1`. Notion task IDs and checked states are compared in memory only; task titles, IDs, dialogue and credentials are not added to this storage record. Clear today's statistics with 清除今日統計. Existing local task/shortcut storage and the session-only key are unchanged.

Phase 4 stores only the fixed style, an enable/disable setting, cumulative companionship days, last marked local date, and milestone flags in `rafayel-phase4-memory-v1`. The user can disable or clear this independent record. A disabled record retains only the opt-out flag. Emotional check-ins and recovery mode are not persisted; lock/refresh clears them. All companion dialogue is text-only. Legacy manual routine and voice-speed preferences are removed while scrapbook memory is retained. Adaptive context and model output are held only in page memory. The application makes no new external requests; the optional browser model may require its own download.

### Private Dot conversation handoff

The 私人陪伴 section includes a 說句話 free-text draft. Configure the exact private Dot URL using the existing 個人連結設定 (stored only in your browser). 複製並開啟傲嬌碎嘴魚 copies the draft and an explicit request to remember suitable non-sensitive information, then opens the configured Dot using a clean HTTPS URL. Paste and send inside your Dot: this is a user-initiated handoff, not a verified direct message or memory API. The companion never saves, logs, or transmits drafts to its Worker, browser model, URL, or local storage. Refresh, leaving the page, and lock clear the draft. The system clipboard may retain the copied message; avoid entering secrets or sensitive personal data. A manual-copy fallback is provided if clipboard access fails. Dot conversation history and durable memory are managed by ChatGPT, which decides what to retain.

## Roadmap

- [x] Visual companion interface
- [x] Notion task integration
- [x] Automatic task refresh
- [x] Session persistence and locking
- [x] Private Dot text draft and copy/open handoff
- [ ] Direct Dot conversation/memory API integration (not verified as supported)
- [x] Context-aware dialogue, encouragement, rest reminders, daily summary and companion mood
- [x] Personalised memory, affinity scrapbook, time-aware dialogue, check-ins and recovery mode
- [x] Interactive portrait, visual mood and time effects, mini companion, idle dialogue and PWA shell
- [ ] Productivity intelligence (Phase 5)
- [ ] Advanced conversational AI and cross-device memory

AI companionship is part of the broader project vision; direct integration with the separate ChatGPT companion has not been verified.

## Disclaimer

An unofficial personal fan project inspired by Rafayel from Love and Deepspace. Not affiliated with or endorsed by the original creators.
