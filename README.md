# Mjölnir

**Find verification that cannot fail.**

A CI job with `continue-on-error`, a test command piped into `tee`, a fixed
sleep where a condition belongs — these produce a green build that proves
nothing. Mjölnir scans the repository and names them, with a measured
false-positive rate for every rule that may block.

```console
$ npx mjolnir-qa

2 verification steps in this repo cannot fail

  1. .github/workflows/release.yml:18  QA-CI-009
     Test command does not propagate exit code
     The pipeline reports the exit code of tee, not of the tests.
     measured FP 0% (n=10)
     Fix: mjolnir fix .github/workflows/release.yml

  2. e2e/login.spec.ts:12  QA-PW-101
     Fixed sleep instead of a condition wait
     await page.waitForTimeout(5000)
     measured FP 0% (n=20)
     Fix: mjolnir explain QA-PW-101

Next:
  Fix the first one:   mjolnir fix .github/workflows/release.yml
  Add the PR gate:     mjolnir ci install
  See all 7 findings:  mjolnir --all
```

No account, no dashboard, no telemetry. One scan is local and offline.

## Install

```bash
npx mjolnir-qa            # scan the current directory
npx mjolnir-qa --demo     # scan the bundled demo repo, deterministically
```

## The PR gate

`mjolnir ci install` writes a workflow that scans **only the changed
surface** and blocks **only new gate-set findings**. Pre-existing debt does
not fail the first PR. This is the adoption-safe gate every linter uses.

A finding may block only when its rule is in the [gate set](docs/GATE-SET.md):
evidence **E2**, confidence **high**, measured FP **<= 10%**, **n >= 10**,
outside quarantine, and a complete four-leg fixture quad. Everything else is
advisory and cannot fail a build.

## The gate is measured

Every gate rule publishes its false-positive rate and sample size. A rule that
exceeds 10% field FP is demoted in a patch and the change is published. The
method — hand classification, Wilson intervals, a held-out split — is in
[docs/FP-AUDIT.md](docs/FP-AUDIT.md).

## Three layers, one sentence

- **A CI job that cannot fail** — masked gates, swallowed exit codes, retries
  that hide failure.
- **A test that cannot fail** — focus modifiers, tautological assertions,
  fixed sleeps.
- **An agent-written test that cannot pass honestly** — codegen artifacts,
  placeholders, empty assertions.

## Commands

| Command                    | What it does                                             |
| -------------------------- | -------------------------------------------------------- |
| `mjolnir scan [path]`      | find verification that cannot fail (default)             |
| `mjolnir ci install`       | add the PR gate, changed scope, blocking on new findings |
| `mjolnir fix <file>`       | apply a safe fix and re-scan to prove it landed          |
| `mjolnir explain <RULE>`   | why a rule fires, its measured FP, the fix               |
| `mjolnir handoff <report>` | deterministic remediation artifact for an agent          |
| `mjolnir mcp`              | read-only MCP server over stdio                          |
| `mjolnir internal <verb>`  | maintainer commands, hidden from the public surface      |
| `mjolnir help`             | the command list                                         |

Flags:

- `--all` — every rule and every finding
- `--json` — machine-readable report
- `--score` — the numeric score, when you ask for one
- `--format html` — a self-contained HTML trust report
- `--gate error|warning|advisory|none`
- `--scope changed|all`
- `--ci` — force CI defaults
- `--demo` — scan the bundled demo repository

`--all` is the one flag a first-week user needs: it shows the advisory rules
and the score trend that the default surface deliberately does not lead with.

## Exit codes

| Code | Meaning                                                           |
| ---- | ----------------------------------------------------------------- |
| `0`  | clean at the configured gate                                      |
| `1`  | gate-set findings at the configured gate                          |
| `2`  | inconclusive — the scan did not finish; a CI step must fail on it |
| `10` | usage error                                                       |
| `20` | internal error                                                    |

## Agents

```bash
npx mjolnir-qa --json > mjolnir.json
npx mjolnir-qa handoff mjolnir.json
```

The handoff artifact contains only gate and advisory findings, the E2/E1
boundary, and the verify command. The MCP server exposes `scan`, `verify`,
`explain` and `handoff`.

## Badge

If Mjölnir runs in a repository you maintain, this badge says which claim is
being made — verification was analyzed, not that the tests pass:

[![verified by Mjölnir](https://img.shields.io/static/v1?label=verified%20by&message=Mj%C3%B6lnir&color=1F6F7C)](https://github.com/Sergey-Bar/Mjolnir)

## Docs

- [Getting started](docs/README.md)
- [Gate set](docs/GATE-SET.md)
- [False-positive audit](docs/FP-AUDIT.md)
- [CLI contract](docs/cli-contract.json)
- [Machine contract](docs/machine-contract.md)
- [Contract 2 migration](docs/MIGRATION-CONTRACT-2.md)
- [Versioning](docs/VERSIONING.md)
- [Migrating to v7](docs/MIGRATION-V7.md)
- [v7 release checklist](docs/V7-RELEASE-CHECKLIST.md)
- [Support](SUPPORT.md)
- [Roadmap](https://sergey-bar.github.io/Mjolnir/reference/roadmap)

## Contributing

Issues and PRs are welcome. A false-positive report with the source line and
the rule ID is the most useful contribution; it is triaged within 48 hours.
See [CONTRIBUTING.md](CONTRIBUTING.md).

## License

MIT — see [LICENSE](LICENSE).
