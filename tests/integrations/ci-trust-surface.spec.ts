/**
 * The Action's reporting surface — v7.
 *
 * The Action comments, annotates, optionally uploads SARIF and fails closed on
 * a partial scan. It does not re-render findings in shell: every human surface
 * comes from the CLI's saved JSON.
 */

import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";
import { parse as parseYaml } from "yaml";

const ROOT = join(import.meta.dirname, "..", "..");
const raw = readFileSync(join(ROOT, "action.yml"), "utf8");
const action = parseYaml(raw) as {
  inputs: Record<string, { default?: string }>;
  runs: { steps: Array<{ name?: string; uses?: string; run?: string }> };
};

describe("action.yml — v7 reporting", () => {
  it("declares comment, annotations and sarif with adoption-safe defaults", () => {
    expect(action.inputs.comment?.default).toBe("true");
    expect(action.inputs.annotations?.default).toBe("true");
    expect(action.inputs.sarif?.default).toBe("false");
    expect(action.inputs.baseline?.default).toBe("true");
    expect(raw).not.toContain("trust-artifact");
    expect(raw).not.toContain("pr-comment:");
  });

  it("renders the comment from a saved JSON report, not a second scan", () => {
    const render = action.runs.steps.find((step) =>
      /Render PR comment body/i.test(step.name ?? ""),
    );
    expect(render?.run).toContain("--format pr-comment");
    expect(render?.run).toContain("mjolnir.json");
  });

  it("upserts by the comment marker and only for pull_request events", () => {
    const comment = action.runs.steps.find((step) =>
      /Post or update PR comment/i.test(step.name ?? ""),
    );
    expect(comment?.run).toContain("mjolnir-report:v2");
    expect(comment?.run).toContain("PATCH");
    expect(comment?.run).toContain("POST");
    expect(raw).toContain("github.event_name == 'pull_request'");
  });

  it("emits annotations from gate findings only", () => {
    const annotations = action.runs.steps.find((step) =>
      /Decide verdict and emit annotations/i.test(step.name ?? ""),
    );
    expect(annotations?.run).toContain("gateFindings");
    expect(annotations?.run).toContain("gateEligible === true");
  });

  it("uploads SARIF only behind the opt-in input", () => {
    expect(raw).toContain("inputs.sarif == 'true'");
    const upload = action.runs.steps.find((step) =>
      /Upload SARIF/i.test(step.name ?? ""),
    );
    expect(upload?.uses).toMatch(/upload-sarif@[0-9a-f]{40}$/);
  });

  it("fails closed on an inconclusive verdict", () => {
    const fail = action.runs.steps.find((step) =>
      /Fail closed/i.test(step.name ?? ""),
    );
    expect(fail?.run).toContain('"$MJ_VERDICT" = "inconclusive"');
    expect(fail?.run).toContain('"$MJ_VERDICT" = "blocked"');
  });
});
