/**
 * The PR comment is the product's face in the place work happens.
 *
 * It must say what the PR does to trust in one sentence, name the measured
 * false-positive rate on each finding, and stay idempotent through its marker.
 */

import { describe, expect, it } from "vitest";

import {
  PR_COMMENT_MARKER,
  prDeltaHeadline,
  renderPrComment,
} from "../../src/commands/pr-comment.js";
import type { BaselineDiff } from "../../src/commands/baseline.js";
import type { Finding, ScanResult } from "../../src/types.js";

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
    measuredFpRate: 0,
    measuredFpN: 10,
    ...over,
  } as Finding;
}

function result(findings: Finding[]): ScanResult {
  return {
    schemaVersion: 1,
    gateSetVersion: "7.0.0-1",
    partial: false,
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

describe("renderPrComment", () => {
  it("leads with what the PR adds, under the idempotency marker", () => {
    const text = renderPrComment(result([finding({})]));
    expect(text.startsWith(PR_COMMENT_MARKER)).toBe(true);
    expect(text).toContain("This PR adds 1 verification step that cannot fail");
    expect(text).toContain("QA-CI-009");
    expect(text).toContain("measured FP");
    expect(text).toContain("Fix:");
  });

  it("says zero when the PR adds no gate finding", () => {
    const text = renderPrComment(
      result([finding({ gateEligible: false, ruleId: "QA-PW-101" })]),
    );
    expect(text).toContain(
      "This PR adds no verification step that cannot fail",
    );
  });

  it("reports resolved gate findings when a baseline diff is present", () => {
    const diff: BaselineDiff = {
      hasBaseline: true,
      newFindings: [finding({ line: 11 })],
      resolvedFindings: [
        {
          ruleId: "QA-PW-101",
          file: ".github/workflows/ci.yml",
          message: "continue-on-error",
          severity: "error",
          resolution: { status: "VERIFIED-RESOLVED" } as never,
        },
      ],
      unchangedCount: 2,
    };
    expect(prDeltaHeadline(result([finding({})]), diff)).toContain("removes 1");
    expect(prDeltaHeadline(result([finding({})]), diff)).toContain("adds 1");
  });
});
