/**
 * CI runners inject CI=true and GITHUB_ACTIONS=true into every process, which
 * changes v7's default scope and gate. Unit tests that scan a temp directory
 * are asserting analyzer behavior, not runner defaults; leaving the runner
 * environment in place makes the same test pass locally and fail on CI (or the
 * reverse). Tests that DO exercise CI behavior set the variables explicitly on
 * the child process or with vi.stubEnv.
 *
 * Set MJ_TEST_ALLOW_CI=1 only for a harness that deliberately wants the
 * ambient runner environment.
 */
if (process.env.MJ_TEST_ALLOW_CI !== "1") {
  delete process.env.CI;
  delete process.env.GITHUB_ACTIONS;
  delete process.env.GITHUB_STEP_SUMMARY;
}
