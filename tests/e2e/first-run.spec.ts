/**
 * The v7 first-run surface: a count, a short list, one next action.
 *
 * These assertions pin the promises a new user meets on the first command:
 * the headline counts gate-set findings, every item names its measured FP and
 * sample size, and a local run can report without failing while a CI run
 * fails on the same finding.
 */

import { describe, expect, it } from "vitest";

import { renderFirstRun } from "../../src/reporter/first-run.js";
import { scanExitCode } from "../../src/claim-evidence.js";
import {
  isAdvisoryFinding,
  type Finding,
  type ScanResult,
} from "../../src/types.js";

function finding(over: Partial<Finding>): Finding {
  return {
    ruleId: "QA-CI-009",
    category: "ci",
    severity: "error",
    confidence: "high",
    message: "Test command does not propagate exit code",
    file: ".github/workflows/ci.yml",
    line: 10,
    column: 1,
    evidence: "npm test | tee",
    why: "The pipeline reports tee's exit code.",
    fix: "Add `set -o pipefail`.",
    autofix: false,
    docs: "docs/rules/qa-ci-009.md",
    evidenceLevel: "E2",
    gateEligible: true,
    measuredFp: 0,
    sampleSize: 10,
    ...over,
  } as Finding;
}

function result(findings: Finding[], partial = false): ScanResult {
  return {
    schemaVersion: 1,
    gateSetVersion: "7.0.0-1",
    partial,
    findings,
    filesScanned: 1,
    filesSkipped: 0,
    rulesApplied: 31,
    rulesWithheld: 48,
    score: 50,
    scoreState: "provisional",
    durationMs: 10,
    workspace: { root: "/repo", detectedLanguages: ["yaml"] },
  } as unknown as ScanResult;
}

describe("renderFirstRun", () => {
  it("leads with the gate-set count and the measured FP", () => {
    const text = renderFirstRun(result([finding({})]));
    expect(text).toContain("1 verification step in this repo cannot fail");
    expect(text).toContain("QA-CI-009");
    expect(text).toContain("measured FP 0% (n=10)");
    expect(text).toContain(
      "Fix the first one:   mjolnir fix .github/workflows/ci.yml",
    );
    expect(text).toContain("Add the PR gate:     mjolnir ci install");
  });

  it("says the measured FP is unknown rather than inventing a number", () => {
    const unmeasured = finding({});
    delete unmeasured.measuredFp;
    delete unmeasured.sampleSize;
    delete unmeasured.measuredFpRate;
    delete unmeasured.measuredFpN;
    const text = renderFirstRun(result([unmeasured]));
    expect(text).toContain("measured FP unknown");
  });

  it("does not count a finding outside the gate set as a verification step", () => {
    const text = renderFirstRun(
      result([finding({ gateEligible: false, ruleId: "QA-PW-101" })]),
    );
    expect(text).toContain("No gate-set finding on this surface");
    expect(text).not.toContain("cannot fail\n");
  });

  it("says a partial scan proves nothing about the rest", () => {
    const text = renderFirstRun(result([finding({})], true));
    expect(text).toContain("This scan is partial");
    expect(text).not.toContain("Add the PR gate");
  });

  it("shows at most three items unless --all", () => {
    const findings = [
      finding({ line: 1 }),
      finding({ line: 2 }),
      finding({ line: 3 }),
      finding({ line: 4 }),
    ];
    expect(renderFirstRun(result(findings))).toContain("1 more gate finding");
    const all = renderFirstRun(result(findings), { all: true });
    expect(all).toContain(".github/workflows/ci.yml:4");
  });
});

describe("the v7 exit matrix", () => {
  const gateFinding = finding({});
  it("local advisory reports and exits 0", () => {
    expect(
      scanExitCode({
        partial: false,
        gate: "advisory",
        findings: [gateFinding],
        isAdvisory: isAdvisoryFinding,
      }),
    ).toBe(0);
  });

  it("CI error exits 1 on the same finding", () => {
    expect(
      scanExitCode({
        partial: false,
        gate: "error",
        findings: [gateFinding],
        isAdvisory: isAdvisoryFinding,
      }),
    ).toBe(1);
  });

  it("a non-gate finding is error-severity but never exits 1", () => {
    expect(
      scanExitCode({
        partial: false,
        gate: "error",
        findings: [finding({ gateEligible: false })],
        isAdvisory: isAdvisoryFinding,
      }),
    ).toBe(0);
  });

  it("partial exits 2 before any gate consideration", () => {
    expect(
      scanExitCode({
        partial: true,
        gate: "error",
        findings: [gateFinding],
        isAdvisory: isAdvisoryFinding,
      }),
    ).toBe(2);
  });
});
