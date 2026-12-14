# ADR 0016 — The v7 product reset

- **Status:** accepted
- **Date:** 2026-12-13
- **Decides:** the public surface is six verbs; the first-run output is a
  finding list, not a score; the gate set is the only blocking authority
- **Supersedes:** the visible surface described by ADR 0004 and the
  `core`-only gate reading of D-2 (see ADR 0017)

## Context

The repository had 34 root commands, 59 root documents, a 420-line README and
a Worthiness Score as the first screen. The craft was high and adoption was
near zero: npm 428 downloads/month, one GitHub star, zero forks. The gate that
was supposed to make the product trustworthy was non-empty only in its
quarantine tier (`core 2 · extended 43 · quarantine 34`), and the rules with
the best measured precision were the CI rules — the ones nobody could find
behind the score.

The product question was not "what else can this detect". It was "what is the
one sentence a person can repeat after one run". The answer is the sentence the
evidence already supported: **find verification that cannot fail.**

## Decision

1. `npx mjolnir-qa` renders a count, a short finding list, and one next
   command. The score is available (`--score`, `--format trust-report`,
   `ci release-trend`) and is never the headline.
2. The PUBLIC root surface is `scan`, `ci`, `fix`, `explain`, `handoff`,
   `mcp`; `help` and `--version` are implicit. Every other command is
   `mjolnir internal <verb>`, documented for maintainers and absent from root
   help.
3. A local run is advisory and scans the tree. A CI run (`CI`/`GITHUB_ACTIONS`
   or `--ci`) scans the changed surface and blocks on gate-set findings.
   `--gate error|warning|advisory|none` overrides both.
4. `--all` runs every rule and shows every finding. `--include-warn` and
   `--strict` are removed; this is a deliberate v7 break.
5. Every finding carries `gateEligible`, `measuredFp` and `sampleSize`.
   A finding that is not `gateEligible` never blocks, regardless of severity.

## Consequences

- A first run on an empty directory still shows the product through `--demo`.
- Legacy debt does not block adoption: the CI gate sees only changed lines and
  only gate-set findings.
- The score still changes between versions, but it no longer leads. A reader
  who wants a trend asks for one.
- A hidden verb is not deleted. `internal` keeps the capability reachable
  without making it part of the promise, so a future promotion is a move rather
  than a rewrite.

## Rejected alternatives

- **Keep the 34-verb surface and improve documentation.** Rejected because the
  first screen is the product; a reader does not reach page two.
- **Delete the hidden verbs.** Rejected because a maintainer capability that
  disappears is a capability the next release rebuilds. Hidden is honest;
  deleted is not.
- **Make the score the headline with a better gauge.** Rejected by ADR 0004
  and by the measured evidence: the unique claim is the FP rate, not the
  aggregate.

## Enforcement

- `src/engine/cli-command-names.ts` is the public verb list; `scripts/check-cli-contract.mjs`
  fails on a verb with no disposition and on a removed verb named by a live
  surface.
- `src/reporter/first-run.ts` is the default terminal renderer;
  `tests/e2e/first-run.spec.ts` snapshots TTY, CI and `--demo`.
- `tests/cli/help.spec.ts` fails when the root help lists a verb without a
  user-facing page or grows past the budget.
- `src/rules/gate-set.ts` is the blocking predicate; ADR 0017 owns it.
