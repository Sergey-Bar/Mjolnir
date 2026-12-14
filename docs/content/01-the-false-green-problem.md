# The CI job that cannot fail

A green build is supposed to mean something. On a surprising number of
repositories it means only that the last command in a pipeline exited zero.

Three patterns do most of the damage:

```yaml
# 1. The gate that reports instead of failing
- run: npm run audit
  continue-on-error: true

# 2. The pipeline that reports tee's exit code
- run: npm test | tee test.log

# 3. The command that agrees with itself
- run: npm test || true
```

None of these is exotic. Each one turns a verification step into a log line.
The build stays green while the thing you asked to be checked is free to fail
every day.

## Why linters miss it

A normal linter asks "is this line allowed?" A false-green gate is a semantic
problem: the line is allowed, the pipeline around it is not. The analyzer has to
understand the shape of the job, not just the text of the step.

## What we do instead

Mjölnir reads the CI job as a verification system and reports the steps that
cannot fail. The rule that finds a masked pipeline (`QA-CI-009`) is measured at
**0% false positives in 10 classified verdicts** — not because the detector is
perfect, but because the pattern is a deterministic shape.

The point is not the count of rules. It is that the claim is narrow enough to
check: this step cannot fail, here is the line, here is the measured error rate,
here is the one-line fix.

```console
$ npx mjolnir-qa

1 verification step in this repo cannot fail

  1. .github/workflows/release.yml:18  QA-CI-009
     Test command does not propagate exit code
     measured FP 0% (n=10)
     Fix: mjolnir fix .github/workflows/release.yml
```

If a rule is not in the [gate set](https://github.com/Sergey-Bar/Mjolnir/blob/main/docs/GATE-SET.md),
it is reported as advice and never fails a build. That is the difference between
a linter people keep and a linter people disable on day one.
