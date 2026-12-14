import { describe, expect, it } from "vitest";

import {
  classifyTrust,
  isComplete,
  unclassifiable,
} from "../../src/engine/trust-classification.js";
import type { ScanResult } from "../../src/types.js";

const summary = {
  level: "L4",
  confidence: 1,
  evidenceCoverage: 1,
  inconclusiveRate: 0,
  provisionalRuleIds: [],
  ceilingReasons: [],
} as never;

function result(over: Record<string, unknown> = {}): ScanResult {
  return {
    partial: false,
    analysisStatus: {
      discovery: "complete",
      rules: "complete",
      skippedFiles: 0,
      parseFallbacks: 0,
      rulesCrashed: 0,
      truncationReasons: [],
    },
    ...over,
  } as unknown as ScanResult;
}

describe("trust classification completeness", () => {
  it("is complete only when every status dimension is complete", () => {
    expect(isComplete(result(), summary)).toBe(true);
    expect(isComplete(result({ partial: true }), summary)).toBe(false);
    expect(isComplete(result({ analysisStatus: undefined }), summary)).toBe(
      false,
    );
    expect(
      isComplete(
        result({ analysisStatus: { discovery: "complete", rules: "partial" } }),
        summary,
      ),
    ).toBe(false);
    expect(
      isComplete(
        result({
          analysisStatus: {
            discovery: "complete",
            rules: "complete",
            skippedFiles: 1,
          },
        }),
        summary,
      ),
    ).toBe(false);
  });

  it("classifies a complete run and a partial one", () => {
    const clean = classifyTrust(result({ findings: [{}] }), summary);
    expect(clean.licensesClean).toBe(true);
    const partial = classifyTrust(result({ partial: true }), summary);
    expect(partial.licensesClean).toBe(false);
    expect(partial.gaps.length).toBeGreaterThan(0);
  });

  it("records a confidence ceiling as a gap", () => {
    const capped = classifyTrust(
      result({
        findings: [{}],
        analysisStatus: {
          discovery: "complete",
          rules: "complete",
          reasons: ["ignored: vendor", "ignored: other"],
        },
      }),
      {
        ...(summary as Record<string, unknown>),
        level: "L2",
        confidence: 0.5,
        ceilingReasons: ["runtime coverage is thin"],
      } as never,
    );
    expect(capped.gaps).toContain(
      "confidence ceiling: runtime coverage is thin",
    );
    expect(capped.licensesClean).toBe(false);
  });

  it("classifies runtime, observation and thin-static branches", () => {
    const base = summary as Record<string, unknown>;
    const withFindings = result({ findings: [{}] });
    expect(
      classifyTrust(withFindings, { ...base, level: "L3" } as never).claim,
    ).toBe("RUNTIME_CORROBORATED");
    expect(
      classifyTrust(withFindings, { ...base, level: "L0" } as never).claim,
    ).toBe("NO_EVIDENCE");
    expect(
      classifyTrust(withFindings, {
        ...base,
        level: "L2",
        confidence: 0.5,
      } as never).claim,
    ).toBe("THIN_STATIC_SIGNAL");
    expect(
      classifyTrust(
        result({
          findings: [{}],
          analysisStatus: {
            discovery: "partial",
            rules: "complete",
            rulesCrashed: 1,
          },
        }),
        base as never,
      ).gaps,
    ).toEqual(
      expect.arrayContaining(["discovery was truncated", "1 rule(s) crashed"]),
    );
  });

  it("a surface with no summary is INCOMPLETE, never clean", () => {
    const c = unclassifiable("no summary");
    expect(c.claim).toBe("INCOMPLETE");
    expect(c.licensesClean).toBe(false);
    expect(c.gaps).toEqual(["no summary"]);
  });
});
