/**
 * The v7 safe fixes, by content.
 *
 * These call planFix directly because the CLI path only exercises one shape per
 * run. The guarantees: the construct is found by content (not a stale line
 * number), the edit is idempotent across a batch, and a missing construct is a
 * refusal rather than a neighbour edit.
 */

import { describe, expect, it } from "vitest";

import { planFix } from "../../src/commands/fix.js";
import type { Finding } from "../../src/types.js";

function finding(over: Partial<Finding>): Finding {
  return {
    ruleId: "QA-CI-009",
    category: "ci",
    severity: "error",
    confidence: "high",
    message: "masked",
    file: ".github/workflows/ci.yml",
    line: 1,
    column: 1,
    evidence: "",
    why: "",
    fix: "",
    autofix: true,
    docs: "",
    ...over,
  } as Finding;
}

function apply(f: Finding, text: string): string {
  const plan = planFix(f);
  expect(plan, f.ruleId).not.toBeNull();
  if (!plan) return text;
  return plan.apply(text).text;
}

describe("CI-001: continue-on-error", () => {
  it("removes the first matching line, not the reported line", () => {
    const text =
      "steps:\n  - run: npm test\n  - run: x\n    continue-on-error: true\n";
    const out = apply(finding({ ruleId: "QA-CI-001", line: 1 }), text);
    expect(out).not.toContain("continue-on-error");
    expect(out).toContain("npm test");
  });

  it("refuses when no construct exists", () => {
    const plan = planFix(finding({ ruleId: "QA-CI-001" }));
    if (!plan) return;
    const res = plan.apply("steps:\n  - run: npm test\n");
    expect(res.changed).toBe(false);
    expect(res.refused).toContain("continue-on-error");
  });
});

describe("CI-002: || true", () => {
  it("removes the mask on the first offending line", () => {
    const out = apply(
      finding({ ruleId: "QA-CI-002" }),
      "steps:\n  - run: npm test || true\n",
    );
    expect(out).toContain("- run: npm test");
    expect(out).not.toContain("|| true");
  });
});

describe("CI-009: pipefail and sequencing", () => {
  it("prefixes a single-line piped command", () => {
    const out = apply(
      finding({ message: "pipes without set -o pipefail" }),
      "  - run: npm test | tee test.log\n",
    );
    expect(out).toContain("- run: set -o pipefail; npm test | tee test.log");
  });

  it("inserts pipefail inside a block run", () => {
    const out = apply(
      finding({ message: "pipes without set -o pipefail" }),
      "    run: |\n      npm test | tee test.log\n",
    );
    expect(out).toContain("      set -o pipefail\n      npm test");
  });

  it("skips a command whose run block already sets pipefail", () => {
    const out = apply(
      finding({ message: "pipes without set -o pipefail" }),
      "    run: |\n      set -o pipefail\n      npm test | tee test.log\n      npm run x | tee x.log\n",
    );
    expect(out.match(/set -o pipefail/g)).toHaveLength(1);
  });

  it("changes a sequenced test command to &&", () => {
    const out = apply(
      finding({ message: "sequences commands with ; after the test command" }),
      "steps:\n  - run: npm test; npm run smoke\n",
    );
    expect(out).toContain("- run: npm test && npm run smoke");
  });

  it("refuses when neither shape exists", () => {
    const plan = planFix(finding({ message: "pipes without set -o pipefail" }));
    if (!plan) return;
    const res = plan.apply("  - run: npm test\n");
    expect(res.changed).toBe(false);
    expect(res.refused).toBeTruthy();
  });
});
