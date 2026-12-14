import { defineConfig } from "vitest/config";

/**
 * The SLOW suites: those that spawn real processes or drive the whole tree.
 *
 * Membership is decided by what a suite DOES, not by how long it was measured
 * to take. A duration threshold would re-shuffle on every machine and every CI
 * runner, which is the same mistake as a timeout used as a budget — the thing
 * the `testTimeout` comment below is written about. These six directories
 * share one property that is visible in their source: they spawn `node`, run an
 * npm script, read or write the checkout, or compile TypeScript.
 *
 * This list is the SOURCE OF TRUTH for `npm run test:slow` and for the
 * complement `npm run test:fast`. The two scripts partition every directory in
 * `tests/` exactly once, and `tests/contract/entry-points.spec.ts` asserts that
 * partition still covers the tree — so a new test directory cannot fall through
 * the gap between two hand-maintained lists and never run in either half.
 */
export const SLOW_SUITES = [
  "audit",
  "cli",
  "commands",
  "contract",
  "e2e",
  "integrations",
];

/**
 * Directories that are in NEITHER half, and why.
 *
 * A third list is the honest shape: `tests/stress` has its own invocation
 * because its 3,000-file synthetic scan contends with everything, and
 * `tests/golden/repo` plus `tests/helpers` hold data and shared fixtures. A
 * two-list partition would have to quietly omit them, and "quietly omit" is
 * exactly the failure `tests/contract/test-split-partition.spec.ts` exists to
 * catch — so they are declared, and the test asserts every declared directory
 * still justifies itself.
 */
export const NEITHER_HALF = {
  stress: "has its own `npm run test:stress` — contends with the whole pool",
  golden: "holds the golden repo, which is DATA, not suites",
  helpers: "shared test fixtures and helpers, no suites of its own",
} as const;

/**
 * WHY THERE ARE NO `test.projects` HERE
 *
 * The plan called for splitting this config into `fast` and `slow` vitest
 * projects. It was implemented, measured, and removed, because on THIS suite it
 * is a 4x regression rather than an optimisation:
 *
 *     one project, all 503 files ......... 108s
 *     `--project slow`, same 503 files ... 433s
 *
 * Same file set, same tests (12,148), four times the wall clock. The reason is
 * scheduling: the suite's cost is dominated by process-spawning suites, and the
 * ~8,000 unit tests are what keep every worker busy while those run. Partitioning
 * throws away the interleaving that makes the run fast — the slow project runs
 * its files with nothing to co-schedule against.
 *
 * So the split is delivered as PATH FILTERS instead. `npm run test:fast` gets
 * the inner loop, `npm run test:slow` gets the gates, `npm test` is unchanged
 * and still runs everything in one pool — which is also the fastest shape,
 * because it is the one that measures 108s.
 *
 * A second, smaller reason: a project-level `include` REPLACES the root
 * `include` rather than narrowing it, so `include: ["tests/contract/**"]`
 * collects `scan-result.v1.json`, `__snapshots__/*.snap` and shared helper
 * modules and fails every one of them as an unparseable suite. Getting that
 * right needs a derived spec-file glob per entry — real maintenance surface
 * for a filter `vitest run <paths>` already expresses with no code.
 */

/**
 * Paths that are DATA, not tests, plus the suites with their own invocation.
 *
 * Held as a constant because the two projects below both need it, and a copy
 * per project is a list that will drift — a file added to one and not the other
 * is either collected by our own runner (a fixture corpus executing as a test)
 * or dropped from a suite that used to run. Neither is a failure you want to
 * discover in CI.
 */
const BASE_EXCLUDE = [
  "**/node_modules/**",
  "**/dist/**",
  "tests/fixtures/**",
  "tests/golden/repo/**",
  // Cloned OSS repos for the corpus audit — their own *.spec.ts are
  // test DATA, never ours to run. Normally absent during `npm test`;
  // this guards against a stale clone left by a killed audit run.
  // M-04: widened to any .cache* clone dir (e.g. a rogue .cache-kit).
  "tests/corpus/.cache*/**",
  // Committed §08 class-B/C fixture corpora are DATA too — their
  // .spec.ts files deliberately contain anti-patterns.
  "tests/corpus/positive-fixtures/**",
  "tests/corpus/negative-fixtures/**",
  "tests/scope/property-invariants.spec.ts",
  // Stress/performance gates (tests/stress/**) spin up a synthetic
  // 3,000-file scan. Run as part of the parallel `npm test` it
  // contends with ~8k other tests across workers and the wall-clock
  // budget trips on machine load, not on a real superlinear blowup.
  // They run in their own `npm run test:stress` invocation where the
  // machine is free — the regression gate stays meaningful.
  "tests/stress/**",
];

