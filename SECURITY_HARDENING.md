# Security Hardening — v1.0

## Scope and change control

This document records the first automated hardening baseline for the public GitHub Pages client and the separately deployed Cloudflare Worker. It is an evidence log, not a certification or penetration-test report.

Production Cloudflare Worker, secrets, bindings, routes, Notion integration grants, Notion schemas and private page-sharing settings remain unchanged unless a separately reviewed production change is explicitly approved.

## Verified deployment observations (read-only, 29 December 2026)

- Worker: `rafayel-notion-api`; `workers.dev` enabled.
- Active deployment: one version receives 100% traffic at the time of inspection.
- Secret bindings exist for `COMPANION_KEY` and `NOTION_TOKEN`; secret values were not read.
- Non-secret bindings observed: `ALLOWED_ORIGIN`, `NOTION_PAGE_ID`, `COMPANION_MEMORY_PAGE_ID`, `MOOD_DATA_SOURCE_ID`.
- `AUTH_RATE_LIMIT` binding is configured at 90 requests per 60 seconds. This is an observed binding configuration, not proof of effective abuse resistance under all traffic patterns.
- `MOOD_PRIVACY` is a Durable Object namespace binding.
- Worker logs and traces are disabled.
- Worker source currently deployed is not maintained as a source file in this repository. This creates a source-of-truth and reproducibility gap: backend changes cannot yet receive the same repository review and CI coverage as the browser application.

## Existing client-side controls observed

- CSP is deny-by-default, restricts `connect-src` to the same origin and the companion Worker, and disables object, frame, form and base URL capabilities.
- Referrer meta policy is `no-referrer`.
- Authenticated browser requests use `cache: no-store`, `credentials: omit`, `redirect: error` and `referrerPolicy: no-referrer` in the audited request paths.
- Companion Key is held in per-tab `sessionStorage`, not `localStorage`.
- Service Worker caches an allow-listed public shell and bypasses cross-origin, Authorization-bearing and non-GET requests.
- Lock clears the current tab's key and private UI state. It does not revoke a copied key or invalidate another tab/device's bearer credential.

## Phase 1 findings

| ID | Finding | Priority | Status |
|---|---|---:|---|
| H-01 | Backend Worker source is not versioned in this repository; review and CI cannot prove deployed/source parity. | High | Open |
| H-02 | Long-lived shared Bearer Key is used; server-side session expiry and revocation are not established. | High | Open |
| H-03 | Notion page audience and integration grants require direct verification in Notion Share settings. | High | Open |
| H-04 | GitHub branch protection could not be verified with the available API permissions. | Medium | Open |
| H-05 | Worker logs/traces are disabled; operational detection and privacy-safe audit telemetry need a deliberate design. | Medium | Open |
| H-06 | Rate-limit binding is configured to 90/60s; production threshold and false-positive impact need controlled validation. | Medium | Open |
| H-07 | Browser security invariants need continuous regression coverage. | Medium | In this PR |

## Automated baseline

`tests/security-baseline.test.cjs` checks the client-side security invariants listed above. It is intentionally static and deterministic; it does not call the live Worker, Notion, Cloudflare or use real credentials.

## Next steps

1. Establish a reviewed, secret-free Worker source repository/file and verify deployed bundle parity before backend edits.
2. Add a Worker test harness covering every route and allowed method, unauthenticated requests, malformed input, origin handling, rate-limit failure, and Notion error sanitisation.
3. Design short-lived server-side sessions with expiry, rotation, revocation and replay resistance; preserve a tested rollback path.
4. Verify Notion page audiences and integration access manually or through supported workspace permission metadata.
5. Validate GitHub main branch protection and required status checks.
6. Define privacy-safe observability with explicit field allow-listing; never log authorization headers, request bodies, Notion content or private links.
7. Run controlled abuse, deletion, consent withdrawal, retention and multi-device lock/session tests in an isolated environment.
8. Complete iOS/iPadOS Safari acceptance and backup/rollback rehearsal before production release.

## Acceptance rule

A check is marked complete only when its evidence is recorded. Static tests and successful CI runs do not prove production security, and no production deployment is authorised by this document.
