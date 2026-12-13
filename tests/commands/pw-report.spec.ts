import { describe, expect, it } from "vitest";

import {
  renderPwRunSummary,
  summarizePwRun,
} from "../../src/commands/pw-report.js";
import type {
  ForensicsReport,
  TestVerdict,
} from "../../src/forensics/types.js";

function verdict(over: Partial<TestVerdict>): TestVerdict {
  return {
    file: "a.spec.ts",
    title: "t",
    attempts: 1,
    finalStatus: "passed",
    totalDurationMs: 100,
    passedOnRetry: false,
    everFailed: false,
    skipped: false,
    ...over,
  };
}

function report(over: Partial<ForensicsReport> = {}): ForensicsReport {
  return {
    forensicsSchemaVersion: 1,
    source: "playwright-json",
    totalTests: 3,
    failed: 1,
    skipped: 0,
    retriedTests: 1,
    flakyTests: 1,
    totalDurationMs: 12_000,
    analysisComplete: true,
    verdicts: [
      verdict({ title: "slow", totalDurationMs: 9_000 }),
      verdict({ title: "flaky", attempts: 2, passedOnRetry: true }),
      verdict({ title: "bad", finalStatus: "failed" }),
    ],
    ...over,
  } as ForensicsReport;
}

describe("pw-report", () => {
  it("summarizes counts and the five slowest tests", () => {
    const s = summarizePwRun(report());
    expect(s).toMatchObject({
      total: 3,
      passed: 2,
      failed: 1,
      skipped: 0,
      retried: 1,
      trueFlakes: 1,
      wallTimeMs: 12_000,
    });
    expect(s.slowest[0]).toEqual({
      title: "slow",
      file: "a.spec.ts",
      ms: 9_000,
    });
  });

  it("renders the flake line only when there is a retry or a true flake", () => {
    const withFlake = renderPwRunSummary(summarizePwRun(report()));
    expect(withFlake).toContain("1 retried");
    expect(withFlake).toContain("TRUE-FLAKE");
    expect(withFlake).toContain("Slowest:");
    const clean = renderPwRunSummary(
      summarizePwRun(
        report({
          retriedTests: 0,
          flakyTests: 0,
          totalDurationMs: 0,
          verdicts: [],
        }),
      ),
    );
    expect(clean).not.toContain("TRUE-FLAKE");
    expect(clean).not.toContain("Slowest:");
  });
});
