# Migrating to v7

v7 is an intentional break. There is no installed base to protect; these are the
changes a 6.x user must make.

## Commands

The public root surface is six verbs:

```text
mjolnir scan [path]     mjolnir ci install     mjolnir fix <path>
mjolnir explain <RULE>  mjolnir handoff <report>  mjolnir mcp
```

These 6.x root verbs are now `mjolnir internal <verb>`:
`doctor`, `policy`, `analyze`, `stats`, `share`, `install`, `contract-verify`,
`suppression-gate`, `evidence-graph`.

The old `share` verb is `mjolnir scan --format html`.

## Flags

- `--include-warn` and `--strict` are removed. Use `--all` to run every rule,
  including experimental, quarantine and retire-candidate detectors.
- `--gate error|warning|advisory|none` overrides the default. Local runs are
  advisory; CI runs (`CI`/`GITHUB_ACTIONS`) block on gate-set findings.
- `--scope changed|all`; CI defaults to `changed`, local to `all`.
- `--ci` forces CI defaults; `--demo` scans the bundled demo repository.

## What blocks

Only a rule in the committed gate set may block:

E2 evidence, high confidence, measured FP <= 10%, n >= 10, outside quarantine,
and a complete fixture quad. `core` is no longer a gate precondition.

A finding outside the gate set is reported and explained, but never fails a
build, even at `error` severity.

## JSON

`schemaVersion` remains 1 and the additions are additive:

- finding: `gateEligible`, `measuredFp`, `sampleSize`
- report: `gateSetVersion`

Existing v6 consumers keep working; v7 consumers can read the gate fields.

## Action

The action inputs changed:

| v6               | v7                                            |
| ---------------- | --------------------------------------------- |
| `fail-on`        | `gate` (`ci\|error\|warning\|advisory\|none`) |
| `format: json`   | removed (always JSON internally)              |
| `pr-comment`     | `comment`                                     |
| `trust-artifact` | removed; use `sarif`                          |
| `scope`          | unchanged                                     |
| `version`        | unchanged                                     |

Outputs: `verdict`, `gate_findings`, `comment_url`. Hyphenated output names are
not used because an expression reads them as subtraction.

## Deprecations

None. The removals above are final for v7; keeping both spellings would make
the "six verbs" claim false.
