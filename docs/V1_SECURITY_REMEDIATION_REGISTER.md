# v1.0 Security Remediation Register

**Status:** Active remediation plan  
**Baseline:** Public repository `main` after v1.0 feature-freeze policy merge  
**Assessment date:** 29 December 2026  
**Scope:** GitHub Pages client, GitHub repository/CI, Cloudflare Worker, Notion access boundary and release recovery

This register is an execution tracker, not a security certification. A control is complete only when its evidence is recorded. Static review, CI success and configuration presence do not prove production effectiveness.

## Change-control rules

- Keep v1.0 feature-frozen. Accept only security, defect, data-integrity, compatibility, reliability and release-engineering changes.
- Keep production Worker, bindings, routes, secrets, Notion grants and private page sharing unchanged until a specific change has a reviewed diff, backup, staging evidence, rollback plan and explicit production approval.
- Never put Worker source, production identifiers that grant access, private Notion/Dot URLs, credentials, request bodies or personal records in this public repository.
- Use synthetic data and test-only credentials in CI/staging.
- Do not run load, fuzz, destructive or credential-guessing tests against production.
- Treat browser-delivered code and configuration as public. No frontend value is a secret.

## Latest hardening activity

- PR [#15](https://github.com/loyukling/rafayel-pocket-companion/pull/15) was squash-merged to `main` as `f76ec636b7102a361fac8db1c2e014fca52869f1`.
- The merged PR contains the v1.0 remediation register and the user-confirmed Companion Memory page audience (`Only people invited`); it does not verify the Notion integration's page grants or inherited access.
- Latest PR head checked before merge: `f490c7c9d198887a03f320f2ad027c97963649d4`.
- GitHub Actions on that exact head reported success for CodeQL, Gitleaks full-history scanning, syntax/regression tests and Playwright browser regression.
- The checks are repository-level evidence only. Production Worker, bindings, secrets, Companion Key configuration/value, Notion sharing and production data were not changed.

## Evidence-backed current baseline

| Area | Observed state | Status |
|---|---|---|
| Public repository | GitHub repository is public; frontend and documentation are visible. | Confirmed |
| CI regression | JavaScript syntax, fast tests and Playwright browser regression run in GitHub Actions. | Confirmed |
| CI security | CodeQL JavaScript analysis and Gitleaks full-history scan are configured. | Confirmed |
| Dependency updates | Dependabot weekly GitHub Actions updates are configured. No package manifest was present in the inspected repository tree. | Partial |
| Worker deployment | One active Worker version received 100% traffic at inspection. | Snapshot only |
| Worker secrets | Secret bindings named COMPANION_KEY and NOTION_TOKEN exist; values were not read. | Binding presence only |
| Worker source parity | Deployed Worker source is not maintained as a version-controlled source of truth in this public repository. | Open |
| Worker rate limit | AUTH_RATE_LIMIT binding was observed with a configured 90 requests / 60 seconds. Effective abuse resistance is untested. | Open |
| Notion page audience | User confirmed Companion Memory General access is `Only people invited`. This confirms the page-level audience setting only. | User-confirmed |
| Notion integration scope | Exact integration page-access grants and inherited access scope have not yet been independently verified. | Open |
| Branch protection | Read attempt was denied by GitHub integration permissions. | Unverified |
| Runtime telemetry | Worker logs and traces are disabled. | Confirmed |

## Prioritised remediation register

### R-01 — Protect public repository and history
**Priority:** Critical  
**Status:** Partially implemented; validation remains open

- Keep CodeQL and Gitleaks workflows enabled on pull requests, main pushes and scheduled runs.
- Preserve full Git history in secret scanning.
- Review every Gitleaks finding, including historical findings, and classify it as confirmed secret, test fixture, placeholder or false positive with evidence.
- The 28 December local scan recorded 16 findings across two distinct strings associated with client-side localStorage key names. They were assessed as likely false positives but remained pending validation; do not silently close them.
- If a real credential is confirmed, revoke/rotate it first, investigate exposure, then plan any history rewrite separately.
- Review README, Issues, Actions logs, releases and Git history for private Notion/Dot URLs, tokens, personal records and internal-only operational data.
- Do not publish unredacted scanner output.

**Acceptance evidence:** dated scan version and scope, finding classifications, redacted report, remediation/retest record.

### R-02 — Establish backend source of truth
**Priority:** Critical  
**Status:** Open

- Preserve the current deployed Worker bundle as a restricted immutable backup; do not upload it to the public repository.
- Establish a private/access-controlled backend repository or equivalent restricted source store.
- Record a cryptographic digest for the preserved bundle and verify parity before any code change.
- Separate production and staging Worker names, bindings, Durable Object namespaces, rate-limit resources, Notion credentials and data.
- Use synthetic Notion pages and test-only secrets in staging.
- Add CI for syntax, unit tests, route/method contract, auth gates, validation and error sanitisation.
- Keep deployment credentials out of pull-request workflows from untrusted forks.

**Acceptance evidence:** restricted source location, immutable backup reference, digest comparison, staging environment inventory, successful isolated CI.

### R-03 — Replace long-lived shared-key request model with managed sessions
**Priority:** Critical  
**Status:** Design required; no production changes

- Retain the current Companion Key as the migration bootstrap credential unless a separately approved security incident requires rotation.
- Design server-issued short-lived sessions with server-side expiry, revocation, rotation and per-device/session identity.
- Store only a one-way digest of session tokens server-side.
- Define idle and absolute expiry, logout semantics, session listing, single-device revoke and revoke-all.
- Prevent replay and cross-origin CSRF; prefer secure HttpOnly SameSite cookies where compatible with the PWA architecture, and document CSRF protections.
- Do not place long-lived bearer credentials in URLs, localStorage, logs or browser-visible source.
- Make the existing Lock button's semantics explicit: until server revocation exists, it clears only the current tab's UI/session value and does not revoke copied credentials or other devices.
- Test multi-tab, multi-device, expiry, refresh, replay, logout and rollback compatibility in staging.

**Acceptance evidence:** reviewed threat model, session state machine, test matrix and staging results.

### R-04 — Verify Notion privacy and least privilege
**Priority:** Critical  
**Status:** Page audience confirmed; integration scope remains open

- Companion Memory General access was confirmed by the user as `Only people invited`; record this as page-level evidence.
- Verify every other private operational page has the intended audience, ideally invite-only.
- Verify the Notion integration is connected only to the minimum required pages and data sources.
- Verify the parent page's audience does not unintentionally broaden access to descendants.
- Confirm no public Notion Site or web-published setting exposes private pages.
- Keep Companion Memory limited to explicitly authorised durable, non-sensitive preferences and scrapbook statistics; do not store full conversations or unrelated personal records.
- Confirm Worker page IDs are fixed server-side and the browser cannot select arbitrary Notion page IDs.
- Record evidence without copying private page content or invitee personal details into this public repository.

**Acceptance evidence:** Companion Memory page audience is user-confirmed as `Only people invited`. Still required: integration page-access review and audience checks for other private operational pages, recorded privately.

### R-05 — Worker API contract and authorisation tests
**Priority:** High  
**Status:** Test harness required

Build isolated tests for every route and accepted method, including:
- Unknown paths and unsupported methods.
- Missing, malformed, oversized and invalid Companion Key/session credentials.
- Invalid Origin and preflight method/header combinations.
- Unexpected query parameters, JSON keys and content types.
- Oversized/malformed request bodies and schema violations.
- Task ownership checks and fixed Notion page scope.
- Notion 4xx/5xx, timeout, redirect and malformed response handling.
- Rate limiter allow, deny, missing binding and thrown-error behaviour.
- Duplicate writes, stale revision checks and idempotency where required.
- Sanitised client errors and absence of secrets/private content in responses.

No test may use production credentials or write to production Notion.

**Acceptance evidence:** route/method matrix, automated test results, negative-case coverage and redacted CI logs.

### R-06 — Rate limiting and abuse resistance
**Priority:** High  
**Status:** Configuration observed; effectiveness unverified

- Document the limiter's actual keying model, window semantics, quota, burst behaviour and failure mode.
- Confirm the limiter is applied before expensive Notion work and consistently across every private route.
- Test distributed/parallel requests, invalid credentials, authenticated abuse, limiter outages and legitimate-user false positives in staging.
- Confirm failure is closed without exposing backend details.
- Do not increase limits or alter production rate-limit configuration without staged evidence and approval.

**Acceptance evidence:** isolated test results and documented operational thresholds.

### R-07 — CORS and browser security contract
**Priority:** Medium  
**Status:** Review required

- Align preflight Access-Control-Allow-Methods with each route's actual method allowlist instead of advertising a broader global method set.
- Keep explicit allowed Origin handling; CORS is not authentication.
- Preserve restrictive CSP, no-referrer, nosniff, frame denial and private/no-store responses for private API data.
- Confirm no private API response is cached by the service worker or browser cache.
- Re-test PWA install, offline shell, iOS/iPadOS Safari and authenticated sync after any header or service-worker change.

**Acceptance evidence:** route-specific preflight tests, header assertions and browser regression.

### R-08 — Privacy-safe telemetry and incident response
**Priority:** Medium  
**Status:** Design required

- Decide whether operational telemetry is necessary; disabled logs/traces reduce accidental data exposure but also reduce detection.
- If enabled later, use a strict field allow-list. Never log Authorization, cookies, Companion Key, session tokens, request bodies, Notion content, private URLs or personal identifiers.
- Define retention, access, alerting, export and deletion controls.
- Write a credential exposure response: identify credential class, revoke/rotate, review access, assess data exposure, preserve redacted evidence and notify as appropriate.
- Test recovery without using live personal data.

**Acceptance evidence:** telemetry schema, retention/access policy and incident runbook.

### R-09 — GitHub governance and CI permissions
**Priority:** Medium  
**Status:** Partially verified

- Verify main branch protection or repository rules: pull request review, required checks, stale approval dismissal and force-push/deletion restrictions as appropriate.
- The connected GitHub integration could not read the branch-protection endpoint; this is not evidence that protection is absent or present.
- Keep workflow permissions least-privilege and read-only by default.
- Pin third-party actions to reviewed immutable commit SHAs as a separately tested maintenance change.
- Review CODEOWNERS and secret-scanning/Dependabot alerts availability.
- Ensure release and Pages deployment workflows do not expose privileged tokens to untrusted pull requests.

**Acceptance evidence:** settings screenshot/export or API result, workflow permission review and required-check run.

### R-10 — Backup, restore and release
**Priority:** High  
**Status:** Open

- Preserve frontend release commit, Worker bundle, Worker metadata/bindings inventory and required Notion schema documentation in appropriately restricted locations.
- Never include secret values or private Notion page content in a public backup.
- Rehearse restoring a staging Worker and synthetic Notion dataset.
- Define rollback trigger, operator, expected recovery time and post-rollback validation.
- Complete regression, security, privacy, compatibility and accessibility checks before v1.0 release tagging.
- Keep new features deferred to v2.0; v1.0.x is limited to maintenance and security fixes.

**Acceptance evidence:** restore rehearsal, rollback record, release checklist and known-limitations note.

## Required release gates

- [ ] No unresolved confirmed Critical findings.
- [ ] No unresolved High findings without explicit documented risk acceptance and compensating controls.
- [ ] Public repository and accessible Git history secret scan reviewed and classified.
- [ ] Backend source-of-truth and deployed bundle parity established.
- [ ] Notion audience and integration least privilege verified.
- [ ] Session lifecycle and revocation tests passed in staging.
- [ ] Every API route/method and negative authorisation case tested in isolation.
- [ ] Rate-limit abuse and failure-mode tests passed in staging.
- [ ] CORS and browser cache/service-worker privacy tests passed.
- [ ] Privacy-safe telemetry/incident response decision recorded.
- [ ] GitHub governance and CI permissions verified.
- [ ] Backup restore and rollback rehearsal passed.
- [ ] Final regression, browser and security workflows passed.
- [ ] Release notes and known limitations published.

## Explicitly out of scope for automatic execution

This register does not authorise production Worker deployment, secret rotation, binding changes, Notion permission changes, public repository visibility changes, data deletion, load testing against production or Git history rewriting. Each requires its own reviewed change and explicit approval.

### Latest repository-governance observation (29 December 2026)

- A read-only GitHub API check of the default `main` branch reported `protected: false` and branch protection `enabled: false` at the time of inspection.
- This is direct evidence that GitHub branch protection was not enabled for the inspected default branch at that time. It does not rule out other organisation-level controls or external governance.
- Risk R-09 is therefore updated from partially verified to **Confirmed gap — remediation requires owner approval**.
- Recommended owner action: enable an appropriate GitHub ruleset/branch protection policy requiring pull requests and the relevant regression/security checks, and restrict force-push/deletion. Review the policy in GitHub settings before enabling; no settings were changed by this audit.
