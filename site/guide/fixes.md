---
title: Fixes
description: The safe fixes Mjölnir can apply, and what it refuses to change.
---

# Fixes

`mjolnir fix <path>` applies only the fix it can prove. After every edit it
re-scans the target and requires the finding to disappear before it reports
success. A fix that does not verify is reported as failed and the file is left
as it was.

## What v7 fixes

| Rule        | Mechanism                                    | Edit                  |
| ----------- | -------------------------------------------- | --------------------- |
| `QA-CI-001` | A gate step with `continue-on-error: true`   | remove that line      |
| `QA-CI-002` | A verification command ending in `\|\| true` | remove `\|\| true`    |
| `QA-CI-009` | A piped test command without `pipefail`      | add `set -o pipefail` |
| `QA-CI-009` | A sequenced test command (`cmd1; cmd2`)      | change `;` to `&&`    |

## What it refuses

- A finding outside the gate set. Advisory findings are explained, not edited.
- A line that does not contain the construct the fix removes. A stale line
  number is not permission to edit a neighbour.
- A file it cannot parse safely. The fix reports a refusal instead of guessing.

## The loop

```bash
mjolnir fix .github/workflows/ci.yml
```

Each applied edit prints the rule, the line and the description; the final scan
is the proof. `--dry-run` shows the plan without writing.

For a finding Mjölnir cannot fix automatically, use `mjolnir explain <RULE>` to
get the reason, the measured FP and the recommended edit.
