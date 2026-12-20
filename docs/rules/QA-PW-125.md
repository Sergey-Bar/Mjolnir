# QA-PW-125 — Global setup mutating shared state

_Generated from the live rule registry and this rule's own committed fixtures by `mjolnir`'s doc generator — do not edit by hand. Regenerate with `npm run generate-rule-docs`._

| Field                                 | Value                       |
| ------------------------------------- | --------------------------- |
| Severity                              | warning                     |
| Confidence                            | medium                      |
| Tier                                  | extended                    |
| Measured FP rate                      | 0% (n=10)                   |
| Evidence level                        | E1                          |
| QA impact                             | Test hygiene debt (HYGIENE) |
| False-positive risk (author estimate) | medium                      |
| Autofix available                     | no                          |
| Languages                             | typescript, javascript      |
| Frameworks                            | playwright                  |
| Detection strategy                    | LEXICAL (regex heuristic)   |
| Introduced in                         | v0.3.0                      |

## Why this fails in production

Migrations/seeds/deletes against a shared environment break every other pipeline and developer pointing at it — and the damage happens before any test runs.

## What gets flagged (real detector output)

```
Global setup mutates shared state: `execSync("npx prisma migrate deploy --schema ./prisma/stagin…`.
```

Example from this rule's own must-fire fixture: `tests/fixtures/QA-PW-125/must-fire/global-setup-auth.ts`

## The fix

Target an ephemeral per-run environment (testcontainers, branch DB) instead of shared infrastructure.

## Confirmed NOT to fire on the corresponding clean pattern

Verified against `tests/fixtures/QA-PW-125/must-not-fire/ephemeral-setup.ts` — a legitimate, similar-looking pattern this rule correctly leaves alone.

## Corpus-measured false-positive risk

Real occurrence counts from `npm run corpus:audit` against actively-maintained OSS repos — reproduce yourself, don't just trust this table (see `docs/FP-AUDIT.md`):

| Repo              | Occurrences |
| ----------------- | ----------- |
| positive-fixtures | 10          |

---

Full catalog: `mjolnir explain --list --md` · Live explanation: `mjolnir explain QA-PW-125`
