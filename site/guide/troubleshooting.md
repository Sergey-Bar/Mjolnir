---
title: Troubleshooting
description: What to check when a scan is slow, partial or surprising.
---

# Troubleshooting

## The scan exited 2

Exit 2 means **inconclusive**: the analysis was truncated or an input could not
be read. No clean claim is made about the rest of the tree. Check the notes in
the report, raise `--max-duration`, or narrow the scope. Do not treat a partial
CI run as a pass.

## No findings on a repository I know is broken

- Confirm the default surface: only gate and E2 advisory rules run. Use
  `--all` to include experimental and quarantine rules.
- Confirm the scope: CI defaults to `changed`; use `--scope all` for the tree.
- Run `--demo`. If the demo is also silent, the install is wrong, not the repo.

## A finding looks wrong

Run `mjolnir explain <RULE>` for the detector's evidence, measured FP and
sample size. If the finding is still wrong, open the false-positive issue form
with the rule id and the exact line. A gate rule above 10% field FP is demoted
in a patch.

## The Action blocks on old debt

It should not. The Action scans changed lines and blocks only new gate-set
findings. If it blocks on an unchanged line, check that `scope: changed` and
`fetch-depth: 0` are set. Without git history the scope cannot resolve and the
run should be reported inconclusive.

## The scan is slow

The budget is 2 seconds for 100 files and 10 seconds for 1,000 on the reference
runner (12 seconds on Windows). Use `--scope changed` in CI. If a rule is
pathologically slow, `--debug` prints swallowed rule crashes and timings.

## Windows

Use Node 22.18 or newer. `npx mjolnir-qa` and `npm run build` both work from
PowerShell. Paths in findings use forward slashes in JSON and native
separators in the terminal.
