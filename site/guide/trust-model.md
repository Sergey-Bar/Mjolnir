---
title: Trust model
description: What a blocking finding means, which rules may gate, and why the score is secondary.
---

# Trust model

Mjölnir makes one narrow claim: **a finding from a gate-set rule is wrong less
than one time in ten in the classified corpus.** It does not claim that every
finding is a bug, that a clean scan proves correctness, or that the score is a
quality grade.

## The gate predicate

A rule may block a build only when all six clauses hold (ADR 0017):

1. evidence **E2** — the detector reads a deterministic artifact;
2. confidence **high**;
3. measured false-positive rate **<= 10%**;
4. **n >= 10** classified verdicts;
5. not in the **quarantine** tier;
6. a complete four-leg fixture quad (must-fire, must-not-fire, recall,
   precision).

The committed result is `src/rules/gate-set.generated.ts`; the published table
is [Gate set](https://github.com/Sergey-Bar/Mjolnir/blob/main/docs/GATE-SET.md).
A rule outside the gate set is still reported and explained; it never fails a
build, even when its severity is `error`.

## Evidence levels

| Level | Meaning                                                       | May gate                       |
| ----- | ------------------------------------------------------------- | ------------------------------ |
| E2    | Reads a deterministic artifact (CI YAML, test source, config) | yes, if all other clauses hold |
| E1    | Heuristic over runtime or output evidence                     | no                             |
| E0    | Observation; the tool cannot state the verdict                | no                             |

## The score

The Worthiness Score is a trend measurement. It is available through
`--score`, `--format trust-report` and `ci release-trend`, and it never leads
the default output. Deductions come only from gate and advisory findings.

## Demotion

If a gate rule's field false-positive rate exceeds 10%, it is removed from the
gate set in the next patch and the change is published. Gate membership is
measured, not earned once and kept forever.

## What a clean run means

A clean default run means the default surface (gate rules plus E2 advisory rules
at <= 30% measured FP) produced no gate finding. It does not mean the withheld
experimental rules would have been silent. Pass `--all` to run every rule.
