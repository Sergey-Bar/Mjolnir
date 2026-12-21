# Reviewer's guide

This page is for someone reviewing Mjölnir for correctness, evidence or
maintainability. It points to the files that back the public claims and gives
a short path to reproducing them locally.

<p align="center">
  <img src="../assets/readme/architecture.svg" alt="Mjölnir architecture" width="820">
</p>

## In one minute

- Mjölnir finds **verification that cannot fail**: masked CI exits, swallowed
  errors, focused tests, fixed sleeps, tautological assertions and
  agent-written placeholders.
- Only a measured rule can block a PR. The predicate is in
  [`docs/GATE-SET.md`](GATE-SET.md) and the decision record is
  [`docs/adr/0017-gate-set-e2-fp10.md`](adr/0017-gate-set-e2-fp10.md):
  evidence E2, high confidence, measured false-positive rate at most 10%,
  sample size at least 10, outside quarantine, and a complete four-leg fixture
  quad.
- One scan path (`src/engine/scan-pipeline.ts`) produces the result; CLI, the
  GitHub Action, MCP, SARIF and reports render that result rather than
  re-deriving trust.
- The tool is local and offline by default. No account, no dashboard, no
  telemetry.

## Verify it locally (about five minutes)

```bash
git clone https://github.com/Sergey-Bar/Mjolnir
cd Mjolnir
npm ci
npm test                 # full suite
npm run self-scan        # Mjölnir scans this repository
npx mjolnir-qa --demo    # deterministic report on examples/demo-repo
```

Useful focused checks when reviewing a rule or gate change:

```bash
npm run gate:precision   # gate eligibility, measured FP ceiling and holdout
npm run check-fixture-quad
npm run corpus:audit     # networked baseline check against real OSS repos
npm run docs:regen       # regenerate and verify generated surfaces
```

The standing development gate is documented in
[`CONTRIBUTING.md`](../CONTRIBUTING.md).

## Where the evidence lives

| Question                               | Evidence                                                                                                                                                                  |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Which rules can fail a PR, and why?    | [`docs/GATE-SET.md`](GATE-SET.md), [`src/rules/gate-set.generated.ts`](../src/rules/gate-set.generated.ts)                                                                |
| How are false-positive rates measured? | [`docs/FP-AUDIT.md`](FP-AUDIT.md), [`docs/COUNT-LOCK.md`](COUNT-LOCK.md), [`tests/corpus/verdicts/README.md`](../tests/corpus/verdicts/README.md)                         |
| What can each rule/capability claim?   | [`docs/RULE-CAPABILITY-MATRIX.md`](RULE-CAPABILITY-MATRIX.md), [`docs/capability-registry.json`](capability-registry.json)                                                |
| What is the system architecture?       | [`docs/ARCHITECTURE.md`](ARCHITECTURE.md), [`docs/adr/README.md`](adr/README.md)                                                                                          |
| How is a release trusted?              | [`docs/RELEASE-TRUST-CONTRACT.md`](RELEASE-TRUST-CONTRACT.md), [`candidate-trust-manifest.json`](../candidate-trust-manifest.json), [`docs/PUBLISHING.md`](PUBLISHING.md) |
| What changed in a release?             | [`CHANGELOG.md`](../CHANGELOG.md), [GitHub releases](https://github.com/Sergey-Bar/Mjolnir/releases)                                                                      |
| What is the security model?            | [`SECURITY.md`](../SECURITY.md), [`docs/CERTIFICATION-POLICY.md`](CERTIFICATION-POLICY.md)                                                                                |
| What is planned or still open?         | [`docs/ROADMAP.yaml`](ROADMAP.yaml), [`site/reference/roadmap.md`](../site/reference/roadmap.md), [`docs/OWNER-RUNBOOK.md`](OWNER-RUNBOOK.md)                             |

## What is unusual about this repository

- **The gate is measured, not opinionated.** Each gate rule carries a
  false-positive rate with sample size and a Wilson interval; the precision
  gate fails if a rule exceeds the ceiling, loses its quad or holdout, or
  regresses its interval.
- **Fixture firewall.** A rule does not ship without a must-fire fixture and a
  must-not-fire fixture; the four-leg quad adds boundary and adversarial legs,
  and the corpus baseline catches a rule that starts firing more on real code.
- **Self-scan.** The repository runs the built tool against itself in CI; the
  gate is part of the project's own review process.
- **Generated evidence is locked.** Rule docs, the FP table, gate set,
  capability matrix and brand tokens are regenerated in CI and compared
  against the tree; `docs:staleness` fails on drift.
- **Release evidence is explicit.** Publishing uses npm provenance, SBOM and
  pack audit, `npm audit signatures`, and the candidate trust manifest records
  what is and is not authorised.
- **Limits are stated.** The reviewer can read the open blockers rather than
  inferring them.

## Reviewing a rule change

1. Read the rule page under [`docs/rules/`](rules/) and the rule source.
2. Check the fixtures under `tests/fixtures/<rule-id>/`: must-fire and
   must-not-fire are both required, and the corpus quad in
   `tests/corpus/positive-fixtures` / `negative-fixtures` must stay complete.
3. Confirm the measurement: `src/rules/measured-fp.generated.ts`,
   [`docs/FP-AUDIT.md`](FP-AUDIT.md), and any baseline change in
   `tests/corpus/baseline/`.
4. If the change touches gate eligibility, run `npm run gate:precision` and
   check the holdout split.
5. Run `npm run docs:regen` and include any regenerated docs in the diff.
6. Explain any `corpus:audit --update` movement in the PR description: a rule
   that fires more on real OSS code is a false-positive signal until someone
   has read the new findings.

## Known limits and open work

These are intentionally visible to reviewers:

- Static analysis reports whether verification is falsifiable; it does not
  prove that tests pass or that the product is correct.
- The finite support matrix still contains explicitly blocked cells; external
  validation, protected holdout, real-world, platform, consumer and
  remote-workflow evidence are not synthesised locally.
- Human adjudication and design-partner evidence collection are open
  decisions, listed in [`candidate-trust-manifest.json`](../candidate-trust-manifest.json)
  and [`docs/OWNER-RUNBOOK.md`](OWNER-RUNBOOK.md).
- Mjölnir is maintained by a solo maintainer with no partner or second
  approver; the PR gate is enforced by the 11 required status checks in
  ruleset `01`, not by human approvals. External reviewers are welcome in
  GitHub Discussions, issues and PR comments. Response expectations are in
  [`SUPPORT.md`](../SUPPORT.md) and the solo policy is in
  [`docs/BRANCH-PROTECTION.md`](BRANCH-PROTECTION.md).

## Repository map

```text
src/            product source (engine, adapters, rules, reporters, commands)
tests/          unit, contract, golden, corpus and fixture suites
docs/           user, architecture, policy and evidence documents
assets/         rendered brand, README and demo assets
site/           documentation website (VitePress)
packages/       workspace packages (playwright reporter)
examples/       deliberately imperfect demo repository
scripts/        gates, generators and release tooling
.github/        CI, release, security and community workflows
```

## License

MIT — see [`LICENSE`](../LICENSE).
