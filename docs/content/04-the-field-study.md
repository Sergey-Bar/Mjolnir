# What 300 public repositories are hiding in their CI

**Status: outline. Do not publish until `docs/FIELD-STUDY.md` carries an
aggregate run and at least 20% of the sample has been spot-checked.**

## The paragraph that will lead the post

> We scanned [N] public TypeScript repositories. [K] contained at least one
> verification step that cannot fail. The most common pattern was [family], in
> [K2] repositories. No source text was retained; the dataset is aggregate
> counts with Wilson intervals.

The bracketed numbers are deliberately blank. A draft that invents them is the
same failure the product exists to catch.

## Method, in the post

- GitHub search sample, stars-and-recency biased; say so.
- Shallow clone, scan with `--all --json`, delete the clone.
- Aggregate by rule family; keep repository names only for the spot-check.
- Human spot-check of a random 20% before any number is published.
- Publish the method and the aggregate table; do not publish source.

## The three findings to expect

1. CI masking is rarer than test masking but concentrated in the same jobs.
2. Fixed sleeps survive because they are easy to write and hard to flake.
3. Skipped tests cluster around environment plumbing, not around assertions.

These are hypotheses, not results. The field study either supports them or the
post says it did not.

## What not to claim

- No population rate: the sample is not random.
- No "X% of all CI jobs" headline.
- No named repository without permission.
- No source snippet in the dataset.

## Assets

- The aggregate table from `docs/FIELD-STUDY.md`.
- One terminal capture from `npx mjolnir-qa --demo`.
- Link to the gate set and the FP method.
