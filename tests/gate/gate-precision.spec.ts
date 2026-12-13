/**
 * `gate:precision` is the release gate for the gate itself.
 *
 * The unit under test is the committed artifact: the gate set, its measured
 * rows, the fixture quad, the independent holdout pair and the Wilson
 * baseline. A failure here means the product's blocking promise has outrun its
 * evidence.
 */

import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { GATE_RULE_IDS } from "../../src/rules/gate-set.generated.js";

const ROOT = join(import.meta.dirname, "..", "..");

describe("gate:precision", () => {
  it("passes for the committed gate set", () => {
    const raw = execFileSync(
      process.execPath,
      ["node_modules/tsx/dist/cli.mjs", "scripts/gate-precision.ts", "--json"],
      { cwd: ROOT, encoding: "utf8", timeout: 120_000 },
    );
    const result = JSON.parse(raw) as {
      status: string;
      gateRules: number;
      violations: string[];
    };
    expect(result.violations).toEqual([]);
    expect(result.status).toBe("PASS");
    expect(result.gateRules).toBe(GATE_RULE_IDS.length);
  });

  it("pins a Wilson upper bound for every gate rule", () => {
    const baseline = JSON.parse(
      readFileSync(join(ROOT, "docs", "gate-precision-baseline.json"), "utf8"),
    ) as { entries: Record<string, { ciHigh: number }> };
    for (const id of GATE_RULE_IDS) {
      expect(baseline.entries[id], id).toBeDefined();
      expect(baseline.entries[id]?.ciHigh, id).toBeGreaterThanOrEqual(0);
    }
  });
});
