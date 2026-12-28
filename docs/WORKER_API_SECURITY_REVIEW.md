# Worker API Security Review — v1.0

**Assessment basis:** read-only inspection of the currently deployed Cloudflare Worker bundle on 29 December 2026. This is a source review, not a penetration test. No secret values or Notion page contents were retrieved.

## Public entry point

- GET / returns a minimal public health status.
- OPTIONS is handled centrally for CORS preflight.
- All other recognised routes are private and pass through the shared rate-limit and Companion Key authentication gate before handler dispatch.
- Unknown paths return 404.
- The outer Worker response wrapper adds private/no-store cache directives, no-referrer, nosniff, noindex, frame denial and a restrictive response CSP.

## Route and method matrix

| Route | Accepted application methods | Authentication | Data operation |
|---|---|---|---|
| / | GET | Public health check | None |
| /tasks | GET, POST, PATCH | Shared Worker gate | Read tasks; create task; update checkbox |
| /personal-links | GET, PATCH | Shared Worker gate + handler check | Read/update private links |
| /calendar-month | GET | Shared Worker gate + handler check | Read calendar range |
| /focus-calendar | POST | Shared Worker gate + handler check | Create/find focus calendar data |
| /calendar-today | GET | Shared Worker gate + handler check | Read today's calendar |
| /memory | GET, PATCH | Shared Worker gate + handler check | Read preferences/scrapbook; update visit/badge state or reset |
| /journal | GET, PATCH | Shared Worker gate + handler check | Read/update journal |
| /mood-log | GET, POST | Shared Worker gate | Read today's mood status; save today's mood |
| /__internal_mood_trend | Not a public router path | Internal Durable Object request only | Background privacy/notice workflow |

The CORS preflight header advertises GET, POST, PATCH, DELETE, OPTIONS globally. Actual route handlers enforce narrower method allowlists. This is not by itself an authorization bypass, but the global advertised method list is broader than the application contract and should be made route-specific in a reviewed backend release.

## Verified controls in the deployed bundle

- Unknown paths are rejected before handler dispatch.
- Private paths share a rate-limit check before Companion Key verification; missing or failing limiter configuration fails closed with 503.
- Companion Key comparison hashes both values and compares fixed-length digests using a timing-safe primitive when available, with a constant-time-style XOR fallback.
- Bearer header length is bounded.
- Request bodies for task, memory, journal, personal-link and mood operations have bounded-size handling and JSON/content-type checks.
- Notion requests use a fixed Notion API origin, redirect error, server-side token injection and sanitised client-facing errors.
- Task updates verify that the task belongs to the authorised Notion page before writing.
- Memory and journal handlers validate strict object keys and data shapes.
- Calendar handlers are read-only except the explicit focus-calendar creation route.
- Mood writes validate enumerated values, serialise same-isolate writes, verify the saved record and handle same-day duplicates.
- The Durable Object policy workflow stores policy/notice state rather than raw mood, task text, keys or Notion response bodies.
- The public Worker router does not expose the internal mood-trend path.

## Security findings and next actions

| ID | Finding | Priority | Required action |
|---|---|---:|---|
| W-01 | The deployed Worker source is not version-controlled in the application repository; exact source-to-deployment parity is not yet reproducible. | Critical | Establish a private backend source repository or another access-controlled source-of-truth. Verify a cryptographic digest against the deployed bundle before changing backend code. |
| W-02 | A shared long-lived Companion Key is the authentication credential; no per-device session, expiry or server-side revocation was established by this review. | Critical | Design short-lived server-side sessions with device/session identifiers, expiry, rotation, revocation and replay controls. Test in a staging Worker first. |
| W-03 | The rate-limit binding is configured, but production abuse resistance, keying behaviour, quotas and failure modes have not been load-tested. | High | Add deterministic tests for limiter allow/deny/error paths and controlled staging abuse tests. Do not load-test production. |
| W-04 | Global CORS preflight advertises methods broader than the actual per-route method allowlists. | Medium | Derive Access-Control-Allow-Methods from the route/method contract and test preflight for every route. |
| W-05 | Notion integration access and page audiences were not independently proven by this Worker source review. | Critical | Verify the integration is granted only the minimum required parent/pages/data sources and that all private pages have the intended audience. |
| W-06 | Logs and traces are disabled. This reduces accidental data exposure but limits detection and incident investigation. | Medium | Design privacy-safe telemetry with a strict field allowlist and no Authorization headers, request bodies, Notion content, private URLs or identifiers. |
| W-07 | The shared key is stored in per-tab sessionStorage; a copied credential is not revoked by the UI Lock action. | High | Treat Lock as local UI clearing only until server-side revocation is implemented. Do not claim remote logout. |

## Release gates for backend hardening

1. Export and preserve the current deployed bundle as a restricted, immutable baseline; do not commit it to a public repository.
2. Create an access-controlled backend source-of-truth and record the deployed bundle digest.
3. Build a test harness around injected Notion fetchers and Durable Object storage; never use production Notion credentials in CI.
4. Cover every route/method pair, unauthenticated requests, invalid origin, unexpected query keys, malformed/oversized bodies, limiter errors, Notion failures, stale revisions, duplicate writes and sanitised errors.
5. Verify Notion integration grants and page sharing before changing the authorization model.
6. Stage session/revocation changes with rollback and compatibility testing across existing browser clients.
7. Deploy only after review, staging acceptance, backup verification and explicit production change approval.

## Scope limitations

This review did not execute live write requests, attempt credential guessing, run load tests, inspect secret values, read Notion content, or change Cloudflare/Notion/GitHub production settings. A successful static CI run does not establish that these controls are effective against all attack classes.
