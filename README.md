<p align="center">
  <img src="assets/brand/logo.png" alt="Mjölnir" width="420">
</p>

<h1 align="center">Find verification that cannot fail.</h1>

<p align="center">
  <a href="https://github.com/Sergey-Bar/Mjolnir/actions/workflows/ci.yml">
    <img src="https://github.com/Sergey-Bar/Mjolnir/actions/workflows/ci.yml/badge.svg?branch=main" alt="CI status">
  </a>
  <a href="https://github.com/Sergey-Bar/Mjolnir/actions/workflows/corpus-audit.yml">
    <img src="https://github.com/Sergey-Bar/Mjolnir/actions/workflows/corpus-audit.yml/badge.svg?branch=main" alt="Corpus regression guard">
  </a>
  <a href="https://www.npmjs.com/package/mjolnir-qa">
    <img src="https://img.shields.io/npm/v/mjolnir-qa?style=flat-square&labelColor=0A1119&color=1F6F7C" alt="npm version">
  </a>
  <a href="https://www.npmjs.com/package/mjolnir-qa">
    <img src="https://img.shields.io/npm/dm/mjolnir-qa?style=flat-square&labelColor=0A1119&color=1F6F7C" alt="npm downloads">
  </a>
  <a href="LICENSE">
    <img src="https://img.shields.io/github/license/Sergey-Bar/Mjolnir?style=flat-square&labelColor=0A1119&color=1F6F7C" alt="MIT licence">
  </a>
  <a href="https://github.com/Sergey-Bar/Mjolnir/releases/latest">
    <img src="https://img.shields.io/github/v/release/Sergey-Bar/Mjolnir?style=flat-square&labelColor=0A1119&color=1F6F7C" alt="latest release">
  </a>
  <a href="https://scorecard.dev/viewer/?uri=github.com/Sergey-Bar/Mjolnir">
    <img src="https://img.shields.io/ossf-scorecard/github.com/Sergey-Bar/Mjolnir?style=flat-square" alt="OpenSSF Scorecard">
  </a>
  <a href="https://codecov.io/gh/Sergey-Bar/Mjolnir">
    <img src="https://img.shields.io/codecov/c/github/Sergey-Bar/Mjolnir?style=flat-square" alt="coverage">
  </a>
</p>

A CI job with `continue-on-error`, a test command piped into `tee`, a fixed
sleep where a condition belongs — these produce a green build that proves
nothing. Mjölnir scans the repository and names them, with a measured
false-positive rate for every rule that may block.

> **Status:** `7.0.1` is the GA-hardening patch release for the 7.0 line. It
> keeps the frozen CLI, JSON, and config contracts unchanged and is in
> preparation — npm `latest` remains `7.0.0` until publication. External
> validation and holdout evidence remain open/waived; see the
> [field study](docs/FIELD-STUDY.md) and the
> [claim registry](docs/claim-registry.json).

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

<p align="center">
  <a href="https://github.com/Sergey-Bar/Mjolnir/blob/main/assets/video/mjolnir-demo.mp4">
    <img src="assets/video/mjolnir-demo-poster.png" alt="Watch the Mjölnir demo video" width="680">
  </a>
</p>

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
[docs/FP-AUDIT.md](docs/FP-AUDIT.md), and the corpus is re-scanned on a nightly
schedule so a rule cannot silently fire more on real code than its reviewed
baseline.

## Three layers, one sentence

- **A CI job that cannot fail** — masked gates, swallowed exit codes, retries
  that hide failure.
- **A test that cannot fail** — focus modifiers, tautological assertions,
  fixed sleeps.
- **An agent-written test that cannot pass honestly** — codegen artifacts,
  placeholders, empty assertions.

## For reviewers

New to the repository? Start with the [reviewer's guide](docs/REVIEWERS.md) —
a short map of the architecture, the evidence behind each public claim, and
the commands that reproduce the measured numbers locally.

```bash
npx mjolnir-qa --demo       # deterministic report on the bundled demo repo
npm ci && npm test          # full test suite
npm run self-scan           # the scanner scans its own repository
```

The parts reviewers usually inspect first:

- [Architecture](docs/ARCHITECTURE.md), the
  [architecture diagram](assets/readme/architecture.svg) and the
  [ADRs](docs/adr/README.md)
- [Gate set](docs/GATE-SET.md) and the [false-positive audit](docs/FP-AUDIT.md)
- [Trust and certification policy](docs/CERTIFICATION-POLICY.md)
- [Release-trust contract](docs/RELEASE-TRUST-CONTRACT.md) and the
  [candidate trust manifest](candidate-trust-manifest.json)
- [Changelog](CHANGELOG.md) and the [reviewer's guide](docs/REVIEWERS.md)

## What Mjölnir cannot tell you

Mjölnir analyses whether verification can fail; it does not prove that the
product works. A repository can be clean at the gate and still have wrong
tests or untested behaviour. Evidence stays static-only unless runtime reports
are supplied, findings outside the gate set are advisory, and external
validation, a protected holdout and human adjudication remain open work.
Those limits are named in the [reviewer's guide](docs/REVIEWERS.md) rather than
buried in a footnote.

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

- [Website and guides](https://sergey-bar.github.io/Mjolnir/)
- [Getting started](docs/README.md)
- [Reviewer's guide](docs/REVIEWERS.md)
- [Architecture](docs/ARCHITECTURE.md)
- [Gate set](docs/GATE-SET.md)
- [False-positive audit](docs/FP-AUDIT.md)
- [Trust and certification policy](docs/CERTIFICATION-POLICY.md)
- [Security policy](SECURITY.md)
- [CLI contract](docs/cli-contract.json)
- [Machine contract](docs/machine-contract.md)
- [Contract 2 migration](docs/MIGRATION-CONTRACT-2.md)
- [Versioning](docs/VERSIONING.md)
- [Migrating to v7](docs/MIGRATION-V7.md)
- [ADR index](docs/adr/README.md)
- [Changelog](CHANGELOG.md)
- [Support](SUPPORT.md)
- [Roadmap](https://sergey-bar.github.io/Mjolnir/reference/roadmap)

## Contributing

Issues and PRs are welcome. A false-positive report with the source line and
the rule ID is the most useful contribution; it is triaged within 48 hours.
See [CONTRIBUTING.md](CONTRIBUTING.md). Questions and ideas are welcome in
[GitHub Discussions](https://github.com/Sergey-Bar/Mjolnir/discussions).

## License

MIT — see [LICENSE](LICENSE).
