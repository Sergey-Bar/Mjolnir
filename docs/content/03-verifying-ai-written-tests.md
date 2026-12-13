# Verifying tests an agent wrote

An agent can produce a hundred tests in a minute. The hard part is not
generation; it is noticing that the tests cannot pass honestly. Emptied bodies,
`expect(true).toBe(true)`, tests that assert a mock was called instead of a
behavior, and suites that are skipped when the environment is inconvenient all
look like coverage in a diff.

## Three layers, one question

The same question applies to all three layers of a repository:

- **CI** — which jobs can fail while the build stays green?
- **Tests** — which assertions cannot fail regardless of the code?
- **Agent output** — which generated tests assert a shape, not a behavior?

Mjölnir's rules are grouped this way, and the first-run output names the
pattern, the line, the measured false-positive rate and the fix. For an agent,
the useful artifact is not a score; it is a deterministic list it can work
through.

## The agent loop

```bash
npx mjolnir-qa --json > mjolnir.json
npx mjolnir-qa handoff mjolnir.json
```

The handoff artifact contains only gate and advisory findings, the E2/E1
boundary and the verify command. The MCP server exposes the same four actions:
`scan`, `verify`, `explain`, `handoff`. `verify` diffs a fresh scan against the
baseline, so an agent can see resolved findings rather than a changing total.

## The rule that keeps this honest

A rule that finds agent-written placeholders is not allowed to gate on a hunch.
It must be E2, high confidence, measured at <=10% false positives with n>=10,
and carry a complete fixture quad. The rules that fail that bar are still
reported; they just cannot fail a build.

That is the point: the agent loop needs a trustworthy gate more than it needs
another detector.
