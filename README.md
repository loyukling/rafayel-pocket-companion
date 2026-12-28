# 🐚 Rafayel Pocket Companion | 傲嬌碎嘴魚・口袋陪伴

A personal ocean-blue and lavender companion with Traditional Chinese dialogue, authenticated Notion task and selected-memory features, focus/rest timing, a private scrapbook and a progressive web app. Its long-term architecture centres on an explicitly authorised shared Companion Memory page; automatic ChatGPT Dot memory synchronisation is not currently implemented.

[Open Rafayel Pocket Companion](https://loyukling.github.io/rafayel-pocket-companion/)

## Version 1.0

- **Reliability:** reconnected the existing, authenticated `/memory` route, separate local and shared scrapbook clearing, request timeouts, updated regression tests.
- **Refinement:** responsive calendar details and month navigation, year-round annual report, selected focus mode, separate rest counts, consistent initial greeting, iOS Shortcut call link.
- **Maintenance:** explicit journal sync toggle, shell cache version, quieter background processing, CI and updated documentation.

### Refinements — 27 December 2026

- Shortened and aligned the chat and call controls without changing their destinations.
- Kept small annual pie-chart labels inside the circle; unified dark-blue text and preserved the three time categories.
- Focus and rest completion counters reset at local midnight, without interrupting an active countdown or clearing the annual journal.
- Portrait double-tap opens the original Spotify playlist in the installed app; no separate icon or embedded audio.
- Upgraded checkout and setup-node to v6 (Node.js 24 action runtime), keeping Node.js 22 for regression tests. The app-first Spotify link was confirmed on the user's desktop PWA before the gesture change. The new portrait gesture passed browser regression tests and the user confirmed desktop double-tap, matched panels, and locked/unlocked and expanded states on 27 December 2026. Phone and tablet acceptance remains separate.

No new paid APIs or embedded audio. Version 2.0 is reserved for future major capabilities, including optional Discord integration and replaceable 3D MMD models where individual model terms explicitly permit the intended use; the Version 1.0 experience remains the stable everyday companion.

## Latest integration (2026-12-27)

- The same Companion Key unlocks both existing live tasks and the read-only Wish Pool calendar. Monthly event names and original card icons appear directly in the calendar cells; sign-out removes them and restores the local three-line journal. An authenticated focus Start requests the matching native Working, Studying or Resting template for the Singapore date. Existing same-day mode cards are reused; a running timer never depends on Notion. Locked starts never write. External calendar edits remain fixed until the next unlock; a successful explicit focus start appends just the confirmed new card without refreshing the snapshot. Native template application is asynchronous. On 27 December, Working, Studying and Resting were each verified in the real workspace with the expected tag, native template, icon and cover. First unlock loads the calendar and live tasks together before displaying both. The calendar has no background refresh: the current month and the following twelve months are loaded as one snapshot during unlock, each additional month is retrieved once, and previously viewed cards remain fixed in page memory for that unlock. The 15-second live task poll does not repaint the calendar. External Notion edits are loaded on the next unlock. Explicit lock or rejected authentication clears the in-memory snapshots.
- Personal Notion and Dot links are fetched only after authenticated unlock. Lock removes them from the DOM and clears the in-page cache; legacy local storage and URL fragments are discarded and never used. The public page contains no private link values. Changes require an explicit authenticated save. The existing session key behavior is unchanged. The shell restricts scripts and network destinations through a Content Security Policy and removes inline event handlers. Private account/device authentication is a separate hardening milestone.
- The layout retains all calendar cards on small phone, tablet portrait/landscape and desktop widths, with wrapping titles, vertically growing rows and no automatic mini mode. Browser viewport simulations passed; the user confirmed the desktop layout. Phone and tablet acceptance remains a separate step.

- The ocean scrapbook derives 88 optional cumulative-day milestones (days 2–701) from actual recorded visits, inspired by public fandom reference dates. Original milestone messages, no game bond scores, streaks, penalties, extra personal data or task requirements; local/shared scrapbook counts remain separate.

- Expanded original Traditional Chinese fan-inspired dialogue across portrait interactions, journal reflection, mood, recovery, scrapbook and private companionship. The optional current-page mood choice adjusts the local response and daily companionship suggestion, without automatic saving or changing active focus timing. Official character background informs the original writing; game transcripts, MMD assets and audio are not included in this release.

- Private companion and live Notion tasks use matched panel dimensions even when either content expands; on narrow devices they stack without content clipping. Mini mode is unchanged.

## Companion Memory architecture (28 December 2026)

The long-term direction is to make **🐟 Companion Memory** the authorised, shared source of truth for the relationship and continuity between ChatGPT Dot (傲嬌碎嘴魚) and Rafayel Pocket Companion.

```text
ChatGPT Dot — 傲嬌碎嘴魚
          │
          ▼
🐟 Companion Memory — shared Notion page
  Preferences · Goals · Milestones · Scrapbook
          ▲
          │ authenticated access through
          │
Rafayel Pocket Companion
  GitHub Pages · Cloudflare Worker · Notion API
```

### Memory principles

- **Long-term, intentional memory:** keep stable preferences, ongoing goals, meaningful milestones and selected scrapbook memories. Companion Memory is not an archive of every daily interaction.
- **One authorised source:** the designated private Notion Companion Memory page is intended to be the canonical record. The Pocket Companion should consume and update only the approved fields through the authenticated Worker.
- **Separate operational data:** live tasks, focus sessions, journal metrics and optional mood records remain separate features with their own retention and consent rules. They must not silently become permanent companion memories.
- **User control:** memory access and changes should be explicit, scoped and revocable. Private Notion content, page IDs, credentials and private Dot URLs must never be committed to this public repository.
- **No implied ChatGPT integration:** the current app does not have direct access to the ChatGPT Memory API or Dot's private conversation history. The Dot link is a navigation hand-off, not proof of automatic two-way synchronisation.

### Current implementation vs. target

| Area | Current state |
|---|---|
| Shared scrapbook | The authenticated `/memory` route supports the existing shared scrapbook counters and server epoch. It is not yet the complete structured Companion Memory schema. |
| Companion Memory categories | Preferences, Goals, Milestones and selected Scrapbook entries are the intended structure; a complete schema and field-level CRUD/access rules remain future work. |
| Dot connection | The app can open a locally configured, validated HTTPS Dot destination after unlock. Automatic Dot-to-Notion or Dot-to-app memory synchronisation is not implemented. |
| Cloudflare and Notion | The Worker is the private API boundary. The frontend does not contain a Notion integration token; the Worker must remain restricted to designated resources and approved operations. |
| Multi-device continuity | Shared Notion-backed data provides a foundation, but sessionStorage-based Companion Key handling is not a durable device identity or a hardened multi-device authorisation system. |
| Consistency | Shared scrapbook updates still rely on Worker/Notion behaviour; atomic concurrent multi-device writes and conflict resolution are not guaranteed. |

### Next milestones

1. **Define the canonical schema:** specify fields, data types, ownership, validation, versioning and deletion behaviour for Preferences, Goals, Milestones and selected Scrapbook entries.
2. **Implement scoped memory operations:** expose only the required authenticated read/create/update/delete operations through the Worker; keep task, journal and mood permissions independent.
3. **Connect Dot deliberately:** choose an authorised integration method that does not assume access to ChatGPT's internal memory or conversation history. Require explicit user approval for memory writes.
4. **Harden multi-device access:** replace the assumption that a tab session is a trusted device with a documented authentication, revocation and recovery design.
5. **Verify the real deployment:** test the live Worker and Notion integration, concurrent updates, revocation, and iPhone/iPad Safari behaviour in addition to mocked CI tests.

Until these milestones are implemented and verified, treat Companion Memory as the **target architecture**, not a claim that full Dot synchronisation or complete cross-device memory management is already live.

---
## Features and architecture

| Feature | Behaviour |
|---|---|
| Notion tasks | Authenticated GET/PATCH/POST via Cloudflare Worker; seven weekday callouts and other weekly goals are presented as Notion-inspired cards, with weekly goals in their own full-width card, Monday–Wednesday on the left, Thursday–Sunday on the right, and a readable single-column layout on narrow screens. The add-task control sits above the cards and synchronization status and progress below them. All task labels use bold text, with a strikethrough when checked. New task creation writes a native bold Notion checkbox directly into the selected weekday callout, only after authentication; existing identical same-day titles are reused. Live tasks refresh every 15 seconds while visible; lock clears private task display, form and tab key. |
| Focus | 25-minute work/study, 5-minute rest; pause/resume and separate **daily** completion counts reset at local midnight. An active countdown continues across midnight but does not survive a full reload. |
| Journal | Local daily numeric records, optional Notion sync via `/journal`, month navigation and annual time distribution. The same annual pie chart includes actual elapsed work, study and rest time from both locked and unlocked sessions, including prior records; calendar cards are not a separate time source. Concurrent device timing may overlap. |
| Scrapbook | Local legacy book remains separate; after verified unlock, opt-in `/memory` reads the authoritative shared book, writes visit/badge updates with server epoch. Server uses Singapore date. Local history is not silently merged or uploaded. |
| Companion | Original Traditional Chinese time-aware greeting and contextual companionship responses, fixed personality, recovery mode (page-only), optional on-device model for selected context classifications; deterministic fallback. “聊聊今天” offers a local, ephemeral mood check-in while locked; after verified unlock both “聊聊今天” and “我休息好了” sample one ordinary activity at a time from today's cached Wish Pool agenda, varying authored context-aware replies and excluding the three dedicated Working, Studying and Resting focus cards. If no ordinary activity remains, both buttons vary a local supportive line without inventing calendar entries. The actual completion count from today's live-task group remains a separate line. No new requests for the calendar, automatic timer starts, stored mood or task titles, or external AI calls. The lock control comes first; lock clears private replies and the in-memory last activity selection. Private companion greetings and replies vary across four local time periods and same-tab reloads, remain stable during unchanged task polls, and use original fan-inspired lines without saving dialogue or mood. Only non-sensitive random variant numbers remain in tab session storage. No free-text draft or automatic Dot conversation transmission. |
| Chat and call | Configure the private Dot URL locally; chat opens validated HTTPS destination. iOS/iPadOS call uses the Shortcut named `Call 傲嬌碎嘴魚`. |
| Spotify | A quick double tap on the portrait opens the original playlist in the installed Spotify app; single tap retains the original companion response. No separate Spotify icon, embedded player or automatic playback; Spotify manages its own sign-in.|
| Mini and PWA | Compact portrait/focus view, system reduced-motion preference, static-only cache and install instructions. |

GitHub Pages → authenticated HTTPS requests → Cloudflare Worker → Notion. The frontend includes no Notion integration token. Never put credentials or personal Notion page IDs in the public repository.

## Security and privacy boundary

- This is a personal companion for its owner. Private Notion and Dot links are not published in the public repository; architecture diagrams are kept out of the public README.
- The Worker authenticates private requests before contacting Notion, checks the configured browser origin, uses managed request rate limiting, bounds task-write request size, and returns no-store responses. Invalid or over-limit requests cannot reach the private integration. Managed rate limits are approximate and defense in depth; they do not replace a strong unique Companion Key.
- Notion operations use designated pages and databases, not arbitrary caller-selected workspace IDs. Underlying Notion sharing and integration permissions remain a separate owner-controlled access boundary; keep the workspace private and grant integration access only to the pages necessary for the companion.
- Lock removes private task/calendar content and session authentication from the view. A private link is not an account credential. No authentication bypass, public endpoint that exposes private data or embedded private access token.

## Privacy and limitations

- Companion Key is retained only in sessionStorage after successful task authentication. Same-origin JavaScript can still read it; this is not a hardened session architecture. Lock clears it for the current tab; it does not revoke the server secret.
- The local scrapbook stores style, opt-out, cumulative days, last date and badge flags. Shared scrapbook is read only after unlock; opting out stops shared reads/writes and clears its in-memory view. Cloud reset is explicit and separate from local reset. Cloud reset does not erase journal data. Shared book concurrency relies on the existing Worker and Notion storage; a true atomic multi-device write guarantee needs backend work.
- Journal stores dates, numeric task counts and duration, plus random record IDs; never task titles, moods or dialogue. The separate journal sync toggle stops cloud reads/writes and removes remote rows from view, not existing Notion records. Manage retention/deletion in Notion. Local journal continues to record.
- Notion task IDs and checked state are compared in page memory; initial reads and repeated unchanged refreshes are not completion events.
- Notion task subsections: nested or adjacent bullet details are shown under their own task in the weekly-goal or weekday card, without adding checkboxes or counting them as duplicate tasks.
- Calendar artwork is managed per category in the private Notion card inventory. Each assigned category should have a distinct four-star artwork; the calendar uses the event's existing icon, and Notion covers are maintained separately. New assignments and artwork corrections appear in a fresh calendar snapshot after unlock. This is a content-management rule, not an automatic guarantee against visual duplicates; unverified assignments remain pending.
- Recovery is page-only. Private mood choices can be explicitly saved after unlock, with at most one current record per Singapore calendar day; a later save updates today's record in place and excludes same-day duplicates. The authenticated client can restore today's saved choice; lock clears the display, and other dates are untouched. No automatic logging, task names, inferred moods, dialogue, or credentials are recorded. Saved entries can be managed in the private Notion database. Stress guidance is hidden by default and appears only after an explicit save confirms a repeated-stress pattern across distinct recent dates. The authenticated service returns a boolean indicator, not mood history. A single selection, missing records or an unavailable history does not trigger a notice. No external guidance button. Guidance is supportive, not diagnostic. The companion is not a mental-health diagnostic tool.
- Static PWA caches do not contain backend responses or credentials. No claim of direct ChatGPT memory API integration; ChatGPT manages its own conversation history.

## Regression tests

```sh
node --test tests/phase3.vm.test.cjs tests/sw.test.cjs
npm install --no-save --no-package-lock playwright
npx playwright install chromium
node tests/phase3.test.cjs
```

The simulated and browser suites use mocked Worker responses and fake credentials, never a live Notion workspace. Browser suite can use `CHROMIUM_PATH`. CI runs both suites on pushes and pull requests. Live integration, Safari/device tests and deployment verification are separate acceptance steps.

## Security hardening and verification (Version 1.0)

This section records controls present in the repository and the automated checks used to protect them. It is an implementation and regression-testing record, **not a claim of independent penetration testing or a formal security certification**.

### Security controls implemented

| Control area | Implementation | Security purpose / boundary |
|---|---|---|
| API authentication | Private Worker routes use the Companion Key as a Bearer credential. The frontend keeps the key in tab-scoped `sessionStorage` only after authentication; task/calendar and private-link data are fetched after unlock. | Prevents unauthenticated access through the intended application flow. A shared bearer key is not individual user identity, MFA or a hardened device-bound session. |
| Server-side request validation | The Worker is the API boundary for Notion operations. Its configured browser-origin checks, route-specific validation, bounded task-write payloads and managed rate limiting provide defence in depth. | Reduces cross-origin misuse, malformed writes and request abuse. Origin checks are not authentication and non-browser clients can forge an Origin header. Rate limits are approximate and do not replace strong credentials. |
| Restricted Notion access | Application routes target designated Notion resources and approved operations rather than accepting arbitrary caller-selected workspace/page IDs. The Notion integration token remains server-side in the Worker environment. | Limits the application surface and avoids publishing the integration credential in frontend code. The integration's actual Notion page/database shares and permissions remain an independent access boundary. |
| Request privacy | Private fetches explicitly use `credentials: 'omit'`, `cache: 'no-store'`, `redirect: 'error'` and `referrerPolicy: 'no-referrer'` where applicable; requests that can run for a long time are bounded with `AbortController` timeouts. | Avoids ambient browser credentials, referrer leakage, redirect-based credential forwarding and reuse of cached private API responses. |
| Lock and revocation behaviour | Lock clears the in-memory private views, private links, active key in the current tab and pending private requests. Authentication failures (401/403) return the interface to the locked state. Generation checks prevent stale asynchronous responses from repainting a later session. | Reduces exposure after lock or rejected authentication. A client-side lock is not server-side credential revocation; an offline tab/device cannot receive immediate revocation. |
| Private link handling | Notion and Dot destinations are loaded only after authenticated unlock, validated against allowed HTTPS destinations/paths, kept out of public source and removed from the page on lock. Legacy local-storage values and URL-fragment links are purged. | Keeps personal navigation links out of the public repository and unauthenticated page state. A private link is not an authentication factor. |
| Content Security Policy | The page defines a restrictive CSP, including a deny-by-default policy and explicit script, style, image and connection allowances; inline event handlers are not used as the application event model. | Reduces the browser's permitted execution and resource-loading surface. CSP is defence in depth, not a substitute for safe DOM handling or server authorisation. |
| PWA cache isolation | The service worker caches an explicit allow-list of public shell assets only. It bypasses API hosts, requests carrying an Authorization header, non-GET requests, arbitrary query strings and non-allow-listed paths. Static shell retrieval is network-first with an offline fallback; obsolete caches owned by this app are removed on activation. | Prevents the PWA cache from becoming a store for Notion API responses, bearer-key requests or private application data. |
| Consent and data minimisation | Mood logging is a separate opt-in permission; local/temporary mood choices are possible without cloud saving. Revision checks protect against stale writes restoring deleted/withdrawn data. Journal records exclude task titles, dialogue and mood text. Local and shared scrapbook data remain separate. | Keeps optional personal records separate from ordinary task/focus/scrapbook operations and limits stored content. Cloud deletion moves selected records to Notion trash; this is not a guarantee of permanent provider-side erasure. |
| Shared memory governance | The Companion Memory page is the intended explicitly authorised source for durable preferences, goals, milestones and selected scrapbook memories. The present shared scrapbook endpoint is not the full structured Companion Memory schema, and automatic ChatGPT Dot memory synchronisation is not implemented. | Prevents the README from implying access to ChatGPT internal memory or private conversation history that the app does not have. |

### Security regression testing

Automated tests are maintained in the repository:

| Test suite | Coverage evidenced by test code |
|---|---|
| `tests/phase3.vm.test.cjs` | Deterministic VM tests with mocked Worker responses for authenticated task flows, session persistence, lock/401/403 clearing, failed-sync recovery, task update deduplication, local data minimisation, date rollover, mood consent/revision handling and private-state clearing. |
| `tests/phase3.test.cjs` | Playwright Chromium browser tests using a mocked Worker and synthetic credentials. Covers unlock/lock behaviour, private links hidden before authentication and cleared after lock, task-sync error handling, mood/privacy UI, viewport layouts and other application regressions. |
| `tests/sw.test.cjs` | Service-worker tests verify public-shell-only cache installation, deletion of obsolete app caches, bypass of Worker/API and Authorization-bearing requests, rejection of mutations/arbitrary query data, and network-first/offline cache behaviour. |
| GitHub Actions | `.github/workflows/regression.yml` runs on pushes and pull requests. It uses Node.js 22, executes the VM and service-worker suites, installs Playwright 1.57.0 and Chromium, then runs the browser suite. Workflow permissions are restricted to `contents: read`. |

**Test isolation:** the VM and browser suites use mocked Worker responses and fake credentials. They do not call the live Notion workspace or prove the deployed Cloudflare Worker configuration is secure.

### Latest verified CI result

- Workflow: **Companion regression**
- Run: **#75**
- Commit: `358fbea3ccc91da508766d09b54421b4dbd8fd45`
- Trigger: push to `main`
- Recorded result: **success** (28 December 2026, 14:24 UTC)
- GitHub Actions: https://github.com/loyukling/rafayel-pocket-companion/actions/runs/52314466923

A successful CI run means the configured automated suites passed for that commit. It does not mean that live API authorisation, Cloudflare configuration, Notion permissions, real-device behaviour or external attack resistance have been independently verified.

### Verification still required / security backlog

The following must remain explicit acceptance work rather than being described as completed:

1. **Live Worker authorisation review:** verify every route and HTTP method against the deployed Worker; test missing, invalid, expired/rotated and over-limit keys; confirm no route permits arbitrary Notion resource selection.
2. **Secret lifecycle:** validate Companion Key entropy, secure storage, rotation, revocation and recovery. The current tab-scoped key handling is not a device identity system; same-origin JavaScript can read it while the page is unlocked.
3. **Origin and abuse controls:** verify production allow-lists, CORS behaviour, rate-limit thresholds and failure modes from outside the browser. Origin/CORS controls must not be treated as authentication.
4. **Notion least privilege:** inspect the live integration's page/database grants and confirm that only the explicitly approved Companion Memory and operational resources are shared.
5. **Privacy lifecycle:** exercise consent withdrawal, revision conflicts, deletion, Notion trash/retention and multi-device revalidation against the live service. Offline devices cannot receive immediate lock or revocation signals.
6. **Deployment and device checks:** verify the live Cloudflare Worker and GitHub Pages deployment, production CSP response/document policy, and Safari on iPhone/iPad in addition to the mocked Chromium suite.
7. **Independent security assessment:** conduct a threat-model review and targeted security testing (including authentication/authorisation boundaries, input validation, XSS/CSP, rate limiting and information disclosure) before making any penetration-test or certification claim.

**Release boundary:** preserve the current production configuration while Version 1.0 architecture is stabilised. Security changes that affect authentication, Worker routing, Notion permissions or data flows should be reviewed and tested before deployment.

---

## Disclaimer

Unofficial personal fan project inspired by Rafayel from Love and Deepspace; not affiliated with or endorsed by the original creators.


### Privacy hardening (Version 1.0)

Private API requests omit browser credentials and referrer information, explicitly reject redirects, and bypass caching. Private responses use no-store protections. The public API address is not a credential; access is verified server-side. Sensitive details and credentials are not included in this repository.

### Selective mood privacy (Version 1.0)

The saved-mood permission is distinct from scrapbook memory. It defaults to off; a user may still choose a temporary local mood. The server rejects reads and writes that lack consent, and revision checks prevent delayed clients from restoring deleted records. Deletion is an explicit action scoped to the selected day and removes records from the active Notion view by moving them to trash, not permanent provider-side erasure. Normal task, focus and scrapbook functions do not require this permission. When a privacy check times out or task sync fails, previously restored mood context and stress guidance are cleared; a deliberate local-only mood and ordinary companionship remain available. Other devices clear previously loaded context on revalidation or loss of confirmed access; an offline device cannot receive immediate revocation. External Notion readers have their own permissions.
