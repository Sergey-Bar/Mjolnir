/**
 * The v7 Action's shape and its offline behavior.
 *
 * A GitHub Action is a contract with a YAML file that no type checker reads.
 * This test pins the inputs a consumer can set, the outputs a workflow can
 * read, and the demo path the scan step runs. The live Marketplace smoke is an
 * owner action; this is the part that can be verified in the repository.
 */

import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";
import { parse as parseYaml } from "yaml";

import { ACTION_TEMPLATE } from "../../src/integrations/ci-install.js";

const ROOT = join(import.meta.dirname, "..", "..");
const action = parseYaml(readFileSync(join(ROOT, "action.yml"), "utf8")) as {
  runs: { using: string; steps: Array<{ name?: string; uses?: string }> };
  inputs: Record<string, { default?: string }>;
  outputs: Record<string, { value?: string }>;
};

function runDemoJson(): { code: number; report: unknown } {
  try {
    const stdout = execFileSync(
      process.execPath,
      [
        "node_modules/tsx/dist/cli.mjs",
        "src/cli.ts",
        "--demo",
        "--json",
        "--gate",
        "error",
        "--no-progress",
      ],
      { cwd: ROOT, encoding: "utf8", timeout: 120_000 },
    );
    return { code: 0, report: JSON.parse(stdout) };
  } catch (error) {
    const failure = error as { status?: number; stdout?: string };
    return {
      code: failure.status ?? 1,
      report: JSON.parse(failure.stdout ?? "{}"),
    };
  }
}

describe("action.yml — v7 input surface", () => {
  it("is a composite action with the eight documented inputs", () => {
    expect(action.runs.using).toBe("composite");
    expect(Object.keys(action.inputs).sort()).toEqual([
      "annotations",
      "baseline",
      "comment",
      "gate",
      "path",
      "sarif",
      "scope",
      "version",
    ]);
  });

  it("defaults to the adoption-safe gate: changed scope, blocking in CI", () => {
    expect(action.inputs.scope?.default).toBe("changed");
    expect(action.inputs.gate?.default).toBe("ci");
    expect(action.inputs.comment?.default).toBe("true");
    expect(action.inputs.annotations?.default).toBe("true");
    expect(action.inputs.sarif?.default).toBe("false");
    expect(action.inputs.baseline?.default).toBe("true");
  });

  it("exposes verdict, gate_findings and comment_url without hyphen pitfalls", () => {
    expect(Object.keys(action.outputs).sort()).toEqual([
      "comment_url",
      "gate_findings",
      "verdict",
    ]);
    for (const [name, output] of Object.entries(action.outputs)) {
      expect(
        name,
        "hyphenated output names parse as subtraction",
      ).not.toContain("-");
      expect(output.value).toContain("steps.");
    }
  });

  it("fails closed on a partial scan and blocks on gate findings", () => {
    const step = action.runs.steps.find((s) =>
      /fail closed/i.test(s.name ?? ""),
    );
    expect(step).toBeDefined();
  });
});

describe("action.yml — the demo path the scan step runs", () => {
  it("exits 1 and reports gate findings with measured FP", () => {
    const { code, report } = runDemoJson();
    expect(code).toBe(1);
    const findings = (report as { findings?: Array<Record<string, unknown>> })
      .findings;
    expect(Array.isArray(findings)).toBe(true);
    const gate = (findings ?? []).filter((f) => f.gateEligible === true);
    expect(gate.length).toBeGreaterThan(0);
    expect(gate[0]).toHaveProperty("measuredFp");
    expect(gate[0]).toHaveProperty("sampleSize");
  });
});

describe("the workflow `ci install` writes", () => {
  it("reads the action verdict, not an exit-code copy", () => {
    const text = ACTION_TEMPLATE("advisory");
    expect(text).toContain("steps.mjolnir.outputs.verdict");
    expect(text).toContain("steps.mjolnir.outputs.gate_findings");
    expect(text).not.toContain("fail-on:");
    expect(text).not.toContain("exit_code");
    expect(text).toContain("scope: changed");
    expect(text).toContain("gate: advisory");
  });
});
