# Rafayel Pocket Companion — v1.0 Release Freeze

**Status:** Feature Freeze  
**Target release:** v1.0.0  
**Policy:** Security, reliability, compatibility, and defect corrections only.

## 1. Purpose

Version 1.0 is the stable, feature-complete baseline of Rafayel Pocket Companion. The purpose of this freeze is to stabilise the existing product, verify its security and reliability, and prevent scope expansion before the next major version.

This document is a change-control policy. It is not a security certification, penetration-test report, or claim that every release gate has passed.

## 2. Feature freeze

No new product features are accepted into v1.0.

The following work remains permitted when justified and reviewed:

- Security vulnerability remediation.
- Defect and data-integrity fixes.
- Reliability, performance, and compatibility corrections.
- Dependency updates required to address security or compatibility risks.
- Accessibility and usability corrections that do not introduce new product capabilities.
- Documentation, test coverage, and release-engineering improvements.

The following work is deferred to v2.0:

- New features, modules, workflows, or integrations.
- New product capabilities or companion behaviours.
- Non-essential UI redesigns or interaction additions.
- Architectural expansions that are not required to remediate a verified v1.0 risk.

## 3. Change-control requirements

Every v1.0 change must:

1. State the defect, security risk, or compatibility issue being addressed.
2. Explain why the change is necessary within the frozen scope.
3. Be implemented on a dedicated branch and submitted through a pull request.
4. Include or update relevant automated tests.
5. Pass the required regression and security checks before merge.
6. Include a rollback or recovery note when the change affects deployment or data handling.
7. Avoid exposing credentials, private links, personal data, or internal infrastructure details in source code, logs, tests, or documentation.

If a check fails, is skipped, or has an unknown result, the change must not be merged as release-ready.

## 4. Security and privacy boundaries

- Production credentials and secret values must never be committed to this repository.
- Private Notion links, personal records, and internal configuration must not be published in public documentation.
- Production services and data must not be changed as part of a documentation-only or test-only change.
- Backend and infrastructure changes require separate review, staging validation, backup verification, and explicit deployment approval.
- Test environments must use isolated test data and credentials.
- Security findings must be described accurately; static checks are not a substitute for penetration testing or operational validation.

## 5. Release acceptance gates

The v1.0.0 release should not be declared fully accepted until evidence is recorded for:

- [ ] A controlled and reproducible source of truth for the deployed backend.
- [ ] Authentication lifecycle and session-handling review.
- [ ] Least-privilege access and private data-sharing review.
- [ ] Route, method, authentication, authorisation, and input-validation tests.
- [ ] Rate-limit behaviour and failure-mode tests in an isolated environment.
- [ ] Data integrity, deletion, cache, and recovery tests.
- [ ] Dependency, secret-exposure, and CI permission reviews.
- [ ] Backup restoration and deployment rollback rehearsal.
- [ ] Final regression and security workflow results.
- [ ] Release notes, source commit, known limitations, and verification evidence.

A checkbox may be marked complete only when supporting evidence exists. An unchecked item is an open gate, not an implied pass.

## 6. Versioning policy

- **v1.0.0:** Frozen stable baseline after release gates are accepted.
- **v1.0.x:** Security fixes, defect corrections, and necessary compatibility patches.
- **v2.0.0:** New features, integrations, workflows, and architectural expansions.

A security or reliability fix does not violate the feature freeze when it does not introduce a new product capability.

## 7. Public repository hygiene

This repository is public. Commit only material intended for public disclosure.

Never publish:

- API keys, bearer tokens, passwords, private keys, or secret values.
- Private Notion page URLs or private personal data.
- Production-only configuration values that enable access or reveal sensitive topology.
- Unredacted logs, request payloads, database exports, or user records.

Use placeholders and synthetic test fixtures in examples.

## 8. Freeze exit

The feature freeze remains in effect until a separately approved v2.0 development cycle begins. Reopening v1.0 scope requires an explicit decision and documented reason.

**Release principle:** Stability over expansion. Privacy over convenience. Security over new features.
