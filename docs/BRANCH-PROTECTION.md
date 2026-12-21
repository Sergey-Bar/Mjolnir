# Branch Protection — Live Settings and Solo-Maintainer Policy

These are the enforced settings on `main` and the reasoning behind the
solo-maintainer choices. Mjölnir has a single maintainer and no second human
approver, so review capacity comes from the automated gates below and from
external reviewers who open issues, discussions or PR feedback — never from a
second maintainer account.

## Live Settings

### Pull Request Requirements

- **Require a pull request before merging**: ✅ Enabled (ruleset `01`)
- **Required approving reviews**: **0** — the repository is maintained by a
  solo owner with no partner or reviewer seat. Requiring an approval would
  block every PR indefinitely. When a second maintainer joins, raise this to 1.
- **Dismiss stale pull request approvals when new commits are pushed**: not
  applicable while approvals are 0; enable it together with the first
  required approval.
- **Require review from Code Owners**: not enabled for the same solo reason;
  `.github/CODEOWNERS` still routes notifications.
- **Require last-push approval**: not enabled (solo).

### Status Checks

- **Require status checks to pass before merging**: ✅ Enabled
- **Required checks** — the enforced set is ruleset `01` (11 contexts, all
  from GitHub Actions). These are the checks that can block a merge:
  - `build-test (ubuntu-latest, 22)` / `(ubuntu-latest, 24)` /
    `(windows-latest, 22)` / `(macos-latest, 22)` — CI matrix
  - `property-tests` — property suite
  - `fuzz` — fuzz suite
  - `site-build` — site build + `doctor`
  - `workflow-lint` — actionlint + `npm run ci:standard`
  - `self-scan` — Mjölnir self-scan gate
  - `certification` — doctor self-audit + determinism verify
  - `generated-docs-drift` — regenerated docs/golden lock must match
- **Running but deliberately NOT required** — these report on every PR and
  are read by reviewers, but a red result does not block a merge:
  - `scan` / `publish` (Mjölnir PR report), `detector-revision-diff`
    (advisory annotation by design — a hard fail would only manufacture
    routine revision bumps), `Analyze (javascript-typescript)` /
    `Analyze (actions)` (CodeQL Advanced), `scan-pr` / `scan-scheduled`
    (OSV-Scanner).
- **Require branches to be up to date before merging**: ✅ Enabled
  (`strict_required_status_checks_policy` — this is what makes a merge
  provably reproducible from a green PR, and why a separate post-merge
  re-verification workflow is unnecessary).

### Branch Rules

- **Restrict who can push to matching branches**: ✅ Enabled (allow only PRs)
- **Do not allow force pushes**: ✅ Enabled
- **Do not allow deletions**: ✅ Enabled

### Commit Signing

- **Require signed commits**: not enabled (solo maintainer; commit signing
  identity is not configured for this account). Release npm `--provenance`
  and the attached Sigstore/SLSA release assets are the signed supply-chain
  evidence; ruleset `01` enforces linear history on `main`.

### OpenSSF Scorecard interpretation

With one maintainer and no second account, Scorecard's `Code-Review` check
necessarily reports 0 (it counts approved changesets by someone other than
the author). That is a property of project size, not a code-quality defect.
The compensating controls are the 11 required status checks in ruleset `01`,
the self-scan, generated-docs drift, certification, corpus guard and the
signed release provenance; `Signed-Releases` is 10 and the overall score is
published at the badge in `SECURITY.md`.

## Verification

The required checks live in ruleset `01`, not in branch protection, so
`branches/main/protection` will not list them. Read the enforced set from the
ruleset instead:

```bash
gh api repos/Sergey-Bar/Mjolnir/rulesets/21800825 \
  --jq '.rules[] | select(.type=="required_status_checks")
        | .parameters.required_status_checks[].context'
```

Or check the live scorecard: https://api.securityscorecards.dev/projects/github.com/Sergey-Bar/Mjolnir
