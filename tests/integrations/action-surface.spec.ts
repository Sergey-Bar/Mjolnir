/**
 * The root Action surface — v7 contract.
 *
 * The 6.x file pinned `fail-on`, `pr-comment`, `trust-artifact` and eight
 * step outputs. v7 replaces that with eight inputs and three outputs; this file
 * is the locked shape a Marketplace consumer reads.
 */

import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";
import { parse as parseYaml } from "yaml";

import { ACTION_TEMPLATE } from "../../src/integrations/ci-install.js";

const ROOT = join(import.meta.dirname, "..", "..");
const action = parseYaml(readFileSync(join(ROOT, "action.yml"), "utf8")) as {
  runs: { using: string; steps: Array<{ uses?: string; name?: string }> };
  inputs: Record<string, { default?: string; description?: string }>;
  outputs: Record<string, { value?: string; description?: string }>;
};

describe("action.yml — v7 Marketplace surface", () => {
  it("is composite and declares the eight documented inputs", () => {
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
    for (const [name, input] of Object.entries(action.inputs)) {
      expect(input.description, name).toBeTruthy();
    }
  });

  it("defaults to changed scope and the CI blocking gate", () => {
    expect(action.inputs.scope?.default).toBe("changed");
    expect(action.inputs.gate?.default).toBe("ci");
    expect(action.inputs.comment?.default).toBe("true");
    expect(action.inputs.annotations?.default).toBe("true");
    expect(action.inputs.sarif?.default).toBe("false");
    expect(action.inputs.baseline?.default).toBe("true");
    expect(action.inputs.version?.default).toMatch(/^\d+\.\d+\.\d+$/);
  });

  it("exposes verdict, gate_findings and comment_url, all bound to a step", () => {
    expect(Object.keys(action.outputs).sort()).toEqual([
      "comment_url",
      "gate_findings",
      "verdict",
    ]);
    for (const [name, output] of Object.entries(action.outputs)) {
      expect(name, "hyphenated outputs parse as subtraction").not.toContain(
        "-",
      );
      expect(output.description, name).toBeTruthy();
      expect(output.value, name).toContain("steps.");
    }
  });

  it("pins every third-party action by SHA", () => {
    for (const step of action.runs.steps) {
      if (!step.uses) continue;
      expect(step.uses, step.uses).toMatch(/@[0-9a-f]{40}$/);
    }
  });

  it("contains a fail-closed step for a partial scan", () => {
    expect(
      action.runs.steps.some((step) => /fail closed/i.test(step.name ?? "")),
    ).toBe(true);
  });
});

describe("the generated workflow agrees with the action", () => {
  for (const gate of ["advisory", "error", "warning"] as const) {
    it(`gate=${gate} passes the action input and reads the verdict`, () => {
      const text = ACTION_TEMPLATE(gate);
      expect(text).toContain(`gate: ${gate}`);
      expect(text).toContain("scope: changed");
      expect(text).toContain("steps.mjolnir.outputs.verdict");
      expect(text).toContain("steps.mjolnir.outputs.gate_findings");
      expect(text).not.toContain("fail-on:");
      expect(text).not.toContain("exit_code");
    });
  }
});
