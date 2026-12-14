# How a rule earns the right to fail your build

Most tools decide what blocks a build in one of two ways: a maintainer toggles a
severity, or every rule blocks and users drown. Both are guesses. A gate should
be a measurement.

## The predicate

A Mjölnir rule may block only when six clauses hold:

1. **E2** — it reads a deterministic artifact (CI YAML, test source, config),
   not a heuristic over output;
2. **high confidence**;
3. **measured false-positive rate <= 10%**;
4. **n >= 10** classified verdicts;
5. not in the **quarantine** tier;
6. a complete fixture quad: must-fire, must-not-fire, recall, precision.

The predicate is code: `isGateEligible` in `src/rules/gate-set.ts`. Its result is
committed as `src/rules/gate-set.generated.ts` and published in
[docs/GATE-SET.md](https://github.com/Sergey-Bar/Mjolnir/blob/main/docs/GATE-SET.md).
There is no second list and no hand toggle.

## Why 10%, and why a point estimate

At n=10 with zero observed errors, the 95% Wilson upper bound is about 28%. If
the gate demanded a 10% upper bound it would need 35+ clean samples and would
gate almost nothing — which is what the previous "core tier only" rule did: two
rules of seventy-nine.

The gate asks a narrower product question: is this finding wrong more than one
time in ten in the classified corpus? The point estimate answers that. The
interval still governs the statistical "core" tier, where it belongs.

## What happens when a rule gets worse

It is demoted. A rule above 10% becomes advisory; above 50% becomes a retirement
candidate; a detector revision makes the old measurement stale and returns the
rule to experimental. The change ships as a patch with the FP table.

That is the whole contract: the number is the authority, not the rule's age and
not this blog post.
