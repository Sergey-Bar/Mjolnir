---
title: Security
description: Network isolation, least privilege, pinned actions and how to report a vulnerability.
---

# Security

Mjölnir is a local analyzer. The CLI does not make network requests, does not
send telemetry and does not upload source. The only network tools are the
opt-in field-study script and the GitHub Action's own GitHub API calls.

## The CLI

- No postinstall script, no native binary download, no shell-out to `curl`.
- Reads only the target tree (and its own config, suppressions and baseline).
- Writes only when asked: `--format html`, baseline updates, fixes and reports.
- The privacy test `tests/contract/privacy-network-isolation.spec.ts` fails if a
  network call is added to the scan path.

## The Action

- Pinned third-party actions by commit SHA.
- Least privilege: `contents: read`; the PR-comment job adds
  `pull-requests: write` only.
- Fork PRs: annotations are emitted; the comment is skipped because the base
  repository token cannot write to the fork's PR. The step says so.
- SARIF upload is opt-in and uses GitHub Code Scanning permissions.
- The action fails closed on an inconclusive (partial) scan.

## Supply chain

`npm run audit` checks production dependencies. Releases are produced from a
tag with provenance; the published tarball contains `dist`, the demo repo, the
README, LICENSE and CHANGELOG only.

## Reporting a vulnerability

Open a private security advisory at
`https://github.com/Sergey-Bar/Mjolnir/security/advisories/new`. Do not open a
public report with an exploit. We aim to acknowledge within 48 hours.
