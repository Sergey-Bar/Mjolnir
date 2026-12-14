---
title: Reports
description: JSON contract v2, SARIF, PR comments, GitHub step summaries and HTML.
---

# Reports

One scan, several renderers. The renderers never re-scan and never change the
finding set; they only pick a shape for a consumer.

## JSON (contract v2)

`mjolnir --json` is the canonical machine report. In addition to the v6 fields,
every finding carries:

| Field          | Meaning                                   |
| -------------- | ----------------------------------------- |
| `gateEligible` | true only for a committed gate-set rule   |
| `measuredFp`   | measured false-positive rate, 0–1         |
| `sampleSize`   | classified TP+FP verdicts behind the rate |

The report carries `gateSetVersion`, so a stored report knows which predicate
judged it.

A partial scan sets `partial: true`, exits 2, and never reads as green.

## PR comment

`mjolnir --format pr-comment` (or a saved report) renders the comment the
Action posts. It starts with the idempotency marker and one sentence: what the
PR adds and removes. Each finding carries its measured FP and sample size.

## SARIF and Code Quality

`--format sarif` emits SARIF 2.1.0 for GitHub Code Scanning.
`--format codequality` emits GitLab's Code Quality artifact.
Both include a coverage warning when rules were withheld.

## GitHub step summary

`--format github-summary` renders the Markdown step summary.

## HTML

`--format html` writes one self-contained `mjolnir-trust-report.html` with no
script, no remote font and no network request. It is the only artifact that
embeds the scan.

## Exit codes

| Code | Meaning                                  |
| ---- | ---------------------------------------- |
| 0    | clean at the configured gate             |
| 1    | gate-set findings at the configured gate |
| 2    | partial / inconclusive                   |
| 10   | usage error                              |
| 20   | internal error                           |
