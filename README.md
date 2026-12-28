# 🐚 Rafayel Pocket Companion

**Version 1.0** · 傲嬌碎嘴魚・口袋陪伴

A personal ocean-blue companion and productivity PWA featuring an interactive visual pet, Traditional Chinese contextual dialogue, authenticated Notion integration, focus and rest timers, a private scrapbook, annual activity journal, and optional privacy-controlled mood records.

[**Open Rafayel Pocket Companion**](https://loyukling.github.io/rafayel-pocket-companion/)

---

## Version 1.0 at a glance

Rafayel Pocket Companion brings everyday companionship and personal organisation into one responsive web application. The frontend is hosted on GitHub Pages. Private application operations are mediated by a Cloudflare Worker and the connected Notion workspace.

| Area | Version 1.0 capability |
|---|---|
| Interactive companion | Animated portrait, ocean-themed visual states, tap interactions, time-aware greetings, original Traditional Chinese dialogue and contextual supportive responses. |
| Virtual pet | Floating/glow/tap effects, companion mood presentation, mini mode, reduced-motion support and installable PWA experience. |
| Notion tasks | Authenticated task retrieval, completion updates and task creation in the selected weekday group; grouped weekly goals, task subsections and progress display. |
| Wish Pool calendar | Authenticated read-only calendar snapshot covering the current month and following twelve months, with Notion event names and existing artwork/icons. |
| Focus timer | Work, study and rest modes; 25-minute focus and 5-minute rest defaults; pause/resume and daily completion counters. |
| Annual journal | Local daily numeric activity records, optional Notion journal synchronisation, monthly navigation and annual work/study/rest time distribution. |
| Scrapbook | Separate local scrapbook and authenticated shared scrapbook counters, visit dates and badge milestones. |
| Mood privacy | Temporary local check-ins and a separate explicit permission for saving a daily mood record to Notion. |
| Personal links | Authenticated retrieval of configured private Notion and Dot destinations; validated HTTPS navigation and lock-time clearing. |
| Convenience | iOS/iPadOS Shortcut call hand-off. |
| Spotify integration | Double-tap Rafayel's portrait to open the configured Spotify playlist using the Spotify app's native URI. A single tap keeps its existing companion interaction; Spotify playback is not embedded in the PWA. |
| PWA | Responsive desktop/tablet/mobile layout, install support, static-shell caching and offline shell fallback. |

## 1. What Version 1.0 can do

### 1.1 Interactive companion and visual pet

- Presents Rafayel through an ocean-themed portrait and companion interface.
- Provides original Traditional Chinese dialogue, with time-aware greetings and contextual responses.
- Changes the visual mood to reflect interactions such as idle, focus, rest, comfort, celebration and recovery.
- Supports portrait interaction, animated feedback and a compact mini-companion view.
- Respects the device's reduced-motion preference.
- Uses locally available authored responses as a deterministic fallback when optional on-device dialogue classification is unavailable.
- Does not require an external generative-AI API for ordinary companion dialogue.

### 1.2 Notion task management

After successful authentication, the companion can retrieve and display the connected Notion task groups.

- Displays weekly goals separately from weekday task groups.
- Organises weekday tasks from Monday to Sunday in a responsive layout.
- Displays nested or adjacent task details beneath their parent task without treating those details as additional checkboxes.
- Preserves task labels and checked-state presentation.
- Updates task completion through authenticated requests.
- Creates a native Notion checkbox in the selected weekday callout after an explicit user action.
- Reuses an identical same-day task where applicable to reduce accidental duplicates.
- Refreshes live task data periodically while the page is visible.
- Displays task progress and synchronisation status.
- Clears private task content and session authentication from the current page when locked or when authentication is rejected.

### 1.3 Wish Pool calendar

- Loads a private calendar snapshot after successful authentication.
- Retrieves the current month and the following twelve months as one initial calendar window.
- Displays event names and their existing Notion icons/artwork.
- Provides responsive month navigation and calendar details.
- Uses the existing native Working, Studying and Resting Notion templates when a user explicitly starts the corresponding focus activity.
- Reuses an existing same-day focus card where applicable.
- Adds a confirmed focus card to the current in-memory calendar snapshot without requiring a complete calendar refresh.
- Keeps the snapshot fixed for the current unlock rather than continuously refreshing the private calendar.
- Clears the private calendar view on lock or rejected authentication.

The calendar is a snapshot, not a live subscription to every external Notion calendar edit.

### 1.4 Focus and rest

- Provides Working, Studying and Resting modes.
- Uses 25-minute focus and 5-minute rest defaults.
- Supports starting, pausing and resuming a countdown.
- Tracks focus and rest completion separately.
- Resets daily completion counters at local midnight without clearing the annual journal.
- Keeps active timer execution independent of Notion availability.
- Records actual elapsed work, study and rest time in the journal.

An active countdown is not guaranteed to survive a full browser reload.

### 1.5 Annual journal and activity statistics

- Maintains daily numeric journal records in the browser.
- Shows monthly activity and annual work, study and rest distributions.
- Supports month navigation and an annual summary.
- Can optionally synchronise numeric journal records with the authenticated Notion service.
- Provides a separate journal synchronisation toggle.
- Keeps task titles, companion dialogue and mood text out of journal records.
- Uses random record identifiers rather than task names as journal identifiers.

Concurrent activity on multiple devices can overlap in aggregated time; the statistics are personal activity records, not an authoritative timesheet.

### 1.6 Scrapbook and milestones

- Maintains a local scrapbook independently from the shared scrapbook.
- Supports authenticated access to the existing shared scrapbook endpoint.
- Tracks cumulative companion days, last recorded date and badge flags.
- Uses a server-side epoch for shared scrapbook update consistency.
- Provides original milestone messages associated with cumulative visits.
- Keeps the local and shared scrapbook states separate; local history is not silently uploaded or merged.
- Provides distinct local and shared clearing actions.

The current `/memory` endpoint supports the existing shared scrapbook counters. It is not yet a complete structured CRUD implementation of the long-term Companion Memory architecture.

### 1.7 Mood and recovery privacy

Mood functionality is separate from task management and ordinary companion interactions.

- Allows temporary, page-only mood choices and recovery interactions.
- Provides a separate, explicit permission for cloud-saved mood records.
- Keeps saved-mood permission distinct from scrapbook memory.
- Supports a daily mood record associated with the Singapore calendar date.
- Allows an explicitly authorised update or deletion of the selected day's record.
- Uses revision checks to reject stale updates that could restore withdrawn or deleted data.
- Exposes only the information needed for the companion's limited repeated-stress indicator, rather than returning a complete mood history for that purpose.
- Keeps recovery mode page-only.
- Keeps ordinary companionship available when optional mood synchronisation is unavailable.

Mood records are user-selected records, not clinical assessments. The companion does not diagnose mental-health conditions.

### 1.8 Private links and convenience

- Retrieves configured private Notion and Dot destinations only after authenticated unlock.
- Validates allowed HTTPS destinations before navigation.
- Requires an explicit authenticated save for link changes.
- Provides a chat navigation hand-off to a locally configured Dot destination.
- Provides an iOS/iPadOS Shortcut hand-off for calling the companion.
- Opens the configured Spotify playlist through a portrait double-tap gesture.
- Does not claim to read ChatGPT private conversations or automatically synchronise ChatGPT memory.

### 1.9 Progressive Web App

- Can be installed where supported by the browser.
- Supports desktop and smaller-screen layouts.
- Provides a compact mini-companion mode.
- Respects reduced-motion settings.
- Uses a service worker for an explicit allow-list of public static shell resources.
- Uses network-first retrieval with a static-shell offline fallback.
- Does not intentionally cache private Worker API responses or authentication-bearing requests.

---

## 2. Architecture and data boundaries

**Public application:** GitHub Pages serves the frontend and public static assets.

**Private application operations:** the Cloudflare Worker is the server-side API boundary between the browser and Notion.

**Authoritative operational records:** selected Notion pages and databases provide the task, calendar, scrapbook and optional journal/mood records used by the application.

The browser is not a trusted storage boundary. Anything delivered to the browser should be treated as inspectable by the user and any script executing in that browser.

### Companion Memory

The long-term design establishes **🐟 Companion Memory** as the explicitly authorised shared source of durable companion continuity:

- Preferences
- Goals
- Milestones
- Selected scrapbook memories

The design deliberately excludes indiscriminate storage of every conversation or everyday interaction.

**Current implementation boundary:**

- The shared scrapbook counter endpoint exists.
- The application has authenticated private-link and selected-memory features.
- The complete structured Companion Memory schema and field-level operations are not yet implemented.
- Automatic ChatGPT Dot ↔ Notion ↔ Pocket Companion memory synchronisation is not implemented.
- The Dot destination is a navigation hand-off, not an integration with ChatGPT's internal memory or private conversation history.

Do not interpret the Companion Memory target architecture as a claim that all of these future capabilities are already live.

---

## 3. Security hardening implemented in Version 1.0

This section records repository-level implementation and the deployed Worker architecture that were inspected. It does not represent an independent penetration test, a formal security certification or proof that every production security boundary has passed end-to-end testing.

### 3.1 Authentication and API access

- Private application routes require a server-validated Companion Key supplied as a Bearer credential.
- The frontend retains the key in tab-scoped `sessionStorage` after successful authentication.
- Private Notion data is retrieved after unlock rather than embedded in the public page.
- The Worker is the intended server-side boundary for Notion access.
- The application does not treat knowledge of the public Worker URL as authorisation.
- The frontend does not contain the Notion integration token.

**Important limitation:** the current Companion Key design is not a full account identity system, MFA, or device-bound session architecture. Same-origin JavaScript can access the key while the page is unlocked.

### 3.2 Server-side validation and abuse controls

- Origin checks are applied as a browser-request defence-in-depth measure.
- API operations use route-specific validation.
- Task writes have bounded request handling.
- Managed Cloudflare rate limiting is configured for the authentication path.
- Private responses use no-store handling.
- Invalid authentication is rejected before the application should access protected Notion data.

Origin checks and CORS are not authentication. Non-browser clients can forge an Origin header. Rate limits are approximate abuse controls and do not replace a strong unique credential.

### 3.3 Restricted Notion integration

- Notion access is performed server-side.
- Application operations target configured resources and approved route behaviour rather than trusting arbitrary caller-selected workspace or page identifiers.
- The Notion integration token is maintained as a Worker-side secret binding.
- The public frontend is not intended to expose the Notion integration credential.

The Companion Memory page's General access audience was confirmed by the owner as **Only people invited**. This is page-level confirmation only: the Rafayel Pocket Companion integration's exact page grants, inherited access scope and other private operational page audiences still require verification.

### 3.4 Private request transport

Private requests use explicit browser request controls where applicable:

- `credentials: 'omit'`
- `cache: 'no-store'`
- `redirect: 'error'`
- `referrerPolicy: 'no-referrer'`
- `AbortController` request timeouts

These reduce ambient credential use, referrer leakage, redirect-based credential forwarding and reuse of cached private API responses.

### 3.5 Lock and private-state clearing

- Lock clears the current tab's authentication key.
- Private task and calendar content is removed from the page.
- Private links and their in-page cache are cleared.
- Pending private requests are aborted or prevented from repainting a later session.
- Rejected authentication (401/403) returns the application to its locked state.
- Generation/session checks help prevent stale asynchronous results from repopulating a locked or newer session.

Client-side lock is not server-side Companion Key revocation. An offline tab or device cannot receive an immediate remote revocation signal.

### 3.6 Private link handling

- Personal Notion and Dot links are not hard-coded into the public repository.
- Private link values are fetched after authenticated unlock.
- Destinations are validated before use.
- Private links are removed from the rendered page on lock.
- Legacy local-storage and URL-fragment link values are discarded rather than used as trusted destinations.

A private URL is not an authentication factor.

### 3.7 Content Security Policy and browser execution

- The application defines a restrictive Content Security Policy.
- Script and network destinations are explicitly constrained.
- Inline event handlers are not used as the application's event model.
- DOM rendering uses controlled text insertion for untrusted task and event labels where implemented.

CSP is defence in depth; it does not replace server-side authorisation, safe DOM handling or input validation.

### 3.8 PWA cache isolation

The service worker:

- Caches an explicit allow-list of public application shell assets.
- Bypasses the Cloudflare Worker/API origin.
- Bypasses requests containing an Authorization header.
- Bypasses non-GET requests.
- Rejects arbitrary query strings and non-allow-listed paths from its cache handling.
- Uses network-first retrieval and an offline fallback for approved shell assets.
- Removes older caches owned by this application during activation.
- Does not intentionally cache private API responses or user credentials.

### 3.9 Consent, minimisation and deletion boundaries

- Mood saving is a distinct opt-in permission.
- A temporary local mood does not require cloud saving.
- Revision checks prevent stale clients from silently restoring withdrawn records.
- Journal records contain numeric activity values and dates, not task names, dialogue or mood text.
- Local scrapbook and shared scrapbook data remain separate.
- Journal sync can be disabled independently of task synchronisation.
- Mood deletion removes the selected record from the active Notion view by moving it to Notion trash; it is not a guarantee of permanent provider-side erasure.
- Lock clears loaded private mood context from the current page.

### 3.10 Deployed Cloudflare observations

A read-only Cloudflare architecture inspection on 28 December 2026 confirmed the named production Worker `rafayel-notion-api` was deployed and serving 100% of traffic on one reported version. The inspected configuration included a Durable Object used for mood privacy and a managed rate-limit binding.

The inspection reported Worker logs and traces disabled. The `workers.dev` hostname was enabled. This is a configuration observation, not proof that every possible route or alternate hostname has been penetration-tested.

No production Worker, secret, binding, route, domain or Notion permission was changed during this README update.

---

## 4. Security regression testing

Automated regression checks are maintained in the repository.

| Test asset | Scope |
|---|---|
| `tests/phase3.vm.test.cjs` | Deterministic tests with mocked Worker responses for task authentication, lock and authentication failure, synchronisation recovery, local data minimisation, mood consent/revision handling and private-state clearing. |
| `tests/phase3.test.cjs` | Playwright Chromium tests using mocked Worker responses and synthetic credentials. Exercises unlock/lock, private content visibility, mood/privacy UI, task handling and browser interface regressions. |
| `tests/sw.test.cjs` | Service-worker tests for public-shell-only caching, API and Authorization bypass, mutation and query rejection, obsolete cache cleanup and offline fallback. |
| `.github/workflows/regression.yml` | GitHub Actions workflow for pushes, pull requests targeting `main`, and manual dispatch. Uses Node.js 22, checks JavaScript syntax, runs VM and service-worker tests, installs pinned Playwright/Chromium, and runs browser regression tests. Uses `contents: read`, a 15-minute job timeout and concurrency cancellation. |

The repository records a successful prior regression run for commit `358fbea3` (28 December 2026). A prior passing run is not evidence that every later commit or the current deployed environment has passed the same checks.

**Test isolation:** the automated browser and VM suites use mocked Worker responses and synthetic credentials. They do not exercise the live Notion workspace or prove the deployed Worker configuration secure.

### GitHub automation and security workflows

The v1.0 repository automation baseline was added in PR #7 and merged as commit `106d5ab7a40695ea7f33a86952a31c2d392cb183`.

| Workflow / configuration | Behaviour |
|---|---|
| `.github/workflows/security.yml` | Runs CodeQL JavaScript analysis and Gitleaks secret scanning on pushes to `main`, pull requests targeting `main`, manual dispatch and a weekly schedule. |
| CodeQL | Uses GitHub's CodeQL JavaScript analysis action and requires `security-events: write` to publish analysis results. |
| Gitleaks | Scans the full Git history in the workflow checkout for potential exposed secrets. The workflow passes the GitHub token to the action; it does not require Notion or Cloudflare credentials. |
| `.github/dependabot.yml` | Checks GitHub Actions dependencies weekly on Monday at 02:00 Singapore time, with up to five open update pull requests. |
| `.github/workflows/release-drafter.yml` | Updates a draft GitHub release after pushes to `main` or manual dispatch. Its token permissions are `contents: write` and `pull-requests: read`. |
| `.github/release-drafter.yml` | Defines release title/tag templates and groups changes into Features, Security, Maintenance, Fixes and Other changes. |

**Post-merge verification:** the workflows triggered by commit `106d5ab7a40695ea7f33a86952a31c2d392cb183` completed successfully: JavaScript syntax checks, VM/service-worker tests, Playwright Chromium browser tests, CodeQL analysis, Gitleaks scanning and draft release-note generation. This records the result for that commit only; subsequent commits require their own checks.

These repository checks are automated safeguards, not a penetration test. A successful Gitleaks run does not prove that no secret was ever exposed outside the scanned repository history, and a successful CodeQL run does not prove the absence of all vulnerabilities.

### Latest v1.0 hardening evidence (29 December 2026)

- The v1.0 security remediation register is maintained at [`docs/V1_SECURITY_REMEDIATION_REGISTER.md`](docs/V1_SECURITY_REMEDIATION_REGISTER.md); update it together with this README for each hardening change.
- PR [#15](https://github.com/loyukling/rafayel-pocket-companion/pull/15) added the evidence-backed remediation register and was squash-merged after checks passed.
- On PR head `f490c7c9d198887a03f320f2ad027c97963649d4`, the latest GitHub Actions checks reported success for CodeQL JavaScript analysis, Gitleaks full-history scanning, JavaScript syntax/regression tests and Playwright browser regression.
- These results apply to that commit and test scope only; they do not establish production Worker security, Notion integration grants, or a penetration-test result.
- The Companion Key design and configuration remain unchanged. No production Worker deployment, binding/secret change, or Notion permission change was performed.

### Reproduce the tests

```bash
node --test tests/phase3.vm.test.cjs tests/sw.test.cjs
npm install --no-save --no-package-lock playwright@1.57.0
npx playwright install --with-deps chromium
node tests/phase3.test.cjs
```

The browser suite can use `CHROMIUM_PATH` to select a local Chromium executable.

---

The active hardening evidence and remediation status are tracked in [`docs/V1_SECURITY_REMEDIATION_REGISTER.md`](docs/V1_SECURITY_REMEDIATION_REGISTER.md). Update this README in the same hardening change whenever verified capabilities, security controls, limitations or test evidence change; keep claims aligned with the register and do not describe open items as completed.

## 5. Known limitations and remaining security work

The following items are intentionally not presented as completed hardening:

1. **Companion Key lifecycle:** independently validate key entropy, rotation, revocation, recovery and safe distribution. Do not share the actual key in issues, documentation or chat.
2. **Hardened session management:** replace long-lived bearer-key handling in browser session storage with a reviewed session design, including expiry, device/session listing and revocation. This was recorded as a later v1.0 hardening milestone, not a completed production feature.
3. **Notion permission review:** Companion Memory General access is owner-confirmed as **Only people invited**. Verify the live integration's exact page/database grants, inherited access scope and the audiences of other private operational pages. The application cannot compensate for an overly broad Notion share setting.
4. **Live route and method review:** test each production route and method for missing/invalid credentials, unauthorised operations, arbitrary resource selection, malformed input and over-limit behaviour.
5. **Rate-limit verification:** verify actual production thresholds, counting behaviour and failure modes using an authorised test plan.
6. **Privacy lifecycle:** exercise consent withdrawal, deletion, retention and cross-device revalidation against the live service.
7. **Deployment security headers:** verify the deployed GitHub Pages response and effective CSP, not only the source HTML policy.
8. **Device acceptance:** perform separate Safari/iPhone/iPad checks. Desktop browser simulations do not establish physical device acceptance.
9. **Git history assurance:** historical secret scanning and repository-history review should be repeated as part of release assurance. A clean current file does not prove that an earlier secret was never committed.
10. **Independent assessment:** a scoped threat-model review and targeted security assessment are still needed before making penetration-test, compliance or certification claims.

### Release assurance statement

Version 1.0 includes meaningful application-layer privacy and security controls, together with automated regression tests. It should be described as **security-hardened in specific areas, with outstanding verification work**, not as fully secure or penetration-tested.

Preserve the existing production configuration while the v1.0 architecture is stabilised. Authentication, Worker routing, Notion permission and data-flow changes must be reviewed, tested and explicitly approved before production deployment.

### Production change-control boundary

The GitHub automation baseline is separate from production application infrastructure. Until a change is explicitly approved:

- Do not modify or redeploy the production Cloudflare Worker, its routes, bindings, secrets, domains or environment settings.
- Do not modify Notion database schemas, integration grants, Companion Memory permissions or private page-sharing settings.
- Keep CI and security workflow changes isolated from production deployment configuration.
- Review findings first, reproduce and validate proposed fixes outside production, and retain a rollback path before any approved deployment.

GitHub Actions' successful checks do not authorise a production change.

---

## 6. Out of scope for Version 1.0

The following are not current Version 1.0 capabilities:

- Automatic ChatGPT Dot memory synchronisation or access to private ChatGPT conversation history.
- A complete structured Companion Memory CRUD system for Preferences, Goals, Milestones and selected Scrapbook entries.
- A hardened multi-user account, MFA or device-bound authentication system.
- A production Login Pilot session broker or device-revocation service.
- Discord integration.
- Optional 3D MMD model replacement or uploaded third-party model assets.
- Automatic background calendar refresh or guaranteed conflict-free concurrent multi-device edits.
- Clinical mood assessment or mental-health diagnosis.

These items must not be presented as current features until implemented and verified in a future release.

---

## 7. Repository contents

| Path | Purpose |
|---|---|
| `index.html` | Main application shell, interface, styles and public page configuration. |
| `phase3.js` | Focus timer, tasks, calendar, journal, private sync and related application behaviour. |
| `phase4.js` | Companion preferences, scrapbook, milestones and contextual companion behaviour. |
| `phase6.js` | Interactive visual pet, mini mode, motion and PWA interaction behaviour. |
| `phase6.css` | Visual pet styling and animation. |
| `sw.js` | Public static-shell service worker. |
| `manifest.webmanifest` | PWA manifest. |
| `icons/` | Public application icons. |
| `tests/` | Automated regression and privacy tests. |
| `.github/workflows/regression.yml` | JavaScript syntax and application regression workflow. |
| `.github/workflows/security.yml` | Scheduled and event-triggered CodeQL and Gitleaks checks. |
| `.github/workflows/release-drafter.yml` | Automated draft release notes. |
| `.github/dependabot.yml` | Weekly GitHub Actions dependency update configuration. |
| `.github/release-drafter.yml` | Release-note categories and templates. |

---

## Disclaimer

Unofficial personal fan project inspired by Rafayel from *Love and Deepspace*. Not affiliated with or endorsed by the original creators.

**Privacy reminder:** this is a public source repository. Never commit Companion Keys, Notion integration tokens, private Notion page identifiers, private Dot URLs, session credentials or other private account information.

### Repository governance finding (29 December 2026)

A read-only GitHub API inspection reported that branch protection was disabled on the default `main` branch at the time checked. This is a confirmed governance gap for the inspected branch. Enabling an appropriate ruleset, requiring pull requests and security/regression checks, and restricting force-push/deletion remain owner-approved actions; no repository settings were changed. Track this in [R-09 of the security remediation register](docs/V1_SECURITY_REMEDIATION_REGISTER.md).