export default defineConfig({
  test: {
    include: ["tests/**/*.spec.ts", "tests/enterprise/**/*.test.ts"],
    // E2E journeys (tests/e2e/**) spawn dist/cli.mjs as a real child
    // process — parallel workers must not race a concurrent tsdown
    // rebuild (tsdown cleans outDir), so the build happens once, here,
    // before any worker starts.
    globalSetup: ["tests/e2e/global-setup.ts"],
    setupFiles: ["tests/setup/neutralize-ci.ts"],
    // 6.0: 30_000 → 120_000.
    //
    // This suite SPAWNS PROCESSES. The gate checks (unimported modules, gate
    // tiers, comment paths, the claim registry) each run a Node script, and
    // three pre-existing specs read or drive the whole repository. Measured
    // solo those cost about 5 seconds; under a full parallel run — sharing
    // the machine with a 5-minute corpus spec — they crossed 30 seconds and
    // six suites failed with no defect in any of them. Every one passed in
    // isolation and via its CLI; only the parallel run was red.
    //
    // A timeout is not a budget, and 30s was never one. 120s is a multiple of
    // the measured cost, so something that genuinely got slower still fails
    // rather than being absorbed by a number that grew to hide it. The heavy
    // suites still declare their own explicit timeout on top of this
    // (`tests/cli/category-consistency.spec.ts` at 300s), which is the
    // convention for a test whose cost is known to be large.
    //
    // RAISED to 300s in 6.1, from 120s, and the reason is measured rather
    // than felt. `tests/contract/gate-exit-codes.spec.ts` spawns a real gate
    // process per case, so its cost is dominated by TypeScript compilation.
    // Under the certify run's parallelism it exceeded 120s and produced two
    // intermittent failures in `npm run certify` that had nothing to do with
    // the tree. That is the worst kind of gate failure: the response to a gate
    // that is red for no reason is to switch it off.
    //
    // 300s is roughly the cost of that suite in the slowest observed run, and
    // the specific case carries its own 360s so a genuine regression — a gate
    // that stops exiting — still fails rather than being absorbed.
    testTimeout: 300_000,
    // Fixture files and the golden repo are DATA, not tests — they must
    // never be executed by our own runner. Named so both projects below can
    // inherit one copy: restating it per project is how the fast project ends
    // up collecting a file the slow project correctly ignores.
    exclude: BASE_EXCLUDE,
    coverage: {
      // Istanbul (not v8): the v8 provider's cross-worker merge
      // under-attributes branches for files loaded by several workers,
      // which made the per-file 100% gate non-deterministic between
      // runs (single-file isolation passed, the full run failed).
      // Istanbul instruments per-branch at build time — exact merge.
      provider: "istanbul",
      include: ["src/**"],
      // json-summary feeds the CI job-summary step (bug-audit G6).
      reporter: ["text", "json", "json-summary", "html"],
      // Types-only modules carry no executable code paths.
      // Bug-audit G6: src/engine/adapter.ts is EXCLUDED no more — it is
      // executable interface glue (the ScanContext contract every adapter
      // implements); excluding it let real code paths escape the ratchet.
      exclude: [
        // Process-launch glue: exercised functionally by the spawned-
        // binary integration test (mcp-transport.spec.ts), but a spawned
        // subprocess's istanbul report cannot merge into the parent run —
        // same class as dist/** (bug-audit G6 precedent). All transport
        // logic lives in src/mcp/transport.ts and IS ratchet-covered.
        // Every path below is a row in docs/COVERAGE-EXEMPTIONS.json, in the
        // same order: the ledger validator compares the two as a set, and a
        // hand-kept pair drifts the moment a module is deleted.
        "src/mcp/stdio.ts",
        "src/types.ts",
        "src/forensics/types.ts",
        "src/playwright/selector-health-types.ts",
        "src/commands/analyze.ts",
        "src/commands/ci-adapter.ts",
        "src/commands/policy.ts",
        "src/change-intelligence.ts",
        "src/release/version-surface.ts",
        "src/forensics/triage.ts",
        "src/cli.ts",
        "dist/**",
      ],
      thresholds: {
        // Per-file floor: low enough for defensive/hostile-input modules
        // with intentionally rare arms, high enough that no source file can
        // hide as effectively untested. Global totals are ratcheted by
        // scripts/check-coverage-ratchet.mjs after the coverage run.
        //
        // Re-baselined 2026-08-29 after the "Tempering Mjölnir" refactor
        // (Phase 1 code-text maskers, Phase 4 tier system, Phase 6 rule
        // families) landed a large block of new source. That session also
        // added ~120 targeted unit tests, recovering lines/functions to
        // their prior bar; statements/branches sit ~0.8pt lower against a
        // bigger denominator and should be ratcheted back up over time.
        //
        // Re-baselined 2026-08-30 after the bug-audit CI-hardening landing:
        // the config/scope/fix hardening + ~120 new tests measured at
        // 94.24 stmts / 86.81 branches / 97.31 fns / 95.42 lines. The
        // branch floor follows the measured value (previous 87 was
        // inherited from a smaller denominator); raise as coverage climbs.
        // G6: the four percentages are printed into the CI job summary and
        // coverage/ is uploaded as an artifact every run.
        //
        // Open-Beta E2E test plan (2026-08-31): the coverage climb reached
        // literal 100% on all four axes — the ratchet is now the maximum,
        // with per-file enforcement so no single source file can hide a
        // gap behind the global average.
        //
        // Re-baselined 2026-09-09 after the 0.6.x Productized Core
        // landing (WI-2 evidence core, WI-3 trust summary, WI-8 triage
        // v2, WI-11 evidence discovery): 6,852 tests green at
        // 99.8 / 99.37 / 99.81 / 99.82. The per-file 100% rows flagged
        // 6 new modules whose residual arms are hostile-input /
        // defensive branches; the remaining arms are covered by the
        // targeted closure suites and the ratchet floor tracks the
        // measured value until they close (raise as coverage climbs).
        //
        // Re-baselined 2026-09-11 after the R1–R10 trust-engineering
        // train landed (Azure/Jenkins adapters, quarantine ledger,
        // blast-radius, release-trust, false-green corpus, evidence
        // graph, trace forensics, MCP runtime-evidence tools, trust
        // artifact): CI measured 98.12 lines / 98.84 fns / 97.79 stmts
        // / 95.32 branches against a much larger src denominator.
        //
        // Re-baselined 2026-09-20: split the coverage contract in two.
        // Vitest keeps this per-file minimum, while coverage:ratchet gates
        // the measured global totals at 98.5 stmts / 96.0 branches /
        // 99.3 funcs / 98.8 lines.
        lines: 80,
        functions: 80,
        branches: 50,
        statements: 80,
        perFile: true,
      },
    },
  },
});
