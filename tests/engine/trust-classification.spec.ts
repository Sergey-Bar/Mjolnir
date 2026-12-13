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

  it("a surface with no summary is INCOMPLETE, never clean", () => {
    const c = unclassifiable("no summary");
    expect(c.claim).toBe("INCOMPLETE");
    expect(c.licensesClean).toBe(false);
    expect(c.gaps).toEqual(["no summary"]);
  });
});
