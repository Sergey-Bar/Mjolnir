# ADR 0017 — The gate set is E2 at measured FP <= 10%

- **Status:** accepted
- **Date:** 2026-12-13
- **Decides:** the predicate that lets a rule block a build
- **Supersedes:** the "only the core tier may gate" reading of D-2

## Context

D-2 said a trust tier is a claim, not a switch, and only a `core` rule may
gate. That was true of the tier system and wrong as a product gate: the core
tier is earned by a Wilson upper bound at `n >= 35` with zero observed false
positives, so it is nearly empty (2 of 79 rules), while the rules a user most
needs to block — masked CI gates, swallowed exit codes, fixed sleeps — sit at
0% observed FP at n = 10–20 and could not gate at all.

The two questions are different:

- **core** — "can this rule's ceiling be defended at 95% confidence?"
- **gate** — "is this finding wrong more than one time in ten in the corpus?"

A product that only ships the first question gates almost nothing and earns no
adoption. A product that gates on the second can be trusted on the narrower
claim it actually makes.

## Decision

A rule is in the gate set **only** when every clause holds:

1. evidence level **E2**;
2. declared confidence **high**;
3. measured FP point estimate **<= 10%**;
4. sample size **n >= 10**;
5. not in the declared **quarantine** tier;
6. the four-leg fixture quad is **complete**.

`core` remains a statistical tier, not a gate precondition. A rule above 10%
FP stays advisory; above 50% becomes a retirement candidate; unmeasured or
stale rules are experimental and run only under `--all`. External/plugin rules
have no gate entry and keep the quarantine behavior.

The predicate is `isGateEligible` in `src/rules/gate-set.ts`. The committed
result is `src/rules/gate-set.generated.ts` (runtime) and `docs/GATE-SET.md`
(review), both written by `npm run gate-set:update` and drift-checked by
`gate-set:check`. Runtime gating never reads the filesystem.

## Consequences

- Non-gate findings can still be errors in severity; they are reported and
  never block. That is the adoption-safe difference between "wrong" and
  "proven wrong often enough to fail a build".
- Adding a rule to the gate is a measured event, not a hand edit. A detector
  revision invalidates its measurement; the rule falls back to experimental.
- Demotion is a patch: if field FP exceeds 10%, remove the rule from the gate
  set in the next release and publish the change.
- The initial v7 gate set is **12 rules**, inside the 12–20 target. It grows
  only by measurement, and `--all` remains the way to see everything else.

## Rejected alternatives

- **Gate on core only (D-2 unchanged).** Rejected because it gates two rules
  and blocks none of the false-green mechanisms the product exists to find.
- **Gate every E2 rule at <= 30% FP.** Rejected because one in three wrong is
  not a build failure; it is a warning that trains users to ignore the gate.
- **Use the Wilson upper bound for the gate.** Rejected for the gate only:
  `ciHigh <= 10%` needs n >= 35 clean samples and would reproduce the empty
  core tier. The interval still governs the core claim, where it belongs.

## Enforcement

- `src/rules/gate-set.ts` — the pure predicate and disposition vocabulary.
- `scripts/generate-gate-set.ts --check` — drift gate; `npm run gate-set:check`.
- `src/engine/scan-pipeline.ts` — default scan membership is
  `DEFAULT_SCAN_RULE_IDS`; `--all` releases the rest.
- `src/claim-evidence.ts` — `isAtGate` refuses any finding with
  `gateEligible === false`.
- `docs/GATE-SET.md` — published FP, n, Wilson interval and quad state per
  gate rule.
- `tests/gate/gate-set.spec.ts` — the predicate's boundary cases.
